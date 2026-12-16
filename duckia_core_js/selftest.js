'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { buildTokenizer, tokenizerFromJSON } = require('./tokenizer');
const { DuckiaNeural, softmax } = require('./neural');
const { DuckiaMemory } = require('./memory');
const { loadDuckia } = require('./runtime');
const { createKnowledgeBase } = require('./knowledge');

const source = 'DUCKIA aprende patrones. La inteligencia artificial necesita datos y pruebas. ';
const tokenizer = buildTokenizer(source);
const encoded = tokenizer.encode(source);
assert.equal(tokenizer.decode(encoded), source, 'El tokenizador debe reconstruir el texto conocido.');
assert.equal(tokenizer.encode('🦆')[0], 1, 'Un carácter desconocido debe usar el token UNK.');
assert.equal(tokenizerFromJSON(tokenizer.toJSON()).decode(encoded), source);

const probabilities = softmax([1000, 1001, 999], 0.8);
assert.ok(probabilities.every(Number.isFinite));
assert.ok(Math.abs(probabilities.reduce((a, b) => a + b, 0) - 1) < 1e-10);

const model = new DuckiaNeural({ vocabSize: tokenizer.tokens.length, contextSize: 5, embeddingSize: 4, hiddenSize: 8 });
const before = model.toJSON().W2[0][0];
const loss = model.trainExample(encoded.slice(0, 5), encoded[5], 0.02);
assert.ok(Number.isFinite(loss) && loss > 0);
assert.notEqual(model.toJSON().W2[0][0], before);
assert.equal(model.generate(encoded.slice(0, 5), { maxNewTokens: 12 }).length, 12);
const restored = DuckiaNeural.fromJSON(JSON.parse(JSON.stringify(model.toJSON())));
assert.equal(restored.steps, 1);
assert.equal(restored.generate(encoded.slice(0, 5), { maxNewTokens: 3 }).length, 3);
assert.throws(() => DuckiaNeural.fromJSON({ format: 'duckia-neural-v1' }), /Checkpoint inválido/);

const memory = new DuckiaMemory({ maxTurns: 2, maxChars: 300 });
memory.add('user', 'Hola');
memory.add('assistant', 'Hola, ¿en qué te ayudo?');
memory.add('user', 'Recuerda esta conversación');
memory.add('assistant', 'Lo tendré en cuenta en esta sesión.');
memory.add('user', 'Una pregunta más');
assert.equal(memory.size, 4, 'La memoria debe conservar como máximo dos intercambios recientes.');
assert.match(memory.toPrompt('Siguiente pregunta'), /Usuario: Siguiente pregunta/);
memory.clear();
assert.equal(memory.size, 0, 'La memoria debe poder borrarse.');

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'duckia-test-'));
try {
  const checkpoint = path.join(temp, 'checkpoint.json');
  const tokenizerFile = path.join(temp, 'tokenizer.json');
  model.save(checkpoint);
  fs.writeFileSync(tokenizerFile, JSON.stringify(tokenizer.toJSON()));
  const runtime = loadDuckia({ checkpointPath: checkpoint, tokenizerPath: tokenizerFile });
  const generated = runtime.generate('Hola', { maxNewTokens: 5 });
  assert.equal(typeof generated.answer, 'string');
  assert.equal(generated.steps, 1);
  assert.throws(() => loadDuckia({ checkpointPath: path.join(temp, 'missing.json'), tokenizerPath: tokenizerFile }), /todavía no tiene un modelo entrenado/);
} finally {
  fs.rmSync(temp, { recursive: true, force: true });
}


const corpusPath = path.join(__dirname, '..', 'data', 'corpus.txt');
const knowledge = createKnowledgeBase(fs.readFileSync(corpusPath, 'utf8'));
const mathAnswer = knowledge.answer('¿Qué es una fracción?');
assert.equal(mathAnswer.found, true, 'La base local debe encontrar información sobre fracciones.');
assert.match(mathAnswer.answer, /numerador|denominador/i);
const unknownAnswer = knowledge.answer('¿Qué es la tokenización cuántica de cristales?');
assert.equal(unknownAnswer.found, false, 'La base debe reconocer cuando no tiene información suficiente.');
assert.ok(knowledge.size >= 10, 'La base local debe cargar los párrafos del corpus.');
const aiAnswer = knowledge.answer('¿Qué es la IA?');
assert.equal(aiAnswer.found, true, 'El buscador debe reconocer IA como inteligencia artificial.');
assert.match(aiAnswer.answer, /inteligencia artificial/i);
const pcResults = knowledge.search('¿Cómo funciona un ordenador?');
assert.ok(pcResults.length > 0, 'El buscador debe reconocer ordenador como computadora.');


console.log('DUCKIA CORE: todas las pruebas básicas pasaron.');
