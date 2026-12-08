#!/usr/bin/env node
/**
 * Собирает public/app.js + public/core.js в один классический скрипт public/app.bundle.js для старых Android:
 * ES-модули, `?.`, `??`, `catch {}` и т. п. там не разбираются (SyntaxError → приложение «грузится вечно»).
 * Исходники остаются современными — после правок app.js/core.js запустите:  npm run build:client
 * В index.html версия бандла (?v=…) обновляется автоматически, чтобы Telegram не держал старый файл в кэше.
 */
// esbuild приходит вместе с wrangler (devDependency), отдельно ставить не нужно
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

export const TARGET = 'chrome58';
/** Все исходники, которые попадают в бандл: изменение любого требует пересборки. */
export const BUNDLE_SOURCES = ['public/app.js', 'public/core.js', 'public/layout-v2.js'];
export async function sourceHash() {
  const parts = [];
  for (const path of BUNDLE_SOURCES) parts.push(await read(path));
  
  // Безопасный поиск \(\r\\)n через коды символов String.fromCharCode(13, 10)
  const rnTarget = String.fromCharCode(13) + String.fromCharCode(10);
  const nTarget = String.fromCharCode(10);
  
  return createHash('sha256').update(parts.join(nTarget).split(rnTarget).join(nTarget)).digest('hex').slice(0, 16);
}

const polyfills = await read('tools/polyfills.js');

// Преобразуем URL в корректный абсолютный путь для esbuild на Windows
const entryPointPath = fileURLToPath(new URL('public/app.js', root));

const result = await build({
  entryPoints: [entryPointPath], 
  bundle: true,
  write: false,
  format: 'iife',
  target: [TARGET],
  charset: 'utf8',
  legalComments: 'none',
  banner: { js: `/* build-src-hash: ${await sourceHash()} · target ${TARGET} · НЕ РЕДАКТИРОВАТЬ: npm run build:client */\n${polyfills}` },
});

const code = result.outputFiles[0].text;
await writeFile(new URL('public/app.bundle.js', root), code);

const version = createHash('sha256').update(code).digest('hex').slice(0, 8);
const html = await read('public/index.html');
if (!/\/app\.bundle\.js\?v=[0-9a-f]+/.test(html)) throw new Error('в index.html нет ссылки /app.bundle.js?v=…');
await writeFile(new URL('public/index.html', root), html.replace(/\/app\.bundle\.js\?v=[0-9a-f]+/, `/app.bundle.js?v=${version}`));
console.log(`app.bundle.js: ${(code.length / 1024).toFixed(1)} КБ, версия ${version}, цель ${TARGET}`);