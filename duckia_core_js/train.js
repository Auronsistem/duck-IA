'use strict';

// Entrenamiento local de DUCKIA NEURAL usando únicamente Node.js.
const fs = require('node:fs');
const path = require('node:path');
const { buildTokenizer } = require('./tokenizer');
const { DuckiaNeural } = require('./neural');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const dataPath = path.resolve(arg('--data', 'data/corpus.txt'));
const outputPath = path.resolve(arg('--out', 'duckia_core_js/checkpoint.json'));
const tokenizerPath = path.resolve(arg('--tokenizer-out', path.join(path.dirname(outputPath), 'tokenizer.json')));
const steps = Number(arg('--steps', '5000'));
const learningRate = Number(arg('--learning-rate', '0.025'));

if (!Number.isInteger(steps) || steps < 1 || steps > 10000000) {
  console.error('--steps debe ser un entero entre 1 y 10000000.');
  process.exit(1);
}
if (!Number.isFinite(learningRate) || learningRate <= 0 || learningRate > 1) {
  console.error('--learning-rate debe estar entre 0 y 1.');
  process.exit(1);
}
if (!fs.existsSync(dataPath)) {
  console.error('No encuentro el corpus:', dataPath);
  console.error('Crea data/corpus.txt con texto propio o material autorizado.');
  process.exit(1);
}
const corpus = fs.readFileSync(dataPath, 'utf8').trim();
if (Array.from(corpus).length < 1000) {
  console.error('El corpus necesita al menos 1000 caracteres para esta prueba.');
  process.exit(1);
}

const tokenizer = buildTokenizer(corpus);
const ids = tokenizer.encode(corpus);
const model = new DuckiaNeural({ vocabSize: tokenizer.tokens.length });
console.log('DUCKIA NEURAL v0.2');
console.log('Caracteres:', Array.from(corpus).length, '| Vocabulario:', tokenizer.tokens.length);
console.log('Pasos:', steps, '| Tasa de aprendizaje:', learningRate);
console.log('Entrenando…');

const started = Date.now();
const losses = model.train(ids, {
  steps, learningRate, reportEvery: Math.max(100, Math.floor(steps / 10)),
  onProgress: ({ step, steps: total, loss }) => {
    process.stdout.write('\rPaso ' + step + '/' + total + ' · pérdida ' + loss.toFixed(4) + '   ');
  }
});
fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.mkdirSync(path.dirname(tokenizerPath), { recursive: true });
model.save(outputPath);
fs.writeFileSync(tokenizerPath, JSON.stringify(tokenizer.toJSON(), null, 2));
console.log('\nEntrenamiento terminado en', ((Date.now() - started) / 1000).toFixed(1), 'segundos.');
console.log('Checkpoint:', outputPath);
console.log('Tokenizador:', tokenizerPath);
console.log('Resumen de pérdida:', losses);
console.log('Este prototipo aprende patrones de caracteres; todavía no es un asistente conversacional avanzado.');
