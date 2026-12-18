#!/usr/bin/env node
/**
 * Синхронизирует собранный веб-клиент (./public) в локальные ассеты Android WebView
 * (./android/app/src/main/assets/www), исключая временные вложения и дубли.
 */
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const publicDir = new URL('public/', root);
const wwwDir = new URL('android/app/src/main/assets/www/', root);

const STATIC_FILES = [
  'bg.webp',
  'icon.svg',
  'style.css',
  'winter-edition-v8.css',
  'motion-v2.css',
  'design-v2.css',
  'theme-system-v1.css',
  'cosmic-v21.css',
  'overrides.css',
  'theme-system-v1.js',
  'newyear-v7.js',
];

const SHELL_KEEP = new Set(['android-bridge.js', 'android-shell.css', 'android-liquid-glass.css']);

await mkdir(wwwDir, { recursive: true });

// Удаляем устаревшие файлы из www, но сохраняем нативные android-bridge.js и android-shell.css
for (const entry of await readdir(wwwDir)) {
  if (SHELL_KEEP.has(entry)) continue;
  await rm(new URL(entry, wwwDir), { recursive: true, force: true });
}

const rawHtml = await readFile(new URL('index.html', publicDir), 'utf8');
const bundleMatch = rawHtml.match(/\/(app\.bundle-[0-9a-f]{8}\.js)\?v=[0-9a-f]+/);
const bundleName = bundleMatch ? bundleMatch[1] : 'app.bundle.js';

for (const file of [...STATIC_FILES, bundleName]) {
  const src = new URL(file, publicDir);
  if (!existsSync(src)) throw new Error(`Отсутствует обязательный файл: public/${file}`);
  await cp(src, new URL(file, wwwDir));
}

// Иллюстрации 3D (без public/assets/aistudio) и расписание
await mkdir(new URL('assets/3d', wwwDir), { recursive: true });
await cp(new URL('assets/3d', publicDir), new URL('assets/3d', wwwDir), { recursive: true });

await mkdir(new URL('data', wwwDir), { recursive: true });
await cp(new URL('data/schedule.json', publicDir), new URL('data/schedule.json', wwwDir));

// В android www/index.html подключаем android-bridge.js (до стартового скрипта), android-shell.css и android-liquid-glass.css
let androidHtml = rawHtml
  .replace('<meta charset="UTF-8">', '<meta charset="UTF-8">\n<script src="/android-bridge.js"></script>')
  .replace(
    /(<link rel="stylesheet" href="\/overrides\.css\?v=[^"]+">)/,
    '$1\n<link rel="stylesheet" href="/android-shell.css">\n<link rel="stylesheet" href="/android-liquid-glass.css">',
  )
  .replace(
    '  var hasTgContext = false;',
    '  if (window.__UNIC_ANDROID__) { afterSdk(); return; }\n  var hasTgContext = false;',
  );

if (!androidHtml.includes('/android-bridge.js') || !androidHtml.includes('/android-shell.css')) {
  throw new Error('Не удалось встроить android-bridge.js / android-shell.css в assets/www/index.html');
}

await writeFile(new URL('index.html', wwwDir), androidHtml, 'utf8');
console.log(`Android WebView www synced (${bundleName}, ${STATIC_FILES.length} static + 3d + schedule.json).`);
