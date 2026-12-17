'use strict';

// Runtime experimental aislado: no se usa en la ruta de chat de producción.
const { DuckiaMemory } = require('./memory');

function createRandom(seed) {
  let state = (Number.isInteger(seed) ? seed : 1337) >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function chooseToken(probabilities, options, random) {
  const candidates = probabilities
    .map((probability, id) => ({ id, probability }))
    .filter(item => item.id > 1 && Number.isFinite(item.probability) && item.probability > 0)
    .sort((a, b) => b.probability - a.probability)
    .slice(0, options.topK);
  if (!candidates.length) return 1;

  const scaled = candidates.map(item => Math.pow(item.probability, 1 / options.temperature));
  const total = scaled.reduce((sum, value) => sum + value, 0);
  let cursor = random() * total;
  for (let index = 0; index < candidates.length; index++) {
    cursor -= scaled[index];
    if (cursor <= 0) return candidates[index].id;
  }
  return candidates[candidates.length - 1].id;
}

class DuckiaTransformerRuntime {
  constructor({ model, tokenizer, memoryOptions = {} } = {}) {
    if (!model || typeof model.predictNext !== 'function' || !model.config) {
      throw new Error('Se necesita un modelo Transformer cargado.');
    }
    if (!tokenizer || !Array.isArray(tokenizer.tokens) ||
        tokenizer.tokens.length !== model.config.vocabSize ||
        typeof tokenizer.encode !== 'function' || typeof tokenizer.decode !== 'function') {
      throw new Error('El tokenizador no coincide con el vocabulario del modelo.');
    }
    this.model = model;
    this.tokenizer = tokenizer;
    this.memory = new DuckiaMemory(memoryOptions);
  }

  async generate(prompt, options = {}) {
    if (typeof prompt !== 'string' || !prompt.trim()) {
      throw new Error('Escribe un mensaje para DUCK-IA.');
    }
    const maxNewTokens = options.maxNewTokens ?? 32;
    const temperature = options.temperature ?? 0.8;
    const topK = options.topK ?? 20;
    if (!Number.isInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 256) {
      throw new Error('maxNewTokens debe estar entre 1 y 256.');
    }
    if (!Number.isFinite(temperature) || temperature < 0.1 || temperature > 2) {
      throw new Error('temperature debe estar entre 0.1 y 2.');
    }
    if (!Number.isInteger(topK) || topK < 1 || topK > this.model.config.vocabSize) {
      throw new Error('topK no es válido para este vocabulario.');
    }

    const contextText = this.memory.toPrompt(prompt);
    const promptIds = this.tokenizer.encode(contextText);
    const generatedIds = [];
    const sequence = promptIds.slice();
    const random = createRandom(options.seed ?? 1337);

    for (let step = 0; step < maxNewTokens; step++) {
      const context = sequence.slice(-this.model.config.sequenceLength);
      const probabilities = await this.model.predictNext(context);
      const nextToken = chooseToken(probabilities, { temperature, topK }, random);
      sequence.push(nextToken);
      generatedIds.push(nextToken);
    }

    const answer = this.tokenizer.decode(generatedIds).trim();
    this.memory.add('user', prompt);
    if (answer) this.memory.add('assistant', answer);
    return {
      answer,
      generatedTokenCount: generatedIds.length,
      memoryTurns: this.memory.size,
      experimental: true,
      warning: 'Prototipo de siguiente-token: puede generar texto incoherente y no debe usarse como respuesta verificada.'
    };
  }

  resetMemory() {
    this.memory.clear();
  }
}

module.exports = { DuckiaTransformerRuntime };
