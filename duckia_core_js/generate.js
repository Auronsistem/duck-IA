'use strict';

// Generador local de DUCK-IA NEURAL.
// Uso: node duckia_core_js/generate.js --prompt "La ciencia es" --tokens 180
const fs = require('node:fs');
const path = require('node:path');
const { DuckiaNeural } = require('./neural');
const { tokenizerFromJSON } = require('./tokenizer');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const checkpointPath = path.resolve(arg('--model', 'duckia_core_js/checkpoint.json'));
const tokenizerPath = path.resolve(arg('--tokenizer', 'duckia_core_js/tokenizer.json'));
const prompt = arg('--prompt', '');
const maxNewTokens = Number(arg('--tokens', '180'));
const temperature = Number(arg('--temperature', '0.75'));

if (!prompt.trim()) {
  console.error('Escribe una entrada con --prompt "Tu texto inicial".');
  process.exit(1);
}
if (!Number.isInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 1000) {
  console.error('--tokens debe ser un entero entre 1 y 1000.');
  process.exit(1);
}
if (!Number.isFinite(temperature) || temperature < 0.15 || temperature > 1.5) {
  console.error('--temperature debe estar entre 0.15 y 1.5.');
  process.exit(1);
}
if (!fs.existsSync(checkpointPath) || !fs.existsSync(tokenizerPath)) {
  console.error('DUCK-IA todavía no tiene un modelo entrenado.');
  console.error('Primero ejecuta: node duckia_core_js/train.js');
  console.error('Después vuelve a iniciar este generador.');
  process.exit(2);
}

try {
  const model = DuckiaNeural.load(checkpointPath);
  const tokenizerData = JSON.parse(fs.readFileSync(tokenizerPath, 'utf8'));
  const tokenizer = tokenizerFromJSON(tokenizerData);
  if (model.vocabSize !== tokenizer.tokens.length) {
    throw new Error('El vocabulario del modelo no coincide con el tokenizador.');
  }
  const promptIds = tokenizer.encode(prompt);
  const generatedIds = model.generate(promptIds, { maxNewTokens, temperature });
  const generatedText = tokenizer.decode(generatedIds);
  process.stdout.write(prompt + generatedText + '\\n');
  console.log('\\nModelo: DUCK-IA NEURAL | pasos de entrenamiento:', model.steps);
  console.log('Nota: este prototipo predice caracteres; puede producir texto incoherente y no verifica hechos.');
} catch (error) {
  console.error('No se pudo generar texto:', error.message);
  process.exitCode = 1;
}
