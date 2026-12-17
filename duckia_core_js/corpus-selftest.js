'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { loadApprovedSources } = require('./prepare-corpus');

const sources = loadApprovedSources(path.resolve('data/sources.json'));
assert.ok(sources.length >= 8);
assert.ok(sources.every(source => source.approved && source.license && source.author));
assert.ok(sources.every(source => source.filePath.startsWith(path.resolve('data') + path.sep)));

const output = path.join(os.tmpdir(), 'duckia-corpus-' + process.pid + '.txt');
const result = spawnSync(process.execPath, [
  path.resolve('duckia_core_js/prepare-corpus.js'),
  '--out', output
], { encoding: 'utf8' });
assert.equal(result.status, 0, result.stderr || result.stdout);
const prepared = fs.readFileSync(output, 'utf8');
const report = JSON.parse(fs.readFileSync(output + '.manifest.json', 'utf8'));
assert.ok(prepared.length > 90000);
assert.equal(report.format, 'duckia-prepared-corpus-v1');
assert.equal(report.sources.length, sources.length);
assert.ok(report.sources.every(source => /^[a-f0-9]{64}$/.test(source.sha256)));
assert.ok(report.uniqueParagraphs > 0);
assert.ok(report.preparedCharacters > 90000);
for (const term of ['fonología','JavaScript','teorema de Pitágoras','geografía peruana','coste de oportunidad']) {
  assert.ok(prepared.toLocaleLowerCase('es').includes(term.toLocaleLowerCase('es')), 'Falta contenido de: ' + term);
}
const dialogue = fs.readFileSync(path.resolve('data/dialogue_training_es.txt'), 'utf8');
assert.ok((dialogue.match(/^Usuario:/gm) || []).length >= 25);
assert.ok((dialogue.match(/^DUCK-IA:/gm) || []).length >= 25);
fs.unlinkSync(output);
fs.unlinkSync(output + '.manifest.json');
console.log('DUCK-IA corpus: fuentes aprobadas, hashes y manifiesto superados.');
