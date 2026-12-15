import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const css = ['style.css', 'motion-v2.css', 'winter-edition-v8.css', 'design-v2.css', 'cosmic-v21.css', 'overrides.css'].map((f) => read(`public/${f}`)).join('\n');

/** Свойства, анимация которых не ускоряется видеокартой и перерисовывает страницу каждый кадр. */
const PAINT_PROPS = /\b(box-shadow|filter|background-position|width|height|top|left)\s*:/;

function keyframes(name) {
  const start = css.indexOf(`@keyframes ${name}`);
  assert.ok(start >= 0, `нет @keyframes ${name}`);
  let depth = 0;
  for (let i = css.indexOf('{', start); i < css.length; i += 1) {
    if (css[i] === '{') depth += 1;
    if (css[i] === '}' && --depth === 0) return css.slice(start, i + 1);
  }
  return '';
}

test('бесконечные анимации только на transform/opacity — без перерисовки каждый кадр', () => {
  const names = new Set();
  const re = /animation(?:-name)?\s*:\s*([^;]+);/g;
  for (const block of css.split('}')) {
    if (!/infinite/.test(block)) continue;
    let m;
    while ((m = re.exec(block))) {
      const name = m[1].trim().split(/\s+/).find((w) => /^[a-zA-Z][\w-]*$/.test(w) && !/^(infinite|linear|ease|ease-in|ease-out|ease-in-out|both|backwards|forwards|none|alternate)$/.test(w));
      if (name) names.add(name);
    }
  }
  for (const name of names) {
    if (name === 'shimmer') continue; // скелетон при загрузке, живёт доли секунды
    assert.doesNotMatch(keyframes(name), PAINT_PROPS, `@keyframes ${name} анимирует дорогое свойство`);
  }
});

test('блеск снежинки (filter) не бесконечный, снег фона сдвигается шагами', () => {
  assert.match(css, /\.holiday-ornament \.icon \{ animation: motionOrnamentShine 6s ease-in-out 1s 2; \}/);
  assert.match(css, /body::after \{ animation: motionWinterDrift 60s steps\(240\) infinite; \}/);
  assert.match(css, /\.holiday-banner\.is-collapsed \.holiday-snow i \{ animation-play-state: paused; \}/);
});

test('размытие фона умеренное (не больше 12px) и без saturate', () => {
  const blurs = [...css.matchAll(/backdrop-filter:\s*blur\((\d+)px\)([^;]*);/g)];
  for (const [, px, rest] of blurs) {
    assert.ok(Number(px) <= 12, `blur(${px}px) слишком дорогой`);
    assert.doesNotMatch(rest, /saturate/);
  }
  const cosmic = read('public/cosmic-v21.css');
  assert.doesNotMatch(cosmic, /\.cosmic-orb\s*\{[^}]*filter:\s*blur/, 'фоновые орбы не должны использовать filter: blur');
  assert.doesNotMatch(cosmic, /\.spatial-plane\s*\{[^}]*filter:\s*blur/, 'spatial-plane не должен использовать filter: blur');
  assert.doesNotMatch(cosmic, /\.sf-ambient\s*\{[^}]*filter:\s*blur/, 'sf-ambient не должен анимировать слой с filter: blur');
  assert.doesNotMatch(read('public/overrides.css'), /\.ov-edit\s*\{[^}]*backdrop-filter/, 'кнопка .ov-edit в списке не должна размывать фон');
});

test('скрытые экраны перерисовываются при открытии, а не при каждом листании дня', () => {
  const app = read('public/app.js');
  const body = app.slice(app.indexOf('function renderAll()'), app.indexOf('const LAZY_SCREENS'));
  assert.doesNotMatch(body, /renderProfile\(\);|renderExams\(\);|renderCalls\(\);/);
  assert.match(body, /staleScreens\.add\(name\)/);
  assert.match(app, /if \(staleScreens\.has\(name\)\) renderLazyScreen\(name\);/);
});

test('касания без задержки двойного тапа', () => {
  assert.match(read('public/style.css'), /html \{ touch-action: manipulation; \}/);
});
