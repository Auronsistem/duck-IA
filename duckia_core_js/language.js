'use strict';

const ENGLISH_MARKERS = new Set([
  'the','what','why','how','when','where','who','which','can','could','would',
  'please','explain','define','tell','show','create','make','build','help',
  'hello','hi','thanks','thank','you','your','is','are','does','do','this',
  'that','with','from','about','for','and','but','because','into','mean',
  'calculate','solve','translate','write','summarize'
]);
const SPANISH_MARKERS = new Set([
  'que','qué','como','cómo','cuando','cuándo','donde','dónde','quien','quién',
  'por','para','explica','dime','muestra','crea','hacer','ayuda','hola',
  'gracias','esto','esta','está','son','eres','puedes','quiero','necesito',
  'con','desde','sobre','porque','calcula','resuelve','escribe','resume'
]);

function detectLanguage(value) {
  const words = String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '').match(/[a-z]+/g) || [];
  let english = 0;
  let spanish = 0;
  for (const word of words) {
    if (ENGLISH_MARKERS.has(word)) english++;
    if (SPANISH_MARKERS.has(word)) spanish++;
  }
  if (english === spanish) return 'es';
  return english > spanish ? 'en' : 'es';
}

module.exports = { detectLanguage };
