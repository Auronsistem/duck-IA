'use strict';

// DUCK-IA Dialogue Core v2: reconocimiento de intenciones y continuidad básica.
// Es un sistema determinista; no se presenta como un modelo generativo.
function normalize(value) {
  return String(value || '').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9ñ¿?¡!+*/().,=\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanQuestion(value) {
  return normalize(value).replace(/[¿?¡!.,]+/g, '').trim();
}

function lastAssistantAnswer(history) {
  if (!Array.isArray(history)) return '';
  for (let i = history.length - 1; i >= 0; i--) {
    if (history[i] && history[i].role === 'assistant' && typeof history[i].content === 'string') {
      return history[i].content.trim();
    }
  }
  return '';
}

function respondToIntent(input, history = []) {
  const q = cleanQuestion(input);
  if (!q) return null;

  if (/^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos)$/.test(q)) {
    return { answer: '¡Hola! Soy DUCK-IA. Puedo ayudarte con matemáticas, tecnología, ciencia, escritura y consultas generales. ¿Qué necesitas?', source: 'dialogue-greeting', found: true };
  }

  if (/^(ok|okay|aja|entiendo|vale|de acuerdo|listo)$/.test(q)) {
    return { answer: '¡De acuerdo! Cuando quieras, dime qué necesitas y seguimos paso a paso.', source: 'dialogue-acknowledgement', found: true };
  }

  if (/^(gracias|muchas gracias|te lo agradezco|perfecto gracias)$/.test(q)) {
    return { answer: '¡De nada! Me alegra que la información te haya servido.', source: 'dialogue-thanks', found: true };
  }

  if (/^(adios|hasta luego|nos vemos|chao|chau|me voy)$/.test(q)) {
    return { answer: '¡Hasta luego! Aquí estaré cuando necesites continuar con una consulta.', source: 'dialogue-goodbye', found: true };
  }

  if (/^(que hago aqui|que se hace aqui|para que sirve esto|que puedo hacer aqui|que hago en esta pagina|que hago en esta aplicacion)$/.test(q)) {
    return { answer: 'Estás en DUCK-IA, un asistente virtual. Puedes escribirme preguntas, pedir explicaciones, resolver operaciones matemáticas, aprender sobre distintos temas o solicitar ayuda para crear textos y sitios web. Solo escribe lo que necesitas y te responderé.', source: 'dialogue-here', found: true };
  }

  if (/^(como estas|que tal estas)$/.test(q)) {
    return { answer: '¡Gracias por preguntar! Estoy funcionando y listo para ayudarte. ¿Qué hacemos?', source: 'dialogue-smalltalk', found: true };
  }

  if (/^(quien eres|que eres|como te llamas)$/.test(q)) {
    return { answer: 'Soy DUCK-IA, un asistente en desarrollo creado como proyecto de Banano Studio. Combino reglas de diálogo, una base de conocimiento y búsquedas de consulta. Todavía no soy un modelo de lenguaje general.', source: 'dialogue-identity', found: true };
  }

  if (/^(que puedes hacer|para que sirves|como puedes ayudarme|que sabes hacer)$/.test(q)) {
    return { answer: 'Puedo resolver operaciones aritméticas, buscar información en mi base de conocimiento, consultar fuentes enciclopédicas, localizar publicaciones académicas y ayudarte a revisar documentos o texto extraído de imágenes. Mis capacidades todavía son limitadas y te avisaré cuando no encuentre información suficiente.', source: 'dialogue-capabilities', found: true };
  }

  if (/^(ayuda|necesito ayuda|ayudame|como empiezo)$/.test(q)) {
    return { answer: 'Claro. Escribe tu pregunta con el tema y el detalle que necesitas. Por ejemplo: “¿Qué es una célula?”, “Explícame las fracciones” o “Ayúdame a crear una página web”.', source: 'dialogue-help', found: true };
  }

  if (/^(crea|crear|haz|hacer|construye|construir|necesito|quiero) (un |una )?(sitio web|pagina web|pagina|web)$/.test(q) ||
      /^(crea|crear|haz|hacer|construye|construir) (un |una )?(sitio web|pagina web)$/.test(q)) {
    return { answer: '¡Claro! Puedo ayudarte a preparar la estructura y el código de un sitio web. ¿De qué será la página: un negocio, un portafolio, una tienda o un proyecto personal?', source: 'dialogue-website-intent', found: true };
  }

  if (/^(mas corto|hazlo mas corto|resumelo|en resumen|resumen)$/.test(q)) {
    const previous = lastAssistantAnswer(history);
    if (previous) {
      const sentences = previous.split(/(?<=[.!?])\s+|\n+/).map(s => s.trim()).filter(Boolean);
      const short = sentences.slice(0, 2).join(' ');
      return { answer: short || previous.slice(0, 420), source: 'dialogue-shorter', found: true };
    }
    return { answer: 'Claro. Envíame el texto o la respuesta que quieres que acorte.', source: 'dialogue-shorter-clarify', found: true };
  }

  if (/^(repite|repitelo|puedes repetir|otra vez|que dijiste)$/.test(q)) {
    const previous = lastAssistantAnswer(history);
    if (previous) return { answer: previous, source: 'dialogue-repeat', found: true };
    return { answer: 'Todavía no hay una respuesta anterior en esta conversación para repetir.', source: 'dialogue-repeat-empty', found: true };
  }

  if (/^(no entiendo|no lo entiendo|no entendi|explica mejor|mas simple|explicalo mas facil)$/.test(q)) {
    return { answer: 'Puedo explicarlo con palabras más sencillas. ¿Qué parte o concepto te resultó confuso?', source: 'dialogue-clarify', found: true };
  }

  if (/^(como preparo pan|como hacer pan|como se hace el pan|receta de pan|preparar pan)$/.test(q)) {
    return { answer: 'Para preparar un pan casero sencillo:\n\n1. Mezcla 500 g de harina, 7 g de levadura seca, 10 g de sal y unos 300 ml de agua tibia.\n2. Añade el agua poco a poco y mezcla hasta formar una masa.\n3. Amasa unos 8–10 minutos, hasta que quede uniforme.\n4. Cubre la masa y déjala reposar alrededor de una hora, hasta que aumente de tamaño.\n5. Dale forma y deja reposar otros 30 minutos.\n6. Hornea a 200 °C durante aproximadamente 30–35 minutos, hasta que esté dorado.\n\nLos tiempos pueden variar según el horno y la temperatura ambiente.', source: 'dialogue-recipe-bread', found: true };
  }

  if (/^(quien conquisto america|quienes conquistaron america|quien descubrio america)$/.test(q)) {
    return { answer: 'No hubo una sola persona que conquistara toda América. La colonización europea ocurrió durante varios siglos y fue impulsada principalmente por las monarquías española y portuguesa, entre otras potencias. Cristóbal Colón llegó al Caribe en 1492, iniciando una etapa de expansión europea; después hubo campañas en distintas regiones, resistencias indígenas y grandes cambios para los pueblos originarios. Decir que una sola persona “conquistó América” simplifica demasiado un proceso histórico amplio.', source: 'dialogue-history-americas', found: true };
  }

  return null;
}

module.exports = { respondToIntent, normalize, lastAssistantAnswer };
