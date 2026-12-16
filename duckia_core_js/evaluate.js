'use strict';

// Evaluación reproducible del checkpoint léxico de DUCK-IA.
const fs = require('node:fs');
const path = require('node:path');
const { DuckiaNeural, softmax } = require('./neural');
const { tokenizerFromJSON } = require('./tokenizer');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const dataPath = path.resolve(arg('--data', 'data/prepared_corpus.txt'));
const modelPath = path.resolve(arg('--model', 'duckia_core_js/checkpoint.json'));
const tokenizerPath = path.resolve(arg('--tokenizer', 'duckia_core_js/tokenizer.json'));
const validationRatio = Number(arg('--validation-ratio', '0.1'));
const reportPath = arg('--report', '');

if (!Number.isFinite(validationRatio) || validationRatio < 0.05 || validationRatio > 0.4) {
  console.error('--validation-ratio debe estar entre 0.05 y 0.4.');
  process.exit(1);
}
for (const file of [dataPath, modelPath, tokenizerPath]) {
  if (!fs.existsSync(file)) {
    console.error('No encuentro el archivo requerido:', file);
    process.exit(1);
  }
}

const corpus = fs.readFileSync(dataPath, 'utf8').trim();
const paragraphs = corpus.split(/\n\s*\n+/).filter(Boolean);
let validationText;
if (paragraphs.length >= 2) {
  const splitAt = Math.max(1, Math.min(paragraphs.length - 1, Math.floor(paragraphs.length * (1 - validationRatio))));
  validationText = paragraphs.slice(splitAt).join('\n\n');
} else {
  const chars = Array.from(corpus);
  const splitAt = Math.floor(chars.length * (1 - validationRatio));
  validationText = chars.slice(splitAt).join('');
}

const tokenizer = tokenizerFromJSON(JSON.parse(fs.readFileSync(tokenizerPath, 'utf8')));
const model = DuckiaNeural.load(modelPath);
if (model.vocabSize !== tokenizer.tokens.length) {
  console.error('El tamaño del vocabulario no coincide con el checkpoint.');
  process.exit(1);
}
const ids = tokenizer.encode(validationText);
if (ids.length < 2) {
  console.error('La sección de validación es demasiado corta.');
  process.exit(1);
}

let totalLoss = 0;
let correct = 0;
let unknown = 0;
let count = 0;
for (let i = 1; i < ids.length; i++) {
  const start = Math.max(0, i - model.contextSize);
  const probabilities = softmax(model._forward(ids.slice(start, i)).logits);
  const target = ids[i];
  totalLoss += -Math.log(Math.max(probabilities[target], 1e-12));
  if (probabilities.indexOf(Math.max(...probabilities)) === target) correct++;
  if (target === 1) unknown++;
  count++;
}
const loss = totalLoss / count;
const report = {
  model: 'DUCK-IA NEURAL lexical prototype',
  checkpointSteps: model.steps,
  validationTokens: count,
  vocabularySize: tokenizer.tokens.length,
  unknownTokens: unknown,
  unknownRate: Number((unknown / count).toFixed(6)),
  crossEntropy: Number(loss.toFixed(6)),
  perplexity: Number(Math.exp(Math.min(loss, 20)).toFixed(6)),
  nextTokenAccuracy: Number((correct / count).toFixed(6)),
  note: 'Metrics measure next-token prediction on this held-out text; they do not measure factual accuracy or conversational quality.'
};
console.log(JSON.stringify(report, null, 2));
if (reportPath) {
  const target = path.resolve(reportPath);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, JSON.stringify(report, null, 2) + '\n');
  console.log('Reporte guardado:', target);
}
