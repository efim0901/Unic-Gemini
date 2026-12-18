/**
 * Логика Telegram-бота БТЭУ ПК (webhook, без long-polling).
 *
 * Все вычисления по расписанию берутся из общего модуля public/core.js,
 * поэтому бот и мини-приложение всегда показывают одно и то же.
 *
 * Приватность: наружу не уходят идентификаторы пользователей, ничего не
 * логируется. В KV лежат только группа, выбранный язык и текст обращений;
 * автор обращения хранится псевдонимом (см. worker/store.js).
 */

import {
  DAY_NAMES,
  SHORT_BREAK_MINUTES,
  dayTimeline,
  formatMinutes,
  pairHours,
  timelineNow,
  timelineStatus,
  addDays,
  currentPair,
  escapeHtml,
  facultyOf,
  filterByLanguage,
  findGroup,
  fromISODate,
  isoWeekday,
  languagesOf,
  pairsLabel,
  resolveLessons,
  resolveWeekType,
  scheduleFor,
  toISODate,
  typeTone,
} from '../public/core.js';
import { createScheduleWidgetData, scheduleWidgetHtml } from './widget.js';
import {
  FEEDBACK_LIMIT_PER_DAY,
  addFeedback,
  feedbackLeftToday,
  getExternalAccess,
  getSettings,
  getState,
  saveGroup,
  saveLang,
  setExternalAccess,
  setState,
  userKey,
  getWidgetState,
  saveWidgetState,
} from './store.js';

const TG = 'https://api.telegram.org/bot';

export const BTN = {
  today: '📅 Сегодня',
  tomorrow: '📆 Завтра',
  week: '🗓 Неделя',
  calls: '⏰ Звонки',
  exams: '📝 Зачёты',
  group: '⚙️ Моя группа',
  lang: '🌐 Мой язык',
  feedback: '✉️ Жалоба или идея',
  widget: '▦ Виджет расписания',
};

/** Тексты кнопок главного меню: нажатие на них никогда не считается текстом обращения. */
const MENU_TEXTS = new Set(Object.values(BTN));

const TYPE_LABEL = {
  lecture: '📘 Лекция',
  practice: '📗 Практика',
  info: '📎 Информационный час',
  exam: '📝',
};

/** Темы обращений - общие для бота, мини-приложения и API. */
export const FEEDBACK_TOPICS = [
  { code: 'schedule', label: 'Ошибка в расписании' },
  { code: 'app', label: 'Ошибка в приложении' },
  { code: 'idea', label: 'Предложение' },
  { code: 'question', label: 'Вопрос' },
  { code: 'other', label: 'Другое' },
];
const TOPIC_LABEL = Object.fromEntries(FEEDBACK_TOPICS.map((topic) => [topic.code, topic.label]));

const NO_LANG = 'none';

/** Проверяет, что команду управления доступом отправил основатель в личном чате. */
function isFounder(env, userId, chat) {
  if (!userId || (chat && chat.type && chat.type !== 'private')) return false;
  const uid = String(userId).trim();
  if (!/^\d+$/.test(uid)) return false;

  const configured = String(env?.FOUNDER_ID || '')
    .split(',')
    .map((item) => item.trim())
    .filter((item) => /^\d+$/.test(item));
  if (configured.length > 0) return configured.includes(uid);

  // Резерв: если FOUNDER_ID не задан, разрешаем только личный чат FEEDBACK_CHAT_ID
  const feedbackChat = String(env?.FEEDBACK_CHAT_ID || '').trim();
  if (/^\d+$/.test(feedbackChat) && feedbackChat === uid && (!chat || String(chat.id) === uid)) {
    return true;
  }
  return false;
}

function externalAccessKeyboard(enabled) {
  return {
    inline_keyboard: [[
      {
        text: enabled ? '🔒 Закрыть доступ вне ТГ' : '🔓 Открыть доступ вне ТГ',
        callback_data: enabled ? 'extaccess:off' : 'extaccess:on',
      },
    ]],
  };
}

function externalAccessText(enabled) {
  return [
    enabled
      ? '🔓 <b>Доступ вне Telegram: ОТКРЫТ</b>'
      : '🔒 <b>Доступ вне Telegram: ЗАКРЫТ</b>',
    '',
    enabled
      ? 'Сейчас расписание можно открывать в обычном браузере (режим тестирования).'
      : 'Сейчас расписание открывается только внутри Telegram Mini App.',
    '<i>Личные настройки, правки и обратная связь всегда защищены подписью Telegram.</i>',
    '',
    'Команды: <code>/web on</code> · <code>/web off</code> · <code>/web status</code>',
  ].join('\n');
}

// Telegram API
async function call(env, method, payload) {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error('TELEGRAM_BOT_TOKEN не задан');
  const response = await fetch(`${TG}${env.TELEGRAM_BOT_TOKEN}/${method}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({ ok: false }));
  if (!result.ok) console.warn(`telegram ${method} failed: ${result.description || response.status}`);
  return result;
}

const sendMessage = (env, chatId, text, keyboard) =>
  call(env, 'sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...(keyboard ? { reply_markup: keyboard } : {}),
  });

const editMessage = (env, chatId, messageId, text, keyboard) =>
  call(env, 'editMessageText', {
    chat_id: chatId,
    message_id: messageId,
    text,
    parse_mode: 'HTML',
    ...(keyboard ? { reply_markup: keyboard } : {}),
  });

const answerCallback = (env, id, text) =>
  call(env, 'answerCallbackQuery', { callback_query_id: id, ...(text ? { text } : {}) });

// Ссылки в мини-приложение
/** Диплинк открывает приложение сразу на нужной группе, дате, вкладке и экране. */
export function deepLink(base, { group, date, view, lang, tab } = {}) {
  const params = new URLSearchParams();
  if (group) params.set('group', group);
  if (lang) params.set('lang', lang);
  if (date) params.set('date', date);
  if (view) params.set('view', view);
  if (tab) params.set('tab', tab);
  const query = params.toString();
  return query ? `${base}/?${query}` : `${base}/`;
}

function appButton(base, options, text = '📱 Открыть в приложении') {
  return { inline_keyboard: [[{ text, web_app: { url: deepLink(base, options) } }]] };
}

// Клавиатуры
function mainKeyboard() {
  return {
    keyboard: [
      [{ text: BTN.today }, { text: BTN.tomorrow }],
      [{ text: BTN.week }, { text: BTN.calls }],
      [{ text: BTN.exams }, { text: BTN.group }],
      [{ text: BTN.widget }, { text: BTN.lang }],
      [{ text: BTN.feedback }],
    ],
    resize_keyboard: true,
    input_field_placeholder: 'Например: П-32',
  };
}

function facultyKeyboard(data) {
  return {
    inline_keyboard: [
      ...data.faculties.map((faculty) => [
        { text: `${faculty.short} — ${faculty.name}`, callback_data: `setfac:${faculty.code}` },
      ]),
      [{ text: '❌ Закрыть', callback_data: 'close' }],
    ],
  };
}

function groupKeyboard(data, code, page = 0) {
  const faculty = data.faculties.find((item) => item.code === code);
  if (!faculty) return facultyKeyboard(data);

  const perPage = 6;
  const pages = Math.max(1, Math.ceil(faculty.groups.length / perPage));
  const current = ((page % pages) + pages) % pages;
  const slice = faculty.groups.slice(current * perPage, current * perPage + perPage);

  const rows = [];
  for (let index = 0; index < slice.length; index += 3) {
    rows.push(
      slice.slice(index, index + 3).map((group) => ({ text: group, callback_data: `setgrp:${group}` })),
    );
  }
  if (pages > 1) {
    rows.push([
      { text: '‹', callback_data: `grp:${code}:${current - 1}` },
      { text: `${current + 1} / ${pages}`, callback_data: 'noop' },
      { text: '›', callback_data: `grp:${code}:${current + 1}` },
    ]);
  }
  rows.push([{ text: '‹ К факультетам', callback_data: 'faculties' }]);
  return { inline_keyboard: rows };
}

function languageKeyboard(data, group, current) {
  const options = languagesOf(data, group);
  const rows = options.map((option) => [
    {
      text: `${option.code === current ? '✅ ' : ''}${option.label}`,
      callback_data: `setlang:${option.code}`,
    },
  ]);
  rows.push([
    { text: `${current === NO_LANG || !current ? '✅ ' : ''}Не изучаю`, callback_data: `setlang:${NO_LANG}` },
  ]);
  return { inline_keyboard: rows };
}

/**
 * Клавиатура обращения: сначала кнопка формы в приложении,
 * ниже - выбор темы по парам.
 */
function feedbackKeyboard(base, settings) {
  const topicRows = [];
  for (let index = 0; index < FEEDBACK_TOPICS.length; index += 2) {
    topicRows.push(
      FEEDBACK_TOPICS.slice(index, index + 2).map((topic) => ({
        text: topic.label,
        callback_data: `fbtopic:${topic.code}`,
      })),
    );
  }
  return {
    inline_keyboard: [
      [
        {
          text: '📱 Открыть форму в приложении',
          web_app: { url: deepLink(base, { group: settings.group, lang: settings.lang, tab: 'feedback' }) },
        },
      ],
      ...topicRows,
    ],
  };
}

// Тексты
function langLabel(data, code) {
  return data.languages?.[code] || null;
}

function settingsLine(data, settings) {
  const parts = [];
  if (settings.group) parts.push(`Группа ${escapeHtml(settings.group)}`);
  const label = langLabel(data, settings.lang);
  if (label) parts.push(escapeHtml(label));
  return parts.join(' • ');
}

function lessonBlock(data, lesson) {
  const tone = typeTone(lesson.type);
  if (lesson.exam) {
    const exam = [`<b>${escapeHtml(lesson.type)}</b> • <code>${lesson.start}</code>`, `${TYPE_LABEL.exam} <b>${escapeHtml(lesson.subject)}</b>`];
    if (lesson.room) exam.push(`📍 Аудитория: <b>${escapeHtml(lesson.room)}</b>`);
    if (lesson.teacher) exam.push(`👨‍🏫 ${escapeHtml(lesson.teacher)}`);
    return exam.join('\n');
  }
  const lines = [`<b>${lesson.pair}-я пара</b> • <code>${lesson.start} — ${lesson.end}</code>`];
  lines.push(`${TYPE_LABEL[tone]} <b>${escapeHtml(lesson.subject)}</b>`);
  if (lesson.room) lines.push(`📍 Аудитория: <b>${escapeHtml(lesson.room)}</b>`);
  if (lesson.teacher) lines.push(`👨‍🏫 ${escapeHtml(lesson.teacher)}`);
  if (lesson.subgroup) lines.push(`👥 ${escapeHtml(lesson.subgroup)}`);
  if (lesson.lang) lines.push(`🌐 ${escapeHtml(langLabel(data, lesson.lang) || 'языковой поток')}`);
  if (lesson.from && !lesson.curriculum) lines.push(`🗓 Вариант действует с ${formatShort(lesson.from)}`);
  if (lesson.curriculum) lines.push('📌 Разовое изменение по учебному плану');
  return lines.join('\n');
}

function withSchedule(data, groupName, iso, lang) {
  const info = scheduleFor(data, groupName, iso, lang);
  const items = [
    ...(info.lessons || []).map((lesson) => ({ kind: 'lesson', pair: lesson.pair, lesson })),
    ...(info.exams || []).map((lesson) => ({ kind: 'lesson', pair: null, lesson })),
  ];
  items.sort((a, b) => ((a.lesson.start || '') < (b.lesson.start || '') ? -1 : (a.lesson.start || '') > (b.lesson.start || '') ? 1 : 0));
  return { info, items };
}


/** Отдельный список предстоящих зачётов, защит и консультаций выбранной группы. */
export function formatExams(data, groupName, todayIso) {
  const group = data?.groups?.[groupName];
  const upcoming = (group?.exams || [])
    .filter((item) => !todayIso || item.date >= todayIso)
    .slice()
    .sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
  const heading = `📝 <b>Зачёты и защиты</b>\nГруппа: <b>${escapeHtml(groupName)}</b>`;
  if (!upcoming.length) return `${heading}\n\nПредстоящих зачётов и защит нет.`;
  const parts = [heading, `Всего событий: <b>${upcoming.length}</b>`];
  let currentDate = '';
  for (const item of upcoming) {
    if (item.date !== currentDate) {
      currentDate = item.date;
      const date = fromISODate(item.date);
      parts.push(`\n<b>${DAY_NAMES[isoWeekday(date)]}, ${formatNumericDate(date)}</b>`);
    }
    const lines = [`• <code>${escapeHtml(item.start)}</code> <b>${escapeHtml(item.type || 'Зачёт')}</b>: ${escapeHtml(item.subject)}`];
    if (item.room) lines.push(`  📍 ${escapeHtml(item.room)}`);
    if (item.teacher) lines.push(`  👨‍🏫 ${escapeHtml(item.teacher)}`);
    parts.push(lines.join('\n'));
  }
  return parts.join('\n');
}

function formatShort(iso) {
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year.slice(2)}`;
}

/** Форматируем числами вручную: у workerd урезанный ICU, полагаться на toLocaleDateString нельзя. */
function formatNumericDate(date, withYear = true) {
  const day = String(date.getDate()).padStart(2, '0');
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return withYear ? `${day}.${month}.${date.getFullYear()}` : `${day}.${month}`;
}

/**
 * Шкала дня для группы - одной строкой в боте: █ - академический час, ▒ - перемена 5 мин, ░ - перерыв.
 * Строится только по парам этого дня у группы; для сегодняшней даты добавляется, что идёт сейчас.
 */
function groupTimelineText(items, iso, todayIso, now) {
  const calls = items
    .filter((item) => item.kind !== 'cancelled' && item.lesson && item.lesson.start && item.lesson.end)
    .map((item) => ({ pair: item.lesson.pair, start: item.lesson.start, end: item.lesson.end, break: '' }))
    .sort((a, b) => a.pair - b.pair);
  if (!calls.length) return '';
  const segments = dayTimeline(calls);
  const total = segments[segments.length - 1].to - segments[0].from;
  const WIDTH = 30;
  let bar = '';
  for (const seg of segments) {
    const cells = Math.max(1, Math.round(((seg.to - seg.from) / total) * WIDTH));
    bar += (seg.kind === 'hour' ? '█' : seg.kind === 'short' ? '▒' : '░').repeat(cells);
  }
  let status = `${calls[0].start} — ${calls[calls.length - 1].end}`;
  if (iso === todayIso) {
    const today = timelineNow(segments, now);
    if (today.beforeStart) status = `до первой пары ${formatMinutes(segments[0].from - today.minutes)}`;
    else if (today.afterEnd) status = 'занятия окончены';
    else status = timelineStatus(today) || status;
  }
  return `<code>${bar}</code>\n<i>${escapeHtml(status)}</i>`;
}

export function formatDay(data, groupName, iso, todayIso, lang = null, now = new Date()) {
  const { info, items } = withSchedule(data, groupName, iso, lang);
  const date = fromISODate(iso);
  const header = `<b>${DAY_NAMES[isoWeekday(date)]}, ${formatNumericDate(date)}</b>`;
  const note = langLabel(data, lang);
  const sessionGroup = Boolean(info.group && info.group.form === 'заочная');
  const sub = `<i>${info.isWeekend ? '' : sessionGroup ? 'Сессия • ' : `Неделя ${info.weekType} • `}Группа ${escapeHtml(groupName)}${
    note ? ` • ${escapeHtml(note)}` : ''
  }</i>`;
  const suffix = iso === todayIso ? ' · сегодня' : '';

  if (info.isWeekend && !items.length) {
    return `${header}\n${sub}\n\n🎉 Выходной — занятий нет.`;
  }
  if (!items.length) {
    return `${header}${suffix}\n${sub}\n\nПар на этот день нет.`;
  }
  const timeline = groupTimelineText(items, iso, todayIso, now);
  return `${header}${suffix}\n${sub}${timeline ? `\n\n${timeline}` : ''}\n\n${items
    .map((item) => lessonBlock(data, item.lesson))
    .join('\n\n')}`;
}

export function formatWeek(data, groupName, iso, lang = null) {
  const monday = addDays(fromISODate(iso), 1 - isoWeekday(fromISODate(iso)));
  const weekType = resolveWeekType(toISODate(monday), data.weekCalendar, data.meta?.semesterStart);
  const note = langLabel(data, lang);
  const parts = [
    `🗓 <b>Неделя ${weekType}</b>\nГруппа: <b>${escapeHtml(groupName)}</b>${note ? ` • ${escapeHtml(note)}` : ''}\n`,
  ];

  for (let offset = 0; offset < 6; offset += 1) {
    const date = addDays(monday, offset);
    const dayIso = toISODate(date);
    const { items } = withSchedule(data, groupName, dayIso, lang);
    const head = `<b>${DAY_NAMES[offset + 1]}, ${formatNumericDate(date, false)}</b>`;

    if (!items.length) {
      parts.push(`${head}\n<i>нет занятий</i>`);
      continue;
    }
    const lines = items.map((item) =>
      item.lesson.exam
        ? `• 📝 (${item.lesson.start}) <b>${escapeHtml(item.lesson.type)}</b>: ${escapeHtml(item.lesson.subject)}${
            item.lesson.room ? ` — ауд. ${escapeHtml(item.lesson.room)}` : ''
          }`
        : `• <b>${item.lesson.pair}</b> (${item.lesson.start}) ${escapeHtml(item.lesson.subject)}${
            item.lesson.room ? ` — ауд. ${escapeHtml(item.lesson.room)}` : ''
          }`,
    );
    const examCount = items.filter((item) => item.lesson.exam).length;
    const regularCount = items.length - examCount;
    const summary = [regularCount ? pairsLabel(regularCount) : '', examCount ? `зачётов и защит: ${examCount}` : ''].filter(Boolean).join(' · ');
    parts.push([head, ...lines, `<i>${summary}</i>`].join('\n'));
  }
  return parts.join('\n\n');
}

export function formatCalls(data, now = new Date()) {
  const segments = dayTimeline(data.calls);
  const today = timelineNow(segments, now);
  const lines = [];
  for (const call of data.calls) {
    const hours = pairHours(call);
    const inPair = today.current && today.current.pair === call.pair;
    lines.push(`${inPair ? '🟢' : '⚪️'} <b>${call.pair}-я пара:</b> <code>${call.start} — ${call.end}</code>`);
    if (hours.length === 2) {
      hours.forEach((h, k) => {
        const seg = segments.find((x) => x.kind === 'hour' && x.pair === call.pair && x.n === h.n);
        const mark = today.current === seg ? '▶' : '↳';
        lines.push(`   ${mark} ${h.n}-й час <code>${h.start} — ${h.end}</code>`);
        if (k === 0) {
          const short = segments.find((x) => x.kind === 'short' && x.pair === call.pair);
          lines.push(`   ${today.current === short ? '▶' : '↳'} перемена ${SHORT_BREAK_MINUTES} мин`);
        }
      });
    }
    if (call.break && call.break !== '—') lines.push(`   ⏸ перерыв ${escapeHtml(call.break)}`);
  }
  const status = today.beforeStart
    ? `До начала занятий ${formatMinutes(segments[0].from - today.minutes)}`
    : timelineStatus(today);
  return `⏰ <b>Расписание звонков БТЭУ ПК</b>${status ? `\n<i>${escapeHtml(status)}</i>` : ''}\n\n${lines.join('\n')}`;
}

// Обращения
async function forwardFeedback(env, entry, text) {
  if (!env.FEEDBACK_CHAT_ID) return;
  const lines = [
    `✉️ <b>Новое обращение</b>${entry.topic && TOPIC_LABEL[entry.topic] ? ` · ${escapeHtml(TOPIC_LABEL[entry.topic])}` : ''}`,
    '',
    escapeHtml(text),
    '',
    `<i>${entry.source === 'app' ? 'мини-приложение' : entry.source === 'native-app' ? 'Android-приложение' : 'бот'} · ${entry.createdAt}${
      entry.group ? ` · ${escapeHtml(entry.group)}` : ''
    }${entry.lang ? ` · ${escapeHtml(entry.lang)}` : ''}${
      entry.contact ? ` · контакт: ${escapeHtml(entry.contact)}` : ''
    }</i>`,
  ];
  await call(env, 'sendMessage', {
    chat_id: env.FEEDBACK_CHAT_ID,
    text: lines.join('\n'),
    parse_mode: 'HTML',
    disable_web_page_preview: true,
  });
}

export async function submitFeedback(env, { userId, text, contact, group, lang, topic, source, now }) {
  const key = await userKey(userId, env.WEBHOOK_SECRET);
  const used = await feedbackLeftToday(env, key, now);
  if (used >= FEEDBACK_LIMIT_PER_DAY) {
    return { ok: false, error: 'too_many', limit: FEEDBACK_LIMIT_PER_DAY };
  }

  const entry = {
    text: text.slice(0, 2000),
    contact: contact ? contact.slice(0, 120) : null,
    group: group || null,
    lang: lang || null,
    topic: TOPIC_LABEL[topic] ? topic : null,
    source,
    userKey: key,
    createdAt: (now || new Date()).toISOString(),
  };
  const id = await addFeedback(env, entry);
  await forwardFeedback(env, entry, entry.text);
  return { ok: true, id, left: FEEDBACK_LIMIT_PER_DAY - used - 1 };
}

// Обработчики
/**
 * Все даты считаются по Минску: Worker живёт в UTC, поэтому «сейчас»
 * приходит снаружи уже сдвинутым (см. minskNow в index.js).
 */
async function keyboardFor() {
  return mainKeyboard();
}

async function sendDay(env, data, message, offsetDays, base, now) {
  const userId = message.from.id;
  const settings = await getSettings(env, userId);
  const group = settings.group && findGroup(data, settings.group);
  if (!group) return askGroup(env, data, message.chat.id, userId);

  const target = toISODate(addDays(now, offsetDays));
  await sendMessage(
    env,
    message.chat.id,
    formatDay(data, group, target, toISODate(now), settings.lang, now),
    appButton(base, { group, lang: settings.lang, date: target }),
  );
}

async function askGroup(env, data, chatId, userId, text) {
  const settings = await getSettings(env, userId);
  const body =
    text ||
    'Выберите факультет, затем группу — или просто напишите её код (например <code>П-32</code>).';
  await sendMessage(
    env,
    chatId,
    `${body}\n\nТекущая группа: <b>${escapeHtml(settings.group || 'не выбрана')}</b>`,
    facultyKeyboard(data),
  );
}

async function askLanguage(env, data, chatId, userId, settings, base) {
  if (!settings.group) return askGroup(env, data, chatId, userId);

  const options = languagesOf(data, settings.group);
  if (!options.length) {
    await sendMessage(
      env,
      chatId,
      `У группы <b>${escapeHtml(settings.group)}</b> нет отдельных языковых потоков — иностранный язык идёт общим занятием.`,
      await keyboardFor(env, userId, base, settings),
    );
    return;
  }

  await sendMessage(
    env,
    chatId,
    [
      '🌐 <b>Какой у вас язык?</b>',
      '',
      `У группы <b>${escapeHtml(settings.group)}</b> есть отдельные занятия потока.`,
      'Выберите свой — остальные языки в расписании показываться не будут.',
      '',
      `Сейчас: <b>${escapeHtml(langLabel(data, settings.lang) || 'не выбран')}</b>`,
    ].join('\n'),
    languageKeyboard(data, settings.group, settings.lang),
  );
}

async function handleFeedbackText(env, data, message, settings, now, base, topic = null) {
  const result = await submitFeedback(env, {
    userId: message.from.id,
    text: message.text.trim(),
    contact: null,
    group: settings.group,
    lang: settings.lang,
    topic,
    source: 'bot',
    now,
  });

  await setState(env, message.from.id, null);

  if (!result.ok) {
    await sendMessage(
      env,
      message.chat.id,
      `Слишком много обращений за сутки (лимит ${result.limit}). Попробуйте завтра.`,
      await keyboardFor(env, message.from.id, base, settings),
    );
    return;
  }
  await sendMessage(
    env,
    message.chat.id,
    '✅ Спасибо! Обращение отправлено автору проекта.\n\n<i>Ваш профиль ему не передаётся — только текст.</i>',
    await keyboardFor(env, message.from.id, base, settings),
  );
}

async function handleMessage(env, data, message, base, now, request) {
  const chatId = message.chat.id;
  const userId = message.from.id;
  const text = (message.text || '').trim();
  const today = toISODate(now);
  const settings = await getSettings(env, userId);
  const group = settings.group && findGroup(data, settings.group);

  // ждём текст обращения - принимаем его вместо команды.
  // Кнопки меню не считаются текстом обращения: они отменяют режим обращения и работают как обычно.
  const dialogState = await getState(env, userId);
  const isMenuButton = MENU_TEXTS.has(text);
  if (dialogState?.startsWith('feedback') && isMenuButton) {
    await setState(env, userId, null);
  } else if (dialogState?.startsWith('feedback') && text && !text.startsWith('/')) {
    const topic = dialogState.split(':')[1] || null;
    await handleFeedbackText(env, data, message, settings, now, base, topic);
    return;
  }

  const webCmd = text.match(/^\/(?:web|external)(?:@\w+)?(?:\s+(\S+))?$/i);
  if (webCmd) {
    if (!isFounder(env, userId, message.chat)) {
      await sendMessage(env, chatId, '⛔ Команда доступна только основателю.');
      return;
    }
    const arg = (webCmd[1] || 'status').toLowerCase();
    let enabled;
    if (['on', 'open', '1', 'true', 'открыть'].includes(arg)) {
      enabled = true;
      await setExternalAccess(env, true);
    } else if (['off', 'close', '0', 'false', 'закрыть'].includes(arg)) {
      enabled = false;
      await setExternalAccess(env, false);
    } else if (['status', 'статус'].includes(arg)) {
      enabled = await getExternalAccess(env);
    } else {
      await sendMessage(
        env,
        chatId,
        'Использование: <code>/web on</code>, <code>/web off</code> или <code>/web status</code>.',
      );
      return;
    }
    await sendMessage(env, chatId, externalAccessText(enabled), externalAccessKeyboard(enabled));
    return;
  }

  if (text === BTN.widget || text.startsWith('/widget')) {
    if (!group) return askGroup(env, data, chatId, userId);
    await sendScheduleWidget(env, data, message, base, now, request, settings);
    return;
  }

  if (text.startsWith('/start') || text.startsWith('/help')) {
    await sendMessage(
      env,
      chatId,
      [
        '👋 <b>Расписание БТЭУ ПК</b>',
        '',
        'Показываю пары ФЭУ и ФКИФ с учётом чередования недель «над чертой» и «под чертой» и замен по датам.',
        '',
        `Ваша группа: <b>${escapeHtml(group || 'не выбрана')}</b>`,
        `Ваш язык: <b>${escapeHtml(langLabel(data, settings.lang) || 'не выбран')}</b>`,
        '',
        'Кнопка «🌐 Мой язык» убирает из расписания чужие языковые потоки:',
        'если учите английский — немецкого в расписании не будет.',
        '',
        'Группа и язык общие для бота и приложения.',
        '',
        '⚠️ Если расписание не загружается, отключите «Частный DNS» (AdGuard, Intra, NextDNS) или VPN и откройте приложение заново.',
        'Данные: bteu.by.',
      ].join('\n'),
      await keyboardFor(env, message.from.id, base, settings),
    );
    return;
  }

  if (text === BTN.today || text === BTN.tomorrow) {
    await sendDay(env, data, message, text === BTN.today ? 0 : 1, base, now);
    return;
  }

  if (text === BTN.week) {
    if (!group) return askGroup(env, data, chatId, userId);
    await sendMessage(
      env,
      chatId,
      formatWeek(data, group, today, settings.lang),
      appButton(base, { group, lang: settings.lang, date: today, view: 'week' }, '📱 Открыть неделю в приложении'),
    );
    return;
  }

  if (text === BTN.exams) {
    if (!group) return askGroup(env, data, chatId, userId);
    await sendMessage(
      env,
      chatId,
      formatExams(data, group, today),
      appButton(base, { group, lang: settings.lang, date: today, tab: 'exams' }, '📱 Открыть зачёты в приложении'),
    );
    return;
  }

  if (text === BTN.calls) {
    await sendMessage(env, chatId, formatCalls(data, now), await keyboardFor(env, message.from.id, base, settings));
    return;
  }

  if (text === BTN.group || text.startsWith('/group')) {
    await askGroup(env, data, chatId, userId);
    return;
  }

  if (text === BTN.lang || text.startsWith('/lang')) {
    return askLanguage(env, data, chatId, userId, settings, base);
  }


  if (text === BTN.feedback || text.startsWith('/feedback')) {
    await setState(env, userId, 'feedback');
    await sendMessage(
      env,
      chatId,
      [
        '✉️ <b>Жалоба или предложение</b>',
        '',
        'Выберите тему кнопками ниже и опишите суть следующим сообщением —',
        'или просто напишите текст сразу, тему отмечу как «Другое».',
        '',
        'Текст увидит только автор проекта, ваш профиль не передаётся.',
        'Если нужен ответ — оставьте в тексте @username или другой контакт.',
        '',
        '<i>Отмена — любая команда или кнопка меню, например /start.</i>',
      ].join('\n'),
      feedbackKeyboard(base, settings),
    );
    return;
  }

  const candidate = text.match(/^[А-Яа-яA-Za-z]\s?-?\s?\d{1,2}$/);
  if (candidate) {
    const found = findGroup(data, text);
    if (found) {
      await saveGroup(env, userId, found);
      await saveLang(env, userId, null);
      const next = { group: found, lang: null };
      const faculty = facultyOf(data, found);
      await sendMessage(
        env,
        chatId,
        `✅ Группа сохранена: <b>${escapeHtml(found)}</b>${faculty ? ` (${escapeHtml(faculty.short)})` : ''}.\n\n${formatDay(data, found, today, today, null, now)}`,
        appButton(base, { group: found, date: today }),
      );
      if (languagesOf(data, found).length) await askLanguage(env, data, chatId, userId, next, base);
      return;
    }
    const similar = Object.keys(data.groups)
      .filter((item) => item.startsWith(text.toUpperCase().slice(0, 1)))
      .slice(0, 8);
    await sendMessage(
      env,
      chatId,
      `Группа <b>${escapeHtml(text)}</b> не найдена.${
        similar.length ? `\n\nПохожие: ${similar.map(escapeHtml).join(', ')}` : ''
      }`,
      await keyboardFor(env, message.from.id, base, settings),
    );
    return;
  }

  await sendMessage(
    env,
    chatId,
    'Не понял команду. Используйте кнопки ниже или напишите код группы, например <code>Р-11</code>.',
    await keyboardFor(env, message.from.id, base, settings),
  );
}

async function handleCallback(env, data, callback, base, now) {
  const value = callback.data || '';
  const chatId = callback.message?.chat?.id;
  const messageId = callback.message?.message_id;
  const userId = callback.from.id;

  if (value === 'noop' || value === 'close') {
    await answerCallback(env, callback.id);
    return;
  }

  if (value === 'extaccess:on' || value === 'extaccess:off') {
    if (!isFounder(env, userId, callback.message?.chat)) {
      await answerCallback(env, callback.id, 'Только для основателя');
      return;
    }
    const enabled = value === 'extaccess:on';
    await setExternalAccess(env, enabled);
    await answerCallback(env, callback.id, enabled ? 'Доступ вне ТГ открыт' : 'Доступ вне ТГ закрыт');
    await editMessage(env, chatId, messageId, externalAccessText(enabled), externalAccessKeyboard(enabled));
    return;
  }

  if (value === 'faculties') {
    await answerCallback(env, callback.id);
    await editMessage(env, chatId, messageId, 'Выберите факультет:', facultyKeyboard(data));
    return;
  }

  if (value.startsWith('setfac:')) {
    const code = value.slice(7);
    const faculty = data.faculties.find((item) => item.code === code);
    await answerCallback(env, callback.id, faculty ? faculty.short : '');
    await editMessage(
      env,
      chatId,
      messageId,
      `Группы ${escapeHtml(faculty?.short || code)} — выберите свою:`,
      groupKeyboard(data, code, 0),
    );
    return;
  }

  if (value.startsWith('grp:')) {
    const [, code, page] = value.split(':');
    await answerCallback(env, callback.id);
    await editMessage(env, chatId, messageId, 'Выберите группу:', groupKeyboard(data, code, Number(page) || 0));
    return;
  }

  if (value.startsWith('setgrp:')) {
    const found = findGroup(data, value.slice(7));
    if (!found) {
      await answerCallback(env, callback.id, 'Группа не найдена');
      return;
    }
    await saveGroup(env, userId, found);
    await saveLang(env, userId, null);
    const faculty = facultyOf(data, found);
    await answerCallback(env, callback.id, `Группа ${found}`);
    await editMessage(
      env,
      chatId,
      messageId,
      `✅ Группа сохранена: <b>${escapeHtml(found)}</b>${faculty ? ` (${escapeHtml(faculty.short)})` : ''}.\n\nКнопки расписания и приложение теперь показывают пары этой группы.`,
      appButton(base, { group: found, date: toISODate(now) }),
    );
    const settings = { group: found, lang: null };
    await sendMessage(env, chatId, `Группа: <b>${escapeHtml(found)}</b>`, await keyboardFor(env, callback.from.id, base, settings));
    if (languagesOf(data, found).length) await askLanguage(env, data, chatId, userId, settings, base);
    return;
  }

  if (value.startsWith('fbtopic:')) {
    const code = value.slice(8);
    const label = TOPIC_LABEL[code] || TOPIC_LABEL.other;
    await setState(env, userId, `feedback:${TOPIC_LABEL[code] ? code : 'other'}`);
    await answerCallback(env, callback.id, label);
    await editMessage(
      env,
      chatId,
      messageId,
      [
        `✉️ Тема: <b>${escapeHtml(label)}</b>`,
        '',
        'Теперь напишите текст обращения следующим сообщением.',
        'Если нужен ответ — оставьте в тексте @username или другой контакт.',
        '',
        '<i>Отмена — любая команда или кнопка меню, например /start.</i>',
      ].join('\n'),
    );
    return;
  }

  if (value.startsWith('setlang:')) {
    const code = value.slice(8);
    const settings = await getSettings(env, userId);
    if (!settings.group) {
      await answerCallback(env, callback.id, 'Сначала выберите группу');
      return;
    }
    await saveLang(env, userId, code === NO_LANG ? null : code);
    const updated = { group: settings.group, lang: code === NO_LANG ? null : code };
    const label = langLabel(data, updated.lang) || 'не изучаю';
    await answerCallback(env, callback.id, label);
    await editMessage(
      env,
      chatId,
      messageId,
      [
        `✅ Язык сохранён: <b>${escapeHtml(label)}</b>`,
        '',
        updated.lang
          ? 'Занятия этого потока будут в расписании, остальные языки — нет.'
          : 'Языковые потоки скрыты, останется только общее расписание группы.',
        '',
        formatDay(data, updated.group, toISODate(now), toISODate(now), updated.lang, now),
      ].join('\n'),
      appButton(base, { group: updated.group, lang: updated.lang, date: toISODate(now) }),
    );
  }
}

// Точка входа
async function sendScheduleWidget(env, data, message, base, now, request, settings) {
  if (message.chat?.type !== 'private') {
    await sendMessage(env, message.chat.id, 'Интерактивный виджет пока доступен только в личном чате с ботом. Откройте его здесь командой /widget.');
    return;
  }
  // Без widget_query Telegram не доставит нажатия из HTML-виджета в webhook.
  const webhook = await registerWebhook(env, request);
  if (!webhook?.ok) {
    await sendMessage(env, message.chat.id, 'Не удалось включить интерактивные кнопки виджета. Попробуйте ещё раз позже.');
    return;
  }
  const date = toISODate(now);
  const chatData = createScheduleWidgetData(data, settings.group, date, settings.lang, now);
  const sent = await call(env, 'sendWidget', {
    chat_id: message.chat.id,
    html: scheduleWidgetHtml(),
    caption: '📅 Расписание ' + settings.group + ' · ' + formatShort(date) + '. Нажмите на стрелки для смены дня.',
    chat_data: chatData,
    allow_queries: true,
    reply_markup: appButton(base, { group: settings.group, lang: settings.lang, date }),
  });
  if (!sent?.ok || !sent.result?.message_id) {
    await sendMessage(
      env, message.chat.id,
      'Ваш клиент Telegram пока не поддерживает HTML-виджеты или Telegram не принял виджет. Обычное расписание и Mini App продолжают работать.',
      appButton(base, { group: settings.group, lang: settings.lang, date }),
    );
    return;
  }
  await saveWidgetState(env, message.chat.id, sent.result.message_id, {
    userId: String(message.from.id), group: settings.group, lang: settings.lang || null, date,
  });
}

async function handleWidgetQuery(query, env, data, now) {
  const chat = query.chat;
  const messageId = query.message_id;
  const answer = (payload) => call(env, 'answerWidgetQuery', {
    widget_query_id: query.id,
    data: typeof payload === 'string' ? payload : JSON.stringify(payload),
  });
  if (!chat || chat.type !== 'private' || !messageId) {
    await answer({ e: 'Виджет доступен в личном чате с ботом.' });
    return;
  }
  const saved = await getWidgetState(env, chat.id, messageId);
  if (!saved || saved.userId !== String(query.from?.id)) {
    await answer({ e: 'Не удалось найти это расписание. Отправьте /widget ещё раз.' });
    return;
  }
  const current = await getSettings(env, query.from.id);
  if (current.group !== saved.group) {
    await answer({ e: 'Группа изменилась. Создайте новый виджет командой /widget.' });
    return;
  }
  const action = String(query.data || '');
  let date = saved.date;
  if (action === 'prev') date = toISODate(addDays(fromISODate(date), -1));
  else if (action === 'next') date = toISODate(addDays(fromISODate(date), 1));
  else if (action === 'today' || action === 'refresh') date = toISODate(now);
  else {
    await answer({ e: 'Неизвестное действие. Создайте виджет заново командой /widget.' });
    return;
  }
  const chatData = createScheduleWidgetData(data, saved.group, date, saved.lang, now);
  const answered = await answer(chatData);
  if (!answered?.ok) return;
  const edited = await call(env, 'editMessageWidgetData', {
    chat_id: chat.id, message_id: messageId, chat_data: chatData,
  });
  const unchanged = /message is not modified/i.test(edited?.description || '');
  if (edited?.ok || unchanged) {
    await saveWidgetState(env, chat.id, messageId, { ...saved, date });
  }
}

export async function handleUpdate(update, env, request, data, now = new Date()) {
  const base = new URL('/', request.url).origin;
  try {
    if (update.message?.text) {
      await handleMessage(env, data, update.message, base, now, request);
    } else if (update.callback_query) {
      await handleCallback(env, data, update.callback_query, base, now);
    } else if (update.widget_query) {
      await handleWidgetQuery(update.widget_query, env, data, now);
    }
  } catch (error) {
    console.error('update failed:', error?.message || 'unknown');
  }
}

export async function registerWebhook(env, request) {
  const origin = new URL('/', request.url).origin;
  const payload = {
    url: `${origin}/telegram/webhook`,
    allowed_updates: ['message', 'callback_query', 'widget_query'],
    drop_pending_updates: false,
  };
  if (env.WEBHOOK_SECRET) payload.secret_token = env.WEBHOOK_SECRET;

  const response = await fetch(`${TG}${env.TELEGRAM_BOT_TOKEN}/setWebhook`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return response.json();
}