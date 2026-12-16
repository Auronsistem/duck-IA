'use strict';

// Adaptador de inferencia para el chat. No descarga ni entrena modelos en cada petición.
// Se activa únicamente con DUCKIA_NEURAL_CHAT=1 y archivos de modelo presentes.
const fs = require('node:fs');
const path = require('node:path');
const { DuckiaNeural } = require('./neural');
const { tokenizerFromJSON } = require('./tokenizer');

let cachedRuntime = null;
let cachedKey = '';

function resolveModelPaths() {
  return {
    modelPath: path.resolve(process.env.DUCKIA_MODEL_PATH || path.join(__dirname, 'checkpoint.json')),
    tokenizerPath: path.resolve(process.env.DUCKIA_TOKENIZER_PATH || path.join(__dirname, 'tokenizer.json'))
  };
}

function loadRuntime() {
  if (process.env.DUCKIA_NEURAL_CHAT !== '1') return null;
  const paths = resolveModelPaths();
  const key = paths.modelPath + '|' + paths.tokenizerPath;
  if (cachedRuntime && cachedKey === key) return cachedRuntime;
  if (!fs.existsSync(paths.modelPath) || !fs.existsSync(paths.tokenizerPath)) return null;

  const model = DuckiaNeural.load(paths.modelPath);
  const tokenizer = tokenizerFromJSON(JSON.parse(fs.readFileSync(paths.tokenizerPath, 'utf8')));
  if (model.vocabSize !== tokenizer.tokens.length) {
    throw new Error('El vocabulario del modelo no coincide con el tokenizador.');
  }
  cachedRuntime = { model, tokenizer };
  cachedKey = key;
  return cachedRuntime;
}

function generateExperimentalReply(prompt, options = {}) {
  const runtime = loadRuntime();
  if (!runtime) return null;
  const maxNewTokens = options.maxNewTokens ?? 48;
  if (!Number.isInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 80) {
    throw new Error('La generación del chat permite entre 1 y 80 tokens.');
  }
  const seed = runtime.tokenizer.encode(String(prompt || '').slice(-1200));
  if (!seed.length) return null;
  const generated = runtime.model.generate(seed, { maxNewTokens, temperature: 0.7 });
  const text = runtime.tokenizer.decode(generated).trim();
  // Evita enviar una salida vacía o compuesta solo por signos/espacios.
  if (!/[\\p{L}\\p{N}]/u.test(text)) return null;
  return text;
}

module.exports = { generateExperimentalReply, loadRuntime, resolveModelPaths };
