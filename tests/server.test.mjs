import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBoloCircuitServer } from '../server.mjs';

// Loopback requests exercise the real HTTP parser and server. All outbound
// traffic is replaced at the fetch boundary, even if the shell has a real key.
const key = 'test-key-never-send-to-client';
const predict = {
  lang: 'hi-IN', text: 'शायद jumper खुला है। B पर देखना है।',
  stage: 'predict', context: { supply: 5, resistance: 330, readings: { A: 5 } },
};
const explain = {
  lang: 'en-IN', text: 'A was 5 V and B was 0 V so I reconnected the jumper.',
  stage: 'explain', context: {
    supply: 5, resistance: 330, readings: { A: 5, B: 0 }, repair: 'link', current: 9.09,
  },
};
const chat = (question, hypothesis = 'link', probe = 'B', prediction = 'unknown') => ({
  choices: [{ message: { content: JSON.stringify({ question, hypothesis, probe, prediction }) } }],
});

async function rig(t, reply = () => chat('predictB'), options = {}) {
  const calls = [];
  const fetchImpl = async (url, request) => {
    const path = new URL(url).pathname;
    const body = typeof request.body === 'string' ? JSON.parse(request.body) : request.body;
    calls.push({ url, path, request, body });
    const result = await reply(path, body);
    return result instanceof Response ? result : Response.json(result);
  };
  const server = createBoloCircuitServer({ apiKey: key, ...options, fetchImpl });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const get = path => fetch(origin + path);
  const send = (name, body, headers = {}) => fetch(origin + '/api/' + name, {
    method: 'POST',
    headers: { 'content-type': Buffer.isBuffer(body) ? 'audio/wav' : 'application/json', origin, ...headers },
    body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body),
  });
  return { get, send, calls };
}

function wav(seconds = 1) {
  const file = Buffer.alloc(44 + 32_000 * seconds);
  file.write('RIFF');
  file.writeUInt32LE(file.length - 8, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(1, 22);
  file.writeUInt32LE(16_000, 24);
  file.writeUInt32LE(32_000, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(file.length - 44, 40);
  return file;
}

test('no key reports local mode and never fabricates a service response', async t => {
  const { get, send, calls } = await rig(t, undefined, { apiKey: '' });
  const status = await get('/api/status');
  assert.equal(status.headers.get('cache-control'), 'no-store');
  assert.deepEqual(await status.json(), {
    live: false, products: ['Saaras', 'Sarvam 105B', 'Sarvam Prism', 'Mayura', 'Bulbul', 'Dictate', 'Token Factory', 'Document AI'],
  });
  assert.equal((await send('coach', predict)).status, 503);
  assert.equal(calls.length, 0);
});

test('the public scripts are reachable but private paths remain inaccessible', async t => {
  const { get } = await rig(t);
  assert.match(await (await get('/')).text(), /<title>BoloCircuit/);
  assert.match((await get('/engine.js?v=2')).headers.get('content-type'), /javascript/);
  for (const name of ['/server.mjs', '/.env', '/..%2Fsarvam.mjs', '/..%5Cserver.mjs', '/api/other']) {
    assert.equal((await get(name)).status, 404, name);
  }
  assert.equal((await get('/api/coach')).status, 405);
  assert.equal((await get('/%E0%A4%A')).status, 400);
  const status = await get('/api/status');
  assert.equal(status.status, 200);
  assert.ok(!(await status.text()).includes(key));
});

test('Saaras receives a canonical 25-second WAV and code-mixed terminology', async t => {
  const { send, calls } = await rig(t, () => ({ transcript: predict.text, language_code: 'hi-IN' }));
  const sample = wav(25);
  const response = await send('transcribe', sample);
  assert.deepEqual(await response.json(), { transcript: predict.text, language: 'hi-IN' });
  const [{ url, request, body }] = calls;
  assert.equal(url, 'https://api.sarvam.ai/speech-to-text');
  assert.equal(request.headers['api-subscription-key'], key);
  assert.equal(request.method, 'POST');
  assert.equal(request.redirect, 'error');
  assert.equal(body.get('model'), 'saaras:v4');
  assert.equal(body.get('mode'), 'codemix');
  assert.ok(JSON.parse(body.get('keyterms')).includes('resistor'));
  assert.equal(body.get('file').type, 'audio/wav');
  assert.deepEqual(Buffer.from(await body.get('file').arrayBuffer()), sample);
});

test('malformed, oversized or non-mono audio is rejected before using credits', async t => {
  const { send, calls } = await rig(t);
  const stereo = wav();
  stereo.writeUInt16LE(2, 22);
  assert.equal((await send('transcribe', stereo)).status, 400);
  assert.equal((await send('transcribe', Buffer.from('WAVE'))).status, 400);
  assert.equal((await send('transcribe', wav(26))).status, 413);
  assert.equal((await send('transcribe', wav(), { 'content-type': 'audio/webm' })).status, 415);
  assert.equal(calls.length, 0);
});

test('silent speech is recoverable', async t => {
  const { send } = await rig(t, () => ({ transcript: ' ' }));
  assert.equal((await send('transcribe', wav())).status, 422);
});

test('all ten Indic locales route through Mayura and Bulbul, English skips translation', async t => {
  const sound = wav(0.01).toString('base64');
  const { send, calls } = await rig(t, path => path === '/translate'
    ? { translated_text: 'mock translation' } : { audios: [sound] });
  for (const code of ['hi', 'bn', 'ta', 'te', 'gu', 'kn', 'ml', 'mr', 'pa', 'od', 'en']) {
    const lang = code + '-IN';
    const result = await send('translate', { text: 'What did you measure?', lang });
    const { text } = await result.json();
    assert.equal(text, code === 'en' ? 'What did you measure?' : 'mock translation');
    if (code !== 'en') {
      const call = calls.at(-1);
      assert.equal(call.path, '/translate');
      assert.equal(call.body.model, 'mayura:v1');
      assert.equal(call.body.source_language_code, 'en-IN');
      assert.equal(call.body.target_language_code, lang);
    }
    assert.deepEqual(await (await send('speak', { text, lang })).json(), { audio: sound });
    const call = calls.at(-1);
    assert.equal(call.path, '/text-to-speech');
    assert.equal(call.body.model, 'bulbul:v3');
    assert.equal(call.body.language_code, lang);
    assert.ok(call.body.speaker);
    assert.equal(call.body.output_audio_codec, 'wav');
  }
  assert.equal(calls.length, 21);
});

test('105B selects one contextual question for a Hindi-English prediction', async t => {
  const { send, calls } = await rig(t);
  const response = await send('coach', predict);
  assert.deepEqual(await response.json(), {
    hypothesis: 'link', probe: 'B', expected: null, evidence: null,
    feedback: 'If your idea is right, what voltage should you see at B relative to ground?',
  });
  assert.equal(calls.length, 1);
  const [{ path, body }] = calls;
  assert.equal(path, '/v2/chat/completions');
  assert.equal(body.model, 'sarvam-105b');
  assert.equal(body.reasoning_effort, null);
  const data = JSON.parse(body.messages[1].content);
  assert.deepEqual(data.context, predict.context);
  assert.equal(data.text, predict.text);
  const { json_schema } = body.response_format;
  assert.equal(json_schema.strict, true);
  assert.deepEqual(json_schema.schema.properties.question.enum, Object.keys(data.questions));
  assert.equal(data.questions.predictA, undefined);
});

test('the explanation uses a cited reading and checks evidence separately through Prism', async t => {
  const { send, calls } = await rig(t, path => path === '/v2/systemone'
    ? { answers: { evidence: { noul: 0.82 } } } : chat('evidenceB', 'link', 'unknown'));
  const result = await (await send('coach', explain)).json();
  assert.equal(result.evidence, 0.82);
  assert.match(result.feedback, /0 V at B/);
  const { body } = calls.find(call => call.path === '/v2/systemone');
  assert.equal(body.model, 'sarvam-prism');
  assert.equal(body.questions.evidence.type, 'noul');
  assert.equal(body.state.learner, explain.text);
  assert.deepEqual(body.state.measuredVolts, explain.context.readings);
});

test('Prism downtime and invalid probabilities leave a useful question and no score', async t => {
  const replies = [new Response('busy', { status: 429 }), { answers: { evidence: { noul: 1.9 } } }];
  const { send } = await rig(t, path => path === '/v2/systemone' ? replies.shift() : chat('verify'));
  for (let i = 0; i < 2; i++) {
    const value = await (await send('coach', explain)).json();
    assert.equal(value.evidence, null);
    assert.match(value.feedback, /9\.09 mA/);
  }
});

test('unknown provider output cannot insert a diagnosis or executable content', async t => {
  const replies = [chat('replace the resistor'), chat('__proto__'), chat('plan', 'n/a'), chat('plan', 'supply', 'D'), {}];
  const { send } = await rig(t, () => replies.shift());
  while (replies.length) {
    const response = await send('coach', predict);
    assert.equal(response.status, 502);
    assert.doesNotMatch(await response.text(), /replace the resistor/);
  }
});

test('bad stage, readings, lengths, hidden fault and cross-site requests never reach Sarvam', async t => {
  const { send, calls } = await rig(t);
  for (const bad of [
    'not JSON', null, { ...predict, lang: 'xx' }, { ...predict, stage: 'solve' },
    { ...predict, text: 'x'.repeat(601) }, { ...predict, text: '   ' },
    ...[{ fault: 'link' }, { readings: { B: 19 } }, { readings: { D: 0 } },
      { repair: 'link' }, { current: 3 }, { resistance: 0 }].map(change =>
      ({ ...predict, context: { ...predict.context, ...change } })),
  ]) assert.equal((await send('coach', bad)).status, 400);
  assert.equal((await send('coach', 'x'.repeat(13_000))).status, 413);
  assert.equal((await send('coach', predict, { origin: 'https://different.example' })).status, 403);
  assert.equal(calls.length, 0);
});

test('provider failures neither disclose credentials nor consume retry credits', async t => {
  const replies = [new Response(key, { status: 401 }), new Response(key, { status: 429 })];
  const { send, calls } = await rig(t, () => replies.shift());
  for (const status of [502, 429]) {
    const result = await send('coach', predict);
    assert.equal(result.status, status);
    assert.ok(!(await result.text()).includes(key));
  }
  assert.equal(calls.length, 2);
});

test('the IP limit resets in a minute and disregards client-supplied forwarding headers', async t => {
  let clock = 1;
  const { send, calls } = await rig(t, undefined, { perMinute: 1, now: () => clock });
  assert.equal((await send('coach', predict)).status, 200);
  assert.equal((await send('coach', predict, { 'x-forwarded-for': '192.0.2.1' })).status, 429);
  clock += 60_000;
  assert.equal((await send('coach', predict)).status, 200);
  assert.equal(calls.length, 2);
});

test('the call budget counts Prism and lets the last available call go to coaching', async t => {
  let clock = 1;
  const { get, send, calls } = await rig(t, () => chat('reason'), { daily: 3, now: () => clock });
  assert.equal((await send('coach', explain)).status, 200);
  assert.equal((await send('coach', explain)).status, 200);
  assert.equal((await send('coach', explain)).status, 429);
  assert.equal(calls.length, 3);
  assert.equal(calls.filter(call => call.path === '/v2/systemone').length, 1);
  assert.equal((await (await get('/api/status')).json()).live, false);
  clock += 86_400_000;
  assert.equal((await (await get('/api/status')).json()).live, true);
});

test('six simultaneous requests can proceed while additional work is refused', { timeout: 5000 }, async t => {
  const ready = Promise.withResolvers();
  const finish = Promise.withResolvers();
  let count = 0;
  const { send } = await rig(t, async () => {
    if (++count === 6) ready.resolve();
    await finish.promise;
    return chat('plan');
  });
  const running = Array.from({ length: 6 }, () => send('coach', predict));
  try {
    await ready.promise;
    assert.equal((await send('coach', predict)).status, 429);
  } finally {
    finish.resolve();
  }
  for (const response of await Promise.all(running)) assert.equal(response.status, 200);
  assert.equal((await send('coach', predict)).status, 200);
});

test('Hindi voice predictions map to editable voltage controls, including zero', async t => {
  const { send } = await rig(t, () => chat('predictB', 'link', 'B', 'zero'));
  const result = await (await send('coach', { ...predict, text: 'जम्पर ढीला है। B पर शून्य वोल्ट होंगे।' })).json();
  assert.equal(result.expected, 0);
  assert.equal(result.probe, 'B');
});

test('a spoken rail refers to the current board and a missing probe never runs a measurement', async t => {
  const replies = [chat('predictB','led','B','rail'), chat('plan','unknown','unknown','zero'), chat('checkA','unknown','A','forward')];
  const { send } = await rig(t, () => replies.shift());
  const sample = {...predict, context:{supply:3.6,resistance:470,readings:{A:3.6}}};
  for(const expected of [3.6, null, null]) {
    const result=await (await send('coach',sample)).json();
    assert.equal(result.expected,expected);
  }
});

test('Dictate cleans a recorded lab note and returns editable raw words on degradation', async t => {
  const raw = 'Um, C read five volts.';
  const cleaned = 'C read 5 V.';
  let degraded = null;
  const { send, calls } = await rig(t, () => ({
    transcript: raw, text: cleaned, language_code: 'en-IN', degraded,
  }));
  const sample = wav();
  const cleanReply = await send('dictate', sample);
  assert.equal(cleanReply.status, 200);
  assert.deepEqual(await cleanReply.json(), {
    transcript: cleaned, raw, degraded: false, language: 'en-IN',
  });
  const [{ path, body, request }] = calls;
  assert.equal(path, '/v2/dictate');
  assert.equal(request.headers['api-subscription-key'], key);
  assert.equal(body.get('model'), 'dictate-v1');
  assert.equal(body.get('mode'), 'codemix');
  assert.equal(JSON.parse(body.get('style')).preset, 'clean');
  assert.deepEqual(Buffer.from(await body.get('file').arrayBuffer()), sample);

  degraded = 'timeout';
  assert.deepEqual(await (await send('dictate', sample)).json(), {
    transcript: raw, raw, degraded: true, language: 'en-IN',
  });
  assert.equal((await send('dictate', Buffer.from('WAVE'))).status, 400);
  assert.equal(calls.length, 2);
});

test('spoken viva uses only the configured agent and enforces its own session allowance', async t => {
  const voiceAgent = { key: 'viva-secret', org: 'org-1', workspace: 'work-2', agent: 'app-3', daily: 1 };
  const signed = { url: 'wss://apps.sarvam.ai/viva?session=short-lived', reference_id: 'test-ref' };
  const { get, calls } = await rig(t, () => signed, { voiceAgent });
  const status = await (await get('/api/status')).json();
  assert.equal(status.voiceViva, true);
  assert.ok(!JSON.stringify(status).includes(voiceAgent.key));
  const route = '/api/sarvam/orgs/viva/workspaces/viva/apps/viva/url';
  assert.equal((await get(route)).status, 403);
  const origin = (await get('/api/status')).url.split('/api/')[0];
  const start = suffix => fetch(origin + route + suffix, { headers: { 'x-api-key': 'bolocircuit' } });
  assert.deepEqual(await (await start('?version=99')).json(), signed);
  assert.equal((await start('')).status, 429);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://apps.sarvam.ai/api/app-runtime/orgs/org-1/workspaces/work-2/apps/app-3/url?interaction_type=call&version=3');
  assert.equal(calls[0].request.headers['X-API-Key'], voiceAgent.key);
});

test('the demo MP4 supports metadata, byte ranges and a full download', async t => {
  const { get } = await rig(t);
  const url = (await get('/api/status')).url.replace('/api/status', '/BoloCircuit-Demo-Narrated.mp4');
  const metadata = await fetch(url, { method: 'HEAD' });
  assert.equal(metadata.status, 200);
  assert.equal(metadata.headers.get('content-type'), 'video/mp4');
  const size = Number(metadata.headers.get('content-length'));
  assert.ok(size > 16);
  const segment = await fetch(url, { headers: { range: 'bytes=0-15' } });
  assert.equal(segment.status, 206);
  assert.equal(segment.headers.get('content-range'), 'bytes 0-15/' + size);
  assert.equal(Buffer.from(await segment.arrayBuffer()).toString('ascii', 4, 8), 'ftyp');
  const tail = await fetch(url, { headers: { range: 'bytes=-16' } });
  assert.equal(tail.headers.get('content-range'), 'bytes ' + (size - 16) + '-' + (size - 1) + '/' + size);
  assert.equal((await tail.arrayBuffer()).byteLength, 16);
  const invalid = await fetch(url, { headers: { range: 'bytes=' + size + '-' } });
  assert.equal(invalid.status, 416);
  const download = await fetch(url);
  assert.equal(download.status, 200);
  assert.equal((await download.arrayBuffer()).byteLength, size);
  const captions = await get('/narration.vtt');
  assert.equal(captions.status, 200);
  assert.match(captions.headers.get('content-type'), /^text\/vtt/);
  assert.match(await captions.text(), /^WEBVTT/);
});

test('Cowork sends only aggregate counts, returns public text and applies a separate budget', async t => {
  const counts = { solved_boards: 2, first_fix_count: 1, probes: {
    A: { correct: 0, predictions: 0 }, B: { correct: 1, predictions: 2 }, C: { correct: 2, predictions: 2 },
  } };
  const { calls, get, send } = await rig(t, path => {
    if (path === '/v1/conversations') return { id: 'session_test' };
    return new Response([
      'data: {"type":"reasoning-delta","delta":"hidden"}',
      'data: {"type":"text-delta","delta":"Measure B and C."}',
      'data: {"type":"finish","finishReason":"stop"}', '',
    ].join('\r\n\r\n'), { headers: { 'content-type': 'text/event-stream' } });
  }, { cowork: { key: 'cowork-secret', agent: 'study_coach' }, coworkDaily: 1 });
  assert.equal((await (await get('/api/status')).json()).coworkStudyPlan, true);
  assert.equal((await send('cowork', { ...counts, note: 'private' })).status, 400);
  const response = await send('cowork', counts);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { text: 'Measure B and C.' });
  assert.deepEqual(calls.map(call => call.path), ['/v1/conversations', '/v1/responses']);
  assert.equal(calls[1].request.headers.authorization, 'Bearer cowork-secret');
  assert.equal(calls[0].request.headers['x-panja-origin'], undefined);
  assert.equal(calls[1].body.stream, true);
  assert.deepEqual(JSON.parse(calls[1].body.message.parts[0].text.split('\n').at(-1)), counts);
  assert.equal((await (await get('/api/status')).json()).coworkStudyPlan, undefined);
  assert.equal((await send('cowork', counts)).status, 429);
});

test('Cowork rejects incomplete provider output and remains optional', async t => {
  const counts = { solved_boards: 1, first_fix_count: 0, probes: {
    A: { correct: 0, predictions: 0 }, B: { correct: 0, predictions: 0 }, C: { correct: 0, predictions: 0 },
  } };
  const configured = await rig(t, path => path === '/v1/conversations' ? { id: 'session_test' } :
    new Response('data: {"type":"text-delta","delta":"partial"}\n\n', {
      headers: { 'content-type': 'text/event-stream' },
    }), { cowork: { key, agent: 'study_coach' } });
  assert.equal((await configured.send('cowork', counts)).status, 502);
  const disabled = await rig(t);
  assert.equal((await disabled.send('cowork', counts)).status, 503);
  assert.equal(disabled.calls.length, 0);
});
