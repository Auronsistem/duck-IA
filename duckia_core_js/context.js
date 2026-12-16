'use strict';

// Resolve preguntas de seguimiento usando los mensajes recientes del mismo chat.
// No inventa contenido: añade el tema previo para mejorar la recuperación del corpus.

const FOLLOW_UP_PATTERNS = [
  /^(?:y|tambien|ademas|entonces|ok y|vale y)\b/i,
  /^(?:que|como|cuando|donde|por que|cuales|cuantos)\b.*\b(?:eso|esto|esa|ese|ellos|ellas|tiene|funciona|sirve|pasa|ocurre)\b/i,
  /\b(?:eso|esto|esa|ese|lo anterior|lo mismo|esa parte|ese tema)\b/i,
  /\b(?:mas detalles|mas informacion|un ejemplo|otro ejemplo|explica mas|amplia|continua|sigue explicando)\b/i,
  /\b(?:que caracteristicas|cuales son|como funciona|por que sucede|que sucede despues)\b/i
];

function isFollowUp(question) {
  const text = String(question || '').trim()
    .toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (!text) return false;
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

  const previousUser = [...messages.slice(0, -1)]
    .reverse()
    .find(message => message?.role === 'user' && typeof message.content === 'string' && message.content.trim());

  if (!previousUser) return { question, contextUsed: false };

  const previousTopic = previousUser.content.trim().slice(0, 700);
  return {
    question: 'Tema de la pregunta anterior: ' + previousTopic + '\nPregunta de seguimiento: ' + question,
    contextUsed: true,
    previousQuestion: previousTopic
  };
}

module.exports = { isFollowUp, contextualizeQuestion };
