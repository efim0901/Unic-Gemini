#!/usr/bin/env node
/**
 * Собирает клиентские исходники в классические ES2017-скрипты для старых Android:
 * - public/app.bundle.js и public/app.bundle-<hash>.js
 */
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFile, readdir, unlink, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');

export const TARGET = 'chrome58';
/** Все исходники, которые попадают в бандл: изменение любого требует пересборки. */
export const BUNDLE_SOURCES = ['public/app.js', 'public/core.js', 'public/layout-v2.js', 'public/overrides.js', 'public/overrides-ui.js'];

export async function sourceHash() {
  const parts = [];
  for (const path of BUNDLE_SOURCES) parts.push(await read(path));

  const rnTarget = String.fromCharCode(13) + String.fromCharCode(10);
  const nTarget = String.fromCharCode(10);

  return createHash('sha256').update(parts.join(nTarget).split(rnTarget).join(nTarget)).digest('hex').slice(0, 16);
}

const polyfills = await read('tools/polyfills.js');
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
const version = createHash('sha256').update(code).digest('hex').slice(0, 8);
const bundleFile = `app.bundle-${version}.js`;

await writeFile(new URL('public/app.bundle.js', root), code);

const publicDir = new URL('public/', root);
for (const name of await readdir(publicDir)) {
  if (/^app\.bundle-[0-9a-f]{8}\.js$/.test(name) && name !== bundleFile) {
    await unlink(new URL(`public/${name}`, root));
  }
}
await writeFile(new URL(`public/${bundleFile}`, root), code);

let html = await read('public/index.html');
const bundlePattern = /\/app\.bundle(?:-[0-9a-f]{8})?\.js\?v=[0-9a-f]+/;
if (!bundlePattern.test(html)) throw new Error('в index.html нет ссылки на версионированный app.bundle');
html = html.replace(bundlePattern, `/${bundleFile}?v=${version}`);
await writeFile(new URL('public/index.html', root), html);
console.log(`app.bundle.js: ${(code.length / 1024).toFixed(1)} КБ, файл ${bundleFile}, цель ${TARGET}`);