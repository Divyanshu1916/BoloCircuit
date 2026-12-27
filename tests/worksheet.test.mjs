import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createBoloCircuitServer } from '../server.mjs';
import { ProviderError, languages } from '../sarvam.mjs';
import { readWorksheet, WORKSHEET_CALLS } from '../worksheet.mjs';
import { createLabApi } from '../api.mjs';

// All calls are intercepted here. The fixtures are tiny blank images.
const bytes = b64 => Uint8Array.from(atob(b64), x => x.charCodeAt(0));
const png = bytes('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=');
const jpeg = bytes('/9j/4AAQSkZJRgABAgAAAQABAAD//gAQTGF2YzYxLjE5LjEwMQD/2wBDAAgEBAQEBAUFBQUFBQYGBgYGBgYGBgYGBgYHBwcICAgHBwcGBgcHCAgICAkJCQgICAgJCQoKCgwMCwsODg4RERT/xABLAAEBAAAAAAAAAAAAAAAAAAAABwEBAAAAAAAAAAAAAAAAAAAAABABAAAAAAAAAAAAAAAAAAAAABEBAAAAAAAAAAAAAAAAAAAAAP/AABEIAAIAAgMBIgACEQADEQD/2gAMAwEAAhEDEQA/AL+AD//Z');
const input = { image: png, lang: 'hi-IN' };
const key = 'worksheet-test-secret';
const id = '20260707_9f1c2b3a-4d5e-6f70-8a9b-c0d1e2f3a4b5';
const base = 'https://api.sarvam.ai/doc-ai/v1/job/';
const state = status => ({ job_id: id, status });
const output = blocks => ({
  ...state('completed'), type: 'digitise', usage: { pages_failed: 0 },
  documents: [{ status: 'completed', partial: false, pages: [{ status: 'completed', blocks }] }],
});
function rig(...replies) {
  const calls = [];
  const mock = async (url, options) => {
    calls.push({ url, ...options });
    const reply = replies.shift();
    if (reply instanceof Error) throw reply;
    return reply instanceof Response ? reply : Response.json(reply);
  };
  return { calls, run: (item = input, signal) => readWorksheet(item, key, signal, mock) };
}
const statusIs = status => err => err instanceof ProviderError && err.status === status && !err.message.includes(key);

test('Document AI parses a mixed worksheet into an ordered, editable note without following URLs', async () => {
  const { run, calls } = rig(state('pending'), { ...state('completed'), results_url: 'https://invalid.example' },
    output([
      { reading_order: 2, text: '<table><tr><td>B</td><td>5 V</td></tr><tr><td>C</td><td>0 V</td></tr></table>' },
      { reading_order: 1, text: 'माप &amp; अनुमान\u0000' },
    ]));
  assert.deepEqual(await run(), { text: 'माप & अनुमान\nB 5 V\nC 0 V' });
  assert.deepEqual(calls.map(c => c.url), [base + 'parse', base + id + '/status', base + id + '/results']);
  assert.deepEqual(calls.map(c => c.method), ['POST', 'GET', 'GET']);
  for (const c of calls) {
    assert.equal(c.redirect, 'error');
    assert.equal(c.headers['api-subscription-key'], key);
    assert.ok(c.signal instanceof AbortSignal);
  }
  const form = calls[0].body;
  assert.ok(form instanceof FormData);
  assert.ok(calls[0].headers['Idempotency-Key']);
  assert.equal(form.get('language'), 'hi-IN');
  assert.equal(form.get('output_format'), 'json');
  assert.equal(form.get('content_type'), 'mixed');
  assert.equal(form.get('model'), 'sarvam-vision-v1');
  assert.equal(form.get('file').name, 'worksheet.png');
  assert.equal(form.get('file').type, 'image/png');
  assert.deepEqual(new Uint8Array(await form.get('file').arrayBuffer()), png);
  assert.equal(form.has('source_url'), false);
});

test('each practice language is passed unchanged for JPEG, with safe truncation at 600 units', async () => {
  for (const lang of languages) {
    const { run, calls } = rig(state('pending'), state('completed'), output([{ text: 'x'.repeat(599) + '🔋 extra' }]));
    assert.deepEqual(await run({ image: jpeg, lang }), { text: 'x'.repeat(599) });
    assert.equal(calls[0].body.get('language'), lang);
    assert.equal(calls[0].body.get('file').type, 'image/jpeg');
  }
});

test('bad image, language, missing key and cancellation cost no remote calls', async () => {
  const { run, calls } = rig();
  await assert.rejects(run({ ...input, image: new Uint8Array(1048577) }), statusIs(413));
  await assert.rejects(run({ ...input, image: png.slice(0, -1) }), statusIs(415));
  await assert.rejects(run({ ...input, image: new TextEncoder().encode('<svg></svg>') }), statusIs(415));
  await assert.rejects(run({ ...input, lang: 'or-IN' }), statusIs(400));
  await assert.rejects(run(input, AbortSignal.abort()), statusIs(408));
  await assert.rejects(readWorksheet(input, '', undefined, () => calls.push({})), statusIs(503));
  assert.equal(calls.length, 0);
});

test('a bad job ID, wrong result ID or redirect cannot reroute a worksheet', async () => {
  for (const job_id of ['../x', 'https://invalid.example', 'a%2Fb', 'bad#id', 'a?key=b', '']) {
    const { run, calls } = rig({ job_id, status: 'pending' });
    await assert.rejects(run(), statusIs(502));
    assert.equal(calls.length, 1);
  }
  await assert.rejects(rig(state('pending'), { ...state('completed'), job_id: 'other' }).run(), statusIs(502));
  await assert.rejects(rig(Response.redirect('https://invalid.example')).run(), statusIs(502));
  await assert.rejects(rig(state('pending'), state('completed'), {
    ...output([{ text: 'unrelated' }]), job_id: 'other',
  }).run(), statusIs(422));
});

test('failed, partial, unknown, empty and oversized results never become a note', async () => {
  for (const status of ['failed', 'partially_completed', 'rejected', 'cancelled', 'unexpected']) {
    const { run, calls } = rig(state('pending'), state(status));
    await assert.rejects(run(), statusIs(422));
    assert.equal(calls.length, 2);
  }
  const partial = output([{ text: 'incomplete' }]);
  partial.documents[0].partial = true;
  for (const reply of [output([]), output([{text: '\t  '}]), partial, output([{ text: 'x'.repeat(1048576) }])]) {
    await assert.rejects(rig(state('pending'), state('completed'), reply).run(), statusIs(422));
  }
});

test('status requests honour Retry-After and stop within the declared budget', async t => {
  const intervals = [];
  const timer = globalThis.setTimeout;
  t.mock.method(globalThis, 'setTimeout', (fn, ms) => {
    if (ms === 27_000) return timer(fn, ms);
    intervals.push(ms);
    return timer(fn, 0);
  });
  const pending = () => Response.json(state('running'), { headers: { 'Retry-After': '3' } });
  const polls = Array.from({ length: WORKSHEET_CALLS - 3 }, pending);
  const { run, calls } = rig(state('pending'), ...polls, state('completed'), output([{ text: 'B 5 V' }]));
  assert.deepEqual(await run(), { text: 'B 5 V' });
  assert.equal(calls.length, WORKSHEET_CALLS);
  assert.deepEqual(intervals, Array(7).fill(3000));
  const stuck = rig(state('pending'), ...Array.from({ length: 8 }, pending));
  await assert.rejects(stuck.run(), statusIs(504));
  assert.equal(stuck.calls.length, WORKSHEET_CALLS - 1);
  const delayed = Response.json(state('pending'), { headers: { 'Retry-After': '30' } });
  await assert.rejects(rig(state('pending'), delayed).run(), statusIs(504));
});

test('errors and busy responses never expose credentials or trigger a second upload', async () => {
  for (const err of [new Error(key), new Response(key, { status: 401 }), new Response(key), new Response(key, { status: 429 })]) {
    const { run, calls } = rig(err);
    await assert.rejects(run(), statusIs(err.status === 429 ? 429 : 502));
    assert.equal(calls.length, 1);
  }
});

test('worksheet API checks the MIME type before reserving the full polling budget', async () => {
  let calls = 0;
  const replies = [state('pending'), state('completed'), output([{ text: 'B = 5 V' }])];
  const handle = createLabApi({
    apiKey: key, daily: WORKSHEET_CALLS, fetchImpl: async () => Response.json(replies[calls++]),
  });
  const send = type => handle('/api/worksheet', {
    method: 'POST', headers: { 'content-type': type, 'x-practice-language': 'hi-IN' },
    body: [png], peer: '127.0.0.1',
  }, new AbortController().signal);
  await assert.rejects(send('application/pdf'), { status: 415 });
  await assert.rejects(send('image/jpeg'), { status: 400 });
  assert.equal(calls, 0);
  assert.deepEqual(await send('image/png'), { text: 'B = 5 V' });
  await assert.rejects(send('image/png'), { status: 429 });
  assert.equal(calls, 3);
});

test('Render worksheet route parses an image once and returns the reviewed draft format', async t => {
  const calls = [];
  const server = createBoloCircuitServer({
    apiKey: key,
    daily: WORKSHEET_CALLS,
    fetchImpl: async url => {
      calls.push(url);
      const response = url.endsWith('/parse') ? state('pending')
        : url.endsWith('/status') ? state('completed')
        : output([{ text: 'C measured 5 V.' }]);
      return Response.json(response);
    },
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(resolve => server.close(resolve)));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const send = body => fetch(origin + '/api/worksheet', {
    method: 'POST',
    headers: { origin, 'content-type': 'image/png', 'x-practice-language': 'en-IN' },
    body,
  });
  assert.equal((await send(png.slice(0, -1))).status, 415);
  assert.deepEqual(await (await send(png)).json(), { text: 'C measured 5 V.' });
  assert.equal((await send(png)).status, 429);
  assert.deepEqual(calls, [base + 'parse', base + id + '/status', base + id + '/results']);
});
