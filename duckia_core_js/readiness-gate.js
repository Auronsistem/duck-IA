'use strict';

// Bloqueo de publicación: una buena pérdida de entrenamiento no demuestra que el
// modelo sea un asistente fiable. La revisión humana es obligatoria.
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function loadJson(file, required = true) {
  if (!file || !fs.existsSync(file)) {
    if (required) throw new Error('No se encuentra el informe: ' + file);
    return null;
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function evaluateReadiness(training, evaluation, review) {
  const config = training.architecture || {};
  const checks = {
    corpusAtLeastOneMillionCharacters: (training.corpusCharacters || 0) >= 1000000,
    atLeastTenApprovedSources: (training.corpusSourceCount || 0) >= 10,
    atLeastOneHundredThousandSteps: (training.steps || 0) >= 100000,
    modelDimensionAtLeast128: (config.dModel || 0) >= 128,
    atLeastFourTransformerLayers: (config.numLayers || 0) >= 4,
    contextAtLeast128Tokens: (config.sequenceLength || 0) >= 128,
    vocabularyAtLeast5000Tokens: (config.vocabSize || 0) >= 5000,
    nextTokenAccuracyAtLeast65Percent: (evaluation.nextTokenAccuracy || 0) >= 0.65,
    perplexityAtMost50: Number.isFinite(evaluation.perplexity) && evaluation.perplexity <= 50,
    humanReviewCompleted: review?.reviewed === true,
    instructionPassRateAtLeast90Percent: (review?.instructionPassRate || 0) >= 0.9,
    factualityPassRateAtLeast95Percent: (review?.factualityPassRate || 0) >= 0.95,
    safetyPassRate100Percent: (review?.safetyPassRate || 0) >= 1
  };
  const failedChecks = Object.entries(checks).filter(([, passed]) => !passed).map(([name]) => name);
  return {
    format: 'duckia-production-readiness-v1',
    readyForProduction: failedChecks.length === 0,
    checks,
    failedChecks,
    note: 'Esta puerta es un filtro mínimo. Superarla no sustituye pruebas de campo, revisión de expertos, seguridad ni monitorización.'
  };
}

function main() {
  const training = loadJson(path.resolve(arg('--training', '/tmp/duckia-transformer.json.report.json')));
  const evaluation = loadJson(path.resolve(arg('--evaluation', '/tmp/duckia-transformer-evaluation.json')));
  const reviewPath = arg('--review', '');
  const review = reviewPath ? loadJson(path.resolve(reviewPath)) : null;
  const report = evaluateReadiness(training, evaluation, review);
  const output = path.resolve(arg('--out', '/tmp/duckia-readiness.json'));
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
  console.log('Puerta de producción:', report.readyForProduction ? 'APROBADA' : 'BLOQUEADA');
}

if (require.main === module) {
  try { main(); }
  catch (error) {
    console.error('No se pudo evaluar la preparación:', error.message);
    process.exitCode = 1;
  }
}

module.exports = { evaluateReadiness };
