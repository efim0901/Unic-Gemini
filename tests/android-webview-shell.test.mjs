import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const www = new URL('android/app/src/main/assets/www/', root);

test('Android WebView assets contain all referenced files and exclude temporary attachments', async () => {
  const html = await readFile(new URL('index.html', www), 'utf8');
  assert.ok(html.includes('<script src="/android-bridge.js"></script>'));
  assert.ok(html.includes('<link rel="stylesheet" href="/android-shell.css">'));
  assert.ok(html.includes('if (window.__UNIC_ANDROID__) { afterSdk(); return; }'));

  const refs = [
    ...html.matchAll(/(?:src|href)="\/([^"?]+)(?:\?[^"]*)?"/g),
  ].map((m) => m[1]);
  const bundle = html.match(/\/(app\.bundle-[0-9a-f]{8}\.js)\?v=/);
  assert.ok(bundle, 'expected versioned bundle reference');
  refs.push(bundle[1], 'data/schedule.json', 'bg.webp');

  for (const rel of refs) {
    assert.ok(existsSync(new URL(rel, www)), `missing Android asset: www/${rel}`);
  }
  assert.equal(existsSync(new URL('assets/aistudio', www)), false, 'temp media must not be bundled');
});

test('Android build files contain zero Compose dependencies and keep JavascriptInterface rules', async () => {
  const appGradle = await readFile(new URL('android/app/build.gradle.kts', root), 'utf8');
  const rootGradle = await readFile(new URL('android/build.gradle.kts', root), 'utf8');
  const proguard = await readFile(new URL('android/app/proguard-rules.pro', root), 'utf8');
  const models = await readFile(new URL('android/app/src/main/java/by/bteu/unic/model/ScheduleModels.kt', root), 'utf8');

  assert.doesNotMatch(rootGradle, /plugin\.compose/);
  assert.doesNotMatch(appGradle, /androidx\.compose|plugin\.compose/);
  assert.match(appGradle, /androidx\.webkit:webkit/);
  assert.match(proguard, /AndroidBridge/);
  assert.doesNotMatch(models, /Immutable/);
});

test('android-bridge.js emulates Telegram WebApp, insets, back navigation, storage, and feedback', async () => {
  const bridgeCode = await readFile(new URL('android-bridge.js', www), 'utf8');
  const store = new Map();
  const calls = [];
  const cssVars = new Map();
  const classes = new Set();

  const mockWindow = {
    location: { href: 'https://appassets.androidplatform.net/index.html' },
    matchMedia: () => ({ matches: false }),
    Response: class {
      constructor(body, init = {}) {
        this._body = String(body);
        this.status = init.status || 200;
        this.ok = this.status >= 200 && this.status < 300;
      }
      async text() { return this._body; }
      async json() { return JSON.parse(this._body); }
    },
    fetch: async () => { throw new Error('unexpected network fetch'); },
    localStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => { store.set(k, String(v)); },
      removeItem: (k) => { store.delete(k); },
    },
    document: {
      documentElement: {
        classList: { add: (c) => classes.add(c) },
        getAttribute: () => 'dark',
        style: { setProperty: (k, v) => cssVars.set(k, v) },
      },
    },
    AndroidUnic: {
      getSafeInsetsJson: () => '{"top":29,"bottom":24}',
      onAppReady: () => calls.push(['ready']),
      setBackEnabled: (en) => calls.push(['back', en]),
      setSystemBars: (bg, isLight) => calls.push(['bars', bg, isLight]),
      haptic: (kind) => calls.push(['haptic', kind]),
      addToHomeScreen: (g) => calls.push(['shortcut', g]),
      isShortcutSupported: () => true,
      submitFeedbackAsync: (reqId, payload) => {
        calls.push(['feedback', reqId, JSON.parse(payload)]);
        queueMicrotask(() => {
          mockWindow.__unicResolveBridge(reqId, 200, JSON.stringify({ ok: true, left: 4 }));
        });
      },
    },
    setTimeout,
    clearTimeout,
  };
  mockWindow.window = mockWindow;

  vm.runInNewContext(bridgeCode, { window: mockWindow, globalThis: mockWindow, setTimeout, clearTimeout, URL, TextEncoder });

  assert.equal(mockWindow.__UNIC_ANDROID__, true);
  assert.equal(classes.has('unic-android-shell'), true);
  assert.equal(cssVars.get('--android-safe-top'), '29px');
  assert.equal(cssVars.get('--android-safe-bottom'), '24px');

  mockWindow.__unicApplySafeInsets(36, 18);
  assert.equal(cssVars.get('--android-safe-top'), '36px');
  assert.equal(cssVars.get('--android-safe-bottom'), '18px');

  const tg = mockWindow.Telegram.WebApp;
  assert.equal(tg.initData, 'android_shell_v1');
  assert.equal(tg.isVersionAtLeast('8.0'), true);

  let backHandled = 0;
  tg.BackButton.onClick(() => { backHandled += 1; });
  assert.equal(mockWindow.__unicAndroidBack(), false);
  tg.BackButton.show();
  assert.equal(mockWindow.__unicAndroidBack(), true);
  assert.equal(backHandled, 1);
  tg.BackButton.hide();
  assert.equal(mockWindow.__unicAndroidBack(), false);

  const putSettings = await mockWindow.fetch('/api/me/settings', {
    method: 'POST',
    body: JSON.stringify({ group: 'Р-11', lang: 'en' }),
  });
  assert.equal(putSettings.ok, true);
  const getSettings = await mockWindow.fetch('/api/me/settings');
  assert.deepEqual(await getSettings.json(), { group: 'Р-11', lang: 'en' });

  const putOv = await mockWindow.fetch('/api/me/overrides', {
    method: 'PUT',
    body: JSON.stringify({ overrides: { version: 1, updatedAt: 123, items: [{ id: '1' }] } }),
  });
  assert.equal(putOv.ok, true);
  const getOv = await mockWindow.fetch('/api/me/overrides');
  assert.equal((await getOv.json()).overrides.items.length, 1);

  const fbRes = await mockWindow.fetch('/api/feedback', {
    method: 'POST',
    body: JSON.stringify({ text: 'Тест Android', topic: 'other' }),
  });
  assert.equal(fbRes.status, 200);
  assert.deepEqual(await fbRes.json(), { ok: true, left: 4 });
  assert.ok(calls.some((c) => c[0] === 'back' && c[1] === true));
});
