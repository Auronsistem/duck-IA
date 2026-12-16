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


function reconstructAbstract(index) {
  if (!index || typeof index !== 'object' || Array.isArray(index)) return '';
  const words = [];
  for (const [word, positions] of Object.entries(index)) {
    if (!Array.isArray(positions)) continue;
    for (const position of positions) {
      if (Number.isInteger(position) && position >= 0 && position < 1200) words[position] = word;
    }
  }
  return words.filter(Boolean).join(' ').replace(/\\s+/g, ' ').trim().slice(0, 2600);
}

// Búsqueda académica opcional: se usa solo cuando la pregunta pide estudios o papers.
async function searchOpenAlex(question, options = {}) {
  const fetchImpl = options.fetchImpl || globalThis.fetch;
  const timeoutMs = Number.isInteger(options.timeoutMs) ? options.timeoutMs : 5500;
  const query = String(question || '').replace(/[\\u0000-\\u001f]/g, ' ').replace(/\\s+/g, ' ').trim().slice(0, 180);
  if (!query || typeof fetchImpl !== 'function') return null;
  const url = new URL('https://api.openalex.org/works');
  url.searchParams.set('search', query);
  url.searchParams.set('per-page', '3');
  url.searchParams.set('select', 'title,authorships,publication_year,doi,primary_location,abstract_inverted_index,type');
  const data = await getJson(fetchImpl, url, timeoutMs);
  const works = Array.isArray(data.results) ? data.results : [];
  const work = works.find(item => item && typeof item.title === 'string' && item.title.trim());
  if (!work) return null;
  const abstract = reconstructAbstract(work.abstract_inverted_index);
  const authors = (Array.isArray(work.authorships) ? work.authorships : [])
    .slice(0, 3).map(item => cleanText(item?.author?.display_name || '')).filter(Boolean);
  const doi = typeof work.doi === 'string' && /^https:\\/\\/doi\\.org\\//i.test(work.doi) ? work.doi : '';
  const landing = work.primary_location?.landing_page_url;
  const sourceUrl = doi || (typeof landing === 'string' && /^https:\\/\\//.test(landing) ? landing : 'https://openalex.org/');
  return {
    title: cleanText(work.title),
    authors,
    year: Number.isInteger(work.publication_year) ? work.publication_year : null,
    abstract,
    url: sourceUrl,
    source: 'OpenAlex',
    type: cleanText(work.type || 'publicación académica')
  };
}

module.exports = { searchWikipedia, searchOpenAlex, reconstructAbstract, cleanText };
