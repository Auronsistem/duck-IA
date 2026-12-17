'use strict';

// Corrección contextual conservadora para español.
// Solo corrige cuando existe una coincidencia clara en el vocabulario local.
const WORD_RE = /[\p{L}\p{M}]+/gu;
const SAFE_WORDS = new Set([
  'quiero','quieres','quiere','quieren','queremos','puede','pueden','podemos',
  'hacer','hago','hace','hacen','tengo','tiene','tienen','estoy','estas','esta',
  'estan','somos','son','soy','fue','era','ser','tener','saber','bien','mal',
  'ahora','aqui','aquí','cuando','cuándo','como','cómo','donde','dónde','por',
  'para','con','sin','que','qué','cual','cuál','quien','quién','no','si','sí',
  'ya','muy','mas','más','menos','todo','todos','todas','otro','otra','este',
  'esta','esto','esa','ese','eso','un','una','unos','unas','el','la','los',
  'las','y','o','pero','mi','tu','su','me','te','se','nos','lo','le','les'
]);
const COMMON_CORRECTIONS = new Map([
  ['velta', 'vuelta'],
  ['compulador', 'compilador'],
  ['qeu', 'que'],
  ['ke', 'que'],
  ['kiero', 'quiero'],
  ['porq', 'porque'],
  ['tecnolgia', 'tecnología'],
  ['matematca', 'matemática'],
  ['conocimineto', 'conocimiento'],
  ['comunicacionn', 'comunicación']
]);

function normalizeWord(value) {
  return String(value || '').toLocaleLowerCase('es')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

function editDistanceAtMost(left, right, maximum) {
  if (Math.abs(left.length - right.length) > maximum) return maximum + 1;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i++) {
    const current = [i];
    let rowMinimum = i;
    for (let j = 1; j <= right.length; j++) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(current[j - 1] + 1, previous[j] + 1, previous[j - 1] + cost);
      rowMinimum = Math.min(rowMinimum, current[j]);
    }
    if (rowMinimum > maximum) return maximum + 1;
    previous = current;
  }
  return previous[right.length];
}

function preserveCase(original, replacement) {
  if (original === original.toLocaleUpperCase('es')) return replacement.toLocaleUpperCase('es');
  if (original[0] === original[0].toLocaleUpperCase('es')) {
    return replacement[0].toLocaleUpperCase('es') + replacement.slice(1);
  }
  return replacement;
}

function createSpellChecker(source) {
  const frequencies = new Map();
  const bigrams = new Map();
  const tokens = String(source || '').match(WORD_RE) || [];
  const normalized = tokens.map(normalizeWord).filter(Boolean);
  for (const token of normalized) frequencies.set(token, (frequencies.get(token) || 0) + 1);
  for (let index = 1; index < normalized.length; index++) {
    const key = normalized[index - 1] + ' ' + normalized[index];
    bigrams.set(key, (bigrams.get(key) || 0) + 1);
  }

  const byLength = new Map();
  for (const [word, frequency] of frequencies) {
    if (word.length < 3) continue;
    const key = word.length;
    if (!byLength.has(key)) byLength.set(key, []);
    byLength.get(key).push({ word, frequency });
  }

  function chooseCandidate(word, previous, next, contextWords) {
    if (word.length < 4 || frequencies.has(word) || SAFE_WORDS.has(word)) return null;
    const maximum = word.length >= 9 ? 2 : 1;
    const candidates = [];
    for (let length = Math.max(3, word.length - maximum); length <= word.length + maximum; length++) {
      for (const candidate of byLength.get(length) || []) {
        const distance = editDistanceAtMost(word, candidate.word, maximum);
        if (distance > 0 && distance <= maximum) {
          const leftContext = previous ? bigrams.get(previous + ' ' + candidate.word) || 0 : 0;
          const rightContext = next ? bigrams.get(candidate.word + ' ' + next) || 0 : 0;
          const repeatedContext = contextWords.reduce((count, token) => count + (token === candidate.word ? 1 : 0), 0);
          const contextScore = Math.log1p(leftContext) + Math.log1p(rightContext) + 2.5 * Math.log1p(repeatedContext);
          candidates.push({
            ...candidate,
            distance,
            score: Math.log1p(candidate.frequency) + 1.5 * contextScore
          });
        }
      }
    }
    candidates.sort((a, b) => a.distance - b.distance || b.score - a.score || b.frequency - a.frequency);
    if (!candidates.length) return null;
    const best = candidates[0];
    const runnerUp = candidates[1];
    if (runnerUp && runnerUp.distance === best.distance &&
        best.score - runnerUp.score < 1.2 &&
        best.frequency < runnerUp.frequency * 2) return null;
    return best.word;
  }

  function correct(text, contextText = '') {
    const original = String(text || '');
    const matches = [...original.matchAll(WORD_RE)];
    const contextWords = (String(contextText || '').match(WORD_RE) || []).map(normalizeWord);
    const replacements = [];
    for (let index = 0; index < matches.length; index++) {
      const match = matches[index];
      const word = match[0];
      if (/[A-ZÁÉÍÓÚÜÑ]/.test(word.slice(1)) || word === word.toLocaleUpperCase('es')) continue;
      const normalizedWord = normalizeWord(word);
      const titleCase = word[0] === word[0].toLocaleUpperCase('es');
      let replacement = COMMON_CORRECTIONS.get(normalizedWord);
      if (!replacement && titleCase) continue;
      if (!replacement) {
        const previous = index > 0 ? normalizeWord(matches[index - 1][0]) : (contextWords[contextWords.length - 1] || '');
        const next = index + 1 < matches.length ? normalizeWord(matches[index + 1][0]) : '';
        replacement = chooseCandidate(normalizedWord, previous, next, contextWords);
      }
      if (replacement && replacement !== normalizedWord) {
        const value = preserveCase(word, replacement);
        replacements.push({ start: match.index, end: match.index + word.length, from: word, to: value });
      }
    }
    let corrected = original;
    for (let index = replacements.length - 1; index >= 0; index--) {
      const item = replacements[index];
      corrected = corrected.slice(0, item.start) + item.to + corrected.slice(item.end);
    }
    return {
      text: corrected,
      changed: replacements.length > 0,
      corrections: replacements.map(({ from, to }) => ({ from, to }))
    };
  }

  return { correct, vocabularySize: frequencies.size };
}

module.exports = { createSpellChecker, normalizeWord, editDistanceAtMost };
