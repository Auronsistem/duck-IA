'use strict';

// Generador local de DUCK-IA NEURAL con tokenizador léxico o checkpoints antiguos.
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
const maxNewTokens = Number(arg('--tokens', '80'));
const temperature = Number(arg('--temperature', '0.75'));

if (!prompt.trim()) { console.error('Escribe una entrada con --prompt "Tu texto inicial".'); process.exit(1); }
if (!Number.isInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 1000) {
  console.error('--tokens debe estar entre 1 y 1000.'); process.exit(1);
}
if (!Number.isFinite(temperature) || temperature < 0.15 || temperature > 1.5) {
  console.error('--temperature debe estar entre 0.15 y 1.5.'); process.exit(1);
}
if (!fs.existsSync(checkpointPath) || !fs.existsSync(tokenizerPath)) {
  console.error('DUCK-IA todavía no tiene un modelo entrenado.');
  console.error('Primero ejecuta: node duckia_core_js/train.js'); process.exit(2);
}

try {
  const model = DuckiaNeural.load(checkpointPath);
  const tokenizer = tokenizerFromJSON(JSON.parse(fs.readFileSync(tokenizerPath, 'utf8')));
  if (model.vocabSize !== tokenizer.tokens.length) throw new Error('El vocabulario del modelo no coincide con el tokenizador.');
  const promptIds = tokenizer.encode(prompt);
  const generatedIds = model.generate(promptIds, { maxNewTokens, temperature });
  process.stdout.write(prompt + tokenizer.decode(generatedIds) + '\\n');
  console.log('\\nModelo: DUCK-IA NEURAL | pasos de entrenamiento:', model.steps);
  console.log('Tokenizador:', tokenizer.format);
  console.log('Nota: prototipo experimental; puede producir texto incoherente y no verifica hechos.');
} catch (error) {
  console.error('No se pudo generar texto:', error.message); process.exitCode = 1;
}
