'use strict';

// Evalúa pérdida de siguiente token en un conjunto reservado; no equivale a evaluación humana.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const tf = require('@tensorflow/tfjs');
const { DuckiaTransformer } = require('./transformer');
const { tokenizerFromJSON } = require('./tokenizer');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

async function main() {
  await tf.setBackend('cpu');
  await tf.ready();
  const dataPath = path.resolve(arg('--data', 'data/prepared_corpus.txt'));
  const modelPath = path.resolve(arg('--model', '/tmp/duckia-transformer.json'));
  const tokenizerPath = path.resolve(arg('--tokenizer', '/tmp/duckia-transformer-tokenizer.json'));
  const reportPath = path.resolve(arg('--report', '/tmp/duckia-transformer-evaluation.json'));
  for (const file of [dataPath, modelPath, tokenizerPath]) {
    if (!fs.existsSync(file)) throw new Error('No se encuentra el archivo: ' + file);
  }

  const checkpoint = JSON.parse(fs.readFileSync(modelPath, 'utf8'));
  const tokenizer = tokenizerFromJSON(JSON.parse(fs.readFileSync(tokenizerPath, 'utf8')));
  const model = new DuckiaTransformer(checkpoint.config);
  model.loadWeights(checkpoint);
  const corpus = fs.readFileSync(dataPath, 'utf8').trim();
  const paragraphs = corpus.split(/\n\s*\n+/).filter(Boolean);
  const validationText = paragraphs.length > 1
    ? paragraphs.slice(Math.max(1, Math.floor(paragraphs.length * 0.9))).join('\n\n')
    : corpus.slice(Math.floor(corpus.length * 0.9));
  const ids = tokenizer.encode(validationText);
  const unknownTokens = ids.filter(id => id === 1).length;
  const corpusManifestPath = dataPath + '.manifest.json';
  const corpusManifest = fs.existsSync(corpusManifestPath) ? fs.readFileSync(corpusManifestPath, 'utf8') : '';
  const corpusManifestSha256 = corpusManifest ? crypto.createHash('sha256').update(corpusManifest, 'utf8').digest('hex') : null;
  const seq = model.config.sequenceLength;
  const windows = Math.min(100, Math.max(1, Math.floor((ids.length - 1) / seq)));
  const losses = [];
  let correctTokens = 0;
  let evaluatedTokens = 0;

  try {
    for (let index = 0; index < windows; index++) {
      const start = index * seq;
      const inputIds = ids.slice(start, start + seq);
      const targetIds = ids.slice(start + 1, start + seq + 1);
      if (inputIds.length !== seq || targetIds.length !== seq) continue;
      const x = tf.tensor2d([inputIds], [1, seq], 'int32');
      const y = tf.tensor2d([targetIds], [1, seq], 'int32');
      try {
        const metrics = tf.tidy(() => {
          const logits = model.forward(x);
          const labels = tf.reshape(tf.oneHot(y, model.config.vocabSize), [-1, model.config.vocabSize]);
          const flatLogits = tf.reshape(logits, [-1, model.config.vocabSize]);
          const targets = tf.reshape(y, [-1]);
          const predictions = tf.argMax(flatLogits, 1);
          const correct = tf.sum(tf.cast(tf.equal(predictions, targets), 'float32'));
          const loss = tf.mean(tf.losses.softmaxCrossEntropy(labels, flatLogits));
          return { loss, correct };
        });
        losses.push(metrics.loss.dataSync()[0]);
        correctTokens += metrics.correct.dataSync()[0];
        evaluatedTokens += inputIds.length;
        metrics.loss.dispose();
        metrics.correct.dispose();
      } finally {
        x.dispose();
        y.dispose();
      }
    }
    if (!losses.length) throw new Error('El texto reservado es demasiado corto para evaluarlo.');
    const meanLoss = losses.reduce((sum, value) => sum + value, 0) / losses.length;
    const report = {
      format: 'duckia-transformer-evaluation-v1',
      architecture: model.config,
      corpusManifestSha256,
      windows: losses.length,
      evaluatedTokens,
      unknownTokenRate: Number((unknownTokens / Math.max(1, ids.length)).toFixed(6)),
      nextTokenAccuracy: Number((correctTokens / Math.max(1, evaluatedTokens)).toFixed(6)),
      meanCrossEntropy: Number(meanLoss.toFixed(6)),
      perplexity: Number(Math.exp(Math.min(50, meanLoss)).toFixed(4)),
      note: 'La pérdida y la perplejidad miden predicción de tokens; no garantizan veracidad, comprensión ni utilidad conversacional.'
    };
    fs.mkdirSync(path.dirname(reportPath), { recursive: true });
    fs.writeFileSync(reportPath, JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
  } finally {
    model.dispose();
  }
}

main().catch(error => {
  console.error('Error de evaluación:', error.message);
  process.exitCode = 1;
});
