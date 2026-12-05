'use strict';

const { ApiError, todayKey, weekKey } = require('./util');
const { PACKS, MODERATOR_PACK_LIMITS } = require('./config');

function packDef(amount) {
  return PACKS.find((pack) => pack.amount === Number(amount)) || null;
}

function normalizeCounters(user) {
  if (!user.packs) user.packs = { day: '', daily: {}, week: '', weekly: {} };
  const day = todayKey();
  const week = weekKey();
  if (user.packs.day !== day) {
    user.packs.day = day;
    user.packs.daily = {};
  }
  if (user.packs.week !== week) {
    user.packs.week = week;
    user.packs.weekly = {};
  }
}

function packState(user) {
  normalizeCounters(user);
  const isAdmin = user.rank === 'admin';
  return PACKS.map((pack) => {
    if (isAdmin) return { ...pack, allowed: true, remaining: null, limit: null };
    const rule = MODERATOR_PACK_LIMITS[pack.amount];
    if (!rule) return { ...pack, allowed: false, remaining: 0, limit: null, locked: true };
    const used = rule.per === 'day'
      ? (user.packs.daily[pack.amount] || 0)
      : (user.packs.weekly[pack.amount] || 0);
    const remaining = Math.max(0, rule.count - used);
    return { ...pack, allowed: remaining > 0, remaining, limit: rule.count, period: rule.per };
  });
}

function grantPack(db, user, amount) {
  const pack = packDef(amount);
  if (!pack) throw new ApiError(400, 'bad_pack', 'Неизвестный пак голды');
  normalizeCounters(user);

  if (user.rank === 'admin') {
    user.gold = Math.trunc(user.gold) + pack.amount;
    return { amount: pack.amount, balance: user.gold, remaining: null };
  }

  if (user.rank !== 'moderator') throw new ApiError(403, 'forbidden', 'Паки доступны модераторам и админам');
  const rule = MODERATOR_PACK_LIMITS[pack.amount];
  if (!rule) throw new ApiError(403, 'pack_locked', 'Этот пак заблокирован для модератора');

  const bucket = rule.per === 'day' ? user.packs.daily : user.packs.weekly;
  const used = bucket[pack.amount] || 0;
  if (used >= rule.count) {
    throw new ApiError(429, 'pack_limit', rule.per === 'day' ? 'Лимит на сегодня исчерпан' : 'Лимит на эту неделю исчерпан');
  }
  bucket[pack.amount] = used + 1;
  user.gold = Math.trunc(user.gold) + pack.amount;
  return {
    amount: pack.amount,
    balance: user.gold,
    remaining: rule.count - bucket[pack.amount],
    period: rule.per,
  };
}

module.exports = { packDef, packState, grantPack };
