// Защита от «вечной загрузки» на старых Android: приложение отдаётся классическим ES2017-скриптом,
// а не современными модулями, и сборка не отстаёт от исходников.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');

// Тот же список, что BUNDLE_SOURCES в tools/build-client.mjs: менять в обоих местах вместе.
const BUNDLE_SOURCES = ['public/app.js', 'public/core.js', 'public/layout-v2.js', 'public/overrides.js', 'public/overrides-ui.js'];

test('app.bundle.js собран из актуальных исходников (запустите npm run build:client)', async () => {
  const parts = [];
  for (const path of BUNDLE_SOURCES) parts.push(await read(path));
  const hash = createHash('sha256').update(parts.join('\n').replace(/\r\n/g, '\n')).digest('hex').slice(0, 16);
  const bundle = await read('public/app.bundle.js');
  assert.match(bundle.split('\n', 1)[0], new RegExp(`build-src-hash: ${hash}`), 'бандл устарел относительно исходников');
  assert.match(bundle, /consultationTargetCategory/, 'бандл должен содержать актуальную связь консультаций с событиями сессии');
});

test('в бандле нет синтаксиса новее ES2017 (его не разбирают Android WebView старше Chrome 80)', async () => {
  const code = (await read('public/app.bundle.js')).replace(/`(?:\\.|[^`\\])*`|'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"/g, '""');
  assert.ok(!/\?\.[A-Za-z_$([]/.test(code), 'найден optional chaining ?.');
  assert.ok(!/\?\?/.test(code), 'найден оператор ??');
  assert.ok(!/catch\s*\{/.test(code), 'найден catch без параметра');
  assert.ok(!/^\s*(import|export)\s/m.test(code), 'в классическом скрипте не должно быть import/export');
});

test('index.html грузит бандл классическим скриптом с версией, а не модулем', async () => {
  const html = await read('public/index.html');
  const bundleMatch = /\/(app\.bundle-[0-9a-f]{8}\.js)\?v=([0-9a-f]{8})/.exec(html);
  assert.ok(bundleMatch, 'index.html должен загружать уникальный versioned bundle');
  assert.equal(bundleMatch[2], bundleMatch[1].slice('app.bundle-'.length, -'.js'.length));
  assert.ok(!/type="module"/.test(html));
  assert.ok(html.includes('id="boot"') && html.includes('__bteuFail'), 'нет стартовой заставки и сторожка');
});

test('CSS не опирается на inset (Chrome < 87 его не знает)', async () => {
  assert.ok(!/(^|[\s;{])inset\s*:/m.test(await read('public/style.css')));
});

test('календарь выбора даты использует собственную разметку вместо системного date input', async () => {
  const html = await read('public/index.html');
  const app = await read('public/app.js');
  const css = await read('public/style.css');
  assert.ok(html.includes('id="datePickerBackdrop"'));
  assert.ok(html.includes('id="datePickerGrid"'));
  assert.ok(html.includes('data-calendar-open'));
  assert.doesNotMatch(html, /<input[^>]*type="date"/i);
  assert.match(app, /function openDatePicker\(/);
  assert.match(app, /function renderDatePicker\(/);
  assert.match(app, /closeDatePicker\(\)/);
  assert.match(css, /\.calendar-backdrop/);
  assert.match(css, /\.calendar-day\.is-selected/);
});


test('экран зачётов заполняется до показа и не использует transform-анимацию списка', async () => {
  const app = await read('public/app.js');
  // все анимации, включая «тихий» экран зачётов, собраны в слое движения
  const css = await read('public/motion-v2.css');
  const tabClick = app.slice(app.indexOf("dom.tabbar.addEventListener('click'"));
  assert.ok(tabClick.indexOf('renderExams();') < tabClick.indexOf('showScreen(item.dataset.target);'));
  const showScreen = app.slice(app.indexOf('function showScreen(name)'), app.indexOf('/** Двигаем «пилюлю»'));
  assert.ok(showScreen.indexOf('node.hidden = !isTarget;') < showScreen.indexOf('void node.offsetWidth'));
  assert.match(css, /#screen-exams\.enter-right[\s\S]*?animation: motionExamsFade/);
  assert.match(css, /#screen-exams \.lesson \{ animation: none; \}/);
});