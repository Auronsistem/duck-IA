'use strict';

// DUCK-IA Reasoning Core v1.
// Reglas explícitas y generadores deterministas: no se presenta como un LLM.
function normalize(value) {
  return String(value || '').normalize('NFD')
    .replace(/[\\u0300-\\u036f]/g, '')
    .toLowerCase()
    .replace(/\\s+/g, ' ')
    .trim();
}

function escapeHtml(value) {
  return String(value || '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[character]);
}

function extractWebsiteTopic(input) {
  const original = String(input || '').trim();
  const match = original.match(/\\b(?:para|de|sobre)\\s+(.+)$/i);
  if (!match) return '';
  return match[1].replace(/[.!?]+$/g, '').trim().slice(0, 90);
}

function buildWebsite(topic) {
  const safeTopic = escapeHtml(topic || 'Mi proyecto');
  const title = safeTopic.length > 55 ? safeTopic.slice(0, 55) : safeTopic;
  const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="Sitio web de ${safeTopic}">
  <title>${title}</title>
  <style>
    :root { color-scheme: light; font-family: system-ui, sans-serif; }
    * { box-sizing: border-box; }
    body { margin: 0; color: #243047; background: #f7f8fc; line-height: 1.6; }
    header { padding: 22px max(6vw, 20px); background: white; display: flex; justify-content: space-between; align-items: center; gap: 18px; }
    nav a { color: #334155; margin-left: 18px; text-decoration: none; }
    .hero { padding: 90px max(8vw, 24px); text-align: center; background: linear-gradient(135deg,#fff7d6,#e5f3ff); }
    .hero h1 { font-size: clamp(2.2rem,6vw,4.5rem); line-height: 1.08; margin: 0 auto 18px; max-width: 850px; }
    .hero p { max-width: 620px; margin: 0 auto 28px; }
    .button { display: inline-block; padding: 12px 22px; border-radius: 999px; background: #243047; color: white; text-decoration: none; }
    main { max-width: 1050px; margin: 0 auto; padding: 54px 22px; }
    .cards { display: grid; grid-template-columns: repeat(auto-fit,minmax(220px,1fr)); gap: 18px; }
    article { padding: 24px; background: white; border: 1px solid #e8eaf0; border-radius: 18px; }
    footer { padding: 28px; text-align: center; color: #64748b; }
  </style>
</head>
<body>
  <header><strong>${title}</strong><nav><a href="#inicio">Inicio</a><a href="#servicios">Servicios</a><a href="#contacto">Contacto</a></nav></header>
  <section class="hero" id="inicio"><h1>Bienvenido a ${title}</h1><p>Conoce lo que hacemos, descubre nuestras novedades y ponte en contacto con nosotros.</p><a class="button" href="#contacto">Contáctanos</a></section>
  <main><section id="servicios"><h2>Qué ofrecemos</h2><div class="cards"><article><h3>Calidad</h3><p>Una propuesta cuidada y pensada para ti.</p></article><article><h3>Atención</h3><p>Información clara y ayuda cuando la necesites.</p></article><article><h3>Confianza</h3><p>Conoce nuestro trabajo y cómo podemos ayudarte.</p></article></div></section><section id="contacto"><h2>Contacto</h2><p>Agrega aquí tu correo, teléfono o redes sociales.</p></section></main>
  <footer>© <span id="year">2026</span> ${title}. Todos los derechos reservados.</footer>
</body>
</html>`;
  return html;
}

function respondToReasoning(input) {
  const normalized = normalize(input);
  if (!/\\b(?:crea|crear|haz|hacer|construye|construir|diseña|disena)\\b/.test(normalized) ||
      !/\\b(?:sitio web|pagina web|pagina|web)\\b/.test(normalized)) return null;

  const topic = extractWebsiteTopic(input);
  if (!topic) {
    return {
      answer: 'Puedo generar una primera versión en HTML y CSS. ¿De qué será la página? Por ejemplo: una cafetería, un portafolio, una tienda o un proyecto personal.',
      source: 'reasoning-website-clarify',
      found: true
    };
  }

  return {
    answer: 'Preparé una plantilla inicial para **' + topic.replace(/[<>]/g, '') + '**. Copia este código en un archivo llamado `index.html` y ábrelo en tu navegador. Puedes cambiar los textos, colores y datos de contacto.\\n\\n```html\\n' + buildWebsite(topic) + '\\n```',
    engine: 'DUCK-IA Reasoning Core v1 — generador de plantillas',
    source: 'reasoning-website-generated',
    found: true
  };
}

module.exports = { respondToReasoning, buildWebsite, escapeHtml, extractWebsiteTopic };
