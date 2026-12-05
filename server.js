'use strict';

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const { loadDb, saveDb } = require('./src/db');
const { sendJson, sendText, serveStatic } = require('./src/http');
const { ApiError } = require('./src/util');
const { handle } = require('./src/api');

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || '0.0.0.0';
const PUBLIC_DIR = path.join(__dirname, 'public');
const UPDATES_DIR = path.join(__dirname, 'updates');
const VENDOR_CACHE = path.join(__dirname, 'data', 'vendor-three.min.js');

const db = loadDb();
db.__save = () => saveDb(db);

const THREE_CDNS = [
  'https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js',
  'https://cdn.jsdelivr.net/npm/three@0.128.0/build/three.min.js',
  'https://unpkg.com/three@0.128.0/build/three.min.js',
];

let threeCache = null;
let threeFailedAt = 0;

async function getThree() {
  if (threeCache) return threeCache;
  if (Date.now() - threeFailedAt < 5 * 60000) return null;

  const localCandidates = [
    path.join(PUBLIC_DIR, 'vendor', 'three.min.js'),
    path.join(PUBLIC_DIR, 'assets', 'three.min.js'),
    VENDOR_CACHE,
  ];
  for (const file of localCandidates) {
    try {
      const buffer = fs.readFileSync(file);
      if (buffer.length > 100000) {
        threeCache = buffer;
        return buffer;
      }
    } catch { /* try next */ }
  }

  for (const url of THREE_CDNS) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) continue;
      const buffer = Buffer.from(await response.arrayBuffer());
      if (buffer.length < 100000) continue;
      threeCache = buffer;
      try {
        fs.mkdirSync(path.dirname(VENDOR_CACHE), { recursive: true });
        fs.writeFileSync(VENDOR_CACHE, buffer);
      } catch { /* cache is best-effort */ }
      console.log(`[vendor] three.js cached from ${url} (${buffer.length} bytes)`);
      return buffer;
    } catch (error) {
      console.warn(`[vendor] ${url} failed: ${error.message}`);
    }
  }
  threeFailedAt = Date.now();
  return null;
}

const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');

  const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);

  try {
    if (url.pathname.startsWith('/api/')) {
      await handle(req, res, url, db);
      return;
    }

    if (url.pathname === '/vendor/three.min.js' && (req.method === 'GET' || req.method === 'HEAD')) {
      const buffer = await getThree();
      if (!buffer) return sendText(res, 502, '3D engine is not available');
      res.writeHead(200, {
        'Content-Type': 'text/javascript; charset=utf-8',
        'Content-Length': buffer.length,
        'Cache-Control': 'public, max-age=86400',
      });
      return res.end(buffer);
    }

    if (url.pathname.startsWith('/updates/')) {
      const relative = url.pathname.slice('/updates/'.length);
      if (serveStatic(req, res, UPDATES_DIR, `/${relative}`)) return;
      return sendText(res, 404, 'Not found');
    }

    if (serveStatic(req, res, PUBLIC_DIR, url.pathname)) return;

    sendText(res, 404, 'Not found');
  } catch (error) {
    if (error instanceof ApiError) {
      const payload = { error: error.code, message: error.message, ...(error.extra || {}) };
      return sendJson(res, error.status, payload);
    }
    if (error && error.status === 413) return sendJson(res, 413, { error: 'too_large', message: error.message });
    if (error && error.status === 400) return sendJson(res, 400, { error: 'bad_request', message: error.message });
    console.error('[server] unhandled error:', error);
    if (!res.headersSent) sendJson(res, 500, { error: 'server_error', message: 'Внутренняя ошибка сервера' });
    else res.end();
  }
});

server.listen(PORT, HOST, () => {
  console.log(`[golda] server listening on http://${HOST}:${PORT}`);
  console.log(`[golda] public: ${PUBLIC_DIR}`);
  console.log(`[golda] data:   ${path.join(__dirname, 'data')}`);
});

function shutdown(signal) {
  console.log(`[golda] ${signal}, saving db...`);
  try { saveDb(db); } catch (error) { console.error('[golda] save failed', error); }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
