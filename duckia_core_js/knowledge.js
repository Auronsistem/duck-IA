'use strict';

// Motor local de recuperación: busca fragmentos relevantes en el corpus propio.
// No genera hechos nuevos; devuelve únicamente contenido encontrado en la base.

const STOP_WORDS = new Set([
  'a','al','algo','algunas','algunos','ante','como','con','cual','cuando','de','del',
  'desde','donde','dos','el','ella','ellas','ello','ellos','en','entre','era','es',
  'esa','esas','ese','eso','esos','esta','estaba','estan','estar','este','esto',
  'estos','fue','ha','hace','hacia','han','hasta','hay','funciona','funcionar','la','las','le','les','lo',
  'los','mas','me','mi','mis','muy','no','nos','o','para','pero','por','porque',
  'que','se','ser','si','sin','sobre','su','sus','te','tiene','tu','tus','un',
  'una','uno','unos','unas','y','ya'
]);

function normalize(value) {
  return String(value || '').toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9ñ]+/g, ' ').trim();
}

function terms(value) {
  return normalize(value).split(/\s+/).filter(token => token.length > 1 && !STOP_WORDS.has(token));
}

function parseCorpus(source) {
  let section = 'General';
  const documents = [];
  for (const raw of String(source || '').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (/^[A-ZÁÉÍÓÚÜÑ][A-ZÁÉÍÓÚÜÑ0-9 —-]{2,}$/.test(line) && line.length < 70) {
      section = line;
      continue;
    }
    if (line.startsWith('DUCK-IA —') || line.startsWith('Material educativo creado')) continue;
    const words = terms(line);
    if (words.length >= 5) documents.push({ section, text: line, words });
  }
  return documents;
}

const QUERY_SYNONYMS = {
  ia: ['inteligencia', 'artificial'],
  ordenador: ['computadora'],
  pc: ['computadora'],
  programar: ['programacion', 'algoritmo'],
  codigo: ['programacion', 'programa'],
  estudiar: ['aprender'],
  naturaleza: ['ecosistemas', 'ambiente'],
  medioambiental: ['ambiente', 'ecosistemas']
};

function expandQueryTerms(question) {
  const original = terms(question);
  const expanded = [];
  for (const token of original) {
    expanded.push(token, ...(QUERY_SYNONYMS[token] || []));
  }
  return [...new Set(expanded)];
}

function createKnowledgeBase(source) {
  const documents = parseCorpus(source);
  const documentFrequency = new Map();
  for (const doc of documents) {
    for (const token of new Set(doc.words)) {
      documentFrequency.set(token, (documentFrequency.get(token) || 0) + 1);
    }
  }

  function search(question, limit = 2) {
    const originalQuery = terms(question);
    const query = expandQueryTerms(question);
    if (!query.length || !documents.length) return [];
    const ranked = documents.map(doc => {
      const counts = new Map();
      for (const token of doc.words) counts.set(token, (counts.get(token) || 0) + 1);
      let score = 0;
      let matched = 0;
      for (const originalToken of originalQuery) {
        const relatedTokens = [originalToken, ...(QUERY_SYNONYMS[originalToken] || [])];
        let tokenMatched = false;
        for (const token of relatedTokens) {
          const tf = counts.get(token) || 0;
          if (!tf) continue;
          tokenMatched = true;
          const df = documentFrequency.get(token) || 0;
          const idf = Math.log(1 + (documents.length - df + 0.5) / (df + 0.5));
          score += idf * (tf * 2.2) / (tf + 1.2);
        }
        if (tokenMatched) matched++;
      }
      const coverage = Math.min(1, matched / Math.max(1, originalQuery.length));
      return { section: doc.section, text: doc.text, score: score * (0.65 + 0.35 * coverage), coverage, matched };
    });
    // Para preguntas cortas exigimos coincidencias mucho más fuertes:
    // una palabra genérica no debe arrastrar un párrafo de otro tema.
    const minCoverage = originalQuery.length <= 2 ? 0.99
      : originalQuery.length <= 4 ? 0.66 : 0.5;
    return ranked
      .filter(item => item.matched > 0 && item.coverage >= minCoverage && item.score >= 0.18)
      .sort((a, b) => b.score - a.score)
      .slice(0, Math.max(1, Math.min(5, limit)));
  }

  function answer(question) {
    const q = normalize(question);
    if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal)$/.test(q)) {
      return { answer: '¡Hola! Soy DUCK-IA. Puedo ayudarte con los temas que conozco en mi base de conocimiento.', source: 'saludo', found: true };
    }
    if (/^(quien eres|que eres|que puedes hacer)$/.test(q)) {
      return { answer: 'Soy DUCK-IA, un proyecto de Banano Studio. Estoy en desarrollo y, por ahora, consulto una base de conocimiento propia y limitada. No tengo todavía razonamiento general.', source: 'identidad', found: true };
    }
    const results = search(question, 2);
    if (!results.length || results[0].score < 0.18) {
      return {
        answer: 'Todavía no encuentro información suficiente sobre eso en mi base de conocimiento. Mi contenido actual incluye aprendizaje, matemáticas, ciencia, tecnología, escritura, medio ambiente, proyectos y pensamiento crítico.',
        source: 'sin-coincidencia', found: false
      };
    }
    const excerpts = results.map(item => item.text);
    return {
      answer: 'Esto es lo que encuentro en mi base de conocimiento, en el tema ' +
        results[0].section + ':\n\n' + excerpts.join('\n\n'),
      source: 'corpus-local', found: true, sections: results.map(item => item.section)
    };
  }

  return { search, answer, size: documents.length };
}

module.exports = { createKnowledgeBase, normalize, terms };
