export const APP_VERSION = '1.0.0';

/**
 * Адрес игрового сервера.
 *
 * - Если клиент открыт с того же сервера (обычный веб-хостинг) — пустая строка,
 *   запросы идут на тот же origin.
 * - Для .apk / Capacitor укажи здесь адрес задеплоенного сервера, например
 *   'https://golda.example.com'.
 * - Можно переопределить без пересборки: ?server=https://... (сохранится).
 */
const PRODUCTION_API = '';

function resolveApiBase() {
  try {
    const params = new URLSearchParams(location.search);
    const fromQuery = params.get('server');
    if (fromQuery) {
      const clean = fromQuery.replace(/\/+$/, '');
      localStorage.setItem('golda.apiBase', clean);
      return clean;
    }
    const saved = localStorage.getItem('golda.apiBase');
    if (saved) return saved.replace(/\/+$/, '');
  } catch {
    /* localStorage may be unavailable */
  }

  if (PRODUCTION_API) return PRODUCTION_API.replace(/\/+$/, '');

  if (location.protocol === 'file:') return 'http://localhost:3000';
  if (location.protocol === 'capacitor:' || location.protocol === 'ionic:') return 'http://localhost:3000';
  return '';
}

export const CONFIG = {
  version: APP_VERSION,
  api: {
    base: resolveApiBase(),
    timeout: 12000,
    pollMs: 2500,
    heartbeatMs: 4000,
  },
  texts: {
    title: 'Голда Ран',
    subtitle: 'Голда, ТЦК и банка кумыса',
    watermark: 'created by : WorkSaturn17940',
    promoOffline: 'Нет соединения с сервером',
  },
  economy: {
    goldBarValue: 1,
    kumysCooldown: 1800,
    kumysDuration: 300,
    baseSpeed: 0.55,
    maxSpeed: 2.2,
    slideDuration: 32,
    gravity: -0.024,
    jumpPower: 0.42,
  },
  casino: {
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
  },
  // Заполняется с сервера (/api/config) при запуске.
  skins: [],
  packs: [],
  events: [],
  limits: {},
  ranks: {
    player: { label: 'Игрок', level: 0 },
    moderator: { label: 'Модератор', level: 1 },
    admin: { label: 'Админ', level: 2 },
  },
  features: {
    ota: true,
    casino: true,
    promo: true,
  },
};
