/**
 * Общая логика расписания БТЭУ ПК.
 *
 * Модуль не зависит от DOM и от среды исполнения: его импортируют
 * мини-приложение (браузер), Cloudflare Worker (бот и API) и тесты (Node).
 */

export const WEEK_TYPES = ['над чертой', 'под чертой'];

export const DAY_NAMES = {
  1: 'Понедельник',
  2: 'Вторник',
  3: 'Среда',
  4: 'Четверг',
  5: 'Пятница',
  6: 'Суббота',
  7: 'Воскресенье',
};

export const DAY_SHORT = { 1: 'Пн', 2: 'Вт', 3: 'Ср', 4: 'Чт', 5: 'Пт', 6: 'Сб', 7: 'Вс' };

/** Понедельник = 1 … воскресенье = 7 (ISO). */
export function isoWeekday(date) {
  const day = date.getDay();
  return day === 0 ? 7 : day;
}

/** Date -> 'YYYY-MM-DD' в локальной зоне (без сдвигов UTC). */
export function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** 'YYYY-MM-DD' -> Date в локальной зоне (new Date('…') трактует строку как UTC). */
export function fromISODate(iso) {
  const [year, month, day] = String(iso).split('-').map(Number);
  return new Date(year, (month || 1) - 1, day || 1);
}

/** Строгая проверка даты календаря (не принимает, например, 2026-02-30). */
export function isValidISODate(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ''));
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

/**
 * Текущее время по Минску независимо от часового пояса устройства.
 * Возвращает Date-like объект с UTC-компонентами уже сдвинутого момента:
 * так не возникают ошибки из-за DST на устройстве (например, в Нидерландах).
 */
export function minskNow(now = new Date()) {
  const shifted = new Date(now.getTime() + 3 * 60 * 60 * 1000);
  return {
    getFullYear: () => shifted.getUTCFullYear(),
    getMonth: () => shifted.getUTCMonth(),
    getDate: () => shifted.getUTCDate(),
    getDay: () => shifted.getUTCDay(),
    getHours: () => shifted.getUTCHours(),
    getMinutes: () => shifted.getUTCMinutes(),
    getSeconds: () => shifted.getUTCSeconds(),
    getMilliseconds: () => shifted.getUTCMilliseconds(),
  };
}

export function addDays(date, amount) {
  const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  copy.setDate(copy.getDate() + amount);
  return copy;
}

export function daysBetween(fromISO, toISO) {
  return Math.round((fromISODate(toISO) - fromISODate(fromISO)) / 86400000);
}

/**
 * Тип недели по календарю семестра.
 * Если дата вне календаря - чередование от начала семестра (неделя 1 «над чертой»).
 */
export function resolveWeekType(iso, calendar, semesterStart = '2026-09-14') {
  if (calendar) {
    for (const [weekType, ranges] of Object.entries(calendar)) {
      for (const [start, end] of ranges) {
        if (iso >= start && iso <= end) return weekType;
      }
    }
  }
  return Math.floor(daysBetween(semesterStart, iso) / 7) % 2 === 0
    ? 'над чертой'
    : 'под чертой';
}

/**
 * Выбирает вариант пары, действующий на указанную дату.
 *
 * В стабильном расписании у одной пары бывает несколько вариантов с меткой
 * «с DD.MM.YY». Берём самый поздний из уже вступивших в силу; если ни один
 * ещё не начался - вариант без даты, иначе самый ранний.
 */
export function pickVariant(variants, iso) {
  if (!variants || variants.length === 0) return null;
  if (variants.length === 1) return variants[0];

  const byDate = (a, b) => {
    if (a.from !== b.from) return a.from < b.from ? -1 : 1;
    // При одинаковой дате разовое изменение учебного плана приоритетнее
    // одноимённого варианта стабильного расписания.
    return Number(Boolean(a.curriculum)) - Number(Boolean(b.curriculum));
  };
  const started = variants
    .filter((item) => item.from && item.from <= iso)
    .sort(byDate);
  if (started.length) return started[started.length - 1];

  const undated = variants.find((item) => !item.from);
  if (undated) return undated;

  return variants.filter((item) => item.from).sort(byDate)[0] || variants[0];
}

/** Сворачивает список занятий дня в один действующий вариант на каждую пару. */
export function resolveLessons(lessons, iso) {
  const byPair = new Map();
  for (const lesson of lessons || []) {
    const bucket = byPair.get(lesson.pair);
    if (bucket) bucket.push(lesson);
    else byPair.set(lesson.pair, [lesson]);
  }
  return [...byPair.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, variants]) => pickVariant(variants, iso));
}

/**
 * Языковые потоки (немецкий, русский как иностранный) лежат отдельными файлами
 * и касаются не всей группы. Занятия с меткой `lang` показываем только тем,
 * кто выбрал этот язык; занятия без метки видят все.
 */
export function filterByLanguage(lessons, lang) {
  return (lessons || []).filter((lesson) => !lesson.lang || lesson.lang === lang);
}

/** Языки, доступные конкретной группе: [{ code, label }]. */
export function languagesOf(data, groupName) {
  const codes = data?.groups?.[groupName]?.languages || [];
  return codes.map((code) => ({ code, label: data?.languages?.[code] || code }));
}

/**
 * Занятия заочной сессии на конкретную дату. У сессии нет недель и сетки пар:
 * каждое занятие стоит на своей дате со своим временем. Номера пар — по порядку внутри дня.
 */
export function sessionLessons(group, iso) {
  const items = (group && group.sessions) || [];
  return items
    .filter((item) => item.date === iso)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .map((item, index) => ({
      pair: index + 1,
      subject: item.subject,
      type: item.type || null,
      room: item.room || null,
      teacher: item.teacher || null,
      start: item.start,
      end: item.end,
      from: item.date,
      session: true,
    }));
}

/**
 * Разовые занятия из расписания по выполнению учебного плана.
 * Они накладываются на стабильное расписание и заменяют обычную пару,
 * если назначены на то же время в конкретную дату.
 */
export function curriculumLessons(group, iso) {
  const items = (group && group.curriculum) || [];
  return items
    .filter((item) => item.date === iso)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .map((item) => ({
      pair: item.pair,
      subject: item.subject,
      type: item.type || null,
      room: item.room || null,
      teacher: item.teacher || null,
      subgroup: item.subgroup || null,
      start: item.start,
      end: item.end,
      from: item.date,
      curriculum: true,
    }));
}

/**
 * Зачёты, защиты курсовых и консультации на дату. Это разовые события поверх обычных пар:
 * у них нет номера пары и длительности, поэтому их не пропускаем через resolveLessons,
 * иначе они затирали бы обычную пару с тем же номером.
 */
export function examLessons(group, iso) {
  const items = (group && group.exams) || [];
  return items
    .filter((item) => item.date === iso)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0))
    .map((item) => ({
      exam: true,
      pair: null,
      subject: item.subject,
      type: item.type || 'Зачёт',
      room: item.room || null,
      teacher: item.teacher || null,
      start: item.start,
      end: null,
    }));
}

/**
 * Возвращает события выбранной категории.
 * Консультация относится к ближайшему следующему зачёту/экзамену в пределах 3 календарных дней.
 * Благодаря этому консультации показываются вместе с тем событием, к которому они относятся,
 * а не теряются из-за собственного типа «Консультация».
 */
function sessionEventCategory(item) {
  const type = String(item?.type || 'Зачёт').toLocaleLowerCase('ru');
  if (type.includes('экзамен')) return 'exams';
  if (type.includes('зачёт') || type.includes('зачет') || type.includes('защит')) return 'credits';
  return null;
}

/** Сопоставляет фамилию/ФИО преподавателя без точек и пунктуации. */
function sessionTeacherKey(value) {
  return String(value || '')
    .toLocaleLowerCase('ru')
    .replace(/[^a-zа-яё0-9]/gi, '');
}

/**
 * Определяет, к какому событию относится консультация.
 * Сначала ищем ближайший будущий зачёт/экзамен того же преподавателя (до 14 дней).
 * Если преподаватель в консультации не указан, используем ближайшее событие в пределах 3 дней.
 * Это важно для Р-11: консультация Демидовой 05.12 относится к диф. зачёту 16.12
 * по социальной психологии; простое сравнение только по датам её теряло.
 */
function consultationTargetCategory(item, sorted) {
  const currentMoment = `${item.date} ${item.start || '00:00'}`;
  const futureAssessments = sorted.filter((candidate) => {
    if (!sessionEventCategory(candidate)) return false;
    return `${candidate.date} ${candidate.start || '00:00'}` > currentMoment;
  });

  const teacherKey = sessionTeacherKey(item.teacher);
  if (teacherKey) {
    const sameTeacher = futureAssessments.find((candidate) => (
      sessionTeacherKey(candidate.teacher) === teacherKey
      && daysBetween(item.date, candidate.date) <= 14
    ));
    if (sameTeacher) return sessionEventCategory(sameTeacher);
  }

  const nearest = futureAssessments[0];
  if (nearest && daysBetween(item.date, nearest.date) <= 3) {
    return sessionEventCategory(nearest);
  }
  return null;
}

export function filterSessionEvents(items, filter = 'all') {
  const sorted = [...(items || [])].sort((a, b) =>
    `${a.date} ${a.start || ''}`.localeCompare(`${b.date} ${b.start || ''}`),
  );
  if (filter !== 'credits' && filter !== 'exams') return sorted;

  return sorted.filter((item) => {
    const category = sessionEventCategory(item);
    if (category) return category === filter;
    if (String(item?.type || '').toLocaleLowerCase('ru') !== 'консультация') return false;
    return consultationTargetCategory(item, sorted) === filter;
  });
}

/** Расписание группы на конкретную дату. */
export function scheduleFor(data, groupName, iso, lang = null) {
  const group = data?.groups?.[groupName];
  if (!group) return { group: null, weekType: null, lessons: [], isWeekend: false };

  const weekType = resolveWeekType(iso, data.weekCalendar, data.meta?.semesterStart);
  const weekday = isoWeekday(fromISODate(iso));
  if (weekday === 7) {
    return {
      group,
      weekType,
      lessons: resolveLessons(
        [...sessionLessons(group, iso), ...curriculumLessons(group, iso)],
        iso,
      ),
      exams: examLessons(group, iso),
      isWeekend: true,
    };
  }

  const raw = filterByLanguage(group.weeks?.[weekType]?.[String(weekday)] || [], lang)
    .concat(sessionLessons(group, iso), curriculumLessons(group, iso));
  return { group, weekType, lessons: resolveLessons(raw, iso), exams: examLessons(group, iso), isWeekend: false };
}

export function minutesOf(hhmm) {
  const [hours, minutes] = String(hhmm || '0:00').split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

/** Пара, идущая прямо сейчас. */
export function currentPair(calls, now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return (
    (calls || []).find(
      (item) => minutes >= minutesOf(item.start) && minutes <= minutesOf(item.end),
    ) || null
  );
}

/** Ближайшая пара впереди. */
export function upcomingPair(calls, now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return (calls || []).find((item) => minutesOf(item.start) > minutes) || null;
}

export function minutesUntil(hhmm, now = new Date()) {
  return minutesOf(hhmm) - (now.getHours() * 60 + now.getMinutes());
}

export function formatDateLong(date) {
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

export function relativeDayLabel(iso, today = new Date()) {
  const todayISO = toISODate(today);
  if (iso === todayISO) return 'Сегодня';
  if (iso === toISODate(addDays(today, 1))) return 'Завтра';
  if (iso === toISODate(addDays(today, -1))) return 'Вчера';
  return DAY_SHORT[isoWeekday(fromISODate(iso))] || '';
}

export function pluralize(count, one, few, many) {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) return one;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
  return many;
}

export function pairsLabel(count) {
  return `${count} ${pluralize(count, 'пара', 'пары', 'пар')}`;
}

export function normalizeGroupName(raw) {
  return String(raw || '')
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[—–]/g, '-');
}

export function findGroup(data, raw) {
  const name = normalizeGroupName(raw);
  if (!name) return null;
  if (data?.groups?.[name]) return name;
  // заочные группы пишутся со строчной «з» (Р-21з), поэтому сравниваем без учёта регистра
  const compact = name.replace(/-/g, '');
  return (
    Object.keys(data?.groups || {}).find((key) => key.toUpperCase().replace(/-/g, '') === compact) || null
  );
}

export function facultyOf(data, groupName) {
  return (data?.faculties || []).find((faculty) => faculty.groups.includes(groupName)) || null;
}

export function allGroups(data) {
  return (data?.faculties || []).flatMap((faculty) => faculty.groups);
}

const EXAM_TYPES = ['Экзамен', 'Зачёт', 'Диф. зачёт', 'Защита курсовой', 'Консультация'];

export function typeTone(type) {
  if (EXAM_TYPES.includes(type)) return 'exam';
  if (type === 'Лекция') return 'lecture';
  if (type === 'Информационный час') return 'info';
  return 'practice';
}

export function escapeHtml(value) {
  return String(value ?? '').replace(
    /[&<>"']/g,
    (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char],
  );
}

// Академические часы, перемены и шкала дня
/** Пара = два академических часа по 45 минут с перемены 5 минут между ними. */
export const HOUR_MINUTES = 45;
export const SHORT_BREAK_MINUTES = 5;

function clockOf(total) {
  const h = Math.floor(total / 60) % 24;
  const m = total % 60;
  return (h < 10 ? '0' : '') + h + ':' + (m < 10 ? '0' : '') + m;
}

/** Минуты словами: «25 мин», «1 ч 5 мин». */
export function formatMinutes(total) {
  const n = Math.max(0, Math.round(total));
  if (n < 60) return `${n} мин`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h} ч ${m} мин` : `${h} ч`;
}

/**
 * Разбивает пару на академические часы. Если время пары не сходится с правилом 45 + 5 + 45,
 * пара остаётся одним отрезком (данные важнее правила).
 */
export function pairHours(call) {
  const start = minutesOf(call.start);
  const end = minutesOf(call.end);
  if (start + 2 * HOUR_MINUTES + SHORT_BREAK_MINUTES !== end) {
    return [{ n: 1, of: 1, start: call.start, end: call.end, from: start, to: end }];
  }
  const secondStart = start + HOUR_MINUTES + SHORT_BREAK_MINUTES;
  return [
    { n: 1, of: 2, start: call.start, end: clockOf(start + HOUR_MINUTES), from: start, to: start + HOUR_MINUTES },
    { n: 2, of: 2, start: clockOf(secondStart), end: call.end, from: secondStart, to: end },
  ];
}

/** Вся шкала дня по порядку: часы пар, перемены 5 минут внутри пары и перерывы между парами. */
export function dayTimeline(calls) {
  const list = calls || [];
  const segments = [];
  list.forEach((call, index) => {
    const hours = pairHours(call);
    hours.forEach((h, k) => {
      segments.push({ kind: 'hour', pair: call.pair, n: h.n, of: h.of, start: h.start, end: h.end, from: h.from, to: h.to });
      if (k === 0 && hours.length === 2) {
        segments.push({
          kind: 'short', pair: call.pair, start: h.end, end: hours[1].start,
          from: h.to, to: hours[1].from,
        });
      }
    });
    const next = list[index + 1];
    if (next && minutesOf(next.start) > minutesOf(call.end)) {
      segments.push({
        kind: 'gap', pair: null, start: call.end, end: next.start,
        from: minutesOf(call.end), to: minutesOf(next.start),
      });
    }
  });
  return segments;
}

/** Где мы сейчас на шкале дня. */
export function timelineNow(segments, now = new Date()) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  const first = segments[0] || null;
  const last = segments[segments.length - 1] || null;
  const current = segments.find((s) => minutes >= s.from && minutes < s.to) || null;
  const next = segments.find((s) => s.from > minutes) || null;
  let progress = 0;
  if (first && last && last.to > first.from) {
    progress = Math.min(1, Math.max(0, (minutes - first.from) / (last.to - first.from)));
  }
  return {
    minutes,
    current,
    next,
    progress,
    beforeStart: Boolean(first) && minutes < first.from,
    afterEnd: Boolean(last) && minutes >= last.to,
    left: current ? current.to - minutes : 0,
  };
}

/** Короткая строка «что сейчас» для шкалы и для бота. */
export function timelineStatus(now) {
  if (now.beforeStart) return null;
  if (now.afterEnd) return 'Занятия окончены';
  const c = now.current;
  if (!c) return null;
  if (c.kind === 'hour') {
    const name = c.of === 2 ? `${c.n}-й академический час` : 'Пара';
    return `${name} идёт · осталось ${formatMinutes(now.left)}`;
  }
  if (c.kind === 'short') return `Перемена ${SHORT_BREAK_MINUTES} мин · осталось ${formatMinutes(now.left)}`;
  return `Перерыв · до следующей пары ${formatMinutes(now.left)}`;
}

// ПРЕПОДАВАТЕЛИ
const LATIN_TO_CYR = { C: 'С', A: 'А', B: 'В', E: 'Е', H: 'Н', K: 'К', M: 'М', O: 'О', P: 'Р', T: 'Т', X: 'Х', c: 'с', a: 'а', e: 'е', o: 'о', p: 'р', x: 'х', y: 'у' };
const NAME_PATTERN = '([А-ЯЁA-Z][а-яёa-z-]+)\\s+([А-ЯЁA-Z])\\.(?:\\s*([А-ЯЁA-Z])\\.)?';

/** Ключ преподавателя: «Фамилия И.О.» в нижнем регистре, ё → е, латинские двойники → кириллица. */
export function teacherKey(surname, first, second) {
  const raw = `${surname} ${first}${second || ''}`;
  return raw.replace(/[A-Za-z]/g, (ch) => LATIN_TO_CYR[ch] || ch).toLowerCase().replace(/ё/g, 'е');
}

/**
 * Разбирает строку преподавателей на куски: обычный текст ({ text }) и имена ({ text, key }).
 * Звания, пометки в скобках («1-я п/г», «англ.яз.») и лишние знаки остаются текстом.
 */
export function teacherParts(raw) {
  const text = String(raw || '');
  const re = new RegExp(NAME_PATTERN, 'g');
  const parts = [];
  let last = 0;
  let match;
  while ((match = re.exec(text))) {
    if (match.index > last) parts.push({ text: text.slice(last, match.index) });
    parts.push({ text: match[0], key: teacherKey(match[1], match[2], match[3]) });
    last = match.index + match[0].length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}

export function teacherKeys(raw) {
  const keys = [];
  for (const part of teacherParts(raw)) if (part.key && !keys.includes(part.key)) keys.push(part.key);
  return keys;
}

/**
 * Занятия преподавателя на дату по всем группам. Вариант пары выбирается внутри «слота»
 * (пара + языковой поток + подгруппа), поэтому замена преподавателя «с даты» работает как в расписании группы.
 * Одинаковые занятия разных групп (потоковые лекции) объединяются в одну запись со списком групп.
 */
export function teacherDay(data, key, iso) {
  const weekType = resolveWeekType(iso, data?.weekCalendar, data?.meta?.semesterStart);
  const weekday = isoWeekday(fromISODate(iso));
  const found = new Map();
  const add = (groupName, lesson) => {
    if (!lesson || !lesson.teacher || !teacherKeys(lesson.teacher).includes(key)) return;
    const id = [lesson.start, lesson.end || '', lesson.subject, lesson.type || '', lesson.room || ''].join('|');
    let item = found.get(id);
    if (!item) {
      item = { start: lesson.start, end: lesson.end || null, pair: lesson.pair || null, subject: lesson.subject, type: lesson.type || null, room: lesson.room || null, lang: lesson.lang || null, exam: Boolean(lesson.exam), groups: [] };
      found.set(id, item);
    }
    if (!item.groups.includes(groupName)) item.groups.push(groupName);
  };
  for (const name of Object.keys(data?.groups || {})) {
    const group = data.groups[name];
    const regular = weekday === 7 ? [] : group.weeks?.[weekType]?.[String(weekday)] || [];
    const raw = regular.concat(sessionLessons(group, iso), curriculumLessons(group, iso));
    const slots = new Map();
    for (const lesson of raw) {
      const slot = `${lesson.pair}|${lesson.lang || ''}|${lesson.subgroup || ''}`;
      if (!slots.has(slot)) slots.set(slot, []);
      slots.get(slot).push(lesson);
    }
    slots.forEach((variants) => add(name, pickVariant(variants, iso)));
    for (const exam of examLessons(group, iso)) add(name, exam);
  }
  const items = [...found.values()];
  items.forEach((item) => item.groups.sort());
  return items.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : a.subject < b.subject ? -1 : 1));
}

/** Занятия преподавателя на `days` дней подряд, начиная с даты startISO: [{ iso, items }]. */
export function teacherRange(data, key, startISO, days = 7) {
  const out = [];
  for (let i = 0; i < days; i++) {
    const iso = toISODate(addDays(fromISODate(startISO), i));
    out.push({ iso, items: teacherDay(data, key, iso) });
  }
  return out;
}

/** Что сейчас у преподавателя по занятиям сегодняшнего дня: идёт пара или какая следующая. */
export function teacherStatus(todayItems, now = new Date()) {
  const current = now.getHours() * 60 + now.getMinutes();
  const live = todayItems.find((item) => !item.exam && item.end && minutesOf(item.start) <= current && current <= minutesOf(item.end));
  if (live) return { kind: 'now', item: live };
  const next = todayItems.find((item) => minutesOf(item.start) > current);
  return next ? { kind: 'next', item: next } : null;
}