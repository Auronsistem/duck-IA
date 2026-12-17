'use strict';

// Prepara corpus de entrenamiento y registra la procedencia de cada archivo.
// Por defecto solo acepta fuentes aprobadas en data/sources.json.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : fallback;
}

function loadApprovedSources(manifestPath) {
  if (!fs.existsSync(manifestPath)) throw new Error('Falta el manifiesto de fuentes: ' + manifestPath);
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  if (!manifest || manifest.format !== 'duckia-source-manifest-v1' || !Array.isArray(manifest.sources) || !manifest.sources.length) {
    throw new Error('El manifiesto de fuentes tiene un formato no válido.');
  }
  const dataRoot = path.resolve('data') + path.sep;
  return manifest.sources.map((entry, index) => {
    if (!entry || entry.approved !== true || typeof entry.file !== 'string' ||
        typeof entry.title !== 'string' || !entry.title.trim() ||
        typeof entry.author !== 'string' || !entry.author.trim() ||
        typeof entry.license !== 'string' || !entry.license.trim()) {
      throw new Error('La fuente #' + (index + 1) + ' necesita archivo, título, autoría, licencia y aprobación explícita.');
    }
    const filePath = path.resolve(entry.file);
    if (!filePath.startsWith(dataRoot)) throw new Error('Las fuentes del manifiesto deben estar dentro de data/.');
    return {
      file: entry.file,
      filePath,
      title: entry.title.trim(),
      author: entry.author.trim(),
      license: entry.license.trim(),
      sourceUrl: typeof entry.sourceUrl === 'string' ? entry.sourceUrl.trim() : '',
      approved: true
    };
  });
}

function main() {
  const outputPath = path.resolve(arg('--out', 'data/prepared_corpus.txt'));
  const manifestPath = path.resolve(arg('--manifest', 'data/sources.json'));
  const hasOverride = process.argv.includes('--sources');
  let sources;

  if (hasOverride) {
    sources = process.argv.slice(process.argv.indexOf('--sources') + 1)
      .filter(value => !value.startsWith('--'))
      .map(file => ({
        file,
        filePath: path.resolve(file),
        title: path.basename(file),
        author: 'No declarado: revisar manualmente',
        license: 'No declarada: revisar manualmente',
        sourceUrl: '',
        approved: false
      }));
    if (!sources.length) throw new Error('Indica al menos un archivo después de --sources.');
    console.warn('AVISO: --sources omite el manifiesto. Comprueba derechos, autoría y privacidad antes de entrenar.');
  } else {
    sources = loadApprovedSources(manifestPath);
  }

  const seen = new Set();
  const paragraphs = [];
  const sourceReports = [];
  let sourceCharacters = 0;
  let duplicateCount = 0;

  for (const source of sources) {
    if (!fs.existsSync(source.filePath)) throw new Error('No encuentro el archivo: ' + source.filePath);
    const raw = fs.readFileSync(source.filePath, 'utf8').replace(/^\uFEFF/, '');
    sourceCharacters += Array.from(raw).length;
    const normalized = raw
      .replace(/\r\n?/g, '\n')
      .replace(/[\t ]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .trim();
    const sourceParagraphs = normalized.split(/\n\s*\n+/).map(block => block.replace(/\s+/g, ' ').trim()).filter(Boolean);
    let accepted = 0;

    for (const paragraph of sourceParagraphs) {
      const key = paragraph.toLocaleLowerCase('es');
      if (seen.has(key)) {
        duplicateCount++;
        continue;
      }
      seen.add(key);
      paragraphs.push(paragraph);
      accepted++;
    }

    sourceReports.push({
      file: source.file,
      title: source.title,
      author: source.author,
      license: source.license,
      sourceUrl: source.sourceUrl || null,
      approved: source.approved,
      sha256: crypto.createHash('sha256').update(raw, 'utf8').digest('hex'),
      characters: Array.from(raw).length,
      paragraphs: sourceParagraphs.length,
      uniqueParagraphsAdded: accepted
    });
  }

  const prepared = paragraphs.join('\n\n') + '\n';
  const characterCount = Array.from(prepared).length;
  if (characterCount < 1000) throw new Error('El corpus preparado tiene menos de 1000 caracteres.');

  fs.mkdirSync(path.dirname(outputPath), { recursive: true });
  fs.writeFileSync(outputPath, prepared, 'utf8');
  const report = {
    format: 'duckia-prepared-corpus-v1',
    sourceManifest: hasOverride ? null : path.relative(process.cwd(), manifestPath),
    sourceCount: sourceReports.length,
    sourceCharacters,
    uniqueParagraphs: paragraphs.length,
    duplicateParagraphsOmitted: duplicateCount,
    preparedCharacters: characterCount,
    sources: sourceReports,
    warning: 'La procedencia y la limpieza no garantizan exactitud factual. Revisa las fuentes antes de entrenar.'
  };
  fs.writeFileSync(outputPath + '.manifest.json', JSON.stringify(report, null, 2) + '\n');

  console.log('DUCK-IA · PREPARACIÓN DE CORPUS');
  console.log('Fuentes procesadas:', sourceReports.length);
  console.log('Párrafos únicos:', paragraphs.length, '| Duplicados omitidos:', duplicateCount);
  console.log('Caracteres preparados:', characterCount);
  console.log('Corpus:', outputPath);
  console.log('Procedencia:', outputPath + '.manifest.json');
}

if (require.main === module) {
  try { main(); }
  catch (error) {
    console.error('No se pudo preparar el corpus:', error.message);
    process.exitCode = 1;
  }
}

module.exports = { loadApprovedSources };
