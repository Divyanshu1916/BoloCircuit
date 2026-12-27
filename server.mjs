import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream/promises';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createSarvam, languages, products, ProviderError } from './sarvam.mjs';
import { readWorksheet, worksheetFormat, WORKSHEET_CALLS } from './worksheet.mjs';

import { createCowork } from './cowork.mjs';
import { createVoiceAgent, voiceSessionPath } from './voice-agent.mjs';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const mime = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8',
  '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
}));
const routes = new Map(['transcribe', 'dictate', 'speak', 'translate', 'secondExplanation', 'coach', 'worksheet', 'cowork'].map(name => ['/api/' + name, name]));
const maxWav = 44 + 25 * 16000 * 2;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function json(res, status, value) {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' });
  res.end(JSON.stringify(value));
}

async function serveStatic(req, res, path) {
  const missing = new HttpError(404, 'File not found.');
  const file = path === '/' ? 'index.html' : path.slice(1);
  if (!path.startsWith('/') || /[\\:\0]/.test(file) ||
      file.split('/').some(part => !part || part.startsWith('.'))) throw missing;
  const type = mime.get(extname(file));
  if (!type) throw missing;
  const target = await realpath(resolve(publicDir, file)).catch(() => null);
  if (!target) throw missing;
  const local = relative(publicDir, target);
  if (isAbsolute(local) || local.startsWith('..')) throw missing;
  const info = await stat(target);
  if (!info.isFile()) throw missing;
  if (type === 'video/mp4') return serveVideo(req, res, target, info.size);
  const data = await readFile(target);
  res.writeHead(200, { 'content-type': type, 'content-length': data.length, 'cache-control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : data);
}

async function serveVideo(req, res, file, size) {
  const headers = { 'content-type': 'video/mp4', 'content-length': size,
    'cache-control': 'no-cache', 'accept-ranges': 'bytes' };
  let start = 0, end = size - 1, status = 200;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '');
  if (req.method === 'GET' && range && (range[1] || range[2])) {
    start = range[1] ? Number(range[1]) : Math.max(0, size - Number(range[2]));
    end = range[1] && range[2] ? Math.min(end, Number(range[2])) : end;
    if (start > end || start >= size) {
      res.writeHead(416, { ...headers, 'content-length': 0, 'content-range': 'bytes */' + size });
      return res.end();
    }
    status = 206;
    headers['content-length'] = end - start + 1;
    headers['content-range'] = `bytes ${start}-${end}/${size}`;
  }
  res.writeHead(status, headers);
  if (req.method === 'HEAD' || !size) return res.end();
  await pipeline(createReadStream(file, { start, end }), res);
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
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    bytes += chunk.length;
    if (bytes > limit) throw tooBig;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, bytes);
}

// The recorder writes the canonical 44-byte little-endian PCM header.
function checkWave(wav) {
  if (wav.length <= 44 || wav.length % 2 ||
      wav.toString('latin1', 0, 4) !== 'RIFF' || wav.readUInt32LE(4) !== wav.length - 8 ||
      wav.toString('latin1', 8, 16) !== 'WAVEfmt ' || wav.readUInt32LE(16) !== 16 ||
      wav.readUInt16LE(20) !== 1 || wav.readUInt16LE(22) !== 1 || wav.readUInt32LE(24) !== 16000 ||
      wav.readUInt32LE(28) !== 32000 || wav.readUInt16LE(32) !== 2 || wav.readUInt16LE(34) !== 16 ||
      wav.toString('latin1', 36, 40) !== 'data' || wav.readUInt32LE(40) !== wav.length - 44) {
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
    if ('image/' + worksheetFormat(image) !== type) throw new HttpError(400, 'Check the image format.');
    return { image, lang };
  }
  if (route === 'transcribe' || route === 'dictate') return checkWave(await readBody(req, 'audio/wav', maxWav));
  const raw = await readBody(req, 'application/json', 12_288);
  let input;
  try {
    input = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch {
    throw new HttpError(400, 'Malformed JSON.');
  }
  if (route === 'cowork') {
    const count = (n, max) => Number.isInteger(n) && n >= 0 && n <= max;
    if (!fields(input, ['solved_boards', 'first_fix_count', 'probes']) ||
        !count(input.solved_boards, 20) || !input.solved_boards ||
        !count(input.first_fix_count, input.solved_boards) || !fields(input.probes, ['A', 'B', 'C']) ||
        !['A', 'B', 'C'].every(point => {
          const probe = input.probes[point];
          return fields(probe, ['correct', 'predictions']) && count(probe.predictions, input.solved_boards) &&
            count(probe.correct, probe.predictions);
        })) throw new HttpError(400, 'Provide only valid aggregate lab-book counts.');
    return input;
  }
  const coach = route === 'secondExplanation' || route === 'coach';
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

export function createBoloCircuitServer({
  apiKey = '', fetchImpl = globalThis.fetch, perMinute = 24, daily = 300, now = Date.now, voiceAgent, cowork, coworkDaily = 6,
} = {}) {
  const key = apiKey.trim();
  const createVoiceSession = createVoiceAgent(voiceAgent, fetchImpl, now);
  const generatePlan = createCowork(cowork, fetchImpl);
  const coworkBudget = limits(2, coworkDaily, now);
  const provider = createSarvam(key, fetchImpl);
  const budget = limits(perMinute, daily, now);
  let active = 0;
  return createServer({ requestTimeout: 30_000, headersTimeout: 10_000 }, async (req, res) => {
    res.setHeader('x-content-type-options', 'nosniff');
    res.setHeader('referrer-policy', 'no-referrer');
    res.setHeader('permissions-policy', 'microphone=(self), camera=(), geolocation=()');
    try {
      let path;
      try {
        path = decodeURIComponent(req.url.split('?')[0]);
      } catch {
        throw new HttpError(400, 'Invalid path.');
      }
      if (path === '/api/status' && req.method === 'GET') {
        return json(res, 200, { live: Boolean(key) && budget.available(), products: [...products, 'Token Factory', 'Document AI', ...(createVoiceSession ? ['Voice Agents'] : [])],
          ...(createVoiceSession ? { voiceViva: true } : {}),
          ...(generatePlan && coworkBudget.available() ? { coworkStudyPlan: true } : {}) });
      }
      if (path === voiceSessionPath && createVoiceSession) {
        if (req.method !== 'GET') throw new HttpError(405, 'Use GET.');
        checkOrigin(req.headers);
        if (req.headers['x-api-key'] !== 'bolocircuit') throw new HttpError(403, 'Start the viva from the lab.');
        budget.checkPeer(req.socket.remoteAddress);
        const controller = new AbortController();
        res.once('close', () => controller.abort());
        return json(res, 200, await createVoiceSession(controller.signal));
      }
      if (!path.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Use GET or HEAD.');
        return await serveStatic(req, res, path);
      }
      const route = routes.get(path);
      if (!route) throw new HttpError(path === '/api/status' ? 405 : 404, 'Unknown API request.');
      if (req.method !== 'POST') throw new HttpError(405, 'Use POST.');
      checkOrigin(req.headers);
      if (route === 'cowork' ? !generatePlan : !key) {
        throw new HttpError(503, 'This Sarvam feature is not configured. Continue locally.');
      }
      const routeBudget = route === 'cowork' ? coworkBudget : budget;
      routeBudget.checkPeer(req.socket.remoteAddress);
      if (active >= 6) throw new HttpError(429, 'The demo is busy. Try again shortly.');
      active++;
      const controller = new AbortController();
      res.once('close', () => controller.abort());
      try {
        const input = await parseInput(req, route);
        if (controller.signal.aborted) return;
        if (route === 'translate' && input.lang === 'en-IN') return json(res, 200, { text: input.text });
        if (route === 'cowork') {
          routeBudget.reserve(false);
          return json(res, 200, await generatePlan(input, controller.signal));
        }
        const checkEvidence = budget.reserve(route === 'coach' && input.stage === 'explain',
          route === 'worksheet' ? WORKSHEET_CALLS : 1);
        const result = route === 'worksheet'
          ? await readWorksheet(input, key, controller.signal, fetchImpl)
          : await provider[route](input, controller.signal, checkEvidence);
        return json(res, 200, result);
      } finally {
        active--;
      }
    } catch (err) {
      req.resume();
      if (res.destroyed || res.headersSent) return;
      if (err instanceof HttpError || err instanceof ProviderError) return json(res, err.status, { error: err.message });
      json(res, 500, { error: 'The request could not be completed.' });
    }
  });
}

function envInt(name, fallback, min, max) {
  const value = Number(process.env[name] ?? fallback);
  if (!Number.isInteger(value) || value < min || value > max) throw new Error('Invalid ' + name);
  return value;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    process.loadEnvFile(fileURLToPath(new URL('./.env', import.meta.url)));
  } catch (err) {
    if (err.code !== 'ENOENT') throw err;
  }
  const host = process.env.HOST || (process.env.PORT ? '0.0.0.0' : '127.0.0.1');
  const port = envInt('PORT', 3000, 1, 65535);
  const server = createBoloCircuitServer({
    apiKey: process.env.SARVAM_API_KEY,
    voiceAgent: {
      key: process.env.SARVAM_VOICE_AGENT_KEY,
      org: process.env.SARVAM_VOICE_ORG_ID,
      workspace: process.env.SARVAM_VOICE_WORKSPACE_ID,
      agent: process.env.SARVAM_VOICE_AGENT_ID,
    },
    cowork: {
      key: process.env.SARVAM_COWORK_KEY || process.env.SARVAM_API_KEY,
      agent: process.env.SARVAM_COWORK_AGENT_ID,
    },
    coworkDaily: envInt('SARVAM_COWORK_DAILY_LIMIT', 6, 0, 1000),
    perMinute: envInt('API_PER_MINUTE', 24, 1, 10000),
    daily: envInt('SARVAM_DAILY_LIMIT', 300, 0, 100000),
  });
  server.listen(port, host, () => console.log(`BoloCircuit listening on http://${host}:${port}`));
}

