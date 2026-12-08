// Кнопки меню во время ввода обращения не должны уходить как текст обращения.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { handleUpdate, BTN } from '../worker/bot.js';

const schedule = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));

function fakeTelegram() {
  const calls = [];
  const original = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    calls.push({ method: String(url).split('/').pop(), body: JSON.parse(init.body) });
    return new Response(JSON.stringify({ ok: true }));
  };
  return { calls, restore: () => { globalThis.fetch = original; } };
}

/** KV: в режиме обращения, группа П-31. Пишем в лог, чтобы проверить сброс состояния. */
function kvWithState(state, group = 'П-31') {
  const puts = [];
  const kv = {
    async get(key) {
      if (key.includes('state')) return state;
      if (key.includes('group')) return group;
      if (key.includes('lang')) return 'de';
      return null;
    },
    async put(key, value) { puts.push({ key, value }); },
    async list() { return { keys: [] }; },
  };
  return { kv, puts };
}

const update = (text, userId = 21) => ({ message: { message_id: 1, chat: { id: userId }, from: { id: userId }, text } });

test('в режиме обращения кнопка «Неделя» не отправляется как обращение и выполняет своё действие', async () => {
  const telegram = fakeTelegram();
  const { kv, puts } = kvWithState('feedback:other');
  try {
    await handleUpdate(update(BTN.week), { TELEGRAM_BOT_TOKEN: 't', BOT_KV: kv }, new Request('https://bot.example/tg'), schedule, new Date(2026, 9, 13, 12));
    const texts = telegram.calls.map((c) => c.body.text || '').join('\n');
    assert.equal(texts.includes('Спасибо'), false, 'обращение не должно быть отправлено');
    assert.equal(texts.includes('Новое обращение'), false);
    assert.ok(telegram.calls.length >= 1, 'кнопка должна сработать');
    assert.ok(puts.some((p) => p.key.includes('state') && p.value === ''), 'режим обращения должен сброситься');
  } finally {
    telegram.restore();
  }
});

test('в режиме обращения обычный текст по-прежнему уходит в обращение', async () => {
  const telegram = fakeTelegram();
  const { kv } = kvWithState('feedback:other');
  try {
    await handleUpdate(update('Хочу больше аудиторий'), { TELEGRAM_BOT_TOKEN: 't', BOT_KV: kv, FEEDBACK_KV: kv }, new Request('https://bot.example/tg'), schedule, new Date(2026, 9, 13, 12));
    const texts = telegram.calls.map((c) => c.body.text || '').join('\n');
    assert.match(texts, /Спасибо/);
  } finally {
    telegram.restore();
  }
});


test('главное меню содержит отдельную кнопку зачётов, но не содержит старые кнопки правок', async () => {
  const telegram = fakeTelegram();
  const { kv } = kvWithState(null, 'А-11');
  try {
    await handleUpdate(update('/start'), { TELEGRAM_BOT_TOKEN: 't', BOT_KV: kv }, new Request('https://bot.example/tg'), schedule, new Date(2026, 10, 16, 12));
    const markup = telegram.calls[0]?.body?.reply_markup;
    const labels = markup?.keyboard?.flat().map((item) => item.text) || [];
    assert.ok(labels.includes(BTN.exams), 'кнопка зачётов должна быть в главном меню');
    assert.ok(labels.includes(BTN.today));
    assert.ok(labels.includes(BTN.feedback));
    assert.equal(labels.some((label) => /правк|старост|гайд/i.test(label)), false);
  } finally {
    telegram.restore();
  }
});

test('кнопка «Зачёты» присылает отдельный список и открывает нужную вкладку Mini App', async () => {
  const telegram = fakeTelegram();
  const { kv } = kvWithState(null, 'А-11');
  try {
    await handleUpdate(update(BTN.exams), { TELEGRAM_BOT_TOKEN: 't', BOT_KV: kv }, new Request('https://bot.example/tg'), schedule, new Date(2026, 10, 16, 12));
    const message = telegram.calls.find((call) => call.method === 'sendMessage');
    assert.match(message.body.text, /Зачёты и защиты/);
    assert.match(message.body.text, /Иностранный язык/);
    const url = message.body.reply_markup.inline_keyboard[0][0].web_app.url;
    assert.match(url, /tab=exams/);
    assert.match(url, /group=%D0%90-11/);
  } finally {
    telegram.restore();
  }
});