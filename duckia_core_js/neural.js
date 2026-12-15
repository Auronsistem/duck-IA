'use strict';

// DUCKIA NEURAL v0.1
// Red neuronal pequeña de predicción del siguiente carácter.
// Arquitectura: embeddings de contexto -> capa tanh -> softmax.
// Implementada en JavaScript puro, sin Python, PyTorch ni APIs externas.

const fs = require('node:fs');

function randn(scale = 0.08) {
  // Aproximación sencilla a una distribución normal.
  return (Math.random() + Math.random() + Math.random() + Math.random() - 2) * scale;
}
function zeros(length) { return Array.from({ length }, () => 0); }
function matrix(rows, cols, scale = 0.08) {
  return Array.from({ length: rows }, () => Array.from({ length: cols }, () => randn(scale)));
}
function softmax(logits, temperature = 1) {
  const t = Math.max(0.15, temperature);
  const max = Math.max(...logits) / t;
  const exps = logits.map(value => Math.exp(value / t - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map(value => value / sum);
}

class DuckiaNeural {
  constructor(config = {}) {
    this.vocabSize = config.vocabSize;
    this.contextSize = config.contextSize || 12;
    this.embeddingSize = config.embeddingSize || 12;
    this.hiddenSize = config.hiddenSize || 48;
    if (!Number.isInteger(this.vocabSize) || this.vocabSize < 2) {
      throw new Error('vocabSize debe ser un entero mayor que 1.');
    }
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
    return context;
  }

  _forward(ids) {
    const context = this._context(ids);
    const x = [];
    for (const tokenId of context) {
      const row = this.embeddings[tokenId] || this.embeddings[0];
      for (const value of row) x.push(value);
    }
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
    const { context, x, hidden, logits } = this._forward(ids);
    const probs = softmax(logits);
    const loss = -Math.log(Math.max(probs[target] || 0, 1e-12));

    const dLogits = probs.slice();
    dLogits[target] -= 1;

    const dHidden = zeros(this.hiddenSize);
    for (let j = 0; j < this.hiddenSize; j++) {
      for (let k = 0; k < this.vocabSize; k++) {
        dHidden[j] += this.W2[j][k] * dLogits[k];
      }
    }

    for (let j = 0; j < this.hiddenSize; j++) {
      for (let k = 0; k < this.vocabSize; k++) {
        this.W2[j][k] -= learningRate * hidden[j] * dLogits[k];
      }
    }
    for (let k = 0; k < this.vocabSize; k++) {
      this.b2[k] -= learningRate * dLogits[k];
    }

    const dPre = dHidden.map((value, j) => value * (1 - hidden[j] * hidden[j]));
    const dX = zeros(x.length);
    for (let i = 0; i < x.length; i++) {
      for (let j = 0; j < this.hiddenSize; j++) {
        dX[i] += this.W1[i][j] * dPre[j];
      }
    }
    for (let i = 0; i < x.length; i++) {
      for (let j = 0; j < this.hiddenSize; j++) {
        this.W1[i][j] -= learningRate * x[i] * dPre[j];
      }
    }
    for (let j = 0; j < this.hiddenSize; j++) {
      this.b1[j] -= learningRate * dPre[j];
    }
    for (let position = 0; position < this.contextSize; position++) {
      const tokenId = context[position];
      const offset = position * this.embeddingSize;
      for (let d = 0; d < this.embeddingSize; d++) {
        this.embeddings[tokenId][d] -= learningRate * dX[offset + d];
      }
    }
    this.steps++;
    return loss;
  }

  train(tokenIds, options = {}) {
    const steps = options.steps || 5000;
    const learningRate = options.learningRate || 0.025;
    const reportEvery = options.reportEvery || 500;
    if (tokenIds.length < this.contextSize + 2) {
      throw new Error('El corpus es demasiado corto. Añade más texto de entrenamiento.');
    }
    const losses = [];
    for (let step = 1; step <= steps; step++) {
      const targetIndex = 1 + Math.floor(Math.random() * (tokenIds.length - 1));
      const start = Math.max(0, targetIndex - this.contextSize);
      const input = tokenIds.slice(start, targetIndex);
      const loss = this.trainExample(input, tokenIds[targetIndex], learningRate);
      if (step % reportEvery === 0 || step === 1 || step === steps) {
        losses.push({ step, loss: Number(loss.toFixed(4)) });
        if (typeof options.onProgress === 'function') options.onProgress({ step, steps, loss });
      }
    }
    return losses;
  }

  generate(seedIds, options = {}) {
    const maxNewTokens = options.maxNewTokens || 240;
    const temperature = options.temperature || 0.8;
    const ids = seedIds.slice();
    if (!ids.length) ids.push(0);
    for (let n = 0; n < maxNewTokens; n++) {
      const { logits } = this._forward(ids);
      const probs = softmax(logits, temperature);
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
      format: 'duckia-neural-v1',
      vocabSize: this.vocabSize,
      contextSize: this.contextSize,
      embeddingSize: this.embeddingSize,
      hiddenSize: this.hiddenSize,
      steps: this.steps,
      embeddings: this.embeddings,
      W1: this.W1, b1: this.b1, W2: this.W2, b2: this.b2
    };
  }

  static fromJSON(data) {
    if (!data || data.format !== 'duckia-neural-v1') throw new Error('Checkpoint DUCKIA no válido.');
    const model = new DuckiaNeural(data);
    for (const key of ['embeddings', 'W1', 'b1', 'W2', 'b2']) model[key] = data[key];
    model.steps = data.steps || 0;
    return model;
  }

  save(path) { fs.writeFileSync(path, JSON.stringify(this.toJSON())); }
  static load(path) { return DuckiaNeural.fromJSON(JSON.parse(fs.readFileSync(path, 'utf8'))); }
}

module.exports = { DuckiaNeural };
