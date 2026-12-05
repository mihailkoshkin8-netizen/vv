'use strict';

const { ApiError, parseDuration, tokenize, clampInt, sanitizeText } = require('./util');
const { RANKS, LIMITS } = require('./config');
const { startEvent, stopEvent, visibleEvents, pruneEvents } = require('./events');
const { DEFAULT_SKINS } = require('./accounts');

const MODERATOR_COMMANDS = new Set(['help', 'whoami', 'online', 'kick', 'ban', 'announcement', 'event', 'event_list']);

function findUser(db, raw) {
  const hvid = String(raw || '').trim();
  if (!/^\d{6}$/.test(hvid)) throw new ApiError(400, 'bad_hvid', 'HVID — это 6 цифр');
  const user = db.users[hvid];
  if (!user) throw new ApiError(404, 'no_user', `Игрок ${hvid} не найден`);
  return user;
}

function rankLevel(rank) {
  return RANKS[rank] ? RANKS[rank].level : 0;
}

function parseCurrency(raw) {
  const value = String(raw || 'gold').toLowerCase();
  if (['gold', 'голда', 'голд', 'coins', 'coin'].includes(value)) return 'gold';
  throw new ApiError(400, 'bad_currency', 'Пока поддерживается только валюта gold');
}

/** Accepts 1000, 1.000 and 1 000 000. */
function parseAmount(raw) {
  const spaced = String(raw == null ? '' : raw).replace(/\s/g, '');
  if (/^\d{1,3}(\.\d{3})+$/.test(spaced)) return Math.trunc(Number(spaced.replace(/\./g, '')));
  return Math.trunc(Number(spaced));
}

function helpText(actor) {
  const lines = [
    'Команды:',
    'help — этот список',
    'whoami — твой HVID и ранг',
    'online — сколько игроков онлайн',
    'kick <hvid> — выкинуть игрока (краш приложения)',
    'ban <hvid> <время> <причина> — бан (30m, 2h, 7d, perm)',
    'announcement "<текст>" — сообщение всем игрокам',
    'event start|stop <имя> <client|server> [hvid] [минуты]',
    'event list — активные эвенты',
  ];
  if (actor.rank === 'admin') {
    lines.push(
      'unban <hvid> — снять бан',
      'addvalue <hvid> <кол-во> gold — выдать голду',
      'removevalue <hvid> <кол-во> gold — забрать голду (можно в минус)',
      'cleanvalue <hvid> gold — обнулить валюту',
      'vipeaccount <hvid> — полный сброс аккаунта',
      'setrecord <hvid> <дистанция> — поставить рекорд',
      'cleanrecord <hvid> — обнулить рекорд',
      'setrank <hvid> <player|moderator|admin> — выдать ранг',
    );
  } else {
    lines.push('', 'Модератор: kick/ban только игроков, бан до 7 дней; эвент только себе, локально, 10 минут, 1 раз в день.');
  }
  return lines.join('\n');
}

function cmdBan(db, actor, args) {
  const target = findUser(db, args[0]);
  if (target.hvid === actor.hvid) throw new ApiError(400, 'bad_target', 'Себя банить нельзя');
  if (rankLevel(target.rank) > rankLevel(actor.rank) || target.rank === actor.rank) {
    throw new ApiError(403, 'forbidden', 'Нельзя банить равного или старшего по рангу');
  }
  const ms = parseDuration(args[1]);
  if (!ms) throw new ApiError(400, 'bad_time', 'Время: 30m, 2h, 7d, perm');
  if (actor.rank !== 'admin' && ms > LIMITS.moderatorBanDays * 86400000) {
    throw new ApiError(403, 'forbidden', 'Модератор может банить максимум на 7 дней');
  }
  const reason = sanitizeText(args.slice(2).join(' ') || 'без причины', 160);
  target.bannedUntil = Date.now() + ms;
  target.banReason = reason;
  target.kickSeq = (target.kickSeq | 0) + 1;
  return `Забанен ${target.hvid} до ${new Date(target.bannedUntil).toISOString()} (${reason})`;
}

function cmdKick(db, actor, args) {
  const target = findUser(db, args[0]);
  if (target.hvid === actor.hvid) throw new ApiError(400, 'bad_target', 'Себя кикать нельзя');
  if (rankLevel(target.rank) >= rankLevel(actor.rank)) {
    throw new ApiError(403, 'forbidden', 'Нельзя кикать равного или старшего по рангу');
  }
  target.kickSeq = (target.kickSeq | 0) + 1;
  return `Игрок ${target.hvid} выкинут`;
}

function cmdValue(db, actor, args, mode) {
  const target = findUser(db, args[0]);
  if (mode === 'clean') {
    parseCurrency(args[1]);
    target.gold = 0;
    return `Голда ${target.hvid} обнулена`;
  }
  const amount = parseAmount(args[1]);
  if (!Number.isFinite(amount) || amount <= 0) throw new ApiError(400, 'bad_amount', 'Количество должно быть больше 0');
  parseCurrency(args[2]);
  if (mode === 'add') target.gold = Math.trunc(target.gold) + amount;
  else target.gold = Math.trunc(target.gold) - amount;
  return `Голда ${target.hvid}: ${target.gold}`;
}

function cmdVipe(db, actor, args) {
  const target = findUser(db, args[0]);
  if (target.hvid === actor.hvid) throw new ApiError(400, 'bad_target', 'Свой аккаунт обнулять нельзя');
  if (target.rank === 'admin') {
    const admins = Object.values(db.users).filter((u) => u.rank === 'admin').length;
    if (admins <= 1) throw new ApiError(403, 'forbidden', 'Нельзя обнулить последнего админа');
  }
  target.gold = 0;
  target.best = 0;
  target.runs = 0;
  target.skins = [...DEFAULT_SKINS];
  target.skin = 'default';
  target.rank = 'player';
  target.bannedUntil = 0;
  target.banReason = '';
  target.packs = { day: '', daily: {}, week: '', weekly: {} };
  target.kickSeq = (target.kickSeq | 0) + 1;
  return `Аккаунт ${target.hvid} полностью сброшен`;
}

function cmdRecord(db, actor, args, clean) {
  const target = findUser(db, args[0]);
  if (clean) {
    target.best = 0;
    return `Рекорд ${target.hvid} обнулён`;
  }
  const value = parseAmount(args[1]);
  if (!Number.isFinite(value) || value < 0) throw new ApiError(400, 'bad_amount', 'Некорректная дистанция');
  target.best = value;
  return `Рекорд ${target.hvid}: ${value}`;
}

function cmdEvent(db, actor, args) {
  const action = String(args[0] || '').toLowerCase();
  if (action === 'list') {
    pruneEvents(db);
    const list = visibleEvents(db, actor);
    if (!list.length) return 'Активных эвентов нет';
    return list.map((e) => `${e.emoji} ${e.label} [${e.scope === 'global' ? 'весь сервер' : 'HVID ' + e.hvid}] до ${new Date(e.endsAt).toLocaleTimeString('ru-RU')}`).join('\n');
  }
  if (action !== 'start' && action !== 'stop') throw new ApiError(400, 'bad_event_action', 'event start|stop|list');

  const name = args[1];
  const rawScope = String(args[2] || '').toLowerCase();
  if (!['client', 'server'].includes(rawScope)) throw new ApiError(400, 'bad_scope', 'scope: client или server');
  const scope = rawScope === 'server' ? 'global' : 'local';

  let hvid = null;
  let minutes = null;
  if (scope === 'local') {
    if (args[3] && /^\d{6}$/.test(args[3])) hvid = args[3];
    else hvid = actor.hvid; // moderator (and admin) may target themselves implicitly
    if (args[4]) minutes = args[4];
  } else {
    if (args[3]) minutes = args[3];
  }

  if (action === 'stop') {
    const count = stopEvent(db, actor, { name, scope, hvid });
    return count ? 'Эвент остановлен' : 'Такой эвент не запущен';
  }
  const event = startEvent(db, actor, { name, scope, hvid, minutes });
  return `Эвент ${event.emoji} ${event.label} запущен ${event.scope === 'global' ? 'на весь сервер' : 'для ' + event.hvid} до ${new Date(event.endsAt).toLocaleTimeString('ru-RU')}`;
}

function cmdSetRank(db, actor, args) {
  const target = findUser(db, args[0]);
  const rank = String(args[1] || '').toLowerCase();
  if (!RANKS[rank]) throw new ApiError(400, 'bad_rank', 'Ранг: player, moderator, admin');
  if (target.hvid === actor.hvid) throw new ApiError(400, 'bad_target', 'Свой ранг менять нельзя');
  if (target.rank === 'admin' && rank !== 'admin') {
    const admins = Object.values(db.users).filter((u) => u.rank === 'admin').length;
    if (admins <= 1) throw new ApiError(403, 'forbidden', 'Нельзя снять последнего админа');
  }
  target.rank = rank;
  return `Ранг ${target.hvid}: ${RANKS[rank].label}`;
}

function execute(db, actor, line) {
  if (rankLevel(actor.rank) < 1) throw new ApiError(403, 'forbidden', 'Команды доступны только модераторам и админам');
  const tokens = tokenize(line);
  if (!tokens.length) throw new ApiError(400, 'empty', 'Пустая команда');
  const command = tokens[0].toLowerCase();
  const args = tokens.slice(1);

  if (actor.rank === 'moderator' && !MODERATOR_COMMANDS.has(command)) {
    throw new ApiError(403, 'forbidden', 'Эта команда доступна только админу');
  }

  switch (command) {
    case 'help':
      return helpText(actor);
    case 'whoami':
      return `HVID: ${actor.hvid}\nРанг: ${RANKS[actor.rank].label}\nГолда: ${actor.gold}`;
    case 'online': {
      const now = Date.now();
      const count = Object.values(db.users).filter((u) => now - (u.lastSeen || 0) < 5 * 60000).length;
      return `Онлайн: ${count}`;
    }
    case 'ban':
      return cmdBan(db, actor, args);
    case 'unban': {
      const target = findUser(db, args[0]);
      target.bannedUntil = 0;
      target.banReason = '';
      return `Бан ${target.hvid} снят`;
    }
    case 'kick':
      return cmdKick(db, actor, args);
    case 'addvalue':
      return cmdValue(db, actor, args, 'add');
    case 'removevalue':
      return cmdValue(db, actor, args, 'remove');
    case 'cleanvalue':
      return cmdValue(db, actor, args, 'clean');
    case 'vipeaccount':
      return cmdVipe(db, actor, args);
    case 'setrecord':
      return cmdRecord(db, actor, args, false);
    case 'cleanrecord':
      return cmdRecord(db, actor, args, true);
    case 'announcement': {
      const text = sanitizeText(args.join(' '), 240);
      if (!text) throw new ApiError(400, 'empty', 'Нужен текст объявления');
      db.announcements.push({ id: Date.now() + Math.floor(Math.random() * 1000), text, at: Date.now(), by: actor.hvid });
      if (db.announcements.length > 50) db.announcements = db.announcements.slice(-50);
      return 'Объявление отправлено всем игрокам';
    }
    case 'event':
      return cmdEvent(db, actor, args);
    case 'event_list': {
      pruneEvents(db);
      const list = visibleEvents(db, actor);
      return list.length ? list.map((e) => `${e.emoji} ${e.label} (${e.scope})`).join('\n') : 'Активных эвентов нет';
    }
    case 'setrank':
      return cmdSetRank(db, actor, args);
    default:
      throw new ApiError(400, 'unknown_command', `Неизвестная команда: ${command}`);
  }
}

module.exports = { execute, helpText, rankLevel };
