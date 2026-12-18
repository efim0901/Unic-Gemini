import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeLiveIslandState,
  computeUpcomingExamBadge,
  countStoredReactions,
  formatGroupShareText,
  formatLessonShareText,
  lessonReactionKey,
  parseTelegramUser,
  toggleQuickTag,
} from '../public/core.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const day = [
  { pair: 1, start: '09:00', end: '10:35', subject: 'Социальная психология', room: '1-22' },
  { pair: 2, start: '10:50', end: '12:25', subject: 'Маркетинг', room: '2-14' },
  { pair: 3, start: '12:55', end: '14:30', subject: 'Экономика', room: '3-10' },
];

test('computeLiveIslandState tracks active, upcoming, break, done and idle states', () => {
  const idleOtherDay = computeLiveIslandState(day, 10 * 60, { isToday: false, groupName: 'Р-11' });
  assert.equal(idleOtherDay.visible, false);

  const beforeFirst = computeLiveIslandState(day, 8 * 60 + 25, { isToday: true, groupName: 'Р-11' });
  assert.equal(beforeFirst.visible, true);
  assert.equal(beforeFirst.kind, 'before');
  assert.match(beforeFirst.label, /Социальная психология · 1-22/);
  assert.equal(beforeFirst.meta, 'через 35 мин');

  const active = computeLiveIslandState(day, 9 * 60 + 45, { isToday: true, groupName: 'Р-11' });
  assert.equal(active.visible, true);
  assert.equal(active.kind, 'now');
  assert.match(active.label, /Р-11 · 1-я пара · 1-22/);
  assert.equal(active.meta, 'ещё 50 мин');
  assert.ok(active.progress > 40 && active.progress < 55);

  const onBreak = computeLiveIslandState(day, 12 * 60 + 40, { isToday: true, groupName: 'Р-11' });
  assert.equal(onBreak.visible, true);
  assert.equal(onBreak.kind, 'break');
  assert.match(onBreak.label, /Экономика · 3-10/);
  assert.equal(onBreak.meta, 'через 15 мин');
  assert.equal(onBreak.progress, 50);

  const afterAll = computeLiveIslandState(day, 16 * 60, { isToday: true, groupName: 'Р-11' });
  assert.equal(afterAll.visible, true);
  assert.equal(afterAll.kind, 'done');
  assert.equal(afterAll.meta, 'свободно');
  assert.equal(afterAll.progress, 100);
});

test('toggleQuickTag adds and removes tags cleanly without duplicating brackets', () => {
  assert.equal(toggleQuickTag('Маркетинг', 'Важно'), 'Маркетинг [Важно]');
  assert.equal(toggleQuickTag('Маркетинг [Важно]', 'Взять ноутбук'), 'Маркетинг [Важно] [Взять ноутбук]');
  assert.equal(toggleQuickTag('Маркетинг [Важно] [Взять ноутбук]', 'важно'), 'Маркетинг [Взять ноутбук]');
  assert.equal(toggleQuickTag('[Контрольная]', 'Контрольная'), '');
  assert.equal(toggleQuickTag('', 'Контрольная'), '[Контрольная]');
});

test('computeUpcomingExamBadge returns countdown for exams within window', () => {
  assert.deepEqual(computeUpcomingExamBadge([], '2026-12-14', 3), { count: 0, daysLeft: null, label: '' });
  assert.deepEqual(
    computeUpcomingExamBadge([{ date: '2026-12-20' }], '2026-12-14', 3),
    { count: 0, daysLeft: null, label: '' },
  );
  assert.deepEqual(
    computeUpcomingExamBadge([{ date: '2026-12-16' }, { date: '2026-12-17' }], '2026-12-14', 3),
    { count: 2, daysLeft: 2, label: '2д' },
  );
  assert.deepEqual(
    computeUpcomingExamBadge([{ date: '2026-12-14' }], '2026-12-14', 3),
    { count: 1, daysLeft: 0, label: '!' },
  );
});

test('lessonReactionKey and formatLessonShareText produce stable keys and clean TG text', () => {
  const key = lessonReactionKey('2026-12-07', { start: '10:50', subject: 'Маркетинг', subgroup: '1 п/г' });
  assert.equal(key, '2026-12-07|10:50|маркетинг|1 п/г');

  const text = formatLessonShareText(
    { pair: '2', start: '10:50', end: '12:25', subject: 'Маркетинг', type: 'Практика', room: '2-14', teacher: 'доц. Иванов И.И.' },
    { dateLabel: '7 декабря', groupName: 'Р-11' },
  );
  assert.match(text, /Р-11 · 7 декабря/);
  assert.match(text, /2-я пара · 10:50–12:25 · Маркетинг/);
  assert.match(text, /Практика · ауд\. 2-14 · доц\. Иванов И\.И\./);
});

test('parseTelegramUser, countStoredReactions and formatGroupShareText handle edge cases safely', () => {
  assert.equal(parseTelegramUser(null), null);
  assert.equal(parseTelegramUser({}), null);
  assert.deepEqual(
    parseTelegramUser({
      id: 42,
      first_name: 'Иван',
      last_name: 'Петров',
      username: '@ivan_p',
      photo_url: 'https://t.me/i/userpic/ivan.jpg',
    }),
    {
      id: 42,
      firstName: 'Иван',
      lastName: 'Петров',
      fullName: 'Иван Петров',
      username: 'ivan_p',
      photoUrl: 'https://t.me/i/userpic/ivan.jpg',
      initials: 'ИП',
    },
  );
  // Reject non-https avatar URLs
  assert.equal(parseTelegramUser({ first_name: 'Анна', photo_url: 'javascript:alert(1)' }).photoUrl, '');

  assert.equal(countStoredReactions({ a: ['was', 'hw'], b: 'pin', c: [] }), 3);
  assert.equal(countStoredReactions(null), 0);

  const share = formatGroupShareText({ group: 'И-21', facultyShort: 'ФЭУ', weekType: 'под чертой', url: 'https://unic.app/?group=И-21' });
  assert.match(share, /Расписание группы И-21 \(ФЭУ\)/);
  assert.match(share, /под чертой/);
  assert.match(share, /https:\/\/unic\.app\/\?group=И-21/);
});

test('HTML and CSS include Calm Studio Matte sticky dock, BTEU default palette, real TG profile card, switches, sheet handles, and v4 TG widgets', () => {
  const html = read('public/index.html');
  assert.match(html, /id="scheduleStickyDock"/);
  assert.match(html, /id="liveStatusIsland"/);
  assert.match(html, /id="dockDateChip"/);
  assert.match(html, /id="examsTabBadge"/);
  assert.match(html, /id="scrollDatePill"/);
  assert.match(html, /id="pullRefreshIndicator"/);
  assert.match(html, /id="profileIdentityCard" hidden/);
  assert.match(html, /id="tgProfileAvatar"/);
  assert.match(html, /id="tgProfilePhoto"/);
  assert.match(html, /id="tgProfileName"/);
  assert.match(html, /id="tgSyncBadge"/);
  assert.match(html, /id="tgShareGroupBtn"/);
  assert.match(html, /id="rowShareSchedule"/);
  assert.match(html, /id="tgSyncNote"/);
  assert.match(html, /<strong>БТЭУ<\/strong>/);
  assert.match(html, /id="prefLiveIslandSwitch"/);
  assert.match(html, /id="prefCompactDaySwitch"/);
  assert.match(html, /id="prefHapticsSwitch"/);
  assert.match(html, /id="ovQuickTags"/);
  assert.match(html, /id="lessonCtxBackdrop"/);
  assert.match(html, /id="unicToast"/);
  assert.ok((html.match(/class="sheet-drag-handle"/g) || []).length >= 4);

  const androidHtml = read('android/app/src/main/assets/www/index.html');
  assert.match(androidHtml, /<link rel="stylesheet" href="\/android-liquid-glass\.css">/);
});
