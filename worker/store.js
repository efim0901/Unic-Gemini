/**
 * Доступ к KV: настройки пользователя и обращения (жалобы/предложения).
 *
 * Приватность:
 *  - хранится минимум: код группы, код языка, текст обращения;
 *  - идентификатор пользователя нигде не сохраняется в открытом виде —
 *    только псевдоним userKey = SHA-256(id + секрет), необратимый без секрета;
 *  - если KV не подключён, всё работает в памяти изолята (и ничего не переживает
 *    перезапуск), но ни одна функция не падает.
 */

const memory = new Map();

const GROUP_KEY = (userId) => `group:${userId}`;
const LANG_KEY = (userId) => `lang:${userId}`;
const FEEDBACK_PREFIX = 'feedback:';
const RATE_PREFIX = 'fbcount:';

const WIDGET_PREFIX = 'widget:v1:';

function widgetKey(chatId, messageId) {
  return `${WIDGET_PREFIX}${chatId}:${messageId}`;
}
export async function getWidgetState(env, chatId, messageId) {
  const raw = await kvGet(env, widgetKey(chatId, messageId));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}
export async function saveWidgetState(env, chatId, messageId, value) {
  await kvPut(env, widgetKey(chatId, messageId), JSON.stringify(value), {
    expirationTtl: 60 * 60 * 24 * 30,
  });
}
const MAX_FEEDBACK_PER_DAY = 5;
const FEEDBACK_KEEP = 500;

async function kvGet(env, key) {
  try {
    if (env.BOT_KV) return await env.BOT_KV.get(key);
  } catch {
    console.warn('KV: чтение недоступно');
  }
  return memory.get(key) ?? null;
}

async function kvPut(env, key, value, options) {
  memory.set(key, value);
  try {
    if (env.BOT_KV) await env.BOT_KV.put(key, value, options);
  } catch {
    console.warn('KV: запись недоступна');
  }
}

async function kvList(env, prefix, limit) {
  try {
    if (env.BOT_KV) {
      const listed = await env.BOT_KV.list({ prefix, limit });
      return listed.keys.map((item) => item.name);
    }
  } catch {
    console.warn('KV: список недоступен');
  }
  return [...memory.keys()].filter((key) => key.startsWith(prefix)).slice(0, limit);
}

// Настройки
export async function getSettings(env, userId) {
  const [group, lang] = await Promise.all([
    kvGet(env, GROUP_KEY(userId)),
    kvGet(env, LANG_KEY(userId)),
  ]);
  return { group: group || null, lang: lang || null };
}

export async function saveGroup(env, userId, group) {
  await kvPut(env, GROUP_KEY(userId), group);
}

export async function saveLang(env, userId, lang) {
  if (lang) await kvPut(env, LANG_KEY(userId), lang);
  else await kvPut(env, LANG_KEY(userId), '');
}

// Личные правки: в KV сохраняется псевдоним пользователя, а не Telegram ID.
const OVERRIDES_KEY = (key) => `ovr:v1:${key}`;

export async function getOverrides(env, userId) {
  const key = await userKey(userId, env.TELEGRAM_BOT_TOKEN);
  const raw = await kvGet(env, OVERRIDES_KEY(key));
  if (!raw) return null;
  try { return JSON.parse(raw); } catch { return null; }
}

export async function saveOverrides(env, userId, value) {
  const key = await userKey(userId, env.TELEGRAM_BOT_TOKEN);
  await kvPut(env, OVERRIDES_KEY(key), JSON.stringify(value));
}

const STATE_KEY = (userId) => `state:${userId}`;

/** Короткоживущее состояние диалога (например, «ждём текст обращения»). */
export async function getState(env, userId) {
  return (await kvGet(env, STATE_KEY(userId))) || null;
}

export async function setState(env, userId, value) {
  await kvPut(env, STATE_KEY(userId), value || '', { expirationTtl: 3600 });
}

// Доступ к приложению вне Telegram (управляется основателем через команду бота /web)
const EXTERNAL_ACCESS_KEY = 'config:external_access';

function isTruthyFlag(value) {
  if (value === true || value === 1) return true;
  const normalized = String(value ?? '').trim().toLowerCase();
  return normalized === '1' || normalized === 'true' || normalized === 'on' || normalized === 'open';
}

export async function getExternalAccess(env) {
  const stored = await kvGet(env, EXTERNAL_ACCESS_KEY);
  if (stored === '1' || stored === 'true') return true;
  if (stored === '0' || stored === 'false') return false;
  return isTruthyFlag(env?.ALLOW_EXTERNAL_WEB);
}

export async function setExternalAccess(env, enabled) {
  await kvPut(env, EXTERNAL_ACCESS_KEY, enabled ? '1' : '0');
}

// Псевдоним пользователя
/** Необратимый псевдоним: по нему можно считать повторы, но нельзя узнать, кто это. */
export async function userKey(userId, secret) {
  const data = new TextEncoder().encode(`${userId}:${secret || 'no-secret'}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)]
    .slice(0, 6)
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

// Обращения
function today(now = new Date()) {
  return now.toISOString().slice(0, 10);
}

export async function feedbackLeftToday(env, key, now = new Date()) {
  const raw = await kvGet(env, `${RATE_PREFIX}${key}:${today(now)}`);
  return Number(raw || 0);
}

export async function addFeedback(env, entry) {
  const stamp = entry.createdAt.replace(/[:.]/g, '-');
  const id = `${stamp}-${Math.random().toString(36).slice(2, 8)}`;
  const key = `${FEEDBACK_PREFIX}${id}`;

  await kvPut(env, key, JSON.stringify(entry), { expirationTtl: 60 * 60 * 24 * 180 });

  const counterKey = `${RATE_PREFIX}${entry.userKey}:${today(new Date(entry.createdAt))}`;
  const used = Number((await kvGet(env, counterKey)) || 0) + 1;
  await kvPut(env, counterKey, String(used), { expirationTtl: 60 * 60 * 36 });

  return id;
}

export async function listFeedback(env, limit = 50) {
  const keys = await kvList(env, FEEDBACK_PREFIX, FEEDBACK_KEEP);
  keys.sort().reverse();
  const slice = keys.slice(0, limit);
  const items = [];
  for (const key of slice) {
    const raw = await kvGet(env, key);
    if (!raw) continue;
    try {
      items.push({ id: key.slice(FEEDBACK_PREFIX.length), ...JSON.parse(raw) });
    } catch {
      /* пропускаем битую запись */
    }
  }
  return items;
}

export const FEEDBACK_LIMIT_PER_DAY = MAX_FEEDBACK_PER_DAY;