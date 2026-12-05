'use strict';

const fs = require('node:fs');
const path = require('node:path');

const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.join(__dirname, '..', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

function defaultDb() {
  return {
    version: 1,
    createdAt: Date.now(),
    users: {},
    sessions: {},
    events: [],
    announcements: [],
    meta: { version: '1.0.0', bootAt: Date.now() },
  };
}

function migrate(db) {
  const base = defaultDb();
  for (const key of Object.keys(base)) {
    if (db[key] === undefined) db[key] = base[key];
  }
  for (const user of Object.values(db.users || {})) {
    if (!Array.isArray(user.skins)) user.skins = ['default', 'golda'];
    if (!user.skin) user.skin = 'default';
    if (!Number.isFinite(user.gold)) user.gold = 0;
    if (!Number.isFinite(user.best)) user.best = 0;
    if (!Number.isFinite(user.kickSeq)) user.kickSeq = 0;
    if (!user.packs) user.packs = { day: '', daily: {}, week: '', weekly: {} };
    if (!Number.isFinite(user.bannedUntil)) user.bannedUntil = 0;
    if (typeof user.banReason !== 'string') user.banReason = '';
    if (!user.rank) user.rank = 'player';
  }
  return db;
}

function loadDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE)) {
    const db = defaultDb();
    saveDb(db);
    return db;
  }
  try {
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    return migrate(JSON.parse(raw));
  } catch (error) {
    const broken = `${DB_FILE}.broken-${Date.now()}`;
    try { fs.copyFileSync(DB_FILE, broken); } catch { /* ignore */ }
    console.error('[db] cannot read db.json, starting empty. Old file:', broken, error.message);
    const db = defaultDb();
    saveDb(db);
    return db;
  }
}

function saveDb(db) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2));
  fs.renameSync(tmp, DB_FILE);
}

module.exports = { loadDb, saveDb, DB_FILE, DATA_DIR };
