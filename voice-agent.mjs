import { ProviderError } from './sarvam.mjs';

export const voiceSessionPath = '/api/sarvam/orgs/viva/workspaces/viva/apps/viva/url';

export function createVoiceAgent({ key, org, workspace, agent, daily = 2 } = {}, fetchImpl, now) {
  if (!key?.trim() || ![org, workspace, agent].every(value => /^[-_a-z0-9]{1,128}$/i.test(value || ''))) {
    return null;
  }
  const url = new URL('https://apps.sarvam.ai/api/app-runtime/orgs/' + org + '/workspaces/' + workspace + '/apps/' + agent + '/url');
  url.searchParams.set('interaction_type', 'call');
  url.searchParams.set('version', '3');
  let day, attempts = 0;
  return async function createSession(signal) {
    const today = Math.floor(now() / 86_400_000);
    if (day !== today) {
      day = today;
      attempts = 0;
    }
    if (attempts >= daily) throw new ProviderError(429, 'Today’s spoken viva limit has been reached.');
    attempts++;
    try {
      const response = await fetchImpl(url.href, {
        headers: { 'X-API-Key': key.trim() },
        redirect: 'error',
        signal: AbortSignal.any([signal, AbortSignal.timeout(10_000)]),
      });
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error('Session creation failed');
      }
      const { url: signed, reference_id } = await response.json();
      const target = new URL(signed);
      if (target.protocol !== 'wss:' || !target.hostname.endsWith('.sarvam.ai') ||
          target.username || target.password || typeof reference_id !== 'string' || !reference_id) {
        throw new Error('Invalid session response');
      }
      return { url: signed, reference_id };
    } catch {
      throw new ProviderError(502, 'The spoken viva could not start. You can still type your explanation.');
    }
  };
}
