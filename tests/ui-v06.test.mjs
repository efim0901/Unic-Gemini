import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../public/offline-worker.js', import.meta.url), 'utf8');
const newyear = await readFile(new URL('../public/newyear-v7.js', import.meta.url), 'utf8');

test('Unic 0.7.1 не содержит функцию офлайн-расписания', () => {
  assert.ok(app.includes("const APP_VERSION = '0.7.1';"));
  assert.ok(!app.includes('OFFLINE_READY_KEY'));
  assert.ok(!app.includes('prepareOfflineSchedule'));
  assert.ok(!app.includes('readCache(') && !app.includes('writeCache('));
  assert.ok(!html.includes('rowOfflineSave'));
  assert.ok(!html.includes('Офлайн-расписание'));
  assert.ok(html.includes('bteu.data.v2'));
});

test('расписание доступно только внутри Telegram Mini App', () => {
  assert.ok(app.includes("renderGate('missing_init_data')"));
  assert.ok(app.includes('if (!initData)'));
  assert.ok(!app.includes('/api/web/feedback'));
  assert.ok(app.includes('fetchJson(DATA_URL'));
  assert.ok(!app.includes('state.data = cached'));
});

test('история изменений удалена из Mini App', () => {
  assert.ok(!app.includes('loadChangeHistory'));
  assert.ok(!html.includes('rowChanges'));
  assert.ok(!html.includes('changeHistoryPanel'));
});

test('выбор палитры, режима экрана и сезонной темы доступен в профиле', () => {
  assert.ok(html.includes('data-theme-palette="bteu"'));
  assert.ok(html.includes('data-theme-palette="teal2026"'));
  assert.ok(html.includes('data-appearance-mode="light"'));
  assert.ok(html.includes('data-holiday-mode="normal"'));
  assert.ok(html.includes('data-holiday-mode="auto"'));
  assert.ok(html.includes('id="holidayThemeStatus"'));
  assert.ok(newyear.includes("var PREF_KEY = 'unic.theme.preference.v1';"));
  const headScript = html.slice(html.indexOf("var design"), html.indexOf("</script>"));
  assert.ok(!headScript.includes("removeItem('unic.theme.preference.v1')"));
});

test('legacy Service Worker is retired and no longer caches any response', () => {
  assert.ok(serviceWorker.includes("self.registration.unregister()"));
  assert.ok(serviceWorker.includes("caches.delete(key)"));
  assert.ok(!serviceWorker.includes("addEventListener('fetch'"));
  assert.ok(!serviceWorker.includes('cacheFirst'));
});
