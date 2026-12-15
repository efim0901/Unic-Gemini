import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const src = readFileSync(new URL('../public/newyear-v7.js', import.meta.url), 'utf8');
const ctx = { setTimeout, clearTimeout };
vm.createContext(ctx);
vm.runInContext(src, ctx);
const NY = ctx.NewYearSeason;

// Минск = UTC+3: 21:00 UTC предыдущего дня — это полночь нового дня в Минске.
const at = (iso) => NY.state(new Date(iso));

test('41 уникальное поздравление, покрывающее весь период', () => {
  assert.equal(Object.keys(NY.GREETINGS).length, 41);
  const start = Date.parse('2026-11-30T21:00:00Z');
  const keys = new Set();
  for (let i = 0; i < 41; i++) {
    const s = NY.state(new Date(start + i * 86400000 + 12 * 3600000));
    assert.ok(s, 'нет сообщения для дня ' + i);
    keys.add(s.key);
  }
  assert.equal(keys.size, 41);
});

test('граница дня по Минску, а не по UTC', () => {
  assert.equal(at('2026-11-30T20:59:00Z'), null);
  assert.equal(at('2026-11-30T21:00:00Z').key, '2026-12-01');
  assert.equal(at('2027-01-10T20:59:00Z').key, '2027-01-10');
  assert.equal(at('2027-01-10T21:00:00Z'), null);
});

test('обратный отсчёт и склонения', () => {
  const c = (iso) => { const s = at(iso); return [s.num, s.label]; };
  assert.deepEqual(c('2026-12-15T12:00:00Z'), ['17', 'дней до Нового года']);
  assert.deepEqual(c('2026-12-29T12:00:00Z'), ['3', 'дня до Нового года']);
  assert.deepEqual(c('2026-12-30T12:00:00Z'), ['2', 'дня до Нового года']);
  assert.deepEqual(c('2026-12-21T12:00:00Z'), ['11', 'дней до Нового года']);
  assert.deepEqual(c('2026-12-31T12:00:00Z'), ['', 'Сегодня Новый год!']);
  assert.deepEqual(c('2027-01-01T12:00:00Z'), ['2027', '']);
});

test('последняя неделя до праздника получает отдельную строку', () => {
  assert.equal(at('2026-12-24T12:00:00Z').extra, '');
  assert.ok(at('2026-12-25T12:00:00Z').extra.length > 0);
  assert.equal(at('2026-12-31T12:00:00Z').extra, '');
});

test('особые даты', () => {
  assert.equal(at('2026-12-31T12:00:00Z').variant, 'ny-eve');
  assert.equal(at('2027-01-01T12:00:00Z').variant, 'ny-day');
  assert.equal(at('2027-01-01T12:00:00Z').title, 'С Новым 2027 годом!');
  assert.equal(at('2026-12-01T12:00:00Z').title, 'Декабрь официально вступил в свои права');
});

test('таймер до полуночи по Минску положителен и не больше суток', () => {
  const ms = NY.msToNextMinskMidnight(new Date('2026-12-15T12:00:00Z'));
  assert.ok(ms > 0 && ms <= 86400000 + 1000);
});


test('automatic seasonal theme stays off until Minsk midnight on 1 December', () => {
  assert.equal(NY.themeState(new Date('2026-11-30T20:59:59Z'), 'auto'), null);
  assert.equal(NY.themeState(new Date('2026-11-30T21:00:00Z'), 'auto').key, '2026-12-01');
  assert.equal(NY.themeState(new Date('2026-11-30T21:00:00Z')).key, '2026-12-01');
});

test('manual normal theme overrides automatic seasonal mode', () => {
  assert.equal(NY.themeState(new Date('2026-12-15T12:00:00Z'), 'normal'), null);
  assert.equal(NY.themeState(new Date('2026-12-15T12:00:00Z'), 'auto').key, '2026-12-15');
});

test('theme preference persists locally and can be restored to auto', () => {
  const memory = Object.create(null);
  ctx.localStorage = {
    getItem: (key) => memory[key] ?? null,
    setItem: (key, value) => { memory[key] = String(value); }
  };
  NY.setPreference('normal');
  assert.equal(NY.getPreference(), 'normal');
  NY.setPreference('auto');
  assert.equal(NY.getPreference(), 'auto');
  assert.equal(memory['unic.theme.preference.v1'], 'auto');
});


test('праздничная снежинка доступна с клавиатуры и для экранных дикторов', () => {
  assert.match(src, /setAttribute\('role', 'button'\)/);
  assert.match(src, /setAttribute\('tabindex', '0'\)/);
  assert.match(src, /setAttribute\('aria-label', 'Показать блеск снежинки'\)/);
  assert.match(src, /addEventListener\('keydown'/);
  assert.match(src, /e\.key !== 'Enter'.*e\.key !== ' '/);
});

test('зимний слой совместим со старыми WebView и использует реальные карточки', () => {
  const winterCss = readFileSync(new URL('../public/winter-edition-v8.css', import.meta.url), 'utf8');
  assert.doesNotMatch(winterCss, /\binset\s*:/);
  assert.match(winterCss, /html\.holiday-season \.lesson:not\(\.is-now\)/);
  assert.match(winterCss, /html\.holiday-season \.call:not\(\.is-now\)/);
  assert.match(winterCss, /max-width:370px/);
});



test('поздравление сворачивается в ленту в одну строку и не сдвигает расписание', () => {
  const winterCss = readFileSync(new URL('../public/winter-edition-v8.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(winterCss, /\.holiday-banner\.is-collapsed \{/);
  assert.match(winterCss, /\.holiday-banner\.is-collapsed \.holiday-text \{ display:none; \}|\.holiday-banner\.is-collapsed \.holiday-text\s*\{\s*display:none/);
  assert.match(winterCss, /holidayRibbonReveal/);
  assert.match(winterCss, /holiday-ornament\s*\{[^}]*order:-1/);
  assert.equal((html.match(/data-holiday-toggle/g) || []).length, 2, 'кнопка свернуть/развернуть в обоих баннерах');
  assert.match(html, /winter-edition-v8\.css\?v=2026-12-01-3/);
});

test('полный вид поздравления — один раз в день, потом лента; выбор пользователя действует до конца дня', () => {
  const values = Object.create(null);
  const classes = [new Set(), new Set()];
  const toggles = [{ attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }, { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } }];
  const handlers = [{}, {}];
  const banners = [0, 1].map((n) => ({
    hidden: true,
    offsetWidth: 100,
    offsetParent: n === 0 ? {} : null,
    ownerDocument: null,
    classList: {
      add: (name) => classes[n].add(name),
      remove: (...names) => names.forEach((name) => classes[n].delete(name)),
      contains: (name) => classes[n].has(name),
    },
    querySelector: (selector) => (selector === '[data-holiday-toggle]' ? toggles[n] : null),
    setAttribute() {},
    addEventListener(type, fn) { handlers[n][type] = fn; },
  }));
  const doc = {
    hidden: false,
    documentElement: { classList: { add() {}, remove() {} }, setAttribute() {} },
    querySelector: () => banners[0],
    querySelectorAll: (selector) => (selector === '[data-holiday-banner]' ? banners : []),
    getElementById: () => null,
    addEventListener() {},
  };
  banners.forEach((banner) => { banner.ownerDocument = doc; });
  class FixedDate extends Date {
    constructor(...args) { super(...(args.length ? args : ['2026-12-15T12:00:00Z'])); }
  }
  const storage = { getItem: (k) => values[k] ?? null, setItem: (k, v) => { values[k] = String(v); }, removeItem: (k) => { delete values[k]; } };
  const run = () => {
    const c = { Date: FixedDate, document: doc, localStorage: storage, setTimeout: () => 1, clearTimeout() {} };
    vm.createContext(c);
    vm.runInContext(src, c);
    return c;
  };

  run();
  assert.equal(classes[0].has('is-collapsed'), false, 'первое открытие за день — полный вид');
  assert.equal(values['unic.holiday.seenDay.v1'], '2026-12-15');
  assert.equal(toggles[0].attrs['aria-expanded'], 'true');

  const c2 = run();
  assert.equal(classes[0].has('is-collapsed'), true, 'повторное открытие — лента');
  assert.equal(toggles[0].attrs['aria-expanded'], 'false');

  // касание свёрнутой ленты разворачивает оба баннера (на расписании и на выборе группы)
  handlers[0].click({ target: { closest: () => null } });
  assert.equal(classes[0].has('is-collapsed'), false);
  assert.equal(classes[1].has('is-collapsed'), false);
  // кнопка снова сворачивает, и выбор переживает обновление в течение дня
  const toggleTarget = { closest: (sel) => (sel === '[data-holiday-toggle]' ? toggles[0] : null) };
  handlers[0].click({ target: toggleTarget });
  assert.equal(classes[0].has('is-collapsed'), true);
  c2.NewYearSeason.apply(doc);
  assert.equal(classes[0].has('is-collapsed'), true);
});

test('seasonal assets use explicit cache-busting versions', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /winter-edition-v8\.css\?v=2026-12-01-3/);
  assert.match(html, /newyear-v7\.js\?v=2026-12-01-2/);
});


test('Юник «Зимняя снежинка» запускает блеск касанием и клавиатурой', () => {
  const handlers = {};
  const bannerClasses = new Set();
  const attrs = { 'aria-hidden': 'true' };
  const ornament = {
    removeAttribute: (name) => { delete attrs[name]; },
    setAttribute: (name, value) => { attrs[name] = value; },
  };
  const snowBox = { innerHTML: '', appendChild() {} };
  const banner = {
    hidden: true,
    offsetWidth: 100,
    ownerDocument: { createElement: () => ({ style: {} }) },
    classList: {
      add: (name) => bannerClasses.add(name),
      remove: (...names) => names.forEach((name) => bannerClasses.delete(name)),
      contains: (name) => bannerClasses.has(name),
    },
    querySelector(selector) {
      if (selector === '.holiday-ornament') return ornament;
      if (selector === '.holiday-snow') return snowBox;
      return null;
    },
    setAttribute() {},
    addEventListener(type, callback) {
      handlers[type] = callback;
    },
  };
  const doc = {
    hidden: false,
    documentElement: {
      classList: { add() {}, remove() {} },
      setAttribute() {},
    },
    querySelector: () => banner,
    querySelectorAll(selector) {
      return selector === '[data-holiday-banner]' ? [banner] : [];
    },
    getElementById: () => null,
    addEventListener() {},
  };
  class FixedDate extends Date {
    constructor(...args) {
      super(...(args.length ? args : ['2026-12-15T12:00:00Z']));
    }
  }
  const interactionCtx = { Date: FixedDate, document: doc, setTimeout: () => 1, clearTimeout() {} };
  vm.createContext(interactionCtx);
  vm.runInContext(src, interactionCtx);

  assert.equal(attrs.role, 'button');
  assert.equal(attrs.tabindex, '0');
  assert.equal(attrs['aria-hidden'], undefined);

  const target = { closest: (selector) => selector === '.holiday-ornament' ? ornament : null };
  handlers.click({ target });
  assert.equal(bannerClasses.has('is-twinkle'), true);
  assert.equal(interactionCtx.EasterEggs.getStats().foundCount, 1);

  bannerClasses.delete('is-twinkle');
  let prevented = false;
  handlers.keydown({ target, key: ' ', preventDefault: () => { prevented = true; } });
  assert.equal(prevented, true);
  assert.equal(bannerClasses.has('is-twinkle'), true);

  // Третье быстрое нажатие открывает второй уровень; повторы не увеличивают счётчик.
  handlers.click({ target });
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('winter-supernova'));
  assert.equal(interactionCtx.EasterEggs.getStats().foundCount, 2);
  assert.equal(bannerClasses.has('is-super-twinkle'), true);
  handlers.click({ target });
  assert.equal(interactionCtx.EasterEggs.getStats().foundCount, 2);

  handlers.animationend({ target: { classList: { contains: (name) => name === 'holiday-ornament' } } });
  assert.equal(bannerClasses.has('is-twinkle'), false);
  assert.equal(bannerClasses.has('is-super-twinkle'), false);
});


test('Юники учитываются уникально и сохраняются между запусками', () => {
  const values = Object.create(null);
  const elements = {
    easterEggCounter: { hidden: true },
    easterEggCount: { textContent: '' },
    easterEggHint: { textContent: '' },
    easterEggProgress: { style: { width: '' } },
  };
  const doc = { getElementById: (id) => elements[id] || null, querySelector: () => null };
  values['unic.easterEggs.found.v1'] = JSON.stringify(['winter-snowflake', 'profile-star']);
  values['unic.easterEggs.found.v2'] = JSON.stringify(['eighth-pair']);
  const storage = {
    getItem: (key) => values[key] || null,
    setItem: (key, value) => { values[key] = String(value); },
    removeItem: (key) => { delete values[key]; },
  };
  const trackerCtx = { setTimeout, clearTimeout, localStorage: storage, document: doc };
  vm.createContext(trackerCtx);
  vm.runInContext(src, trackerCtx);

  assert.equal(values['unic.easterEggs.found.v1'], undefined, 'legacy progress is deleted on upgrade');
  assert.equal(values['unic.easterEggs.found.v1'], undefined, 'v1 progress is deleted on upgrade');
  assert.equal(values['unic.easterEggs.found.v2'], undefined, 'v2 progress is deleted on upgrade');
  assert.equal(trackerCtx.EasterEggs.getStats().foundCount, 0);
  assert.equal(trackerCtx.EasterEggs.getStats().totalCount, 6);
  assert.equal(elements.easterEggCounter.hidden, true);

  const first = trackerCtx.EasterEggs.discover('winter-snowflake');
  assert.equal(first.newlyFound, true);
  assert.equal(elements.easterEggCounter.hidden, false);
  assert.equal(elements.easterEggCount.textContent, '1 / 6');
  assert.equal(elements.easterEggProgress.style.width, '17%');

  const duplicate = trackerCtx.EasterEggs.discover('winter-snowflake');
  assert.equal(duplicate.newlyFound, false);
  assert.equal(trackerCtx.EasterEggs.getStats().foundCount, 1);

  const second = trackerCtx.EasterEggs.discover('profile-star');
  assert.equal(second.newlyFound, true);
  assert.equal(elements.easterEggCount.textContent, '2 / 6');
  assert.ok(values['unic.easterEggs.found.v3']);
});

test('Юники открываются заданными сериями нажатий и маршрутом вкладок', () => {
  const docHandlers = {};
  const elements = {
    easterEggCounter: { hidden: true },
    easterEggCount: { textContent: '' },
    easterEggHint: { textContent: '' },
    easterEggProgress: { style: { width: '' } },
  };
  const toast = {
    id: '',
    classList: { add() {}, remove() {} },
    setAttribute() {},
    textContent: '',
  };
  const doc = {
    body: { appendChild(node) { if (node.id) elements[node.id] = node; } },
    createElement() { return Object.assign({}, toast); },
    getElementById: (id) => elements[id] || null,
    querySelector: () => null,
    addEventListener(type, fn) { docHandlers[type] = fn; },
  };
  const interactionCtx = {
    setTimeout: () => 1,
    clearTimeout() {},
    localStorage: { getItem: () => null, setItem() {} },
    document: doc,
  };
  vm.createContext(interactionCtx);
  vm.runInContext(src, interactionCtx);
  interactionCtx.EasterEggs.bindInteractions(doc);
  const click = (selector, dataset) => {
    const matched = { dataset: dataset || {} };
    docHandlers.click({ target: { closest: (candidate) => candidate === selector ? matched : null } });
  };

  for (let i = 0; i < 5; i++) click('#screen-profile .screen-head .screen-title');
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('profile-star'));

  for (let i = 0; i < 7; i++) click('#callsBody .call:last-child .call-num');
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('eighth-pair'));

  for (let i = 0; i < 7; i++) click('#callsBody .d2-slot:last-of-type .t2, #callsBody .d2-slot:last-of-type .c2-card');
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('eighth-pair'));

  for (let i = 0; i < 3; i++) click('#pickerSemester');
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('semester-insider'));

  ['profile', 'calls', 'schedule', 'exams', 'profile'].forEach((name) => {
    click('.tabbar-item', { target: name });
  });
  assert.ok(interactionCtx.EasterEggs.getStats().foundIds.includes('explorer-route'));
});

test('профиль группирует параметры и показывает счётчик внизу настроек', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  const group = html.indexOf('id="rowGroup"');
  const theme = html.indexOf('class="panel theme-settings seasonal-theme-settings"');
  const home = html.indexOf('id="rowHomeScreen"');
  const schedule = html.indexOf('>Расписание</h2>', home);
  const counter = html.indexOf('id="easterEggCounter"');
  assert.ok(html.includes('class="profile-settings-stack"'));
  assert.ok(group < theme && theme < home && home < schedule);
  assert.ok(counter > html.indexOf('id="footerNote"'));
});

test('сезонные тесты читают именно versioned CSS и JS из production HTML', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /winter-edition-v8\.css\?v=/);
  assert.match(html, /newyear-v7\.js\?v=/);
});


test('Юники зарегистрированы и не используют свайпы/перехват прокрутки', () => {
  assert.match(src, /registerEasterEgg\('profile-star'/);
  assert.match(src, /registerEasterEgg\('eighth-pair'/);
  assert.match(src, /registerEasterEgg\('semester-insider'/);
  assert.match(src, /registerEasterEgg\('explorer-route'/);
  assert.match(src, /registerEasterEgg\('winter-supernova'/);
  assert.match(src, /bindSecretInteractions\(doc\)/);
  const secretBindings = src.slice(
    src.indexOf('function bindSecretInteractions'),
    src.indexOf('/* Праздничная снежинка')
  );
  assert.ok(secretBindings.length > 0);
  assert.doesNotMatch(secretBindings, /preventDefault\\(\\)/);
});

test('секретные подсказки и вторая снежная анимация оформлены в CSS', () => {
  const winterCss = readFileSync(new URL('../public/winter-edition-v8.css', import.meta.url), 'utf8');
  assert.match(winterCss, /\.easter-egg-toast\.is-visible/);
  assert.match(winterCss, /holidaySupernova/);
});

test('обычная и автоматическая сезонная тема доступны в профиле и сохраняют выбор', () => {
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(html, /data-holiday-mode="normal"/);
  assert.match(html, /data-holiday-mode="auto"/);
  assert.match(html, /id="holidayThemeStatus"/);
  assert.ok(html.includes('newyear-v7.js?v=2026-12-01-2'));
  assert.ok(src.includes("var PREF_KEY = 'unic.theme.preference.v1';"));
  const earlyScript = html.slice(html.indexOf('var design'), html.indexOf('</script>'));
  assert.doesNotMatch(earlyScript, /removeItem\(['"]unic\.theme\.preference\.v1/);
});

test('legacy easter egg progress key is purged on upgrade', () => {
  assert.ok(src.includes("unic.easterEggs.found.v3"));
  assert.ok(src.includes("removeItem(LEGACY_EASTER_STORAGE_KEYS[legacyIndex])"));
  assert.ok(src.includes("unic.easterEggs.found.v1"));
  assert.ok(src.includes("unic.easterEggs.found.v2"));
});

test('поздравление переносится целиком, текст контрастный и не мельче 11px', () => {
  const winterCss = readFileSync(new URL('../public/winter-edition-v8.css', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(winterCss, /#123553/, 'тёмный фон баннера: белый текст ≥ 7:1');
  assert.doesNotMatch(winterCss, /#287ca7/, 'яркий бирюзовый фон с контрастом < 4.5:1 больше не используется');
  assert.match(winterCss, /\.holiday-text \{[\s\S]*?white-space:normal/);
  assert.match(winterCss, /\.holiday-text \{[\s\S]*?overflow-wrap:break-word/);
  assert.doesNotMatch(winterCss, /margin-left:-44px/, 'без костыля с отрицательным отступом');
  const sizes = [...winterCss.matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
  assert.ok(sizes.length > 0 && Math.min(...sizes) >= 11, `минимальный кегль ${Math.min(...sizes)}px`);
  assert.match(html, /newyear-v7\.js\?v=2026-12-01-2/);
  assert.match(html, /<strong>Юники<\/strong>/);
  assert.doesNotMatch(html, /Пасхалки/);
});

test('Юники имеют брендированное API и дружелюбные уведомления', () => {
  assert.match(src, /root\.Unics = \{/);
  assert.match(src, /root\.EasterEggs = root\.Unics/);
  assert.match(src, /Юник «Зимняя снежинка» найден/);
  assert.match(src, /Юник «Сверхновая снежинка» найден/);
  assert.match(src, /Юник «Звезда профиля» найден/);
  assert.doesNotMatch(src, /пасхалк/i);
});