/**
 * Новый дизайн расписания: лента дня, неделя на общей шкале времени, звонки лентой.
 * Только построение разметки по данным — без DOM и состояния, поэтому всё проверяется в node --test.
 * Классический вид остаётся в app.js (lessonCard, renderWeek, renderCalls) и включается в профиле.
 */

import { escapeHtml, formatMinutes, minutesOf, pairHours, teacherParts, typeTone, SHORT_BREAK_MINUTES } from './core.js';

export const DESIGN_KEY = 'unic.design.v1';
export const DESIGNS = ['v2', 'classic'];
export const DEFAULT_DESIGN = 'v2';

/** Сохранённый выбор оформления; всё незнакомое → новое оформление. */
export function normalizeDesign(value) {
  return DESIGNS.includes(value) ? value : DEFAULT_DESIGN;
}

const SPATIAL_FORM_KINDS = ['signal', 'search', 'chill', 'exams', 'calls'];

function formRig(kind) {
  if (kind === 'signal') {
    return `<span class="sf-rig sf-rig-signal" aria-hidden="true">
        <span class="sf-core-glass sf-core-ring"></span>
        <img class="sf-model sf-model-back" src="/assets/3d/orbit.webp" alt="" decoding="async" onerror="this.style.display='none'">
        <img class="sf-model sf-model-main" src="/assets/3d/ribbon.webp" alt="" decoding="async" onerror="this.style.display='none'">
      </span>`;
  }
  if (kind === 'search') {
    return `<span class="sf-rig sf-rig-search" aria-hidden="true">
        <span class="sf-core-glass sf-core-orb"></span>
        <img class="sf-model sf-model-main" src="/assets/hero-sphere.webp" alt="" decoding="async" onerror="this.style.display='none'">
        <img class="sf-model sf-model-ring" src="/assets/hero-ring.webp" alt="" decoding="async" onerror="this.style.display='none'">
        <span class="sf-orb-satellite"></span>
      </span>`;
  }
  if (kind === 'chill') {
    return `<span class="sf-rig sf-rig-chill" aria-hidden="true">
        <span class="sf-core-glass sf-core-flow"></span>
        <img class="sf-model sf-model-back" src="/assets/hero-sphere.webp" alt="" decoding="async" onerror="this.style.display='none'">
        <img class="sf-model sf-model-main" src="/assets/3d/flow.webp" alt="" decoding="async" onerror="this.style.display='none'">
      </span>`;
  }
  if (kind === 'exams') {
    return `<span class="sf-rig sf-rig-exams" aria-hidden="true">
        <span class="sf-core-glass sf-core-crystal"></span>
        <img class="sf-model sf-model-main" src="/assets/3d/crystal.webp" alt="" decoding="async" onerror="this.style.display='none'">
      </span>`;
  }
  return `<span class="sf-rig sf-rig-calls" aria-hidden="true">
      <span class="sf-core-glass sf-core-orb"></span>
      <img class="sf-model sf-model-back" src="/assets/hero-sphere.webp" alt="" decoding="async" onerror="this.style.display='none'">
      <img class="sf-model sf-model-main" src="/assets/3d/orbit.webp" alt="" decoding="async" onerror="this.style.display='none'">
    </span>`;
}

/** Пространственная 3D-форма для пустых состояний и экранов ошибок. */
export function spatialForm(kind = 'signal', { compact = false } = {}) {
  const safeKind = SPATIAL_FORM_KINDS.includes(kind) ? kind : 'signal';
  return `<div class="sf-wrap${compact ? ' is-compact' : ''}">
      <button class="sf-stage-btn" type="button" data-spatial-form data-form-kind="${safeKind}" aria-label="Анимированная 3D-форма">
        <span class="sf-ambient" aria-hidden="true"></span>
        <span class="sf-orbit sf-orbit-back" aria-hidden="true"><i class="sf-orbit-ring"></i></span>
        ${formRig(safeKind)}
        <span class="sf-orbit sf-orbit-front" aria-hidden="true"><i class="sf-orbit-ring"></i><i class="sf-orbit-node"></i></span>
        <span class="sf-wave" aria-hidden="true"><i></i><i></i></span>
      </button>
    </div>`;
}

/** Перерыв между парами: короткий, большой (обеденный) или «окно» вместо пропущенной пары. */
export function gapKind(minutes) {
  if (minutes >= 60) return 'window';
  if (minutes >= 25) return 'big';
  return 'short';
}

export function gapLabel(minutes) {
  const kind = gapKind(minutes);
  if (kind === 'window') return `Окно ${formatMinutes(minutes)}`;
  if (kind === 'big') return `Большой перерыв ${formatMinutes(minutes)}`;
  return `Перерыв ${formatMinutes(minutes)}`;
}

function teacherLinks(raw) {
  return teacherParts(raw)
    .map((part) => (part.key
      ? `<button class="teacher-link" type="button" data-teacher="${escapeHtml(part.key)}" data-label="${escapeHtml(part.text)}">${escapeHtml(part.text)}</button>`
      : escapeHtml(part.text)))
    .join('');
}

function itemKicker(item) {
  if (item.exam) return escapeHtml(item.type || 'Зачёт');
  const type = item.type ? escapeHtml(item.type) : 'Пара';
  return item.pair ? `${type}<span class="l2-pair">${item.pair}-я пара</span>` : type;
}

/** Подпись идущей пары: «1-й час · ещё 25 мин» и время окончания. Сама шкала — в колонке времени. */
export function pairProgress(item, minutes) {
  const hours = pairHours({ start: item.start, end: item.end });
  const current = hours.find((h) => minutes >= h.from && minutes < h.to);
  let label;
  if (current) {
    const left = formatMinutes(current.to - minutes);
    label = current.of === 2 ? `${current.n}-й час · ещё ${left}` : `Ещё ${left}`;
  } else {
    const next = hours.find((h) => h.from > minutes);
    label = next ? `Перемена · ещё ${formatMinutes(next.from - minutes)}` : 'Заканчивается';
  }
  return `<div class="l2-progress-label"><span>${escapeHtml(label)}</span><span>до ${escapeHtml(item.end)}</span></div>`;
}

function lessonBlock(item, { live, minutes, notes }) {
  const tone = item.exam ? 'exam' : typeTone(item.type);
  const room = item.room ? `<span class="l2-room">${escapeHtml(item.room)}</span>` : '';
  const teacher = item.teacher ? `<span class="l2-teacher teacher-names">${teacherLinks(item.teacher)}</span>` : '';
  const extra = item.subgroup ? `<span class="l2-sub">${escapeHtml(item.subgroup)}</span>` : '';
  const edit = item._ovKey && !item.exam ? `<button class="ov-edit" type="button" data-ov-edit="${escapeHtml(item._ovKey)}" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>` : '';
  const ownNote = item.custom ? 'моя пара' : item.edited ? 'изменено вами' : '';
  const noteText = [notes, ownNote].filter(Boolean).join(' · ');
  return `<article class="l2-card${live ? ' is-now' : ''}${item.edited ? ' is-edited' : ''}" data-tone="${tone}">
      ${edit}
      <div class="l2-kicker">${itemKicker(item)}</div>
      <h3 class="l2-subject">${escapeHtml(item.subject || 'Пара')}</h3>
      ${room || teacher || extra ? `<div class="l2-meta">${room}${teacher}${extra}</div>` : ''}
      ${noteText ? `<span class="note-chip">${escapeHtml(noteText)}</span>` : ''}
      ${live && item.end ? pairProgress(item, minutes) : ''}
    </article>`;
}

/**
 * Колонка времени пары: начало, вертикальная шкала академических часов (с переменой между ними), конец.
 * state: '' | 'now' | 'done'; заполнение шкалы — только у идущей и прошедшей пары.
 */
export function timeColumn(start, end, { state = '', minutes = 0 } = {}) {
  let track = '';
  if (start && end) {
    const hours = pairHours({ start, end });
    const parts = [];
    hours.forEach((h, k) => {
      const fill = state === 'done' ? 1 : state === 'now' ? Math.max(0, Math.min(1, (minutes - h.from) / (h.to - h.from))) : 0;
      parts.push(`<i class="t2-hour" style="-webkit-box-flex:${h.to - h.from};flex:${h.to - h.from} 1 0"><b style="height:${(fill * 100).toFixed(1)}%"></b></i>`);
      if (k === 0 && hours.length === 2) parts.push(`<i class="t2-short" style="-webkit-box-flex:${SHORT_BREAK_MINUTES};flex:${SHORT_BREAK_MINUTES} 1 0"></i>`);
    });
    track = `<span class="t2-track" aria-hidden="true">${parts.join('')}</span>`;
  }
  return `<div class="t2${state ? ` is-${state}` : ''}"><b class="t2-start">${escapeHtml(start || '')}</b>${track}${end ? `<span class="t2-end">${escapeHtml(end)}</span>` : ''}</div>`;
}

/** Группирует пары по времени начала: подгруппы и языковые потоки одной пары — в одном слоте. */
export function groupSlots(items) {
  const slots = [];
  items.forEach((item) => {
    const last = slots[slots.length - 1];
    if (last && last.start === item.start) {
      last.items.push(item);
      if (item.end && (!last.end || minutesOf(item.end) > minutesOf(last.end))) last.end = item.end;
    } else {
      slots.push({ start: item.start, end: item.end || '', items: [item] });
    }
  });
  return slots;
}

function slotState(slot, isToday, minutes) {
  if (!isToday || slot.items.every((item) => item.exam)) return '';
  const from = minutesOf(slot.start);
  const to = slot.end ? minutesOf(slot.end) : from;
  if (minutes >= to) return 'done';
  if (minutes >= from) return 'now';
  return '';
}

/**
 * Лента дня. items — пары и события сессии по порядку; notesOf(item) — пометки «с 12.10 · по учебному плану».
 * Возвращает разметку для #scheduleBody: сводка, слоты с перерывами, итог дня.
 */
export function dayRail(items, { isToday = false, minutes = 0, notesOf = () => '' } = {}) {
  const slots = groupSlots(items);
  const lessons = items.filter((item) => !item.exam);
  const first = slots[0];
  const lastEnd = slots.reduce((acc, slot) => (slot.end && (!acc || minutesOf(slot.end) > minutesOf(acc)) ? slot.end : acc), '');
  const states = slots.map((slot) => slotState(slot, isToday, minutes));

  const chips = [];
  if (lessons.length) chips.push(`<span class="d2-chip">${pairsWord(lessons.length)}</span>`);
  if (first && lastEnd) chips.push(`<span class="d2-chip">${escapeHtml(first.start)} — ${escapeHtml(lastEnd)}</span>`);
  const nowIndex = states.indexOf('now');
  if (isToday && nowIndex >= 0) {
    const pair = slots[nowIndex].items[0].pair;
    chips.push(`<span class="d2-chip is-live"><i></i>${pair ? `Сейчас ${pair}-я пара` : 'Идёт занятие'}</span>`);
  } else if (isToday && first && minutes < minutesOf(first.start)) {
    chips.push(`<span class="d2-chip is-soon">Начало через ${formatMinutes(minutesOf(first.start) - minutes)}</span>`);
  } else if (isToday && lastEnd && minutes >= minutesOf(lastEnd)) {
    chips.push('<span class="d2-chip is-done">Пары закончились</span>');
  }

  const rows = [];
  // До первой пары: подсказка «куда идти» сверху ленты
  if (isToday && first && minutes < minutesOf(first.start) && minutesOf(first.start) - minutes <= 180) {
    rows.push(nextHint(first, minutesOf(first.start) - minutes, 'До первой пары'));
  }
  slots.forEach((slot, index) => {
    const st = states[index];
    const cards = slot.items.map((item) => lessonBlock(item, { live: st === 'now', minutes, notes: notesOf(item) })).join('');
    rows.push(`<li class="d2-slot${st ? ` is-${st}` : ''}" data-slot-index="${index}" style="--i:${Math.min(index, 6)}">
        ${timeColumn(slot.start, slot.end, { state: st, minutes })}
        <div class="d2-cards">${cards}</div>
      </li>`);
    const next = slots[index + 1];
    if (next && slot.end) {
      const gap = minutesOf(next.start) - minutesOf(slot.end);
      if (gap > 0) {
        const inGap = isToday && minutes >= minutesOf(slot.end) && minutes < minutesOf(next.start);
        if (inGap) {
          rows.push(nextHint(next, minutesOf(next.start) - minutes, gapLabel(gap), gap));
        } else {
          rows.push(`<li class="d2-gap is-${gapKind(gap)}${isToday && minutes >= minutesOf(next.start) ? ' is-done' : ''}" style="--i:${Math.min(index, 6)}"><span>${escapeHtml(gapLabel(gap))}</span>${gapKind(gap) === 'short' ? '' : `<small>${escapeHtml(slot.end)} — ${escapeHtml(next.start)}</small>`}</li>`);
        }
      }
    }
  });

  let end = '';
  if (lastEnd) {
    end = isToday && minutes >= minutesOf(lastEnd)
      ? 'На сегодня всё · хорошего вечера'
      : `Свободны с ${lastEnd}`;
  }
  return `<div class="d2">
      ${chips.length ? `<div class="d2-summary">${chips.join('')}</div>` : ''}
      <ol class="d2-rail">${rows.join('')}</ol>
      ${end ? `<p class="d2-end">${escapeHtml(end)}</p>` : ''}
    </div>`;
}

export function pairsWord(count) {
  const m10 = count % 10;
  const m100 = count % 100;
  if (m10 === 1 && m100 !== 11) return `${count} пара`;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${count} пары`;
  return `${count} пар`;
}

function spotlightKicker(item, slotIndex, state, isToday, waitMinutes = 0) {
  if (isToday && state === 'now') {
    return item.pair ? `Сейчас идёт · ${item.pair}-я пара` : 'Сейчас идёт';
  }
  if (item.exam) return item.type || 'Сессия';
  if (isToday && slotIndex === 0 && waitMinutes > 0 && waitMinutes <= 180) {
    return `До первой пары · через ${formatMinutes(waitMinutes)}`;
  }
  if (isToday && slotIndex > 0) {
    return item.pair ? `Следующая · ${item.pair}-я пара` : 'Следующая пара';
  }
  if (item.pair === 1) return isToday ? 'Первая пара сегодня' : 'Первая пара';
  return item.pair ? `${item.pair}-я пара` : (item.type || 'Занятие');
}

function spotlightEntry(item, { isNow, minutes, notes, showProgress = true }) {
  const details = [item.type, item.room ? `ауд. ${item.room}` : '', item.subgroup]
    .filter(Boolean)
    .map((part) => escapeHtml(part))
    .join(' · ');
  const teacher = item.teacher ? `<div class="v21-spot-teacher teacher-names">${teacherLinks(item.teacher)}</div>` : '';
  const edit = item._ovKey && !item.exam ? `<button class="ov-edit" type="button" data-ov-edit="${escapeHtml(item._ovKey)}" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>` : '';
  const ownNote = item.custom ? 'моя пара' : item.edited ? 'изменено вами' : '';
  let bar = '';
  if (showProgress && isNow && item.start && item.end) {
    const from = minutesOf(item.start);
    const to = minutesOf(item.end);
    const fill = to > from ? Math.max(0, Math.min(1, (minutes - from) / (to - from))) : 0;
    bar = `<div class="v21-spot-bar" aria-hidden="true"><b style="width:${(fill * 100).toFixed(1)}%"></b></div>${pairProgress(item, minutes)}`;
  }
  return `<div class="v21-spot-entry${item.edited ? ' is-edited' : ''}">
      ${edit}
      <div class="v21-spot-sub">${escapeHtml(item.subject || 'Пара')}</div>
      ${details ? `<div class="v21-spot-meta">${details}</div>` : ''}
      ${teacher}
      ${[notes, ownNote].filter(Boolean).length ? `<span class="note-chip">${escapeHtml([notes, ownNote].filter(Boolean).join(' · '))}</span>` : ''}
      ${bar}
    </div>`;
}

function countWindows(slots) {
  let windows = 0;
  for (let i = 0; i < slots.length - 1; i += 1) {
    if (!slots[i].end) continue;
    const gap = minutesOf(slots[i + 1].start) - minutesOf(slots[i].end);
    if (gapKind(gap) === 'window') windows += 1;
  }
  return windows;
}

function dayStepsMap(slots, states, isToday, activeIdx) {
  if (slots.length < 2) return '';
  const buttons = slots.map((slot, index) => {
    const first = slot.items[0];
    const st = states[index];
    const mark = first.exam ? examMark(first) : (first.pair || index + 1);
    const isFocus = isToday && index === activeIdx && st !== 'now';
    const cls = ['v21-step'];
    if (st === 'now') cls.push('is-now');
    else if (st === 'done') cls.push('is-done');
    else if (isFocus) cls.push('is-next');
    const title = first.subject || 'Занятие';
    const stateLabel = st === 'now' ? ' (идёт сейчас)' : st === 'done' ? ' (прошла)' : '';
    const aria = `${first.pair ? `${first.pair}-я пара` : 'Занятие'}, ${slot.start || ''}, ${title}${stateLabel}`;
    return `<button class="${cls.join(' ')}" type="button" data-jump-slot="${index}" aria-label="${escapeHtml(aria)}">
        <span class="v21-step-num">${escapeHtml(String(mark))}</span>
        <span class="v21-step-time">${escapeHtml(slot.start || '')}</span>
      </button>`;
  }).join('');
  return `<div class="v21-day-steps" role="group" aria-label="Переход к паре">${buttons}</div>`;
}

/** Экран дня: фокус текущего момента + быстрые переходы + полное расписание на день сразу на экране. */
export function daySpotlight(items, { isToday = false, minutes = 0, notesOf = () => '', heading = 'Занятия на сегодня' } = {}) {
  const slots = groupSlots(items);
  if (!slots.length) return '';
  const states = slots.map((slot) => slotState(slot, isToday, minutes));
  const lessons = items.filter((item) => !item.exam);
  const exams = items.filter((item) => item.exam);
  const firstSlot = slots[0];
  const lastEnd = slots.reduce((acc, slot) => (slot.end && (!acc || minutesOf(slot.end) > minutesOf(acc)) ? slot.end : acc), '');
  const span = firstSlot.start && lastEnd ? `${firstSlot.start}–${lastEnd}` : (firstSlot.start || '');
  const summaryParts = [];
  if (lessons.length) summaryParts.push(pairsWord(lessons.length));
  if (exams.length) summaryParts.push(`${exams.length} ${plural(exams.length, 'зачёт', 'зачёта', 'зачётов')}`);
  if (span) summaryParts.push(span);
  const summaryText = summaryParts.join(' · ');

  const nowIdx = isToday ? states.indexOf('now') : -1;
  const nextIdx = isToday ? states.indexOf('') : 0;
  const hasDone = isToday && states.some((st) => st === 'done');
  const allDone = isToday && nowIdx < 0 && nextIdx < 0 && hasDone;
  const inGap = isToday && nowIdx < 0 && nextIdx > 0 && slots[nextIdx - 1].end
    && minutes >= minutesOf(slots[nextIdx - 1].end) && minutes < minutesOf(slots[nextIdx].start);
  const beforeFirst = isToday && nowIdx < 0 && nextIdx === 0 && minutes < minutesOf(firstSlot.start);

  let spotCard = '';
  let activeStepIdx = nowIdx >= 0 ? nowIdx : nextIdx;

  if (isToday && nowIdx >= 0) {
    const slot = slots[nowIdx];
    const timeText = slot.end ? `${slot.start}–${slot.end}` : slot.start;
    const kicker = spotlightKicker(slot.items[0], nowIdx, 'now', true);
    const entries = slot.items.map((item) => spotlightEntry(item, { isNow: true, minutes, notes: notesOf(item), showProgress: true })).join('');
    const nextUp = nowIdx + 1 < slots.length ? slots[nowIdx + 1] : null;
    const nextHintLine = nextUp
      ? `<div class="v21-spot-meta v21-spot-next-inline">Далее в ${escapeHtml(nextUp.start)}: ${escapeHtml(nextUp.items[0].subject || 'Пара')}${nextUp.items[0].room ? ` · ауд. ${escapeHtml(nextUp.items[0].room)}` : ''}</div>`
      : '';
    spotCard = `<article class="v21-spot is-now" data-jump-slot="${nowIdx}">
        <div class="v21-spot-head">
          <div class="v21-spot-kicker"><i class="v21-live-dot" aria-hidden="true"></i>${escapeHtml(kicker)}</div>
          <div class="v21-spot-time">${escapeHtml(timeText)}</div>
        </div>
        ${entries}
        ${nextHintLine}
      </article>`;
  } else if (inGap) {
    const prevSlot = slots[nextIdx - 1];
    const nextSlot = slots[nextIdx];
    const gapTotal = minutesOf(nextSlot.start) - minutesOf(prevSlot.end);
    const gapLeft = minutesOf(nextSlot.start) - minutes;
    const fill = gapTotal > 0 ? Math.max(0, Math.min(1, 1 - gapLeft / gapTotal)) : 0;
    const nextTime = nextSlot.end ? `${nextSlot.start}–${nextSlot.end}` : nextSlot.start;
    const entries = nextSlot.items.map((item) => spotlightEntry(item, { isNow: false, minutes, notes: notesOf(item), showProgress: false })).join('');
    spotCard = `<article class="v21-spot is-break" data-jump-slot="${nextIdx}">
        <div class="v21-spot-head">
          <div class="v21-spot-kicker">${escapeHtml(gapLabel(gapTotal))} · через ${escapeHtml(formatMinutes(gapLeft))}</div>
          <div class="v21-spot-time">${escapeHtml(nextTime)}</div>
        </div>
        <div class="v21-spot-bar is-accent" aria-hidden="true"><b style="width:${(fill * 100).toFixed(1)}%"></b></div>
        <div class="v21-spot-next-label">Далее по расписанию</div>
        ${entries}
      </article>`;
  } else if (beforeFirst) {
    const wait = minutesOf(firstSlot.start) - minutes;
    const timeText = firstSlot.end ? `${firstSlot.start}–${firstSlot.end}` : firstSlot.start;
    const kicker = spotlightKicker(firstSlot.items[0], 0, '', true, wait);
    const entries = firstSlot.items.map((item) => spotlightEntry(item, { isNow: false, minutes, notes: notesOf(item), showProgress: false })).join('');
    spotCard = `<article class="v21-spot is-soon${wait > 180 ? ' is-desktop-only-spot' : ''}" data-jump-slot="0">
        <div class="v21-spot-head">
          <div class="v21-spot-kicker">${escapeHtml(kicker)}</div>
          <div class="v21-spot-time">${escapeHtml(timeText)}</div>
        </div>
        ${entries}
      </article>`;
  } else if (allDone) {
    activeStepIdx = -1;
    spotCard = `<article class="v21-spot is-done">
        <div class="v21-spot-head">
          <div class="v21-spot-kicker">Пары закончились</div>
          <div class="v21-spot-time">${escapeHtml(lastEnd ? `с ${lastEnd}` : 'Готово')}</div>
        </div>
        <div class="v21-spot-sub">На сегодня всё</div>
        <div class="v21-spot-meta">${escapeHtml(lessons.length ? `${pairsWord(lessons.length)} позади · расписание дня открыто ниже` : 'Все занятия на сегодня завершены')}</div>
      </article>`;
  } else {
    const windows = countWindows(slots);
    const firstItem = firstSlot.items[0];
    const cadence = lessons.length
      ? `${pairsWord(lessons.length)}${windows ? ` · ${windows} ${plural(windows, 'окно', 'окна', 'окон')}` : (slots.length > 1 ? ' · без окон' : '')}`
      : `${slots.length} ${plural(slots.length, 'событие', 'события', 'событий')}`;
    const firstHint = [firstSlot.start ? `Первая в ${firstSlot.start}` : '', firstItem.subject, firstItem.room ? `ауд. ${firstItem.room}` : ''].filter(Boolean).join(' · ');
    const finishHint = lastEnd ? `Окончание занятий в ${lastEnd}` : '';
    spotCard = `<article class="v21-spot is-overview is-desktop-only-spot">
        <div class="v21-spot-head">
          <div class="v21-spot-kicker">Сводка дня</div>
          <div class="v21-spot-time">${escapeHtml(span || firstSlot.start)}</div>
        </div>
        <div class="v21-spot-sub">${escapeHtml(cadence)}</div>
        ${firstHint ? `<div class="v21-spot-meta v21-spot-first">${escapeHtml(firstHint)}</div>` : ''}
        ${finishHint ? `<div class="v21-spot-meta">${escapeHtml(finishHint)}</div>` : ''}
      </article>`;
  }

  const remaining = isToday ? states.filter((st) => st !== 'done').length : slots.length;
  const railMeta = isToday
    ? (remaining > 0 ? `осталось ${remaining} из ${slots.length}` : 'день завершён')
    : 'по порядку';

  const steps = dayStepsMap(slots, states, isToday, activeStepIdx);
  const rail = dayRail(items, { isToday, minutes, notesOf });

  return `<div class="v21-day-grid">
      <div class="v21-day-main">
        <div class="v21-day-head">
          <h2 class="v21-sec-title">${escapeHtml(heading)}</h2>
          ${summaryText ? `<span class="v21-sec-meta">${escapeHtml(summaryText)}</span>` : ''}
        </div>
        ${spotCard}
        ${steps}
      </div>
      <div class="v21-rail-wrap is-open" id="v21DayRailWrap">
        <div class="v21-rail-head">
          <span>Все занятия дня</span>
          <span>${escapeHtml(railMeta)}</span>
        </div>
        ${rail}
      </div>
    </div>`;
}

/** Строка «Далее» в перерыве: сколько ждать и куда идти. */
function nextHint(slot, left, title, total = 0) {
  const item = slot.items[0];
  const where = item.room ? ` · ауд. ${item.room}` : '';
  const fill = total ? Math.max(0, Math.min(1, 1 - left / total)) : 0;
  return `<li class="d2-gap is-next">
      <div class="d2-next-head"><span>${escapeHtml(title)}</span><b>через ${escapeHtml(formatMinutes(left))}</b></div>
      ${total ? `<div class="d2-next-bar"><b style="width:${(fill * 100).toFixed(1)}%"></b></div>` : ''}
      <div class="d2-next-what">Далее: <b>${escapeHtml(item.subject || 'пара')}</b>${escapeHtml(where)}</div>
    </li>`;
}

function examMark(item) {
  return item.type === 'Консультация' || item.type === 'Защита курсовой' ? 'К' : 'З';
}

/**
 * Неделя списком дней. days: [{ iso, name, short, date, longDate, items, isToday, isPast }].
 * У каждого дня — тонкая полоса на общей для недели шкале (видно, какой день длиннее и где окна)
 * и короткий список пар; нажатие открывает день.
 */
export function weekStrips(days, { minutes = 0, title = '', sub = '' } = {}) {
  const all = days.reduce((acc, day) => acc.concat(day.items.filter((item) => item.start)), []);
  let from = 9 * 60;
  let to = 18 * 60;
  if (all.length) {
    from = Math.min(from, Math.floor(Math.min(...all.map((item) => minutesOf(item.start))) / 60) * 60);
    to = Math.max(to, Math.ceil(Math.max(...all.map((item) => minutesOf(item.end || item.start) + (item.end ? 0 : 60))) / 60) * 60);
  }
  const span = to - from;
  const pct = (value) => `${(((value - from) / span) * 100).toFixed(2)}%`;
  const ticks = [];
  for (let h = Math.ceil(from / 60); h * 60 <= to; h += 1) ticks.push(`<i class="w2-tick${h % 2 ? '' : ' is-major'}" style="left:${pct(h * 60)}"></i>`);

  const cards = days.map((day, index) => {
    const items = day.items;
    const lessons = items.filter((item) => !item.exam);
    const timed = items.filter((item) => item.start);
    const lastEnd = items.reduce((acc, item) => (item.end && item.end > acc ? item.end : acc), '');
    const head = `<div class="w2-head-row">
        <span class="w2-name"><b>${escapeHtml(day.short)}</b><span>${escapeHtml(day.longDate || day.date)}</span>${day.isToday ? '<em class="w2-today">Сегодня</em>' : ''}</span>
        <span class="w2-meta">${items.length ? [lessons.length ? pairsWord(lessons.length) : '', timed.length && lastEnd ? `${escapeHtml(timed[0].start)}–${escapeHtml(lastEnd)}` : ''].filter(Boolean).join(' · ') : 'пар нет'}</span>
      </div>`;
    if (!items.length) {
      return `<li class="w2-day is-empty${day.isToday ? ' is-today' : ''}" style="--i:${Math.min(index, 6)}">${head}</li>`;
    }
    const segs = timed.map((item) => {
      const a = minutesOf(item.start);
      const b = item.end ? minutesOf(item.end) : a + 60;
      const tone = item.exam ? 'exam' : typeTone(item.type);
      return `<i class="w2-seg${day.isToday && b <= minutes ? ' is-past' : ''}" data-tone="${tone}" style="left:${pct(a)};width:calc(${pct(b)} - ${pct(a)})"></i>`;
    }).join('');
    const nowLine = day.isToday && minutes > from && minutes < to ? `<span class="w2-now" style="left:${pct(minutes)}"></span>` : '';
    const rows = items.map((item) => {
      const tone = item.exam ? 'exam' : typeTone(item.type);
      const done = day.isToday && item.end && minutesOf(item.end) <= minutes;
      const live = day.isToday && item.end && minutesOf(item.start) <= minutes && minutes < minutesOf(item.end);
      const num = item.exam ? examMark(item) : item.pair || '·';
      return `<li class="w2-item${done ? ' is-done' : ''}${live ? ' is-now' : ''}" data-tone="${tone}">
          <span class="w2-num">${escapeHtml(String(num))}</span>
          <span class="w2-time">${escapeHtml(item.start || '')}</span>
          <span class="w2-subject">${escapeHtml(item.subject || 'Пара')}</span>
          ${item.room ? `<span class="w2-room">${escapeHtml(item.room)}</span>` : ''}
        </li>`;
    }).join('');
    const aria = `${day.name}, ${day.longDate || day.date}: ${lessons.length ? pairsWord(lessons.length) : 'события сессии'}. Открыть день`;
    return `<li class="w2-day${day.isToday ? ' is-today' : ''}${day.isPast ? ' is-past' : ''}" style="--i:${Math.min(index, 6)}" data-open-day="${escapeHtml(day.iso)}" role="button" tabindex="0" aria-label="${escapeHtml(aria)}">
        ${head}
        <div class="w2-bar" aria-hidden="true">${ticks.join('')}${segs}${nowLine}</div>
        <ol class="w2-list">${rows}</ol>
      </li>`;
  }).join('');

  return `<div class="w2">
      <div class="w2-head">
        <button class="icon-button" type="button" data-week-shift="-1" aria-label="Предыдущая неделя"><svg class="icon"><use href="#i-chevron-left"/></svg></button>
        <div class="w2-title"><b>${escapeHtml(title)}</b><span>${escapeHtml(sub)}</span></div>
        <button class="icon-button" type="button" data-week-shift="1" aria-label="Следующая неделя"><svg class="icon"><use href="#i-chevron-right"/></svg></button>
      </div>
      <div class="w2-legend" aria-hidden="true"><span data-tone="lecture">Лекция</span><span data-tone="practice">Практика</span><span data-tone="info">Инфочас</span><span data-tone="exam">Зачёт</span></div>
      <ol class="w2-days">${cards}</ol>
    </div>`;
}

/** Звонки лентой: пары с академическими часами, перемены и перерывы; текущий отрезок подсвечен. */
export function callsRail(calls, segments, now) {
  if (!calls || !calls.length) {
    return `<div class="empty">${spatialForm('calls')}<div class="empty-title">Звонки пока недоступны</div><div class="empty-sub">Расписание звонков появится, когда данные обновятся.</div></div>`;
  }
  const running = now.current;
  const rows = [];
  calls.forEach((call, index) => {
    const hours = pairHours(call);
    const pairNow = running && running.pair === call.pair && running.kind !== 'gap';
    const pairDone = now.minutes >= minutesOf(call.end);
    const hourRows = hours.map((h, k) => {
      const seg = segments.find((x) => x.kind === 'hour' && x.pair === call.pair && x.n === h.n);
      const isNow = running === seg;
      const label = h.of === 2 ? `${h.n}-й час` : 'Пара';
      const fill = isNow ? Math.max(0, Math.min(1, (now.minutes - h.from) / (h.to - h.from))) : 0;
      const row = `<div class="c2-hour${isNow ? ' is-now' : ''}${now.minutes >= h.to ? ' is-done' : ''}"><span>${label}</span><b>${escapeHtml(h.start)} — ${escapeHtml(h.end)}</b>${isNow ? `<i class="c2-fill" style="width:${(fill * 100).toFixed(1)}%"></i>` : ''}</div>`;
      const shortSeg = segments.find((x) => x.kind === 'short' && x.pair === call.pair);
      const short = k === 0 && hours.length === 2
        ? `<div class="c2-short${running === shortSeg ? ' is-now' : ''}">перемена ${SHORT_BREAK_MINUTES} мин</div>`
        : '';
      return row + short;
    }).join('');
    rows.push(`<li class="d2-slot${pairNow ? ' is-now' : pairDone ? ' is-done' : ''}" style="--i:${Math.min(index, 6)}">
        ${timeColumn(call.start, call.end, { state: pairNow ? 'now' : pairDone ? 'done' : '', minutes: now.minutes })}
        <div class="d2-cards"><article class="l2-card c2-card${pairNow ? ' is-now' : ''}" data-tone="practice">
          <div class="l2-kicker">${call.pair}-я пара${pairNow ? `<span class="l2-pair">до конца ${escapeHtml(formatMinutes(minutesOf(call.end) - now.minutes))}</span>` : ''}</div>
          <div class="c2-hours">${hourRows}</div>
        </article></div>
      </li>`);
    const next = calls[index + 1];
    if (next) {
      const gap = minutesOf(next.start) - minutesOf(call.end);
      const inGap = running && running.kind === 'gap' && running.from === minutesOf(call.end);
      if (gap > 0) {
        rows.push(`<li class="d2-gap is-${gapKind(gap)}${inGap ? ' is-live' : ''}${now.minutes >= minutesOf(next.start) ? ' is-done' : ''}"><span>${escapeHtml(gapLabel(gap))}</span>${inGap ? `<small>до ${next.pair}-й пары ${escapeHtml(formatMinutes(now.left))}</small>` : gapKind(gap) === 'short' ? '' : `<small>${escapeHtml(call.end)} — ${escapeHtml(next.start)}</small>`}</li>`);
      }
    }
  });
  const last = calls[calls.length - 1];
  return `<div class="d2 c2"><ol class="d2-rail">${rows.join('')}</ol>${last ? `<p class="d2-end">Окончание занятий в ${escapeHtml(last.end)}</p>` : ''}</div>`;
}

/* ══ Остальные экраны в новом оформлении: выбор группы, календарь, преподаватель, зачёты ══ */

const MONTHS_GEN = ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'];
const MONTHS_SHORT = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
const MONTHS_NOM = ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'];
const WEEKDAYS_SHORT = ['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'];

function isoParts(iso) {
  const [y, m, d] = String(iso).split('-').map(Number);
  return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), day: Date.UTC(y, m - 1, d) / 86400000 };
}

function plural(n, one, few, many) {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
}

/** «Прошло», «Сегодня», «Завтра», «Послезавтра», «Через 5 дней». */
export function untilLabel(iso, todayIso) {
  const diff = Math.round(isoParts(iso).day - isoParts(todayIso).day);
  if (diff < 0) return 'Прошло';
  if (diff === 0) return 'Сегодня';
  if (diff === 1) return 'Завтра';
  if (diff === 2) return 'Послезавтра';
  return `Через ${diff} ${plural(diff, 'день', 'дня', 'дней')}`;
}

/** Курс по названию группы: первая цифра (А-11 → 1, Z-51з → 5). */
export function courseOf(group) {
  const match = String(group).match(/(\d)/);
  return match ? Number(match[1]) : 0;
}

/* Латинские буквы, похожие на русские (раскладка не переключена), и дефис не мешают поиску: «p11» найдёт «Р-11». */
const LOOKALIKE = { a: 'а', b: 'в', c: 'с', e: 'е', h: 'н', k: 'к', m: 'м', o: 'о', p: 'р', t: 'т', x: 'х', y: 'у' };
export function searchKey(value) {
  return String(value || '').toLowerCase().replace(/[\s\-–—_.]+/g, '').replace(/[abcehkmoptxy]/g, (ch) => LOOKALIKE[ch]);
}

/**
 * Выбор группы: группы разложены по курсам, есть поиск.
 * Пустой результат поиска — понятная подсказка, а не пустая сетка.
 */
export function groupPicker(groups, { selected = null, query = '' } = {}) {
  const q = searchKey(query);
  const list = q ? groups.filter((group) => searchKey(group).includes(q)) : groups.slice();
  if (!list.length) {
    return `<div class="g2-empty">${spatialForm('search', { compact: true })}<div class="g2-empty-title">Группа не найдена</div><div class="g2-empty-sub">По запросу «${escapeHtml(query.trim())}» ничего не нашлось. Проверьте букву и номер, например «П-11».</div><button class="g2-empty-reset" type="button" data-clear-group-search>Сбросить поиск</button></div>`;
  }
  const byCourse = new Map();
  for (const group of list) {
    const course = courseOf(group);
    if (!byCourse.has(course)) byCourse.set(course, []);
    byCourse.get(course).push(group);
  }
  return [...byCourse.keys()].sort((a, b) => a - b).map((course) => {
    const items = byCourse.get(course);
    const chips = items.map((group) => `<button class="g2-chip${group === selected ? ' is-active' : ''}" data-group="${escapeHtml(group)}" type="button" aria-pressed="${group === selected}">${escapeHtml(group)}</button>`).join('');
    return `<section class="g2-course"><h3 class="g2-course-title"><b>${course ? `${course} курс` : 'Другие'}</b><span>${items.length}</span></h3><div class="g2-grid">${chips}</div></section>`;
  }).join('');
}

/** Отметки под числом в календаре: до 4 чёрточек по числу пар и золотая точка, если в этот день зачёт. */
export function calendarMarks(pairs, exams = 0) {
  if (!pairs && !exams) return '';
  const bars = Math.min(pairs, 4);
  let html = '';
  for (let i = 0; i < bars; i += 1) html += '<i></i>';
  if (exams) html += '<i class="is-exam"></i>';
  return `<span class="cal2-marks" aria-hidden="true">${html}</span>`;
}

/**
 * Шторка преподавателя: дни карточками, как неделя; у пары — время, предмет, группы, аудитория.
 * days: [{ iso, label, date, items: [{ start, end, subject, type, room, meta }] }]
 */
export function teacherDays(days, { today = '', minutes = 0, status = null } = {}) {
  const chip = status
    ? `<div class="d2-summary tv2-summary"><span class="d2-chip${status.kind === 'now' ? ' is-live' : status.kind === 'next' ? ' is-soon' : ''}">${status.kind === 'now' ? '<i></i>' : ''}${escapeHtml(status.text)}</span></div>`
    : '';
  const filled = days.filter((day) => day.items.length);
  if (!filled.length) {
    return `${chip}<div class="g2-empty">${spatialForm('chill', { compact: true })}<div class="g2-empty-title">Свободная неделя</div><div class="g2-empty-sub">В ближайшие 7 дней пар в расписании не найдено.</div></div>`;
  }
  const cards = filled.map((day, index) => {
    const isToday = day.iso === today;
    const lastEnd = day.items.reduce((acc, item) => (item.end && item.end > acc ? item.end : acc), '');
    const rows = day.items.map((item) => {
      const done = isToday && item.end && minutesOf(item.end) <= minutes;
      const live = isToday && item.end && minutesOf(item.start) <= minutes && minutes < minutesOf(item.end);
      return `<li class="tv2-item${done ? ' is-done' : ''}${live ? ' is-now' : ''}" data-tone="${typeTone(item.type)}">
          <span class="tv2-time"><b>${escapeHtml(item.start || '')}</b>${item.end ? `<span>${escapeHtml(item.end)}</span>` : ''}</span>
          <span class="tv2-main"><b>${escapeHtml(item.subject || 'Пара')}</b>${item.meta ? `<span>${escapeHtml(item.meta)}</span>` : ''}</span>
          ${item.room ? `<span class="w2-room">${escapeHtml(item.room)}</span>` : ''}
        </li>`;
    }).join('');
    return `<li class="w2-day tv2-day${isToday ? ' is-today' : ''}" style="--i:${Math.min(index, 6)}">
        <div class="w2-head-row">
          <span class="w2-name"><b>${escapeHtml(day.label)}</b><span>${escapeHtml(day.date)}</span></span>
          <span class="w2-meta">${pairsWord(day.items.length)}${lastEnd ? ` · ${escapeHtml(day.items[0].start)}–${escapeHtml(lastEnd)}` : ''}</span>
        </div>
        <ol class="tv2-list">${rows}</ol>
      </li>`;
  }).join('');
  return `${chip}<ol class="w2-days tv2-days">${cards}</ol>`;
}

function examKind(item) {
  if (item.type === 'Консультация') return 'consult';
  if (item.type === 'Защита курсовой') return 'defence';
  return 'exam';
}

/**
 * Зачёты и защиты: по месяцам, слева — дата крупно, справа — тип, отсчёт, предмет, время и аудитория.
 * Ближайшее событие выделено. Подписи преподавателя — кнопками, как в расписании.
 */
export function examsList(items, { today = '' } = {}) {
  let month = '';
  const nextIndex = today ? items.findIndex((item) => item.date >= today) : 0;
  let prevDate = '';
  let html = '';
  const counts = {};
  for (const item of items) {
    const p = isoParts(item.date);
    const key = `${p.y}-${p.m}`;
    counts[key] = (counts[key] || 0) + 1;
  }
  items.forEach((item, index) => {
    const p = isoParts(item.date);
    const key = `${p.y}-${p.m}`;
    if (key !== month) {
      if (month) html += '</ol></section>';
      month = key;
      prevDate = '';
      html += `<section class="x2-month"><h3 class="x2-month-title"><b>${MONTHS_NOM[p.m - 1]} ${p.y}</b><span>${counts[key]} ${plural(counts[key], 'событие', 'события', 'событий')}</span></h3><ol class="x2-list">`;
    }
    const same = item.date === prevDate;
    prevDate = item.date;
    const meta = [
      item.start ? `<span class="x2-at"><svg class="icon icon-sm"><use href="#i-clock"/></svg>${escapeHtml(item.start)}</span>` : '',
      item.room ? `<span class="x2-at"><svg class="icon icon-sm"><use href="#i-pin"/></svg>${escapeHtml(item.room)}</span>` : '',
      item.teacher ? `<span class="x2-at x2-teacher"><svg class="icon icon-sm"><use href="#i-teacher"/></svg><span>${teacherLinks(item.teacher)}</span></span>` : '',
    ].join('');
    html += `<li class="x2-item${index === nextIndex ? ' is-next' : ''}${same ? ' is-same-day' : ''}" data-kind="${examKind(item)}" style="--i:${Math.min(index, 8)}">
        <span class="x2-date" aria-label="${p.d} ${MONTHS_GEN[p.m - 1]}"><b>${p.d}</b><span>${MONTHS_SHORT[p.m - 1]}</span><em>${WEEKDAYS_SHORT[p.weekday]}</em></span>
        <span class="x2-body">
          <span class="x2-top"><span class="x2-type">${escapeHtml(item.type || 'Зачёт')}</span><span class="x2-until">${escapeHtml(untilLabel(item.date, today))}</span></span>
          <b class="x2-subject">${escapeHtml(item.subject || 'Событие сессии')}</b>
          <span class="x2-meta">${meta}</span>
        </span>
      </li>`;
  });
  if (month) html += '</ol></section>';
  return `<div class="x2">${html}</div>`;
}
