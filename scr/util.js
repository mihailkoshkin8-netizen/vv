'use strict';

const crypto = require('node:crypto');

class ApiError extends Error {
  constructor(status, code, message, extra) {
    super(message || code);
    this.status = status;
    this.code = code;
    this.extra = extra || null;
  }
}

function randomId(bytes = 16) {
  return crypto.randomBytes(bytes).toString('hex');
}

function todayKey(date = new Date()) {
  return date.toISOString().slice(0, 10);
}

function weekKey(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function parseDuration(raw) {
  if (!raw) return null;
  const value = String(raw).trim().toLowerCase();
  if (value === 'perm' || value === 'permanent' || value === 'forever') return 100 * 365 * 86400000;
  if (/^\d+$/.test(value)) return Number(value) * 60000; // bare number = minutes
  const match = /^(\d+)\s*(s|sec|m|min|h|hour|d|day|w|week)$/.exec(value);
  if (!match) return null;
  const n = Number(match[1]);
  const unit = match[2];
  const table = {
    s: 1000, sec: 1000,
    m: 60000, min: 60000,
    h: 3600000, hour: 3600000,
    d: 86400000, day: 86400000,
    w: 604800000, week: 604800000,
  };
  return n * table[unit];
}

function formatGold(n) {
  return String(Math.trunc(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function sanitizeText(raw, max = 200) {
  return String(raw == null ? '' : raw).replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);
}

function tokenize(line) {
  const tokens = [];
  const re = /"([^"]*)"|'([^']*)'|(\S+)/g;
  let m;
  while ((m = re.exec(String(line || '')))) {
    tokens.push(m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3]);
  }
  return tokens;
}

function clampInt(value, min, max, fallback = 0) {
  const n = Math.trunc(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

/** Weighted pick. entries: [{weight, ...}] */
function weightedPick(entries, rng = Math.random) {
  const total = entries.reduce((sum, e) => sum + Math.max(0, e.weight), 0);
  if (total <= 0) return entries[0];
  let roll = rng() * total;
  for (const entry of entries) {
    roll -= Math.max(0, entry.weight);
    if (roll <= 0) return entry;
  }
  return entries[entries.length - 1];
}

module.exports = {
  ApiError,
  randomId,
  todayKey,
  weekKey,
  parseDuration,
  formatGold,
  sanitizeText,
  tokenize,
  clampInt,
  weightedPick,
};
