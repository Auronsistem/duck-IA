// DUCK-IA CORE — conocimiento local ampliado y consulta enciclopédica con fuentes.
const fs = require('node:fs');
const path = require('node:path');
const { createKnowledgeBase } = require('../duckia_core_js/knowledge');
const { contextualizeQuestion } = require('../duckia_core_js/context');
const { searchWikipedia, searchOpenAlex } = require('../duckia_core_js/wikipedia');
const { generateExperimentalReply } = require('../duckia_core_js/neural-runtime');

const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 6000;
const MAX_BODY_BYTES = 64 * 1024;
const RATE_WINDOW_MS = 60 * 1000;
const RATE_MAX_REQUESTS = 30;
const requestBuckets = new Map();

function setSecurityHeaders(res) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}
function sameOriginRequest(req) {
  const origin = req.headers?.origin;
  if (!origin) return true; // clients without Origin may call same-origin server routes.
  const host = String(req.headers?.host || req.headers?.['x-forwarded-host'] || '').split(',')[0].trim().toLowerCase();
  try { return Boolean(host) && new URL(origin).host.toLowerCase() === host; }
  catch { return false; }
}
function rateLimitKey(req) {
  const forwarded = String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim();
  const real = String(req.headers?.['x-real-ip'] || '').trim();
  return forwarded || real || 'unknown-client';
}
function allowRequest(req, now = Date.now()) {
  const key = rateLimitKey(req);
  if (requestBuckets.size > 2000) {
    for (const [bucketKey, bucket] of requestBuckets) {
      if (now - bucket.startedAt >= RATE_WINDOW_MS) requestBuckets.delete(bucketKey);
    }
    if (requestBuckets.size > 4000) requestBuckets.clear();
  }
  const current = requestBuckets.get(key);
  if (!current || now - current.startedAt >= RATE_WINDOW_MS) {
    requestBuckets.set(key, { startedAt: now, count: 1 });
    return true;
  }
  current.count += 1;
  if (current.count <= RATE_MAX_REQUESTS) return true;
  return false;
}

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(body));
}

let knowledgeBase;
function getKnowledgeBase() {
  if (knowledgeBase) return knowledgeBase;
  const corpusPath = path.join(__dirname, '..', 'data', 'corpus.txt');
  const extraPath = path.join(__dirname, '..', 'data', 'knowledge_extra.txt');
  const corpus = fs.readFileSync(corpusPath, 'utf8');
  const extra = fs.existsSync(extraPath) ? fs.readFileSync(extraPath, 'utf8') : '';
  knowledgeBase = createKnowledgeBase(corpus + '\n\n' + extra);
  return knowledgeBase;
}

module.exports = async function handler(req, res) {
  setSecurityHeaders(res);
  if (!sameOriginRequest(req)) return json(res, 403, { error: 'Origen de solicitud no permitido.' });
  if (!allowRequest(req)) return json(res, 429, { error: 'Has enviado muchas consultas. Espera un minuto e inténtalo de nuevo.' });
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Método no permitido.' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  let bodyBytes = 0;
  try { bodyBytes = Buffer.byteLength(JSON.stringify(body ?? null), 'utf8'); } catch { bodyBytes = MAX_BODY_BYTES + 1; }
  if (bodyBytes > MAX_BODY_BYTES) return json(res, 413, { error: 'La solicitud es demasiado grande. Reduce el texto y vuelve a intentarlo.' });

  if (!body || !Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > MAX_MESSAGES) {
    return json(res, 400, { error: 'La conversación no tiene un formato válido.' });
  }

  const messages = [];
  for (const item of body.messages) {
    if (!item || !['user', 'assistant'].includes(item.role) ||
        typeof item.content !== 'string' || item.content.length === 0 ||
        item.content.length > MAX_MESSAGE_CHARS) {
      return json(res, 400, { error: 'Uno de los mensajes no es válido.' });
    }
    messages.push({ role: item.role, content: item.content });
  }
  if (messages[messages.length - 1].role !== 'user') {
    return json(res, 400, { error: 'El último mensaje debe ser del usuario.' });
  }

  const resolved = contextualizeQuestion(messages);
  const question = resolved.question;
  try {
    const local = getKnowledgeBase().answer(question);
    if (local.found) {
      return json(res, 200, {
        answer: local.answer,
        engine: 'DUCK-IA Contextual Knowledge v3',
        source: local.source,
        found: true,
        contextUsed: resolved.contextUsed
      });
    }


    // Si el usuario pide evidencia académica, priorizamos publicaciones científicas.
    if (process.env.DUCKIA_DISABLE_OPENALEX !== '1' && /\\b(estudios?|investigaci[oó]n|art[ií]culos? cient[ií]ficos?|papers?|publicaciones acad[eé]micas?|evidencia cient[ií]fica)\\b/i.test(question)) {
      try {
        const academic = await searchOpenAlex(question);
        if (academic) {
          const details = [
            academic.authors.length ? 'Autores: ' + academic.authors.join(', ') : '',
            academic.year ? 'Año: ' + academic.year : '',
            academic.abstract ? 'Resumen disponible: ' + academic.abstract : 'No se encontró un resumen público para esta publicación.'
          ].filter(Boolean).join('\\n\\n');
          const answer = 'Encontré una publicación en el catálogo académico OpenAlex:\\n\\n' +
            academic.title + '\\n\\n' + details + '\\n\\nFuente: OpenAlex\\n' + academic.url +
            '\\n\\nEste registro ayuda a localizar investigación; revisa el artículo original y su metodología antes de sacar conclusiones.';
          return json(res, 200, {
            answer,
            engine: 'DUCK-IA Contextual Knowledge v4 + búsqueda académica',
            source: 'openalex',
            sourceUrl: academic.url,
            sourceTitle: academic.title,
            sourceYear: academic.year,
            found: true,
            contextUsed: resolved.contextUsed
          });
        }
      } catch (error) {
        console.warn('DUCK-IA: búsqueda académica no disponible:', error.message);
      }
    }

    if (process.env.DUCKIA_DISABLE_WIKIPEDIA !== '1') {
      try {
        const encyclopedia = await searchWikipedia(question);
        if (encyclopedia) {
          const answer = 'Encontré una entrada relacionada en la enciclopedia abierta: ' +
            encyclopedia.title + '.\n\n' + encyclopedia.summary +
            '\n\nFuente: ' + encyclopedia.source + ' — ' + encyclopedia.title +
            '\n' + encyclopedia.url +
            '\n\nEs una fuente colaborativa; para decisiones importantes conviene contrastar la información.';
          return json(res, 200, {
            answer,
            engine: 'DUCK-IA Contextual Knowledge v3 + búsqueda enciclopédica',
            source: 'wikipedia-es',
            sourceUrl: encyclopedia.url,
            sourceTitle: encyclopedia.title,
            found: true,
            contextUsed: resolved.contextUsed
          });
        }
      } catch (error) {
        console.warn('DUCK-IA: búsqueda enciclopédica no disponible:', error.message);
      }
    }

    // El modelo neuronal solo funciona como último recurso y con activación explícita.
    // Su salida se identifica como experimental: no es una respuesta verificada.
    if (process.env.DUCKIA_NEURAL_CHAT === '1') {
      try {
        const draft = generateExperimentalReply(question, { maxNewTokens: 48 });
        if (draft) {
          return json(res, 200, {
            answer: draft,
            engine: 'DUCK-IA Neural Experimental',
            source: 'modelo-neuronal-no-verificado',
            found: false,
            experimental: true,
            warning: 'Texto experimental generado por un modelo pequeño. Puede contener errores y no sustituye fuentes verificadas.',
            contextUsed: resolved.contextUsed
          });
        }
      } catch (error) {
        console.warn('DUCK-IA: modelo neuronal no disponible:', error.message);
      }
    }

    return json(res, 200, {
      answer: 'Todavía no encuentro información suficiente en mi base propia. La consulta enciclopédica no está disponible ahora. Puedes probar con otra expresión o consultar una fuente especializada.',
      engine: 'DUCK-IA Contextual Knowledge v3',
      source: 'sin-coincidencia',
      found: false,
      contextUsed: resolved.contextUsed
    });
  } catch (error) {
    console.error('DUCK-IA knowledge error:', error.message);
    return json(res, 500, { error: 'El conocimiento de DUCK-IA no está disponible ahora.' });
  }
};
