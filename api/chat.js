// DUCK-IA CORE — motor propio de consulta del conocimiento local.
// Esta primera fase no llama a proveedores externos ni inventa respuestas.

const fs = require('node:fs');
const path = require('node:path');
const { createKnowledgeBase } = require('../duckia_core_js/knowledge');

const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 6000;

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(body));
}

let knowledgeBase;
function getKnowledgeBase() {
  if (knowledgeBase) return knowledgeBase;
  const corpusPath = path.join(__dirname, '..', 'data', 'corpus.txt');
  const corpus = fs.readFileSync(corpusPath, 'utf8');
  knowledgeBase = createKnowledgeBase(corpus);
  return knowledgeBase;
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Método no permitido.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }

  if (!body || !Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    return json(res, 400, { error: 'La conversación no tiene un formato válido.' });
  }

  const messages = [];
  for (const item of body.messages) {
    if (!item || !['user', 'assistant'].includes(item.role) ||
        typeof item.content !== 'string' ||
        item.content.length === 0 || item.content.length > MAX_MESSAGE_CHARS) {
      return json(res, 400, { error: 'Uno de los mensajes no es válido.' });
    }
    messages.push({ role: item.role, content: item.content });
  }

  if (messages[messages.length - 1].role !== 'user') {
    return json(res, 400, { error: 'El último mensaje debe ser del usuario.' });
  }

  try {
    const result = getKnowledgeBase().answer(messages[messages.length - 1].content);
    return json(res, 200, {
      answer: result.answer,
      engine: 'DUCK-IA Knowledge v1',
      source: result.source,
      found: result.found
    });
  } catch (error) {
    console.error('DUCK-IA local knowledge error:', error.message);
    return json(res, 500, { error: 'El conocimiento local de DUCK-IA no está disponible ahora.' });
  }
};
