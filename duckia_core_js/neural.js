'use strict';

// DUCKIA NEURAL v0.4 · predictor léxico
// Red neuronal pequeña de predicción del siguiente token léxico.
// JavaScript puro: embeddings -> capa tanh -> softmax + retropropagación.

const fs = require('node:fs');

function randn(scale = 0.08) {
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * scale;
}
function zeros(length) { return Array.from({ length }, () => 0); }
function matrix(rows, cols, scale = 0.08) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => randn(scale)));
}
function softmax(logits, temperature = 1) {
  if (!Array.isArray(logits) || logits.length === 0) throw new Error('La salida del modelo está vacía.');
  const t = Number.isFinite(temperature) ? Math.max(0.15, temperature) : 1;
  const max = Math.max(...logits);
  const exps = logits.map(value => Math.exp((value - max) / t));
  const sum = exps.reduce((a, b) => a + b, 0);
  if (!Number.isFinite(sum) || sum <= 0) throw new Error('No se pudieron calcular las probabilidades.');
  return exps.map(value => value / sum);
}
function checkMatrix(value, rows, cols, name) {
  if (!Array.isArray(value) || value.length !== rows ||
      value.some(row => !Array.isArray(row) || row.length !== cols ||
        row.some(number => !Number.isFinite(number)))) {
    throw new Error('Checkpoint inválido: ' + name + '.');
  }
}
function checkVector(value, length, name) {
  if (!Array.isArray(value) || value.length !== length ||
      value.some(number => !Number.isFinite(number))) {
    throw new Error('Checkpoint inválido: ' + name + '.');
  }
}

class DuckiaNeural {
  constructor(config = {}) {
    this.vocabSize = config.vocabSize;
    this.contextSize = config.contextSize || 12;
    this.embeddingSize = config.embeddingSize || 12;
    this.hiddenSize = config.hiddenSize || 48;
    for (const [name, value] of Object.entries({
      vocabSize: this.vocabSize, contextSize: this.contextSize,
      embeddingSize: this.embeddingSize, hiddenSize: this.hiddenSize
    })) {
      if (!Number.isInteger(value) || value < 1 || value > 10000) {
        throw new Error(name + ' debe ser un entero positivo válido.');
      }
    }
    if (this.vocabSize < 2) throw new Error('vocabSize debe ser al menos 2.');
    this.embeddings = matrix(this.vocabSize, this.embeddingSize, 0.06);
    this.W1 = matrix(this.contextSize * this.embeddingSize, this.hiddenSize, 0.035);
    this.b1 = zeros(this.hiddenSize);
    this.W2 = matrix(this.hiddenSize, this.vocabSize, 0.035);
    this.b2 = zeros(this.vocabSize);
    this.steps = 0;
  }

  _context(ids) {
    const context = ids.slice(-this.contextSize);
    while (context.length < this.contextSize) context.unshift(0);
    return context.map(id => Number.isInteger(id) && id >= 0 && id < this.vocabSize ? id : 1);
  }

  _forward(ids) {
    const context = this._context(ids);
    const x = [];
    for (const tokenId of context) x.push(...this.embeddings[tokenId]);
    const hidden = this.b1.map((bias, j) => {
      let value = bias;
      for (let i = 0; i < x.length; i++) value += x[i] * this.W1[i][j];
      return Math.tanh(value);
    });
    const logits = this.b2.map((bias, k) => {
      let value = bias;
      for (let j = 0; j < hidden.length; j++) value += hidden[j] * this.W2[j][k];
      return value;
    });
    return { context, x, hidden, logits };
  }

  trainExample(ids, target, learningRate = 0.025) {
    if (!Number.isInteger(target) || target < 0 || target >= this.vocabSize) {
      throw new Error('El token objetivo está fuera del vocabulario.');
    }
    if (!Number.isFinite(learningRate) || learningRate <= 0 || learningRate > 1) {
      throw new Error('La tasa de aprendizaje debe estar entre 0 y 1.');
    }
    const { context, x, hidden, logits } = this._forward(ids);
    const probs = softmax(logits);
    const loss = -Math.log(Math.max(probs[target], 1e-12));
    const dLogits = probs.slice();
    dLogits[target] -= 1;

    // Calcular todos los gradientes con los pesos anteriores a la actualización.
    const dHidden = zeros(this.hiddenSize);
    for (let j = 0; j < this.hiddenSize; j++) {
      for (let k = 0; k < this.vocabSize; k++) dHidden[j] += this.W2[j][k] * dLogits[k];
    }
    const dPre = dHidden.map((value, j) => value * (1 - hidden[j] * hidden[j]));
    const dX = zeros(x.length);
    for (let i = 0; i < x.length; i++) {
      for (let j = 0; j < this.hiddenSize; j++) dX[i] += this.W1[i][j] * dPre[j];
    }

    // Recorte sencillo de gradientes para evitar actualizaciones explosivas.
    const clip = value => Math.max(-1, Math.min(1, value));
    for (let j = 0; j < this.hiddenSize; j++) {
      for (let k = 0; k < this.vocabSize; k++) {
        this.W2[j][k] -= learningRate * clip(hidden[j] * dLogits[k]);
      }
    }
    for (let k = 0; k < this.vocabSize; k++) this.b2[k] -= learningRate * clip(dLogits[k]);
    for (let i = 0; i < x.length; i++) {
      for (let j = 0; j < this.hiddenSize; j++) {
        this.W1[i][j] -= learningRate * clip(x[i] * dPre[j]);
      }
    }
    for (let j = 0; j < this.hiddenSize; j++) this.b1[j] -= learningRate * clip(dPre[j]);
    for (let position = 0; position < this.contextSize; position++) {
      const tokenId = context[position];
      const offset = position * this.embeddingSize;
      for (let d = 0; d < this.embeddingSize; d++) {
        this.embeddings[tokenId][d] -= learningRate * clip(dX[offset + d]);
      }
    }
    this.steps++;
    return loss;
  }

  train(tokenIds, options = {}) {
    const steps = options.steps ?? 5000;
    const learningRate = options.learningRate ?? 0.025;
    const reportEvery = options.reportEvery ?? 500;
    if (!Number.isInteger(steps) || steps < 1 || steps > 10000000) {
      throw new Error('steps debe ser un entero entre 1 y 10000000.');
    }
    if (!Array.isArray(tokenIds) || tokenIds.length < this.contextSize + 2) {
      throw new Error('El corpus es demasiado corto. Añade más texto de entrenamiento.');
    }
    const losses = [];
    for (let step = 1; step <= steps; step++) {
      const targetIndex = 1 + Math.floor(Math.random() * (tokenIds.length - 1));
      const start = Math.max(0, targetIndex - this.contextSize);
      const loss = this.trainExample(tokenIds.slice(start, targetIndex), tokenIds[targetIndex], learningRate);
      if (step % reportEvery === 0 || step === 1 || step === steps) {
        losses.push({ step, loss: Number(loss.toFixed(4)) });
        if (typeof options.onProgress === 'function') options.onProgress({ step, steps, loss });
      }
    }
    return losses;
  }

  generate(seedIds, options = {}) {
    const maxNewTokens = options.maxNewTokens ?? 240;
    const temperature = options.temperature ?? 0.8;
    if (!Number.isInteger(maxNewTokens) || maxNewTokens < 1 || maxNewTokens > 10000) {
      throw new Error('maxNewTokens debe estar entre 1 y 10000.');
    }
    const ids = seedIds.slice();
    if (!ids.length) ids.push(0);
    for (let n = 0; n < maxNewTokens; n++) {
      const probs = softmax(this._forward(ids).logits, temperature);
      let roll = Math.random();
      let next = probs.length - 1;
      for (let i = 0; i < probs.length; i++) {
        roll -= probs[i];
        if (roll <= 0) { next = i; break; }
      }
      ids.push(next);
    }
    return ids.slice(seedIds.length);
  }

  toJSON() {
    return {
      format: 'duckia-neural-v1', vocabSize: this.vocabSize,
      contextSize: this.contextSize, embeddingSize: this.embeddingSize,
      hiddenSize: this.hiddenSize, steps: this.steps,
      embeddings: this.embeddings, W1: this.W1, b1: this.b1, W2: this.W2, b2: this.b2
    };
  }

  static fromJSON(data) {
    if (!data || data.format !== 'duckia-neural-v1' || !Number.isInteger(data.vocabSize) ||
        !Number.isInteger(data.contextSize) || !Number.isInteger(data.embeddingSize) ||
        !Number.isInteger(data.hiddenSize)) {
      throw new Error('Checkpoint inválido: configuración.');
    }
    const model = new DuckiaNeural(data);
    checkMatrix(data.embeddings, model.vocabSize, model.embeddingSize, 'embeddings');
    checkMatrix(data.W1, model.contextSize * model.embeddingSize, model.hiddenSize, 'W1');
    checkVector(data.b1, model.hiddenSize, 'b1');
    checkMatrix(data.W2, model.hiddenSize, model.vocabSize, 'W2');
    checkVector(data.b2, model.vocabSize, 'b2');
    model.embeddings = data.embeddings;
    model.W1 = data.W1;
    model.b1 = data.b1;
    model.W2 = data.W2;
    model.b2 = data.b2;
    model.steps = Number.isInteger(data.steps) && data.steps >= 0 ? data.steps : 0;
    return model;
  }

  save(filePath) { fs.writeFileSync(filePath, JSON.stringify(this.toJSON())); }
  static load(filePath) { return DuckiaNeural.fromJSON(JSON.parse(fs.readFileSync(filePath, 'utf8'))); }
}

module.exports = { DuckiaNeural, softmax };
