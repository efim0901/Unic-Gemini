import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { callsRail, dayRail, daySpotlight, examsList, gapKind, gapLabel, groupSlots, normalizeDesign, untilLabel, weekStrips } from '../public/layout-v2.js';
import { dayTimeline, timelineNow } from '../public/core.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const lesson = (pair, start, end, subject, extra = {}) => ({ pair, start, end, subject, type: 'Практика', room: `1-${pair}`, teacher: 'ст.пр. Демидова И.Н.', ...extra });
const day = [
  lesson(1, '09:00', '10:35', 'Социальная психология'),
  lesson(2, '10:50', '12:25', 'Физическая культура', { room: 'Спортзал' }),
  lesson(3, '12:55', '14:30', 'Экономическая теория', { type: 'Лекция' }),
  lesson(5, '16:25', '18:00', 'Иностранный язык'),
];
const at = (h, m) => h * 60 + m;

test('оформление по умолчанию новое, неизвестные значения не ломают выбор', () => {
  assert.equal(normalizeDesign(null), 'v2');
  assert.equal(normalizeDesign('classic'), 'classic');
  assert.equal(normalizeDesign('что-то'), 'v2');
});

test('перерывы различаются: короткий, большой и окно вместо пропущенной пары', () => {
  assert.equal(gapKind(15), 'short');
  assert.equal(gapKind(30), 'big');
  assert.equal(gapKind(115), 'window');
  assert.equal(gapLabel(30), 'Большой перерыв 30 мин');
  assert.equal(gapLabel(115), 'Окно 1 ч 55 мин');
});

test('лента дня во время пары: прошедшая сжата, текущая со шкалой академических часов', () => {
  const html = dayRail(day, { isToday: true, minutes: at(11, 10) });
  assert.match(html, /d2-slot is-done/);
  assert.match(html, /d2-slot is-now/);
  assert.match(html, /Сейчас 2-я пара/);
  assert.match(html, /1-й час · ещё 25 мин/);
  assert.match(html, /до 12:25/);
  assert.match(html, /Большой перерыв 30 мин/);
  assert.match(html, /Окно 1 ч 55 мин/);
  assert.match(html, /Свободны с 18:00/);
  // аудитория выделена, преподаватель остаётся кнопкой с расписанием
  assert.match(html, /<span class="l2-room">Спортзал<\/span>/);
  assert.match(html, /class="teacher-link"[^>]*data-teacher=/);
  // отдельные «Сейчас идёт» и полоса дня не нужны
  assert.doesNotMatch(html, /live-card|tl-bar/);
});

test('в перерыве лента подсказывает, куда идти и сколько ждать', () => {
  const html = dayRail(day, { isToday: true, minutes: at(12, 35) });
  assert.match(html, /d2-gap is-next/);
  assert.match(html, /через 20 мин/);
  assert.match(html, /Далее: <b>Экономическая теория<\/b> · ауд\. 1-3/);
});

test('до начала и после конца дня — свои подписи; в другие дни без «сейчас»', () => {
  assert.match(dayRail(day, { isToday: true, minutes: at(8, 20) }), /До первой пары[\s\S]*через 40 мин/);
  assert.match(dayRail(day, { isToday: true, minutes: at(19, 0) }), /Пары закончились[\s\S]*На сегодня всё/);
  const other = dayRail(day, { isToday: false, minutes: at(11, 10) });
  assert.doesNotMatch(other, /is-now|is-done|is-next/);
});

test('экран дня сразу показывает полное расписание дня и быстрые переходы без кнопки сворачивания', () => {
  const live = daySpotlight(day, { isToday: true, minutes: at(11, 10), heading: 'Занятия на сегодня' });
  assert.doesNotMatch(live, /v21-rest|data-toggle-day-rail/);
  assert.match(live, /v21-rail-wrap is-open/);
  assert.match(live, /v21-spot is-now/);
  assert.match(live, /v21-spot-bar/);
  assert.equal((live.match(/data-slot-index="/g) || []).length, 4);
  assert.equal((live.match(/<button class="v21-step/g) || []).length, 4);

  const onBreak = daySpotlight(day, { isToday: true, minutes: at(12, 35) });
  assert.match(onBreak, /v21-spot is-break/);
  assert.match(onBreak, /Далее по расписанию[\s\S]*Экономическая теория/);
  assert.equal((onBreak.match(/data-slot-index="/g) || []).length, 4);

  const evening = daySpotlight(day, { isToday: true, minutes: at(19, 0) });
  assert.match(evening, /v21-spot is-done/);
  assert.match(evening, /На сегодня всё/);
  assert.equal((evening.match(/data-slot-index="/g) || []).length, 4);

  const tomorrow = daySpotlight(day, { isToday: false, heading: 'Занятия на завтра' });
  assert.match(tomorrow, /v21-spot is-overview is-desktop-only-spot/);
  assert.match(tomorrow, /1 окно/);
  assert.match(tomorrow, /Окончание занятий в 18:00/);
  assert.equal((tomorrow.match(/data-slot-index="/g) || []).length, 4);
});

test('подгруппы одной пары попадают в один слот', () => {
  const slots = groupSlots([lesson(1, '09:00', '10:35', 'Англ.', { subgroup: '1 подгр.' }), lesson(1, '09:00', '10:35', 'Нем.', { subgroup: '2 подгр.' })]);
  assert.equal(slots.length, 1);
  assert.equal(slots[0].items.length, 2);
});

test('неделя списком: у дня полоса на общей шкале, список пар, сегодня с линией «сейчас»', () => {
  const days = ['2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05'].map((iso, i) => ({
    iso, name: ['Понедельник', 'Вторник', 'Среда', 'Четверг', 'Пятница', 'Суббота'][i], short: ['Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][i],
    date: iso.slice(8), longDate: iso, isToday: i === 3, isPast: i < 3, items: i === 5 ? [] : day,
  }));
  const html = weekStrips(days, { minutes: at(11, 10), title: '30 ноября — 5 декабря', sub: 'Неделя под чертой · 20 пар' });
  assert.equal((html.match(/class="w2-day[ "]/g) || []).length, 6);
  assert.match(html, /w2-day is-today"[^>]*data-open-day="2026-12-03"[^>]*role="button"/);
  assert.match(html, /w2-day is-past/);
  assert.match(html, /class="w2-now" style="left:24\.07%"/); // 11:10 на оси 09:00–18:00
  assert.match(html, /w2-seg is-past/);
  assert.match(html, /w2-item is-now/);
  assert.match(html, /<span class="w2-subject">Экономическая теория<\/span>/);
  assert.match(html, /w2-day is-empty[\s\S]*?пар нет/);
  assert.match(html, /data-week-shift="-1"/);
  // никаких квадратиков с номерами на шкале и отдельной панели выбранного дня
  assert.doesNotMatch(html, /w2-block|w2-peek|data-week-day/);
});

test('колонка времени: шкала академических часов, заполняется только у идущей и прошедшей пары', () => {
  const now = dayRail(day, { isToday: true, minutes: at(11, 10) });
  assert.match(now, /class="t2 is-done"/);
  assert.match(now, /class="t2 is-now"/);
  assert.match(now, /t2-short/);
  assert.match(now, /height:44\.4%/); // 20 из 45 минут первого часа 2-й пары
  const other = dayRail(day, { isToday: false });
  assert.doesNotMatch(other, /height:[1-9]/);
  // старая общая линия с точками больше не используется
  assert.doesNotMatch(now, /d2-time/);
});

test('звонки лентой: текущий час подсвечен, перерыв подписан', () => {
  const calls = [
    { pair: 1, start: '09:00', end: '10:35', break: '15 мин' },
    { pair: 2, start: '10:50', end: '12:25', break: '30 мин' },
    { pair: 3, start: '12:55', end: '14:30', break: '' },
  ];
  const segments = dayTimeline(calls);
  const now = timelineNow(segments, new Date(2026, 11, 3, 11, 10));
  const html = callsRail(calls, segments, now);
  assert.match(html, /c2-hour is-now/);
  assert.match(html, /до конца 1 ч 15 мин/);
  assert.match(html, /Большой перерыв 30 мин/);
  assert.match(html, /Окончание занятий в 14:30/);
  const emptyCalls = callsRail([], [], { minutes: 0, current: null });
  assert.match(emptyCalls, /data-form-kind="calls"/);
  assert.match(emptyCalls, /\/assets\/3d\/calls\.webp/);
  assert.doesNotMatch(emptyCalls, /sf-orbit|sf-core-glass|sf-model-back|hero-sphere/);
  assert.match(emptyCalls, /Звонки пока недоступны/);

  const app = read('public/app.js');
  const showScreen = app.slice(app.indexOf('function showScreen(name)'), app.indexOf('/** Двигаем «пилюлю»'));
  assert.ok(showScreen.indexOf('dom.tabbar.hidden = fullScreen;') < showScreen.indexOf('moveGlider('));
  assert.match(app, /showDataWarning\(/);
  assert.match(app, /finalizeLoadedData\(/);
});

test('сессия сохраняет месяцы декабрь и январь, а прошедшую консультацию помечает', () => {
  const html = examsList([
    { date: '2026-12-05', start: '14:40', subject: 'Консультация перед диф.зачётом', type: 'Консультация' },
    { date: '2026-12-16', start: '14:40', subject: 'Социальная психология', type: 'Диф. зачёт' },
    { date: '2027-01-11', start: '14:40', subject: 'Консультация перед экзаменом', type: 'Консультация' },
    { date: '2027-01-12', start: '09:00', subject: 'Товароведение', type: 'Экзамен' },
  ], { today: '2026-12-09' });
  assert.match(html, /Декабрь 2026/);
  assert.match(html, /Январь 2027/);
  assert.match(html, /Консультация перед диф\.зачётом/);
  assert.match(html, /Прошло/);
  assert.equal((html.match(/is-next/g) || []).length, 1);
  assert.equal(untilLabel('2026-12-05', '2026-12-09'), 'Прошло');
  assert.equal(untilLabel('2026-12-16', '2026-12-09'), 'Через 7 дней');
});

test('повторная дата зачёта показывается у каждого события одного дня', () => {
  const html = examsList([
    { date: '2026-12-16', start: '10:50', subject: 'Консультация перед диф.зачётом', type: 'Консультация' },
    { date: '2026-12-16', start: '14:40', subject: 'Социальная психология', type: 'Диф. зачёт' },
  ], { today: '2026-12-04' });
  const dates = [...html.matchAll(/<span class="x2-date"[^>]*><b>(\d+)<\/b>/g)];
  assert.equal(dates.length, 2);
  assert.deepEqual(dates.map((item) => item[1]), ['16', '16']);
  assert.match(html, /x2-item is-same-day/);
  assert.doesNotMatch(html, /x2-date" aria-hidden="true"/);
});

test('базовая палитра БТЭУ применяется до загрузки CSS, переключатели тем доступны', () => {
  const source = read('public/theme-system-v1.js');
  const window = {};
  runInNewContext(source, { window, document: undefined });
  assert.equal(window.UnicTheme.getState().appearance, 'dark');
  assert.equal(window.UnicTheme.getState().palette, 'bteu');
  assert.ok(window.UnicTheme.palettes.includes('teal2026'));
  const html = read('public/index.html');
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(head.indexOf('localStorage.removeItem') < head.indexOf('/style.css'));
  assert.match(html, /palette-theme-settings/);
  assert.match(html, /seasonal-theme-settings/);
  assert.match(html, /data-appearance-mode="light"/);
  assert.match(html, /data-theme-palette="teal2026"/);
  assert.ok(html.includes('theme-system-v1.css?v='));
  assert.ok(html.includes('theme-system-v1.js?v='));
  const css = read('public/theme-system-v1.css');
  assert.match(css, /data-theme-ready="true"/);
});

test('переключатель оформления: выбор до отрисовки, кнопки в профиле, стили подключены', () => {
  const html = read('public/index.html');
  const app = read('public/app.js');
  const head = html.slice(0, html.indexOf('</head>'));
  assert.ok(head.indexOf("getItem('unic.design.v1')") < head.indexOf('/style.css'), 'атрибут ставится до загрузки стилей');
  assert.match(html, /\/design-v2\.css\?v=/);
  assert.match(html, /data-design-mode="v2"/);
  assert.match(html, /data-design-mode="classic"/);
  assert.match(app, /store\.set\(DESIGN_KEY, state\.design\)/);
  assert.match(app, /applyDesign\(store\.get\(DESIGN_KEY\)\)/);
});

test('без эмблемы и девиза: ни щита, ни карточки бренда в разметке', () => {
  const html = read('public/index.html');
  assert.doesNotMatch(html, /i-crest|group-crest|brand-card|Будь|Творцом/);
  assert.doesNotMatch(read('public/design-v2.css'), /crest|brand-card/);
});

test('новогодняя тема адаптирована под новое оформление, движение отключается по запросу', () => {
  const css = read('public/design-v2.css');
  for (const selector of ['.t2-hour', '.d2-slot:not(.is-now)', '.w2-seg', '.w2-now', '.w2-day.is-today']) {
    assert.ok(css.includes(`html.holiday-season[data-design="v2"] ${selector}`), `нет зимнего правила для ${selector}`);
  }
  // токены нового оформления не перебивают зимние
  assert.match(css, /html\[data-design="v2"\]:not\(\.holiday-season\) \{/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*\.d2-slot[\s\S]*animation: none/);
  assert.doesNotMatch(css, /infinite/);
});


test('смена палитры и режима сохраняется в localStorage и обновляет CSS-токены', () => {
  const source = read('public/theme-system-v1.js');
  const storage = {};
  const attributes = {};
  const properties = {};
  const document = {
    documentElement: {
      style: { setProperty: (key, value) => { properties[key] = value; } },
      setAttribute: (key, value) => { attributes[key] = value; },
    },
    readyState: 'complete',
    addEventListener: () => {},
    querySelectorAll: () => [],
    querySelector: () => null,
    getElementById: () => null,
  };
  const window = {
    document,
    localStorage: {
      getItem: (key) => Object.prototype.hasOwnProperty.call(storage, key) ? storage[key] : null,
      setItem: (key, value) => { storage[key] = String(value); },
      removeItem: (key) => { delete storage[key]; },
    },
    matchMedia: () => ({ matches: false, addEventListener: () => {} }),
    setTimeout: () => 0,
  };
  runInNewContext(source, { window, document });
  const api = window.UnicTheme;
  api.setPalette('teal2026');
  api.setAppearance('light');
  assert.equal(api.getState().appearance, 'light');
  assert.equal(api.getState().palette, 'teal2026');
  assert.equal(attributes['data-palette'], 'teal2026');
  assert.equal(attributes['data-effective-appearance'], 'light');
  assert.equal(storage['unic.theme.palette.v1'], 'teal2026');
  assert.equal(storage['unic.theme.appearance.v1'], 'light');
  assert.ok(properties['--accent']);
  assert.ok(properties['--theme-teal-rgb']);
  api.reset();
  assert.equal(api.getState().appearance, 'dark');
  assert.equal(api.getState().palette, 'bteu');
  assert.equal(storage['unic.theme.palette.v1'], undefined);
});
