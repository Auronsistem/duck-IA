'use strict';

const assert = require('node:assert/strict');
process.env.DUCKIA_DISABLE_WIKIPEDIA = '1';
process.env.DUCKIA_NEURAL_CHAT = '0';
const handler = require('../api/chat');

function mockResponse() {
  return {
    statusCode: 200,
    headers: {},
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    send(body) { this.body = JSON.parse(body); return this; }
  };
}

async function main() {\n  const neuralRuntime = require('./neural-runtime');\n  assert.equal(neuralRuntime.loadRuntime(), null, 'El modelo neuronal debe permanecer apagado por defecto.');
  const good = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es una fracción?' }] }
  }, good);
  assert.equal(good.statusCode, 200);
  assert.equal(good.body.engine, 'DUCK-IA Contextual Knowledge v3');
  assert.equal(good.body.found, true);
  assert.match(good.body.answer, /numerador|denominador/i);
  assert.equal(good.body.contextUsed, false);

  const expanded = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es un eclipse?' }] }
  }, expanded);
  assert.equal(expanded.statusCode, 200);
  assert.equal(expanded.body.found, true, 'La API debe consultar también el conocimiento complementario.');
  assert.match(expanded.body.answer, /eclipse/i);

  const followUp = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [
      { role: 'user', content: '¿Qué es una estrella?' },
      { role: 'assistant', content: 'Una estrella es un objeto astronómico.' },
      { role: 'user', content: '¿Qué características tiene?' }
    ] }
  }, followUp);
  assert.equal(followUp.statusCode, 200);
  assert.equal(followUp.body.found, true, 'La pregunta de seguimiento debe recuperar el tema anterior.');
  assert.equal(followUp.body.contextUsed, true);
  assert.match(followUp.body.answer, /estrella|plasma|energía/i);

  const unknown = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es la tokenización cuántica de cristales?' }] }
  }, unknown);
  assert.equal(unknown.statusCode, 200);
  assert.equal(unknown.body.found, false);

  const invalid = mockResponse();
  await handler({ method: 'GET' }, invalid);
  assert.equal(invalid.statusCode, 405);

  const { searchWikipedia } = require('./wikipedia');
  const mockFetch = async url => {
    const value = String(url);
    if (value.includes('/search/page?')) {
      return { ok: true, json: async () => ({ pages: [{
        key: 'Inteligencia_artificial',
        title: 'Inteligencia artificial',
        description: 'Campo de la informática',
        excerpt: 'La inteligencia artificial estudia sistemas informáticos.'
      }] }) };
    }
    return { ok: true, json: async () => ({ query: { pages: [{
      extract: 'La inteligencia artificial es un campo de la informática que desarrolla sistemas capaces de realizar tareas asociadas con capacidades cognitivas.'
    }] } }) };
  };
  const wiki = await searchWikipedia('¿Qué es la inteligencia artificial?', { fetchImpl: mockFetch });
  assert.equal(wiki.title, 'Inteligencia artificial');
  assert.match(wiki.summary, /campo de la informática/i);
  assert.match(wiki.url, /^https:\/\/es\.wikipedia\.org\/wiki\//);

  console.log('DUCK-IA API: pruebas de consulta contextual superadas.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
