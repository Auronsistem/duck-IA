'use strict';

// Prepara un corpus de entrenamiento a partir de textos propios o autorizados.
// Uso: node duckia_core_js/prepare-corpus.js
const fs = require('node:fs');
const path = require('node:path');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

const outputPath = path.resolve(arg('--out', 'data/prepared_corpus.txt'));
const sourcePaths = process.argv.includes('--sources')
  ? process.argv.slice(process.argv.indexOf('--sources') + 1).filter(value => !value.startsWith('--'))
  : ['data/corpus.txt', 'data/knowledge_extra.txt'];

if (!sourcePaths.length) {
  console.error('Indica al menos un archivo de texto después de --sources.');
  process.exit(1);
}

const seen = new Set();
const paragraphs = [];
let sourceCharacters = 0;
let duplicateCount = 0;

for (const source of sourcePaths) {
  const filePath = path.resolve(source);
  if (!fs.existsSync(filePath)) {
    console.error('No encuentro el archivo:', filePath);
    process.exit(1);
  }
  const raw = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
  sourceCharacters += Array.from(raw).length;
  const normalized = raw
    .replace(/\r\n?/g, '\n')
    .replace(/[\t ]+/g, ' ')
    .replace(/ *\n */g, '\n')
    .trim();

  for (const block of normalized.split(/\n\s*\n+/)) {
    const paragraph = block.replace(/\s+/g, ' ').trim();
    if (!paragraph) continue;
    const key = paragraph.toLocaleLowerCase('es');
    if (seen.has(key)) {
      duplicateCount++;
      continue;
    }
    seen.add(key);
    paragraphs.push(paragraph);
  }
}

const prepared = paragraphs.join('\n\n') + '\n';
const characterCount = Array.from(prepared).length;
if (characterCount < 1000) {
  console.error('El corpus preparado tiene menos de 1000 caracteres. Añade más contenido original y fiable.');
  process.exit(1);
}

fs.mkdirSync(path.dirname(outputPath), { recursive: true });
fs.writeFileSync(outputPath, prepared, 'utf8');

console.log('DUCK-IA · PREPARACIÓN DE CONOCIMIENTO');
console.log('Archivos procesados:', sourcePaths.length);
console.log('Caracteres de entrada:', sourceCharacters);
console.log('Párrafos únicos:', paragraphs.length);
console.log('Párrafos duplicados omitidos:', duplicateCount);
console.log('Caracteres preparados:', characterCount);
console.log('Archivo generado:', outputPath);
console.log('Importante: la limpieza no verifica la exactitud de los datos. Revisa las fuentes antes de entrenar.');
