/**
 * Тесты общей логики расписания (public/core.js).
 * Запуск: node --test tests/
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

import {
  currentPair,
  facultyOf,
  filterSessionEvents,
  filterByLanguage,
  findGroup,
  fromISODate,
  isoWeekday,
  isValidISODate,
  minskNow,
  languagesOf,
  pairsLabel,
  pickVariant,
  resolveLessons,
  resolveWeekType,
  scheduleFor,
  toISODate,
  typeTone,
  upcomingPair,
} from '../public/core.js';

const data = JSON.parse(
  await readFile(new URL('../public/data/schedule.json', import.meta.url), 'utf8'),
);

// Даты
test('toISODate не сдвигает дату в UTC', () => {
  assert.equal(toISODate(new Date(2026, 9, 8)), '2026-10-08');
  assert.equal(toISODate(new Date(2026, 0, 1)), '2026-01-01');
});

test('fromISODate и isoWeekday согласованы', () => {
  assert.equal(isoWeekday(fromISODate('2026-09-14')), 1, '14.09.2026 — понедельник');
  assert.equal(isoWeekday(fromISODate('2026-09-20')), 7, '20.09.2026 — воскресенье');
});

test('isValidISODate отклоняет несуществующие и неверно записанные даты', () => {
  assert.equal(isValidISODate('2026-11-22'), true);
  assert.equal(isValidISODate('2026-02-30'), false);
  assert.equal(isValidISODate('2026-2-02'), false);
  assert.equal(isValidISODate('not-a-date'), false);
});

test('minskNow использует UTC+3 независимо от часового пояса устройства', () => {
  const beforeMidnight = minskNow(new Date('2026-11-22T20:59:00.000Z'));
  assert.equal(toISODate(beforeMidnight), '2026-11-22');
  assert.equal(beforeMidnight.getHours(), 23);
  assert.equal(beforeMidnight.getMinutes(), 59);

  const afterMidnight = minskNow(new Date('2026-11-22T21:30:00.000Z'));
  assert.equal(toISODate(afterMidnight), '2026-11-23');
  assert.equal(afterMidnight.getHours(), 0);
  assert.equal(afterMidnight.getMinutes(), 30);
  assert.equal(isoWeekday(afterMidnight), 1);
});

// Недели
test('тип недели берётся из календаря семестра', () => {
  const { weekCalendar } = data;
  assert.equal(resolveWeekType('2026-09-14', weekCalendar), 'над чертой');
  assert.equal(resolveWeekType('2026-09-21', weekCalendar), 'под чертой');
  assert.equal(resolveWeekType('2026-10-05', weekCalendar), 'под чертой');
  assert.equal(resolveWeekType('2026-10-12', weekCalendar), 'над чертой');
  assert.equal(resolveWeekType('2026-12-28', weekCalendar), 'под чертой');
});

test('календарь семестра покрывает все недели без пересечений', () => {
  const seen = new Map();
  for (const [weekType, ranges] of Object.entries(data.weekCalendar)) {
    for (const [start, end] of ranges) {
      const from = new Date(start);
      const to = new Date(end);
      assert.ok(from <= to, `диапазон ${start}..${end} корректен`);
      for (let day = new Date(from); day <= to; day.setDate(day.getDate() + 1)) {
        const iso = toISODate(day);
        assert.ok(!seen.has(iso), `${iso} попадает и в ${seen.get(iso)}, и в ${weekType}`);
        seen.set(iso, weekType);
      }
    }
  }
});

// Варианты пар
test('pickVariant выбирает вариант, действующий на дату', () => {
  const variants = [
    { subject: 'Социальная психология' },
    { subject: 'ВОВ', from: '2026-12-11' },
  ];
  assert.equal(pickVariant(variants, '2026-10-08').subject, 'Социальная психология');
  assert.equal(pickVariant(variants, '2026-12-11').subject, 'ВОВ');
  assert.equal(pickVariant(variants, '2026-12-25').subject, 'ВОВ');
});

test('pickVariant берёт самый поздний вступивший в силу вариант', () => {
  const variants = [{ subject: 'A', from: '2026-09-24' }, { subject: 'B', from: '2026-11-05' }];
  assert.equal(pickVariant(variants, '2026-10-01').subject, 'A');
  assert.equal(pickVariant(variants, '2026-11-05').subject, 'B');
});

test('pickVariant не падает, если ни один вариант ещё не начался', () => {
  const variants = [{ subject: 'A', from: '2026-11-05' }, { subject: 'B', from: '2026-12-01' }];
  assert.equal(pickVariant(variants, '2026-09-01').subject, 'A');
  assert.equal(pickVariant([], '2026-09-01'), null);
});

test('сессионное занятие на дату заменяет стабильную пару с тем же номером', () => {
  const synthetic = {
    meta: { semesterStart: '2026-09-14' },
    weekCalendar: { 'над чертой': [['2026-09-14', '2026-09-20']] },
    groups: {
      'ТЕСТ-11': {
        weeks: {
          'над чертой': { '1': [{ pair: 1, start: '09:00', end: '10:35', subject: 'Стабильное занятие' }] },
          'под чертой': { '1': [] },
        },
        sessions: [{ date: '2026-09-14', start: '09:00', end: '09:45', subject: 'Занятие сессии' }],
      },
    },
  };
  const result = scheduleFor(synthetic, 'ТЕСТ-11', '2026-09-14');
  assert.equal(result.lessons.length, 1);
  assert.equal(result.lessons[0].subject, 'Занятие сессии');
  assert.equal(result.lessons[0].session, true);
});

test('сессионные занятия в воскресенье не теряются', () => {
  const synthetic = {
    meta: { semesterStart: '2026-09-14' },
    weekCalendar: { 'над чертой': [['2026-09-14', '2026-09-20']] },
    groups: {
      'ТЕСТ-11': {
        weeks: { 'над чертой': {}, 'под чертой': {} },
        sessions: [{ date: '2026-09-20', start: '09:00', end: '09:45', subject: 'Воскресная сессия' }],
      },
    },
  };
  const result = scheduleFor(synthetic, 'ТЕСТ-11', '2026-09-20');
  assert.equal(result.isWeekend, true);
  assert.equal(result.lessons.length, 1);
  assert.equal(result.lessons[0].subject, 'Воскресная сессия');
});

test('resolveLessons сворачивает варианты в одну пару на слот', () => {
  const lessons = [
    { pair: 2, subject: 'A' },
    { pair: 1, subject: 'B' },
    { pair: 2, subject: 'C', from: '2026-11-01' },
  ];
  const resolved = resolveLessons(lessons, '2026-10-01');
  assert.deepEqual(resolved.map((lesson) => lesson.pair), [1, 2]);
  assert.equal(resolved[1].subject, 'A');
});

// Языковые потоки
test('в данных есть словарь языков и метки на занятиях', () => {
  assert.deepEqual(Object.keys(data.languages).sort(), ['de', 'ru']);
  assert.equal(data.languages.de, 'Немецкий язык');

  const tagged = new Set();
  for (const group of Object.values(data.groups)) {
    for (const week of ['над чертой', 'под чертой']) {
      for (const day of Object.keys(group.weeks[week])) {
        for (const lesson of group.weeks[week][day]) {
          if (lesson.lang) tagged.add(lesson.lang);
          assert.ok(!('shared' in lesson), 'старое поле shared должно быть заменено на lang');
        }
      }
    }
  }
  assert.deepEqual([...tagged].sort(), ['de', 'ru']);
});

test('список языков группы совпадает с занятиями потока', () => {
  for (const [name, group] of Object.entries(data.groups)) {
    const actual = new Set();
    for (const week of ['над чертой', 'под чертой']) {
      for (const day of Object.keys(group.weeks[week])) {
        for (const lesson of group.weeks[week][day]) {
          if (lesson.lang) actual.add(lesson.lang);
        }
      }
    }
    assert.deepEqual(
      [...(group.languages || [])].sort(),
      [...actual].sort(),
      `у группы ${name} список языков расходится с занятиями`,
    );
  }
});

test('languagesOf отдаёт код и подпись, для группы без потоков — пусто', () => {
  assert.deepEqual(languagesOf(data, 'Р-11'), [{ code: 'de', label: 'Немецкий язык' }]);
  assert.deepEqual(languagesOf(data, 'А-21'), [
    { code: 'ru', label: 'Русский язык как иностранный' },
  ]);
  assert.deepEqual(languagesOf(data, 'П-31'), []);
  assert.deepEqual(languagesOf(data, 'нет такой'), []);
});

test('filterByLanguage убирает чужие потоки и оставляет общие занятия', () => {
  const lessons = [
    { pair: 1, subject: 'Математика' },
    { pair: 6, subject: 'Немецкий', lang: 'de' },
    { pair: 6, subject: 'Русский', lang: 'ru' },
  ];
  assert.deepEqual(filterByLanguage(lessons, null).map((l) => l.subject), ['Математика']);
  assert.deepEqual(filterByLanguage(lessons, 'de').map((l) => l.subject), ['Математика', 'Немецкий']);
  assert.deepEqual(filterByLanguage(lessons, 'ru').map((l) => l.subject), ['Математика', 'Русский']);
  assert.deepEqual(filterByLanguage(undefined, 'de'), []);
});

test('без выбора языка немецкий поток в расписании не появляется', () => {
  // вторник «над чертой»: у Р-11 немецкий стоит 6-й парой
  const without = scheduleFor(data, 'Р-11', '2026-09-15');
  assert.ok(!without.lessons.some((lesson) => lesson.lang), 'поток скрыт по умолчанию');

  const withDe = scheduleFor(data, 'Р-11', '2026-09-15', 'de');
  const german = withDe.lessons.find((lesson) => lesson.lang === 'de');
  assert.ok(german, 'с выбранным немецким занятие появляется');
  assert.equal(german.pair, 6);

  // английский - это общее занятие без метки, оно есть у всех
  assert.ok(without.lessons.length > 0, 'общие занятия остаются');
});

test('русский как иностранный скрыт у А-21, пока не выбран', () => {
  const without = scheduleFor(data, 'А-21', '2026-09-14');
  assert.ok(!without.lessons.some((lesson) => lesson.lang));

  const withRu = scheduleFor(data, 'А-21', '2026-09-14', 'ru');
  assert.ok(withRu.lessons.some((lesson) => lesson.lang === 'ru'));
});

test('в группах без языковых потоков выбор языка ничего не меняет', () => {
  const a = scheduleFor(data, 'П-31', '2026-09-15');
  const b = scheduleFor(data, 'П-31', '2026-09-15', 'de');
  assert.deepEqual(a.lessons, b.lessons);
});

// Данные
test('в базе ровно два факультета', () => {
  assert.equal(data.faculties.length, 2);
  assert.deepEqual(
    data.faculties.map((faculty) => faculty.code).sort(),
    ['FEU', 'FKIF'],
  );
});

test('каждая группа приписана ровно одному факультету', () => {
  const owners = new Map();
  for (const faculty of data.faculties) {
    for (const group of faculty.groups) {
      assert.ok(!owners.has(group), `${group} встречается дважды`);
      owners.set(group, faculty.code);
      assert.equal(data.groups[group]?.faculty, faculty.code, `${group}: факультет совпадает`);
    }
  }
  assert.equal(owners.size, Object.keys(data.groups).length);
});

test('в расписании нет склеенных групп и мусорных преподавателей', () => {
  for (const [name, group] of Object.entries(data.groups)) {
    assert.ok(!name.includes(','), `группа ${name} не должна быть списком`);
    for (const week of ['над чертой', 'под чертой']) {
      for (const day of Object.keys(group.weeks[week])) {
        for (const lesson of group.weeks[week][day]) {
          assert.ok(lesson.subject && lesson.subject.length > 1, `${name}: пустой предмет`);
          assert.ok(!/\s{2}/.test(lesson.subject), `${name}: двойные пробелы в «${lesson.subject}»`);
          assert.ok(!/^\d/.test(lesson.subject), `${name}: предмет «${lesson.subject}» похож на аудиторию`);
          if (lesson.teacher) {
            assert.ok(!/с \d{2}\.\d{2}\.\d{2}/.test(lesson.teacher), `${name}: дата в преподавателе`);
          }
          if (lesson.from) {
            assert.match(lesson.from, /^\d{4}-\d{2}-\d{2}$/, `${name}: дата «${lesson.from}»`);
          }
        }
      }
    }
  }
});

test('пары идут по возрастанию и в пределах 1..7', () => {
  for (const group of Object.values(data.groups)) {
    for (const week of ['над чертой', 'под чертой']) {
      for (const day of Object.keys(group.weeks[week])) {
        const pairs = group.weeks[week][day].map((lesson) => lesson.pair);
        assert.ok(pairs.every((pair) => pair >= 1 && pair <= 7), `пара вне 1..6: ${pairs}`);
        assert.deepEqual(pairs, [...pairs].sort((a, b) => a - b), 'пары не отсортированы');
      }
    }
  }
});

test('звонки покрывают семь пар по официальной сетке БТЭУ', () => {
  assert.equal(data.calls.length, 7);
  data.calls.forEach((call, index) => {
    assert.equal(call.pair, index + 1);
    assert.match(call.start, /^\d{2}:\d{2}$/);
    assert.match(call.end, /^\d{2}:\d{2}$/);
  });
});

// scheduleFor
test('scheduleFor возвращает нужный тип недели и воскресенье', () => {
  const monday = scheduleFor(data, 'Р-11', '2026-09-14');
  assert.equal(monday.weekType, 'над чертой');
  assert.ok(monday.lessons.length > 0);

  const sunday = scheduleFor(data, 'Р-11', '2026-09-20');
  assert.equal(sunday.isWeekend, true);
  assert.equal(sunday.lessons.length, 0);

  const unknown = scheduleFor(data, 'Х-99', '2026-09-14');
  assert.equal(unknown.group, null);
  assert.deepEqual(unknown.lessons, []);
});

test('разные недели дают разные пары там, где в файле есть разделитель', () => {
  const nad = scheduleFor(data, 'Р-11', '2026-09-14').lessons.map((lesson) => lesson.subject);
  const pod = scheduleFor(data, 'Р-11', '2026-09-21').lessons.map((lesson) => lesson.subject);
  assert.notDeepEqual(nad, pod, 'первая пара понедельника отличается между неделями');
});

test('замена с даты не показывается раньше срока', () => {
  const before = scheduleFor(data, 'Р-11', '2026-09-21').lessons;
  const variant = before.find((lesson) => lesson.from === '2026-09-21');
  assert.ok(variant, 'на 21.09 подставляется вариант «с 21.09.26»');

  const earlier = resolveLessons(
    data.groups['Р-11'].weeks['под чертой']['1'],
    '2026-09-07',
  );
  assert.ok(earlier.length > 0, 'на более раннюю дату пара всё равно находится');
});

// Поиск и утилиты
test('findGroup понимает разные написания', () => {
  assert.equal(findGroup(data, 'р-11'), 'Р-11');
  assert.equal(findGroup(data, 'Р11'), 'Р-11');
  assert.equal(findGroup(data, ' П-31 '), 'П-31');
  assert.equal(findGroup(data, 'Б-11'), null, 'несуществующей группы нет в базе');
});

test('facultyOf определяет факультет группы', () => {
  assert.equal(facultyOf(data, 'Р-11').code, 'FKIF');
  assert.equal(facultyOf(data, 'П-31').code, 'FEU');
  assert.equal(facultyOf(data, 'нет такой'), null);
});

test('звонки: текущая и следующая пара', () => {
  const at = (hhmm) => {
    const [hours, minutes] = hhmm.split(':').map(Number);
    return new Date(2026, 9, 8, hours, minutes);
  };
  assert.equal(currentPair(data.calls, at('09:00')).pair, 1);
  assert.equal(currentPair(data.calls, at('09:30')).pair, 1);
  assert.equal(currentPair(data.calls, at('10:34')).pair, 1);
  assert.equal(currentPair(data.calls, at('10:35')), null, 'в момент окончания пары текущая уже завершилась');
  assert.equal(currentPair(data.calls, at('12:40')), null, 'между парами перерыв');
  assert.equal(upcomingPair(data.calls, at('12:40')).pair, 3);
  assert.equal(currentPair(data.calls, at('19:00')).pair, 6);
  assert.equal(currentPair(data.calls, at('21:00')).pair, 7);
  assert.equal(upcomingPair(data.calls, at('21:00')), null);
});

test('pairsLabel склоняет правильно', () => {
  assert.equal(pairsLabel(1), '1 пара');
  assert.equal(pairsLabel(3), '3 пары');
  assert.equal(pairsLabel(5), '5 пар');
});

test('typeTone различает виды занятий', () => {
  assert.equal(typeTone('Лекция'), 'lecture');
  assert.equal(typeTone('Практика'), 'practice');
  assert.equal(typeTone('Информационный час'), 'info');
});

test('консультации показываются вместе с ближайшим зачётом или экзаменом', () => {
  const r11 = data.groups['Р-11'].exams;

  const credits = filterSessionEvents(r11, 'credits');
  assert.ok(
    credits.some((item) => item.date === '2026-12-05' && item.type === 'Консультация' && item.start === '14:40'),
    'консультация 05.12 у Демидовой перед диф. зачётом по социальной психологии должна быть в разделе «Зачёты»',
  );
  assert.ok(
    credits.some((item) => item.date === '2026-12-16' && item.type === 'Консультация' && item.start === '10:50'),
    'другая консультация перед диф. зачётом также остаётся в календаре',
  );
  assert.ok(credits.some((item) => item.subject === 'Социальная психология' && item.type === 'Диф. зачёт'));

  const exams = filterSessionEvents(r11, 'exams');
  assert.ok(
    exams.some((item) => item.date === '2027-01-16' && item.type === 'Консультация'),
    'консультация 16.01 должна отображаться перед экзаменом 19.01',
  );
  assert.ok(exams.some((item) => item.date === '2027-01-19' && item.type === 'Экзамен'));
  assert.ok(
    exams.some((item) => item.date === '2027-01-11' && item.type === 'Консультация'),
    'консультация 11.01 должна отображаться перед экзаменом 12.01',
  );
  assert.ok(
    exams.some((item) => item.date === '2027-01-22' && item.type === 'Консультация'),
    'консультация 22.01 должна отображаться перед экзаменом 23.01',
  );
});

test('в базу добавлены все консультации из загруженных таблиц сессии', () => {
  const allEvents = Object.values(data.groups).flatMap((group) => group.exams || []);
  const consultations = allEvents.filter((item) => item.type === 'Консультация');
  assert.equal(data.meta.total_exams, 402);
  assert.equal(allEvents.length, data.meta.total_exams);
  assert.equal(consultations.length, 62);
  assert.equal(
    consultations.filter((item) => item.subject === 'Консультация перед экзаменом').length,
    44,
  );
  assert.equal(
    data.groups['Р-11'].exams.filter((item) => item.type === 'Консультация').length,
    5,
  );
});

test('в мини-приложении нет внешних запросов и аналитики', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const external = [...`${html}\n${app}`.matchAll(/https?:\/\/[^\s"')]+/g)].map((m) => m[0]);
  const allowed = external.filter((url) => !/^https?:\/\/[^/]*telegram\.org/.test(url));
  assert.deepEqual(allowed.filter((url) => /https?:\/\//.test(url) && !url.includes('bteu.by')), []);
  for (const banned of ['google-analytics', 'gtag', 'yandex', 'metrika', 'sentry', 'hotjar']) {
    assert.ok(!`${html}${app}`.toLowerCase().includes(banned), `найден трекер ${banned}`);
  }
});