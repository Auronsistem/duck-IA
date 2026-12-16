'use strict';

// Tokenizador por caracteres para el primer prototipo de DUCKIA.
// ID 0 = relleno/inicio; ID 1 = carácter desconocido.
function createTokenizer(tokens) {
  const stoi = new Map(tokens.map((token, index) => [token, index]));
  return {
    tokens,
    encode(text) {
      return Array.from(text, ch => stoi.has(ch) ? stoi.get(ch) : 1);
    },
    decode(ids) {
      return ids.map(id => id >= 2 && id < tokens.length ? tokens[id] : '').join('');
    },
    toJSON() { return { format: 'duckia-char-v2', tokens }; }
  };
}

function buildTokenizer(text) {
  const chars = [...new Set(Array.from(text))].sort();
  return createTokenizer(['<BOS>', '<UNK>', ...chars]);
}

function tokenizerFromJSON(data) {
  if (!data || !Array.isArray(data.tokens) || data.tokens[0] !== '<BOS>') {
    throw new Error('Tokenizador DUCKIA inválido.');
  }
  // Compatibilidad con tokenizadores v1 y el nuevo formato v2.
  const tokens = data.tokens.slice();
  if (tokens[1] !== '<UNK>') tokens.splice(1, 0, '<UNK>');
  return createTokenizer(tokens);
}

module.exports = { buildTokenizer, tokenizerFromJSON };
