// Зачёты, защиты курсовых и консультации: разовые события на дату поверх обычных пар.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { examLessons, scheduleFor, typeTone } from '../public/core.js';
import { formatDay, formatWeek, formatExams } from '../worker/bot.js';

const data = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));
const at = (y, m, d, h = 8) => new Date(y, m - 1, d, h, 0);

test('в данных 314 событий у 44 групп двух факультетов', () => {
  const withExams = Object.entries(data.groups).filter(([, g]) => g.exams && g.exams.length);
  assert.equal(withExams.length, 44);
  assert.equal(withExams.reduce((sum, [, g]) => sum + g.exams.length, 0), 314);
  assert.equal(data.meta.total_exams, 314);
  for (const [name, group] of withExams) {
    assert.ok(['FEU', 'FKIF'].includes(group.faculty), name);
    for (const exam of group.exams) {
      assert.match(exam.date, /^2026-\d\d-\d\d$/, name);
      assert.match(exam.start, /^\d\d:\d\d$/, name);
      assert.ok(exam.subject.length > 3, name);
    }
  }
});

test('виды событий: зачёт, диф. зачёт, защита курсовой, консультация', () => {
  const types = new Set(Object.values(data.groups).flatMap((g) => (g.exams || []).map((e) => e.type)));
  for (const type of ['Зачёт', 'Диф. зачёт', 'Защита курсовой', 'Консультация']) assert.ok(types.has(type), type);
});

test('examLessons отдаёт события только этой даты, по времени, без номера пары и конца', () => {
  const lessons = examLessons(data.groups['Л-21'], '2026-11-09');
  assert.equal(lessons.length, 1);
  assert.equal(lessons[0].exam, true);
  assert.equal(lessons[0].pair, null);
  assert.equal(lessons[0].end, null);
  assert.equal(lessons[0].start, '14:40');
  assert.deepEqual(examLessons(data.groups['Л-21'], '2026-11-10'), []);
  assert.deepEqual(examLessons(data.groups['А-11'], '2026-11-09'), []);
});

test('зачёт не затирает обычные пары: они лежат отдельно и считаются как раньше', () => {
  const info = scheduleFor(data, 'Л-21', '2026-11-09', null);
  assert.equal(info.lessons.length, 3);
  assert.equal(info.exams.length, 1);
  assert.ok(info.lessons.every((lesson) => !lesson.exam && Number.isInteger(lesson.pair)));
});

test('виды занятий: зачёты получают свой тон, остальные не меняются', () => {
  for (const type of ['Зачёт', 'Диф. зачёт', 'Защита курсовой', 'Консультация']) assert.equal(typeTone(type), 'exam');
  assert.equal(typeTone('Лекция'), 'lecture');
  assert.equal(typeTone('Информационный час'), 'info');
  assert.equal(typeTone('Практика'), 'practice');
});

test('бот: в дне с зачётом обычные пары на месте, зачёт идёт после них со временем начала', () => {
  const text = formatDay(data, 'Л-21', '2026-11-09', '2026-11-09', null, at(2026, 11, 9));
  assert.match(text, /<b>1-я пара<\/b>/);
  assert.match(text, /<b>3-я пара<\/b>/);
  assert.match(text, /<b>Зачёт<\/b> • <code>14:40<\/code>\n📝 <b>Высшая математика<\/b>/);
  assert.ok(text.indexOf('3-я пара') < text.indexOf('Зачёт'), 'зачёт в 14:40 идёт после третьей пары');
});

test('бот: день, где только зачёт, не пишет «пар нет»', () => {
  const text = formatDay(data, 'Ф-11', '2026-12-26', '2026-12-26', null, at(2026, 12, 26));
  assert.doesNotMatch(text, /Пар на этот день нет/);
  assert.match(text, /📝/);
});

test('бот: неделя показывает зачёты строкой с 📝 и считает их отдельно', () => {
  const text = formatWeek(data, 'Л-21', '2026-11-09', null, []);
  assert.match(text, /• 📝 \(14:40\) <b>Зачёт<\/b>: Высшая математика/);
  assert.match(text, /зачётов и защит: 1/);
});

test('у групп без зачётов дни выглядят как раньше', () => {
  const text = formatDay(data, 'А-11', '2026-11-09', '2026-11-09', null, at(2026, 11, 9));
  assert.doesNotMatch(text, /📝/);
});

test('отдельный список зачётов группируется по датам и выводит предстоящие события', () => {
  const text = formatExams(data, 'А-11', '2026-11-16');
  assert.match(text, /Зачёты и защиты/);
  assert.match(text, /Группа: <b>А-11<\/b>/);
  assert.match(text, /2026|\d{2}\.\d{2}\.2026/);
  assert.doesNotMatch(text, /2026-11-1[0-5]/);
});

test('зачёт на воскресенье не скрывается подписью «выходной»', () => {
  const sundayData = {
    ...data,
    groups: {
      ...data.groups,
      'Тест-91': {
        ...data.groups['Л-21'],
        exams: [{ date: '2026-11-15', start: '12:30', subject: 'Проверочный зачёт', type: 'Зачёт' }],
      },
    },
  };
  const info = scheduleFor(sundayData, 'Тест-91', '2026-11-15', null);
  assert.equal(info.isWeekend, true);
  assert.equal(info.exams.length, 1);
  const message = formatDay(sundayData, 'Тест-91', '2026-11-15', '2026-11-16', null, at(2026, 11, 16));
  assert.match(message, /Проверочный зачёт/);
  assert.doesNotMatch(message, /Выходной — занятий нет/);
});