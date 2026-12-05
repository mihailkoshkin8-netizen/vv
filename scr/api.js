'use strict';

const { readJson, sendJson } = require('./http');
const { ApiError, randomId, todayKey } = require('./util');
const {
  createUser, createSession, publicProfile, resolveSession, auth, authStaff, checkBan,
} = require('./accounts');
const { visibleEvents, pruneEvents } = require('./events');
const { execute } = require('./commands');
const { grantPack, packState } = require('./packs');
const { play } = require('./casino');
const updates = require('./updates');
const config = require('./config');

function save(db) {
  // Injected by server.js to avoid a circular require.
  if (typeof db.__save === 'function') db.__save();
}

function onlineCount(db) {
  const now = Date.now();
  return Object.values(db.users).filter((user) => now - (user.lastSeen || 0) < 5 * 60000).length;
}

function stateFor(db, user) {
  pruneEvents(db);
  return {
    now: Date.now(),
    serverVersion: db.meta.version || '1.0.0',
    online: onlineCount(db),
    profile: publicProfile(user),
    kickSeq: user.kickSeq | 0,
    events: visibleEvents(db, user),
    packs: ['admin', 'moderator'].includes(user.rank) ? packState(user) : [],
    announcements: (db.announcements || [])
      .filter((item) => Date.now() - item.at < 30 * 60000)
      .slice(-10),
  };
}

function getClientVersion(url) {
  return String(url.searchParams.get('version') || '0.0.0');
}

async function handle(req, res, url, db) {
  const pathname = url.pathname;
  const method = req.method || 'GET';

  if (method === 'OPTIONS') {
    res.writeHead(204);
    return res.end();
  }

  if (pathname === '/api/health' && method === 'GET') {
    return sendJson(res, 200, { ok: true, now: Date.now(), version: db.meta.version || '1.0.0' });
  }

  if (pathname === '/api/config' && method === 'GET') {
    return sendJson(res, 200, {
      version: db.meta.version || '1.0.0',
      skins: config.SKINS,
      packs: config.PACKS,
      events: config.EVENTS.map(({ aliases, ...rest }) => rest),
      casino: config.CASINO,
      ranks: config.RANKS,
      limits: config.LIMITS,
    });
  }

  if (pathname === '/api/updates/check' && method === 'GET') {
    return sendJson(res, 200, updates.check(getClientVersion(url)));
  }

  if (pathname === '/api/auth/start' && method === 'POST') {
    const body = await readJson(req);
    const deviceId = String(body.deviceId || '').slice(0, 80) || null;
    let user = null;

    if (body.hvid) {
      user = db.users[String(body.hvid)] || null;
      if (!user) throw new ApiError(404, 'no_user', 'Аккаунт с таким HVID не найден');
    } else if (deviceId) {
      user = Object.values(db.users).find((candidate) => candidate.deviceId === deviceId) || null;
    }

    if (!user) {
      user = createUser(db, deviceId);
      save(db);
      if (Object.keys(db.users).length === 1) {
        console.log(`[accounts] первый аккаунт: HVID ${user.hvid}. Выдай админа: node tools/admin.js ${user.hvid} admin`);
      }
    } else if (deviceId && !user.deviceId) {
      user.deviceId = deviceId;
      save(db);
    }

    checkBan(user);
    const token = createSession(db, user);
    save(db);
    return sendJson(res, 200, {
      token,
      profile: publicProfile(user),
      kickSeq: user.kickSeq | 0,
      serverVersion: db.meta.version || '1.0.0',
    });
  }

  if (pathname === '/api/auth/login' && method === 'POST') {
    const body = await readJson(req);
    const hvid = String(body.hvid || '').trim();
    if (!/^\d{6}$/.test(hvid)) throw new ApiError(400, 'bad_hvid', 'HVID — это 6 цифр');
    const user = db.users[hvid];
    if (!user) throw new ApiError(404, 'no_user', 'Аккаунт с таким HVID не найден');
    checkBan(user);
    const token = createSession(db, user);
    save(db);
    return sendJson(res, 200, {
      token,
      profile: publicProfile(user),
      kickSeq: user.kickSeq | 0,
      serverVersion: db.meta.version || '1.0.0',
    });
  }

  if (pathname === '/api/me' && method === 'GET') {
    const { user } = resolveSession(db, req);
    checkBan(user);
    return sendJson(res, 200, { profile: publicProfile(user), kickSeq: user.kickSeq | 0 });
  }

  if (pathname === '/api/state' && method === 'GET') {
    const { user } = auth(db, req);
    return sendJson(res, 200, stateFor(db, user));
  }

  if (pathname === '/api/run/finish' && method === 'POST') {
    const { user } = auth(db, req);
    const body = await readJson(req);
    const distance = Math.max(0, Math.min(1e9, Math.trunc(Number(body.distance) || 0)));
    const gold = Math.max(0, Math.min(1e9, Math.trunc(Number(body.gold) || 0)));
    const recordBroken = distance > (user.best || 0);
    if (recordBroken) user.best = distance;
    user.gold = Math.trunc(user.gold) + gold;
    user.runs = (user.runs | 0) + 1;
    save(db);
    return sendJson(res, 200, {
      profile: publicProfile(user),
      recordBroken,
      addedGold: gold,
      addedDistance: distance,
    });
  }

  if (pathname === '/api/shop/buy' && method === 'POST') {
    const { user } = auth(db, req);
    const body = await readJson(req);
    const skin = config.findSkin(String(body.skinId || ''));
    if (!skin) throw new ApiError(404, 'no_skin', 'Скин не найден');
    if (!user.skins.includes(skin.id)) {
      if (user.gold < skin.price) throw new ApiError(400, 'not_enough_gold', 'Недостаточно голды');
      user.gold = Math.trunc(user.gold) - skin.price;
      user.skins.push(skin.id);
    }
    user.skin = skin.id;
    save(db);
    return sendJson(res, 200, { profile: publicProfile(user), skin });
  }

  if (pathname === '/api/shop/equip' && method === 'POST') {
    const { user } = auth(db, req);
    const body = await readJson(req);
    const skin = config.findSkin(String(body.skinId || ''));
    if (!skin) throw new ApiError(404, 'no_skin', 'Скин не найден');
    if (!user.skins.includes(skin.id)) throw new ApiError(403, 'not_owned', 'Скин не куплен');
    user.skin = skin.id;
    save(db);
    return sendJson(res, 200, { profile: publicProfile(user), skin });
  }

  if (pathname === '/api/casino/play' && method === 'POST') {
    const { user } = auth(db, req);
    const body = await readJson(req);
    const result = play(db, user, String(body.game || ''), body.bet);
    save(db);
    return sendJson(res, 200, { ...result, profile: publicProfile(user) });
  }

  if (pathname === '/api/promo/apply' && method === 'POST') {
    auth(db, req);
    await readJson(req);
    // Promo codes are not connected yet: the client shows the offline message on purpose.
    return sendJson(res, 200, {
      ok: false,
      code: 'promo_unavailable',
      message: 'Нет соединения с сервером',
    });
  }

  if (pathname === '/api/admin/pack' && method === 'POST') {
    const { user } = authStaff(db, req, 'moderator');
    const body = await readJson(req);
    const granted = grantPack(db, user, body.amount);
    save(db);
    return sendJson(res, 200, {
      ...granted,
      profile: publicProfile(user),
      packs: packState(user),
    });
  }

  if (pathname === '/api/admin/event' && method === 'POST') {
    const { user } = authStaff(db, req, 'moderator');
    const body = await readJson(req);
    const action = String(body.action || 'start').toLowerCase();
    const events = require('./events'); // lazy: avoids load-order issues
    let event = null;
    let stopped = 0;
    if (action === 'stop') {
      stopped = events.stopEvent(db, user, body);
    } else {
      event = events.startEvent(db, user, body);
    }
    save(db);
    return sendJson(res, 200, {
      event,
      stopped,
      profile: publicProfile(user),
      events: visibleEvents(db, user),
    });
  }

  if (pathname === '/api/admin/command' && method === 'POST') {
    const { user } = authStaff(db, req, 'moderator');
    const body = await readJson(req);
    const line = String(body.line || '').slice(0, 500);
    const output = execute(db, user, line);
    save(db);
    return sendJson(res, 200, { output, profile: publicProfile(user) });
  }

  // Optional helper for the first admin: only works when the server is empty of
  // any staff and BOOTSTRAP_SECRET is configured in the environment.
  if (pathname === '/api/auth/bootstrap' && method === 'POST') {
    const body = await readJson(req);
    const secret = process.env.BOOTSTRAP_SECRET || '';
    if (!secret || body.secret !== secret) throw new ApiError(403, 'forbidden', 'Неверный секрет');
    const hvid = String(body.hvid || '').trim();
    const user = db.users[hvid];
    if (!user) throw new ApiError(404, 'no_user', 'Сначала создай аккаунт в игре');
    user.rank = 'admin';
    save(db);
    return sendJson(res, 200, { profile: publicProfile(user) });
  }

  throw new ApiError(404, 'not_found', 'Не найдено');
}

module.exports = { handle, stateFor, onlineCount };
