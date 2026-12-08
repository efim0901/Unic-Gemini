/**
 * Тесты Cloudflare Worker без деплоя: маршруты, защита данных, языки,
 * обращения и обработка апдейтов Telegram. Реальная сеть не используется.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import worker from '../worker/index.js';
import { deepLink, formatCalls, formatDay, formatWeek, handleUpdate } from '../worker/bot.js';
import { dataCheckString, verifyInitData } from '../worker/telegram-auth.js';

const scheduleJson = await readFile(
  new URL('../public/data/schedule.json', import.meta.url),
  'utf8',
);
const schedule = JSON.parse(scheduleJson);

const TOKEN = 'test-token';
const SECRET = 'test-secret';

/* Независимая реализация подписи Telegram - чтобы тест не повторял код модуля. */
const encoder = new TextEncoder();

async function hmacBytes(keyBytes, message) {
  const key = await crypto.subtle.importKey(
    'raw',
    keyBytes,
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}

const toHex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');

async function signInitData(fields, botToken = TOKEN) {
  const params = new URLSearchParams(fields);
  const secret = await hmacBytes(encoder.encode('WebAppData'), botToken);
  const checkString = [...params.entries()]
    .filter(([key]) => key !== 'hash')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
    .map(([key, value]) => `${key}=${value}`)
    .join('\n');
  params.set('hash', toHex(await hmacBytes(secret, checkString)));
  return params.toString();
}

function validInitData(userId = 42) {
  return signInitData({
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: 'AAExample',
    signature: 'telegram-ed25519-signature',
    user: JSON.stringify({ id: userId, first_name: 'Студент', username: 'student' }),
  });
}

function makeEnv(overrides = {}) {
  return {
    TELEGRAM_BOT_TOKEN: TOKEN,
    WEBHOOK_SECRET: SECRET,
    ASSETS: {
      async fetch(request) {
        const url = new URL(request.url);
        if (url.pathname === '/data/schedule.json') {
          return new Response(scheduleJson, { headers: { 'content-type': 'application/json' } });
        }
        if (url.pathname === '/index.html' || url.pathname === '/') {
          return new Response('<!doctype html><title>app</title>', {
            headers: { 'content-type': 'text/html' },
          });
        }
        return new Response('not found', { status: 404 });
      },
    },
    ...overrides,
  };
}

const get = (path, env = makeEnv(), headers = {}) =>
  worker.fetch(new Request(`https://bot.example${path}`, { headers }), env);

/** Запрос «из Telegram»: с валидной подписью Mini App. */
async function asTelegram(path, { method = 'GET', body, userId = 42, env = makeEnv() } = {}) {
  const headers = { 'x-telegram-init-data': await validInitData(userId) };
  if (body !== undefined) headers['content-type'] = 'application/json';
  return worker.fetch(
    new Request(`https://bot.example${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    env,
  );
}

// Здоровье и группы
test('GET /api/health отвечает состоянием базы', async () => {
  const body = await (await get('/api/health')).json();
  assert.equal(body.status, 'ok');
  assert.equal(body.groups, 76);
  assert.deepEqual(body.faculties.sort(), ['FEU', 'FKIF']);
});

test('GET /api/health показывает, подключено ли хранилище', async () => {
  const withoutKv = await (await get('/api/health')).json();
  assert.equal(withoutKv.storage, 'memory');
  const kv = { async get() { return null; }, async put() {}, async list() { return { keys: [] }; } };
  const response = await worker.fetch(new Request('https://bot.example/api/health'), makeEnv({ BOT_KV: kv }));
  assert.equal((await response.json()).storage, 'kv');
});

test('GET /api/groups отдаёт два факультета со списком групп', async () => {
  const body = await (await get('/api/groups')).json();
  assert.equal(body.faculties.length, 2);
  assert.ok(body.faculties.find((f) => f.code === 'FEU').groups.includes('П-31'));
});

// Открытый доступ к расписанию
test('/data/schedule.json отдаётся без подписи Telegram и не кэшируется публично', async () => {
  const response = await get('/data/schedule.json');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private/);
  assert.equal((await response.json()).meta.total_groups, 76);
});

test('/data/schedule.json отдаётся с валидной подписью и не кэшируется публично', async () => {
  const response = await asTelegram('/data/schedule.json');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /private/);
  assert.equal((await response.json()).meta.total_groups, 76);
});

test('подделанная подпись не пускает к личным настройкам', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/api/me/settings', {
      headers: { 'x-telegram-init-data': 'auth_date=1&user=%7B%22id%22%3A1%7D&hash=deadbeef' },
    }),
    makeEnv(),
  );
  assert.equal(response.status, 401);
  assert.equal((await response.json()).reason, 'bad_signature');
});

test('/api/schedule работает без подписи Telegram', async () => {
  const openNoTg = await get('/api/schedule?group=р-11&date=2026-10-08');
  assert.equal(openNoTg.status, 200);

  const open = await asTelegram('/api/schedule?group=р-11&date=2026-10-08');
  assert.equal(open.status, 200);
  const body = await open.json();
  assert.equal(body.group, 'Р-11');
  assert.equal(body.faculty.code, 'FKIF');
  assert.equal(body.weekType, 'под чертой');
  assert.ok(body.lessons.length > 0);
});

test('/api/schedule без группы берёт сегодняшнюю дату', async () => {
  const response = await asTelegram('/api/schedule?group=П-31');
  assert.match((await response.json()).date, /^\d{4}-\d{2}-\d{2}$/);
});

test('/api/schedule на несуществующую группу — 404 с подсказкой', async () => {
  const response = await asTelegram('/api/schedule?group=Б-11');
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, 'group_not_found');
});

test('/api/schedule учитывает выбранный язык', async () => {
  const noLang = await (await asTelegram('/api/schedule?group=Р-11&date=2026-09-15')).json();
  assert.ok(
    noLang.lessons.every((lesson) => !lesson.lang),
    'без выбора языка потоковых занятий быть не должно',
  );

  const withDe = await (
    await asTelegram('/api/schedule?group=Р-11&date=2026-09-15&lang=de')
  ).json();
  assert.ok(
    withDe.lessons.some((lesson) => lesson.lang === 'de'),
    'с выбранным немецким занятие потока появляется',
  );
});

test('неизвестный /api-путь — 404 в JSON, а не HTML', async () => {
  const response = await get('/api/unknown');
  assert.equal(response.status, 404);
  assert.match(response.headers.get('content-type'), /application\/json/);
});

test('API не отдаёт CORS-заголовки', async () => {
  assert.equal((await get('/api/health')).headers.get('access-control-allow-origin'), null);
});

// Настройки
test('POST /api/me/settings сохраняет группу и язык', async () => {
  const written = [];
  const env = makeEnv({
    BOT_KV: {
      async get() { return null; },
      async put(key, value) { written.push([key, value]); },
    },
  });

  const response = await asTelegram('/api/me/settings', {
    method: 'POST',
    env,
    userId: 555,
    body: { group: 'р-11', lang: 'de' },
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, group: 'Р-11', lang: 'de' });
  // записи статистики (stat:*) - отдельная задача, здесь проверяем только настройки
  assert.deepEqual(written.filter(([key]) => !key.startsWith('stat:')), [
    ['group:555', 'Р-11'],
    ['lang:555', 'de'],
  ]);
});

test('язык, которого нет у группы, не сохраняется', async () => {
  const env = makeEnv({ BOT_KV: { async get() { return null; }, async put() {} } });
  const response = await asTelegram('/api/me/settings', {
    method: 'POST',
    env,
    body: { group: 'П-31', lang: 'de' },
  });
  assert.deepEqual(await response.json(), { ok: true, group: 'П-31', lang: null });
});

test('POST /api/me/settings без подписи — 401', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/api/me/settings', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ group: 'Р-11' }),
    }),
    makeEnv(),
  );
  assert.equal(response.status, 401);
});

test('PUT /api/me/settings — 405', async () => {
  assert.equal((await asTelegram('/api/me/settings', { method: 'PUT' })).status, 405);
});

test('GET /api/me/settings без подписи — 401', async () => {
  const response = await worker.fetch(new Request('https://bot.example/api/me/settings'), makeEnv());
  assert.equal(response.status, 401);
});

test('GET /api/me/settings отдаёт сохранённые группу и язык', async () => {
  const store = new Map([['group:777', 'Р-11'], ['lang:777', 'de']]);
  const env = makeEnv({
    BOT_KV: {
      async get(key) { return store.get(key) ?? null; },
      async put(key, value) { store.set(key, value); },
      async list() { return { keys: [] }; },
    },
  });
  const response = await asTelegram('/api/me/settings', { userId: 777, env });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { group: 'Р-11', lang: 'de' });
});

test('GET /api/me/settings: если ничего не сохранено — пустые значения, а не ошибка', async () => {
  const response = await asTelegram('/api/me/settings', { userId: 778 });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { group: null, lang: null });
});

test('GET /api/me/settings: группа, которой больше нет в расписании, не возвращается', async () => {
  const store = new Map([['group:779', 'Ю-99'], ['lang:779', 'de']]);
  const env = makeEnv({
    BOT_KV: {
      async get(key) { return store.get(key) ?? null; },
      async put(key, value) { store.set(key, value); },
      async list() { return { keys: [] }; },
    },
  });
  const response = await asTelegram('/api/me/settings', { userId: 779, env });
  assert.deepEqual(await response.json(), { group: null, lang: null });
});

// Обратная связь
test('POST /api/feedback сохраняет обращение и не хранит id пользователя', async () => {
  const written = [];
  const env = makeEnv({
    BOT_KV: {
      async get() { return null; },
      async put(key, value) { written.push([key, value]); },
      async list() { return { keys: [] }; },
    },
  });

  const response = await asTelegram('/api/feedback', {
    method: 'POST',
    env,
    userId: 777,
    body: { text: 'В расписании П-31 в среду неверная аудитория', group: 'П-31', lang: null },
  });

  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.ok, true);

  const stored = written.find(([key]) => key.startsWith('feedback:'));
  assert.ok(stored, 'обращение записано в KV');
  const entry = JSON.parse(stored[1]);
  assert.match(entry.text, /неверная аудитория/);
  assert.equal(entry.source, 'app');
  assert.equal(entry.group, 'П-31');
  assert.ok(!JSON.stringify(entry).includes('777'), 'id пользователя не сохраняется');
  assert.match(entry.userKey, /^[0-9a-f]{12}$/);
});

test('слишком короткое обращение — 400', async () => {
  const env = makeEnv({ BOT_KV: { async get() { return null; }, async put() {}, async list() { return { keys: [] }; } } });
  const response = await asTelegram('/api/feedback', { method: 'POST', env, body: { text: 'ок' } });
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error, 'too_short');
});

test('тема обращения сохраняется, неизвестная тема отбрасывается', async () => {
  const written = [];
  const env = makeEnv({
    BOT_KV: {
      async get() { return null; },
      async put(key, value) { written.push([key, value]); },
      async list() { return { keys: [] }; },
    },
  });

  const known = await asTelegram('/api/feedback', {
    method: 'POST',
    env,
    userId: 601,
    body: { text: 'Предлагаю добавить виджет на экран', topic: 'idea' },
  });
  assert.equal(known.status, 200);
  assert.equal(JSON.parse(written.find(([key]) => key.startsWith('feedback:'))[1]).topic, 'idea');

  const unknown = await asTelegram('/api/feedback', {
    method: 'POST',
    env,
    userId: 602,
    body: { text: 'Проверка неизвестной темы', topic: 'hack' },
  });
  assert.equal(unknown.status, 200);
  assert.equal(JSON.parse(written.filter(([key]) => key.startsWith('feedback:')).at(-1)[1]).topic, null);
});

test('обращения без подписи Telegram не принимаются на /api/feedback, но работают через /api/web/feedback без секрета', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/api/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'спам без подписи' }),
    }),
    makeEnv(),
  );
  assert.equal(response.status, 401);

  const written = [];
  const webEnv = makeEnv({
    WEBHOOK_SECRET: '',
    TELEGRAM_BOT_TOKEN: '',
    BOT_KV: {
      async get() { return null; },
      async put(key, value) { written.push([key, value]); },
      async list() { return { keys: [] }; },
    },
  });
  const webRes = await worker.fetch(
    new Request('https://bot.example/api/web/feedback', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ text: 'Обращение из браузера без Telegram', topic: 'idea', group: 'Р-11' }),
    }),
    webEnv,
  );
  assert.equal(webRes.status, 200);
  const webBody = await webRes.json();
  assert.equal(webBody.ok, true);
  const stored = written.find(([key]) => key.startsWith('feedback:'));
  assert.ok(stored, 'обращение из браузера сохранено');
  assert.equal(JSON.parse(stored[1]).source, 'web-app');
});

test('лимит обращений в сутки соблюдается', async () => {
  let counter = '0';
  const env = makeEnv({
    BOT_KV: {
      async get(key) {
        return key.startsWith('fbcount:') ? counter : null;
      },
      async put(key, value) {
        if (key.startsWith('fbcount:')) counter = value;
      },
      async list() { return { keys: [] }; },
    },
  });

  for (let index = 0; index < 5; index += 1) {
    const response = await asTelegram('/api/feedback', {
      method: 'POST',
      env,
      body: { text: `обращение номер ${index + 1}` },
    });
    assert.equal(response.status, 200, `обращение ${index + 1} должно пройти`);
  }

  const blocked = await asTelegram('/api/feedback', {
    method: 'POST',
    env,
    body: { text: 'шестое обращение' },
  });
  assert.equal(blocked.status, 429);
});

test('GET /admin/feedback отдаёт список только по секрету', async () => {
  const items = [{ id: 'x', text: 'тест', createdAt: '2026-10-08T10:00:00.000Z' }];
  const env = makeEnv({
    BOT_KV: {
      async get() { return JSON.stringify(items[0]); },
      async put() {},
      async list() { return { keys: [{ name: 'feedback:x' }] }; },
    },
  });

  assert.equal((await get('/admin/feedback', env)).status, 401);
  assert.equal((await get('/admin/feedback?secret=wrong', env)).status, 401);

  const response = await get(`/admin/feedback?secret=${SECRET}`, env);
  assert.equal(response.status, 200);
  assert.equal((await response.json()).count, 1);
});

// Telegram
test('webhook без секрета — 401', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/telegram/webhook', { method: 'POST', body: '{}' }),
    makeEnv(),
  );
  assert.equal(response.status, 401);
});

test('webhook с GET — 405', async () => {
  assert.equal((await get('/telegram/webhook')).status, 405);
});

test('webhook без токена бота — 500', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/telegram/webhook', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': SECRET },
      body: JSON.stringify({ update_id: 1 }),
    }),
    makeEnv({ TELEGRAM_BOT_TOKEN: undefined }),
  );
  assert.equal(response.status, 500);
});

test('/telegram/setup требует секрет', async () => {
  assert.equal((await get('/telegram/setup')).status, 401);
  assert.equal((await get('/telegram/setup?secret=wrong')).status, 401);
});

test('подпись initData проверяется, подделка и протухание отклоняются', async () => {
  assert.equal(
    dataCheckString(new URLSearchParams('hash=ignored&signature=included&user=%7B%7D')),
    'signature=included\nuser={}',
  );

  const good = await validInitData(777);
  const verified = await verifyInitData(good, TOKEN);
  assert.equal(verified.ok, true);
  assert.equal(verified.user.id, 777);

  assert.equal((await verifyInitData(good, 'другой-токен')).reason, 'bad_signature');

  const tampered = new URLSearchParams(good);
  tampered.set('user', JSON.stringify({ id: 999 }));
  assert.equal((await verifyInitData(tampered.toString(), TOKEN)).reason, 'bad_signature');

  const expired = await signInitData({ auth_date: '1000000000', user: '{"id":1}' });
  assert.equal((await verifyInitData(expired, TOKEN)).reason, 'expired');

  assert.equal((await verifyInitData('', TOKEN)).reason, 'missing_input');
  assert.equal((await verifyInitData('user=%7B%7D', TOKEN)).reason, 'no_hash');
});

// Бот
function stubTelegram() {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ ok: true }));
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

function botEnv(group = null, lang = null) {
  return makeEnv({
    BOT_KV: {
      async get(key) {
        if (key.startsWith('group:')) return group;
        if (key.startsWith('lang:')) return lang;
        return null;
      },
      async put() {},
      async list() { return { keys: [] }; },
    },
  });
}

const update = (text, userId = 5) => ({
  message: { message_id: 1, chat: { id: userId }, from: { id: userId }, text },
});

test('«Сегодня» присылает расписание группы из KV', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('📅 Сегодня'),
      botEnv('Р-11', 'de'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );

    assert.equal(telegram.calls.length, 1);
    const [message] = telegram.calls;
    assert.match(message.text, /Группа Р-11/);
    assert.match(message.text, /Немецкий язык/);
    assert.match(message.text, /пара<\/b>/);
    assert.equal(message.parse_mode, 'HTML');
  } finally {
    telegram.restore();
  }
});

test('без выбранного языка занятий потока в ответе нет', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('📅 Сегодня'),
      botEnv('Р-11', null),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 8, 15, 12, 0), // вторник «над чертой»: немецкий только в потоке
    );
    assert.ok(!telegram.calls[0].text.includes('нем.яз'), 'немецкого в выдаче быть не должно');
  } finally {
    telegram.restore();
  }
});

test('с выбранным немецким занятие потока появляется', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('📅 Сегодня'),
      botEnv('Р-11', 'de'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 8, 15, 12, 0),
    );
    assert.match(telegram.calls[0].text, /нем\.яз|Немецкий язык/);
  } finally {
    telegram.restore();
  }
});

test('кнопка «Мой язык» показывает только языки группы', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('🌐 Мой язык'),
      botEnv('Р-11', null),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );
    const buttons = telegram.calls[0].reply_markup.inline_keyboard.flat().map((b) => b.text);
    assert.ok(buttons.some((text) => text.includes('Немецкий язык')));
    assert.ok(buttons.some((text) => text.includes('Не изучаю')));
    assert.ok(!buttons.some((text) => text.includes('Русский язык')), 'чужой язык не предлагаем');
  } finally {
    telegram.restore();
  }
});

test('обращение через бота сохраняется и не содержит id', async () => {
  const written = [];
  const telegram = stubTelegram();
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    telegram.calls.push(JSON.parse(init.body));
    return new Response(JSON.stringify({ ok: true }));
  };

  try {
    const env = makeEnv({
      BOT_KV: {
        async get(key) {
          if (key.startsWith('group:')) return 'П-31';
          if (key.startsWith('state:')) return 'feedback';
          return null;
        },
        async put(key, value) { written.push([key, value]); },
        async list() { return { keys: [] }; },
      },
    });

    await handleUpdate(
      update('На третьей паре в среду указана не та аудитория', 909),
      env,
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );

    const stored = written.find(([key]) => key.startsWith('feedback:'));
    assert.ok(stored, 'обращение записано');
    const entry = JSON.parse(stored[1]);
    assert.match(entry.text, /не та аудитория/);
    assert.equal(entry.source, 'bot');
    assert.ok(!JSON.stringify(entry).includes('909'), 'id пользователя не сохраняется');
    assert.match(telegram.calls.at(-1).text, /Спасибо/);
  } finally {
    globalThis.fetch = original;
  }
});

test('неизвестная группа в тексте — подсказка, а не падение', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('Б-11', 7),
      botEnv(),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );
    const answer = telegram.calls.find((payload) => payload.text);
    assert.match(answer.text, /не найдена/);
  } finally {
    telegram.restore();
  }
});

test('битый JSON в вебхуке не приводит к 500', async () => {
  const response = await worker.fetch(
    new Request('https://bot.example/telegram/webhook', {
      method: 'POST',
      headers: { 'x-telegram-bot-api-secret-token': SECRET },
      body: 'не json',
    }),
    makeEnv(),
  );
  assert.equal(response.status, 200);
});

// Формат и время
test('бот считает даты по переданным «минским» часам, а не по UTC', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('📆 Завтра'),
      botEnv('Р-11'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 23, 30),
    );
    assert.match(telegram.calls[0].text, /Пятница, 09\.10\.2026/);
  } finally {
    telegram.restore();
  }
});

test('формат дня и недели не зависит от локали ICU', () => {
  const day = formatDay(schedule, 'Р-11', '2026-09-14', '2026-09-14');
  assert.match(day, /Понедельник, 14\.09\.2026/);
  assert.match(day, /Неделя над чертой • Группа Р-11/);
  assert.match(day, /· сегодня/);

  assert.match(formatDay(schedule, 'Р-11', '2026-09-20', '2026-09-14'), /Выходной — занятий нет/);

  const week = formatWeek(schedule, 'Р-11', '2026-09-14');
  for (const name of ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота']) {
    assert.ok(week.includes(name), `в неделе нет ${name}`);
  }
  assert.ok(!week.includes('Воскресенье'), 'воскресенья в неделе быть не должно');
});

test('звонки отмечают текущую пару', () => {
  const text = formatCalls(schedule, new Date(2026, 9, 8, 11, 0));
  assert.match(text, /🟢 <b>2-я пара:<\/b>/);
  assert.equal((text.match(/🟢/g) || []).length, 1);
});

test('диплинк несёт группу, язык, дату и вид', () => {
  assert.equal(deepLink('https://x.example', {}), 'https://x.example/');
  assert.match(
    deepLink('https://x.example', { group: 'П-31', lang: 'de', date: '2026-10-08', view: 'week' }),
    /group=%D0%9F-31&lang=de&date=2026-10-08&view=week/,
  );
  assert.match(deepLink('https://x.example', { tab: 'feedback' }), /\?tab=feedback$/);
  assert.match(
    deepLink('https://x.example', { group: 'Р-11', tab: 'picker' }),
    /group=%D0%A0-11&tab=picker/,
  );
});

test('кнопка «Жалоба или идея» ведёт на форму в приложении', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('✉️ Жалоба или идея', 4),
      botEnv('П-31', 'de'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );
    const url = telegram.calls[0].reply_markup.inline_keyboard[0][0].web_app.url;
    assert.match(url, /tab=feedback/);
    assert.match(url, /group=%D0%9F-31/);
  } finally {
    telegram.restore();
  }
});

test('в главной клавиатуре нет web_app-кнопки: приложение открывается кнопкой меню и кнопками под сообщениями', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('/start', 9),
      botEnv('П-31', 'de'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );
    const buttons = telegram.calls[0].reply_markup.keyboard.flat();
    assert.equal(buttons.some((item) => item.web_app), false);
    assert.equal(buttons.some((item) => /Открыть расписание/.test(item.text)), false);
  } finally {
    telegram.restore();
  }
});

test('расписание дня приходит с кнопкой на эту дату', async () => {
  const telegram = stubTelegram();
  try {
    await handleUpdate(
      update('📅 Сегодня', 3),
      botEnv('Р-11'),
      new Request('https://bot.example/telegram/webhook'),
      schedule,
      new Date(2026, 9, 8, 12, 0),
    );
    const url = telegram.calls[0].reply_markup.inline_keyboard[0][0].web_app.url;
    assert.match(url, /group=%D0%A0-11/);
    assert.match(url, /date=2026-10-08/);
  } finally {
    telegram.restore();
  }
});

test('текст расписания не содержит сырых угловых скобок из данных', () => {
  for (const group of ['Р-11', 'П-31', 'И-11', 'Ф-21']) {
    const day = formatDay(schedule, group, '2026-09-15', '2026-09-15');
    const allowed = new Set(['<b>', '</b>', '<i>', '</i>', '<code>', '</code>']);
    for (const tag of day.match(/<\/?[a-z]+>/g) || []) {
      assert.ok(allowed.has(tag), `неожиданный тег ${tag} в группе ${group}`);
    }
  }
});

// Статика
test('неизвестный путь уходит в ASSETS с защитными заголовками', async () => {
  const response = await get('/index.html');
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('при недоступных данных API отвечает 503, а не падает', async () => {
  const { default: freshWorker } = await import('../worker/index.js?broken-assets');
  const env = makeEnv({
    ASSETS: { async fetch() { return new Response('boom', { status: 500 }); } },
  });
  const response = await freshWorker.fetch(new Request('https://bot.example/api/health'), env);
  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, 'schedule_unavailable');
});