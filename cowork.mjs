import { randomUUID } from 'node:crypto';
import { ProviderError } from './sarvam.mjs';

const base = 'https://chat.sarvamclaw.sarvam.ai';
const validId = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value);
// Native Cowork agents use a regular chat session. The Managed Agents origin
// selects deployed, versioned agents instead.
const unavailable = () => new ProviderError(502, 'Cowork could not generate a study plan. You can copy the request and open Cowork.');

async function readPlan(response) {
  if (!response.body || !response.headers.get('content-type')?.startsWith('text/event-stream')) throw unavailable();
  let pending = '';
  let plan = '';
  let characters = 0;
  for await (const chunk of response.body.pipeThrough(new TextDecoderStream())) {
    characters += chunk.length;
    if (characters > 256_000) throw unavailable();
    pending += chunk;
    let newline;
    while ((newline = pending.indexOf('\n')) !== -1) {
      const line = pending.slice(0, newline).trimEnd();
      pending = pending.slice(newline + 1);
      if (!line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') throw unavailable();
      const event = JSON.parse(payload);
      if (event.type === 'text-delta' && typeof event.delta === 'string') plan += event.delta;
      if (plan.length > 6000 || ['error', 'abort', 'tool-input-available', 'data-turn-limit', 'data-stopped', 'data-stream-interrupted', 'data-clarify-request', 'data-auth-request'].includes(event.type)) throw unavailable();
      if (event.type === 'finish') {
        if (event.finishReason !== 'stop' || !plan.trim()) throw unavailable();
        return plan.trim();
      }
    }
  }
  throw unavailable();
}

export function createCowork({ key, agent } = {}, fetchImpl = globalThis.fetch) {
  if (!key?.trim() || !validId(agent)) return null;
  const headers = {
    authorization: `Bearer ${key.trim()}`,
    'content-type': 'application/json',
  };
  return async (summary, signal) => {
    const until = AbortSignal.any([signal, AbortSignal.timeout(55_000)]);
    const post = (path, body) => fetchImpl(base + path, {
      method: 'POST', headers, body: JSON.stringify(body), signal: until, redirect: 'error',
    });
    try {
      const session = await post('/v1/conversations', { agentId: agent });
      if ([401, 403, 404].includes(session.status)) {
        throw new ProviderError(502, 'This server key cannot access the Cowork coach in its workspace. You can copy the request instead.');
      }
      if (!session.ok) throw unavailable();
      const { id } = await session.json();
      if (!validId(id)) throw unavailable();
      const text = [
        'Make one 10-minute, text-only BoloCircuit study plan from these aggregate simulation counts.',
        'Use the virtual circuit and focus on the weakest tested probe. Treat untested probes as unknown.',
        'Ask the learner to predict, measure enough points to isolate a fault, choose a repair, then explain the evidence.',
        'Use no tools, connectors, files or external actions. Keep your reply under 300 words.',
        JSON.stringify(summary),
      ].join('\n');
      const reply = await post('/v1/responses', {
        id, agentId: agent, stream: true, message: { id: randomUUID(), role: 'user', parts: [{ type: 'text', text }] },
      });
      if (!reply.ok) throw unavailable();
      return { text: await readPlan(reply) };
    } catch (error) {
      if (error instanceof ProviderError) throw error;
      if (until.aborted) throw new ProviderError(504, 'Cowork timed out. Try the copy option instead.');
      throw unavailable();
    }
  };
}
