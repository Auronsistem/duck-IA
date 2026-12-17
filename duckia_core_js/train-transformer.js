'use strict';

// Entrenamiento del Transformer causal de DUCK-IA, íntegramente en JavaScript.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tf = require('@tensorflow/tfjs');
const { DuckiaTransformer } = require('./transformer');
const { buildTokenizer } = require('./tokenizer');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function main() {
  await tf.setBackend('cpu');
  await tf.ready();
  const dataPath = path.resolve(arg('--data', 'data/prepared_corpus.txt'));
  const checkpointPath = path.resolve(arg('--out', '/tmp/duckia-transformer.json'));
  const tokenizerPath = path.resolve(arg('--tokenizer-out', '/tmp/duckia-transformer-tokenizer.json'));
  const steps = Number(arg('--steps', '1000'));
  const sequenceLength = Number(arg('--sequence-length', '32'));
  const dModel = Number(arg('--d-model', '32'));
  const heads = Number(arg('--heads', '4'));
  const layers = Number(arg('--layers', '1'));
  const ffDim = Number(arg('--ff-dim', '64'));
  const learningRate = Number(arg('--learning-rate', '0.001'));
  const seed = Number(arg('--seed', '2026'));
  const batchSize = Number(arg('--batch-size', '4'));

  if (!fs.existsSync(dataPath)) throw new Error('No se encuentra el corpus: ' + dataPath);
  if (!Number.isInteger(steps) || steps < 1 || steps > 1000000) throw new Error('--steps debe estar entre 1 y 1000000.');
  if (!Number.isInteger(sequenceLength) || sequenceLength < 4 || sequenceLength > 512) throw new Error('--sequence-length debe estar entre 4 y 512.');
  if (!Number.isFinite(learningRate) || learningRate <= 0 || learningRate > 0.1) throw new Error('--learning-rate no es válida.');
  if (!Number.isInteger(seed) || seed < 0 || seed > 2147483647) throw new Error('--seed debe ser un entero entre 0 y 2147483647.');
  if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > 64) throw new Error('--batch-size debe estar entre 1 y 64.');

  const corpus = fs.readFileSync(dataPath, 'utf8').trim();
  const provenancePath = dataPath + '.manifest.json';
  const provenance = fs.existsSync(provenancePath) ? fs.readFileSync(provenancePath, 'utf8') : '';
  const provenanceHash = provenance ? crypto.createHash('sha256').update(provenance, 'utf8').digest('hex') : null;
  const provenanceData = provenance ? JSON.parse(provenance) : null;
  if (corpus.length < 1000) throw new Error('El corpus necesita al menos 1000 caracteres.');
  const paragraphs = corpus.split(/\n\s*\n+/).filter(Boolean);
  const splitAt = Math.max(1, Math.min(paragraphs.length - 1, Math.floor(paragraphs.length * 0.9)));
  const trainText = paragraphs.length > 1 ? paragraphs.slice(0, splitAt).join('\n\n') : corpus.slice(0, Math.floor(corpus.length * 0.9));
  const validationText = paragraphs.length > 1 ? paragraphs.slice(splitAt).join('\n\n') : corpus.slice(Math.floor(corpus.length * 0.9));
  const tokenizer = buildTokenizer(trainText, { maxVocab: 2000, minFrequency: 1 });
  const trainIds = tokenizer.encode(trainText);
  const validationIds = tokenizer.encode(validationText);
  if (trainIds.length < sequenceLength + 2) throw new Error('El corpus no tiene suficientes tokens para entrenar.');

  const model = new DuckiaTransformer({
    vocabSize: tokenizer.tokens.length,
    sequenceLength,
    dModel,
    numHeads: heads,
    ffDim,
    numLayers: layers,
    seed
  });
  const optimizer = tf.train.adam(learningRate);
  const losses = [];
  let randomState = seed >>> 0;
  const random = () => {
    randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
    return randomState / 4294967296;
  };
  const started = Date.now();

  console.log('DUCK-IA Transformer JS v0.1');
  console.log('Tokens:', trainIds.length, '| Vocabulario:', tokenizer.tokens.length);
  console.log('Arquitectura:', JSON.stringify(model.config));
  console.log('Entrenamiento:', steps, 'pasos · lote:', batchSize, 'secuencias · CPU');

  try {
    for (let step = 1; step <= steps; step++) {
      const inputBatch = [];
      const targetBatch = [];
      for (let sample = 0; sample < batchSize; sample++) {
        const start = Math.floor(random() * (trainIds.length - sequenceLength - 1));
        inputBatch.push(trainIds.slice(start, start + sequenceLength));
        targetBatch.push(trainIds.slice(start + 1, start + sequenceLength + 1));
      }
      const loss = await model.trainBatch(inputBatch, targetBatch, optimizer);
      if (!Number.isFinite(loss)) throw new Error('La pérdida dejó de ser finita en el paso ' + step);
      if (step === 1 || step % Math.max(1, Math.floor(steps / 10)) === 0 || step === steps) {
        losses.push({ step, loss: Number(loss.toFixed(4)) });
        console.log('Paso ' + step + '/' + steps + ' · pérdida ' + loss.toFixed(4));
      }
    }

    const outputDir = path.dirname(checkpointPath);
    fs.mkdirSync(outputDir, { recursive: true });
    fs.mkdirSync(path.dirname(tokenizerPath), { recursive: true });
    fs.writeFileSync(checkpointPath, JSON.stringify(model.toJSON()));
    fs.writeFileSync(tokenizerPath, JSON.stringify(tokenizer.toJSON(), null, 2));
    const report = {
      format: 'duckia-transformer-training-v1',
      architecture: model.config,
      trainTokens: trainIds.length,
      validationTokens: validationIds.length,
      steps,
      seed,
      batchSize,
      learningRate,
      corpusCharacters: provenanceData?.preparedCharacters ?? corpus.length,
      corpusManifestSha256: provenanceHash,
      corpusSourceCount: provenanceData?.sourceCount ?? null,
      corpusSources: provenanceData?.sources?.map(source => ({ file: source.file, license: source.license, sha256: source.sha256 })) ?? [],
      losses,
      elapsedSeconds: Number(((Date.now() - started) / 1000).toFixed(2)),
      note: 'Entrenamiento experimental sobre un corpus pequeño; la pérdida no demuestra comprensión ni calidad conversacional.'
    };
    fs.writeFileSync(checkpointPath + '.report.json', JSON.stringify(report, null, 2));
    console.log('Checkpoint:', checkpointPath);
    console.log('Tokenizador:', tokenizerPath);
    console.log('Informe:', checkpointPath + '.report.json');
  } finally {
    optimizer.dispose();
    model.dispose();
  }
}

main().catch(error => {
  console.error('Error de entrenamiento:', error.message);
  process.exitCode = 1;
});
