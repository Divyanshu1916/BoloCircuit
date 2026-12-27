// Instructor-only, billable Content Studio task. Never call this from a web request.
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';

const source = new URL('../public/BoloCircuit-Field-Guide-Recap.mp4', import.meta.url);
const recapHash = 'dadc0ea806f8e1faa2cad3a57baf6cde1fb964c612f5ec29022828dab3ffb7e2';
const jobs = 'https://api.sarvam.ai/dubbing/jobs';
const MiB = 1024 * 1024;
class DubError extends Error {}

// Only accept signed Sarvam media endpoints or Azure Blob storage. No redirects,
// credentials, arbitrary ports, or API key on either of the file transfers.
function signed(value, direction) {
  const url = typeof value === 'string' && URL.canParse(value) ? new URL(value) : null;
  if (!url || url.protocol !== 'https:' || url.port || url.username || url.password ||
      url.hash || !url.searchParams.get('sig') ||
      !(url.hostname === 'api.sarvam.ai' && url.pathname.startsWith('/dubbing/' + direction + '/') ||
        /^[a-z0-9]{3,24}\.blob\.core\.windows\.net$/.test(url.hostname))) {
    throw new DubError('Unrecognised signed media link. Check the job in Content Studio.');
  }
  return url.href;
}

async function bytes(response, limit) {
  if (!response.body) throw new DubError('Empty response from the dubbing service.');
  const chunks = [];
  let total = 0;
  for await (const chunk of response.body) {
    total += chunk.length;
    if (total > limit) throw new DubError('Unexpectedly large dubbing response.');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, total);
}

// The only input file is the exact 15-second field-guide clip shipped with this release.
export async function dubDemo({ confirmed, key, fetchImpl, wait = sleep }) {
  if (confirmed !== true) throw new DubError('This uploads the field-guide recap and spends credits. Pass --confirm to proceed.');
  if (!key?.trim()) throw new DubError('Set SARVAM_API_KEY in your local .env first.');
  try {
    const file = await lstat(source);
    if (!file.isFile() || file.size !== 394331) throw new DubError('Expected the bundled 15-second field-guide recap.');
    const media = await readFile(source);
    if (createHash('sha256').update(media).digest('hex') !== recapHash) {
      throw new DubError('The recap has changed. No video was uploaded.');
    }
    const deadline = AbortSignal.timeout(600_000);
    async function request(url, options) {
      const signal = AbortSignal.any([deadline, AbortSignal.timeout(30_000)]);
      const response = await fetchImpl(url, { ...options, redirect: 'error', signal });
      if (!response.ok) {
        await response.body?.cancel();
        throw new DubError(`Dubbing request failed (HTTP ${response.status}).`);
      }
      return response;
    }
    async function api(path, method = 'GET', payload) {
      const headers = { 'api-subscription-key': key.trim() };
      if (payload) headers['content-type'] = 'application/json';
      const response = await request(jobs + path, { method, headers, body: JSON.stringify(payload) });
      const result = JSON.parse((await bytes(response, MiB)).toString('utf8'));
      if (result?.status !== 'success' || !result.data) throw new DubError('Unexpected dubbing response.');
      return result.data;
    }
    const job = await api('', 'POST', {
      job_name: 'BoloCircuit Hindi field-guide recap', src_lang: 'en-IN', target_langs: ['hi-IN'],
      export_options: ['video', 'vtt'], editor_flow: false,
      num_speakers: 1, voice_cloning: false, voice_id: 'ishita',
    });
    if (typeof job.job_id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(job.job_id) ||
        job.voice_cloning !== false) {
      throw new DubError('Could not confirm a single preset-voice job. No video was uploaded.');
    }
    const upload = await request(signed(job.upload_url, 'uploads'), {
      method: 'PUT', body: media,
      headers: { 'content-type': 'video/mp4', 'x-ms-blob-type': 'BlockBlob' },
    });
    await upload.body?.cancel();
    const path = '/' + job.job_id;
    await api(path + '/start', 'POST');
    let finished = false;
    for (let poll = 0; poll < 120; poll++) {
      if (poll) await wait(5000, undefined, { signal: deadline });
      if (!finished) {
        const { status } = await api(path + '/live-status');
        if (['failed', 'partial_failure', 'cancelled'].includes(status)) throw new DubError('Dubbing failed.');
        if (status !== 'completed') continue;
        finished = true;
      }
      const { exports } = await api(path + '/export-status');
      if (!Array.isArray(exports)) throw new DubError('Invalid export list.');
      const [video, captions] = ['video', 'vtt'].map(type =>
        exports.find(row => row?.target_language === 'hi-IN' && row.export_type === type && !row.is_stale));
      if ([video, captions].some(item => ['failed', 'cancelled'].includes(item?.status))) {
        throw new DubError('The Hindi export failed.');
      }
      if (![video, captions].every(item => item?.status === 'completed' && item.download_url)) continue;
      const links = [video, captions].map(item => signed(item.download_url, 'exports'));
      const mp4 = await bytes(await request(links[0], { method: 'GET' }), 32 * MiB);
      const vtt = await bytes(await request(links[1], { method: 'GET' }), MiB);
      if (mp4.toString('ascii', 4, 8) !== 'ftyp' ||
          !/^\uFEFF?WEBVTT(?:[ \t].*)?\r?\n/.test(vtt.toString('utf8'))) {
        throw new DubError('Expected an MP4 and WebVTT captions. Review the exports in Content Studio.');
      }
      return { mp4, vtt };
    }
    throw new DubError('Waiting for the Hindi exports timed out.');
  } catch (error) {
    // Network errors and provider bodies may include signed URLs. Never log them.
    if (error instanceof DubError) throw error;
    throw new DubError('Dubbing stopped. Check the recap file, connection and job status.');
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    try { process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url))); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    const result = await dubDemo({
      confirmed: process.argv.length === 3 && process.argv[2] === '--confirm',
      key: process.env.SARVAM_API_KEY, fetchImpl: globalThis.fetch,
    });
    const root = fileURLToPath(new URL('../exports', import.meta.url));
    await mkdir(root, { recursive: true, mode: 0o700 });
    if (!(await lstat(root)).isDirectory()) throw new DubError('Expected a local exports directory.');
    const folder = await mkdtemp(join(root, 'hindi-'));
    for (const [type, data] of Object.entries(result)) {
      await writeFile(join(folder, 'BoloCircuit-Field-Guide-hi.' + type), data, { flag: 'wx', mode: 0o600 });
    }
    console.log('Review the Hindi video and subtitles in', folder);
  } catch (error) {
    console.error(error instanceof DubError ? error.message : 'Could not read configuration or save local exports.');
    console.error('Check Content Studio for an existing job before retrying. Each new run can cost credits.');
    process.exitCode = 1;
  }
}
