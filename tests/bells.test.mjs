// Звонки: пары делятся на академические часы с 5-минутной переменой, шкала дня и текст для бота.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { dayTimeline, pairHours, timelineNow, timelineStatus, formatMinutes } from '../public/core.js';
import { formatCalls } from '../worker/bot.js';

const data = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));
const at = (h, m) => new Date(2026, 9, 8, h, m);

test('пара 09:00–10:35 делится на 09:00–09:45 и 09:50–10:35 с перемены 5 минут', () => {
  const [first, second] = pairHours({ pair: 1, start: '09:00', end: '10:35' });
  assert.deepEqual([first.start, first.end], ['09:00', '09:45']);
  assert.deepEqual([second.start, second.end], ['09:50', '10:35']);
});

test('каждая пара из расписания звонков укладывается в правило 45 + 5 + 45', () => {
  for (const call of data.calls) {
    assert.equal(pairHours(call).length, 2, `пара ${call.pair}`);
  }
});

test('пара с нестандартным временем остаётся одним отрезком, а не ломается', () => {
  assert.equal(pairHours({ pair: 9, start: '08:00', end: '08:50' }).length, 1);
});

test('шкала идёт по порядку: час, перемена, час, перерыв между парами', () => {
  const kinds = dayTimeline(data.calls.slice(0, 2)).slice(0, 5).map((s) => s.kind);
  assert.deepEqual(kinds, ['hour', 'short', 'hour', 'gap', 'hour']);
});

test('в середине перемены показывается перемена и сколько осталось', () => {
  const segs = dayTimeline(data.calls);
  assert.equal(timelineStatus(timelineNow(segs, at(9, 47))), 'Перемена 5 мин · осталось 3 мин');
});

test('во время часа показывается номер часа и остаток', () => {
  const segs = dayTimeline(data.calls);
  assert.equal(timelineStatus(timelineNow(segs, at(9, 20))), '1-й академический час идёт · осталось 25 мин');
  assert.equal(timelineStatus(timelineNow(segs, at(10, 0))), '2-й академический час идёт · осталось 35 мин');
});

test('прогресс дня растёт от 0 до 1 и после конца занятий показывает окончание', () => {
  const segs = dayTimeline(data.calls);
  assert.equal(timelineNow(segs, at(8, 0)).progress, 0);
  assert.ok(timelineNow(segs, at(14, 0)).progress > 0 && timelineNow(segs, at(14, 0)).progress < 1);
  assert.equal(timelineStatus(timelineNow(segs, at(21, 0))), 'Перемена 5 мин · осталось 5 мин');
  assert.equal(timelineStatus(timelineNow(segs, at(22, 0))), 'Занятия окончены');
});

test('formatMinutes выводит минуты и часы', () => {
  assert.equal(formatMinutes(25), '25 мин');
  assert.equal(formatMinutes(65), '1 ч 5 мин');
  assert.equal(formatMinutes(120), '2 ч');
});

test('бот: текст звонков содержит часы и перемену 5 минут, и ровно одна текущая пара', () => {
  const text = formatCalls(data, at(9, 47));
  assert.match(text, /1-й час <code>09:00 — 09:45<\/code>/);
  assert.match(text, /▶ перемена 5 мин/);
  assert.match(text, /2-й час <code>09:50 — 10:35<\/code>/);
  assert.equal((text.match(/🟢/g) || []).length, 1);
  assert.match(text, /Перемена 5 мин · осталось 3 мин/);
});

test('шкала группы: пропущенная пара даёт реальный перерыв, а не пустой час', () => {
  // группа имеет 1-ю и 3-ю пары, 2-й пары нет
  const groupDay = [
    { pair: 1, start: '09:00', end: '10:35' },
    { pair: 3, start: '12:55', end: '14:30' },
  ];
  const segs = dayTimeline(groupDay);
  const gap = segs.find((s) => s.kind === 'gap');
  assert.ok(gap, 'между парами группы должен быть перерыв');
  assert.equal(gap.start, '10:35');
  assert.equal(gap.end, '12:55');
  assert.equal(segs.filter((s) => s.kind === 'hour').length, 4);
});

import { formatDay } from '../worker/bot.js';

test('бот: дневное расписание группы содержит шкалу и статус текущего момента', () => {
  const text = formatDay(data, 'Р-11', '2026-10-15', '2026-10-15', null, new Date(2026, 9, 15, 10, 0));
  assert.match(text, /<code>[█▒░]+<\/code>/);
  assert.match(text, /▒/);
  assert.match(text, /2-й академический час идёт · осталось 35 мин/);
});

test('бот: в другой день шкала показывает время занятий без статуса «сейчас»', () => {
  const text = formatDay(data, 'Р-11', '2026-10-16', '2026-10-15', null, new Date(2026, 9, 15, 10, 0));
  assert.match(text, /<code>[█▒░]+<\/code>\n<i>\d\d:\d\d — \d\d:\d\d<\/i>/);
  assert.equal(/идёт|осталось/.test(text), false);
});