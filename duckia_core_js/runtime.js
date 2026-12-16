'use strict';

// Runtime local de inferencia. Necesita un checkpoint creado por train.js.
const fs = require('node:fs');
const path = require('node:path');
const { DuckiaNeural } = require('./neural');
const { tokenizerFromJSON } = require('./tokenizer');
const { DuckiaMemory } = require('./memory');

function loadDuckia(options = {}) {
  const checkpointPath = path.resolve(options.checkpointPath || 'duckia_core_js/checkpoint.json');
  const tokenizerPath = path.resolve(options.tokenizerPath || 'duckia_core_js/tokenizer.json');
  if (!fs.existsSync(checkpointPath) || !fs.existsSync(tokenizerPath)) {
    throw new Error('DUCKIA todavía no tiene un modelo entrenado. Primero ejecuta train.js con un corpus autorizado.');
  }
  const model = DuckiaNeural.load(checkpointPath);
  const tokenizerData = JSON.parse(fs.readFileSync(tokenizerPath, 'utf8'));
  const tokenizer = tokenizerFromJSON(tokenizerData);
  if (model.vocabSize !== tokenizer.tokens.length) {
    throw new Error('El checkpoint y el tokenizador no pertenecen al mismo entrenamiento.');
  }
  const memory = new DuckiaMemory(options.memory);
  return {
    memory,
    generate(prompt, generationOptions = {}) {
      if (typeof prompt !== 'string' || !prompt.trim()) throw new Error('Escribe un mensaje para DUCKIA.');
      const fullPrompt = memory.toPrompt(prompt);
      const input = tokenizer.encode(fullPrompt);
      const generated = model.generate(input, {
        maxNewTokens: generationOptions.maxNewTokens ?? 180,
        temperature: generationOptions.temperature ?? 0.8
      });
      const answer = tokenizer.decode(generated).trim();
      memory.add('user', prompt);
      if (answer) memory.add('assistant', answer);
      return {
        answer,
        steps: model.steps,
        note: 'Prototipo experimental de predicción de caracteres; no es todavía un asistente conversacional avanzado.'
      };
    }
  };
}

module.exports = { loadDuckia };
