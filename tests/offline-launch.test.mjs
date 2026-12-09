// Регрессии удаления офлайн-расписания и миграции старых локальных копий.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = (path) => readFile(new URL('../' + path, import.meta.url), 'utf8');

test('расписание не сохраняется локально и открывается без обязательной подписи Telegram', async () => {
  const app = await read('public/app.js');
  assert.ok(!app.includes('OFFLINE_READY_KEY'));
  assert.ok(!app.includes('prepareOfflineSchedule'));
  assert.ok(!app.includes('readCache(') && !app.includes('writeCache('));
  assert.ok(!app.includes("state.error = 'missing_init_data'"));
  assert.ok(app.includes("state.data = null; state.error = 'data_unavailable'"));
});

test('при запуске удаляются прежняя офлайн-копия, флаги и Service Worker', async () => {
  const app = await read('public/app.js');
  assert.ok(app.includes('cleanupLegacyOfflineArtifacts'));
  for (const key of ['bteu.data.v2','unic.offline.ready.v1','unic.offline.saved-at.v1','unic.offline.persistent.v1']) {
    assert.ok(app.includes(key));
  }
  assert.ok(app.includes('registration.unregister()'));
  assert.ok(app.includes("key.indexOf('unic-shell-') === 0"));
});

test('старый Service Worker только очищает прежний кэш и сам отключается', async () => {
  const sw = await read('public/offline-worker.js');
  assert.ok(sw.includes('unic-shell-'));
  assert.ok(sw.includes('caches.delete(key)'));
  assert.ok(sw.includes('self.registration.unregister()'));
  assert.ok(!sw.includes("addEventListener('fetch'"));
  assert.ok(!sw.includes('cache.put') && !sw.includes('cacheFirst') && !sw.includes('networkFirst'));
});

test('в профиле нет пунктов офлайн-расписания', async () => {
  const html = await read('public/index.html');
  assert.ok(!html.includes('Офлайн-расписание'));
  assert.ok(!html.includes('rowOfflineSave'));
  assert.ok(!html.includes('offlineCacheSub'));
});
