import test from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { createScheduleWidgetData, scheduleWidgetHtml } from '../worker/widget.js';

const schedule = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));

test('HTML-виджет использует TelegramWidget и не обращается к сети', () => {
  const html = scheduleWidgetHtml();
  assert.match(html, /TelegramWidget/);
  assert.match(html, /chatDataChanged/);
  assert.match(html, /request\(action\)/);
  assert.doesNotMatch(html, /fetch\s*\(|XMLHttpRequest|https?:\/\//);
  assert.ok(Buffer.byteLength(html, 'utf8') <= 32768);
  assert.ok(deflateSync(Buffer.from(html, 'utf8'), { level: 9 }).length <= 4096);
});

test('данные виджета для Р-11 сохраняют исправленную пару 5 декабря', () => {
  const data = createScheduleWidgetData(schedule, 'Р-11', '2026-12-05', null, new Date('2026-12-05T09:00:00'));
  const state = JSON.parse(data);
  assert.equal(state.g, 'Р-11');
  assert.equal(state.d, '2026-12-05');
  assert.ok(state.l.some((lesson) =>
    lesson.p === 1 && lesson.s.includes('Социальная психология') &&
    lesson.t === 'Практика' && lesson.r === '1-22'
  ));
  assert.ok(Buffer.byteLength(data, 'utf8') <= 1024);
});

test('состояние виджета остаётся в лимите 1024 UTF-8 байта для длинных названий', () => {
  const huge = {
    meta: {}, calls: [],
    groups: { 'Т-99': {
      weeks: { 'над чертой': { '1': Array.from({ length: 20 }, (_, index) => ({
        pair: index + 1, start: '09:00', end: '10:35',
        subject: 'Очень длинное название дисциплины '.repeat(8),
        type: 'Практическое занятие', room: 'Очень длинная аудитория 1234567890',
        teacher: 'Преподаватель',
      })) } },
    } },
  };
  const data = createScheduleWidgetData(huge, 'Т-99', '2026-12-07', null, new Date('2026-12-07T09:00:00'));
  assert.ok(Buffer.byteLength(data, 'utf8') <= 1024);
});
