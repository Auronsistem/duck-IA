'use strict';

const assert = require('node:assert/strict');
const { buildTokenizer, tokenizerFromJSON, splitTokens } = require('./tokenizer');

const sample = 'DUCK-IA aprende palabras.\\nLa IA aprende patrones.';
const tokenizer = buildTokenizer(sample);
const ids = tokenizer.encode(sample);
assert.equal(tokenizer.decode(ids), sample, 'El tokenizador debe reconstruir exactamente el texto.');
assert.ok(tokenizer.tokens.includes('DUCK'));
assert.ok(tokenizer.tokens.includes('palabras'));
assert.ok(tokenizer.tokens.includes('.'));
assert.ok(splitTokens('Hola, mundo!').length >= 4);
const loaded = tokenizerFromJSON(JSON.parse(JSON.stringify(tokenizer.toJSON())));
assert.equal(loaded.decode(loaded.encode(sample)), sample);
assert.equal(loaded.format, 'duckia-lexical-v1');

// Compatibilidad con el tokenizador antiguo de caracteres.
const legacy = tokenizerFromJSON({ format: 'duckia-char-v2', tokens: ['<BOS>', '<UNK>', 'a', 'b'] });
assert.deepEqual(legacy.encode('abba'), [3, 3, 2, 2]);
assert.equal(legacy.decode([2, 3, 3, 2]), 'abba');
console.log('DUCK-IA tokenizer: pruebas léxicas y compatibilidad superadas.');
