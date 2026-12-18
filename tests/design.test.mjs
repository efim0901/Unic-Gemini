import { readFileSync, existsSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const html = read('public/index.html');
const app = read('public/app.js');

test('шкала шрифтов: не мельче 11px и не больше 11 размеров во всех стилях', () => {
  const sizes = new Set();
  for (const file of ['public/style.css', 'public/winter-edition-v8.css', 'public/motion-v2.css', 'public/design-v2.css']) {
    for (const m of read(file).matchAll(/font-size:\s*(\d+(?:\.\d+)?)px/g)) sizes.add(Number(m[1]));
  }
  assert.ok(Math.min(...sizes) >= 11, `минимальный кегль ${Math.min(...sizes)}px`);
  assert.ok(sizes.size <= 11, `размеров шрифта: ${[...sizes].sort((a, b) => a - b).join(', ')}`);
});

test('таббар подписан, у «Зачётов» своя иконка', () => {
  const nav = html.slice(html.indexOf('<nav class="tabbar"'), html.indexOf('</nav>'));
  for (const label of ['Расписание', 'Сессия', 'Настройки']) {
    assert.match(nav, new RegExp(`<span class="tabbar-label">${label}</span>`));
  }
  assert.match(nav, /#i-exam/);
  assert.match(html, /<symbol id="i-exam"/);
});

test('у переключателя «День / Неделя» скользящая подложка', () => {
  assert.match(html, /id="viewSwitchThumb"/);
  assert.match(app, /function moveViewThumb\(/);
  assert.match(read('public/style.css'), /\.segmented-thumb \{/);
});

test('подзаголовок «Зачётов» не дублируется внутри списка', () => {
  assert.match(html, /id="examsSub"/);
  assert.doesNotMatch(app, /examsBody\.innerHTML = `<p class="screen-sub">/);
});

test('старые версии сезонных файлов удалены, в HTML подключены только актуальные', () => {
  for (const file of ['winter-edition.css', 'winter-edition-v7.css', 'newyear.js', 'newyear-v6.js', 'motion-v1.css']) {
    assert.equal(existsSync(new URL(`../public/${file}`, import.meta.url)), false, `${file} должен быть удалён`);
  }
  const assets = [...html.matchAll(/(?:href|src)="\/([\w.-]+\.(?:css|js))\?/g)].map((m) => m[1]);
  assets.forEach((asset) => assert.ok(existsSync(new URL(`../public/${asset}`, import.meta.url)), `${asset} подключён, но отсутствует`));
});

test('в профиле доступны режимы экрана, палитры с цветом 2026 года и сезонное оформление', () => {
  assert.match(html, /data-appearance-mode="system"/);
  assert.match(html, /data-appearance-mode="dark"/);
  assert.match(html, /data-appearance-mode="light"/);
  assert.match(html, /data-theme-palette="bteu"/);
  assert.match(html, /data-theme-palette="teal2026"/);
  assert.match(html, /id="themeSystemStatus"/);
  assert.match(html, /data-holiday-mode="normal"/);
  assert.match(html, /data-holiday-mode="auto"/);
  assert.match(html, /id="holidayThemeStatus"/);
  const theme = read('public/theme-system-v1.js');
  assert.ok(theme.includes("teal2026"));
  assert.ok(theme.includes("Морской 2026"));
});

test('история изменений расписания удалена из интерфейса и API', () => {
  assert.doesNotMatch(html, /История изменений|rowChanges|changeHistoryPanel/);
  const worker = read('worker/index.js');
  assert.ok(!worker.includes('apiChanges') && !worker.includes('syncScheduleChanges') && !worker.includes('/api/changes'));
});

test('в текущей теме используется матовый бархатный фон с зернистостью и мягким светом', () => {
  const css = read('public/theme-system-v1.css');
  assert.ok(css.includes('/assets/velvet-bg-dark.jpg'));
  assert.ok(css.includes('/assets/velvet-bg-light.jpg'));
  assert.ok(css.includes('theme-bg-rgb'));
});

test('публичные команды темы поддерживают смену палитры и режима', () => {
  const theme = read('public/theme-system-v1.js');
  assert.ok(theme.includes('setAppearance: setAppearance') && theme.includes('setPalette: setPalette'));
  assert.ok(theme.includes("normalizePalette(value)"));
});

test('фильтры сессии переключаются и учитываются при повторной отрисовке', () => {
  assert.match(read('public/index.html'), /data-session-filter="all"/);
  assert.match(read('public/index.html'), /data-session-filter="credits"/);
  assert.match(read('public/index.html'), /data-session-filter="exams"/);
  assert.match(app, /sessionFilters\?\.addEventListener\('click'/);
  assert.match(app, /state\.sessionFilter = nextFilter/);
  assert.match(app, /state\.sessionFilter, toISODate\(minskNow\(\)\)/);
  assert.match(app, /filterSessionEvents,/);
  assert.match(app, /filterSessionEvents\(/);
  const core = read('public/core.js');
  assert.match(core, /type\.includes\('экзамен'\)/);
  assert.match(core, /sessionTeacherKey/);
  assert.match(core, /daysBetween\(item\.date, candidate\.date\) <= 14/);
  assert.match(app, /filterSessionEvents\(group\.exams \|\| \[\], state\.sessionFilter\)/);
  assert.doesNotMatch(app, /group\.exams \|\| \[\]\)\.filter\(\(item\) => item\.date >= today/);
});


test('личные правки доступны из настроек и имеют отдельные диалоговые окна', () => {
  assert.match(html, /id="rowOverrides"/);
  assert.match(html, /id="ovBackdrop"/);
  assert.match(html, /id="ovListBackdrop"/);
  assert.match(html, /overrides\.css\?v=/);
  assert.match(read('public/layout-v2.js'), /data-ov-edit/);
});
