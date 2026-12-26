import { createServer } from 'node:http';
import { readFile, realpath, stat } from 'node:fs/promises';
import { extname, isAbsolute, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createLabApi, HttpError, labError } from './api.mjs';

const publicDir = fileURLToPath(new URL('./public/', import.meta.url));
const mime = new Map(Object.entries({
  '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.avif': 'image/avif',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf',
  '.mp4': 'video/mp4', '.vtt': 'text/vtt; charset=utf-8', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.ogg': 'audio/ogg',
}));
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
  if (isAbsolute(local) || local.startsWith('..') || !(await stat(target)).isFile()) throw missing;
  const data = await readFile(target);
  res.writeHead(200, { 'content-type': type, 'content-length': data.length, 'cache-control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : data);
}

export function createBoloCircuitServer(options = {}) {
  const serve = createLabApi(options);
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
      if (!path.startsWith('/api/')) {
        if (!['GET', 'HEAD'].includes(req.method)) throw new HttpError(405, 'Use GET or HEAD.');
        return await serveStatic(req, res, path);
      }
      const controller = new AbortController();
      res.once('close', () => controller.abort());
      const result = await serve(path, {
        method: req.method, headers: req.headers, peer: req.socket.remoteAddress,
        body: req.iterator({destroyOnReturn:false}),
      }, controller.signal);
      if (!res.destroyed) json(res, 200, result);
    } catch (err) {
      req.resume();
      if (res.destroyed || res.headersSent) return;
      const {status, error} = labError(err);
      json(res, status, {error});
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
    perMinute: envInt('API_PER_MINUTE', 24, 1, 10000),
    daily: envInt('SARVAM_DAILY_LIMIT', 300, 0, 100000),
  });
  server.listen(port, host, () => console.log(`BoloCircuit listening on http://${host}:${port}`));
}
