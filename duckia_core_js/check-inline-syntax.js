'use strict';

const fs = require('node:fs');
const vm = require('node:vm');

const html = fs.readFileSync('index.html', 'utf8');
const match = html.match(/<script type="module">([\s\S]*?)<\/script>/);
if (!match) throw new Error('No se encontró el script principal de DUCK-IA.');

const source = match[1].replace(
  /^\s*import\s+\{\s*createClient\s*\}\s+from\s+['"][^'"]+['"];\s*/,
  ''
);
const wrapped = 'async function __duckia_page__() {\n' + source + '\n}';
new vm.Script(wrapped, { filename: 'index.html:module-script' });
console.log('DUCK-IA: sintaxis del script de la página correcta.');
