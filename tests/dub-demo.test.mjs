import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dubDemo } from '../tools/dub-demo.mjs';

const jobs = 'https://api.sarvam.ai/dubbing/jobs';
const path = jobs + '/dub_1';
const token = 'test-key-not-for-network';
const upload = 'https://sampledata.blob.core.windows.net/in/demo?sig=private-upload';
const media = 'https://api.sarvam.ai/dubbing/exports/dub_1/hi-IN/video?sig=private-mp4';
const captions = 'https://api.sarvam.ai/dubbing/exports/dub_1/hi-IN/vtt?sig=private-vtt';
const mp4 = Buffer.from('0000ftypisom');
const vtt = Buffer.from('WEBVTT\n\n00:00:00.000 --> 00:00:02.000\nएलईडी बंद है।\n');
const file = (type, url) => ({
  target_language: 'hi-IN', export_type: type, status: 'completed', is_stale: false, download_url: url,
});
const ok = data => Response.json({ status: 'success', data });

function fixture(overrides = {}) {
  const calls = [];
  const waits = [];
  let live = 0, exports = 0;
  const handlers = {
    [jobs]: () => ok({ job_id: 'dub_1', upload_url: upload, voice_cloning: false }),
    [upload]: () => new Response(null, { status: 201 }),
    [path + '/start']: () => ok({ status: 'processing' }),
    [path + '/live-status']: () => ok({ status: live++ ? 'completed' : 'in_progress' }),
    [path + '/export-status']: () => ok({ exports: [
      { ...file('video', 'skip'), target_language: 'ta-IN' },
      { ...file('vtt', 'stale'), is_stale: true },
      file('video', media),
      exports++ ? file('vtt', captions) : { ...file('vtt', captions), status: 'in_progress' },
    ] }),
    [media]: () => new Response(mp4),
    [captions]: () => new Response(vtt),
    ...overrides,
  };
  const run = options => dubDemo({
    confirmed: true, key: token, wait: async ms => { waits.push(ms); },
    fetchImpl: async (url, init) => {
      calls.push({ url, ...init });
      return handlers[url]();
    },
    ...options,
  });
  return { run, calls, waits };
}

test('dubbing requires both explicit confirmation and a local key', async () => {
  const { run, calls } = fixture();
  await assert.rejects(run({ confirmed: false }), /--confirm/);
  await assert.rejects(run({ key: '  ' }), /SARVAM_API_KEY/);
  assert.equal(calls.length, 0);
});

test('one Hindi preset-voice job uploads only the bounded field-guide clip and waits for both fresh exports', async () => {
  const { run, calls, waits } = fixture();
  assert.deepEqual(await run(), { mp4, vtt });
  assert.deepEqual(waits, [5000, 5000]);
  assert.deepEqual(calls.map(x => x.url), [
    jobs, upload, path + '/start', path + '/live-status', path + '/live-status',
    path + '/export-status', path + '/export-status', media, captions,
  ]);
  assert.deepEqual(JSON.parse(calls[0].body), {
    job_name: 'BoloCircuit Hindi field-guide recap', src_lang: 'en-IN', target_langs: ['hi-IN'],
    export_options: ['video', 'vtt'], editor_flow: false, voice_cloning: false, num_speakers: 1, voice_id: 'ishita',
  });
  assert.deepEqual(calls.slice(0, 3).map(x => x.method), ['POST', 'PUT', 'POST']);
  assert.equal(calls[1].body.length, 394331);
  assert.equal(calls[1].headers['x-ms-blob-type'], 'BlockBlob');
  assert.equal(calls[1].headers['content-type'], 'video/mp4');
  for (const { url, headers, redirect, signal } of calls) {
    assert.equal(redirect, 'error');
    assert.ok(signal instanceof AbortSignal);
    assert.equal(headers?.['api-subscription-key'], url.startsWith(jobs) ? token : undefined);
  }
});

test('no upload without a preset confirmation, valid job ID and allowed signed HTTPS host', async () => {
  for (const fields of [
    { voice_cloning: true }, { voice_cloning: undefined }, { job_id: '../other' },
    { upload_url: 'https://api.sarvam.ai.wrong.test/dubbing/uploads/1?sig=x' },
    { upload_url: 'https://wrong.test@api.sarvam.ai/dubbing/uploads/1?sig=x' },
    { upload_url: 'https://api.sarvam.ai/v2/chat/completions?sig=x' },
    { upload_url: 'https://danger.blob.core.windows.net.wrong.test/movie?sig=x' },
    { upload_url: 'http://api.sarvam.ai/dubbing/uploads/1?sig=x' },
    { upload_url: 'https://api.sarvam.ai/dubbing/uploads/1' },
  ]) {
    const { run, calls } = fixture({
      [jobs]: () => ok({ job_id: 'dub_1', upload_url: upload, voice_cloning: false, ...fields }),
    });
    await assert.rejects(run(), /preset-voice|signed media/);
    assert.equal(calls.length, 1);
  }
});

test('stops on bad links, malformed downloads, failed jobs and transport errors without leaking secrets', async () => {
  for (const override of [
    { [path + '/export-status']: () => ok({ exports: [file('video', media), file('vtt', 'https://wrong.test/?sig=private')] }) },
    { [media]: () => new Response('not an mp4') },
    { [captions]: () => new Response('not subtitles') },
    { [path + '/live-status']: () => ok({ status: 'failed', error_message: token }) },
    { [path + '/export-status']: () => ok({ exports: [{ ...file('video', media), status: 'failed' }] }) },
    { [upload]: () => { throw new Error(upload); } },
    { [jobs]: () => new Response(token, { status: 429 }) },
  ]) {
    const { run } = fixture(override);
    await assert.rejects(run(), error => !/sig=|test-key|private|wrong\.test/.test(error.message));
  }
});

test('never submits a second job while waiting for a slow dubbing pipeline', async () => {
  const { run, calls } = fixture({ [path + '/live-status']: () => ok({ status: 'queued' }) });
  await assert.rejects(run(), /timed out/);
  assert.equal(calls.filter(x => x.url === jobs).length, 1);
  assert.equal(calls.filter(x => x.url.endsWith('live-status')).length, 120);
});
