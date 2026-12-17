'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const reportPath = process.argv[2];
if (!reportPath || !fs.existsSync(reportPath)) {
  throw new Error('Indica el informe de evaluación JSON.');
}
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
assert.equal(report.format, 'duckia-transformer-evaluation-v1');
for (const field of ['unknownTokenRate', 'nextTokenAccuracy', 'meanCrossEntropy', 'perplexity']) {
  assert.ok(Number.isFinite(report[field]), 'Métrica no finita: ' + field);
}
assert.ok(report.unknownTokenRate >= 0 && report.unknownTokenRate <= 1);
assert.ok(report.nextTokenAccuracy >= 0 && report.nextTokenAccuracy <= 1);
assert.ok(report.meanCrossEntropy >= 0);
assert.ok(report.perplexity >= 1);
assert.ok(report.evaluatedTokens > 0);
console.log('DUCK-IA evaluación: métricas finitas y dentro de rango.');
