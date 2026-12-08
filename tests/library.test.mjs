import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseOai, matchSubject, normalize } from '../tools/library-lib.mjs';

const xml = `<OAI-PMH><ListRecords>
<record><header><identifier>oai:x:1</identifier></header><metadata><oai_dc:dc>
<dc:title>Высшая математика : практикум</dc:title><dc:creator>Иванов, И.И.</dc:creator><dc:subject>Математика</dc:subject>
<dc:type>Учебное пособие</dc:type><dc:date>2019</dc:date><dc:identifier>http://lib.i-bteu.by/handle/22092014/10</dc:identifier></oai_dc:dc></metadata></record>
<record><header status="deleted"><identifier>oai:x:2</identifier></header></record>
<record><header><identifier>oai:x:3</identifier></header><metadata><oai_dc:dc>
<dc:title>Мобильный маркетинг &amp; реклама</dc:title><dc:type>Статья</dc:type><dc:date>2015-06-03</dc:date><dc:identifier>http://lib.i-bteu.by/handle/22092014/1978</dc:identifier></oai_dc:dc></metadata></record>
<resumptionToken completeListSize="2">abc|123</resumptionToken></ListRecords></OAI-PMH>`;

test('разбор OAI: записи, удалённые пропускаются, токен возобновления', () => {
  const { records, token } = parseOai(xml);
  assert.equal(records.length, 2);
  assert.equal(records[0].handle, '/handle/22092014/10');
  assert.equal(records[1].title, 'Мобильный маркетинг & реклама');
  assert.equal(records[1].year, '2015');
  assert.equal(token, 'abc|123');
});

test('сопоставление предмета: опечатки и скобки не мешают, пособия выше статей', () => {
  const recs = parseOai(xml).records;
  assert.equal(matchSubject('Высшая математика', recs)[0].handle, '/handle/22092014/10');
  assert.equal(matchSubject('Програмирование на платформе 1с', recs).length, 0);
  assert.equal(matchSubject('Мобильный маркетинг (дополнительно)', recs)[0].handle, '/handle/22092014/1978');
  assert.equal(normalize('Ёлка (нем.яз.)'), 'елка');
});

test('однословный предмет требует точного совпадения основы', () => {
  const recs = parseOai(xml).records;
  assert.equal(matchSubject('Политология', recs).length, 0);
});

import { parseSets } from '../tools/library-lib.mjs';
test('разбор ListSets: наборы и токен следующей страницы', () => {
  const xml = '<ListSets><set><setSpec>com_22092014_6</setSpec><setName>Издания &amp; кафедры</setName></set><set><setSpec>col_22092014_9</setSpec><setName>Коллекция</setName></set><resumptionToken completeListSize="811" cursor="0">////100</resumptionToken></ListSets>';
  const { sets, token } = parseSets(xml);
  assert.deepEqual(sets[0], { spec: 'com_22092014_6', name: 'Издания & кафедры' });
  assert.equal(sets.length, 2);
  assert.equal(token, '////100');
});

test('разбор OAI: наборы записи берутся из заголовка', () => {
  const x = '<record><header><identifier>oai:x:9</identifier><setSpec>com_1</setSpec><setSpec>col_2</setSpec></header><metadata><oai_dc:dc><dc:title>T</dc:title><dc:identifier>http://lib.i-bteu.by/handle/22092014/9</dc:identifier></oai_dc:dc></metadata></record>';
  assert.deepEqual(parseOai(x).records[0].sets, ['com_1', 'col_2']);
});