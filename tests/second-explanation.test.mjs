import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSarvam, ProviderError } from '../sarvam.mjs';

test('second explanation uses one bounded Gemma call with the measured evidence', async () => {
  const context = { readings: { C: 5 }, current: 9.09 };
  const api = createSarvam('test', async (url, options) => {
    assert.match(url, /\/v2\/chat\/completions$/);
    const body = JSON.parse(options.body);
    assert.equal(body.model, 'gemma4');
    assert.equal(body.max_tokens, 220);
    assert.deepEqual(JSON.parse(body.messages[1].content).context, context);
    return Response.json({ choices: [{ message: { content: 'Explanation' } }] });
  });
  assert.deepEqual(await api.secondExplanation({ text: 'C was 5 V', lang: 'en-IN', context }, new AbortController().signal), { text: 'Explanation' });
});

test('empty provider reply produces a recoverable error', async () => {
  const api = createSarvam('test', async () => Response.json({ choices: [] }));
  await assert.rejects(api.secondExplanation({}, new AbortController().signal), ProviderError);
});
