
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyOverrides, cleanFields, emptyOverrides, exportOverridesJson, importOverridesJson,
  lessonKey, localOverridesStorageKey, removeOverride, sanitizeItem, sanitizeOverrides, upsertOverride,
} from '../public/overrides.js';

const lesson = { pair: 2, start: '10:50', end: '12:25', subject: 'Математический анализ', type: 'Практика', room: '1-13', teacher: 'Преподаватель' };
const context = { iso: '2026-12-07', weekday: 1, weekType: 'над чертой' };
const key = lessonKey(lesson);
const change = (extra = {}) => ({
  id: 'abc123xy', group: 'Р-11', kind: 'edit', scope: 'date', date: context.iso,
  weekday: 1, weekType: 'над чертой', key, fields: { room: '3-27' }, ...extra,
});

test('правка накладывается только на свою пару и не меняет исходный объект', () => {
  const result = applyOverrides([lesson], context, { items: [sanitizeItem(change())] }, 'Р-11');
  assert.equal(result[0].room, '3-27');
  assert.equal(result[0].edited, true);
  assert.equal(lesson.room, '1-13');
});

test('скрытие и добавление работают отдельно от исходного расписания', () => {
  const hidden = sanitizeItem(change({ kind: 'hide', fields: {} }));
  assert.equal(applyOverrides([lesson], context, { items: [hidden] }, 'Р-11').length, 0);
  const added = sanitizeItem({ id: 'mylesson1', group: 'Р-11', kind: 'add', scope: 'date', date: context.iso,
    weekday: 1, fields: { subject: 'Своя пара', start: '14:00', end: '15:00' } });
  const result = applyOverrides([lesson], context, { items: [added] }, 'Р-11');
  assert.equal(result.length, 2);
  assert.equal(result[1].custom, true);
});

test('перенос времени сохраняет хронологический порядок', () => {
  const edited = sanitizeItem(change({ fields: { start: '15:00', end: '16:00' } }));
  const result = applyOverrides([lesson], context, { items: [edited] }, 'Р-11');
  assert.equal(result[0].start, '15:00');
});

test('область действия: конкретная дата сильнее недели и повторяющегося дня', () => {
  const weekday = sanitizeItem(change({ id: 'week0001', scope: 'weekday', fields: { room: 'W' } }));
  const series = sanitizeItem(change({ id: 'series001', scope: 'series', fields: { room: 'S' } }));
  const date = sanitizeItem(change({ id: 'date0001', scope: 'date', fields: { room: 'D' } }));
  assert.equal(applyOverrides([lesson], context, { items: [weekday, series, date] }, 'Р-11')[0].room, 'D');
  assert.equal(applyOverrides([lesson], { ...context, weekType: 'под чертой' }, { items: [series] }, 'Р-11')[0].room, '1-13');
});

test('правки другой группы не применяются', () => {
  const foreign = sanitizeItem(change({ group: 'Э-21' }));
  assert.equal(applyOverrides([lesson], context, { items: [foreign] }, 'Р-11')[0].room, '1-13');
});

test('сброс и повторное сохранение заменяют предыдущую правку', () => {
  const first = sanitizeItem(change());
  const second = sanitizeItem(change({ id: 'another1', fields: { room: '4-12' } }));
  const updated = upsertOverride(upsertOverride(emptyOverrides(), first), second);
  assert.equal(updated.items.length, 1);
  assert.equal(updated.items[0].fields.room, '4-12');
  assert.equal(removeOverride(updated, updated.items[0].id).items.length, 0);
});

test('проверка полей отклоняет неправильное время и длину текста', () => {
  assert.ok(cleanFields({ start: '9:00' }).error);
  assert.ok(cleanFields({ start: '12:00', end: '10:00' }).error);
  assert.ok(cleanFields({ subject: 'x'.repeat(121) }).error);
});

test('локальный кэш разделён по Telegram-пользователям', () => {
  const one = localOverridesStorageKey('user=%7B%22id%22%3A1001%7D');
  const two = localOverridesStorageKey('user=%7B%22id%22%3A2002%7D');
  assert.ok(one);
  assert.notEqual(one, two);
  assert.equal(localOverridesStorageKey(''), null);
});

test('повреждённые записи не проходят проверку', () => {
  assert.equal(sanitizeItem(null), null);
  assert.equal(sanitizeItem(change({ id: '<script>' })), null);
  assert.equal(sanitizeOverrides({ items: [change(), change()] }).items.length, 1);
});

test('экспорт и импорт переносимого JSON сохраняют структуру и фильтруют группу', () => {
  const overrides = { items: [sanitizeItem(change()), sanitizeItem(change({ id: 'diff123', group: 'Э-21' }))] };
  const allJson = exportOverridesJson(overrides);
  const parsedAll = JSON.parse(allJson);
  assert.equal(parsedAll.format, 'unic-overrides-v1');
  assert.equal(parsedAll.items.length, 2);

  const groupJson = exportOverridesJson(overrides, 'Р-11');
  const parsedGroup = JSON.parse(groupJson);
  assert.equal(parsedGroup.group, 'Р-11');
  assert.equal(parsedGroup.items.length, 1);

  const imported = importOverridesJson(emptyOverrides(), groupJson, 'Р-11');
  assert.equal(imported.ok, true);
  assert.equal(imported.importedCount, 1);
  assert.equal(imported.overrides.items[0].id, 'abc123xy');

  // Ошибки формата и пустой JSON
  assert.equal(importOverridesJson(emptyOverrides(), '').ok, false);
  assert.equal(importOverridesJson(emptyOverrides(), 'bad json').ok, false);
  assert.equal(importOverridesJson(emptyOverrides(), '{"items": []}').ok, false);
});

