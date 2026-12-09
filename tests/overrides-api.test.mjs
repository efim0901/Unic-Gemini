
import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../worker/index.js';

const TOKEN = 'test-token';
const encoder = new TextEncoder();
async function hmac(keyBytes, message) {
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', key, encoder.encode(message)));
}
const hex = (bytes) => [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
async function initData(userId) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    query_id: 'AAExample',
    user: JSON.stringify({ id: userId, first_name: 'Student' }),
  });
  const secret = await hmac(encoder.encode('WebAppData'), TOKEN);
  const check = [...params.entries()].sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0).map(([k, v]) => k + '=' + v).join('\n');
  params.set('hash', hex(await hmac(secret, check)));
  return params.toString();
}
const kv = new Map();
const env = {
  TELEGRAM_BOT_TOKEN: TOKEN,
  BOT_KV: { get: async (key) => kv.get(key) || null, put: async (key, value) => { kv.set(key, value); } },
  ASSETS: { fetch: async () => new Response('', { status: 404 }) },
};
async function call(method, id, body) {
  const headers = { 'content-type': 'application/json' };
  if (id) headers['x-telegram-init-data'] = await initData(id);
  const payload = body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body);
  return worker.fetch(new Request('https://unic.example/api/me/overrides', { method, headers, body: payload }), env);
}
const item = {
  id: 'abc123xy', group: 'Р-11', kind: 'edit', scope: 'date', date: '2026-12-07',
  weekday: 1, weekType: 'над чертой', key: '2|м.а.|практика||', fields: { room: '3-27' },
};

test('API правок требует подписанные данные Telegram', async () => {
  assert.equal((await call('GET')).status, 401);
  assert.equal((await call('PUT', null, { overrides: { items: [item] } })).status, 401);
});

test('каждый пользователь получает только собственные правки', async () => {
  const put = await call('PUT', 1001, { overrides: { updatedAt: Date.now(), items: [item] } });
  assert.equal(put.status, 200);
  const mine = await (await call('GET', 1001)).json();
  const other = await (await call('GET', 2002)).json();
  assert.equal(mine.overrides.items.length, 1);
  assert.equal(other.overrides.items.length, 0);
});

test('сервер отклоняет старую версию и неправильные HTTP-методы', async () => {
  const now = Date.now();
  await call('PUT', 1003, { overrides: { updatedAt: now, items: [item] } });
  assert.equal((await call('PUT', 1003, { overrides: { updatedAt: now - 100, items: [] } })).status, 409);
  assert.equal((await call('POST', 1003, {})).status, 405);
});

test('сервер отклоняет повреждённый и слишком большой JSON', async () => {
  assert.equal((await call('PUT', 1004, 'broken')).status, 400);
  assert.equal((await call('PUT', 1004, 'x'.repeat(66 * 1024))).status, 413);
});
