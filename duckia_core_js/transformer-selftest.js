'use strict';

const assert = require('node:assert/strict');
const tf = require('@tensorflow/tfjs');
const { DuckiaTransformer } = require('./transformer');

async function main() {
  await tf.setBackend('cpu');
  await tf.ready();

  const model = new DuckiaTransformer({
    vocabSize: 24,
    sequenceLength: 8,
    dModel: 16,
    numHeads: 4,
    ffDim: 32,
    numLayers: 1,
    seed: 77
  });
  const input = tf.tensor2d([[1, 2, 3, 4]], [1, 4], 'int32');
  const logits = model.forward(input);
  assert.deepEqual(logits.shape, [1, 4, 24]);
  const values = await model.predictNext([1, 2, 3, 4]);
  const sameSeedModel = new DuckiaTransformer({ ...model.config });
  const sameSeedValues = await sameSeedModel.predictNext([1, 2, 3, 4]);
  assert.deepEqual(sameSeedValues, values, 'La misma semilla debe inicializar pesos reproducibles.');
  sameSeedModel.dispose();
  assert.equal(values.length, 24);
  assert.ok(values.every(Number.isFinite));
  assert.ok(Math.abs(values.reduce((sum, value) => sum + value, 0) - 1) < 1e-4);
  logits.dispose();
  input.dispose();

  const optimizer = tf.train.adam(0.003);
  const loss = await model.trainStep([1, 2, 3, 4], [2, 3, 4, 5], optimizer);
  assert.ok(Number.isFinite(loss));
  assert.ok(loss > 0);
  const batchLoss = await model.trainBatch(
    [[1, 2, 3, 4], [2, 3, 4, 5]],
    [[2, 3, 4, 5], [3, 4, 5, 6]],
    optimizer
  );
  assert.ok(Number.isFinite(batchLoss) && batchLoss > 0);

  const checkpoint = model.toJSON();
  const restored = new DuckiaTransformer(checkpoint.config);
  restored.loadWeights(checkpoint);
  const restoredValues = await restored.predictNext([1, 2, 3, 4]);
  assert.equal(restoredValues.length, 24);
  assert.ok(restoredValues.every(Number.isFinite));

  let rejected = false;
  try { restored.loadWeights({ ...checkpoint, config: { ...checkpoint.config, dModel: 32 } }); }
  catch { rejected = true; }
  assert.equal(rejected, true);

  optimizer.dispose();
  model.dispose();
  restored.dispose();
  console.log('DUCK-IA Transformer JS: arquitectura causal, entrenamiento, inferencia y checkpoint superados.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
