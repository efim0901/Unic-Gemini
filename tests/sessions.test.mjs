// Заочная сессия: занятия на конкретные даты, каждое со своим временем.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { findGroup, scheduleFor, sessionLessons } from '../public/core.js';
import { formatDay } from '../worker/bot.js';

const data = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));

test('в данных 32 заочные группы с расписаниями ФЭУ и ФКИФ', () => {
  const names = Object.keys(data.groups).filter((name) => data.groups[name].form === 'заочная');
  assert.equal(names.length, 32);
  for (const name of names) {
    assert.ok(['FEU', 'FKIF'].includes(data.groups[name].faculty), name);
    assert.ok(data.groups[name].sessions.length > 0, name);
  }
});

test('занятия сессии на дату идут по времени и нумеруются внутри дня', () => {
  const lessons = sessionLessons(data.groups['Р-21з'], '2026-10-09');
  assert.ok(lessons.length >= 4);
  assert.deepEqual(lessons.map((l) => l.pair), lessons.map((_, i) => i + 1));
  const starts = lessons.map((l) => l.start);
  assert.deepEqual(starts, [...starts].sort());
  assert.equal(lessons[0].start, '14:40');
});

test('группа без занятий в этот день: пустой список, а не ошибка', () => {
  assert.deepEqual(sessionLessons(data.groups['Р-21з'], '2026-10-11'), []);
});

test('расписание группы на дату сессии содержит её занятия с временем', () => {
  const info = scheduleFor(data, 'Р-21з', '2026-10-09');
  assert.equal(info.lessons[0].start, '14:40');
  assert.equal(info.lessons[0].end, '15:25');
  assert.ok(info.lessons.every((l) => l.session));
});

test('бот пишет «Сессия» вместо недели для заочной группы', () => {
  const text = formatDay(data, 'Р-21з', '2026-10-09', '2026-10-09', null, new Date(2026, 9, 9, 10, 0));
  assert.match(text, /Сессия/);
  assert.doesNotMatch(text, /Неделя над|Неделя под/);
});

test('дневные группы не меняются: у них нет занятий сессии', () => {
  assert.deepEqual(sessionLessons(data.groups['Р-11'], '2026-10-09'), []);
});

test('название заочной группы находится в любом написании: Р-21з, р-21з, Р-21З, Р21з', () => {
  for (const raw of ['Р-21з', 'р-21з', 'Р-21З', 'Р21з']) {
    assert.equal(findGroup(data, raw), 'Р-21з', raw);
  }
});