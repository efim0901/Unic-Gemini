import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { teacherParts, teacherKeys, teacherKey, teacherDay, teacherRange, teacherStatus } from '../public/core.js';

const data = JSON.parse(readFileSync(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));
const names = (s) => teacherParts(s).filter((p) => p.key).map((p) => p.text);

test('разбор имён: звания и пометки остаются текстом, имена получают ключ', () => {
  assert.deepEqual(names('доц. Аксёнов А.Н.'), ['Аксёнов А.Н.']);
  assert.deepEqual(names('пр. Дежкунова Т.О., (англ.яз.) пр. Шверда О.В. (нем.яз.)'), ['Дежкунова Т.О.', 'Шверда О.В.']);
  assert.deepEqual(names('пр.-ст. .Адасенко А.И.'), ['Адасенко А.И.']);
  assert.deepEqual(names("ст.пр. Серикова С.А.,'пр.-ст. Пархутич В.А."), ['Серикова С.А.', 'Пархутич В.А.']);
  assert.deepEqual(names('доц. Гурская С.П. 1/яподгр.'), ['Гурская С.П.']);
  const text = 'доц. Аксёнов А.Н.';
  assert.equal(teacherParts(text).map((p) => p.text).join(''), text, 'склейка кусков даёт исходную строку');
});

test('ключ не зависит от ё/е, регистра и латинской C вместо кириллической', () => {
  assert.equal(teacherKey('Сон', 'C', 'Б'), teacherKey('Сон', 'С', 'Б'));
  assert.equal(teacherKey('Аксёнов', 'А', 'Н'), teacherKey('Аксенов', 'А', 'Н'));
  assert.deepEqual(teacherKeys('ст.пр. Сон C.Б., пр. Коваленко А.В.').length, 2);
});

test('каждая строка преподавателя в расписании даёт хотя бы одно имя', () => {
  const bad = new Set();
  const check = (lesson) => { if (lesson.teacher && !teacherKeys(lesson.teacher).length) bad.add(lesson.teacher); };
  for (const group of Object.values(data.groups)) {
    for (const week of Object.values(group.weeks)) for (const day of Object.values(week)) day.forEach(check);
    for (const key of ['sessions', 'curriculum', 'exams']) (group[key] || []).forEach(check);
  }
  assert.deepEqual([...bad], []);
});

test('занятия преподавателя на дату берутся из всех групп', () => {
  const key = teacherKey('Аксёнов', 'А', 'Н');
  const items = teacherDay(data, key, '2026-11-23'); // понедельник недели «над чертой»
  assert.ok(items.length >= 2, 'у Аксёнова в этот день минимум две пары');
  assert.ok(items.every((i) => i.groups.length >= 1));
  assert.ok(items.some((i) => i.groups.includes('Р-11') && i.subject === 'История белорусской государственности'));
  assert.deepEqual(items.map((i) => i.start), [...items.map((i) => i.start)].sort());
});

test('воскресенье пустое, диапазон на 7 дней даёт 7 записей', () => {
  const key = teacherKey('Аксёнов', 'А', 'Н');
  assert.equal(teacherDay(data, key, '2026-11-22').length, 0);
  const range = teacherRange(data, key, '2026-11-23', 7);
  assert.equal(range.length, 7);
  assert.equal(range[0].iso, '2026-11-23');
  assert.equal(range[6].iso, '2026-11-29');
});

test('неизвестный преподаватель — пустой результат без ошибок', () => {
  assert.deepEqual(teacherDay(data, 'несуществует нн', '2026-11-23'), []);
});

test('статус: идёт пара, следующая пара, пар больше нет', () => {
  const items = [
    { start: '09:00', end: '10:35', subject: 'A', room: '1-1', groups: ['Р-11'] },
    { start: '12:55', end: '14:30', subject: 'B', room: '2-2', groups: ['Р-11'] },
    { start: '15:00', end: null, subject: 'Зачёт', exam: true, groups: ['Р-11'] },
  ];
  const at = (h, m) => new Date(2026, 10, 23, h, m);
  assert.equal(teacherStatus(items, at(9, 30)).kind, 'now');
  assert.equal(teacherStatus(items, at(11, 0)).item.subject, 'B');
  assert.equal(teacherStatus(items, at(14, 45)).item.subject, 'Зачёт');
  assert.equal(teacherStatus(items, at(16, 0)), null);
});