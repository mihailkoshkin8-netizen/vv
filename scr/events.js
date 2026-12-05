'use strict';

const { ApiError, todayKey, randomId, clampInt } = require('./util');
const { LIMITS, normalizeEventName } = require('./config');

function pruneEvents(db, now = Date.now()) {
  const before = db.events.length;
  db.events = db.events.filter((event) => event.endsAt > now);
  return db.events.length !== before;
}

function visibleEvents(db, user, now = Date.now()) {
  pruneEvents(db, now);
  return db.events.filter((event) => {
    if (event.endsAt <= now) return false;
    if (event.scope === 'global') return true;
    return event.hvid === user.hvid;
  });
}

function modifiers(db, user, now = Date.now()) {
  const active = visibleEvents(db, user, now);
  let gold = 1;
  let luck = 1;
  let snow = false;
  let immunity = false;
  for (const event of active) {
    if (event.kind === 'gold') gold = Math.max(gold, event.mult);
    if (event.kind === 'luck') luck = Math.max(luck, event.mult);
    if (event.kind === 'snow') snow = true;
    if (event.kind === 'immunity') immunity = true;
  }
  return { gold, luck, snow, immunity, active };
}

function startEvent(db, actor, params) {
  const def = normalizeEventName(params.name);
  if (!def) throw new ApiError(400, 'bad_event', `Неизвестный эвент: ${params.name}`);

  const scope = params.scope === 'global' || params.scope === 'server' ? 'global' : 'local';
  let targetHvid = null;

  if (scope === 'local') {
    targetHvid = String(params.hvid || '').trim();
    if (!targetHvid) throw new ApiError(400, 'bad_hvid', 'Для локального эвента нужен HVID');
    if (!db.users[targetHvid]) throw new ApiError(404, 'no_user', 'Игрок с таким HVID не найден');
  }

  let minutes;
  if (actor.rank === 'admin') {
    minutes = clampInt(params.minutes, 1, LIMITS.adminEventMaxMinutes, 30);
  } else if (actor.rank === 'moderator') {
    if (scope !== 'local') throw new ApiError(403, 'forbidden', 'Модератор может запускать эвент только локально');
    if (targetHvid !== actor.hvid) throw new ApiError(403, 'forbidden', 'Модератор может запускать эвент только себе');
    minutes = LIMITS.moderatorEventMinutes;
    const day = todayKey();
    if (actor.eventDay === day) {
      throw new ApiError(429, 'event_daily_limit', 'Модератор может запускать эвент только 1 раз в день');
    }
    actor.eventDay = day;
  } else {
    throw new ApiError(403, 'forbidden', 'Недостаточно прав');
  }

  const now = Date.now();
  const endsAt = now + minutes * 60000;

  // Replace an already running event of the same kind/scope/target.
  db.events = db.events.filter((event) => {
    if (event.name !== def.id) return true;
    if (event.scope !== scope) return true;
    if (scope === 'local' && event.hvid !== targetHvid) return true;
    return false;
  });

  const event = {
    id: randomId(6),
    name: def.id,
    kind: def.kind,
    mult: def.mult,
    label: def.name,
    emoji: def.emoji,
    scope,
    hvid: targetHvid,
    startedAt: now,
    endsAt,
    minutes,
    startedBy: actor.hvid,
  };
  db.events.push(event);
  return event;
}

function stopEvent(db, actor, params) {
  const def = normalizeEventName(params.name);
  if (!def) throw new ApiError(400, 'bad_event', `Неизвестный эвент: ${params.name}`);
  const scope = params.scope === 'global' || params.scope === 'server' ? 'global' : 'local';
  const targetHvid = scope === 'local' ? String(params.hvid || '').trim() : null;

  if (actor.rank !== 'admin') {
    if (scope !== 'local' || targetHvid !== actor.hvid) {
      throw new ApiError(403, 'forbidden', 'Модератор может останавливать только свои локальные эвенты');
    }
  }

  const before = db.events.length;
  db.events = db.events.filter((event) => {
    if (event.name !== def.id) return true;
    if (event.scope !== scope) return true;
    if (scope === 'local' && event.hvid !== targetHvid) return true;
    return false;
  });
  return before - db.events.length;
}

module.exports = { pruneEvents, visibleEvents, modifiers, startEvent, stopEvent };
