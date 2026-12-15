// DUCKIA CORE — secure server-side model gateway
// Configure these values in Vercel Environment Variables:
// DUCKIA_MODEL_API_URL, DUCKIA_MODEL_API_KEY, DUCKIA_MODEL_NAME
// The endpoint must implement the OpenAI-compatible Chat Completions API.

const SYSTEM_PROMPT = `Eres DUCKIA, una IA creada por Banano Studio.
Responde en español de forma clara, amable y útil, salvo que el usuario pida otro idioma.
Explica temas complejos paso a paso y reconoce cuando no sabes algo.
No inventes fuentes, resultados ni capacidades. Distingue hechos de opiniones.
Protege la privacidad: no solicites contraseñas, códigos de acceso ni datos personales innecesarios.
Si una petición puede causar daño, ofrece una alternativa segura.
Tu identidad es DUCKIA; no afirmes ser ChatGPT ni otro asistente.`;

const MAX_MESSAGES = 20;
const MAX_MESSAGE_CHARS = 6000;

function json(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  return res.send(JSON.stringify(body));
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return json(res, 405, { error: 'Método no permitido.' });
  }

  const apiUrl = process.env.DUCKIA_MODEL_API_URL;
  const apiKey = process.env.DUCKIA_MODEL_API_KEY;
  const model = process.env.DUCKIA_MODEL_NAME;

  if (!apiUrl || !apiKey || !model) {
    return json(res, 503, {
      error: 'DUCKIA CORE todavía no tiene un modelo conectado.',
      code: 'MODEL_NOT_CONFIGURED'
    });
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
    const upstream = await fetch(apiUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model,
        messages: [{ role: 'system', content: SYSTEM_PROMPT }, ...messages],
        temperature: 0.7,
        stream: false
      }),
      signal: AbortSignal.timeout(45000)
    });

    if (!upstream.ok) {
      // Do not expose provider responses, credentials, or internal details to visitors.
      return json(res, 502, { error: 'El modelo de DUCKIA no pudo responder ahora.' });
    }

    const result = await upstream.json();
    const answer = result?.choices?.[0]?.message?.content;
    if (typeof answer !== 'string' || !answer.trim()) {
      return json(res, 502, { error: 'El modelo devolvió una respuesta vacía.' });
    }

    return json(res, 200, { answer: answer.trim(), model });
  } catch {
    return json(res, 504, { error: 'El motor de DUCKIA tardó demasiado. Inténtalo otra vez.' });
  }
};
