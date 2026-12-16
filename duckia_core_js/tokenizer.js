'use strict';

// Tokenizador léxico de DUCK-IA.
// Conserva palabras, signos y espacios para poder reconstruir el texto.
// También puede cargar tokenizadores antiguos basados en caracteres.
const TOKEN_PATTERN = /[\p{L}\p{M}\p{N}_]+|[^\s\p{L}\p{M}\p{N}_]|\s+/gu;

function splitTokens(text) {
  return String(text).match(TOKEN_PATTERN) || [];
}

function createTokenizer(tokens, format = 'duckia-lexical-v1') {
  const stoi = new Map(tokens.map((token, index) => [token, index]));
  return {
    tokens,
    format,
    encode(text) {
      const units = format === 'duckia-char-v2' ? Array.from(String(text)) : splitTokens(text);
      return units.map(token => stoi.has(token) ? stoi.get(token) : 1);
    },
    decode(ids) {
      return ids.map(id => id >= 2 && id < tokens.length ? tokens[id] : '').join('');
    },
    toJSON() { return { format, tokens }; }
  };
}

function buildTokenizer(text, options = {}) {
  const maxVocab = Number.isInteger(options.maxVocab) ? options.maxVocab : 4000;
  const minFrequency = Number.isInteger(options.minFrequency) ? options.minFrequency : 1;
  if (maxVocab < 16 || maxVocab > 40000) throw new Error('maxVocab debe estar entre 16 y 100000.');
  if (minFrequency < 1) throw new Error('minFrequency debe ser al menos 1.');
  const counts = new Map();
  for (const token of splitTokens(text)) counts.set(token, (counts.get(token) || 0) + 1);
  const vocabulary = [...counts.entries()]
    .filter(([, count]) => count >= minFrequency)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'es'))
    .slice(0, maxVocab - 2)
    .map(([token]) => token);
  return createTokenizer(['<BOS>', '<UNK>', ...vocabulary]);
}

function tokenizerFromJSON(data) {
  if (!data || !Array.isArray(data.tokens) || data.tokens[0] !== '<BOS>') {
    throw new Error('Tokenizador DUCK-IA inválido.');
  }
  const tokens = data.tokens.slice();
  if (tokens[1] !== '<UNK>') tokens.splice(1, 0, '<UNK>');
  const format = data.format === 'duckia-lexical-v1' ? data.format : 'duckia-char-v2';
  return createTokenizer(tokens, format);
}

module.exports = { buildTokenizer, tokenizerFromJSON, splitTokens };
