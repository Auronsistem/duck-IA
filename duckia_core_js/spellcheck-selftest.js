'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createSpellChecker } = require('./spellcheck');

const files = [
  'data/corpus.txt',
  'data/knowledge_extra.txt',
  'data/vocabulary_technical_es.txt',
  'data/dialogue_training_es.txt'
];
const source = files.map(file => fs.readFileSync(path.resolve(file), 'utf8')).join('\n');
const checker = createSpellChecker(source);

const typo = checker.correct('Voy a dar una velta por el parque.');
const compilerTypo = checker.correct('¿Qué es un compulador?');
assert.equal(compilerTypo.text, '¿Qué es un compilador?');
assert.equal(typo.text, 'Voy a dar una vuelta por el parque.');
assert.equal(typo.corrections[0].from, 'velta');
assert.equal(typo.corrections[0].to, 'vuelta');

const common = checker.correct('qeu quiero aprender tecnolgia.');
assert.equal(common.text, 'que quiero aprender tecnología.');

const technical = checker.correct('TensorFlow y API permiten crear software.');
assert.equal(technical.text, 'TensorFlow y API permiten crear software.');
const properName = checker.correct('Auron desarrolla Duck-IA.');
assert.equal(properName.text, 'Auron desarrolla Duck-IA.');
const contextCorrection = checker.correct('El baco de datos está disponible.', 'Antes hablamos del banco de datos y sus tablas.');
assert.equal(contextCorrection.text, 'El banco de datos está disponible.');
const accent = checker.correct('¿Qué significa tokenización?');
assert.equal(accent.changed, false);
const uncertain = checker.correct('zxqvplm');
assert.equal(uncertain.changed, false);
assert.ok(checker.vocabularySize > 100);

console.log('DUCK-IA spellcheck: corrección conservadora, contexto y términos técnicos superados.');
