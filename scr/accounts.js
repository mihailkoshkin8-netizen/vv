'use strict';

const { ApiError, randomId } = require('./util');

const DEFAULT_SKINS = ['default', 'golda'];

function generateHvid(db) {
  for (let attempt = 0; attempt < 500; attempt++) {
    const hvid = String(100000 + Math.floor(Math.random() * 900000));
    if (!db.users[hvid]) return hvid;
  }
  throw new ApiError(500, 'hvid_exhausted', 'Не удалось создать HVID');
}

function createUser(db, deviceId) {
  const hvid = generateHvid(db);
  const now = Date.now();
  const user = {
    hvid,
    deviceId: deviceId || null,
    rank: 'player',
    gold: 0,
    best: 0,
    runs: 0,
    skins: [...DEFAULT_SKINS],
    skin: 'default',
    createdAt: now,
    lastSeen: now,
    bannedUntil: 0,
    banReason: '',
    kickSeq: 0,
    packs: { day: '', daily: {}, week: '', weekly: {} },
    eventDay: '',
    promoUsed: [],
  };
  db.users[hvid] = user;
  return user;
}

function createSession(db, user) {
  const token = randomId(24);
  db.sessions[token] = {
    hvid: user.hvid,
    kickSeq: user.kickSeq,
    createdAt: Date.now(),
  };
  return token;
}

function publicProfile(user) {
  return {
    hvid: user.hvid,
    rank: user.rank,
    gold: Math.trunc(user.gold),
    best: Math.trunc(user.best),
    runs: user.runs | 0,
    skins: user.skins,
    skin: user.skin,
    createdAt: user.createdAt,
    bannedUntil: user.bannedUntil || 0,
    kickSeq: user.kickSeq | 0,
  };
}

function getToken(req) {
  const header = req.headers.authorization || '';
  if (header.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return null;
}

function resolveSession(db, req) {
  const token = getToken(req);
  if (!token) throw new ApiError(401, 'unauthorized', 'Нужен вход в аккаунт');
  const session = db.sessions[token];
  if (!session) throw new ApiError(401, 'unauthorized', 'Сессия истекла');
  const user = db.users[session.hvid];
  if (!user) throw new ApiError(401, 'unauthorized', 'Аккаунт не найден');
  return { token, session, user };
}

function checkBan(user) {
  if (user.bannedUntil && user.bannedUntil > Date.now()) {
    throw new ApiError(403, 'banned', 'Вы забанены', {
      until: user.bannedUntil,
      reason: user.banReason || 'без причины',
    });
  }
}

/** Auth for normal player endpoints. */
function auth(db, req) {
  const result = resolveSession(db, req);
  checkBan(result.user);
  result.user.lastSeen = Date.now();
  return result;
}

/** Auth for admin/command endpoints. */
function authStaff(db, req, minRank = 'moderator') {
  const result = auth(db, req);
  const levels = { player: 0, moderator: 1, admin: 2 };
  if ((levels[result.user.rank] || 0) < levels[minRank]) {
    throw new ApiError(403, 'forbidden', 'Недостаточно прав');
  }
  return result;
}

module.exports = {
  DEFAULT_SKINS,
  generateHvid,
  createUser,
  createSession,
  publicProfile,
  resolveSession,
  auth,
  authStaff,
  checkBan,
};
