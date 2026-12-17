'use strict';

const assert = require('node:assert/strict');
const tf = require('@tensorflow/tfjs');
const { DuckiaTransformer } = require('./transformer');
const { DuckiaTransformerRuntime } = require('./transformer-runtime');
const { buildTokenizer } = require('./tokenizer');

async function main() {
  await tf.setBackend('cpu');
  await tf.ready();
  const tokenizer = buildTokenizer('Usuario: hola DUCKIA: respuesta Usuario: ¿qué sigue? DUCKIA: explicación');
  const model = new DuckiaTransformer({
    vocabSize: tokenizer.tokens.length,
    sequenceLength: 8,
    dModel: 16,
    numHeads: 4,
    ffDim: 32,
    numLayers: 1,
    seed: 123
  });
  const optimizer = tf.train.adam(0.002);
  const ids = tokenizer.encode('Usuario: hola DUCKIA:');
  await model.trainStep(ids.slice(0, 4), ids.slice(1, 5), optimizer);

  const runtime = new DuckiaTransformerRuntime({
    model,
    tokenizer,
    memoryOptions: { maxTurns: 3, maxChars: 500 }
  });
  const first = await runtime.generate('hola', { maxNewTokens: 3, topK: 3, seed: 5 });
  assert.equal(first.experimental, true);
  assert.equal(first.generatedTokenCount, 3);
  assert.ok(first.memoryTurns >= 1 && first.memoryTurns <= 2);

  const second = await runtime.generate('¿qué sigue?', { maxNewTokens: 3, topK: 3, seed: 5 });
  assert.ok(second.memoryTurns >= 2 && second.memoryTurns <= 4);
  assert.equal(runtime.memory.snapshot()[0].role, 'user');
  runtime.resetMemory();
  assert.equal(runtime.memory.size, 0);

  optimizer.dispose();
  model.dispose();
  console.log('DUCK-IA Transformer runtime: inferencia experimental y memoria contextual superadas.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
