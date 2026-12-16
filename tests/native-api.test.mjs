/** Native Android API: public schedule sync and feedback rate limiting. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import worker from '../worker/index.js';

const scheduleText = await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8');
const schedule = JSON.parse(scheduleText);
const SECRET = 'native-test-secret';

function makeEnv(overrides = {}) {
  return {
    WEBHOOK_SECRET: SECRET,
    ASSETS: {
      async fetch(request) {
        if (new URL(request.url).pathname === '/data/schedule.json') {
          return new Response(scheduleText, { headers: { 'content-type': 'application/json' } });
        }
        return new Response('not found', { status: 404 });
      },
    },
    ...overrides,
  };
}

const request = (path, { method = 'GET', body, ip } = {}) => {
  const headers = {};
  if (body !== undefined) headers['content-type'] = 'application/json';
  if (ip) headers['cf-connecting-ip'] = ip;
  return new Request(`https://bot.example${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
};

test('native schedule endpoint returns the complete schedule without Telegram auth', async () => {
  const response = await worker.fetch(request('/api/native/schedule'), makeEnv());
  assert.equal(response.status, 200);
  assert.match(response.headers.get('cache-control'), /public/);
  const etag = response.headers.get('etag');
  assert.ok(etag, 'ETag должен присутствовать в заголовках');
  const body = await response.json();
  assert.equal(body.meta.total_groups, schedule.meta.total_groups);
  assert.equal(body.groups && Object.keys(body.groups).length, Object.keys(schedule.groups).length);

  const conditional = await worker.fetch(
    new Request('https://bot.example/api/native/schedule', {
      headers: { 'if-none-match': etag },
    }),
    makeEnv(),
  );
  assert.equal(conditional.status, 304);
  assert.equal(await conditional.text(), '');
});

test('native schedule endpoint is read-only', async () => {
  const response = await worker.fetch(request('/api/native/schedule', { method: 'POST' }), makeEnv());
  assert.equal(response.status, 405);
});

test('native feedback requires a platform client address', async () => {
  const response = await worker.fetch(
    request('/api/native/feedback', { method: 'POST', body: { text: 'Проверка отправки' } }),
    makeEnv(),
  );
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, 'client_unavailable');
});

test('native feedback validates message length and stores only a hashed client key', async () => {
  const records = new Map();
  const kv = {
    async get(key) { return records.get(key) ?? null; },
    async put(key, value) { records.set(key, value); },
    async list({ prefix }) { return { keys: [...records.keys()].filter((name) => name.startsWith(prefix)).map((name) => ({ name })) }; },
  };
  const env = makeEnv({ BOT_KV: kv });
  const ip = '203.0.113.47';

  const tooShort = await worker.fetch(
    request('/api/native/feedback', { method: 'POST', ip, body: { text: 'abc' } }),
    env,
  );
  assert.equal(tooShort.status, 400);
  assert.equal((await tooShort.json()).error, 'too_short');

  const sent = await worker.fetch(
    request('/api/native/feedback', {
      method: 'POST', ip,
      body: { text: 'Проверка формы обратной связи', topic: 'idea', group: 'П-31', lang: 'de', contact: 'student@example.org' },
    }),
    env,
  );
  assert.equal(sent.status, 200);
  assert.deepEqual(await sent.json(), { ok: true, left: 4 });

  for (let index = 0; index < 4; index += 1) {
    const next = await worker.fetch(
      request('/api/native/feedback', {
        method: 'POST', ip,
        body: { text: `Дополнительное обращение номер ${index + 1}`, topic: 'idea' },
      }),
      env,
    );
    assert.equal(next.status, 200);
  }
  const limited = await worker.fetch(
    request('/api/native/feedback', { method: 'POST', ip, body: { text: 'Шестое обращение' } }),
    env,
  );
  assert.equal(limited.status, 429);
  assert.equal((await limited.json()).error, 'too_many');

  const entries = [...records.entries()].filter(([key]) => key.startsWith('feedback:'));
  assert.equal(entries.length, 5);
  const stored = JSON.parse(entries[0][1]);
  assert.equal(stored.source, 'native-app');
  assert.equal(stored.topic, 'idea');
  assert.equal(stored.group, 'П-31');
  assert.equal(stored.contact, 'student@example.org');
  assert.equal(JSON.stringify(stored).includes(ip), false);
});
