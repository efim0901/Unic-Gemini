/**
 * Cloudflare Worker: Telegram-бот + Mini App + JSON API в одном деплое.
 *
 *   GET  /                       - мини-приложение (статика из ./public)
 *   GET  /data/schedule.json     - данные расписания
 *   GET  /api/health             - состояние базы и хранилища (storage: kv или memory)
 *   GET  /api/groups             - факультеты и группы (без расписания)
 *   GET  /api/schedule?group=&date=   - расписание группы на день
 *   GET  /api/me/settings        - сохранённые группа и язык пользователя
 *   POST /api/me/settings        - мини-приложение сообщает группу и язык
 *   POST /api/feedback           - жалоба или предложение из Telegram Mini App
 *   GET  /api/native/schedule    - публичная синхронизация нативного Android-приложения
 *   POST /api/native/feedback    - обратная связь из Android-приложения (лимит по хешу IP)
 *   GET  /admin/feedback?secret= - список обращений для автора проекта
 *   POST /telegram/webhook       - апдейты Telegram
 *   GET  /telegram/setup?secret= - регистрация вебхука (одноразово)
 *
 * Все данные расписания (/data/*, /api/groups, /api/schedule) доступны только
 * с действительной подписью Telegram Mini App (initData).
 *
 * Секреты задаются через `wrangler secret put`, в репозитории их нет.
 */

import { currentPair, facultyOf, findGroup, scheduleFor, toISODate } from '../public/core.js';
import { MAX_BODY_BYTES, sanitizeOverrides } from '../public/overrides.js';
import { FEEDBACK_TOPICS, handleUpdate, registerWebhook, submitFeedback } from './bot.js';
import { getExternalAccess, getOverrides, getSettings, listFeedback, saveGroup, saveLang, saveOverrides } from './store.js';
import { verifyInitData } from './telegram-auth.js';

/** Темы обращений, которые принимает API, - те же, что рисует мини-приложение. */
const FEEDBACK_TOPIC_CODES = new Set(FEEDBACK_TOPICS.map((topic) => topic.code));

/** Беларусь живёт на UTC+3 без перехода на летнее время. */
const MINSK_OFFSET_MS = 3 * 60 * 60 * 1000;

/** «Сейчас» в минском времени: core.js читает локальные поля Date. */
function minskNow() {
  return new Date(Date.now() + MINSK_OFFSET_MS);
}

const json = (payload, status = 200, cache = 'no-store') =>
  new Response(JSON.stringify(payload), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cache,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'no-referrer',
    },
  });

let dataPromise = null;

/** Расписание лежит статикой - читаем его через биндинг ASSETS и кэшируем в изоляте. */
function loadData(request, env) {
  if (!dataPromise) {
    dataPromise = (async () => {
      const url = new URL('/data/schedule.json', request.url);
      const response = await env.ASSETS.fetch(new Request(url.toString(), { method: 'GET' }));
      if (!response.ok) throw new Error(`schedule asset ${response.status}`);
      return response.json();
    })().catch((error) => {
      dataPromise = null;
      throw error;
    });
  }
  return dataPromise;
}

async function withData(request, env) {
  try {
    return { data: await loadData(request, env), error: null };
  } catch (error) {
    console.error('schedule data unavailable:', error?.message || 'unknown');
    return { data: null, error: json({ error: 'schedule_unavailable' }, 503) };
  }
}

// API
async function apiHealth(request, env) {
  const { data, error } = await withData(request, env);
  if (error) return error;
  return json(
    {
      status: 'ok',
      semester: data.meta?.semester,
      updatedAt: data.meta?.updated_at,
      faculties: data.faculties?.map((faculty) => faculty.code) || [],
      groups: data.meta?.total_groups ?? 0,
      lessons: data.meta?.total_lessons ?? 0,
      // kv: группа, язык и обращения сохраняются; memory: пропадают при смене изолята
      storage: env.BOT_KV ? 'kv' : 'memory',
    },
    200,
    'public, max-age=60',
  );
}

async function apiAccess(env) {
  const externalAccess = await getExternalAccess(env);
  return json({ externalAccess }, 200, 'no-store');
}

async function requireTelegram(request, env) {
  const auth = await telegramAuth(request, env);
  if (auth.ok) return { auth, external: false, response: null };
  if (await getExternalAccess(env)) {
    return { auth: null, external: true, response: null };
  }
  return {
    auth: null,
    external: false,
    response: json({ error: 'telegram_only', reason: auth.reason }, 401),
  };
}

async function apiGroups(request, env) {
  const access = await requireTelegram(request, env);
  if (access.response) return access.response;
  const { data, error } = await withData(request, env);
  if (error) return error;
  return json(
    {
      semester: data.meta?.semester,
      updatedAt: data.meta?.updated_at,
      faculties: (data.faculties || []).map((faculty) => ({
        code: faculty.code,
        short: faculty.short,
        name: faculty.name,
        groups: faculty.groups,
      })),
    },
    200,
    access.external ? 'no-store' : 'public, max-age=3600',
  );
}

async function apiSchedule(request, env, url) {
  const access = await requireTelegram(request, env);
  if (access.response) return access.response;
  const { data, error } = await withData(request, env);
  if (error) return error;

  const requested = url.searchParams.get('group');
  const group = findGroup(data, requested || '');
  if (!group) {
    return json(
      {
        error: 'group_not_found',
        hint: 'Укажите параметр group, например ?group=Р-11',
        examples: Object.keys(data.groups).slice(0, 6),
      },
      404,
    );
  }

  const raw = url.searchParams.get('date');
  const date = /^\d{4}-\d{2}-\d{2}$/.test(raw || '') ? raw : toISODate(minskNow());
  const lang = url.searchParams.get('lang');
  const info = scheduleFor(data, group, date, lang);
  const faculty = facultyOf(data, group);


  return json(
    {
      group,
      faculty: faculty ? { code: faculty.code, short: faculty.short, name: faculty.name } : null,
      date,
      weekType: info.weekType,
      isWeekend: info.isWeekend,
      lang: lang || null,
      lessons: info.lessons,
      exams: info.exams || [],
      calls: data.calls,
      runningPair: currentPair(data.calls, minskNow())?.pair ?? null,
      updatedAt: data.meta?.updated_at,
    },
    200,
    access.external ? 'no-store' : 'private, max-age=60',
  );
}

// Настройки пользователя
const INIT_DATA_HEADER = 'x-telegram-init-data';
/** Подпись Mini App живёт ограниченно; неделя - компромисс между безопасностью и удобством. */
const INIT_DATA_MAX_AGE = 7 * 24 * 60 * 60;

/** Проверяет, что запрос пришёл из Telegram: заголовок с подписанным initData. */
async function telegramAuth(request, env, maxAge = INIT_DATA_MAX_AGE) {
  if (!env.TELEGRAM_BOT_TOKEN) return { ok: false, reason: 'bot_token_missing' };
  const initData = request.headers.get(INIT_DATA_HEADER);
  if (!initData) return { ok: false, reason: 'missing_init_data' };
  return verifyInitData(initData, env.TELEGRAM_BOT_TOKEN, maxAge);
}

/**
 * Сохранённые группа и язык пользователя. Нужны приложению, если его локальное хранилище
 * пусто (Telegram его очистил или окно открыто без доступа к localStorage).
 */
async function apiGetMySettings(request, env) {
  const auth = await telegramAuth(request, env);
  if (!auth.ok) return json({ error: 'unauthorized', reason: auth.reason }, 401);
  const { data, error } = await withData(request, env);
  if (error) return error;
  const saved = await getSettings(env, auth.user.id);
  // группа могла исчезнуть из расписания: отдаём только существующую
  const group = saved.group ? findGroup(data, saved.group) : null;
  const available = group ? data.groups[group]?.languages || [] : [];
  const lang = group && saved.lang && available.includes(saved.lang) ? saved.lang : null;
  return json({ group, lang });
}

/**
 * Мини-приложение сообщает группу и язык, чтобы бот в чате показывал то же.
 * Личность подтверждается подписью initData, иначе настройки мог бы менять кто угодно.
 */
async function apiSetMySettings(request, env) {
  const auth = await telegramAuth(request, env);
  if (!auth.ok) return json({ error: 'unauthorized', reason: auth.reason }, 401);

  const { data, error } = await withData(request, env);
  if (error) return error;

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const group = findGroup(data, body?.group);
  if (!group) return json({ error: 'group_not_found' }, 404);

  const available = data.groups[group]?.languages || [];
  const lang = body?.lang && available.includes(body.lang) ? body.lang : null;

  await saveGroup(env, auth.user.id, group);
  await saveLang(env, auth.user.id, lang);
  return json({ ok: true, group, lang });
}


/** Личные правки расписания: подпись Telegram определяет единственного владельца данных. */
async function apiGetOverrides(request, env) {
  const auth = await telegramAuth(request, env);
  if (!auth.ok) return json({ error: 'unauthorized', reason: auth.reason }, 401);
  const stored = sanitizeOverrides(await getOverrides(env, auth.user.id));
  return json({ overrides: stored });
}

async function apiPutOverrides(request, env) {
  const auth = await telegramAuth(request, env);
  if (!auth.ok) return json({ error: 'unauthorized', reason: auth.reason }, 401);

  const declaredLength = Number(request.headers.get('content-length') || 0);
  if (declaredLength > MAX_BODY_BYTES) return json({ error: 'too_large' }, 413);
  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_BODY_BYTES) return json({ error: 'too_large' }, 413);

  let body;
  try { body = JSON.parse(text); }
  catch { return json({ error: 'bad_request' }, 400); }

  const incoming = sanitizeOverrides(body?.overrides);
  const now = Date.now();
  if (!incoming.updatedAt || incoming.updatedAt > now + 86_400_000) incoming.updatedAt = now;

  const stored = sanitizeOverrides(await getOverrides(env, auth.user.id));
  if (stored.updatedAt > incoming.updatedAt) return json({ error: 'stale', overrides: stored }, 409);

  await saveOverrides(env, auth.user.id, incoming);
  return json({ ok: true, overrides: incoming });
}

// Обратная связь
async function apiFeedback(request, env) {
  const auth = await telegramAuth(request, env);
  if (!auth.ok) return json({ error: 'unauthorized', reason: auth.reason }, 401);

  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const text = String(body?.text || '').trim();
  if (text.length < 5) return json({ error: 'too_short', min: 5 }, 400);
  if (text.length > 2000) return json({ error: 'too_long', max: 2000 }, 400);

  const result = await submitFeedback(env, {
    userId: auth.user.id,
    text,
    contact: body?.contact ? String(body.contact) : null,
    group: typeof body?.group === 'string' ? body.group.slice(0, 12) : null,
    lang: body?.lang || null,
    topic: FEEDBACK_TOPIC_CODES.has(body?.topic) ? body.topic : null,
    source: 'app',
    now: minskNow(),
  });

  if (!result.ok) return json(result, 429);
  return json({ ok: true, left: result.left });
}


/** Публичная синхронизация нативного приложения. Данные расписания не содержат персональных данных. */
async function apiNativeSchedule(request, env) {
  if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
  const { data, error } = await withData(request, env);
  if (error) return error;

  const rawUpdated = String(data.meta?.updated_at || 'unknown');
  const etag = `W/"${rawUpdated.replace(/\s+/g, '_')}"`;
  const headers = {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'public, max-age=300, stale-while-revalidate=600',
    'etag': etag,
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
  };

  const ifNoneMatch = request.headers.get('if-none-match');
  if (ifNoneMatch) {
    const tokens = ifNoneMatch.split(',').map((t) => t.trim());
    if (tokens.includes(etag) || tokens.includes(`"${rawUpdated.replace(/\s+/g, '_')}"`) || tokens.includes(`"${rawUpdated}"`) || tokens.includes('*')) {
      return new Response(null, { status: 304, headers });
    }
  }

  return new Response(JSON.stringify(data), {
    status: 200,
    headers,
  });
}

/** Обратная связь из нативного приложения: без Telegram, но с дневным лимитом по хешу IP. */
async function apiNativeFeedback(request, env) {
  if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
  if (!env.WEBHOOK_SECRET) return json({ error: 'feedback_unavailable' }, 503);

  const ip = request.headers.get('cf-connecting-ip');
  if (!ip) return json({ error: 'client_unavailable' }, 403);

  let body;
  try {
    const raw = await request.text();
    if (raw.length > 12_000) return json({ error: 'too_large' }, 413);
    body = JSON.parse(raw);
  } catch {
    return json({ error: 'bad_request' }, 400);
  }

  const text = String(body?.text || '').trim();
  if (text.length < 5) return json({ error: 'too_short', min: 5 }, 400);
  if (text.length > 2000) return json({ error: 'too_long', max: 2000 }, 400);
  const contact = body?.contact == null ? null : String(body.contact).trim();
  if (contact && contact.length > 120) return json({ error: 'contact_too_long', max: 120 }, 400);

  const result = await submitFeedback(env, {
    userId: `native:${ip}`,
    text,
    contact: contact || null,
    group: typeof body?.group === 'string' ? body.group.slice(0, 12) : null,
    lang: typeof body?.lang === 'string' ? body.lang.slice(0, 24) : null,
    topic: FEEDBACK_TOPIC_CODES.has(body?.topic) ? body.topic : null,
    source: 'native-app',
    now: minskNow(),
  });
  if (!result.ok) return json(result, 429);
  return json({ ok: true, left: result.left });
}

/** Список обращений - только по секрету, для автора проекта. */
async function adminFeedback(env, url) {
  if (!env.WEBHOOK_SECRET) return json({ error: 'webhook_secret_missing' }, 500);
  if (url.searchParams.get('secret') !== env.WEBHOOK_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }
  const limit = Math.min(Number(url.searchParams.get('limit') || 50) || 50, 200);
  const items = await listFeedback(env, limit);
  return json({ count: items.length, items });
}

// Telegram
async function telegramWebhook(request, env) {
  const secret = env.WEBHOOK_SECRET;
  if (secret && request.headers.get('x-telegram-bot-api-secret-token') !== secret) {
    return json({ error: 'unauthorized' }, 401);
  }
  if (!secret) console.warn('WEBHOOK_SECRET не задан — вебхук принимает любые запросы');

  if (!env.TELEGRAM_BOT_TOKEN) return json({ error: 'bot_token_missing' }, 500);

  const { data, error } = await withData(request, env);
  if (error) return error;

  let update;
  try {
    update = await request.json();
  } catch {
    return json({ ok: true }); // Telegram не должен повторять битый апдейт
  }

  await handleUpdate(update, env, request, data, minskNow());
  return json({ ok: true });
}

async function telegramSetup(request, env, url) {
  if (!env.WEBHOOK_SECRET) return json({ error: 'webhook_secret_missing' }, 500);
  if (url.searchParams.get('secret') !== env.WEBHOOK_SECRET) {
    return json({ error: 'unauthorized' }, 401);
  }
  if (!env.TELEGRAM_BOT_TOKEN) return json({ error: 'bot_token_missing' }, 500);

  const result = await registerWebhook(env, request);
  return json(result, result.ok ? 200 : 502);
}

// Точка входа
/** Данные расписания - только внутрь Telegram (ассеты сюда попадают через run_worker_first). */
/** Сильный ETag по содержимому: браузер проверяет файл и получает 304 без тела, если он не менялся. */
async function strongEtag(bytes) {
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  return `"${[...digest.slice(0, 12)].map((byte) => byte.toString(16).padStart(2, '0')).join('')}"`;
}

/** Сжимает тело gzip, если клиент его принимает; иначе отдаёт как есть. */
function gzipStream(bytes) {
  return new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'));
}

const COMPRESSIBLE_TYPE = /^(text\/|application\/(javascript|json|xml)|image\/svg\+xml)/;

/** Статика: текстовые файлы (js, css, html, svg) сжимаем gzip, если клиент принимает. */
async function serveStatic(request, env) {
  const gzipOk = request.method === 'GET' && acceptsGzip(request);
  // без заголовков клиента ассеты отдают несжатое тело, сжимаем его сами
  const asset = gzipOk
    ? await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }))
    : await env.ASSETS.fetch(request);

  const headers = new Headers(asset.headers);
  if (/^text\/html(?:;|$)/i.test(headers.get('content-type') || '')) {
    headers.set('cache-control', 'no-store, no-cache, must-revalidate');
  }
  headers.set('x-content-type-options', 'nosniff');
  headers.set('referrer-policy', 'no-referrer');
  headers.set('permissions-policy', 'geolocation=(), camera=(), microphone=()');

  const compressible = gzipOk && asset.ok && COMPRESSIBLE_TYPE.test(headers.get('content-type') || '');
  if (!compressible) return new Response(asset.body, { status: asset.status, headers });

  const bytes = new Uint8Array(await asset.arrayBuffer());
  headers.set('content-encoding', 'gzip');
  headers.set('vary', 'Accept-Encoding');
  headers.delete('content-length');
  // ETag сжатой версии отличается от несжатой: помечаем слабым
  const etag = headers.get('etag');
  if (etag && !etag.startsWith('W/')) headers.set('etag', `W/${etag}`);
  return new Response(gzipStream(bytes), { status: asset.status, headers });
}

/** Принимает ли клиент gzip (по заголовку Accept-Encoding). */
function acceptsGzip(request) {
  return /\bgzip\b/i.test(request.headers.get('accept-encoding') || '') && typeof CompressionStream === 'function';
}

async function protectedAsset(request, env) {
  const access = await requireTelegram(request, env);
  if (access.response) return access.response;
  // запрос к ассетам без заголовков клиента: получаем несжатое тело, сжимаем сами
  const asset = await env.ASSETS.fetch(new Request(request.url, { method: 'GET' }));
  const headers = new Headers({
    // no-transform: Cloudflare не перекодирует ответ (zstd/br), клиент получает простой JSON
    'cache-control': access.external
      ? 'no-store, must-revalidate, no-transform'
      : 'private, max-age=300, must-revalidate, no-transform',
    'x-content-type-options': 'nosniff',
    vary: 'Accept-Encoding',
  });
  const contentType = asset.headers.get('content-type');
  if (contentType) headers.set('content-type', contentType);
  if (!asset.ok) return new Response(asset.body, { status: asset.status, headers });

  const bytes = new Uint8Array(await asset.arrayBuffer());
  const etag = await strongEtag(bytes);
  headers.set('etag', etag);

  if (request.headers.get('if-none-match') === etag) {
    return new Response(null, { status: 304, headers });
  }

  // Без ручного gzip: сжатие для клиента делает Cloudflare (иначе тело сжимается дважды)
  return new Response(bytes, { status: 200, headers });
}


export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '') || '/';

    try {
      if (path === '/api/health') return await apiHealth(request, env);
      if (path === '/api/access') {
        if (request.method !== 'GET') return json({ error: 'method_not_allowed' }, 405);
        return await apiAccess(env);
      }
      if (path === '/api/groups') return await apiGroups(request, env);
      if (path === '/api/schedule') return await apiSchedule(request, env, url);
      if (path === '/api/native/schedule') return await apiNativeSchedule(request, env);
      if (path === '/api/native/feedback') return await apiNativeFeedback(request, env);

      if (path === '/api/me/settings') {
        if (request.method === 'GET') return await apiGetMySettings(request, env);
        if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
        return await apiSetMySettings(request, env);
      }

      if (path === '/api/me/overrides') {
        if (request.method === 'GET') return await apiGetOverrides(request, env);
        if (request.method !== 'PUT') return json({ error: 'method_not_allowed' }, 405);
        return await apiPutOverrides(request, env);
      }

      if (path === '/api/feedback') {
        if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
        return await apiFeedback(request, env);
      }

      if (path === '/admin/feedback') return await adminFeedback(env, url);

      if (path === '/telegram/webhook') {
        if (request.method !== 'POST') return json({ error: 'method_not_allowed' }, 405);
        return await telegramWebhook(request, env);
      }
      if (path === '/telegram/setup') return await telegramSetup(request, env, url);

      if (path.startsWith('/api/') || path.startsWith('/telegram/') || path.startsWith('/admin/')) {
        return json({ error: 'not_found' }, 404);
      }

      if (path.startsWith('/data/')) return await protectedAsset(request, env);

      return await serveStatic(request, env);
    } catch (error) {
      console.error('worker error:', error?.message || 'unknown');
      return json({ error: 'internal_error' }, 500);
    }
  },
};