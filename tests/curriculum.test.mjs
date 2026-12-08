import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import { curriculumLessons, scheduleFor } from '../public/core.js';
import { formatDay } from '../worker/bot.js';

const data = JSON.parse(await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));

const allCurriculum = Object.values(data.groups).flatMap((group) => group.curriculum || []);

test('добавлены датированные занятия учебного плана из загруженных книг', () => {
  assert.equal(data.meta.total_curriculum, 475);
  assert.equal(allCurriculum.length, 475);
  assert.equal(Object.values(data.groups).filter((group) => group.curriculum?.length).length, 44);
});

test('каждое разовое занятие имеет дату, время и предмет; в одном слоте нет дублей', () => {
  for (const [name, group] of Object.entries(data.groups)) {
    const seen = new Set();
    for (const item of group.curriculum || []) {
      assert.match(item.date, /^2026-\d{2}-\d{2}$/u, name);
      assert.match(item.start, /^\d{2}:\d{2}$/u, name);
      assert.match(item.end, /^\d{2}:\d{2}$/u, name);
      assert.ok(item.subject, name);
      const slot = `${item.date}|${item.pair}`;
      assert.ok(!seen.has(slot), `${name}: несколько разовых занятий в слоте ${slot}`);
      seen.add(slot);
    }
  }
});

test('разовое занятие заменяет стабильную пару в тот же день и время', () => {
  const info = scheduleFor(data, 'А-11', '2026-12-03');
  const pair = info.lessons.filter((lesson) => lesson.pair === 2);
  assert.equal(pair.length, 1);
  assert.equal(pair[0].subject, 'Компьютерные информационные технологии');
  assert.equal(pair[0].start, '10:50');
  assert.equal(pair[0].end, '12:25');
  assert.equal(pair[0].curriculum, true);
});

test('события учебного плана доступны в общем ядре и отображаются в сообщении бота', () => {
  const lessons = curriculumLessons(data.groups['П-31'], '2026-11-09');
  assert.ok(lessons.some((lesson) => lesson.subject === 'Коммерческая деятельность'));
  const message = formatDay(data, 'П-31', '2026-11-09', '2026-11-17', null, new Date(2026, 10, 17, 12, 0));
  assert.match(message, /Разовое изменение по учебному плану/u);
});

test('разовые события не меняют форму обучения дневной группы', () => {
  assert.notEqual(data.groups['А-11'].form, 'заочная');
  assert.notEqual(data.groups['П-31'].form, 'заочная');
});
test('практика социальной психологии Р-11 назначена на 5 декабря, а не на 3 декабря', () => {
  const dec3 = scheduleFor(data, 'Р-11', '2026-12-03');
  const firstOnDec3 = dec3.lessons.find((lesson) => lesson.pair === 1);
  assert.equal(firstOnDec3.subject, 'Социальная психология');
  assert.equal(firstOnDec3.type, 'Лекция');
  assert.equal(firstOnDec3.room, '1-14');
  assert.equal(firstOnDec3.curriculum, undefined);

  const dec5 = scheduleFor(data, 'Р-11', '2026-12-05');
  const practice = dec5.lessons.filter((lesson) =>
    lesson.curriculum && lesson.pair === 1 && lesson.subject === 'Социальная психология'
  );
  assert.equal(practice.length, 1);
  assert.equal(practice[0].start, '09:00');
  assert.equal(practice[0].end, '10:35');
  assert.equal(practice[0].type, 'Практика');
  assert.equal(practice[0].room, '1-22');
  assert.equal(practice[0].teacher, 'ст.пр. Демидова И.Н.');
});
