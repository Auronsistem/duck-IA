'use strict';

// DUCK-IA Transformer v0.1 — decoder causal pequeño, implementado en JavaScript.
// Este prototipo se entrena y evalúa aparte; no se conecta al chat de producción
// hasta superar las pruebas de calidad y generalización.

const tf = require('@tensorflow/tfjs');

function assertInteger(value, name, min, max) {
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(name + ' debe ser un entero entre ' + min + ' y ' + max + '.');
  }
}

class DuckiaTransformer {
  constructor(config = {}) {
    this.config = {
      vocabSize: config.vocabSize ?? 128,
      sequenceLength: config.sequenceLength ?? 32,
      dModel: config.dModel ?? 32,
      numHeads: config.numHeads ?? 4,
      ffDim: config.ffDim ?? 64,
      numLayers: config.numLayers ?? 1,
      seed: config.seed ?? 1337
    };
    const c = this.config;
    assertInteger(c.vocabSize, 'vocabSize', 2, 20000);
    assertInteger(c.sequenceLength, 'sequenceLength', 2, 512);
    assertInteger(c.dModel, 'dModel', 4, 512);
    assertInteger(c.numHeads, 'numHeads', 1, 16);
    assertInteger(c.ffDim, 'ffDim', c.dModel, 2048);
    assertInteger(c.numLayers, 'numLayers', 1, 8);
    if (c.dModel % c.numHeads !== 0) {
      throw new Error('dModel debe ser divisible por numHeads.');
    }

    assertInteger(c.seed, 'seed', 0, 2147483647);
    this.variables = [];
    this.randomCounter = 0;
    this.tokenEmbedding = this.variable([c.vocabSize, c.dModel], 0.02);
    this.positionEmbedding = this.variable([c.sequenceLength, c.dModel], 0.02);
    this.blocks = Array.from({ length: c.numLayers }, () => this.createBlock());
    this.finalGamma = this.variable([c.dModel], 0, 1);
    this.finalBeta = this.variable([c.dModel], 0, 0);
    this.outputWeight = this.variable([c.dModel, c.vocabSize], 0.02);
    this.outputBias = this.variable([c.vocabSize], 0, 0);
  }

  variable(shape, scale = 0.02, constant = null) {
    const seed = (this.config.seed + this.randomCounter++) >>> 0;
    const initial = constant === null
      ? tf.randomNormal(shape, 0, scale, 'float32', seed)
      : tf.fill(shape, constant);
    const result = tf.variable(initial);
    initial.dispose();
    this.variables.push(result);
    return result;
  }

  dense(input, weight, bias) {
    const shape = input.shape;
    const flattened = tf.reshape(input, [-1, shape[shape.length - 1]]);
    const projected = tf.add(tf.matMul(flattened, weight), bias);
    return tf.reshape(projected, [...shape.slice(0, -1), bias.shape[0]]);
  }

  createBlock() {
    const d = this.config.dModel;
    const f = this.config.ffDim;
    return {
      ln1Gamma: this.variable([d], 0, 1),
      ln1Beta: this.variable([d], 0, 0),
      qWeight: this.variable([d, d]),
      qBias: this.variable([d], 0, 0),
      kWeight: this.variable([d, d]),
      kBias: this.variable([d], 0, 0),
      vWeight: this.variable([d, d]),
      vBias: this.variable([d], 0, 0),
      outWeight: this.variable([d, d]),
      outBias: this.variable([d], 0, 0),
      ln2Gamma: this.variable([d], 0, 1),
      ln2Beta: this.variable([d], 0, 0),
      ff1Weight: this.variable([d, f]),
      ff1Bias: this.variable([f], 0, 0),
      ff2Weight: this.variable([f, d]),
      ff2Bias: this.variable([d], 0, 0)
    };
  }

  layerNorm(input, gamma, beta) {
    const stats = tf.moments(input, -1, true);
    const normalized = tf.div(
      tf.sub(input, stats.mean),
      tf.sqrt(tf.add(stats.variance, 1e-5))
    );
    return tf.add(tf.mul(normalized, gamma), beta);
  }

  gelu(input) {
    const coefficient = Math.sqrt(2 / Math.PI);
    const cubic = tf.mul(tf.pow(input, 3), 0.044715);
    const inner = tf.mul(tf.add(input, cubic), coefficient);
    return tf.mul(tf.mul(input, 0.5), tf.add(tf.tanh(inner), 1));
  }

  forward(inputIds) {
    return tf.tidy(() => {
      const c = this.config;
      const shape = inputIds.shape;
      if (shape.length !== 2) throw new Error('Los tokens deben tener forma [lote, secuencia].');
      const sequenceLength = shape[1];
      if (sequenceLength < 1 || sequenceLength > c.sequenceLength) {
        throw new Error('La secuencia supera el límite del Transformer.');
      }

      let x = tf.add(
        tf.gather(this.tokenEmbedding, inputIds),
        tf.expandDims(tf.slice(this.positionEmbedding, [0, 0], [sequenceLength, c.dModel]), 0)
      );

      const headDim = c.dModel / c.numHeads;
      const maskValues = [];
      for (let row = 0; row < sequenceLength; row++) {
        for (let column = 0; column < sequenceLength; column++) {
          maskValues.push(column <= row ? 0 : -1e9);
        }
      }
      const causalMask = tf.tensor4d(maskValues, [1, 1, sequenceLength, sequenceLength]);

      for (const block of this.blocks) {
        const normalized = this.layerNorm(x, block.ln1Gamma, block.ln1Beta);
        const splitHeads = tensor => tf.transpose(
          tf.reshape(tensor, [shape[0], sequenceLength, c.numHeads, headDim]),
          [0, 2, 1, 3]
        );
        const q = splitHeads(this.dense(normalized, block.qWeight, block.qBias));
        const k = splitHeads(this.dense(normalized, block.kWeight, block.kBias));
        const v = splitHeads(this.dense(normalized, block.vWeight, block.vBias));
        const scores = tf.add(
          tf.div(tf.matMul(q, k, false, true), Math.sqrt(headDim)),
          causalMask
        );
        const attention = tf.matMul(tf.softmax(scores, -1), v);
        const merged = tf.reshape(
          tf.transpose(attention, [0, 2, 1, 3]),
          [shape[0], sequenceLength, c.dModel]
        );
        x = tf.add(x, this.dense(merged, block.outWeight, block.outBias));

        const ffInput = this.layerNorm(x, block.ln2Gamma, block.ln2Beta);
        const ffHidden = this.gelu(this.dense(ffInput, block.ff1Weight, block.ff1Bias));
        x = tf.add(x, this.dense(ffHidden, block.ff2Weight, block.ff2Bias));
      }

      const finalHidden = this.layerNorm(x, this.finalGamma, this.finalBeta);
      return this.dense(finalHidden, this.outputWeight, this.outputBias);
    });
  }

  async trainStep(inputIds, targetIds, optimizer) {
    return this.trainBatch([inputIds], [targetIds], optimizer);
  }

  async trainBatch(inputBatch, targetBatch, optimizer) {
    if (!Array.isArray(inputBatch) || !Array.isArray(targetBatch) ||
        inputBatch.length < 1 || inputBatch.length > 64 ||
        inputBatch.length !== targetBatch.length) {
      throw new Error('El lote debe contener entre 1 y 64 secuencias de entrada y objetivo.');
    }
    const sequenceLength = inputBatch[0]?.length;
    if (!Number.isInteger(sequenceLength) || sequenceLength < 1 ||
        sequenceLength > this.config.sequenceLength ||
        inputBatch.some(row => !Array.isArray(row) || row.length !== sequenceLength) ||
        targetBatch.some(row => !Array.isArray(row) || row.length !== sequenceLength)) {
      throw new Error('Las secuencias del lote deben tener la misma longitud y respetar el contexto máximo.');
    }
    const vocabSize = this.config.vocabSize;
    const invalid = [...inputBatch.flat(), ...targetBatch.flat()].some(
      id => !Number.isInteger(id) || id < 0 || id >= vocabSize
    );
    if (invalid) throw new Error('El lote contiene tokens fuera del vocabulario.');

    const batchSize = inputBatch.length;
    const x = tf.tensor2d(inputBatch, [batchSize, sequenceLength], 'int32');
    const y = tf.tensor2d(targetBatch, [batchSize, sequenceLength], 'int32');
    let value, grads;
    try {
      ({ value, grads } = tf.variableGrads(() => tf.tidy(() => {
        const logits = this.forward(x);
        const labels = tf.reshape(tf.oneHot(y, vocabSize), [-1, vocabSize]);
        const flatLogits = tf.reshape(logits, [-1, vocabSize]);
        return tf.mean(tf.losses.softmaxCrossEntropy(labels, flatLogits));
      }), this.variables));
      const loss = value.dataSync()[0];
      optimizer.applyGradients(grads);
      if (!Number.isFinite(loss)) throw new Error('La pérdida del modelo no es finita.');
      return loss;
    } finally {
      x.dispose();
      y.dispose();
      if (value) value.dispose();
      if (grads) Object.values(grads).forEach(gradient => gradient.dispose());
    }
  }

  async predictNext(inputIds) {
    if (!Array.isArray(inputIds) || inputIds.length < 1) {
      throw new Error('Se necesita al menos un token de contexto.');
    }
    const ids = inputIds.slice(-this.config.sequenceLength);
    const tensor = tf.tensor2d([ids], [1, ids.length], 'int32');
    try {
      return tf.tidy(() => {
        const logits = this.forward(tensor);
        const last = tf.slice(logits, [0, ids.length - 1, 0], [1, 1, this.config.vocabSize]);
        const probabilities = tf.softmax(tf.squeeze(last, [0, 1]));
        return Array.from(probabilities.dataSync());
      });
    } finally {
      tensor.dispose();
    }
  }

  toJSON() {
    return {
      format: 'duckia-transformer-v1',
      config: this.config,
      weights: this.variables.map(variable => ({
        shape: variable.shape,
        values: Array.from(variable.dataSync())
      }))
    };
  }

  loadWeights(checkpoint) {
    if (!checkpoint || checkpoint.format !== 'duckia-transformer-v1' ||
        JSON.stringify(checkpoint.config) !== JSON.stringify(this.config) ||
        !Array.isArray(checkpoint.weights) || checkpoint.weights.length !== this.variables.length) {
      throw new Error('El checkpoint del Transformer no coincide con su arquitectura.');
    }
    checkpoint.weights.forEach((entry, index) => {
      const variable = this.variables[index];
      if (!entry || JSON.stringify(entry.shape) !== JSON.stringify(variable.shape) ||
          !Array.isArray(entry.values) ||
          entry.values.length !== variable.size ||
          entry.values.some(value => !Number.isFinite(value))) {
        throw new Error('El checkpoint contiene pesos inválidos.');
      }
      const tensor = tf.tensor(entry.values, entry.shape);
      variable.assign(tensor);
      tensor.dispose();
    });
  }

  dispose() {
    this.variables.forEach(variable => variable.dispose());
    this.variables = [];
  }
}

module.exports = { DuckiaTransformer };
