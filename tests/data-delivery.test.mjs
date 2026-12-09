/**
 * Доставка schedule.json: сжатие gzip, ETag и 304, кэш на стороне клиента.
 * Без сети: ассеты подменяются заглушкой.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import worker from '../worker/index.js';

const scheduleText = await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8');
const TOKEN = 'test-token';
const enc = new TextEncoder();

async function hmac(key, message) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, enc.encode(message)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');

async function initData(userId = 42) {
  const params = new URLSearchParams({
    auth_date: String(Math.floor(Date.now() / 1000)),
    user: JSON.stringify({ id: userId, first_name: 'Студент' }),
  });
  const secret = await hmac(enc.encode('WebAppData'), TOKEN);
  const check = [...params.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => `${k}=${v}`).join('\n');
  params.set('hash', hex(await hmac(secret, check)));
  return params.toString();
}

const env = {
  TELEGRAM_BOT_TOKEN: TOKEN,
  ASSETS: {
    async fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === '/data/schedule.json') {
        // имитируем ассет, который сам сжат: заглушка не должна подмешивать заголовки клиента
        if (request.headers.get('accept-encoding')) throw new Error('клиентские заголовки не должны уходить в ассеты');
        return new Response(scheduleText, { headers: { 'content-type': 'application/json' } });
      }
      return new Response('not found', { status: 404 });
    },
  },
};

const fetchData = async (headers = {}) =>
  worker.fetch(
    new Request('https://bot.example/data/schedule.json', {
      headers: { 'x-telegram-init-data': await initData(), ...headers },
    }),
    env,
  );

test('без gzip в Accept-Encoding отдаётся несжатый JSON с ETag', async () => {
  const res = await fetchData();
  assert.equal(res.status, 200);
  assert.equal(res.headers.get('content-encoding'), null);
  assert.match(res.headers.get('etag'), /^"[0-9a-f]{24}"$/);
  assert.equal((await res.json()).meta.total_groups, 76);
});

test('с Accept-Encoding: gzip Worker сохраняет исходный JSON, сжатие остаётся на стороне Cloudflare', async () => {
  const res = await fetchData({ 'accept-encoding': 'gzip, br' });
  assert.equal(res.headers.get('content-encoding'), null);
  assert.match(res.headers.get('vary'), /Accept-Encoding/);
  assert.equal(await res.text(), scheduleText);
});

test('с совпадающим If-None-Match возвращается 304 без тела', async () => {
  const first = await fetchData();
  const etag = first.headers.get('etag');
  const second = await fetchData({ 'if-none-match': etag });
  assert.equal(second.status, 304);
  assert.equal(second.headers.get('etag'), etag);
  assert.equal(await second.text(), '');
});

test('кэш на клиенте разрешён (private, с возрастом), публично не кэшируется', async () => {
  const res = await fetchData();
  assert.match(res.headers.get('cache-control'), /private/);
  assert.match(res.headers.get('cache-control'), /max-age=300/);
});

test('без подписи Telegram данные расписания тоже отдаются', async () => {
  const res = await worker.fetch(new Request('https://bot.example/data/schedule.json'), env);
  assert.equal(res.status, 200);
  assert.equal((await res.json()).meta.total_groups, 76);
});

test('статика: текст сжимается gzip, если клиент принимает', async () => {
  const html = '<!doctype html><title>app</title>' + 'x'.repeat(5000);
  const staticEnv = {
    TELEGRAM_BOT_TOKEN: TOKEN,
    ASSETS: {
      async fetch(request) {
        if (request.headers.get('accept-encoding')) throw new Error('заголовки клиента не должны уходить в ассеты');
        return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', etag: '"abc"' } });
      },
    },
  };
  const res = await worker.fetch(
    new Request('https://bot.example/index.html', { headers: { 'accept-encoding': 'gzip' } }),
    staticEnv,
  );
  assert.equal(res.headers.get('content-encoding'), 'gzip');
  assert.equal(res.headers.get('etag'), 'W/"abc"');
  assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
  const text = await new Response(new Response(res.body).body.pipeThrough(new DecompressionStream('gzip'))).text();
  assert.equal(text, html);
});

test('статика без gzip отдаётся как есть', async () => {
  const staticEnv = {
    TELEGRAM_BOT_TOKEN: TOKEN,
    ASSETS: { async fetch() { return new Response('body', { headers: { 'content-type': 'text/css' } }); } },
  };
  const res = await worker.fetch(new Request('https://bot.example/style.css'), staticEnv);
  assert.equal(res.headers.get('content-encoding'), null);
  assert.equal(await res.text(), 'body');
});