'use strict';

// Recupera conocimiento abierto en español. No invoca un modelo conversacional externo.
function cleanText(value) {
  return String(value || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/\s+/g, ' ')
    .trim();
}

async function getJson(fetchImpl, url, timeoutMs) {
  const response = await fetchImpl(url, {
    method: 'GET',
    headers: {
      'Accept': 'application/json',
      'Api-User-Agent': 'DUCK-IA/1.0 (https://duck-ia.vercel.app)'
    },
    signal: AbortSignal.timeout(timeoutMs)
  });
  if (!response || !response.ok) throw new Error('La enciclopedia no respondió correctamente.');
  return response.json();
}

async function searchWikipedia(question, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = Number.isInteger(options.timeoutMs) ? options.timeoutMs : 5500;
  const query = String(question || '')
    .replace(/[\u0000-\u001f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  if (!query || typeof fetchImpl !== 'function') return null;

  const searchUrl = new URL('https://es.wikipedia.org/w/rest.php/v1/search/page');
  searchUrl.searchParams.set('q', query);
  searchUrl.searchParams.set('limit', '3');
  const searchData = await getJson(fetchImpl, searchUrl, timeoutMs);
  const pages = Array.isArray(searchData.pages) ? searchData.pages : [];
  const page = pages.find(item => item && typeof item.title === 'string' && typeof item.key === 'string');
  if (!page) return null;

  const excerpt = cleanText(page.excerpt || '');
  let extract = '';
  try {
    const detailUrl = new URL('https://es.wikipedia.org/w/api.php');
    detailUrl.searchParams.set('action', 'query');
    detailUrl.searchParams.set('prop', 'extracts');
    detailUrl.searchParams.set('exintro', '1');
    detailUrl.searchParams.set('explaintext', '1');
    detailUrl.searchParams.set('exchars', '3600');
    detailUrl.searchParams.set('titles', page.title);
    detailUrl.searchParams.set('format', 'json');
    detailUrl.searchParams.set('formatversion', '2');
    const detail = await getJson(fetchImpl, detailUrl, timeoutMs);
    const article = Array.isArray(detail?.query?.pages) ? detail.query.pages[0] : null;
    extract = cleanText(article?.extract || '');
  } catch {
    // Si falla el detalle, usamos el extracto de búsqueda que ya se obtuvo.
  }

  const summary = (extract || excerpt).slice(0, 3600);
  if (summary.length < 60) return null;
  const slug = page.key.replace(/ /g, '_');
  return {
    title: cleanText(page.title),
    description: cleanText(page.description || ''),
    summary,
    url: 'https://es.wikipedia.org/wiki/' + encodeURIComponent(slug),
    source: 'Wikipedia en español'
  };
}

module.exports = { searchWikipedia, cleanText };
