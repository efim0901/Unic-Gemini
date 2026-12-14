import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { calendarMarks, courseOf, examsList, groupPicker, searchKey, spatialForm, teacherDays, untilLabel } from '../public/layout-v2.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

test('выбор группы: группы разложены по курсам по возрастанию', () => {
  const html = groupPicker(['П-21', 'А-11', 'Z-51з', 'П-11'], { selected: 'П-11' });
  const courses = [...html.matchAll(/<b>(\d) курс<\/b>/g)].map((m) => m[1]);
  assert.deepEqual(courses, ['1', '2', '5']);
  assert.match(html, /class="g2-chip is-active" data-group="П-11"[^>]*aria-pressed="true"/);
  assert.equal(courseOf('Ив-5з'), 5);
});

test('поиск группы прощает латиницу, дефис и регистр', () => {
  assert.equal(searchKey('p-11'), searchKey('Р-11'));
  const html = groupPicker(['Р-11', 'Р-21', 'Т-11'], { query: 'p1' });
  assert.deepEqual([...html.matchAll(/data-group="([^"]+)"/g)].map((m) => m[1]), ['Р-11']);
  const emptyHtml = groupPicker(['Р-11'], { query: 'zz' });
  assert.match(emptyHtml, /g2-empty/);
  assert.match(emptyHtml, /data-spatial-form/);
  assert.match(emptyHtml, /data-form-kind="search"/);
  assert.match(emptyHtml, /data-clear-group-search/);
});

test('3D-формы поддерживают все состояния, используют одиночные студийные модели и не содержат старых наложений', () => {
  for (const kind of ['signal', 'search', 'chill', 'exams', 'calls']) {
    const html = spatialForm(kind);
    assert.match(html, new RegExp(`data-form-kind="${kind}"`));
    assert.match(html, /sf-rig/);
    assert.match(html, /sf-wave/);
    assert.equal((html.match(/<img\b/g) || []).length, 1);
    assert.doesNotMatch(html, /sf-orbit|sf-core-glass|sf-orb-satellite|sf-model-back|hero-sphere|hero-ring|tg-s-eyes|tg-sticker/);
  }
  assert.match(spatialForm('unknown', { compact: true }), /is-compact[\s\S]*data-form-kind="signal"/);
});

test('календарь: не больше 4 отметок пар и отдельная точка зачёта', () => {
  assert.equal(calendarMarks(0, 0), '');
  assert.equal((calendarMarks(6, 0).match(/<i><\/i>/g) || []).length, 4);
  assert.match(calendarMarks(1, 1), /is-exam/);
});

test('отсчёт до события', () => {
  assert.equal(untilLabel('2026-12-01', '2026-12-01'), 'Сегодня');
  assert.equal(untilLabel('2026-12-02', '2026-12-01'), 'Завтра');
  assert.equal(untilLabel('2026-12-05', '2026-12-01'), 'Через 4 дня');
  assert.equal(untilLabel('2026-12-22', '2026-12-01'), 'Через 21 день');
  assert.equal(untilLabel('2027-01-06', '2026-12-01'), 'Через 36 дней');
});

test('зачёты: по месяцам, ближайшее выделено, второй в тот же день без повтора даты', () => {
  const items = [
    { date: '2026-12-05', start: '14:40', subject: 'Консультация', type: 'Консультация', room: '1-14', teacher: 'ст.пр. Демидова И.Н.' },
    { date: '2026-12-16', start: '10:50', subject: 'Политология', type: 'Зачёт', room: '1-6' },
    { date: '2026-12-16', start: '14:40', subject: 'Психология', type: 'Диф. зачёт' },
    { date: '2027-01-12', start: '09:00', subject: 'Право', type: 'Защита курсовой' },
  ];
  const html = examsList(items, { today: '2026-12-01' });
  assert.deepEqual([...html.matchAll(/x2-month-title"><b>([^<]+)<\/b>/g)].map((m) => m[1]), ['Декабрь 2026', 'Январь 2027']);
  assert.equal((html.match(/is-next/g) || []).length, 1);
  assert.equal((html.match(/is-same-day/g) || []).length, 1);
  assert.match(html, /data-kind="consult"/);
  assert.match(html, /data-kind="defence"/);
  assert.match(html, /class="teacher-link"/);
  assert.match(html, /Через 4 дня/);
});

test('преподаватель: дни карточками, идущая пара отмечена, пустые дни пропущены', () => {
  const days = [
    { iso: '2026-12-01', label: 'Сегодня', date: '01.12.26 · Вт', items: [
      { start: '09:00', end: '10:35', subject: 'Физкультура', type: 'Практика', room: 'Спортзал', meta: 'П-11' },
      { start: '10:50', end: '12:25', subject: 'Физкультура', type: 'Практика', room: 'Спортзал', meta: 'К-11' },
    ] },
    { iso: '2026-12-02', label: 'Завтра', date: '02.12.26 · Ср', items: [] },
  ];
  const html = teacherDays(days, { today: '2026-12-01', minutes: 11 * 60, status: { kind: 'now', text: 'Сейчас ведёт пару' } });
  assert.equal((html.match(/class="w2-day tv2-day/g) || []).length, 1);
  assert.match(html, /tv2-item is-done/);
  assert.match(html, /tv2-item is-now/);
  assert.match(html, /d2-chip is-live/);
  const emptyTeacher = teacherDays([], {});
  assert.match(emptyTeacher, /g2-empty/);
  assert.match(emptyTeacher, /data-form-kind="chill"/);
});

test('новые экраны подключены только в новом оформлении', () => {
  const app = read('public/app.js');
  for (const fn of ['groupPicker(', 'calendarMarksFor(', 'examsList(', 'teacherDays(']) assert.ok(app.includes(fn), fn);
  const css = read('public/design-v2.css');
  assert.match(css, /\.g2-search, \.cal2-legend \{ display: none; \}/);
  assert.match(css, /html\[data-design="v2"\] \.g2-search \{/);
  assert.match(css, /html\.holiday-season\[data-design="v2"\] \.x2-item/);
  const html = read('public/index.html');
  assert.match(html, /id="groupSearch"/);
  assert.match(html, /<symbol id="i-search"/);
});

test('баннер раскрывается без анимации высоты (только transform и clip-path)', () => {
  const js = read('public/newyear-v7.js');
  assert.ok(!/animate\(\[\{\s*height/.test(js), 'высота баннера больше не анимируется');
  assert.match(js, /function animateBannerResize/);
  assert.match(js, /translate3d\(0,/);
  assert.match(js, /clipPath/);
});
