import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../worker/index.js';
import { handleUpdate } from '../worker/bot.js';

const scheduleText = await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8');
const scheduleData = JSON.parse(scheduleText);

function makeKv() {
  const map = new Map();
  return {
    async get(key) { return map.has(key) ? map.get(key) : null; },
    async put(key, value) { map.set(key, String(value)); },
    async list({ prefix = '', limit = 100 } = {}) {
      const keys = [...map.keys()].filter((k) => k.startsWith(prefix)).slice(0, limit).map((name) => ({ name }));
      return { keys };
    },
  };
}

function makeEnv(extra = {}) {
  return {
    TELEGRAM_BOT_TOKEN: 'test-token',
    WEBHOOK_SECRET: 'test-secret',
    FOUNDER_ID: '777001',
    BOT_KV: makeKv(),
    ASSETS: {
      async fetch() {
        return new Response(scheduleText, { headers: { 'content-type': 'application/json; charset=utf-8' } });
      },
    },
    ...extra,
  };
}

function mockTelegramFetch(calls) {
  const orig = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const body = init?.body ? JSON.parse(init.body) : {};
    calls.push({ url: String(url), body });
    return new Response(JSON.stringify({ ok: true, result: { message_id: 101 } }), {
      headers: { 'content-type': 'application/json' },
    });
  };
  return () => { globalThis.fetch = orig; };
}

test('GET /api/access reflects default closed, env default open, and KV toggle', async () => {
  const envClosed = makeEnv();
  const r1 = await worker.fetch(new Request('https://bot.example/api/access'), envClosed);
  assert.equal(r1.status, 200);
  assert.deepEqual(await r1.json(), { externalAccess: false });

  const envOpen = makeEnv({ ALLOW_EXTERNAL_WEB: 'true' });
  const r2 = await worker.fetch(new Request('https://bot.example/api/access'), envOpen);
  assert.deepEqual(await r2.json(), { externalAccess: true });

  await envOpen.BOT_KV.put('config:external_access', '0');
  const r3 = await worker.fetch(new Request('https://bot.example/api/access'), envOpen);
  assert.deepEqual(await r3.json(), { externalAccess: false });
});

test('when external access is open, schedule routes open with no-store while personal routes stay 401', async () => {
  const env = makeEnv({ ALLOW_EXTERNAL_WEB: '1' });

  const dataRes = await worker.fetch(new Request('https://bot.example/data/schedule.json'), env);
  assert.equal(dataRes.status, 200);
  assert.match(dataRes.headers.get('cache-control') || '', /no-store/);
  assert.equal((await dataRes.json()).meta.total_groups, 76);

  const groupsRes = await worker.fetch(new Request('https://bot.example/api/groups'), env);
  assert.equal(groupsRes.status, 200);
  assert.match(groupsRes.headers.get('cache-control') || '', /no-store/);

  const schedRes = await worker.fetch(new Request('https://bot.example/api/schedule?group=Р-11&date=2026-10-08'), env);
  assert.equal(schedRes.status, 200);
  assert.match(schedRes.headers.get('cache-control') || '', /no-store/);

  // Personal routes MUST stay strictly protected by Telegram signature
  assert.equal((await worker.fetch(new Request('https://bot.example/api/me/settings'), env)).status, 401);
  assert.equal((await worker.fetch(new Request('https://bot.example/api/me/overrides'), env)).status, 401);
  assert.equal(
    (await worker.fetch(new Request('https://bot.example/api/feedback', { method: 'POST', body: '{}' }), env)).status,
    401,
  );
});

test('founder can toggle external access via /web command and inline button; non-founders are blocked', async () => {
  const env = makeEnv();
  const calls = [];
  const restore = mockTelegramFetch(calls);
  const req = new Request('https://bot.example/telegram/webhook');

  try {
    // Non-founder blocked
    await handleUpdate(
      { message: { chat: { id: 999, type: 'private' }, from: { id: 999 }, text: '/web on' } },
      env, req, scheduleData,
    );
    assert.match(calls.at(-1).body.text, /только основателю/i);
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, false);

    // Founder in group chat blocked
    await handleUpdate(
      { message: { chat: { id: -100, type: 'supergroup' }, from: { id: 777001 }, text: '/web on' } },
      env, req, scheduleData,
    );
    assert.match(calls.at(-1).body.text, /только основателю/i);
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, false);

    // Founder opens in private chat
    await handleUpdate(
      { message: { chat: { id: 777001, type: 'private' }, from: { id: 777001 }, text: '/web on' } },
      env, req, scheduleData,
    );
    assert.match(calls.at(-1).body.text, /ОТКРЫТ/);
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, true);
    assert.equal((await worker.fetch(new Request('https://bot.example/data/schedule.json'), env)).status, 200);

    // Non-founder callback rejected
    await handleUpdate(
      { callback_query: { id: 'cb1', from: { id: 999 }, data: 'extaccess:off', message: { chat: { id: 777001, type: 'private' }, message_id: 101 } } },
      env, req, scheduleData,
    );
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, true);

    // Founder closes via inline callback
    await handleUpdate(
      { callback_query: { id: 'cb2', from: { id: 777001 }, data: 'extaccess:off', message: { chat: { id: 777001, type: 'private' }, message_id: 101 } } },
      env, req, scheduleData,
    );
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, false);
    assert.equal((await worker.fetch(new Request('https://bot.example/data/schedule.json'), env)).status, 401);
  } finally {
    restore();
  }
});

test('FEEDBACK_CHAT_ID works as private-chat fallback founder when FOUNDER_ID is unset', async () => {
  const env = makeEnv({ FOUNDER_ID: '', FEEDBACK_CHAT_ID: '555002' });
  const calls = [];
  const restore = mockTelegramFetch(calls);
  const req = new Request('https://bot.example/telegram/webhook');

  try {
    await handleUpdate(
      { message: { chat: { id: 555002, type: 'private' }, from: { id: 555002 }, text: '/web on' } },
      env, req, scheduleData,
    );
    assert.equal((await (await worker.fetch(new Request('https://bot.example/api/access'), env)).json()).externalAccess, true);
  } finally {
    restore();
  }
});
