'use strict';

const assert = require('node:assert/strict');
const { generateWithTryFlama, generateWithHuggingFace, buildSystemPrompt, normalizeHistory, DEFAULT_ENDPOINT } = require('./brain');

async function main() {
  assert.equal(await generateWithHuggingFace([{ role: 'user', content: 'hola' }], { env: {} }), null);

  assert.equal(await generateWithTryFlama([{ role: 'user', content: 'hola' }], { env: {} }), null);
  let tryRequest;
  const tryResult = await generateWithTryFlama(
    [{ role: 'user', content: 'Explain gravity' }],
    {
      env: { TRYFLAMA_API_KEY: 'test-key', TRYFLAMA_MODEL: 'test-model' },
      fetchImpl: async (url, init) => {
        tryRequest = { url, init };
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'Gravity attracts objects with mass.' } }] })
        };
      }
    }
  );
  assert.equal(tryRequest.url, 'https://ai.tryflama.com/v1/chat/completions');
  assert.equal(tryRequest.init.headers.Authorization, 'Bearer test-key');
  assert.equal(JSON.parse(tryRequest.init.body).model, 'test-model');
  assert.equal(tryResult.provider, 'tryflama');
  assert.equal(tryResult.answer, 'Gravity attracts objects with mass.');
  assert.equal(DEFAULT_ENDPOINT, 'https://router.huggingface.co/v1/chat/completions');
  assert.match(buildSystemPrompt('en', ''), /English/);
  assert.match(buildSystemPrompt('es', 'base local'), /base local/);
  assert.equal(normalizeHistory([{ role: 'system', content: 'x' }, { role: 'user', content: 'hola' }]).length, 1);

  let request;
  const result = await generateWithHuggingFace(
    [{ role: 'user', content: 'Explain gravity' }],
    {
      env: { HF_TOKEN: 'test-token', DUCKIA_HF_MODEL: 'test/model' },
      fetchImpl: async (url, init) => {
        request = { url, init };
        return {
          ok: true,
          json: async () => ({ choices: [{ message: { content: 'Gravity attracts objects with mass.' } }] })
        };
      }
    }
  );
  assert.equal(request.url, DEFAULT_ENDPOINT);
  assert.equal(request.init.headers.Authorization, 'Bearer test-token');
  assert.equal(JSON.parse(request.init.body).model, 'test/model');
  assert.equal(result.answer, 'Gravity attracts objects with mass.');
  assert.equal(result.provider, 'huggingface-inference-providers');

  let failed = false;
  try {
    await generateWithHuggingFace([{ role: 'user', content: 'hi' }], {
      env: { HF_TOKEN: 'test-token' },
      fetchImpl: async () => ({ ok: false, status: 429, text: async () => 'rate limit' })
    });
  } catch (error) {
    failed = error.status === 429;
  }
  assert.equal(failed, true);
  console.log('DUCK-IA brain: TryFlama and Hugging Face auth, language prompt, history, response and error handling passed.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
