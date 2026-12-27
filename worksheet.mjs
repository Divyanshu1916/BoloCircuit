import { ProviderError, languages } from './sarvam.mjs';

// One Parse submission, at most eight status checks and one JSON result.
export const WORKSHEET_CALLS = 10;
const worksheetBase = 'https://api.sarvam.ai/doc-ai/v1/job/';
const worksheetTimeout = () => new ProviderError(504,
  'Document AI is still processing the worksheet. Type your note instead. A new upload can use more credits.');
const worksheetUnreadable = () => new ProviderError(422,
  'Could not read a complete worksheet. Try a clearer crop or type your note.');

export function worksheetFormat(image) {
  if (!(image instanceof Uint8Array)) throw new ProviderError(400, 'Select a worksheet image.');
  if (image.length > 1024 * 1024) throw new ProviderError(413, 'Keep the image at or below 1 MiB.');
  // Never use a supplied filename, extension or MIME type to build the upstream form.
  if (image.length >= 45 && [137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82].every((n,i) => image[i] === n)
      && [73,69,78,68,174,66,96,130].every((n,i) => image[image.length-8+i] === n)) return 'png';
  if (image.length >= 16 && image[0] === 255 && image[1] === 216 && image[2] === 255
      && image.at(-2) === 255 && image.at(-1) === 217) return 'jpeg';
  throw new ProviderError(415, 'Choose a JPEG or PNG image of your worksheet.');
}

// Limit decoded bytes too, including when fetch transparently decompresses /results.
async function worksheetJson(response, limit) {
  if (!response.ok || response.redirected || !response.body || Number(response.headers.get('content-length')) > limit) {
    await response.body?.cancel();
    if (response.status === 429) throw new ProviderError(429, 'Document AI is busy. Wait before trying again.');
    if ([400, 413, 415, 422].includes(response.status)) throw worksheetUnreadable();
    throw new ProviderError(502, 'Document AI is unavailable. Type your note instead.');
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let source = '', bytes = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.byteLength;
      if (bytes > limit) {
        await reader.cancel();
        throw worksheetUnreadable();
      }
      source += decoder.decode(value, { stream: true });
    }
    return JSON.parse(source + decoder.decode());
  } finally {
    reader.releaseLock();
  }
}

function worksheetPause(ms, signal) {
  return new Promise((resolve, reject) => {
    const abort = () => { clearTimeout(timer); reject(worksheetTimeout()); };
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal.addEventListener('abort', abort, { once: true });
    if (signal.aborted) abort();
  });
}

function worksheetNote(result, id) {
  const doc = result?.documents?.[0], page = doc?.pages?.[0];
  if (result?.job_id !== id || result.type !== 'digitise' || result.status !== 'completed'
      || result.usage?.pages_failed || result.documents?.length !== 1
      || doc?.status !== 'completed' || doc.partial || doc.pages?.length !== 1
      || page?.status !== 'completed' || !Array.isArray(page.blocks)) throw worksheetUnreadable();

  // Table blocks contain HTML. Reduce it to text and cell separators without rendering it.
  const note = page.blocks
    .filter(block => typeof block?.text === 'string')
    .sort((a, b) => (a.reading_order ?? Infinity) - (b.reading_order ?? Infinity))
    .map(({ text }) => text.replace(/<\/tr\s*>|<br\s*\/?>/gi, '\n')
      .replace(/<\/t[dh]\s*>/gi, '  ').replace(/<\/?[a-z][^<>]*>/gi, '')
      .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&')
      .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F\u202a-\u202e\u2066-\u2069]/g, '')
      .replace(/\r\n?/g, '\n').replace(/[ \t]+/g, ' ').replace(/ \n/g, '\n').trim())
    .filter(Boolean).join('\n').normalize('NFC');
  if (!note) throw worksheetUnreadable();
  // Match textarea.maxLength and avoid returning a split surrogate pair.
  return { text: note.toWellFormed().slice(0, 600).replace(/[\uD800-\uDBFF]$/, '').trimEnd() };
}

export async function readWorksheet({ image, lang }, key, signal, fetchImpl = globalThis.fetch) {
  const format = worksheetFormat(image);
  if (!languages.includes(lang)) throw new ProviderError(400, 'Select a supported worksheet language.');
  if (!key?.trim()) throw new ProviderError(503, 'Document AI is not configured. Type your note instead.');
  const form = new FormData();
  form.set('file', new Blob([image], { type: 'image/' + format }), 'worksheet.' + format);
  form.set('language', lang);
  form.set('output_format', 'json');
  form.set('content_type', 'mixed');
  form.set('model', 'sarvam-vision-v1');

  const controller = new AbortController();
  const stop = () => controller.abort();
  const timeout = setTimeout(stop, 27_000);
  signal?.addEventListener('abort', stop, { once: true });
  if (signal?.aborted) stop();
  const request = async (path, body) => {
    if (controller.signal.aborted) throw worksheetTimeout();
    const headers = { 'api-subscription-key': key.trim(), accept: 'application/json' };
    if (body) headers['Idempotency-Key'] = crypto.randomUUID();
    const response = await fetchImpl(worksheetBase + path, {
      method: body ? 'POST' : 'GET', headers, body, redirect: 'error', signal: controller.signal,
    });
    const data = await worksheetJson(response, path.endsWith('/results') ? 1_048_576 : 65_536);
    const retry = response.headers.get('retry-after');
    return { data, wait: retry && /^\d+$/.test(retry) ? Number(retry) : 0 };
  };
  try {
    const start = await request('parse', form);
    const id = start.data?.job_id;
    // The API uses UUIDs and date-prefixed IDs. Never follow a URL from the response.
    if (typeof id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(id)) throw new ProviderError();
    let state = start;
    for (let poll = 0; poll < WORKSHEET_CALLS - 2; poll++) {
      if (!['pending', 'running', 'completed'].includes(state.data.status)) throw worksheetUnreadable();
      const seconds = Math.max(poll ? 2 : 0, state.wait);
      if (seconds >= 27) throw worksheetTimeout();
      if (seconds) await worksheetPause(seconds * 1000, controller.signal);
      state = await request(id + '/status');
      if (state.data?.job_id !== id) throw new ProviderError();
      if (state.data.status === 'completed') {
        const result = await request(id + '/results');
        return worksheetNote(result.data, id);
      }
      if (!['pending', 'running'].includes(state.data.status)) throw worksheetUnreadable();
    }
    throw worksheetTimeout();
  } catch (err) {
    if (signal?.aborted) throw new ProviderError(408, 'Worksheet import cancelled.');
    if (controller.signal.aborted) throw worksheetTimeout();
    if (err instanceof ProviderError) throw err;
    throw new ProviderError(502, 'Could not load the worksheet. Continue with a typed note.');
  } finally {
    clearTimeout(timeout);
    signal?.removeEventListener('abort', stop);
  }
}
