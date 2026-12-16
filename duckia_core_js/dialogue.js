'use strict';

// DUCK-IA Dialogue Core v1: intenciones explícitas y respuestas verificadas.
// Este módulo es determinista; no finge ser un modelo generativo.
function normalize(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9ñ¿?¡!+*/().,=\s-]/g, ' ').replace(/\s+/g, ' ').trim();
}

function respondToIntent(input) {
  const q = normalize(input).replace(/[¿?¡!.,]+/g, '').trim();
  if (/^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)$/.test(q)) {
    return { answer: '¡Hola! Soy DUCK-IA. Puedo ayudarte con matemáticas, tecnología, ciencia y otras consultas. ¿Qué te gustaría hacer?', source: 'dialogue-greeting', found: true };
  }
  if (/^(ok|okay|aja|entiendo|vale|gracias|muchas gracias)$/.test(q)) {
    return { answer: '¡De acuerdo! Cuando quieras, dime qué necesitas y lo vemos paso a paso.', source: 'dialogue-acknowledgement', found: true };
  }
  if (/^(como estas|que tal estas)$/.test(q)) {
    return { answer: '¡Gracias por preguntar! Estoy funcionando y listo para ayudarte. ¿Qué hacemos?', source: 'dialogue-smalltalk', found: true };
  }
  if (/^(crea|crear|haz|hacer|construye|construir|necesito|quiero) (un |una )?(sitio web|pagina web|pagina|web)$/.test(q) || /^(crea|crear|haz|hacer|construye|construir) (un |una )?(sitio web|pagina web)$/.test(q)) {
    return { answer: '¡Claro! Puedo ayudarte a preparar la estructura y el código de un sitio web. ¿De qué será la página: un negocio, un portafolio, una tienda o un proyecto personal?', source: 'dialogue-website-intent', found: true };
  }
  if (/^(como preparo pan|como hacer pan|como se hace el pan|receta de pan|preparar pan)$/.test(q)) {
    return { answer: 'Para preparar un pan casero sencillo:\n\n1. Mezcla 500 g de harina, 7 g de levadura seca, 10 g de sal y unos 300 ml de agua tibia.\n2. Añade el agua poco a poco y mezcla hasta formar una masa.\n3. Amasa unos 8–10 minutos, hasta que quede uniforme.\n4. Cubre la masa y déjala reposar alrededor de una hora, hasta que aumente de tamaño.\n5. Dale forma y deja reposar otros 30 minutos.\n6. Hornea a 200 °C durante aproximadamente 30–35 minutos, hasta que esté dorado.\n\nLos tiempos pueden variar según el horno y la temperatura ambiente.', source: 'dialogue-recipe-bread', found: true };
  }
  if (/^(quien conquisto america|quienes conquistaron america|quien descubrio america)$/.test(q)) {
    return { answer: 'No hubo una sola persona que conquistara toda América. La colonización europea ocurrió durante varios siglos y fue impulsada principalmente por las monarquías española y portuguesa, entre otras potencias. Cristóbal Colón llegó al Caribe en 1492, iniciando una etapa de expansión europea; después hubo campañas en distintas regiones, resistencias indígenas y grandes cambios para los pueblos originarios. Decir que una sola persona “conquistó América” simplifica demasiado un proceso histórico amplio.', source: 'dialogue-history-americas', found: true };
  }
  return null;
}

module.exports = { respondToIntent, normalize };
