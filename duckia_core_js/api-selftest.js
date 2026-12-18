'use strict';

const assert = require('node:assert/strict');
process.env.DUCKIA_DISABLE_WIKIPEDIA = '1';
process.env.DUCKIA_NEURAL_CHAT = '0';
process.env.DUCKIA_DISABLE_REMOTE_KNOWLEDGE = '1';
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

async function main() {
  const { createKnowledgeBase } = require('./knowledge');
  const approvedBase = createKnowledgeBase('CONOCIMIENTO APROBADO\nLa fotosintesis transforma la energia luminosa en energia quimica para las plantas.');
  const approvedAnswer = approvedBase.answer('¿Qué es la fotosíntesis?');
  assert.equal(approvedAnswer.found, true, 'El motor debe recuperar contenido añadido a su biblioteca.');
  assert.match(approvedAnswer.answer, /fotosintesis/i);

  const { detectLanguage } = require('./language');
  assert.equal(detectLanguage('What can you do for me?'), 'en');
  assert.equal(detectLanguage('¿Qué puedes hacer por mí?'), 'es');
  assert.equal(detectLanguage('Please explain photosynthesis'), 'en');
  assert.equal(detectLanguage('Hola, explain qué es this'), 'es');
  assert.equal(detectLanguage('Good morning!'), 'en');
  assert.equal(detectLanguage('How are you?'), 'en');
  assert.equal(detectLanguage('I need help, please.'), 'en');
  assert.equal(detectLanguage('Thank you for your help'), 'en');
  assert.equal(detectLanguage('Buenos días'), 'es');
  assert.equal(detectLanguage('¿Cómo estás?'), 'es');
  assert.equal(detectLanguage('Muchas gracias, por favor'), 'es');
  assert.equal(detectLanguage(''), 'es');

  const neuralRuntime = require('./neural-runtime');
  assert.equal(neuralRuntime.loadRuntime(), null, 'El modelo neuronal debe permanecer apagado por defecto.');
  // Stage 20: los seguimientos encadenados conservan el tema principal.
  const { isFollowUp, contextualizeQuestion } = require('./context');
  assert.equal(isFollowUp('¿Cuál es su temperatura?'), true);
  assert.equal(isFollowUp('¿Qué es un planeta?'), false);
  const threadContext = contextualizeQuestion([
    { role: 'user', content: '¿Qué es una estrella?' },
    { role: 'assistant', content: 'Una estrella es una esfera de plasma.' },
    { role: 'user', content: '¿Y su temperatura?' },
    { role: 'assistant', content: 'Depende de la estrella.' },
    { role: 'user', content: '¿Cómo se compara con el Sol?' }
  ]);
  assert.equal(threadContext.contextUsed, true);
  assert.equal(threadContext.question, '¿Qué es una estrella?');
  assert.equal(threadContext.followUpQuestion, '¿Cómo se compara con el Sol?');
  assert.equal(threadContext.followUpDepth, 2);

  // Regression checks for the public-facing deterministic dialogue routes.
  const { respondToIntent } = require('./dialogue');
  const { respondToReasoning, buildWebsite } = require('./reasoning');
  const websiteClarification = respondToReasoning('crea un sitio web');
  assert.equal(websiteClarification.source, 'reasoning-website-clarify');
  const websiteGenerated = respondToReasoning('crea un sitio web para una cafetería');
  assert.equal(websiteGenerated.source, 'reasoning-website-generated');
  assert.match(websiteGenerated.answer, /<!doctype html>/i);
  assert.match(websiteGenerated.answer, /cafetería/i);
  assert.match(buildWebsite('<script>alert(1)</script>'), /&lt;script&gt;/i);

  assert.match(respondToIntent('¿Qué hago aquí?').answer, /Estás en DUCK-IA/);
  assert.match(respondToIntent('¿Para qué sirve esto?').answer, /asistente virtual/);
  assert.match(respondToIntent('hola').answer, /¡Hola!/);
  assert.match(respondToIntent('ok?').answer, /De acuerdo/);
  assert.match(respondToIntent('crea un sitio web').answer, /¿De qué será la página/);
  assert.match(respondToIntent('¿Cómo preparo pan?').answer, /500 g de harina/);
  assert.match(respondToIntent('¿Quién conquistó América?').answer, /No hubo una sola persona/);
  assert.equal(respondToIntent('pregunta desconocida'), null);
  assert.match(respondToIntent('¿Quién eres?').answer, /Soy DUCK-IA/);
  assert.match(respondToIntent('¿Qué puedes hacer?').answer, /operaciones aritméticas/);
  assert.match(respondToIntent('gracias').answer, /De nada/);
  assert.match(respondToIntent('adiós').answer, /Hasta luego/);
  assert.match(respondToIntent('ayuda').answer, /Escribe tu pregunta/);
  assert.match(respondToIntent('hazlo más corto', [
    { role: 'assistant', content: 'Primera frase. Segunda frase. Tercera frase.' }
  ]).answer, /Primera frase\. Segunda frase\./);
  assert.match(respondToIntent('repite', [
    { role: 'assistant', content: 'Respuesta anterior.' }
  ]).answer, /Respuesta anterior/);
  assert.match(respondToIntent('no entiendo').answer, /palabras más sencillas/);

  const bread = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cómo preparo pan?' }] }
  }, bread);
  assert.equal(bread.body.source, 'dialogue-recipe-bread');
  assert.match(bread.body.answer, /levadura/);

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

  const correctedTechnicalTerm = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es un compulador?' }] }
  }, correctedTechnicalTerm);
  assert.equal(correctedTechnicalTerm.statusCode, 200);
  assert.equal(correctedTechnicalTerm.body.found, true);
  assert.equal(correctedTechnicalTerm.body.corrections[0].from, 'compulador');
  assert.equal(correctedTechnicalTerm.body.corrections[0].to, 'compilador');
  assert.match(correctedTechnicalTerm.body.answer, /Interpreté/);

  const technicalTerm = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es la entropía?' }] }
  }, technicalTerm);
  assert.equal(technicalTerm.statusCode, 200);
  assert.equal(technicalTerm.body.found, true, 'La API debe recuperar definiciones del vocabulario técnico.');
  assert.match(technicalTerm.body.answer, /entropía|termodinámica/i);

  const programmingTerm = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Qué es un compilador?' }] }
  }, programmingTerm);
  assert.equal(programmingTerm.body.found, true);
  assert.match(programmingTerm.body.answer, /compilador|código fuente/i);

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
  assert.equal(unknown.body.answer, 'Lo siento, no reconozco esa frase.');

  const addition = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cuánto es 4+4=' }] }
  }, addition);
  assert.equal(addition.statusCode, 200);
  assert.equal(addition.body.source, 'arithmetic');
  assert.match(addition.body.answer, /8/);
  const naturalMultiplication = mockResponse();
  await handler({ method: 'POST', body: { messages: [{ role: 'user', content: '¿Cuánto es 125 × 48?' }] } }, naturalMultiplication);
  assert.equal(naturalMultiplication.body.source, 'arithmetic');
  assert.match(naturalMultiplication.body.answer, /6000/);

  const multiplicationSymbol = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cuánto es 125 × 48?' }] }
  }, multiplicationSymbol);
  assert.equal(multiplicationSymbol.statusCode, 200);
  assert.equal(multiplicationSymbol.body.source, 'arithmetic');
  assert.match(multiplicationSymbol.body.answer, /6000/);

  const multiplicationX = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cuánto es 125 x 48?' }] }
  }, multiplicationX);
  assert.equal(multiplicationX.body.source, 'arithmetic');
  assert.match(multiplicationX.body.answer, /6000/);

  const multiplicationWord = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '125 por 48' }] }
  }, multiplicationWord);
  assert.equal(multiplicationWord.body.source, 'arithmetic');
  assert.match(multiplicationWord.body.answer, /6000/);

  const divisionSymbol = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '144 ÷ 12' }] }
  }, divisionSymbol);
  assert.equal(divisionSymbol.body.source, 'arithmetic');
  assert.match(divisionSymbol.body.answer, /12/);

  const plainAddition = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '4+4' }] }
  }, plainAddition);
  assert.equal(plainAddition.statusCode, 200);
  assert.equal(plainAddition.body.source, 'arithmetic');
  assert.match(plainAddition.body.answer, /8/);

  const websiteRequestWithTopic = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: 'crea un sitio web para una cafetería' }] }
  }, websiteRequestWithTopic);
  assert.equal(websiteRequestWithTopic.statusCode, 200);
  assert.equal(websiteRequestWithTopic.body.source, 'reasoning-website-generated');
  assert.match(websiteRequestWithTopic.body.answer, /<!doctype html>/i);

  const websiteRequest = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: 'crea un sitio web' }] }
  }, websiteRequest);
  assert.equal(websiteRequest.statusCode, 200);
  assert.equal(websiteRequest.body.source, 'reasoning-website-clarify');
  assert.match(websiteRequest.body.answer, /¿De qué será la página/);

  const parentheses = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cuánto es (10 - 2) * 3?' }] }
  }, parentheses);
  assert.equal(parentheses.body.source, 'arithmetic');
  assert.match(parentheses.body.answer, /24/);

  const divisionByZero = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '8 / 0' }] }
  }, divisionByZero);
  assert.notEqual(divisionByZero.body.source, 'arithmetic');

  const irrelevant = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content: '¿Cómo fabrico un motor warp de plasma?' }] }
  }, irrelevant);
  assert.equal(irrelevant.body.found, false, 'La API no debe responder con párrafos irrelevantes del corpus.');

  const invalid = mockResponse();
  await handler({ method: 'GET' }, invalid);
  assert.equal(invalid.statusCode, 405);


  const forbiddenOrigin = mockResponse();
  await handler({
    method: 'POST',
    headers: { origin: 'https://attacker.example', host: 'duck-ia.vercel.app' },
    body: { messages: [{ role: 'user', content: 'hola' }] }
  }, forbiddenOrigin);
  assert.equal(forbiddenOrigin.statusCode, 403);

  const oversized = mockResponse();
  await handler({
    method: 'POST',
    headers: { host: 'duck-ia.vercel.app' },
    body: { messages: [{ role: 'user', content: 'x'.repeat(70000) }] }
  }, oversized);
  assert.equal(oversized.statusCode, 413);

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


  const { searchOpenAlex, reconstructAbstract } = require('./wikipedia');
  const abstractIndex = { 'La': [0], 'ciencia': [1], 'avanza': [2], 'hoy.': [3] };
  assert.equal(reconstructAbstract(abstractIndex), 'La ciencia avanza hoy.');
  const academic = await searchOpenAlex('estudios científicos sobre aprendizaje', {
    fetchImpl: async () => ({
      ok: true,
      json: async () => ({ results: [{
        title: 'Research on learning',
        authorships: [{ author: { display_name: 'A. Researcher' } }],
        publication_year: 2024,
        doi: 'https://doi.org/10.1234/example',
        primary_location: { landing_page_url: 'https://example.org/article' },
        abstract_inverted_index: { 'Learning': [0], 'research': [1], 'matters.': [2] },
        type: 'article'
      }] })
    })
  });
  assert.equal(academic.title, 'Research on learning');
  assert.equal(academic.year, 2024);
  assert.match(academic.abstract, /Learning research matters/);
  assert.equal(academic.url, 'https://doi.org/10.1234/example');

  const documentAnswer = mockResponse();
  await handler({
    method: 'POST',
    body: { messages: [{ role: 'user', content:
      '¿Cuáles son las ideas principales del documento?\n\n[CONTEXTO DE ARCHIVOS ADJUNTOS]\n' +
      'DOCUMENTO: informe.txt\n' +
      'La energía solar convierte la luz del sol en electricidad mediante paneles fotovoltaicos. ' +
      'Los paneles pueden instalarse en viviendas y edificios. La energía solar es renovable y reduce la dependencia de combustibles fósiles.' }] }
  }, documentAnswer);
  assert.equal(documentAnswer.statusCode, 200);
  assert.equal(documentAnswer.body.source, 'user-attachments');
  assert.equal(documentAnswer.body.found, true);
  assert.match(documentAnswer.body.answer, /energía solar/i);
  assert.match(documentAnswer.body.answer, /informe.txt/);


  console.log('DUCK-IA API: pruebas de consulta contextual superadas.');
}

main().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
