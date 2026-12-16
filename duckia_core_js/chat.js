'use strict';

// Consola local de DUCKIA. La memoria vive solo mientras este proceso está abierto.
const readline = require('node:readline');
const { loadDuckia } = require('./runtime');

let duckia;
try {
  duckia = loadDuckia();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}

console.log('DUCKIA local · escribe /salir para terminar o /limpiar para borrar la memoria de esta sesión.');
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, prompt: '\nTú: ' });
rl.prompt();
rl.on('line', line => {
  const input = line.trim();
  if (input === '/salir') return rl.close();
  if (input === '/limpiar') {
    duckia.memory.clear();
    console.log('Memoria temporal borrada.');
    return rl.prompt();
  }
  try {
    const result = duckia.generate(input);
    console.log('\nDUCKIA: ' + (result.answer || '[El modelo no generó texto reconocible.]'));
  } catch (error) {
    console.error('No se pudo generar:', error.message);
  }
  rl.prompt();
});
