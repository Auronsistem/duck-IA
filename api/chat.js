// DUCK-IA CORE — conocimiento local ampliado y consulta enciclopédica con fuentes.
const fs = require('node:fs');
const path = require('node:path');
const { createKnowledgeBase } = require('../duckia_core_js/knowledge');
const { contextualizeQuestion } = require('../duckia_core_js/context');
const { respondToIntent } = require('../duckia_core_js/dialogue');
const { respondToReasoning } = require('../duckia_core_js/reasoning');
const { searchWikipedia, searchOpenAlex } = require('../duckia_core_js/wikipedia');
const { createSpellChecker } = require('../duckia_core_js/spellcheck');
const { detectLanguage } = require('../duckia_core_js/language');
const { generateWithTryFlama, generateWithHuggingFace } = require('../duckia_core_js/brain');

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

async function json(res, status, body) {
  if (status === 200 && body && typeof body.answer === 'string' && res.duckiaLanguage === 'en' && body.provider !== 'huggingface-inference-providers') {
    body = await localizeAnswer(body);
  }
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(body));
}


async function localizeAnswer(payload) {
  const answer = payload.answer;
  const direct = new Map([
    ['Lo siento, no reconozco esa frase.', "Sorry, I don't recognize that phrase."]
  ]);
  if (direct.has(answer)) return { ...payload, answer: direct.get(answer), language: 'en' };

  const apiKey = process.env.DUCKIA_LLM_API_KEY;
  if (!apiKey) return { ...payload, language: 'es', languageFallback: true };
  const baseUrl = String(process.env.DUCKIA_LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/$/, '');
  const model = process.env.DUCKIA_LLM_MODEL || 'openrouter/free';
  try {
    const response = await fetch(baseUrl + '/chat/completions', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + apiKey,
        'Content-Type': 'application/json',
        'HTTP-Referer': 'https://duck-ia.vercel.app',
        'X-Title': 'Duck-IA'
      },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        messages: [
          { role: 'system', content: 'Translate the assistant answer into natural, clear English. Preserve meaning, facts, markdown, code, URLs, numbers, and formatting. Do not add explanations or answer the original question; translate only.' },
          { role: 'user', content: answer }
        ]
      }),
      signal: AbortSignal.timeout(7000)
    });
    if (!response.ok) throw new Error('Translation provider HTTP ' + response.status);
    const data = await response.json();
    const translated = data?.choices?.[0]?.message?.content;
    if (typeof translated !== 'string' || !translated.trim()) throw new Error('Empty translation');
    return { ...payload, answer: translated.trim(), language: 'en' };
  } catch (error) {
    console.warn('DUCK-IA: English localization unavailable:', error.message);
    return { ...payload, language: 'es', languageFallback: true };
  }
}

const SUPABASE_URL = 'https://xqsgfegbomgddmrrhisj.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_gvuf0TGb4O9hyu6V1U3_rA_t8SXs4T5';
const KNOWLEDGE_CACHE_MS = 60 * 1000;
let knowledgeBase;
let knowledgeBaseLoadedAt = 0;
let knowledgeBasePromise = null;

const spellSource = [
  'data/corpus.txt',
  'data/knowledge_extra.txt',
  'data/knowledge_language_es.txt',
  'data/knowledge_software_es.txt',
  'data/knowledge_math_es.txt',
  'data/knowledge_society_es.txt',
  'data/vocabulary_technical_es.txt',
  'data/dialogue_training_es.txt'
].map(file => {
  try { return fs.readFileSync(path.join(__dirname, '..', file), 'utf8'); }
  catch { return ''; }
}).join('\n');
const spellChecker = createSpellChecker(spellSource);

function applyCorrectionNotice(payload, corrections) {
  if (!corrections?.length || typeof payload?.answer !== 'string') return payload;
  const note = corrections.map(item => '«' + item.from + '» como «' + item.to + '»').join(', ');
  return {
    ...payload,
    answer: 'Interpreté ' + note + ' por el contexto.\n\n' + payload.answer,
    corrections
  };
}

async function getKnowledgeBase() {
  if (knowledgeBase && Date.now() - knowledgeBaseLoadedAt < KNOWLEDGE_CACHE_MS) return knowledgeBase;
  if (knowledgeBasePromise) return knowledgeBasePromise;
  knowledgeBasePromise = (async () => {
    const corpusPath = path.join(__dirname, '..', 'data', 'corpus.txt');
    const extraPath = path.join(__dirname, '..', 'data', 'knowledge_extra.txt');
    const knowledgeFiles = [
      'knowledge_language_es.txt',
      'knowledge_software_es.txt',
      'knowledge_math_es.txt',
      'knowledge_society_es.txt'
    ];
    const lexiconPath = path.join(__dirname, '..', 'data', 'vocabulary_technical_es.txt');
    const corpus = fs.readFileSync(corpusPath, 'utf8');
    const extra = fs.existsSync(extraPath) ? fs.readFileSync(extraPath, 'utf8') : '';
    const expanded = knowledgeFiles.map(file => {
      const fullPath = path.join(__dirname, '..', 'data', file);
      return fs.existsSync(fullPath) ? fs.readFileSync(fullPath, 'utf8') : '';
    }).join('\\n\\n');
    const lexicon = fs.existsSync(lexiconPath) ? fs.readFileSync(lexiconPath, 'utf8') : '';
    let approvedText = '';
    if (process.env.DUCKIA_DISABLE_REMOTE_KNOWLEDGE !== '1') {
      try {
        const endpoint = SUPABASE_URL + '/rest/v1/duckia_knowledge_base?select=title,content,source_name,source_url&order=created_at.desc&limit=100';
        const response = await fetch(endpoint, {
          headers: { apikey: SUPABASE_PUBLISHABLE_KEY, Accept: 'application/json' },
          signal: AbortSignal.timeout(2500)
        });
        if (!response.ok) throw new Error('Supabase knowledge HTTP ' + response.status);
        const rows = await response.json();
        if (Array.isArray(rows)) {
          approvedText = rows.map(row => {
            const title = String(row.title || '').replace(/\s+/g, ' ').trim();
            const content = String(row.content || '').replace(/\s+/g, ' ').trim();
            const source = [row.source_name, row.source_url].filter(Boolean).join(' — ');
            return [title, content, source ? 'Fuente revisada: ' + String(source).replace(/\s+/g, ' ').trim() : ''].filter(Boolean).join(': ');
          }).join('\n');
        }
      } catch (error) {
        console.warn('DUCK-IA: biblioteca aprobada no disponible; se usará el corpus local:', error.message);
      }
    }
    knowledgeBase = createKnowledgeBase(corpus + '\n\n' + extra + '\n\n' + expanded + '\n\n' + lexicon + '\n\n' + approvedText);
    knowledgeBaseLoadedAt = Date.now();
    return knowledgeBase;
  })();
  try {
    return await knowledgeBasePromise;
  } finally {
    knowledgeBasePromise = null;
  }
}

function evaluateArithmeticQuestion(input) {
  let expression = normalizeSearchText(input)
    .replace(/[¿?=]/g, ' ')
    .replace(/\b(cuanto es|cuanto da|cuanto seria|calcula|calcular|resuelve|resultado de|operacion de)\b/g, ' ')
    .replace(/[×✕]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/\bpor\b/g, '*')
    .replace(/\bentre\b/g, '/')
    .replace(/(\d)\s*x\s*(\d)/g, '$1*$2')
    .replace(/\s+/g, '');
  if (!expression || expression.length > 80 || !/^[0-9+*/().,-]+$/.test(expression)) return null;
  expression = expression.replace(/,/g, '.');
  let index = 0;
  function parseExpression() {
    let value = parseTerm();
    while (expression[index] === '+' || expression[index] === '-') {
      const operator = expression[index++];
      const right = parseTerm();
      value = operator === '+' ? value + right : value - right;
    }
    return value;
  }
  function parseTerm() {
    let value = parseFactor();
    while (expression[index] === '*' || expression[index] === '/') {
      const operator = expression[index++];
      const right = parseFactor();
      if (operator === '/' && right === 0) throw new Error('division-by-zero');
      value = operator === '*' ? value * right : value / right;
    }
    return value;
  }
  function parseFactor() {
    if (expression[index] === '+') { index++; return parseFactor(); }
    if (expression[index] === '-') { index++; return -parseFactor(); }
    if (expression[index] === '(') {
      index++;
      const value = parseExpression();
      if (expression[index] !== ')') throw new Error('unclosed-parenthesis');
      index++;
      return value;
    }
    const start = index;
    while (index < expression.length && /[0-9.]/.test(expression[index])) index++;
    if (start === index) throw new Error('expected-number');
    const token = expression.slice(start, index);
    if (!/^(?:\d+\.?\d*|\.\d+)$/.test(token)) throw new Error('invalid-number');
    return Number(token);
  }
  try {
    const result = parseExpression();
    if (index !== expression.length || !Number.isFinite(result)) return null;
    const rounded = Math.round((result + Number.EPSILON) * 1e10) / 1e10;
    return Object.is(rounded, -0) ? 0 : rounded;
  } catch {
    return null;
  }
}
function normalizeSearchText(value) {
  return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}
function answerFromAttachments(content) {
  const marker = '\n\n[CONTEXTO DE ARCHIVOS ADJUNTOS]\n';
  const markerIndex = String(content || '').indexOf(marker);
  if (markerIndex < 0) return null;
  const question = String(content).slice(0, markerIndex).trim();
  const context = String(content).slice(markerIndex + marker.length);
  const filePattern = /^(DOCUMENTO|TEXTO DETECTADO EN IMAGEN): ([^\n]+)\n([\s\S]*?)(?=\n\n(?:DOCUMENTO|TEXTO DETECTADO EN IMAGEN): |$)/gm;
  const files = [];
  let match;
  while ((match = filePattern.exec(context)) !== null) {
    const text = match[3].trim();
    if (text) files.push({ name: match[2].trim(), kind: match[1], text });
  }
  if (!files.length) return null;
  const combined = files.map(file => file.text).join('\n');
  const stop = new Set(['para','como','donde','cuando','porque','sobre','desde','hasta','este','esta','estos','estas','entre','tambien','solo','todo','toda','todas','todos','puede','pueden','quiero','necesito','documento','archivo','imagen','texto','dime','explica','resume','resumen','sintetiza','contenido','cuales','cual','que','del','las','los','una','uno','unos','unas','por','con','sin','mas','muy','hay','ser','fue','son']);
  const terms = normalizeSearchText(question).match(/[a-z0-9]{3,}/g)?.filter(word => !stop.has(word)) || [];
  const uniqueTerms = [...new Set(terms)];
  const sentences = combined.split(/(?<=[.!?])\s+|\n+/).map(text => text.trim()).filter(text => text.length > 25);
  const ranked = sentences.map((text, index) => {
    const normalized = normalizeSearchText(text);
    const words = new Set(normalized.match(/[a-z0-9]{3,}/g) || []);
    const score = uniqueTerms.reduce((total, term) => total + (words.has(term) ? 1 : 0), 0);
    return { text, index, score };
  });
  const summaryIntent = /\b(resume|resumen|sintetiza|ideas principales|puntos clave|de que trata)\b/i.test(normalizeSearchText(question));
  const selected = ranked.filter(item => item.score > 0).sort((a,b) => b.score-a.score || a.index-b.index).slice(0, summaryIntent ? 6 : 4);
  const chosen = (selected.length ? selected : ranked.slice(0, summaryIntent ? 6 : 4)).sort((a,b) => a.index-b.index);
  const excerpts = chosen.map(item => '• ' + item.text).join('\n');
  const fileNames = [...new Set(files.map(file => file.name))].join(', ');
  const lead = summaryIntent
    ? 'Leí el texto extraído de tus archivos. Este es un resumen por fragmentos relevantes (no una interpretación generada):'
    : 'Busqué en el texto extraído de tus archivos. Estos son los fragmentos más relacionados con tu pregunta:';
  return {
    answer: lead + '\n\nArchivos: ' + fileNames + '\n\n' + excerpts.slice(0, 2200) +
      '\n\nNota: DUCK-IA está mostrando fragmentos del documento; verifica el contexto original antes de tomar decisiones.',
    engine: 'DUCK-IA Document Reader — búsqueda extractiva',
    source: 'user-attachments',
    found: chosen.length > 0,
    contextUsed: true
  };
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

  const lastMessage = messages[messages.length - 1];
  res.duckiaLanguage = detectLanguage(lastMessage.content);
  const hasAttachments = lastMessage.content.includes('\n\n[CONTEXTO DE ARCHIVOS ADJUNTOS]\n');
  const spelling = hasAttachments
    ? { text: lastMessage.content, corrections: [] }
    : spellChecker.correct(lastMessage.content, messages.slice(0, -1).map(item => item.content).join(' '));
  const workingMessages = messages.slice();
  workingMessages[workingMessages.length - 1] = { ...lastMessage, content: spelling.text };
  const correctedQuestion = spelling.text;

  // Prioridad 1: resolver matemáticas antes de cualquier respuesta conversacional.
  // Así una intención de diálogo nunca puede interceptar una operación válida.
  const arithmeticResult = evaluateArithmeticQuestion(correctedQuestion);
  if (arithmeticResult !== null) {
    return json(res, 200, applyCorrectionNotice({
      answer: 'El resultado es **' + String(arithmeticResult) + '**.',
      engine: 'DUCK-IA Math — calculadora segura',
      source: 'arithmetic',
      found: true,
      contextUsed: false
    }, spelling.corrections));
  }

  // Generative providers run server-side. Deterministic math remains first;
  // TryFlama is preferred when configured, with Hugging Face as fallback.
  let brainKnowledge = '';
  try {
    const candidate = (await getKnowledgeBase()).answer(correctedQuestion);
    if (candidate?.found) brainKnowledge = candidate.answer;
  } catch (knowledgeError) {
    console.warn('DUCK-IA: local context unavailable for generative brain:', knowledgeError.message);
  }

  let generated = null;
  try {
    generated = await generateWithTryFlama(workingMessages, {
      language: res.duckiaLanguage,
      knowledgeContext: brainKnowledge
    });
  } catch (brainError) {
    console.warn('DUCK-IA: AI By TryFlama unavailable; trying Hugging Face:', brainError.message);
  }

  if (!generated) {
    try {
      generated = await generateWithHuggingFace(workingMessages, {
        language: res.duckiaLanguage,
        knowledgeContext: brainKnowledge
      });
    } catch (brainError) {
      console.warn('DUCK-IA: Hugging Face brain unavailable; using local fallback:', brainError.message);
    }
  }

  if (generated) {
    return json(res, 200, applyCorrectionNotice({
      ...generated,
      contextUsed: Boolean(brainKnowledge)
    }, spelling.corrections));
  }

  const reasoningAnswer = respondToReasoning(correctedQuestion);
  if (reasoningAnswer) return json(res, 200, applyCorrectionNotice(reasoningAnswer, spelling.corrections));

  const dialogueAnswer = respondToIntent(correctedQuestion, messages.slice(0, -1));
  if (dialogueAnswer) return json(res, 200, applyCorrectionNotice({ ...dialogueAnswer, engine: 'DUCK-IA Dialogue Core v2', contextUsed: false }, spelling.corrections));

  const attachmentAnswer = answerFromAttachments(lastMessage.content);
  if (attachmentAnswer) return json(res, 200, attachmentAnswer);
  const resolved = contextualizeQuestion(workingMessages);
  const question = resolved.question;
  try {
    const local = (await getKnowledgeBase()).answer(question);
    if (local.found) {
      return json(res, 200, applyCorrectionNotice({
        answer: local.answer,
        engine: 'DUCK-IA Contextual Knowledge v3',
        source: local.source,
        found: true,
        contextUsed: resolved.contextUsed
      }, spelling.corrections));
    }


    // Si el usuario pide evidencia académica, priorizamos publicaciones científicas.
    if (process.env.DUCKIA_DISABLE_OPENALEX !== '1' && /\b(estudios?|investigaci[oó]n|art[ií]culos? cient[ií]ficos?|papers?|publicaciones acad[eé]micas?|evidencia cient[ií]fica)\b/i.test(question)) {
      try {
        const academic = await searchOpenAlex(question);
        if (academic) {
          const details = [
            academic.authors.length ? 'Autores: ' + academic.authors.join(', ') : '',
            academic.year ? 'Año: ' + academic.year : '',
            academic.abstract ? 'Resumen disponible: ' + academic.abstract : 'No se encontró un resumen público para esta publicación.'
          ].filter(Boolean).join('\n\n');
          const answer = 'Encontré una publicación en el catálogo académico OpenAlex:\n\n' +
            academic.title + '\n\n' + details + '\n\nFuente: OpenAlex\n' + academic.url +
            '\n\nEste registro ayuda a localizar investigación; revisa el artículo original y su metodología antes de sacar conclusiones.';
          return json(res, 200, applyCorrectionNotice({
            answer,
            engine: 'DUCK-IA Contextual Knowledge v4 + búsqueda académica',
            source: 'openalex',
            sourceUrl: academic.url,
            sourceTitle: academic.title,
            sourceYear: academic.year,
            found: true,
            contextUsed: resolved.contextUsed
          }, spelling.corrections));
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
          return json(res, 200, applyCorrectionNotice({
            answer,
            engine: 'DUCK-IA Contextual Knowledge v3 + búsqueda enciclopédica',
            source: 'wikipedia-es',
            sourceUrl: encyclopedia.url,
            sourceTitle: encyclopedia.title,
            found: true,
            contextUsed: resolved.contextUsed
          }, spelling.corrections));
        }
      } catch (error) {
        console.warn('DUCK-IA: búsqueda enciclopédica no disponible:', error.message);
      }
    }

    // El generador neuronal experimental no se usa en respuestas públicas:
    // su calidad no ha superado todavía las pruebas de coherencia.

    return json(res, 200, {
      answer: 'Lo siento, no reconozco esa frase.',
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
