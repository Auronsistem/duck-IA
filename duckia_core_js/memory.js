'use strict';

// Memoria de trabajo de una sesión. No escribe archivos ni guarda datos entre sesiones.
class DuckiaMemory {
  constructor(options = {}) {
    this.maxTurns = options.maxTurns ?? 8;
    this.maxChars = options.maxChars ?? 6000;
    if (!Number.isInteger(this.maxTurns) || this.maxTurns < 1 || this.maxTurns > 100) {
      throw new Error('maxTurns debe estar entre 1 y 100.');
    }
    if (!Number.isInteger(this.maxChars) || this.maxChars < 200 || this.maxChars > 50000) {
      throw new Error('maxChars debe estar entre 200 y 50000.');
    }
    this.turns = [];
  }

  add(role, content) {
    if (!['user', 'assistant'].includes(role)) throw new Error('Rol de memoria no válido.');
    if (typeof content !== 'string' || !content.trim()) throw new Error('El contenido no puede estar vacío.');
    const clean = content.trim().slice(0, this.maxChars);
    this.turns.push({ role, content: clean, createdAt: Date.now() });
    while (this.turns.length > this.maxTurns * 2) this.turns.shift();
    this._trimChars();
    return this.snapshot();
  }

  _trimChars() {
    let total = this.turns.reduce((sum, turn) => sum + turn.content.length, 0);
    while (total > this.maxChars && this.turns.length > 1) {
      const removed = this.turns.shift();
      total -= removed.content.length;
    }
    if (total > this.maxChars && this.turns.length === 1) {
      const last = this.turns[0];
      last.content = last.content.slice(-this.maxChars);
    }
  }

  snapshot() {
    return this.turns.map(({ role, content }) => ({ role, content }));
  }

  toPrompt(nextUserMessage = '') {
    const lines = this.turns.map(turn =>
      (turn.role === 'user' ? 'Usuario: ' : 'DUCKIA: ') + turn.content
    );
    if (nextUserMessage) lines.push('Usuario: ' + String(nextUserMessage).slice(0, this.maxChars));
    lines.push('DUCKIA:');
    return lines.join('\n');
  }

  clear() {
    this.turns = [];
  }

  get size() { return this.turns.length; }
}

module.exports = { DuckiaMemory };
