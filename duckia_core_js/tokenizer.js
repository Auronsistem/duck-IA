'use strict';

// Tokenizador de caracteres para el primer prototipo de DUCKIA.
// No usa librerías externas. El token 0 se reserva para el inicio/relleno.
function buildTokenizer(text) {
  const chars = [...new Set(Array.from(text))].sort();
  const tokens = ['<BOS>', ...chars];
  const stoi = new Map(tokens.map((token, index) => [token, index]));
  return {
    tokens,
    encode(text) {
      return Array.from(text, ch => stoi.has(ch) ? stoi.get(ch) : 0);
    },
    decode(ids) {
      return ids.map(id => tokens[id] && id !== 0 ? tokens[id] : '').join('');
    },
    toJSON() { return { tokens }; }
  };
}

function tokenizerFromJSON(data) {
  if (!data || !Array.isArray(data.tokens) || data.tokens[0] !== '<BOS>') {
    throw new Error('Tokenizador DUCKIA inválido.');
  }
  const tokens = data.tokens;
  const stoi = new Map(tokens.map((token, index) => [token, index]));
  return {
    tokens,
    encode(text) {
      return Array.from(text, ch => stoi.has(ch) ? stoi.get(ch) : 0);
    },
    decode(ids) {
      return ids.map(id => tokens[id] && id !== 0 ? tokens[id] : '').join('');
    },
    toJSON() { return { tokens }; }
  };
}

module.exports = { buildTokenizer, tokenizerFromJSON };
