'use strict';

// Resuelve preguntas de seguimiento manteniendo el tema principal del hilo.
// La respuesta sigue apoyándose en conocimiento recuperado, no en hechos inventados.

const FOLLOW_UP_PATTERNS = [
  /^(?:y|tambien|ademas|entonces|ok y|vale y)\\b/i,
  /^(?:que|como|cuando|donde|por que|cuales|cuantos)\\b.*\\b(?:eso|esto|esa|ese|ellos|ellas|tiene|funciona|sirve|pasa|ocurre)\\b/i,
  /\\b(?:eso|esto|esa|ese|lo anterior|lo mismo|esa parte|ese tema)\\b/i,
  /\\b(?:mas detalles|mas informacion|un ejemplo|otro ejemplo|explica mas|amplia|continua|sigue explicando)\\b/i,
  /\\b(?:que caracteristicas|cuales son|como funciona|por que sucede|que sucede despues)\\b/i,
  /\\b(?:su|sus|lo anterior|lo mismo|se compara|en comparacion|respecto a eso)\\b/i
];

function normalize(text) {
  return String(text || '').trim().toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
}

function isFollowUp(question) {
  const text = normalize(question);
  if (!text) return false;
  // Estas intenciones tienen sentido por sí mismas y no deben heredar otro tema.
  if (/^(?:y )?(?:hola|buenas|buenos dias|buenas tardes|buenas noches|quien eres|que eres|que puedes hacer)\\b/.test(text)) {
    return false;
  }
  return FOLLOW_UP_PATTERNS.some(pattern => pattern.test(text));
}

function contextualizeQuestion(messages) {
  if (!Array.isArray(messages) || messages.length === 0) {
    return { question: '', contextUsed: false };
  }

  const last = messages[messages.length - 1];
  const question = typeof last?.content === 'string' ? last.content.trim() : '';
  if (!question || last?.role !== 'user' || !isFollowUp(question)) {
    return { question, contextUsed: false };
  }

  const earlierUserMessages = messages.slice(0, -1)
    .filter(message => message?.role === 'user' &&
      typeof message.content === 'string' && message.content.trim());

  if (!earlierUserMessages.length) return { question, contextUsed: false };

  // Saltamos seguimientos anteriores para conservar el último tema principal.
  const previousUser = [...earlierUserMessages].reverse()
    .find(message => !isFollowUp(message.content)) ||
    earlierUserMessages[earlierUserMessages.length - 1];

  const previousTopic = previousUser.content.trim().slice(0, 700);
  const followUpDepth = earlierUserMessages.length - earlierUserMessages.lastIndexOf(previousUser);
  return {
    question: previousTopic,
    contextUsed: true,
    previousQuestion: previousTopic,
    followUpQuestion: question,
    followUpDepth
  };
}

module.exports = { isFollowUp, contextualizeQuestion };
