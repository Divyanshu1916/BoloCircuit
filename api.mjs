import { createSarvam, languages, products, ProviderError } from './sarvam.mjs';
import { readWorksheet, WORKSHEET_CALLS } from './worksheet.mjs';

const routes = new Map(['transcribe', 'speak', 'translate', 'secondExplanation', 'coach', 'dictate', 'viva', 'worksheet'].map(name => ['/api/' + name, name]));
const maxWav = 44 + 25 * 16000 * 2;

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function checkOrigin(headers) {
  if (headers['sec-fetch-site'] === 'cross-site') throw new HttpError(403, 'Cross-site request refused.');
  if (!headers.origin) return;
  let origin;
  try {
    origin = new URL(headers.origin);
  } catch {
    throw new HttpError(403, 'Invalid origin.');
  }
  if (!['http:', 'https:'].includes(origin.protocol) || origin.host !== headers.host?.toLowerCase()) {
    throw new HttpError(403, 'Use this site’s own API.');
  }
}

async function readBody(req, type, limit) {
  const media = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
  if (media !== type || req.headers['content-encoding']) throw new HttpError(415, 'Expected uncompressed ' + type + '.');
  const tooBig = new HttpError(413, 'Request too large.');
  if (Number(req.headers['content-length']) > limit) throw tooBig;
  const chunks = [];
  let bytes = 0;
  for await (const chunk of req.body || []) {
    bytes += chunk.length;
    if (bytes > limit) throw tooBig;
    chunks.push(chunk);
  }
  const output = new Uint8Array(bytes);
  let offset = 0;
  for (const chunk of chunks) { output.set(chunk, offset); offset += chunk.length; }
  return output;
}

// The recorder writes the canonical 44-byte little-endian PCM header.
function checkWave(wav) {
  const view = new DataView(wav.buffer, wav.byteOffset, wav.length);
  const ascii = (a, b) => String.fromCharCode(...wav.slice(a, b));
  const u16 = n => view.getUint16(n, true);
  const u32 = n => view.getUint32(n, true);
  if (wav.length <= 44 || wav.length % 2 ||
      ascii(0, 4) !== 'RIFF' || u32(4) !== wav.length - 8 ||
      ascii(8, 16) !== 'WAVEfmt ' || u32(16) !== 16 ||
      u16(20) !== 1 || u16(22) !== 1 || u32(24) !== 16000 ||
      u32(28) !== 32000 || u16(32) !== 2 || u16(34) !== 16 ||
      ascii(36, 40) !== 'data' || u32(40) !== wav.length - 44) {
    throw new HttpError(400, 'Use a mono 16 kHz 16-bit PCM WAV recording of up to 25 seconds.');
  }
  return wav;
}

const fields = (obj, allowed) => obj && typeof obj === 'object' && !Array.isArray(obj) &&
  Object.keys(obj).every(key => allowed.includes(key));
const inRange = (v, min, max) => Number.isFinite(v) && min <= v && v <= max;
const validText = (value, limit) => typeof value === 'string' && value.isWellFormed() &&
  value.trim().length > 0 && value.length <= limit && !/[\x00-\x08\x0B\x0C\x0E-\x1F]/.test(value);

async function parseInput(req, route) {
  if (route === 'worksheet') {
    const lang = req.headers['x-practice-language'];
    if (!languages.includes(lang)) throw new HttpError(400, 'Unsupported worksheet language.');
    const type = req.headers['content-type']?.split(';')[0].trim().toLowerCase();
    if (!['image/png', 'image/jpeg'].includes(type)) throw new HttpError(415, 'Choose a PNG or JPEG.');
    const image = await readBody(req, type, 1024 * 1024);
    const signature = type === 'image/png' ? [137,80,78,71,13,10,26,10] : [255,216,255];
    if (!signature.every((v,i) => v === image[i])) throw new HttpError(400, 'Check the image format.');
    return {image, lang};
  }
  if (route === 'transcribe' || route === 'dictate') return checkWave(await readBody(req, 'audio/wav', maxWav));
  const raw = await readBody(req, 'application/json', 12_288);
  let input;
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw new HttpError(400, 'Malformed JSON.');
  }
  const coach = route === 'secondExplanation' || route === 'coach' || route === 'viva';
  if (!fields(input, coach ? ['text', 'lang', 'stage', 'context'] : ['text', 'lang']) ||
      !validText(input.text, 600) || !languages.includes(input.lang)) {
    throw new HttpError(400, 'Provide 1–600 characters and a supported language.');
  }
  input.text = input.text.trim();
  if (!coach) return input;
  const { stage, context: c } = input;
  if (!['predict', 'explain'].includes(stage) ||
      !fields(c, ['supply', 'resistance', 'readings', 'repair', 'current']) ||
      !inRange(c.supply, 0, 24) || !inRange(c.resistance, 1, 1_000_000) ||
      !fields(c.readings, ['A', 'B', 'C']) || !Object.values(c.readings).every(v => inRange(v, 0, c.supply)) ||
      (c.repair != null && (stage !== 'explain' || !validText(c.repair, 100))) ||
      (c.current != null && (stage !== 'explain' || !inRange(c.current, 0, 24_000)))) {
    throw new HttpError(400, 'Invalid stage, circuit values or measurements.');
  }
  if (route === 'viva' && (stage !== 'explain' || c.current == null || !c.repair ||
      !Object.keys(c.readings).length || c.supply <= 2)) {
    throw new HttpError(400, 'A viva needs measurements and a completed repair.');
  }
  if (route === 'secondExplanation' && (stage !== 'explain' || !c.repair || c.current == null || !Object.keys(c.readings).length)) {
    throw new HttpError(400, 'Repair the board and take a reading first.');
  }
  return input;
}

// Process-local guardrails for a single-instance demo. Never trust client IP headers.
function limits(perMinute, daily, now) {
  let minute = 0, day = 0, used = 0;
  const peers = new Map();
  const checkDay = () => {
    const time = now();
    if (time >= day) {
      day = time + 86_400_000;
      used = 0;
    }
  };
  return {
    available() {
      checkDay();
      return used < daily;
    },
    checkPeer(address) {
      const time = now();
      if (time >= minute) {
        minute = time + 60_000;
        peers.clear();
      }
      const count = peers.get(address) || 0;
      if (count >= perMinute || (!count && peers.size >= 4096)) {
        throw new HttpError(429, 'Request limit reached. Try again in a minute.');
      }
      peers.set(address, count + 1);
    },
    reserve(wantsPrism, cost = 1) {
      checkDay();
      if (used + cost > daily) throw new HttpError(429, 'Daily demo limit reached. Continue locally.');
      used += cost;
      if (!wantsPrism || used >= daily) return false;
      used++;
      return true;
    },
  };
}


export function createLabApi({
  apiKey = '', fetchImpl = globalThis.fetch, perMinute = 24, daily = 300, now = Date.now,
} = {}) {
  const key = apiKey.trim();
  const provider = createSarvam(key, fetchImpl);
  const budget = limits(perMinute, daily, now);
  let active = 0;
  return async function handle(path, req, signal) {
    if (path === '/api/status' && req.method === 'GET') {
      return { live: Boolean(key) && budget.available(), products: [...products, 'Document AI'] };
    }
    const route = routes.get(path);
    if (!route) throw new HttpError(path === '/api/status' ? 405 : 404, 'Unknown API request.');
    if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
    checkOrigin(req.headers);
    if (!key) throw new HttpError(503, 'Sarvam is not configured. Continue locally.');
    budget.checkPeer(req.peer);
    if (active >= 6) throw new HttpError(429, 'The demo is busy. Try again shortly.');
    active++;
    try {
      const input = await parseInput(req, route);
      signal.throwIfAborted?.();
      if (route === 'translate' && input.lang === 'en-IN') return {text: input.text};
      const checkEvidence = budget.reserve(route === 'coach' && input.stage === 'explain',
        route === 'worksheet' ? WORKSHEET_CALLS : 1);
      if (route === 'worksheet') return await readWorksheet(input, key, signal, fetchImpl);
      return await provider[route](input, signal, checkEvidence);
    } finally {
      active--;
    }
  };
}

export function labError(err) {
  return err instanceof HttpError || err instanceof ProviderError
    ? { status: err.status, error: err.message }
    : { status: 500, error: 'The request could not be completed.' };
}

