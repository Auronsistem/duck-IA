'use strict';

const ENGLISH_MARKERS = new Set([
  'the','what','why','how','when','where','who','which','can','could','would',
  'please','explain','define','tell','show','create','make','build','help',
  'hello','hi','thanks','thank','you','your','is','are','does','do','this',
  'that','with','from','about','for','and','but','because','into','mean',
  'calculate','solve','translate','write','summarize','good','morning',
  'afternoon','evening','night','i','my','name','need','want','me','we',
  'they','he','she','it','was','were','will','should','yes','not','please',
  'explain','tell','much','more','less','some','any','there','here','can',
  'thanks','welcome','today','tomorrow','yesterday'
]);

const SPANISH_MARKERS = new Set([
  'que','como','cuando','donde','quien','por','para','explica','dime',
  'muestra','crea','hacer','ayuda','hola','gracias','esto','esta','son',
  'eres','puedes','quiero','necesito','con','desde','sobre','porque',
  'calcula','resuelve','escribe','resume','buenos','buenas','dias',
  'tardes','noches','estas','tal','favor','muchas','mi','nombre','soy',
  'tambien','pero','hay','una','uno','unos','unas','el','la','los','las',
  'del','al','me','te','se','su','tu','claro','vale','hoy','manana',
  'ayer','hasta','luego','dime','puede','pueden','tengo','tiene'
]);

const ENGLISH_PHRASES = [
  'good morning','good afternoon','good evening','how are you',
  'what is','what are','who is','where is','why is','how to',
  'thank you','thanks for','please help','i need','i want',
  'can you','could you','tell me','show me','my name is',
  'see you later','good night'
];

const SPANISH_PHRASES = [
  'buenos dias','buenas tardes','buenas noches','como estas',
  'que tal','muchas gracias','por favor','necesito ayuda',
  'quiero saber','puedes ayudarme','dime que','que es','quien es',
  'donde esta','mi nombre es','hasta luego','buen dia'
];

function detectLanguage(value) {
  const normalized = String(value || '').toLowerCase().normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s']/g, ' ')
    .replace(/\s+/g, ' ').trim();

  if (!normalized) return 'es';

  let english = 0;
  let spanish = 0;
  for (const phrase of ENGLISH_PHRASES) {
    if (normalized.includes(phrase)) english += 3;
  }
  for (const phrase of SPANISH_PHRASES) {
    if (normalized.includes(phrase)) spanish += 3;
  }

  const words = normalized.match(/[a-z]+/g) || [];
  for (const word of words) {
    if (ENGLISH_MARKERS.has(word)) english++;
    if (SPANISH_MARKERS.has(word)) spanish++;
  }

  if (english === spanish) return 'es';
  return english > spanish ? 'en' : 'es';
}

module.exports = { detectLanguage };
