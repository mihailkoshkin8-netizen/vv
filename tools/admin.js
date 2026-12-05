'use strict';

/**
 * Rank helper for the server owner.
 *
 *   node tools/admin.js              — list accounts
 *   node tools/admin.js 123456       — make 123456 an admin
 *   node tools/admin.js 123456 mod   — make 123456 a moderator
 *   node tools/admin.js 123456 player
 */

const { loadDb, saveDb } = require('../src/db');

const RANKS = { player: 'player', mod: 'moderator', moderator: 'moderator', admin: 'admin' };

const db = loadDb();
const [hvid, rawRank] = process.argv.slice(2);

if (!hvid) {
  const users = Object.values(db.users).sort((a, b) => b.lastSeen - a.lastSeen);
  if (!users.length) {
    console.log('Аккаунтов пока нет. Запусти игру, чтобы создать первый.');
    process.exit(0);
  }
  console.log('HVID    | Ранг      | Голда      | Последний вход');
  console.log('--------|-----------|------------|----------------');
  for (const user of users.slice(0, 50)) {
    console.log(
      `${user.hvid} | ${String(user.rank).padEnd(9)} | ${String(user.gold).padEnd(10)} | ${new Date(user.lastSeen).toLocaleString('ru-RU')}`,
    );
  }
  process.exit(0);
}

const user = db.users[hvid];
if (!user) {
  console.error(`Аккаунт ${hvid} не найден.`);
  process.exit(1);
}

const rank = RANKS[rawRank || 'admin'];
if (!rank) {
  console.error('Ранг: player, moderator (mod), admin');
  process.exit(1);
}

user.rank = rank;
saveDb(db);
console.log(`HVID ${hvid}: ранг ${rank}. Не забудь перезапустить сервер, если он запущен.`);
