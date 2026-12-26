import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSarvam, ProviderError, products } from '../sarvam.mjs';
import '../public/engine.js';

// Provider boundary tests. The server has separate checks for PCM and input validation.
const signal = new AbortController().signal;
const sample = new Uint8Array([1, 2, 3, 4]);
const explanation = {
  text: 'दोनों तरफ 5 V था, इसलिए LED को पलटा।',
  lang: 'hi-IN', stage: 'explain',
  context: { supply: 5, resistance: 330, readings: { B: 5, C: 5 }, repair: 'Flip LED', current: 9.09 },
};
function mock(result) {
  const calls = [];
  const api = createSarvam('mock-token', async (url, options) => {
    calls.push({ url, ...options });
    return result instanceof Response ? result : Response.json(result);
  });
  return { api, calls };
}
const choice = topic => ({ choices: [{ message: { content: JSON.stringify({ topic }) } }] });

test('Dictate requests a clean code-mixed note and preserves the raw version for review', async () => {
  assert.ok(products.includes('Dictate'));
  const { api, calls } = mock({
    text: '  C पर 5 V था। ', transcript: ' C पर, आ, 5 V था। ', degraded: null, language_code: 'hi-IN',
  });
  assert.deepEqual(await api.dictate(sample, signal), {
    transcript: 'C पर 5 V था।', raw: 'C पर, आ, 5 V था।', degraded: false, language: 'hi-IN',
  });
  assert.equal(calls.length, 1);
  const [{ url, method, headers, body, redirect }] = calls;
  assert.equal(url, 'https://api.sarvam.ai/v2/dictate');
  assert.equal(method, 'POST');
  assert.equal(headers['api-subscription-key'], 'mock-token');
  assert.equal(redirect, 'error');
  assert.ok(body instanceof FormData);
  assert.equal(body.get('file').type, 'audio/wav');
  assert.deepEqual(new Uint8Array(await body.get('file').arrayBuffer()), sample);
  assert.equal(body.get('model'), 'dictate-v1');
  assert.equal(body.get('language_code'), 'auto');
  assert.equal(body.get('mode'), 'codemix');
  assert.equal(JSON.parse(body.get('style')).preset, 'clean');
  assert.ok(JSON.parse(body.get('vocabulary')).some(({ word }) => word === 'LED'));
});

test('Dictate falls back to raw words on degradation and rejects silence or broken results', async () => {
  for (const body of [{ degraded: 'timeout', text: 'ignore' }, { degraded: null, text: '' }]) {
    const { api } = mock({ ...body, transcript: 'B measured zero.' });
    assert.deepEqual(await api.dictate(sample, signal), {
      transcript: 'B measured zero.', raw: 'B measured zero.', degraded: true, language: 'unknown',
    });
  }
  await assert.rejects(mock({ transcript: ' ', text: '' }).api.dictate(sample, signal),
    e => e instanceof ProviderError && e.status === 422);
  await assert.rejects(mock({ text: 'no transcript' }).api.dictate(sample, signal), ProviderError);
});

test('Token Factory sends the explanation and visible evidence to Gemma 4 for card selection', async () => {
  assert.ok(products.includes('Token Factory'));
  const { api, calls } = mock(choice('polarity'));
  const result = await api.viva(explanation, signal);
  assert.deepEqual(Object.keys(result).sort(), ['answer', 'question']);
  assert.match(result.answer, /C reads 5 V/);
  assert.equal(calls.length, 1);
  const [{ url, method, headers, body }] = calls;
  assert.equal(url, 'https://api.sarvam.ai/v2/chat/completions');
  assert.equal(method, 'POST');
  assert.equal(headers['api-subscription-key'], 'mock-token');
  const { model, messages, response_format } = JSON.parse(body);
  assert.equal(model, 'gemma4');
  const { questions, context, text } = JSON.parse(messages[1].content);
  assert.equal(text, explanation.text);
  assert.deepEqual(context, explanation.context);
  assert.equal(questions.polarity, result.question);
  assert.deepEqual(response_format.json_schema.schema.properties.topic.enum, Object.keys(questions));
  assert.ok(!body.includes(result.answer));
});

test('all viva currents agree with the simulator after doubling the resistance', async () => {
  const { api } = mock(choice('resistance'));
  for (const supply of [3.3, 3.6, 4.5, 5]) {
    for (const resistance of [220, 330, 470, 680]) {
      const context = { supply, resistance, readings: { C: supply }, current: 999 };
      const { answer } = await api.viva({ ...explanation, context }, signal);
      const expected = Bench.solve(Bench.make('ok', supply, resistance * 2)).current;
      assert.ok(answer.includes(expected.toFixed(2) + ' mA'));
      assert.ok(answer.includes((resistance * 2) + ' Ω'));
    }
  }
});

test('viva cards accept only known IDs and never display model-supplied answers', async () => {
  for (const topic of ['jumper', 'voltage', 'resistor']) {
    const payload = { choices: [{ message: { content: JSON.stringify({ topic, answer: 'made-up' }) } }] };
    const result = await mock(payload).api.viva(explanation, signal);
    assert.ok(result.question.endsWith('?'));
    assert.ok(result.answer.includes('5 V'));
    assert.ok(!result.answer.includes('made-up'));
  }
  for (const bad of [choice('toString'), choice('__proto__'), choice(['voltage']), choice(null), {},
    { choices: [{ message: { content: 'not json' } }] }]) {
    await assert.rejects(mock(bad).api.viva(explanation, signal), ProviderError);
  }
  const { calls, api } = mock(choice('resistance'));
  await assert.rejects(api.viva({ ...explanation, stage: 'predict' }, signal), ProviderError);
  await assert.rejects(api.viva({ ...explanation, context: { supply: 5, resistance: 0 } }, signal), ProviderError);
  assert.equal(calls.length, 0);
});

test('provider limits are reported without revealing the response body', async () => {
  for (const [route, input] of [['viva', explanation], ['dictate', sample]]) {
    const { api } = mock(new Response('secret-provider-detail', { status: 429 }));
    await assert.rejects(api[route](input, signal),
      e => e instanceof ProviderError && e.status === 429 && !e.message.includes('secret-provider-detail'));
  }
});
