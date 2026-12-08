import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/motion-v2.css', import.meta.url), 'utf8');
const source = readFileSync(new URL('../public/newyear-v7.js', import.meta.url), 'utf8');

test('motion layer is loaded after the base and seasonal styles', () => {
  const base = html.indexOf('/style.css?');
  const seasonal = html.indexOf('/winter-edition-v8.css?');
  const motion = html.indexOf('/motion-v2.css?v=2026-12-01-3');
  assert.ok(base >= 0 && seasonal > base && motion > seasonal);
});

test('motion layer covers screens, cards, touch feedback, tabs and reduced-motion', () => {
  assert.match(css, /@keyframes motionScreenRight/);
  assert.match(css, /@keyframes motionScreenLeft/);
  assert.match(css, /@keyframes motionSectionIn/);
  assert.match(css, /@keyframes motionCardRise/);
  assert.match(css, /\.tabbar-item\.is-active \.icon/);
  assert.match(css, /\.button:active/);
  assert.match(css, /@keyframes motionTimelineFill/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)/);
  assert.match(css, /\.easter-egg-burst/);
  assert.match(css, /\.easter-egg-toast\.is-visible/);
});

test('a newly discovered Unic celebrates and animates the counter once', () => {
  const classes = new Set();
  const values = Object.create(null);
  const elements = {
    easterEggCounter: {
      hidden: true,
      offsetWidth: 120,
      classList: {
        add: (name) => classes.add(name),
        remove: (name) => classes.delete(name),
      },
    },
    easterEggCount: { textContent: '' },
    easterEggHint: { textContent: '' },
    easterEggProgress: { style: { width: '' } },
  };
  const body = {
    appendChild(node) {
      node.parentNode = body;
      if (node.id) elements[node.id] = node;
    },
    removeChild(node) {
      if (node.id) delete elements[node.id];
      node.parentNode = null;
    },
  };
  const doc = {
    body,
    getElementById: (id) => elements[id] || null,
    createElement(tag) {
      return {
        tagName: tag,
        style: {},
        children: [],
        setAttribute() {},
        appendChild(node) { this.children.push(node); },
      };
    },
  };
  const ctx = {
    localStorage: {
      getItem: (key) => values[key] || null,
      setItem: (key, value) => { values[key] = String(value); },
    },
    setTimeout: () => 1,
    clearTimeout() {},
  };
  vm.createContext(ctx);
  vm.runInContext(source, ctx);

  const first = ctx.Unics.discover('profile-star', 'Звезда профиля', doc);
  assert.equal(first.newlyFound, true);
  assert.equal(elements.easterEggCounter.hidden, false);
  assert.equal(elements.easterEggCount.textContent, '1 / 6');
  assert.ok(classes.has('is-celebrating'));
  assert.ok(elements.easterEggBurst);
  assert.equal(elements.easterEggBurst.className, 'easter-egg-burst');
  assert.equal(elements.easterEggBurst.children.length, 16);

  const duplicate = ctx.EasterEggs.discover('profile-star', 'Звезда профиля', doc);
  assert.equal(duplicate.newlyFound, false);
  assert.equal(elements.easterEggBurst.children.length, 16);
  assert.equal(ctx.Unics.getStats().foundCount, 1);
});

test('motion v2: экран не оставляет filter/transform после анимации и не анимирует blur', () => {
  assert.doesNotMatch(css, /filter:\s*blur/);
  assert.match(css, /\.screen\.enter-right \{ animation: motionScreenRight [^;]*backwards; \}/);
});

test('motion v2: тихие обновления по таймеру не перезапускают каскад', () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(css, /\.is-quiet \.call/);
  assert.match(app, /renderCalls\(\{ quiet: true \}\)/);
  assert.match(app, /renderDayTimeline\([^)]*\{ quiet: true \}\)/);
});

test('motion v2: шторки закрываются анимацией, свайп не срабатывает внутри шторок и календаря', () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(css, /\.sheet-backdrop\.is-closing/);
  assert.match(app, /function hideOverlay\(/);
  assert.match(app, /\.sheet-backdrop, \.calendar-backdrop/);
});

test('свайп по расписанию листает дни (в режиме недели — недели), а не вкладки', () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const swipes = app.slice(app.indexOf('function bindSwipes()'), app.indexOf('// СТАРТ'));
  assert.match(swipes, /state\.screen === 'schedule'/);
  assert.match(swipes, /shiftScheduleDate\(dx < 0 \? 1 : -1\)/);
  assert.doesNotMatch(swipes, /showScreen\(/);
  assert.match(app, /const step = state\.view === 'week' \? 7 : 1;/);
  assert.match(css, /#scheduleBody\[data-dir="next"\] > \.week-day/);
});

test('вспышка Юника появляется в точке касания', () => {
  assert.match(css, /top: var\(--y, 50%\)/);
  assert.match(css, /left: var\(--x, 50%\)/);
  assert.match(source, /'--x:' \+ lastPointer\.x/);
});
