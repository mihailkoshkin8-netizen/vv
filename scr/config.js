'use strict';

/**
 * Server-side game configuration.  This is the single source of truth for
 * skins, gold packs, event definitions and casino odds: the client downloads
 * it from /api/config at boot.  Change values here and every player gets them
 * on the next launch (an OTA patch is not even required).
 */

const SKINS = [
  { id: 'default', name: 'Школьник', price: 0, preview: '🧑‍🎓', desc: 'Обычный пацан с рюкзаком' },
  { id: 'default_gold', name: 'Золотой школьник', price: 100, preview: '👑', desc: 'Школьник, но из золота' },
  { id: 'golda', name: 'Голдаджон', price: 50, preview: '👨🏿', desc: 'Тёмная кожа, цепь, без рубашки' },
  { id: 'golda_gold', name: 'Золотой Голдаджон', price: 150, preview: '🏆', desc: 'Голдаджон из чистого золота' },
  { id: 'man', name: 'Мужчина с фото', price: 200, preview: '🧔🏿', desc: 'Чёрное худи с серым узором' },
  { id: 'man_gold', name: 'Золотой мужчина с фото', price: 350, preview: '🌟', desc: 'Тот же мужик, но золотой' },
];

const PACKS = [
  { amount: 100, label: '100' },
  { amount: 1000, label: '1.000' },
  { amount: 10000, label: '10.000' },
  { amount: 100000, label: '100.000' },
  { amount: 1000000, label: '1.000.000' },
];

// Moderator can only use the two first packs, and only within these limits.
const MODERATOR_PACK_LIMITS = {
  100: { per: 'day', count: 5 },
  1000: { per: 'week', count: 1 },
};

const EVENTS = [
  { id: 'gold2', kind: 'gold', mult: 2, name: 'x2 голда', emoji: '🪙', aliases: ['x2gold', 'goldx2', '2gold', 'gold2'] },
  { id: 'luck2', kind: 'luck', mult: 2, name: 'x2 удача', emoji: '🍀', aliases: ['x2luck', 'luckx2', '2luck', 'luck2'] },
  { id: 'snow', kind: 'snow', mult: 1, name: 'Снег', emoji: '❄️', aliases: ['snow', 'sneg', 'снег'] },
  { id: 'gold5', kind: 'gold', mult: 5, name: 'x5 голда', emoji: '🪙', aliases: ['x5gold', 'goldx5', '5gold', 'gold5'] },
  { id: 'luck5', kind: 'luck', mult: 5, name: 'x5 удача', emoji: '🍀', aliases: ['x5luck', 'luckx5', '5luck', 'luck5'] },
  { id: 'gold10', kind: 'gold', mult: 10, name: 'x10 голда', emoji: '🪙', aliases: ['x10gold', 'goldx10', '10gold', 'gold10'] },
  { id: 'luck10', kind: 'luck', mult: 10, name: 'x10 удача', emoji: '🍀', aliases: ['x10luck', 'luckx10', '10luck', 'luck10'] },
  { id: 'gold20', kind: 'gold', mult: 20, name: 'x20 голда', emoji: '🪙', aliases: ['x20gold', 'goldx20', '20gold', 'gold20'] },
  { id: 'luck20', kind: 'luck', mult: 20, name: 'x20 удача', emoji: '🍀', aliases: ['x20luck', 'luckx20', '20luck', 'luck20'] },
  { id: 'luck9999', kind: 'luck', mult: 9999, name: 'x9999 удача', emoji: '🍀', aliases: ['x9999luck', 'luckx9999', '9999luck', 'luck9999'] },
  { id: 'gold9999', kind: 'gold', mult: 9999, name: 'x9999 голда', emoji: '🪙', aliases: ['x9999gold', 'goldx9999', '9999gold', 'gold9999'] },
  { id: 'immunity', kind: 'immunity', mult: 1, name: 'Иммунитет', emoji: '🛡️', aliases: ['immunity', 'immune', 'иммунитет'] },
];

const CASINO = {
  minBet: 1,
  maxBet: 1000000,
  roulette: {
    symbols: [
      { id: 'cherry', emoji: '🍒', weight: 30 },
      { id: 'lemon', emoji: '🍋', weight: 25 },
      { id: 'bell', emoji: '🔔', weight: 18 },
      { id: 'star', emoji: '⭐', weight: 12 },
      { id: 'diamond', emoji: '💎', weight: 9 },
      { id: 'seven', emoji: '7️⃣', weight: 6 },
    ],
    twoOfKind: 2,
    threeOfKind: 5,
  },
  wheel: {
    sectors: [
      { label: 'x0', mult: 0, weight: 30 },
      { label: 'x0.5', mult: 0.5, weight: 20 },
      { label: 'x1', mult: 1, weight: 20 },
      { label: 'x2', mult: 2, weight: 12 },
      { label: 'x3', mult: 3, weight: 8 },
      { label: 'x5', mult: 5, weight: 6 },
      { label: 'x10', mult: 10, weight: 4 },
    ],
  },
};

const RANKS = {
  player: { label: 'Игрок', level: 0 },
  moderator: { label: 'Модератор', level: 1 },
  admin: { label: 'Админ', level: 2 },
};

const LIMITS = {
  moderatorEventMinutes: 10,
  moderatorEventsPerDay: 1,
  moderatorBanDays: 7,
  adminEventMaxMinutes: 525600,
  minBet: CASINO.minBet,
  maxBet: CASINO.maxBet,
};

const EVENT_BY_ALIAS = new Map();
for (const ev of EVENTS) {
  for (const alias of ev.aliases) EVENT_BY_ALIAS.set(alias.toLowerCase(), ev);
  EVENT_BY_ALIAS.set(ev.id.toLowerCase(), ev);
}

function normalizeEventName(raw) {
  if (!raw) return null;
  const key = String(raw).toLowerCase().replace(/[_\-\s]/g, '');
  return EVENT_BY_ALIAS.get(key) || null;
}

function findSkin(id) {
  return SKINS.find((s) => s.id === id) || null;
}

module.exports = {
  SKINS,
  PACKS,
  MODERATOR_PACK_LIMITS,
  EVENTS,
  CASINO,
  RANKS,
  LIMITS,
  normalizeEventName,
  findSkin,
};
