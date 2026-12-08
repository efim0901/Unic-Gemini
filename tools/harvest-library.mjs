#!/usr/bin/env node
/* Выгрузка каталога электронной библиотеки БТЭУ (DSpace, OAI-PMH) и сопоставление с предметами расписания.
 *   node tools/harvest-library.mjs --list-sets            список всех наборов (com_… сообщества, col_… коллекции)
 *   node tools/harvest-library.mjs                        выгрузка по наборам DEFAULT_SETS
 *   node tools/harvest-library.mjs --sets=com_22092014_6,com_22092014_16
 *   node tools/harvest-library.mjs --all                  весь каталог (долго)
 *   node tools/harvest-library.mjs --from=2026-11-01      только записи, изменённые с этой даты
 * Результат: public/data/library.json. Нужен доступ в интернет. Не чаще одного запроса в секунду. */
import { readFileSync, writeFileSync } from 'node:fs';
import { parseOai, parseSets, matchSubject, normalize } from './library-lib.mjs';

const BASE = 'http://lib.i-bteu.by/oai/request';
/* Сообщества кафедр и факультетов из ListSets; com_… включает все вложенные коллекции. */
const DEFAULT_SETS = ['com_22092014_6', 'com_22092014_16', 'com_22092014_21', 'com_22092014_27', 'com_22092014_28', 'com_22092014_29', 'com_22092014_12', 'com_22092014_7', 'com_22092014_9', 'com_22092014_26', 'com_22092014_1041', 'com_22092014_18', 'com_22092014_20', 'com_22092014_177'];
const arg = (k) => (process.argv.find((a) => a === `--${k}` || a.startsWith(`--${k}=`)) || '').split('=')[1] ?? (process.argv.includes(`--${k}`) ? true : undefined);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function get(url) {
  for (let i = 0; i < 3; i++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': 'unic-schedule-harvester' } });
      if (res.ok) { await sleep(1000); return await res.text(); }
    } catch {}
    await sleep(1500 * (i + 1));
  }
  throw new Error(`Не удалось получить ${url}`);
}

if (arg('list-sets')) {
  let url = `${BASE}?verb=ListSets`;
  while (url) {
    const { sets, token } = parseSets(await get(url));
    for (const s of sets) console.log(`${s.spec}\t${s.name}`);
    url = token ? `${BASE}?verb=ListSets&resumptionToken=${encodeURIComponent(token)}` : null;
  }
  process.exit(0);
}

const sets = arg('all') ? [null] : (typeof arg('sets') === 'string' ? arg('sets').split(',') : DEFAULT_SETS);
const from = typeof arg('from') === 'string' ? arg('from') : '';
const byHandle = new Map();
for (const set of sets) {
  let url = `${BASE}?verb=ListRecords&metadataPrefix=oai_dc${set ? `&set=${set}` : ''}${from ? `&from=${from}` : ''}`;
  while (url) {
    const { records, token } = parseOai(await get(url));
    for (const r of records) byHandle.set(r.handle, r);
    console.log(`${set || 'весь каталог'}: всего уникальных записей ${byHandle.size}`);
    url = token ? `${BASE}?verb=ListRecords&resumptionToken=${encodeURIComponent(token)}` : null;
  }
}
/* Коллекции, названные как предмет (public/data/library-collections.json): записи оттуда берутся без угадывания по названию. */
let direct = {};
try { direct = JSON.parse(readFileSync(new URL('../public/data/library-collections.json', import.meta.url), 'utf8')); } catch {}
const directRecords = {};
for (const [subject, specs] of Object.entries(direct)) {
  const key = normalize(subject);
  directRecords[key] = [];
  for (const set of specs) {
    let url = `${BASE}?verb=ListRecords&metadataPrefix=oai_dc&set=${set}${from ? `&from=${from}` : ''}`;
    while (url) {
      const { records: part, token } = parseOai(await get(url));
      for (const r of part) { byHandle.set(r.handle, r); directRecords[key].push(r); }
      console.log(`${subject} <- ${set}: ${directRecords[key].length}`);
      url = token ? `${BASE}?verb=ListRecords&resumptionToken=${encodeURIComponent(token)}` : null;
    }
  }
}
const records = [...byHandle.values()];

const schedule = JSON.parse(readFileSync(new URL('../public/data/schedule.json', import.meta.url), 'utf8'));
const subjects = new Set();
for (const g of Object.values(schedule.groups)) for (const wk of Object.values(g.weeks)) for (const day of Object.values(wk)) for (const l of day) subjects.add(l.subject);

const bySubject = {};
for (const s of subjects) {
  const key = normalize(s);
  const own = (directRecords[key] || []).map((r) => ({ ...r, source: 'collection' }));
  const seen = new Set(own.map((r) => r.handle));
  const guessed = matchSubject(s, records).filter((r) => !seen.has(r.handle)).map((r) => ({ ...r, source: 'title' }));
  const found = [...own, ...guessed].slice(0, 12);
  if (found.length) bySubject[key] = found.map(({ handle, title, authors, year, type, source }) => ({ handle, title, authors, year, type, source }));
}
writeFileSync(new URL('../public/data/library.json', import.meta.url), JSON.stringify({ updated_at: new Date().toISOString(), base: 'http://lib.i-bteu.by', bySubject }));
console.log(`Записей: ${records.length}; предметов с находками: ${Object.keys(bySubject).length} из ${subjects.size}`);