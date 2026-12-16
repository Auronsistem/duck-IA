'use strict';

// Entrenamiento local de DUCK-IA con unidades léxicas (palabras, signos y espacios).
const fs = require('node:fs');
const path = require('node:path');
const { buildTokenizer } = require('./tokenizer');
const { DuckiaNeural, softmax } = require('./neural');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const dataPath = path.resolve(arg('--data', 'data/prepared_corpus.txt'));
const outputPath = path.resolve(arg('--out', 'duckia_core_js/checkpoint.json'));
const tokenizerPath = path.resolve(arg('--tokenizer-out', path.join(path.dirname(outputPath), 'tokenizer.json')));
const steps = Number(arg('--steps', '8000'));
const learningRate = Number(arg('--learning-rate', '0.02'));
const validationRatio = Number(arg('--validation-ratio', '0.1'));

if (!Number.isInteger(steps) || steps < 1 || steps > 10000000) {
  console.error('--steps debe ser un entero entre 1 y 10000000.'); process.exit(1);
}
if (!Number.isFinite(learningRate) || learningRate <= 0 || learningRate > 1) {
  console.error('--learning-rate debe estar entre 0 y 1.'); process.exit(1);
}
if (!Number.isFinite(validationRatio) || validationRatio < 0.05 || validationRatio > 0.4) {
  console.error('--validation-ratio debe estar entre 0.05 y 0.4.'); process.exit(1);
}
if (!fs.existsSync(dataPath)) {
  console.error('No encuentro el corpus:', dataPath);
  console.error('Primero ejecuta: node duckia_core_js/prepare-corpus.js'); process.exit(1);
}

const corpus = fs.readFileSync(dataPath, 'utf8').trim();
if (Array.from(corpus).length < 1000) {
  console.error('El corpus necesita al menos 1000 caracteres.'); process.exit(1);
}
// Separamos por párrafos para evitar cortar palabras y mantener una validación independiente.
const paragraphs = corpus.split(/\\n\\s*\\n+/).filter(Boolean);
let trainText, validationText;
if (paragraphs.length >= 2) {
  const splitAt = Math.max(1, Math.min(paragraphs.length - 1, Math.floor(paragraphs.length * (1 - validationRatio))));
  trainText = paragraphs.slice(0, splitAt).join('\\n\\n');
  validationText = paragraphs.slice(splitAt).join('\\n\\n');
} else {
  const chars = Array.from(corpus);
  const splitAt = Math.floor(chars.length * (1 - validationRatio));
  trainText = chars.slice(0, splitAt).join('');
  validationText = chars.slice(splitAt).join('');
}

const tokenizer = buildTokenizer(trainText);
const trainIds = tokenizer.encode(trainText);
const validationIds = tokenizer.encode(validationText);
if (trainIds.length < 20) {
  console.error('El corpus produce muy pocos tokens. Añade más párrafos.'); process.exit(1);
}
const model = new DuckiaNeural({
  vocabSize: tokenizer.tokens.length,
  contextSize: 16,
  embeddingSize: 16,
  hiddenSize: 64
});
console.log('DUCK-IA NEURAL v0.4 · MODELO LÉXICO');
console.log('Tokens de entrenamiento:', trainIds.length, '| Validación:', validationIds.length);
console.log('Vocabulario:', tokenizer.tokens.length, '| Contexto:', model.contextSize, 'tokens');
console.log('Pasos:', steps, '| Tasa de aprendizaje:', learningRate);
console.log('Entrenando…');

const started = Date.now();
const losses = model.train(trainIds, {
  steps, learningRate, reportEvery: Math.max(100, Math.floor(steps / 10)),
  onProgress: ({ step, steps: total, loss }) => {
    process.stdout.write('\\rPaso ' + step + '/' + total + ' · pérdida ' + loss.toFixed(4) + '   ');
  }
});
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.mkdirSync(path.dirname(tokenizerPath), { recursive: true });
let validationLoss = 0, validationCount = 0, unknownCount = 0;
for (let i = 1; i < validationIds.length; i++) {
  const start = Math.max(0, i - model.contextSize);
  const probabilities = softmax(model._forward(validationIds.slice(start, i)).logits);
  validationLoss += -Math.log(Math.max(probabilities[validationIds[i]], 1e-12));
  validationCount++;
  if (validationIds[i] === 1) unknownCount++;
}
validationLoss /= Math.max(1, validationCount);
model.save(outputPath);
fs.writeFileSync(tokenizerPath, JSON.stringify(tokenizer.toJSON(), null, 2));
console.log('\\nEntrenamiento terminado en', ((Date.now() - started) / 1000).toFixed(1), 'segundos.');
console.log('Checkpoint:', outputPath);
console.log('Tokenizador:', tokenizerPath);
console.log('Resumen de pérdida de entrenamiento:', losses);
console.log('Pérdida media de validación:', validationLoss.toFixed(4));
console.log('Tokens desconocidos en validación:', unknownCount);
console.log('Este modelo predice el siguiente token con una red neuronal pequeña; no es un Transformer ni garantiza respuestas correctas.');
