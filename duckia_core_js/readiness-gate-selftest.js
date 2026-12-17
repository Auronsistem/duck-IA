'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const { evaluateReadiness } = require('./readiness-gate');

const reportPath = process.argv[2];
if (!reportPath || !fs.existsSync(reportPath)) throw new Error('Falta el informe de preparación.');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
assert.equal(report.format, 'duckia-production-readiness-v1');
assert.equal(report.readyForProduction, false, 'El modelo pequeño no debe activarse en producción.');
assert.ok(report.failedChecks.length > 0);
assert.equal(report.checks.humanReviewCompleted, false);

const incomplete = evaluateReadiness(
  { architecture: { dModel: 16, numLayers: 1, sequenceLength: 16, vocabSize: 2000 }, steps: 100, corpusCharacters: 90000, corpusSourceCount: 4 },
  { nextTokenAccuracy: 0.42, perplexity: 180 },
  null
);
assert.equal(incomplete.readyForProduction, false);
console.log('DUCK-IA readiness gate: el modelo experimental permanece bloqueado para producción.');
