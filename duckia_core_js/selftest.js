'use strict';

const assert = require('node:assert/strict');
const { buildTokenizer, tokenizerFromJSON } = require('./tokenizer');
const { DuckiaNeural, softmax } = require('./neural');

const source = 'DUCKIA aprende patrones. La inteligencia artificial necesita datos y pruebas. ';
const tokenizer = buildTokenizer(source);
const encoded = tokenizer.encode(source);
assert.equal(tokenizer.decode(encoded), source, 'El tokenizador debe reconstruir el texto conocido.');
assert.equal(tokenizer.encode('🦆')[0], 1, 'Un carácter desconocido debe usar el token UNK.');
assert.equal(tokenizerFromJSON(tokenizer.toJSON()).decode(encoded), source);

const probabilities = softmax([1000, 1001, 999], 0.8);
assert.ok(probabilities.every(Number.isFinite));
assert.ok(Math.abs(probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-10);

const model = new DuckiaNeural({
  vocabSize: tokenizer.tokens.length,
  contextSize: 5,
  embeddingSize: 4,
  hiddenSize: 8
});
const before = model.toJSON().W2[0][0];
const loss = model.trainExample(encoded.slice(0, 5), encoded[5], 0.02);
assert.ok(Number.isFinite(loss) && loss > 0, 'La pérdida debe ser un número válido.');
assert.notEqual(model.toJSON().W2[0][0], before, 'El entrenamiento debe actualizar pesos.');

const generated = model.generate(encoded.slice(0, 5), { maxNewTokens: 12 });
assert.equal(generated.length, 12);
const restored = DuckiaNeural.fromJSON(JSON.parse(JSON.stringify(model.toJSON())));
assert.equal(restored.steps, 1);
assert.equal(restored.generate(encoded.slice(0, 5), { maxNewTokens: 3 }).length, 3);

assert.throws(() => DuckiaNeural.fromJSON({ format: 'duckia-neural-v1' }), /Checkpoint inválido/);
console.log('DUCKIA CORE: todas las pruebas básicas pasaron.');
