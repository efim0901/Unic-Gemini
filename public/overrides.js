/**
 * Личные правки расписания студента.
 *
 * Общее расписание не меняется: правки хранятся отдельно и накладываются поверх
 * только для их автора. Модуль чистый (без DOM и сети), его используют и
 * мини-приложение, и Worker (для проверки данных на сервере).
 *
 * Модель правки (item):
 *   id       — короткий идентификатор;
 *   group    — группа, к которой относится правка (при смене группы правки не мешают);
 *   kind     — 'edit' (изменить пару) | 'hide' (убрать пару) | 'add' (своя пара);
 *   scope    — 'date' (один день) | 'series' (этот день недели на таких же неделях,
 *              «над чертой»/«под чертой») | 'weekday' (этот день недели, любая неделя);
 *   date / weekday / weekType — к чему привязана правка;
 *   key      — ключ исходной пары (для edit/hide);
 *   fields   — изменённые поля: subject, type, room, teacher, start, end, pair.
 */

export const OVERRIDES_VERSION = 1;
export const MAX_ITEMS = 300;
export const MAX_BODY_BYTES = 64 * 1024;
export const KINDS = ['edit', 'hide', 'add'];
export const SCOPES = ['date', 'series', 'weekday'];
export const TYPES = ['Лекция', 'Практика', 'Лабораторная', 'Семинар', 'Информационный час', 'Консультация'];
export const FIELD_LIMITS = { subject: 120, type: 40, room: 40, teacher: 160 };
const EDITABLE = ['subject', 'type', 'room', 'teacher', 'start', 'end', 'pair'];
const SPECIFICITY = { date: 3, series: 2, weekday: 1 };
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function validISODate(value) {
  if (typeof value !== 'string' || !ISO_DATE.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function emptyOverrides() {
  return { v: OVERRIDES_VERSION, updatedAt: 0, items: [] };
}

/** Локальный кэш изолирован по Telegram-пользователю: общий WebView может открываться разными аккаунтами. */
export function localOverridesStorageKey(initData) {
  try {
    const user = JSON.parse(new URLSearchParams(String(initData || '')).get('user') || 'null');
    const id = Number(user?.id);
    if (!Number.isSafeInteger(id) || id <= 0) return null;
    return `bteu.overrides.v1:${id}`;
  } catch {
    return null;
  }
}

function norm(value) {
  return String(value ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
}

/** Ключ пары внутри дня: по нему правка находит «свою» пару в общем расписании. */
export function lessonKey(lesson) {
  return [lesson.pair ?? '', norm(lesson.subject), norm(lesson.type), norm(lesson.subgroup), lesson.lang || ''].join('|');
}

export function validTime(value) {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

function minutes(value) {
  const [h, m] = value.split(':').map(Number);
  return h * 60 + m;
}

export function newId() {
  return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
}

/**
 * Проверяет и очищает поля пары. Возвращает { fields, error }.
 * В режиме full (своя пара) обязательны название и время.
 */
export function cleanFields(raw, { full = false } = {}) {
  const fields = {};
  const src = raw && typeof raw === 'object' ? raw : {};
  for (const key of EDITABLE) {
    if (!(key in src)) continue;
    const value = src[key];
    if (key === 'pair') {
      if (value === '' || value === null) continue;
      const n = Number(value);
      if (!Number.isInteger(n) || n < 1 || n > 9) return { error: 'Номер пары — от 1 до 9' };
      fields.pair = n;
    } else if (key === 'start' || key === 'end') {
      if (!validTime(value)) return { error: 'Время — в формате ЧЧ:ММ' };
      fields[key] = value;
    } else {
      const text = String(value ?? '').trim().replace(/\s+/g, ' ');
      if (text.length > FIELD_LIMITS[key]) return { error: `Слишком длинное поле «${key}»` };
      fields[key] = text;
    }
  }
  if ('subject' in fields && !fields.subject) return { error: 'Укажите название пары' };
  if (full) {
    if (!fields.subject) return { error: 'Укажите название пары' };
    if (!fields.start || !fields.end) return { error: 'Укажите начало и конец пары' };
  }
  if (fields.start && fields.end && minutes(fields.end) <= minutes(fields.start)) {
    return { error: 'Конец пары должен быть позже начала' };
  }
  return { fields };
}

/** Одна правка после проверки; null, если она некорректна. */
export function sanitizeItem(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!KINDS.includes(raw.kind) || !SCOPES.includes(raw.scope)) return null;
  const id = typeof raw.id === 'string' && /^[a-z0-9]{6,20}$/.test(raw.id) ? raw.id : null;
  const group = typeof raw.group === 'string' && raw.group.length > 0 && raw.group.length <= 40 ? raw.group : null;
  if (!id || !group) return null;

  const item = { id, group, kind: raw.kind, scope: raw.scope };
  if (validISODate(raw.date)) item.date = raw.date;
  if (raw.scope === 'date' && !item.date) return null;
  const weekday = Number(raw.weekday);
  if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return null;
  item.weekday = weekday;
  if (raw.weekType === 'над чертой' || raw.weekType === 'под чертой') item.weekType = raw.weekType;
  if (raw.scope === 'series' && !item.weekType) return null;

  if (typeof raw.title === 'string' && raw.title.trim()) item.title = raw.title.trim().slice(0, 120);
  if (raw.kind !== 'add') {
    if (typeof raw.key !== 'string' || !raw.key || raw.key.length > 400) return null;
    item.key = raw.key;
  }
  if (raw.kind === 'hide') {
    item.fields = {};
    return item;
  }
  const { fields, error } = cleanFields(raw.fields, { full: raw.kind === 'add' });
  if (error) return null;
  if (raw.kind === 'edit' && !Object.keys(fields).length) return null;
  item.fields = fields;
  return item;
}

export function sanitizeOverrides(raw) {
  const out = emptyOverrides();
  if (!raw || typeof raw !== 'object') return out;
  const updatedAt = Number(raw.updatedAt);
  out.updatedAt = Number.isFinite(updatedAt) && updatedAt > 0 ? Math.floor(updatedAt) : 0;
  const seen = new Set();
  for (const candidate of Array.isArray(raw.items) ? raw.items : []) {
    if (out.items.length >= MAX_ITEMS) break;
    const item = sanitizeItem(candidate);
    if (!item || seen.has(item.id)) continue;
    seen.add(item.id);
    out.items.push(item);
  }
  return out;
}

/** Подходит ли правка к конкретному дню. ctx: { iso, weekday, weekType }. */
export function matchScope(item, ctx) {
  if (item.scope === 'date') return item.date === ctx.iso;
  if (item.weekday !== ctx.weekday) return false;
  if (item.scope === 'series') return Boolean(ctx.weekType) && item.weekType === ctx.weekType;
  return true;
}

/**
 * Накладывает правки на пары дня. Возвращает новый список; исходные объекты не меняются.
 * Побеждает самая конкретная правка (день > такая же неделя > любая неделя), при равенстве — более поздняя.
 */
export function applyOverrides(lessons, ctx, overrides, group) {
  const items = (overrides?.items || []).filter((item) => item.group === group && matchScope(item, ctx));
  const out = [];
  for (const lesson of lessons || []) {
    const key = lessonKey(lesson);
    const candidates = items.filter((item) => item.kind !== 'add' && item.key === key);
    candidates.sort((a, b) => SPECIFICITY[a.scope] - SPECIFICITY[b.scope]);
    const top = candidates[candidates.length - 1];
    if (top && top.kind === 'hide') continue;
    if (top) {
      out.push({ ...lesson, ...top.fields, edited: true, _ovKey: key, _ovId: top.id, _orig: { ...lesson } });
    } else {
      out.push({ ...lesson, _ovKey: key });
    }
  }
  for (const item of items) {
    if (item.kind !== 'add') continue;
    const f = item.fields;
    out.push({
      pair: f.pair || '',
      start: f.start,
      end: f.end,
      subject: f.subject,
      type: f.type || '',
      room: f.room || '',
      teacher: f.teacher || '',
      custom: true,
      edited: true,
      _ovKey: `add:${item.id}`,
      _ovId: item.id,
    });
  }
  // После изменения времени и добавления собственных пар порядок должен оставаться хронологическим.
  return out.sort((a, b) => {
    const aStart = validTime(a.start) ? minutes(a.start) : Number.MAX_SAFE_INTEGER;
    const bStart = validTime(b.start) ? minutes(b.start) : Number.MAX_SAFE_INTEGER;
    return aStart - bStart || Number(a.pair || 0) - Number(b.pair || 0);
  });
}

/** Добавляет правку, заменяя прежнюю с тем же смыслом (группа + ключ + вид + охват + привязка). */
export function upsertOverride(overrides, item) {
  const sameAnchor = (other) => (item.scope === 'date'
    ? other.date === item.date
    : other.weekday === item.weekday && (item.scope !== 'series' || other.weekType === item.weekType));
  const same = (other) => (item.kind === 'add'
    ? other.id === item.id
    : other.kind !== 'add' && other.group === item.group && other.key === item.key
      && other.scope === item.scope && sameAnchor(other));
  const items = (overrides?.items || []).filter((other) => !same(other));
  items.push(item);
  return { v: OVERRIDES_VERSION, updatedAt: Date.now(), items: items.slice(-MAX_ITEMS) };
}

export function removeOverride(overrides, id) {
  return {
    v: OVERRIDES_VERSION,
    updatedAt: Date.now(),
    items: (overrides?.items || []).filter((item) => item.id !== id),
  };
}

export function clearGroupOverrides(overrides, group) {
  return {
    v: OVERRIDES_VERSION,
    updatedAt: Date.now(),
    items: (overrides?.items || []).filter((item) => item.group !== group),
  };
}

export function countForGroup(overrides, group) {
  return (overrides?.items || []).filter((item) => item.group === group).length;
}

export const PORTABLE_OVERRIDES_FORMAT = 'unic-overrides-v1';

/** Экспорт правок в переносимый JSON-формат (для резервной копии, переноса в Android или обмена). */
export function exportOverridesJson(overrides, group = null) {
  const clean = sanitizeOverrides(overrides);
  const items = group ? clean.items.filter((it) => it.group === group) : clean.items;
  return JSON.stringify({
    format: PORTABLE_OVERRIDES_FORMAT,
    version: OVERRIDES_VERSION,
    exportedAt: Date.now(),
    group: group || null,
    items,
  }, null, 2);
}

/**
 * Импорт правок из переносимого JSON-формата.
 * Валидирует каждый элемент, дедуплицирует и соблюдает лимит MAX_ITEMS.
 */
export function importOverridesJson(existingOverrides, jsonString, targetGroup = null) {
  if (typeof jsonString !== 'string' || !jsonString.trim()) {
    return { ok: false, error: 'Пустой файл или текст' };
  }
  let payload;
  try {
    payload = JSON.parse(jsonString);
  } catch {
    return { ok: false, error: 'Некорректный JSON' };
  }
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'Неверная структура данных' };
  }
  const rawItems = Array.isArray(payload.items) ? payload.items : [];
  if (!rawItems.length) {
    return { ok: false, error: 'В файле нет записей для импорта' };
  }

  const current = sanitizeOverrides(existingOverrides);
  let importedCount = 0;
  let skippedCount = 0;
  let next = { ...current, items: [...current.items] };

  for (const raw of rawItems) {
    const item = sanitizeItem(raw);
    if (!item) {
      skippedCount += 1;
      continue;
    }
    if (targetGroup && item.group !== targetGroup) {
      skippedCount += 1;
      continue;
    }
    if (next.items.length >= MAX_ITEMS && !next.items.some((it) => it.id === item.id)) {
      skippedCount += 1;
      continue;
    }
    next = upsertOverride(next, item);
    importedCount += 1;
  }

  next.updatedAt = Date.now();
  return {
    ok: true,
    overrides: sanitizeOverrides(next),
    importedCount,
    skippedCount,
  };
}
