/**
 * Мини-приложение «Расписание БТЭУ ПК».
 * Чистые вычисления живут в core.js, здесь - только состояние и отрисовка.
 */

import {
  DAY_NAMES,
  SHORT_BREAK_MINUTES,
  dayTimeline,
  formatMinutes,
  pairHours,
  timelineNow,
  teacherParts,
  teacherRange,
  teacherStatus,
  relativeDayLabel,
  DAY_SHORT,
  timelineStatus,
  addDays,
  currentPair,
  escapeHtml,
  facultyOf,
  filterByLanguage,
  findGroup,
  fromISODate,
  isoWeekday,
  isValidISODate,
  languagesOf,
  minutesUntil,
  minskNow,
  pairsLabel,
  resolveLessons,
  examLessons,
  filterSessionEvents,
  sessionLessons,
  curriculumLessons,
  resolveWeekType,
  toISODate,
  typeTone,
  upcomingPair,
  parseTelegramUser,
  countStoredReactions,
  formatGroupShareText,
  computeLiveIslandState,
  computeUpcomingExamBadge,
  formatLessonShareText,
  lessonReactionKey,
} from './core.js';
import { DESIGN_KEY, calendarMarks, callsRail, dayRail, daySpotlight, examsList, groupPicker, normalizeDesign, pairsWord, spatialForm, teacherDays, weekStrips } from './layout-v2.js';
import { createOverridesController } from './overrides-ui.js';

const DATA_URL = '/data/schedule.json';
const APP_VERSION = '0.7.1';

// Время и учебная дата считаются по Минску, даже если телефон в другом часовом поясе.
let observedMinskDate = toISODate(minskNow());
setInterval(() => {
  const now = minskNow();
  const today = toISODate(now);
  if (today !== observedMinskDate) {
    observedMinskDate = today;
    if (state.followToday) state.date = today;
    renderAll();
  }
  // quiet: обновляем состояние, не перезапуская анимации появления карточек и шкалы
  if (state.screen === 'calls') renderCalls({ quiet: true });
  if (state.screen === 'schedule' && isV2()) {
    renderSchedule({ quiet: true });
    overrideController.addControls();
  } else if (state.screen === 'schedule') {
    renderLiveCard({ quiet: true });
    renderLiveIsland();
    refreshLessonTimeStates(now);
    if (state.view === 'day' && state.dayTimelineSource) {
      renderDayTimeline(state.dayTimelineSource.lessons, state.dayTimelineSource.iso, { quiet: true });
    }
  }
}, 30000);
const GROUP_KEY = 'bteu.group';
const LANG_KEY = 'bteu.lang';
const VIEW_KEY = 'bteu.view';
const PENDING_KEY = 'bteu.sync';
const PREF_LIVE_ISLAND = 'unic.pref.liveIsland.v1';
const PREF_COMPACT_DAY = 'unic.pref.compactDay.v1';
const PREF_HAPTICS = 'unic.pref.haptics.v1';
const REACTIONS_KEY = 'unic.reactions.v1';
const REACTION_META = [
  { id: 'seen', label: '✓ Был' },
  { id: 'hw', label: '⚠ ДЗ' },
  { id: 'pin', label: '📌 Важно' },
];

// localStorage в WebView бывает недоступен или очищается: ни одна операция не должна падать
const memoryStore = {};
const store = {
  get(key) {
    try {
      const value = localStorage.getItem(key);
      if (value !== null) return value;
    } catch (error) {
      /* хранилище закрыто, берём память */
    }
    return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
  },
  set(key, value) {
    memoryStore[key] = value;
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      /* только память: настройки живут до закрытия окна */
    }
  },
  remove(key) {
    delete memoryStore[key];
    try {
      localStorage.removeItem(key);
    } catch (error) {
      /* ничего */
    }
  },
};

// Облачное хранилище Telegram: не зависит от WebView и домена, переживает очистку кэша
function cloudStorage() {
  try {
    const cloud = tg && tg.CloudStorage;
    if (!cloud || !cloud.getItems) return null;
    if (tg.isVersionAtLeast && !tg.isVersionAtLeast('6.9')) return null;
    return cloud;
  } catch (error) {
    return null;
  }
}

function cloudRead() {
  return new Promise((resolve) => {
    const cloud = cloudStorage();
    if (!cloud) return resolve({});
    const timer = setTimeout(() => resolve({}), 2500);
    try {
      cloud.getItems([GROUP_KEY, LANG_KEY], (error, values) => {
        clearTimeout(timer);
        resolve(error || !values ? {} : values);
      });
    } catch (error) {
      clearTimeout(timer);
      resolve({});
    }
  });
}

function cloudWrite(key, value) {
  try {
    const cloud = cloudStorage();
    if (!cloud) return;
    if (value) cloud.setItem(key, value, () => {});
    else cloud.removeItem(key, () => {});
  } catch (error) {
    /* зеркало не критично */
  }
}

/** Что сохранено у пользователя на сервере; пусто, если запрос не удался. */
function serverSettings() {
  if (!initData) return Promise.resolve(null);
  return fetchJson('/api/me/settings', { headers: { [INIT_DATA_HEADER]: initData } }, 3500)
    .then((result) => (result.ok && result.data ? result.data : null))
    .catch(() => null);
}

/** Группа и язык, когда локально их нет: сначала сервер (общий с ботом), затем облако Telegram. */
async function restoreSettings() {
  const [server, cloud] = await Promise.all([serverSettings(), cloudRead()]);
  if (server && server.group) return { group: server.group, lang: server.lang || null };
  if (cloud && cloud[GROUP_KEY]) return { group: cloud[GROUP_KEY], lang: cloud[LANG_KEY] || null };
  return null;
}
const INIT_DATA_HEADER = 'X-Telegram-Init-Data';

const tg = window.Telegram?.WebApp;

/**
 * Внутри Telegram всегда есть подписанный initData; в обычном браузере - нет.
 * Если telegram-web-app.js не загрузился (медленная сеть, блокировка), Telegram всё равно кладёт
 * данные запуска в hash адреса и в sessionStorage - берём их оттуда, чтобы не показывать ложное
 * «откройте из Telegram».
 */
function readInitData() {
  if (tg?.initData) return tg.initData;
  try {
    const fromHash = new URLSearchParams(location.hash.replace(/^#/, '')).get('tgWebAppData');
    if (fromHash) return fromHash;
    const stored = JSON.parse(sessionStorage.getItem('__telegram__initParams') || '{}');
    return stored.tgWebAppData || '';
  } catch (error) {
    return '';
  }
}
const initData = readInitData();

const state = {
  data: null,
  group: null,
  lang: null,
  date: toISODate(minskNow()),
  followToday: true,
  swapDir: null,
  view: 'day',
  screen: null,
  previousScreen: 'schedule',
  picker: { faculty: null, group: null, lang: null, query: '' },
  error: null,
  sending: false,
  feedbackTopic: 'schedule',
  wantReply: false,
  dayTimelineSource: null,
  sessionFilter: 'all',
  design: 'v2',
};

/** Новое оформление (лента дня, неделя на шкале) или классические карточки — выбор в профиле. */
function isV2() {
  return state.design === 'v2';
}

function applyDesign(value) {
  state.design = normalizeDesign(value);
  document.documentElement.setAttribute('data-design', state.design);
  document.querySelectorAll('[data-design-mode]').forEach((button) => {
    const active = button.dataset.designMode === state.design;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
}

const el = (id) => document.getElementById(id);

const dom = {
  screens: {
    gate: el('screen-gate'),
    picker: el('screen-picker'),
    schedule: el('screen-schedule'),
    calls: el('screen-calls'),
    exams: el('screen-exams'),
    profile: el('screen-profile'),
    feedback: el('screen-feedback'),
  },
  tabbar: el('tabbar'),
  facultyGrid: el('facultyGrid'),
  groupGrid: el('groupGrid'),
  groupSearch: el('groupSearch'),
  groupHint: el('groupHint'),
  langBlock: el('langBlock'),
  langGrid: el('langGrid'),
  pickerConfirm: el('pickerConfirm'),
  pickerSemester: el('pickerSemester'),
  groupPill: el('groupPill'),
  groupPillText: el('groupPillText'),
  viewSwitch: el('viewSwitch'),
  dateNav: el('dateNav'),
  dateMain: el('dateMain'),
  dateSub: el('dateSub'),
  datePickerBackdrop: el('datePickerBackdrop'),
  datePickerMonth: el('datePickerMonth'),
  datePickerGrid: el('datePickerGrid'),
  datePickerSelected: el('datePickerSelected'),
  datePickerConfirm: el('datePickerConfirm'),
  dateTitle: el('dateTitle'),
  quickRow: el('quickRow'),
  liveCard: el('liveCard'),
  scheduleBody: el('scheduleBody'),
  callsBody: el('callsBody'),
  examsBody: el('examsBody'),
  examsSub: el('examsSub'),
  viewSwitchThumb: el('viewSwitchThumb'),
  profileGroupSub: el('profileGroupSub'),
  profileLangSub: el('profileLangSub'),
  ovBackdrop: el('ovBackdrop'),
  ovListBackdrop: el('ovListBackdrop'),
  profileWeekSub: el('profileWeekSub'),
  faqPanel: el('faqPanel'),
  footerNote: el('footerNote'),
  feedbackTopicGrid: el('topicGrid'),
  feedbackText: el('feedbackText'),
  feedbackCounter: el('feedbackCounter'),
  feedbackReplySwitch: el('feedbackReplySwitch'),
  feedbackContactWrap: el('feedbackContactWrap'),
  feedbackContact: el('feedbackContact'),
  feedbackSend: el('feedbackSend'),
  feedbackStatus: el('feedbackStatus'),
  homeScreenSub: el('homeScreenSub'),
  tabbarGlider: el('tabbarGlider'),
  sheetBackdrop: el('sheetBackdrop'),
  teacherBackdrop: el('teacherBackdrop'),
  teacherTitle: el('teacherTitle'),
  teacherBody: el('teacherBody'),
};

const overrideController = createOverridesController({
  state, initData, store, el, dom, dayData, renderAll, fetchJson,
  INIT_DATA_HEADER, haptic, formatCalendarDate, ruDate, escapeHtml,
  showOverlay, hideOverlay, isOverlayOpen, syncTelegramBackButton,
});

const FAQ = [
  {
    q: 'Что означают «над чертой» и «под чертой»?',
    a: 'Учебные недели в БТЭУ ПК чередуются. Одну неделю пары идут по верхней строке стабильного расписания, следующую — по нижней. Приложение само определяет тип недели по дате, поэтому переключать ничего не нужно.',
  },
  {
    q: 'Почему на одну пару иногда две разные дисциплины?',
    a: 'В стабильном расписании встречаются замены с даты: например, «с 12.11.26» вместо прежнего предмета. Мы показываем только тот вариант, который действует на выбранную дату, и помечаем его отметкой «с …».',
  },
  {
    q: 'Откуда берутся данные?',
    a: 'Источник — файлы стабильного расписания с bteu.by для двух факультетов: ФЭУ и ФКИФ. Файл формируется при ручной пересборке проекта; дата его формирования указана внизу экрана. Автоматическое ежедневное обновление пока не настроено.',
  },
  {
    q: 'Расписание не совпадает с сайтом',
    a: 'Деканат может менять расписание в течение семестра: переносы и замены появляются раньше, чем обновляется стабильное расписание. Всегда сверяйтесь с объявлениями кафедры или сайтом bteu.by.',
  },
];

// ИНИЦИАЛИЗАЦИЯ
/** Лёгкая тактильная отдача в Telegram; молча пропускается в старых клиентах. */
function tgSupports(version) {
  return Boolean(tg) && (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast(version));
}

function readBoolPref(key, fallback) {
  const raw = store.get(key);
  if (raw === 'true') return true;
  if (raw === 'false') return false;
  return fallback;
}

function applyBehaviorPrefs() {
  const liveOn = readBoolPref(PREF_LIVE_ISLAND, true);
  const compactOn = readBoolPref(PREF_COMPACT_DAY, false);
  const hapticsOn = readBoolPref(PREF_HAPTICS, true);
  if (compactOn) document.documentElement.setAttribute('data-compact-day', 'true');
  else document.documentElement.removeAttribute('data-compact-day');
  el('prefLiveIslandSwitch')?.setAttribute('aria-checked', String(liveOn));
  el('prefCompactDaySwitch')?.setAttribute('aria-checked', String(compactOn));
  el('prefHapticsSwitch')?.setAttribute('aria-checked', String(hapticsOn));
  renderLiveIsland();
}

function haptic(style = 'light') {
  if (!readBoolPref(PREF_HAPTICS, true)) return;
  if (!tgSupports('6.1')) return;
  try {
    tg?.HapticFeedback?.impactOccurred?.(style);
  } catch {
    /* не во всех клиентах есть HapticFeedback */
  }
}

function hapticResult(type = 'success') {
  if (!readBoolPref(PREF_HAPTICS, true)) return;
  if (!tgSupports('6.1')) return;
  try {
    tg?.HapticFeedback?.notificationOccurred?.(type);
  } catch {
    /* ignore */
  }
}

function initTelegram() {
  if (!tg) return;
  try {
    tg.ready();
    tg.expand();
    if (tgSupports('6.1')) {
      if (window.UnicTheme?.apply) {
        window.UnicTheme.apply();
      } else {
        tg.setHeaderColor?.('#0c1220');
        tg.setBackgroundColor?.('#0c1220');
      }
      tg.BackButton?.onClick(() => {
        if (overrideController.closeTop()) return;
        if (isOverlayOpen(dom.datePickerBackdrop)) {
          closeDatePicker();
          return;
        }
        if (isOverlayOpen(dom.teacherBackdrop)) {
          closeTeacher();
          return;
        }
        if (isOverlayOpen(dom.sheetBackdrop)) {
          closeSheet();
          return;
        }
        if ((state.screen === 'picker' || state.screen === 'feedback') && state.group) {
          showScreen('schedule');
        }
      });
      syncTelegramBackButton();
    }
    if (tgSupports('7.7')) {
      tg.disableVerticalSwipes?.();
    }
  } catch (error) {
    console.warn('Telegram WebApp недоступен', error);
  }
}

const FETCH_TIMEOUT_MS = 10000;
const FETCH_ATTEMPTS = 2;
/** Причина последней неудачной загрузки расписания: попадает в подсказку на экране ошибки. */
let lastDataError = null;

/** Запрос с жёстким таймаутом (включая чтение тела): без него зависший запрос оставлял «вечную» загрузку. */
async function fetchJson(url, options = {}, timeout = FETCH_TIMEOUT_MS) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer;
  const timeoutPromise = new Promise((resolve, reject) => {
    timer = setTimeout(() => {
      if (controller) controller.abort();
      reject(new Error('timeout'));
    }, timeout);
  });
  try {
    const request = (async () => {
      const response = await fetch(url, controller ? { ...options, signal: controller.signal } : options);
      let data = null;
      let diag = '';
      // Некоторые клиенты (Telegram на Android) отдают тело, которое не распаковалось: проверяем gzip-заголовок сами
      const buffer = await response.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      let text;
      if (bytes[0] === 0x1f && bytes[1] === 0x8b && typeof DecompressionStream === 'function') {
        text = await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
      } else {
        text = new TextDecoder().decode(bytes);
      }
      try {
        data = JSON.parse(text);
      } catch (error) {
        data = null;
        diag = ` len=${text.length} head=${JSON.stringify(text.slice(0, 40))}`;
      }
      return { status: response.status, ok: response.ok, data, diag };
    })();
    return await Promise.race([request, timeoutPromise]);
  } finally {
    clearTimeout(timer);
  }
}

/** Данные получены или показан экран ошибки: убираем стартовую заставку из index.html. */
function markReady() {
  window.__bteuReady = true;
  const boot = document.getElementById('boot');
  if (boot) boot.style.display = 'none';
}

/** Любой неожиданный сбой при запуске - понятный экран вместо бесконечной заставки. */
function fatal(error) {
  console.error('Сбой запуска', error);
  const code = String((error && error.message) || error).slice(0, 120);
  try {
    lastDataError = code;
    showScreen('gate');
    renderGate('data_unavailable');
    markReady();
  } catch (inner) {
    if (window.__bteuFail) window.__bteuFail('Не удалось запустить приложение', 'Закройте мини-приложение и откройте его заново.', code);
  }
}

function showDataWarning(message, { retry = false } = {}) {
  const box = el('dataWarning');
  if (!box) return;
  box.innerHTML = `<span class="data-warning-dot" aria-hidden="true"></span><span class="data-warning-text">${escapeHtml(message)}</span>${retry ? '<button class="data-warning-btn" type="button" data-retry-online>Обновить</button>' : ''}<button class="data-warning-close" type="button" data-dismiss-warning aria-label="Скрыть предупреждение"><svg class="icon icon-sm"><use href="#i-close"/></svg></button>`;
  box.hidden = false;
}

function hideDataWarning() {
  const box = el('dataWarning');
  if (!box) return;
  box.hidden = true;
  box.innerHTML = '';
}

async function finalizeLoadedData({ targetScreen = null, restoring = null, pendingSync = false } = {}) {
  if (!state.group && restoring && state.data) {
    const restored = await restoring;
    if (restored && restored.group) {
      state.group = restored.group;
      if (restored.lang && !state.lang) state.lang = restored.lang;
    }
  }
  if (!state.data) {
    showScreen('gate');
    renderGate(state.error || 'data_unavailable');
    return;
  }
  if (state.group) {
    const valid = findGroup(state.data, state.group);
    state.group = valid;
    if (valid) {
      persistSettings();
      if (pendingSync) syncSettingsToBot();
    }
    // выбранный язык должен существовать у группы
    if (valid && state.lang && !languagesOf(state.data, valid).some((o) => o.code === state.lang)) {
      state.lang = null;
    }
  }
  if (!state.group) {
    state.picker.faculty = state.data?.faculties?.[0]?.code || null;
    state.picker.group = null;
    state.picker.lang = null;
    renderPicker();
    showScreen('picker');
    return;
  }
  renderAll();
  if (targetScreen) {
    if (targetScreen === 'picker') {
      openPickerScreen();
      return;
    }
    if (targetScreen === 'feedback') renderFeedback();
    showScreen(targetScreen);
    return;
  }
  if (state.screen === 'gate') {
    showScreen(state.previousScreen && state.previousScreen !== 'gate' ? state.previousScreen : 'schedule');
  }
}

async function loadData({ fromBoot = false } = {}) {
  state.data = null; state.error = null; renderSkeletons();
  const requestOptions = initData ? { headers: { [INIT_DATA_HEADER]: initData } } : {};
  for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
    try {
      const result = await fetchJson(DATA_URL, requestOptions);
      const data = result.data;
      if (!result.ok || !data || !data.groups || !data.faculties) throw new Error('HTTP ' + result.status + (result.diag || ''));
      state.data = data; state.error = null; hideDataWarning();
      if (!fromBoot) await finalizeLoadedData();
      return;
    } catch (error) {
      lastDataError = error && error.message ? error.message : 'network';
      console.warn('Не удалось загрузить расписание (попытка ' + attempt + ' из ' + FETCH_ATTEMPTS + ')', error);
      if (attempt < FETCH_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
    }
  }
  state.data = null; state.error = 'data_unavailable';
  showScreen('gate'); renderGate(state.error); markReady();
}

// НАВИГАЦИЯ
const TAB_BY_SCREEN = { schedule: 0, calls: 0, exams: 1, profile: 2 };
const TAB_SCREENS = ['schedule', 'exams', 'profile'];

/*
 * Шторки и календарь закрываются анимацией: на время закрытия оверлей остаётся в DOM с классом
 * .is-closing, но для логики (BackButton, Escape) уже считается закрытым.
 */
const overlayTimers = new Map();
function isOverlayOpen(node) {
  return Boolean(node) && !node.hidden && !node.classList.contains('is-closing');
}
function showOverlay(node) {
  if (overlayTimers.has(node)) {
    clearTimeout(overlayTimers.get(node));
    overlayTimers.delete(node);
  }
  node.classList.remove('is-closing');
  node.hidden = false;
}
function prefersReducedMotion() {
  return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
}
function hideOverlay(node) {
  if (!isOverlayOpen(node)) return;
  if (prefersReducedMotion()) {
    node.hidden = true;
    return;
  }
  node.classList.add('is-closing');
  overlayTimers.set(node, setTimeout(() => {
    overlayTimers.delete(node);
    node.classList.remove('is-closing');
    node.hidden = true;
  }, 200));
}

function syncTelegramBackButton() {
  if (!tg?.BackButton || !tgSupports('6.1')) return;
  const overlayOpen = (dom.datePickerBackdrop && isOverlayOpen(dom.datePickerBackdrop))
    || (dom.teacherBackdrop && isOverlayOpen(dom.teacherBackdrop))
    || (dom.sheetBackdrop && isOverlayOpen(dom.sheetBackdrop))
    || overrideController.isOpen();
  const nestedScreen = state.group && (state.screen === 'picker' || state.screen === 'feedback');
  if (overlayOpen || nestedScreen) tg.BackButton.show();
  else tg.BackButton.hide();
}

/**
 * Переключение экранов с анимацией перелистывания:
 * между вкладками - слайд в сторону движения, на вложенные экраны - подъём снизу.
 */
function showScreen(name) {
  const previous = state.screen;
  if (previous && previous !== name && previous !== 'picker' && previous !== 'feedback' && previous !== 'gate') {
    state.previousScreen = previous;
  }
  state.screen = name;
  if (staleScreens.has(name)) renderLazyScreen(name);

  const pickerBack = el('pickerBack');
  if (pickerBack) pickerBack.hidden = !state.group;

  const fromIndex = TAB_SCREENS.indexOf(previous);
  const toIndex = TAB_SCREENS.indexOf(name);

  for (const [key, node] of Object.entries(dom.screens)) {
    if (!node) continue;
    const isTarget = key === name;

    if (isTarget) node.querySelectorAll('.is-quiet').forEach((box) => box.classList.remove('is-quiet'));
    if (isTarget && previous !== name && dom.scheduleBody) delete dom.scheduleBody.dataset.dir;
    // Сначала раскрываем целевой экран: offsetWidth скрытого элемента равен нулю.
    node.hidden = !isTarget;
    if (!isTarget) {
      node.classList.remove('enter-left', 'enter-right', 'enter-up');
      continue;
    }

    if (previous && previous !== name) {
      let animation = 'enter-up';
      if (fromIndex !== -1 && toIndex !== -1) {
        animation = toIndex > fromIndex ? 'enter-right' : 'enter-left';
      }
      node.classList.remove('enter-left', 'enter-right', 'enter-up');
      void node.offsetWidth; // reflow уже видимого и заполненного экрана
      node.classList.add(animation);
    } else if (!previous) {
      node.classList.add('enter-up');
    }
  }

  const fullScreen = name === 'picker' || name === 'gate' || name === 'feedback';
  if (dom.tabbar) dom.tabbar.hidden = fullScreen;

  const items = dom.tabbar?.querySelectorAll('.tabbar-item') || [];
  items.forEach((item, index) => {
    const active = index === TAB_BY_SCREEN[name];
    item.classList.toggle('is-active', active);
    if (active) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  moveGlider(TAB_BY_SCREEN[name]);
  if (name === 'schedule') moveViewThumb();
  if (name === 'profile') syncProfileHero();

  syncTelegramBackButton();
  window.scrollTo(0, 0);
}

/** Двигаем «пилюлю» активной вкладки за нажатой иконкой. */
function moveGlider(index) {
  if (!dom.tabbarGlider || !dom.tabbar) return;
  const items = dom.tabbar.querySelectorAll('.tabbar-item');
  const item = items[index];
  if (!item || dom.tabbar.hidden) {
    dom.tabbarGlider.classList.add('is-hidden');
    return;
  }
  dom.tabbarGlider.classList.remove('is-hidden');
  dom.tabbarGlider.style.width = `${item.offsetWidth}px`;
  dom.tabbarGlider.style.transform = `translateX(${item.offsetLeft}px)`;
  // Первая позиция — без «прилёта» от левого края; дальше включаем пружинный переход.
  if (!dom.tabbarGlider.classList.contains('is-ready')) {
    void dom.tabbarGlider.offsetWidth;
    dom.tabbarGlider.classList.add('is-ready');
  }
}

/** Подложка переключателя «День / Неделя» едет к активному режиму (как «пилюля» таббара). */
function moveViewThumb() {
  const thumb = dom.viewSwitchThumb;
  if (!thumb || !dom.viewSwitch) return;
  const active = dom.viewSwitch.querySelector('.segmented-item.is-active');
  if (!active || !active.offsetWidth) return; // экран скрыт — пересчитаем при показе
  thumb.style.width = `${active.offsetWidth}px`;
  thumb.style.transform = `translateX(${active.offsetLeft}px)`;
  if (!dom.viewSwitch.classList.contains('has-thumb')) {
    dom.viewSwitch.classList.add('has-thumb');
    void thumb.offsetWidth;
    thumb.classList.add('is-ready');
  }
}

/** Группа и язык сохраняются сразу в двух местах: в окне и в облаке Telegram. */
function persistSettings() {
  if (state.group) {
    store.set(GROUP_KEY, state.group);
    cloudWrite(GROUP_KEY, state.group);
  }
  if (state.lang) store.set(LANG_KEY, state.lang);
  else store.remove(LANG_KEY);
  cloudWrite(LANG_KEY, state.lang || '');
}

/** Сохраняет выбор без перехода на другой экран: группа не теряется, даже если уйти с экрана выбора. */
function commitChoice(name, lang) {
  state.group = name;
  state.lang = lang || null;
  persistSettings();
  syncSettingsToBot();
}

function selectGroup(name, lang = null) {
  state.group = name;
  state.lang = lang;
  persistSettings();
  syncSettingsToBot();
  renderAll();
  showScreen('schedule');
}

function selectLang(lang) {
  state.lang = lang || null;
  persistSettings();
  syncSettingsToBot();
  renderAll();
}

/**
 * Сообщаем боту группу и язык, чтобы в чате приходило то же расписание.
 * Работает только внутри Telegram: личность подтверждается подписью initData.
 * Пока бот не подтвердил выбор, он помечен как неотправленный: ссылка из бота с его старой группой
 * не должна перекрывать выбор из приложения, а отправка повторится при следующем запуске.
 */
function syncSettingsToBot() {
  if (!initData || !state.group) return Promise.resolve(false);
  store.set(PENDING_KEY, '1');
  return fetchJson(
    '/api/me/settings',
    {
      method: 'POST',
      headers: { 'content-type': 'application/json', [INIT_DATA_HEADER]: initData },
      body: JSON.stringify({ group: state.group, lang: state.lang }),
    },
    8000,
  )
    .then((result) => {
      // 4xx, кроме 401, повтором не лечится (например, группа исчезла): метку снимаем
      if (result.ok || (result.status >= 400 && result.status < 500 && result.status !== 401)) store.remove(PENDING_KEY);
      return result.ok;
    })
    .catch(() => false);
}

// ДАННЫЕ ДНЯ
function groupData(name) {
  return state.data?.groups?.[name] || null;
}

function dayData(iso) {
  const group = groupData(state.group);
  if (!group) return { group: null, weekType: null, weekday: 0, raw: [], lessons: [], cancelled: [], exams: [] };

  const weekType = resolveWeekType(iso, state.data.weekCalendar, state.data.meta?.semesterStart);
  const weekday = isoWeekday(fromISODate(iso));
  const all = weekday === 7 ? [] : group.weeks?.[weekType]?.[String(weekday)] || [];
  // занятия чужого языкового потока не показываем вовсе
  const raw = filterByLanguage(all, state.lang).concat(
    sessionLessons(group, iso),
    curriculumLessons(group, iso),
  );
  // Зачёты и защиты — отдельные события поверх обычного расписания.
  const baseLessons = resolveLessons(raw, iso);
  const lessons = overrideController.apply(baseLessons, { iso, weekday, weekType }, state.group);
  return { group, weekType, weekday, raw, lessons, cancelled: [], exams: examLessons(group, iso) };
}

function variantCount(raw, pair) {
  // Считаем только содержательно разные варианты: у одной пары часто бывает
  // несколько записей с датами «с …», но с тем же предметом и аудиторией.
  const seen = new Set(
    raw
      .filter((lesson) => lesson.pair === pair)
      .map((lesson) => `${lesson.subject}|${lesson.room || ''}|${lesson.teacher || ''}`),
  );
  return seen.size;
}

function langLabel(code) {
  if (!code) return null;
  return state.data?.languages?.[code] || code;
}

/** «2» → «2-я» - для подписей вроде «2-я пара». */
function ordinal(number) {
  return `${number}-я`;
}

// ОТРИСОВКА
function renderAll() {
  if (!state.data) return;
  renderHeader();
  renderSchedule();
  overrideController.addControls();
  overrideController.updateRow();
  paintCardReactions();
  syncDockDateChip();
  syncExamsTabBadge();
  // Скрытые экраны не перерисовываем при каждом листании дня: помечаем устаревшими
  // и строим заново в момент открытия (showScreen). Раньше каждое нажатие «вперёд/назад»
  // пересобирало все пять экранов, а профиль ещё и сбрасывал раскрытый вопрос FAQ.
  LAZY_SCREENS.forEach((name) => {
    if (!state.screen || state.screen === name) renderLazyScreen(name);
    else staleScreens.add(name);
  });
  scheduleIdleRender();
}

const LAZY_SCREENS = ['picker', 'calls', 'exams', 'profile'];
const staleScreens = new Set();

// Устаревшие экраны достраиваем в паузах, по одному за раз, чтобы вкладка открывалась мгновенно,
// а листание дней при этом не тормозило.
let idleRenderPending = false;
function scheduleIdleRender() {
  if (idleRenderPending || !staleScreens.size) return;
  idleRenderPending = true;
  const run = (deadline) => {
    idleRenderPending = false;
    const name = staleScreens.values().next().value;
    if (!name || !state.data) return;
    if (deadline && deadline.timeRemaining && deadline.timeRemaining() < 8 && !deadline.didTimeout) {
      scheduleIdleRender();
      return;
    }
    renderLazyScreen(name);
    scheduleIdleRender();
  };
  if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 3000 });
  else setTimeout(run, 400);
}

function renderLazyScreen(name) {
  staleScreens.delete(name);
  if (name === 'picker') renderPicker();
  else if (name === 'calls') renderCalls();
  else if (name === 'exams') renderExams();
  else if (name === 'profile') { renderProfile(); overrideController.updateRow(); }
}

function renderSkeletons() {
  dom.scheduleBody.innerHTML = Array.from({ length: 4 })
    .map(() => '<div class="skeleton"></div>')
    .join('');
}

function syncPickerStage() {
  const pickerContainer = el('pickerContainer');
  if (!pickerContainer) return;
  pickerContainer.classList.toggle('has-faculty', Boolean(state.picker.faculty));
  pickerContainer.classList.toggle('is-searching', Boolean((state.picker.query || '').trim()));
}

function renderPicker() {
  const data = state.data;
  if (!data) return;

  const pickerBack = el('pickerBack');
  if (pickerBack) pickerBack.hidden = !state.group;

  dom.pickerSemester.textContent = data.meta?.semester || 'Расписание';
  dom.facultyGrid.innerHTML = data.faculties
    .map(
      (faculty) => `
          <button class="faculty-card${state.picker.faculty === faculty.code ? ' is-active' : ''}"
              data-faculty="${escapeHtml(faculty.code)}" type="button"
              aria-pressed="${state.picker.faculty === faculty.code}">
        <span class="faculty-code">${escapeHtml(faculty.short)}</span>
        <span class="faculty-name">${escapeHtml(faculty.name)}</span>
      </button>`,
    )
    .join('');

  renderGroupGrid();
}

function renderGroupGrid() {
  const data = state.data;
  const faculty = data?.faculties.find((item) => item.code === state.picker.faculty);
  syncPickerStage();

  if (!faculty) {
    dom.groupGrid.innerHTML = '<p class="grid-empty">Сначала выберите факультет</p>';
    if (dom.groupSearch) dom.groupSearch.closest('.g2-search').hidden = true;
    dom.groupHint.textContent = 'Всего два факультета: ФЭУ и ФКИФ';
    dom.langBlock.hidden = true;
    dom.pickerConfirm.disabled = true;
    return;
  }

  if (dom.groupSearch) dom.groupSearch.closest('.g2-search').hidden = false;
  dom.groupGrid.innerHTML = isV2()
    ? groupPicker(faculty.groups, { selected: state.picker.group, query: state.picker.query || '' })
    : faculty.groups
    .map(
      (group) => `
      <button class="chip${state.picker.group === group ? ' is-active' : ''}"
              data-group="${escapeHtml(group)}" type="button">
        ${escapeHtml(group)}
        <span class="chip-note">${courseLabel(group)}</span>
      </button>`,
    )
    .join('');

  const note = `${faculty.short} · ${faculty.groups.length} ${
    faculty.groups.length === 1 ? 'группа' : 'групп'
  }`;
  dom.groupHint.textContent = isV2() ? `${note}` : `${note} — выберите группу ниже`;
  dom.pickerConfirm.disabled = !state.picker.group;
  renderLanguageBlock();
}

/** Языковые потоки показываем только если у выбранной группы они есть. */
function renderLanguageBlock() {
  const options = state.picker.group ? languagesOf(state.data, state.picker.group) : [];
  if (!options.length) {
    dom.langBlock.hidden = true;
    return;
  }

  dom.langBlock.hidden = false;
  const chips = [
    { code: null, label: 'Не изучаю' },
    ...options.map((option) => ({ code: option.code, label: option.label })),
  ];
  dom.langGrid.innerHTML = chips
    .map(
      (chip) => `
      <button class="chip${(state.picker.lang || null) === chip.code ? ' is-active' : ''}"
              data-lang="${chip.code ?? ''}" type="button">
        ${escapeHtml(chip.label)}
      </button>`,
    )
    .join('');
}

function courseLabel(group) {
  const match = group.match(/(\d)/);
  return match ? `${match[1]} курс` : '';
}

function renderHeader() {
  const name = state.group;
  const faculty = name ? facultyOf(state.data, name) : null;
  dom.groupPillText.textContent = name
    ? (isV2() && faculty && faculty.short ? `${faculty.short} / ${name}` : name)
    : 'Выбрать группу';
  const language = langLabel(state.lang);
  dom.profileGroupSub.textContent = name
    ? `${name} · ${faculty?.short || ''} · ${courseLabel(name)}`
    : 'не выбрана';
  dom.profileLangSub.textContent = language
    ? language
    : languagesOf(state.data, name || '').length
      ? 'не выбран — потоки скрыты'
      : 'у группы нет отдельных потоков';

  const date = fromISODate(state.date);
  const dayMonthLabel = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  dom.dateMain.textContent = dayMonthLabel;
  const heroDayNum = el('heroDayNum');
  const heroMonth = el('heroMonth');
  if (heroDayNum) heroDayNum.textContent = String(date.getDate()).padStart(2, '0');
  if (heroMonth) {
    const monthPart = dayMonthLabel.replace(/^\d+\s*/, '');
    heroMonth.textContent = monthPart ? monthPart.charAt(0).toLocaleUpperCase('ru-RU') + monthPart.slice(1) : '';
  }
  const info = dayData(state.date);
  // заочникам недели не нужны: у сессии своя дата на каждое занятие
  const sessionGroup = Boolean(info.group && info.group.form === 'заочная');
  const weekBit =
    state.view === 'day' && info.weekType && !sessionGroup
      ? ` · <span class="week-badge"><span class="week-dot" data-week="${escapeHtml(info.weekType)}"></span>${escapeHtml(info.weekType)}</span>`
      : sessionGroup && state.view === 'day'
        ? ' · <span class="week-badge">сессия</span>'
        : '';
  const langBit = langLabel(state.lang) ? ` · ${escapeHtml(langLabel(state.lang))}` : '';
  dom.dateSub.innerHTML = `${escapeHtml(DAY_NAMES[info.weekday] || '')}${weekBit}${langBit}`;
  dom.dateNav.hidden = state.view !== 'day';
  dom.quickRow.hidden = state.view !== 'day';
  const weekHeroStage = el('weekHeroStage');
  if (weekHeroStage) weekHeroStage.hidden = !(state.view === 'week' && isV2() && state.group && !state.error);

  const todayDate = minskNow();
  const today = toISODate(todayDate);
  const tomorrow = toISODate(addDays(fromISODate(today), 1));
  dom.quickRow.querySelectorAll('.quick-chip[data-quick]').forEach((chip) => {
    const target = chip.dataset.quick === 'today' ? today : tomorrow;
    chip.classList.toggle('is-active', state.date === target);
  });

  dom.viewSwitch.querySelectorAll('.segmented-item').forEach((item) => {
    const active = item.dataset.view === state.view;
    item.classList.toggle('is-active', active);
    item.setAttribute('aria-selected', String(active));
    item.tabIndex = active ? 0 : -1;
  });
  moveViewThumb();

  const startOfWeek = addDays(fromISODate(state.date), 1 - isoWeekday(fromISODate(state.date)));
  dom.profileWeekSub.textContent = `Пн — Сб · неделя ${resolveWeekType(toISODate(startOfWeek), state.data.weekCalendar, state.data.meta?.semesterStart)}`;
}

function renderLiveCard({ quiet = false } = {}) {
  dom.liveCard.classList.toggle('is-quiet', quiet);
  if (!state.data || state.view !== 'day' || state.date !== toISODate(minskNow())) {
    dom.liveCard.innerHTML = '';
    return;
  }

  const now = minskNow();
  const calls = state.data.calls || [];
  const info = dayData(state.date);
  const has = (pair) => info.lessons.some((lesson) => lesson.pair === pair);

  const running = currentPair(calls, now);
  const next = upcomingPair(calls, now);

  let title = '';
  let sub = '';
  let color = '';

  if (running && has(running.pair)) {
    const lesson = info.lessons.find((item) => item.pair === running.pair);
    title = `Сейчас идёт ${ordinal(running.pair)} пара`;
    sub = `${lesson.subject}${lesson.room ? ` · ауд. ${lesson.room}` : ''}`;
  } else if (next && minutesUntil(next.start, now) <= 60 && has(next.pair)) {
    const lesson = info.lessons.find((item) => item.pair === next.pair);
    title = `Следующая пара через ${minutesUntil(next.start, now)} мин`;
    sub = `${ordinal(next.pair)} пара в ${next.start} · ${lesson.subject}`;
    color = ' style="background:var(--gold);animation:none"';
  }

  if (!title) {
    dom.liveCard.innerHTML = '';
    return;
  }

  dom.liveCard.innerHTML = `
    <div class="live-card">
      <span class="live-dot"${color}></span>
      <span class="live-text">
        <span class="live-title">${escapeHtml(title)}</span>
        <span class="live-sub">${escapeHtml(sub)}</span>
      </span>
    </div>`;
}

function renderLiveIsland() {
  const island = el('liveStatusIsland');
  if (!island) return;
  if (!readBoolPref(PREF_LIVE_ISLAND, true) || !state.data || !state.group || state.error || state.view !== 'day') {
    island.hidden = true;
    return;
  }
  const now = minskNow();
  const isToday = state.date === toISODate(now);
  if (!isToday) {
    island.hidden = true;
    return;
  }
  const info = dayData(state.date);
  const items = info.lessons.concat(info.exams);
  const status = computeLiveIslandState(items, now.getHours() * 60 + now.getMinutes(), {
    groupName: state.group,
    isToday,
  });
  if (!status.visible) {
    island.hidden = true;
    return;
  }
  island.hidden = false;
  island.dataset.kind = status.kind;
  const label = el('liveIslandLabel');
  const meta = el('liveIslandMeta');
  const fill = el('liveIslandFill');
  if (label) label.textContent = status.label;
  if (meta) meta.textContent = status.meta;
  if (fill) fill.style.width = `${status.progress}%`;
}

/** Имя преподавателя в карточке — кнопка, открывающая его расписание; остальной текст (звания, пометки) обычный. */
function teacherMeta(raw) {
  return teacherParts(raw)
    .map((part) => (part.key
      ? `<button class="teacher-link" type="button" data-teacher="${escapeHtml(part.key)}" data-label="${escapeHtml(part.text)}">${escapeHtml(part.text)}</button>`
      : escapeHtml(part.text)))
    .join('');
}

function lessonCard(lesson, index, variants = 0, dateISO = state.date) {
  const now = minskNow();
  const isToday = dateISO === toISODate(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  const toMinutes = (value) => {
    const [h, m] = String(value).split(':').map(Number);
    return h * 60 + m;
  };
  const isNow = !lesson.exam && isToday && minutes >= toMinutes(lesson.start) && minutes <= toMinutes(lesson.end);
  const isPassed = !lesson.exam && isToday && minutes > toMinutes(lesson.end);
  const numberLabel = lesson.exam ? (lesson.type === 'Консультация' || lesson.type === 'Защита курсовой' ? 'К' : 'З') : lesson.pair;
  const timeLabel = lesson.end ? `<b>${escapeHtml(lesson.start)}</b> — ${escapeHtml(lesson.end)}` : `<b>${escapeHtml(lesson.start)}</b>`;
  const badgeText = lesson.type;
  const tone = typeTone(lesson.type);
  const editButton = lesson._ovKey && !lesson.exam
    ? `<button class="ov-edit" type="button" data-ov-edit="${escapeHtml(lesson._ovKey)}" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>`
    : '';

  const meta = [];
  if (lesson.room) {
    meta.push(`<span class="meta-item"><svg class="icon"><use href="#i-pin"/></svg>${escapeHtml(lesson.room)}</span>`);
  }
  if (lesson.teacher) {
    meta.push(`<span class="meta-item"><svg class="icon"><use href="#i-teacher"/></svg><span class="teacher-names">${teacherMeta(lesson.teacher)}</span></span>`);
  }
  if (lesson.subgroup) {
    meta.push(`<span class="meta-item">${escapeHtml(lesson.subgroup)}</span>`);
  }

  const notes = [];
  if (variants > 1 && lesson.from && !lesson.curriculum) notes.push(`с ${ruDate(lesson.from)}`);
  if (lesson.lang) notes.push(langLabel(lesson.lang) || 'языковой поток');
  if (lesson.curriculum) notes.push('по учебному плану');

  return `
    <article class="lesson${isNow ? ' is-now' : ''}${isPassed ? ' is-passed' : ''}"
      data-date="${escapeHtml(dateISO)}" data-start="${escapeHtml(lesson.start || '')}" data-end="${escapeHtml(lesson.end || '')}" style="--i:${index}">
      <div class="lesson-num" data-tone="${tone}">${numberLabel}</div>
      <div class="lesson-body">
        ${editButton}
        <div class="lesson-top">
          <span class="lesson-time">${timeLabel}</span>
          ${badgeText ? `<span class="badge" data-tone="${tone}">${escapeHtml(badgeText)}</span>` : ''}
        </div>
        <div class="lesson-subject">${escapeHtml(lesson.subject || 'Пара')}</div>
        ${lesson.edited ? `<span class="note-chip">${lesson.custom ? 'моя пара' : 'изменено вами'}</span>` : ''}
        ${meta.length ? `<div class="lesson-meta">${meta.join('')}</div>` : ''}
        ${notes.length ? `<span class="note-chip">${escapeHtml(notes.join(' · '))}</span>` : ''}

      </div>
    </article>`;
}

function refreshLessonTimeStates(now = minskNow()) {
  if (!dom.scheduleBody) return;
  const today = toISODate(now);
  const minutes = now.getHours() * 60 + now.getMinutes();
  dom.scheduleBody.querySelectorAll('.lesson[data-date][data-start][data-end]').forEach((card) => {
    const isToday = card.dataset.date === today;
    const start = card.dataset.start.split(':').map(Number);
    const end = card.dataset.end.split(':').map(Number);
    const startMinutes = start[0] * 60 + start[1];
    const endMinutes = end[0] * 60 + end[1];
    const active = isToday && minutes >= startMinutes && minutes <= endMinutes;
    const passed = isToday && minutes > endMinutes;
    card.classList.toggle('is-now', active);
    card.classList.toggle('is-passed', passed);
  });
}

function ruDate(iso) {
  const [year, month, day] = iso.split('-');
  return `${day}.${month}.${year.slice(2)}`;
}

/**
 * Шкала дня для выбранной группы: только её пары на выбранную дату.
 * Пары делятся на академические часы с 5-минутной переменой; между парами группы - реальные перерывы.
 */
function renderDayTimeline(lessons, iso, { quiet = false } = {}) {
  const box = document.getElementById('dayTimeline');
  if (!box) return;
  box.classList.toggle('is-quiet', quiet);
  const calls = lessons
    .map((lesson) => ({ pair: lesson.pair, start: lesson.start, end: lesson.end, break: '' }))
    .filter((c) => c.start && c.end)
    .sort((a, b) => a.pair - b.pair);
  if (!calls.length) {
    box.hidden = true;
    box.innerHTML = '';
    return;
  }
  box.hidden = false;
  const segments = dayTimeline(calls);
  const nowClock = minskNow();
  const isToday = iso === toISODate(nowClock);
  const now = timelineNow(segments, nowClock);
  const running = isToday ? now.current : null;
  const first = segments[0];
  const last = segments[segments.length - 1];

  const bar = segments
    .map((seg) => {
      const stateOf = !isToday ? 'todo' : seg.to <= now.minutes ? 'done' : seg === running ? 'now' : 'todo';
      return `<span class="tl-seg tl-${seg.kind}" data-state="${stateOf}" style="flex:${seg.to - seg.from} 1 0"></span>`;
    })
    .join('');
  const showCursor = isToday && now.progress > 0 && now.progress < 1;
  let status;
  if (!isToday) status = `Занятия ${first.start} — ${last.end}`;
  else if (now.beforeStart) status = `До первой пары ${formatMinutes(first.from - now.minutes)}`;
  else if (now.afterEnd) status = 'Занятия окончены';
  else status = timelineStatus(now) || 'Занятий сейчас нет';

  box.innerHTML = `
    <div class="tl-bar">${bar}<span class="tl-cursor${showCursor ? '' : ' is-hidden'}" style="left:${(now.progress * 100).toFixed(2)}%"></span></div>
    <div class="tl-scale"><span>${escapeHtml(first.start)}</span><span>${escapeHtml(last.end)}</span></div>
    <p class="tl-status${running ? ' is-live' : ''}">${escapeHtml(status)}</p>`;
}

/** Запоминает направление смены даты: карточки дня въезжают с той стороны, куда «листаем» время. */
function setScheduleDate(iso) {
  if (iso !== state.date) {
    state.swapDir = iso > state.date ? 'next' : 'prev';
  }
  state.date = iso;
}

function renderSchedule({ quiet = false } = {}) {
  if (!state.data) return;
  dom.scheduleBody.classList.toggle('is-quiet', quiet);
  // направление действует на одну перерисовку (день или неделя); при обычных обновлениях — обычное появление
  if (state.swapDir) dom.scheduleBody.dataset.dir = state.swapDir;
  else delete dom.scheduleBody.dataset.dir;
  state.swapDir = null;
  if (state.error) {
    dom.liveCard.innerHTML = '';
    renderLiveIsland();
    dom.scheduleBody.innerHTML = emptyState('Нет связи с сервером', 'Не удалось загрузить расписание — проверьте сеть или отключите VPN.', true, 'signal');
    return;
  }
  if (!state.group) {
    dom.liveCard.innerHTML = '';
    renderLiveIsland();
    dom.scheduleBody.innerHTML = emptyState('Группа не выбрана', 'Выберите факультет и группу, чтобы увидеть пары на каждый день.', 'picker', 'search');
    return;
  }

  if (state.view === 'week') {
    dom.liveCard.innerHTML = '';
    renderLiveIsland();
    const box = document.getElementById('dayTimeline');
    if (box) box.hidden = true;
    if (isV2()) renderWeekV2();
    else renderWeek();
    return;
  }

  if (isV2()) dom.liveCard.innerHTML = '';
  else renderLiveCard();
  renderLiveIsland();

  const info = dayData(state.date);
  const todayIso = toISODate(minskNow());
  if (info.weekday === 7 && !info.exams.length && !info.lessons.length) {
    dom.scheduleBody.innerHTML = emptyState(
      'Воскресенье — выходной',
      'Сегодня можно выспаться и набраться сил перед новой неделей.',
      state.date !== todayIso ? 'today' : 'calendar',
      'chill',
    );
    return;
  }
  if (!info.group) {
    dom.scheduleBody.innerHTML = emptyState('Группа не найдена', `В обновлённой базе нет группы ${state.group} — выберите актуальную.`, 'picker', 'search');
    return;
  }
  state.dayTimelineSource = { lessons: info.lessons, iso: state.date };
  const items = info.lessons
    .concat(info.exams)
    .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
  if (isV2()) {
    const box = document.getElementById('dayTimeline');
    if (box) box.hidden = true;
    if (!items.length) {
      dom.scheduleBody.innerHTML = emptyState(
        'Свободный день',
        'На эту дату занятий не запланировано — хороший повод отдохнуть.',
        state.date !== todayIso ? 'today' : 'calendar',
        'chill',
      );
      return;
    }
    const now = minskNow();
    const tomorrowIso = toISODate(addDays(fromISODate(todayIso), 1));
    const heading = state.date === todayIso
      ? 'Занятия на сегодня'
      : state.date === tomorrowIso
        ? 'Занятия на завтра'
        : `Занятия на ${monthDay(fromISODate(state.date))}`;
    dom.scheduleBody.innerHTML = daySpotlight(items, {
      isToday: state.date === todayIso,
      minutes: now.getHours() * 60 + now.getMinutes(),
      notesOf: (lesson) => lessonNotes(lesson, lesson.exam ? 0 : variantCount(info.raw, lesson.pair)),
      heading,
    });
    return;
  }
  renderDayTimeline(info.lessons, state.date);
  if (!items.length) {
    dom.scheduleBody.innerHTML = emptyState(
      'Свободный день',
      'На эту дату занятий не запланировано — хороший повод отдохнуть.',
      state.date !== todayIso ? 'today' : 'calendar',
      'chill',
    );
    return;
  }

  dom.scheduleBody.innerHTML = items
    .map((lesson, index) => lessonCard(lesson, index, lesson.exam ? 0 : variantCount(info.raw, lesson.pair)))
    .join('');
}

/** Пометки пары одной строкой: «с 12.10», языковой поток, «по учебному плану». */
function lessonNotes(lesson, variants = 0) {
  const notes = [];
  if (variants > 1 && lesson.from && !lesson.curriculum) notes.push(`с ${ruDate(lesson.from)}`);
  if (lesson.lang) notes.push(langLabel(lesson.lang) || 'языковой поток');
  if (lesson.curriculum) notes.push('по учебному плану');
  return notes.join(' · ');
}

function monthDay(date) {
  return date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
}

/** Новая неделя: дни списком, у каждого — полоса на общей шкале и короткий список пар. */
function renderWeekV2() {
  const now = minskNow();
  const today = toISODate(now);
  const selectedDate = fromISODate(state.date);
  const monday = addDays(selectedDate, 1 - isoWeekday(selectedDate));
  const days = [];
  for (let offset = 0; offset < 6; offset += 1) {
    const date = addDays(monday, offset);
    const iso = toISODate(date);
    const info = dayData(iso);
    days.push({
      iso,
      name: DAY_NAMES[offset + 1],
      short: DAY_SHORT[offset + 1],
      date: `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, '0')}`,
      longDate: monthDay(date),
      isToday: iso === today,
      isPast: iso < today,
      items: info.lessons.concat(info.exams).sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)),
    });
  }
  const total = days.reduce((sum, day) => sum + day.items.filter((item) => !item.exam).length, 0);
  const sessionTotal = days.reduce((sum, day) => sum + day.items.filter((item) => item.exam).length, 0);
  const saturday = addDays(monday, 5);
  const sameMonth = monday.getMonth() === saturday.getMonth();
  const title = sameMonth ? `${monday.getDate()} — ${monthDay(saturday)}` : `${monthDay(monday)} — ${monthDay(saturday)}`;
  const info = dayData(toISODate(monday));
  const sessionGroup = Boolean(info.group && info.group.form === 'заочная');
  const weekType = sessionGroup ? '' : resolveWeekType(toISODate(monday), state.data.weekCalendar, state.data.meta?.semesterStart);
  const sub = [
    weekType ? `Неделя ${weekType}` : '',
    total ? pairsWord(total) : 'пар нет',
    sessionTotal ? `${eventsLabel(sessionTotal)} сессии` : '',
  ].filter(Boolean).join(' · ');
  const weekHeroTitle = el('weekHeroTitle');
  const weekHeroSub = el('weekHeroSub');
  if (weekHeroTitle) weekHeroTitle.textContent = weekType ? `Неделя ${weekType}` : 'Учебная неделя';
  if (weekHeroSub) weekHeroSub.textContent = [
    total ? pairsWord(total) : 'Занятий нет',
    sessionTotal ? `${eventsLabel(sessionTotal)} сессии` : '',
    'шкала времени по дням',
  ].filter(Boolean).join(' · ');
  dom.scheduleBody.innerHTML = weekStrips(days, { minutes: now.getHours() * 60 + now.getMinutes(), title, sub });
}

function renderWeek() {
  const monday = addDays(fromISODate(state.date), 1 - isoWeekday(fromISODate(state.date)));
  const parts = [];

  for (let offset = 0; offset < 6; offset += 1) {
    const date = addDays(monday, offset);
    const iso = toISODate(date);
    const info = dayData(iso);
    const examCount = info.exams.length;
    const countLabel = [
      info.lessons.length ? pairsLabel(info.lessons.length) : '',
      examCount ? (examCount === 1
        ? (info.exams[0].type === 'Экзамен' ? '1 экзамен' : '1 событие сессии')
        : `${eventsLabel(examCount)} сессии`) : '',
    ].filter(Boolean).join(' · ') || 'нет пар';
    const head = `
      <div class="week-day-head">
        <div class="week-day-name">${escapeHtml(DAY_NAMES[offset + 1])}<span>${date.getDate()}.${String(date.getMonth() + 1).padStart(2, '0')}</span></div>
        <div class="week-day-count">${countLabel}</div>
      </div>`;

    const cards = info.lessons
      .map((lesson) => ({ lesson, variants: variantCount(info.raw, lesson.pair) }))
      .concat(info.exams.map((lesson) => ({ lesson, variants: 0 })))
      .sort((a, b) => (a.lesson.start < b.lesson.start ? -1 : a.lesson.start > b.lesson.start ? 1 : 0));
    const body = cards.length
      ? `<div class="stack">${cards.map((item, index) => lessonCard(item.lesson, index, item.variants, iso)).join('')}</div>`
      : '<div class="empty" style="padding:22px"><div class="empty-sub">Занятий нет</div></div>';

    parts.push(`<section class="week-day">${head}${body}</section>`);
  }

  dom.scheduleBody.innerHTML = parts.join('');
}

/** 1 событие · 2 события · 5 событий (с необязательным прилагательным). */
function eventsLabel(count, one = '', many = '') {
  const m10 = count % 10;
  const m100 = count % 100;
  const form = m10 === 1 && m100 !== 11 ? 'событие'
    : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'события' : 'событий';
  const adjective = m10 === 1 && m100 !== 11 ? one : many;
  return `${count} ${adjective ? `${adjective} ` : ''}${form}`;
}

const EXAMS_SUB_DEFAULT = 'Предстоящие события выбранной группы';

let examsRendered = null;
function renderExams() {
  if (!dom.examsBody || !state.data) return;
  // Фильтр входит в ключ: при переключении категории список обязательно обновляется.
  const examsKey = [state.data, state.group, state.design, state.sessionFilter, toISODate(minskNow())];
  if (examsRendered && examsRendered.every((value, index) => value === examsKey[index])) return;
  examsRendered = examsKey;
  document.querySelectorAll('[data-session-filter]').forEach((button) => {
    const active = button.dataset.sessionFilter === state.sessionFilter;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  });
  const group = groupData(state.group);
  if (!group) {
    if (dom.examsSub) dom.examsSub.textContent = EXAMS_SUB_DEFAULT;
    dom.examsBody.innerHTML = emptyState('Группа не выбрана', 'Выберите свою группу, чтобы увидеть зачёты, консультации и защиты.', 'picker', 'search');
    return;
  }

  const today = toISODate(minskNow());
  // Показываем весь календарь сессии месяца: прошедшие консультации тоже важны,
  // если они относятся к ближайшему зачёту/экзамену (например, 05.12 перед соц. психологией).
  const items = filterSessionEvents(group.exams || [], state.sessionFilter);
  if (!items.length) {
    if (dom.examsSub) dom.examsSub.textContent = `Группа ${state.group} · предстоящих событий нет`;
    dom.examsBody.innerHTML = emptyState('Пока всё спокойно', 'Предстоящих зачётов, защит и консультаций для этой группы нет.', 'schedule', 'exams');
    return;
  }

  const parts = [];
  let currentDate = '';
  let dayItems = [];
  const flushDay = () => {
    if (!dayItems.length) return;
    const date = fromISODate(currentDate);
    const heading = `${DAY_NAMES[isoWeekday(date)]}, ${ruDate(currentDate)}`;
    parts.push(`<section class="week-day"><div class="week-day-head"><div class="week-day-name">${escapeHtml(heading)}</div><div class="week-day-count">${eventsLabel(dayItems.length)}</div></div><div class="stack">${dayItems.map((item, index) => lessonCard({ ...item, exam: true }, index, 0)).join('')}</div></section>`);
    dayItems = [];
  };
  for (const item of isV2() ? [] : items) {
    if (item.date !== currentDate) {
      flushDay();
      currentDate = item.date;
    }
    dayItems.push(item);
  }
  if (isV2()) parts.push(examsList(items, { today }));
  else flushDay();
  if (dom.examsSub) dom.examsSub.textContent = `Группа ${state.group} · ${eventsLabel(items.length, 'предстоящее', 'предстоящих')}`;
  dom.examsBody.innerHTML = parts.join('');
}

function renderCalls({ quiet = false } = {}) {
  if (!state.data) return;
  dom.callsBody.classList.toggle('is-quiet', quiet);
  const calls = state.data.calls || [];
  const segments = dayTimeline(calls);
  const now = timelineNow(segments, minskNow());
  const running = now.current;
  const timeline = document.getElementById('callsTimeline');

  if (isV2()) {
    if (timeline) {
      timeline.classList.toggle('is-quiet', quiet);
      if (!calls.length) {
        timeline.innerHTML = '';
      } else {
        const status = now.beforeStart && segments.length
          ? `До начала занятий ${formatMinutes(segments[0].from - now.minutes)}`
          : timelineStatus(now) || 'Сейчас перерыв';
        const live = running && running.kind !== 'gap';
        timeline.innerHTML = `<div class="d2-summary"><span class="d2-chip${live ? ' is-live' : ''}">${live ? '<i></i>' : ''}${escapeHtml(status)}</span><span class="d2-chip">${escapeHtml(calls[0].start)} — ${escapeHtml(calls[calls.length - 1].end)}</span></div>`;
      }
    }
    dom.callsBody.innerHTML = callsRail(calls, segments, now);
    return;
  }

  if (!calls.length) {
    if (timeline) {
      timeline.hidden = true;
      timeline.innerHTML = '';
    }
    dom.callsBody.innerHTML = emptyState('Звонки пока недоступны', 'Расписание звонков появится, когда данные обновятся.', false, 'calls');
    return;
  }

  if (timeline) {
    timeline.hidden = false;
    timeline.classList.toggle('is-quiet', quiet);
    const bar = segments
      .map((seg) => {
        const seg2 = seg.to <= now.minutes ? 'done' : seg === running ? 'now' : 'todo';
        return `<span class="tl-seg tl-${seg.kind}" data-state="${seg2}" style="flex:${seg.to - seg.from} 1 0"></span>`;
      })
      .join('');
    const status = now.beforeStart
      ? `До начала занятий ${formatMinutes(segments[0].from - now.minutes)}`
      : timelineStatus(now) || 'Сейчас перерыв';
    timeline.innerHTML = `
      <div class="tl-bar">${bar}<span class="tl-cursor${now.progress > 0 && now.progress < 1 ? '' : ' is-hidden'}" style="left:${(now.progress * 100).toFixed(2)}%"></span></div>
      <div class="tl-scale"><span>${escapeHtml(calls[0].start)}</span><span>${escapeHtml(calls[calls.length - 1].end)}</span></div>
      <p class="tl-status${running ? ' is-live' : ''}">${escapeHtml(status)}</p>`;
  }

  dom.callsBody.innerHTML = calls
    .map((call, index) => {
      const hours = pairHours(call);
      const rows = hours
        .map((h, k) => {
          const seg = segments.find((x) => x.kind === 'hour' && x.pair === call.pair && x.n === h.n);
          const label = h.of === 2 ? `${h.n}-й час` : 'пара';
          const hourRow = `<div class="call-row${running === seg ? ' is-now' : ''}"><span class="call-row-time">${escapeHtml(h.start)} — ${escapeHtml(h.end)}</span><span class="call-row-label">${label}</span></div>`;
          const shortSeg = segments.find((x) => x.kind === 'short' && x.pair === call.pair);
          const shortRow = k === 0 && hours.length === 2
            ? `<div class="call-short${running === shortSeg ? ' is-now' : ''}">перемена ${SHORT_BREAK_MINUTES} мин</div>`
            : '';
          return hourRow + shortRow;
        })
        .join('');
      return `
      <div class="call${running && running.pair === call.pair ? ' is-now' : ''}" style="--i:${index}">
        <div class="call-num">${call.pair}</div>
        <div class="call-body">
          <div class="call-time">${escapeHtml(call.start)} — ${escapeHtml(call.end)}</div>
          <div class="call-rows">${rows}</div>
          <div class="call-break${call.break === '30 мин' ? ' is-big' : ''}">${
            index === calls.length - 1 ? 'Окончание занятий' : `Перерыв ${escapeHtml(call.break)}`
          }</div>
        </div>
      </div>`;
    })
    .join('');
}

function syncProfileHero() {
  const card = el('profileIdentityCard');
  const syncNote = el('tgSyncNote');
  const tgUser = parseTelegramUser(tg?.initDataUnsafe?.user);
  const inTelegram = Boolean(tgUser);

  if (card) card.hidden = !inTelegram;
  if (syncNote) syncNote.hidden = inTelegram;
  const shareRow = el('rowShareSchedule');
  if (shareRow) shareRow.hidden = inTelegram;

  const shareSub = el('profileShareSub');
  if (shareSub) {
    shareSub.textContent = state.group
      ? `скопировать ссылку для группы ${state.group}`
      : 'скопировать ссылку на расписание';
  }

  if (!inTelegram) return;

  const nameEl = el('tgProfileName');
  const userEl = el('tgProfileUsername');
  const metaEl = el('tgProfileMeta');
  const badgeEl = el('tgSyncBadge');
  const initialsEl = el('tgProfileInitials');
  const photoEl = el('tgProfilePhoto');
  const groupChipText = el('tgStatGroupText');
  const activityText = el('tgStatActivityText');

  if (nameEl) nameEl.textContent = tgUser.fullName;
  if (userEl) {
    userEl.textContent = tgUser.username ? `@${tgUser.username}` : '';
    userEl.hidden = !tgUser.username;
  }
  if (initialsEl) initialsEl.textContent = tgUser.initials;
  if (photoEl) {
    if (tgUser.photoUrl) {
      photoEl.onerror = () => {
        photoEl.hidden = true;
        if (initialsEl) initialsEl.hidden = false;
      };
      photoEl.onload = () => {
        photoEl.hidden = false;
        if (initialsEl) initialsEl.hidden = true;
      };
      if (photoEl.getAttribute('src') !== tgUser.photoUrl) {
        photoEl.setAttribute('src', tgUser.photoUrl);
      } else if (photoEl.complete && photoEl.naturalWidth > 0) {
        photoEl.hidden = false;
        if (initialsEl) initialsEl.hidden = true;
      }
    } else {
      photoEl.removeAttribute('src');
      photoEl.hidden = true;
      if (initialsEl) initialsEl.hidden = false;
    }
  }
  if (badgeEl) {
    const synced = Boolean(initData);
    badgeEl.textContent = synced ? 'Синхронизация TG' : 'Telegram';
    badgeEl.classList.toggle('is-synced', synced);
  }

  const faculty = state.data && state.group ? facultyOf(state.data, state.group) : null;
  const weekType = state.data
    ? resolveWeekType(toISODate(minskNow()), state.data.weekCalendar, state.data.meta?.semesterStart)
    : '';
  if (metaEl) {
    const parts = [
      faculty?.short || '',
      state.group ? courseLabel(state.group) : '',
      weekType ? `неделя ${weekType}` : '',
    ].filter(Boolean);
    metaEl.textContent = parts.length ? parts.join(' · ') : 'Расписание БТЭУ ПК';
  }
  if (groupChipText) {
    groupChipText.textContent = state.group
      ? `${state.group}${faculty?.short ? ` · ${faculty.short}` : ''}`
      : 'Выбрать группу';
  }
  if (activityText) {
    const reactionsCount = countStoredReactions(readReactions());
    const ovSub = el('profileOvSub')?.textContent || '';
    const ovMatch = ovSub.match(/\d+/);
    const editsCount = ovMatch ? Number(ovMatch[0]) : 0;
    const stats = [];
    stats.push(editsCount > 0 ? `${editsCount} прав.` : '0 правок');
    if (reactionsCount > 0) stats.push(`${reactionsCount} мет.`);
    activityText.textContent = stats.join(' · ');
  }
}

async function shareCurrentSchedule() {
  haptic('light');
  const faculty = state.data && state.group ? facultyOf(state.data, state.group) : null;
  const weekType = state.data
    ? resolveWeekType(toISODate(minskNow()), state.data.weekCalendar, state.data.meta?.semesterStart)
    : '';
  const shareUrl = (() => {
    try {
      const u = new URL(window.location.href);
      u.search = '';
      u.hash = '';
      if (state.group) u.searchParams.set('group', state.group);
      return u.toString();
    } catch {
      return '';
    }
  })();
  const text = formatGroupShareText({
    group: state.group || '',
    facultyShort: faculty?.short || '',
    weekType,
    url: shareUrl,
  });
  try {
    if (navigator.share && typeof navigator.share === 'function') {
      await navigator.share({ title: 'Расписание БТЭУ ПК', text });
      return;
    }
  } catch (err) {
    if (err && err.name === 'AbortError') return;
  }
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      showToast('Ссылка скопирована');
      return;
    }
  } catch {
    /* fallback below */
  }
  showToast('Не удалось скопировать');
}

function renderProfile() {
  if (!state.data) return;
  syncProfileHero();

  dom.faqPanel.innerHTML = FAQ.map(
    (item, index) => `
    <div class="faq-item${index === 0 ? ' is-open' : ''}">
      <button class="faq-q" type="button" aria-expanded="${index === 0}" aria-controls="faq-answer-${index}">
        <span>${escapeHtml(item.q)}</span>
        <svg class="icon chevron"><use href="#i-chevron-down"/></svg>
      </button>
      <div class="faq-a" id="faq-answer-${index}" aria-hidden="${index !== 0}">${escapeHtml(item.a)}</div>
    </div>`,
  ).join('');

  const { meta } = state.data;
  const updated = meta?.updated_at
    ? new Date(meta.updated_at).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';
  dom.footerNote.innerHTML = `
    <span class="unic-footer-brand">
      <span class="unic-footer-3d-slot" aria-hidden="true">
        <img class="unic-ribbon-3d unic-footer-ribbon" src="/assets/3d/ribbon.webp" alt="" decoding="async" onerror="this.style.display='none'">
      </span>
      <span>UNIC · цифровой сервис расписания БТЭУ ПК</span>
    </span>
    <span class="unic-footer-meta">Источник: bteu.by · база от ${escapeHtml(updated)} · ${escapeHtml(`${meta?.total_groups ?? 0} групп · v${APP_VERSION}`)}</span>`;

  refreshHomeScreenStatus();
}

function emptyIllustration(kind) {
  const map = {
    signal: 'signal',
    search: 'search',
    chill: 'chill',
    exams: 'exams',
    calls: 'calls',
    crystal: 'exams',
    flow: 'chill',
  };
  return spatialForm(map[kind] || 'chill');
}

function emptyActionMarkup(action) {
  if (!action) return '';
  if (action === true || action === 'retry') {
    return '<button class="button button-primary empty-cta" id="retryButton" type="button"><span>Попробовать снова</span></button>';
  }
  if (action === 'picker') {
    return '<button class="button button-primary empty-cta" type="button" data-open-picker><span>Выбрать группу</span></button>';
  }
  if (action === 'today') {
    return '<div class="empty-actions"><button class="button button-primary empty-cta" type="button" data-quick-jump-today><span>К сегодняшнему дню</span></button><button class="button empty-cta-ghost" type="button" data-calendar-open><span>Календарь</span></button></div>';
  }
  if (action === 'calendar') {
    return '<button class="button empty-cta-ghost" type="button" data-calendar-open><span>Открыть календарь</span></button>';
  }
  if (action === 'schedule') {
    return '<button class="button empty-cta-ghost" type="button" data-open-schedule><span>К расписанию</span></button>';
  }
  return '';
}

function emptyState(title, sub, action = false, kind = 'chill') {
  return `
    <div class="empty">
      ${emptyIllustration(kind)}
      <div class="empty-title">${escapeHtml(title)}</div>
      <div class="empty-sub">${escapeHtml(sub)}</div>
      ${emptyActionMarkup(action)}
    </div>`;
}

// ОБРАТНАЯ СВЯЗЬ
/** Темы обращения - те же коды принимает API и показывает автору проекта. */
const FEEDBACK_TOPICS = [
  { code: 'schedule', label: 'Ошибка в расписании' },
  { code: 'app', label: 'Ошибка в приложении' },
  { code: 'idea', label: 'Предложение' },
  { code: 'question', label: 'Вопрос' },
  { code: 'other', label: 'Другое' },
];
const FEEDBACK_MAX = 2000;
const FEEDBACK_MIN = 5;

function renderFeedback() {
  dom.feedbackTopicGrid.innerHTML = FEEDBACK_TOPICS.map(
    (topic) => `
    <button class="topic-chip${topic.code === state.feedbackTopic ? ' is-active' : ''}"
            data-topic="${topic.code}" type="button" aria-pressed="${topic.code === state.feedbackTopic}">
      ${escapeHtml(topic.label)}
    </button>`,
  ).join('');

  dom.feedbackText.value = '';
  dom.feedbackContact.value = '';
  setWantReply(false);
  setFeedbackStatus('');
  updateFeedbackForm();
}

function setWantReply(on) {
  state.wantReply = on;
  dom.feedbackReplySwitch.setAttribute('aria-checked', String(on));
  dom.feedbackContactWrap.hidden = !on;
  if (on) dom.feedbackContact.focus();
}

/** Счётчик символов и доступность кнопки «Отправить». */
function updateFeedbackForm() {
  const length = dom.feedbackText.value.length;
  dom.feedbackCounter.textContent = `${length}/${FEEDBACK_MAX}`;
  dom.feedbackCounter.classList.toggle('is-max', length >= FEEDBACK_MAX);
  dom.feedbackSend.disabled = state.sending || dom.feedbackText.value.trim().length < FEEDBACK_MIN;
}

function setFeedbackStatus(text, kind = null) {
  dom.feedbackStatus.textContent = text;
  dom.feedbackStatus.classList.toggle('is-ok', kind === 'ok');
  dom.feedbackStatus.classList.toggle('is-error', kind === 'error');
}

async function sendFeedback() {
  if (state.sending) return;
  const text = dom.feedbackText.value.trim();
  if (text.length < FEEDBACK_MIN) {
    setFeedbackStatus(`Опишите чуть подробнее — минимум ${FEEDBACK_MIN} символов.`, 'error');
    hapticResult('error');
    return;
  }

  state.sending = true;
  dom.feedbackSend.disabled = true;
  dom.feedbackSend.querySelector('span').textContent = 'Отправляем…';

  try {
    if (!initData) throw new Error('Откройте приложение через Telegram.');
    const endpoint = '/api/feedback';
    const headers = { 'content-type': 'application/json' };
    if (initData) headers[INIT_DATA_HEADER] = initData;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        text,
        topic: state.feedbackTopic,
        contact: state.wantReply ? dom.feedbackContact.value.trim() || null : null,
        group: state.group,
        lang: state.lang,
      }),
    });
    const result = await response.json().catch(() => ({}));

    if (response.ok && result.ok) {
      dom.feedbackText.value = '';
      dom.feedbackContact.value = '';
      setFeedbackStatus(
        'Спасибо! Обращение отправлено.' +
          (typeof result.left === 'number' && result.left <= 2 ? ` Осталось на сегодня: ${result.left}.` : ''),
        'ok',
      );
      hapticResult('success');
    } else if (response.status === 429) {
      setFeedbackStatus('Слишком много обращений за сутки. Попробуйте завтра.', 'error');
      hapticResult('error');
    } else if (result.error === 'too_short') {
      setFeedbackStatus('Слишком коротко — опишите чуть подробнее.', 'error');
      hapticResult('error');
    } else {
      setFeedbackStatus('Не удалось отправить. Попробуйте ещё раз.', 'error');
      hapticResult('error');
    }
  } catch {
    setFeedbackStatus('Нет связи. Попробуйте ещё раз.', 'error');
    hapticResult('error');
  } finally {
    state.sending = false;
    dom.feedbackSend.querySelector('span').textContent = 'Отправить';
    updateFeedbackForm();
  }
}

// ЯРЛЫК НА ГЛАВНОМ ЭКРАНЕ
let deferredInstallPrompt = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
});

function renderShortcutSteps() {
  const steps = el('sheetSteps');
  if (!steps) return;
  if (initData) {
    steps.innerHTML = [
      '<li>Нажмите <b>⋮</b> (Android) или <b>⋯</b> (iOS) в правом верхнем углу мини-приложения.</li>',
      '<li>Выберите пункт <b>«Добавить на главный экран»</b>.</li>',
      '<li>Ярлык появится рядом с другими приложениями — расписание будет открываться одним нажатием.</li>',
    ].join('');
    return;
  }
  const isApple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent || '');
  steps.innerHTML = isApple
    ? [
        '<li>Нажмите кнопку <b>Поделиться</b> в панели браузера Safari.</li>',
        '<li>Выберите пункт <b>«На экран «Домой»»</b> или <b>«Добавить в Dock»</b>.</li>',
        '<li>Расписание будет открываться как отдельное приложение одним нажатием.</li>',
      ].join('')
    : [
        '<li>Нажмите меню браузера <b>⋮</b> в правом верхнем углу экрана.</li>',
        '<li>Выберите <b>«Добавить на главный экран»</b> или <b>«Установить приложение»</b>.</li>',
        '<li>Ярлык сохранит выбранную группу и откроет расписание одним нажатием.</li>',
      ].join('');
}

async function handleAddToHomeScreen() {
  const canAdd =
    typeof tg?.addToHomeScreen === 'function' &&
    (typeof tg.isVersionAtLeast !== 'function' || tg.isVersionAtLeast('8.0'));
  if (canAdd) {
    try {
      tg.addToHomeScreen();
      return;
    } catch {
      /* клиент отказал - покажем инструкцию */
    }
  }
  if (deferredInstallPrompt) {
    try {
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      return;
    } catch {
      /* браузер не показал системный диалог */
    }
  }
  renderShortcutSteps();
  openSheet();
}

/** Подсказка в профиле: если ярлык уже стоит, честно пишем об этом. */
function refreshHomeScreenStatus() {
  if (!initData) {
    dom.homeScreenSub.textContent = 'Как добавить ярлык в браузере';
    return;
  }
  if (typeof tg?.checkHomeScreenStatus !== 'function' || !tgSupports('8.0')) return;
  try {
    tg.checkHomeScreenStatus((status) => {
      if (status === 'added') dom.homeScreenSub.textContent = 'Ярлык уже добавлен ✓';
      if (status === 'unsupported') dom.homeScreenSub.textContent = 'Покажем, как добавить ярлык';
    });
  } catch {
    /* старый клиент - оставляем подпись по умолчанию */
  }
}

const TEACHER_GROUPS_SHOWN = 3;

function teacherGroupsLabel(groups) {
  if (groups.length <= TEACHER_GROUPS_SHOWN) return groups.join(', ');
  return `${groups.slice(0, TEACHER_GROUPS_SHOWN).join(', ')} и ещё ${groups.length - TEACHER_GROUPS_SHOWN}`;
}

function teacherItemLine(item) {
  const bits = [];
  if (item.type && item.type !== item.subject) bits.push(item.type);
  if (item.room) bits.push(`ауд. ${item.room}`);
  if (item.groups.length) bits.push(teacherGroupsLabel(item.groups));
  if (item.lang) bits.push(langLabel(item.lang) || 'языковой поток');
  const time = item.end ? `${item.start}–${item.end}` : item.start;
  return `<li class="teacher-item"><span class="teacher-time">${escapeHtml(time)}</span><span class="teacher-main"><b>${escapeHtml(item.subject || 'Пара')}</b><span>${escapeHtml(bits.join(' · '))}</span></span></li>`;
}

function teacherItemMeta(item) {
  const bits = [];
  if (item.type && item.type !== item.subject) bits.push(item.type);
  if (item.groups.length) bits.push(teacherGroupsLabel(item.groups));
  if (item.lang) bits.push(langLabel(item.lang) || 'языковой поток');
  return bits.join(' · ');
}

function teacherStatusInfo(days, today, now = minskNow()) {
  const todayItems = (days.find((day) => day.iso === today) || { items: [] }).items;
  const status = teacherStatus(todayItems, now);
  if (status) {
    const where = status.item.room ? `ауд. ${status.item.room}` : 'аудитория не указана';
    return status.kind === 'now'
      ? { kind: 'now', text: `Сейчас ведёт пару · ${where}` }
      : { kind: 'next', text: `Сегодня в ${status.item.start} · ${where}` };
  }
  return { kind: 'none', text: todayItems.length ? 'Сегодня пары закончились' : 'Сегодня пар по расписанию нет' };
}

function teacherStatusHtml(days, today, now = minskNow()) {
  const todayItems = (days.find((day) => day.iso === today) || { items: [] }).items;
  const status = teacherStatus(todayItems, now);
  if (status) {
    const where = status.item.room ? `ауд. ${status.item.room}` : 'аудитория не указана';
    const text = status.kind === 'now'
      ? `Сейчас ведёт пару: ${where} · ${status.item.subject}`
      : `Ближайшая пара сегодня в ${status.item.start}: ${where}`;
    return `<div class="teacher-status" data-kind="${status.kind}">${escapeHtml(text)}</div>`;
  }
  const text = todayItems.length ? 'Сегодня пары закончились' : 'Сегодня пар по расписанию нет';
  return `<div class="teacher-status" data-kind="none">${text}</div>`;
}

let modalReturnFocus = null;

function openTeacher(key, label) {
  if (!state.data) return;
  modalReturnFocus = document.activeElement;
  const now = minskNow();
  const today = toISODate(now);
  const days = teacherRange(state.data, key, today, 7);
  const filled = days.filter((day) => day.items.length);
  const list = filled.length
    ? filled
        .map((day) => `<section class="teacher-day"><h3><b>${escapeHtml(relativeDayLabel(day.iso, now))}</b> · ${escapeHtml(ruDate(day.iso))} · ${escapeHtml(DAY_SHORT[isoWeekday(fromISODate(day.iso))] || '')}</h3><ul>${day.items.map(teacherItemLine).join('')}</ul></section>`)
        .join('')
    : `<div class="teacher-empty">${spatialForm('chill', { compact: true })}<div class="g2-empty-title">Свободная неделя</div><div class="g2-empty-sub">В ближайшие 7 дней пар в расписании не найдено.</div></div>`;
  dom.teacherTitle.textContent = label;
  if (isV2()) {
    const v2days = days.map((day) => ({
      iso: day.iso,
      label: relativeDayLabel(day.iso, now),
      date: `${ruDate(day.iso)} · ${DAY_SHORT[isoWeekday(fromISODate(day.iso))] || ''}`,
      items: day.items.map((item) => ({ ...item, meta: teacherItemMeta(item) })),
    }));
    dom.teacherBody.innerHTML = `${teacherDays(v2days, { today, minutes: now.getHours() * 60 + now.getMinutes(), status: teacherStatusInfo(days, today, now) })}<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>`;
  } else dom.teacherBody.innerHTML = `${teacherStatusHtml(days, today, now)}${list}<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>`;
  dom.teacherBody.scrollTop = 0;
  showOverlay(dom.teacherBackdrop);
  syncTelegramBackButton();
  el('teacherClose').focus();
}

function closeTeacher() {
  hideOverlay(dom.teacherBackdrop);
  syncTelegramBackButton();
  if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
  modalReturnFocus = null;
}

function openSheet() {
  modalReturnFocus = document.activeElement;
  showOverlay(dom.sheetBackdrop);
  syncTelegramBackButton();
  el('sheetClose').focus();
}

function closeSheet() {
  hideOverlay(dom.sheetBackdrop);
  syncTelegramBackButton();
  if (modalReturnFocus && modalReturnFocus.focus) modalReturnFocus.focus();
  modalReturnFocus = null;
}


var datePickerMonth = null;
var datePickerDraft = null;
var datePickerReturnFocus = null;
function formatCalendarDate(iso) {
  var date = fromISODate(iso);
  var dayMonth = date.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  return dayMonth + ' · ' + (DAY_NAMES[isoWeekday(date)] || '');
}
function formatCalendarSummary(iso) {
  var parts = [];
  if (state.data) {
    var weekType = resolveWeekType(iso, state.data.weekCalendar, state.data.meta && state.data.meta.semesterStart);
    if (weekType) parts.push(weekType);
  }
  if (state.data && state.group) {
    var info = dayData(iso);
    var lessonsCount = info.lessons ? info.lessons.length : 0;
    var examsCount = info.exams ? info.exams.length : 0;
    if (lessonsCount) parts.push(pairsWord(lessonsCount));
    if (examsCount) parts.push(examsCount === 1 ? 'зачёт' : 'зачёты (' + examsCount + ')');
    if (!lessonsCount && !examsCount) parts.push('свободный день');
  }
  return parts.join(' · ') || 'Выберите день для просмотра';
}
function renderDatePicker() {
  if (!datePickerMonth || !datePickerDraft) return;
  var year = datePickerMonth.getFullYear();
  var monthIndex = datePickerMonth.getMonth();
  var monthLabel = datePickerMonth.toLocaleDateString('ru-RU', { month: 'long', year: 'numeric' }).replace(/\s*г\.?$/i, '');
  dom.datePickerMonth.textContent = monthLabel.charAt(0).toLocaleUpperCase('ru-RU') + monthLabel.slice(1);
  dom.datePickerSelected.textContent = formatCalendarDate(datePickerDraft);
  var dayNumNode = el('datePickerDayNum');
  if (dayNumNode && isValidISODate(datePickerDraft)) {
    dayNumNode.textContent = String(fromISODate(datePickerDraft).getDate()).padStart(2, '0');
  }
  var summaryNode = el('datePickerSummary');
  if (summaryNode && isValidISODate(datePickerDraft)) {
    summaryNode.textContent = formatCalendarSummary(datePickerDraft);
  }
  var today = toISODate(minskNow());
  var marks = isV2() && state.group && state.data;
  var firstDay = new Date(year, monthIndex, 1);
  var mondayOffset = (firstDay.getDay() + 6) % 7;
  var gridStart = new Date(year, monthIndex, 1 - mondayOffset);
  var markup = '';
  for (var index = 0; index < 42; index += 1) {
    var date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
    var iso = toISODate(date);
    var classes = ['calendar-day'];
    if (date.getMonth() !== monthIndex) classes.push('is-outside');
    if (isoWeekday(date) >= 6) classes.push('is-weekend');
    if (iso === today) classes.push('is-today');
    if (iso === datePickerDraft) classes.push('is-selected');
    var label = date.toLocaleDateString('ru-RU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    markup += '<button class="' + classes.join(' ') + '" type="button"'
      + ' data-calendar-date="' + iso + '" aria-label="' + escapeHtml(label) + '"'
      + ' aria-pressed="' + String(iso === datePickerDraft) + '">'
      + '<span>' + date.getDate() + '</span>'
      + (marks && date.getMonth() === monthIndex ? calendarMarksFor(iso) : iso === today ? '<i class="calendar-day-dot" aria-hidden="true"></i>' : '')
      + '</button>';
  }
  dom.datePickerGrid.innerHTML = markup;
  dom.datePickerConfirm.disabled = !isValidISODate(datePickerDraft);
}
/** Число пар и зачётов в день — для отметок в календаре нового оформления. */
var calendarMarksCache = {};
function calendarMarksFor(iso) {
  var key = state.group + '|' + (state.lang || '') + '|' + iso;
  if (!(key in calendarMarksCache)) {
    var info = dayData(iso);
    calendarMarksCache[key] = calendarMarks(info.lessons.length, info.exams.length);
  }
  return calendarMarksCache[key];
}
function openDatePicker() {
  calendarMarksCache = {};
  datePickerReturnFocus = document.activeElement;
  datePickerDraft = state.date;
  var selected = fromISODate(state.date);
  datePickerMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  if (dom.datePickerGrid) delete dom.datePickerGrid.dataset.monthDir;
  renderDatePicker();
  showOverlay(dom.datePickerBackdrop);
  document.body.classList.add('calendar-open');
  syncTelegramBackButton();
  el('datePickerClose').focus();
}
function closeDatePicker() {
  if (!isOverlayOpen(dom.datePickerBackdrop)) return;
  hideOverlay(dom.datePickerBackdrop);
  document.body.classList.remove('calendar-open');
  syncTelegramBackButton();
  if (datePickerReturnFocus && datePickerReturnFocus.focus) datePickerReturnFocus.focus();
  datePickerReturnFocus = null;
}
function moveDatePickerMonth(offset) {
  datePickerMonth = new Date(datePickerMonth.getFullYear(), datePickerMonth.getMonth() + offset, 1);
  if (dom.datePickerGrid) dom.datePickerGrid.dataset.monthDir = offset >= 0 ? 'next' : 'prev';
  haptic();
  renderDatePicker();
}
function chooseDatePickerDay(iso) {
  if (!isValidISODate(iso)) return;
  datePickerDraft = iso;
  var selected = fromISODate(iso);
  if (selected.getMonth() !== datePickerMonth.getMonth() || selected.getFullYear() !== datePickerMonth.getFullYear()) {
    datePickerMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
  } else if (dom.datePickerGrid) {
    delete dom.datePickerGrid.dataset.monthDir;
  }
  haptic();
  renderDatePicker();
}
function confirmDatePicker() {
  if (!isValidISODate(datePickerDraft)) return;
  setScheduleDate(datePickerDraft);
  state.followToday = state.date === toISODate(minskNow());
  closeDatePicker();
  haptic();
  renderAll();
}

// СОБЫТИЯ
function bindEvents() {
  const sessionFilters = el('sessionFilters');
  sessionFilters?.addEventListener('click', (event) => {
    const button = event.target.closest('[data-session-filter]');
    if (!button || !sessionFilters.contains(button)) return;
    const nextFilter = button.dataset.sessionFilter;
    if (!['all', 'credits', 'exams'].includes(nextFilter) || nextFilter === state.sessionFilter) return;
    state.sessionFilter = nextFilter;
    examsRendered = null;
    haptic();
    renderExams();
  });

  dom.tabbar.addEventListener('click', (event) => {
    const item = event.target.closest('.tabbar-item');
    if (!item) return;
    haptic();

    // Устаревший экран достраивается в showScreen до снятия hidden; профиль от даты и времени не зависит,
    // поэтому его не пересобираем на каждом открытии (и не сворачиваем раскрытый вопрос FAQ).
    // Зачёты зависят от текущего дня — их обновляем всегда.
    if (item.dataset.target === 'exams') renderExams();
    showScreen(item.dataset.target);
  });

  dom.feedbackTopicGrid.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-topic]');
    if (!chip) return;
    state.feedbackTopic = chip.dataset.topic;
    haptic();
    dom.feedbackTopicGrid.querySelectorAll('.topic-chip').forEach((node) => {
      const active = node.dataset.topic === state.feedbackTopic;
      node.classList.toggle('is-active', active);
      node.setAttribute('aria-pressed', String(active));
    });
  });

  dom.feedbackText.addEventListener('input', updateFeedbackForm);

  dom.feedbackReplySwitch.addEventListener('click', () => {
    setWantReply(!state.wantReply);
    haptic();
  });

  el('rowHomeScreen').addEventListener('click', () => {
    haptic();
    handleAddToHomeScreen();
  });

  el('sheetClose').addEventListener('click', closeSheet);
  el('sheetOk').addEventListener('click', closeSheet);
  el('teacherClose').addEventListener('click', closeTeacher);
  dom.teacherBackdrop.addEventListener('click', (event) => {
    if (event.target === dom.teacherBackdrop) closeTeacher();
  });
  document.addEventListener('click', (event) => {
    const link = event.target.closest('.teacher-link');
    if (!link) return;
    haptic();
    openTeacher(link.dataset.teacher, link.dataset.label || '');
  });
  dom.sheetBackdrop.addEventListener('click', (event) => {
    if (event.target === dom.sheetBackdrop) closeSheet();
  });

  const relayoutThumbs = () => {
    moveGlider(TAB_BY_SCREEN[state.screen]);
    moveViewThumb();
  };
  window.addEventListener('resize', relayoutThumbs);
  // ширина подписей зависит от шрифта: пересчитать, когда он догрузится
  document.fonts?.ready?.then(relayoutThumbs).catch(() => {});

  dom.facultyGrid.addEventListener('click', (event) => {
    const card = event.target.closest('[data-faculty]');
    if (!card) return;
    state.picker.faculty = card.dataset.faculty;
    state.picker.group = null;
    state.picker.query = '';
    if (dom.groupSearch) dom.groupSearch.value = '';
    renderPicker();
  });

  dom.groupGrid.addEventListener('click', (event) => {
    if (event.target.closest('[data-clear-group-search]')) {
      haptic();
      state.picker.query = '';
      if (dom.groupSearch) dom.groupSearch.value = '';
      renderGroupGrid();
      dom.groupSearch?.focus();
      return;
    }
    const chip = event.target.closest('[data-group]');
    if (!chip) return;
    state.picker.group = chip.dataset.group;
    // у новой группы свои потоки - прежний выбор языка сбрасываем
    state.picker.lang = null;
    renderGroupGrid();
    // выбор сохраняется сразу, не дожидаясь кнопки «Показать расписание»
    if (!languagesOf(state.data, state.picker.group).length) {
      selectGroup(state.picker.group, null);
      return;
    }
    commitChoice(state.picker.group, null);
  });

  if (dom.groupSearch) {
    dom.groupSearch.addEventListener('input', () => {
      state.picker.query = dom.groupSearch.value;
      renderGroupGrid();
    });
  }

  dom.langGrid.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-lang]');
    if (!chip) return;
    state.picker.lang = chip.dataset.lang || null;
    renderLanguageBlock();
    if (state.picker.group) commitChoice(state.picker.group, state.picker.lang);
  });

  dom.pickerConfirm.addEventListener('click', () => {
    if (state.picker.group) selectGroup(state.picker.group, state.picker.lang);
  });

  el('pickerBack')?.addEventListener('click', () => {
    haptic();
    showScreen(state.previousScreen && state.previousScreen !== 'picker' ? state.previousScreen : 'schedule');
  });

  el('feedbackBack')?.addEventListener('click', () => {
    haptic();
    showScreen(state.previousScreen && state.previousScreen !== 'feedback' ? state.previousScreen : 'profile');
  });

  const openPicker = () => openPickerScreen();
  dom.groupPill.addEventListener('click', openPicker);
  el('rowGroup').addEventListener('click', openPicker);

  // «Мой язык»: если у группы есть потоки - сразу открываем выбор языка,
  // иначе показываем подсказку, что потоков нет.
  el('rowLang').addEventListener('click', () => {
    if (!state.group) return openPickerScreen();
    if (!languagesOf(state.data, state.group).length) {
      dom.profileLangSub.textContent = 'у группы нет отдельных языковых потоков';
      return;
    }
    openPickerScreen();
  });

  window.addEventListener('online', () => {
    hideDataWarning();
    if (!state.data || state.error) loadData();
  });
  window.addEventListener('offline', () => {
    if (state.data) {
      showDataWarning('Нет подключения к сети — показываем уже открытое расписание.');
      return;
    }
    state.data = null; state.error = 'data_unavailable';
    showScreen('gate'); renderGate(state.error);
  });

  el('rowFeedback').addEventListener('click', () => {
    renderFeedback();
    showScreen('feedback');
  });

  dom.feedbackSend.addEventListener('click', sendFeedback);

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    if (isOverlayOpen(dom.datePickerBackdrop)) {
      closeDatePicker();
      event.preventDefault();
    } else if (isOverlayOpen(dom.teacherBackdrop)) {
      closeTeacher();
      event.preventDefault();
    } else if (isOverlayOpen(dom.sheetBackdrop)) {
      closeSheet();
      event.preventDefault();
    }
  });

  el('rowCalls').addEventListener('click', () => showScreen('calls'));
  el('rowWeek').addEventListener('click', () => {
    state.view = 'week';
    store.set(VIEW_KEY, state.view);
    showScreen('schedule');
    renderAll();
  });

  dom.viewSwitch.addEventListener('click', (event) => {
    const item = event.target.closest('[data-view]');
    if (!item) return;
    state.view = item.dataset.view;
    store.set(VIEW_KEY, state.view);
    renderAll();
  });

  dom.quickRow.addEventListener('click', (event) => {
    if (event.target.closest('[data-calendar-open]')) return;
    const chip = event.target.closest('[data-quick]');
    if (!chip) return;
    const base = minskNow();
    setScheduleDate(toISODate(chip.dataset.quick === 'today' ? base : addDays(fromISODate(toISODate(base)), 1)));
    state.followToday = chip.dataset.quick === 'today';
    renderAll();
  });

  el('prevDay').addEventListener('click', () => {
    setScheduleDate(toISODate(addDays(fromISODate(state.date), -1)));
    state.followToday = state.date === toISODate(minskNow());
    renderAll();
  });
  el('nextDay').addEventListener('click', () => {
    setScheduleDate(toISODate(addDays(fromISODate(state.date), 1)));
    state.followToday = state.date === toISODate(minskNow());
    renderAll();
  });
  dom.dateTitle.addEventListener('click', openDatePicker);

  // Новая неделя: листание недель стрелками, переход в день по нажатию на карточку
  dom.scheduleBody.addEventListener('click', (event) => {
    const jumpSlot = event.target.closest('[data-jump-slot]');
    if (jumpSlot && !event.target.closest('button.teacher-link')) {
      const slotIndex = jumpSlot.dataset.jumpSlot;
      if (jumpSlot.classList.contains('v21-step')) {
        jumpSlot.classList.remove('is-just-picked');
        void jumpSlot.offsetWidth;
        jumpSlot.classList.add('is-just-picked');
        setTimeout(() => jumpSlot.classList.remove('is-just-picked'), 480);
      }
      const target = dom.scheduleBody.querySelector(`#v21DayRailWrap [data-slot-index="${slotIndex}"]`);
      if (target) {
        haptic();
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
        dom.scheduleBody.querySelectorAll('#v21DayRailWrap .d2-slot.is-highlighted').forEach((elNode) => {
          elNode.classList.remove('is-highlighted');
        });
        target.classList.add('is-highlighted');
        setTimeout(() => target.classList.remove('is-highlighted'), 1100);
        return;
      }
    }
    const shift = event.target.closest('[data-week-shift]');
    if (shift) {
      haptic();
      shiftScheduleDate(Number(shift.dataset.weekShift));
      return;
    }
    const open = event.target.closest('[data-open-day]');
    if (open) {
      haptic();
      state.view = 'day';
      setScheduleDate(open.dataset.openDay);
      state.swapDir = null;
      state.followToday = state.date === toISODate(minskNow());
      renderAll();
      return;
    }
  });
  // Карточка дня в неделе — role="button": открывается и с клавиатуры
  dom.scheduleBody.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter' && event.key !== ' ') return;
    const card = event.target.closest('[data-open-day]');
    if (!card || card.tagName === 'BUTTON') return;
    event.preventDefault();
    card.click();
  });

  // Оформление: новое или классическое
  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-design-mode]');
    if (!button || button.dataset.designMode === state.design) return;
    haptic();
    applyDesign(button.dataset.designMode);
    store.set(DESIGN_KEY, state.design);
    renderAll();
    moveViewThumb();
  });
  el('datePickerClose').addEventListener('click', closeDatePicker);
  el('datePickerPrev').addEventListener('click', () => moveDatePickerMonth(-1));
  el('datePickerNext').addEventListener('click', () => moveDatePickerMonth(1));
  el('datePickerToday').addEventListener('click', () => chooseDatePickerDay(toISODate(minskNow())));
  dom.datePickerGrid.addEventListener('click', (event) => {
    const day = event.target.closest('[data-calendar-date]');
    if (day) chooseDatePickerDay(day.dataset.calendarDate);
  });
  dom.datePickerConfirm.addEventListener('click', confirmDatePicker);
  dom.datePickerBackdrop.addEventListener('click', (event) => {
    if (event.target === dom.datePickerBackdrop) closeDatePicker();
  });

  dom.faqPanel.addEventListener('click', (event) => {
    const button = event.target.closest('.faq-q');
    if (!button) return;
    const item = button.parentElement;
    const answer = item.querySelector('.faq-a');
    const isOpen = item.classList.toggle('is-open');
    button.setAttribute('aria-expanded', String(isOpen));
    if (answer) answer.setAttribute('aria-hidden', String(!isOpen));
  });

  document.addEventListener('click', (event) => {
    const formBtn = event.target.closest('[data-spatial-form]');
    if (formBtn) {
      haptic('light');
      formBtn.classList.remove('is-spun');
      void formBtn.offsetWidth;
      formBtn.classList.add('is-spun');
      window.clearTimeout(Number(formBtn.dataset.spinTimer || 0));
      const timer = window.setTimeout(() => formBtn.classList.remove('is-spun'), 820);
      formBtn.dataset.spinTimer = String(timer);
      return;
    }
    if (event.target.closest('[data-open-picker]')) {
      haptic();
      openPickerScreen();
      return;
    }
    if (event.target.closest('[data-quick-jump-today]')) {
      haptic();
      setScheduleDate(toISODate(minskNow()));
      state.followToday = true;
      renderAll();
      return;
    }
    if (event.target.closest('[data-calendar-open]')) {
      haptic();
      openDatePicker();
      return;
    }
    if (event.target.closest('[data-open-schedule]')) {
      haptic();
      showScreen('schedule');
      return;
    }
    if (event.target.closest('[data-dismiss-warning]')) {
      haptic();
      hideDataWarning();
      return;
    }
    if (event.target.closest('[data-retry-online]')) {
      haptic();
      loadData();
      return;
    }
    const gateRetry = event.target.closest('#gateRetry');
    if (gateRetry) {
      haptic();
      if (state.error === 'data_unavailable') {
        gateRetry.disabled = true;
        const label = gateRetry.querySelector('span');
        if (label) label.textContent = 'Проверяем…';
        loadData();
      } else {
        location.reload();
      }
      return;
    }
    if (event.target.closest('#retryButton')) {
      state.error = null;
      renderSkeletons();
      loadData();
    }
  });

  el('liveStatusIsland')?.addEventListener('click', () => {
    haptic();
    const island = el('liveStatusIsland');
    if (island?.dataset.kind === 'done') {
      showScreen('calls');
      return;
    }
    const nowSlot = dom.scheduleBody?.querySelector('.d2-slot.is-now, .lesson.is-now, .d2-gap.is-next, .d2-slot');
    if (nowSlot) {
      nowSlot.scrollIntoView({ behavior: 'smooth', block: 'center' });
      nowSlot.classList.add('is-highlighted');
      setTimeout(() => nowSlot.classList.remove('is-highlighted'), 1100);
    }
  });

  el('tgStatGroup')?.addEventListener('click', () => {
    haptic('light');
    el('rowGroup')?.click();
  });
  el('tgStatActivity')?.addEventListener('click', () => {
    haptic('light');
    el('rowOverrides')?.click();
  });
  el('tgShareGroupBtn')?.addEventListener('click', () => { void shareCurrentSchedule(); });
  el('rowShareSchedule')?.addEventListener('click', () => { void shareCurrentSchedule(); });

  const bindPrefToggle = (id, key, fallback, rerender = false) => {
    el(id)?.addEventListener('click', () => {
      const next = !readBoolPref(key, fallback);
      store.set(key, String(next));
      applyBehaviorPrefs();
      haptic();
      if (rerender && state.data && isV2()) renderSchedule({ quiet: true });
    });
  };
  bindPrefToggle('prefLiveIslandSwitch', PREF_LIVE_ISLAND, true, false);
  bindPrefToggle('prefCompactDaySwitch', PREF_COMPACT_DAY, false, true);
  bindPrefToggle('prefHapticsSwitch', PREF_HAPTICS, true, false);

  el('dockDateChip')?.addEventListener('click', () => {
    haptic('light');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  bindStickyScroll();
  bindSheetSwipeDismiss();
  bindSwipes();
  bindPullToRefresh();
  bindLessonContextMenu();
  bindToast();
}

function syncDockDateChip() {
  const chip = el('dockDateChip');
  if (!chip || !state.date) return;
  const date = fromISODate(state.date);
  const shortMonths = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'];
  const label = state.view === 'week'
    ? 'Неделя'
    : `${date.getDate()} ${shortMonths[date.getMonth()]}`;
  chip.textContent = label;
}

function syncExamsTabBadge() {
  const badge = el('examsTabBadge');
  if (!badge) return;
  const group = state.data && state.group ? groupData(state.group) : null;
  const info = computeUpcomingExamBadge(group?.exams || [], toISODate(minskNow()), 3);
  if (!info.count) {
    badge.hidden = true;
    badge.textContent = '';
    return;
  }
  badge.hidden = false;
  badge.textContent = info.label;
  badge.dataset.urgent = info.daysLeft === 0 ? 'true' : 'false';
}

/* ── Плавающий тост с отменой (Undo) ── */
let toastTimer = 0;
let toastUndoFn = null;

function hideToast() {
  const node = el('unicToast');
  if (!node) return;
  window.clearTimeout(toastTimer);
  toastUndoFn = null;
  node.classList.remove('is-visible');
  window.setTimeout(() => {
    if (!node.classList.contains('is-visible')) node.hidden = true;
  }, 220);
}

function showToast(message, { undo = null, duration = 3000 } = {}) {
  const node = el('unicToast');
  const textNode = el('unicToastText');
  const undoBtn = el('unicToastUndo');
  const fill = el('unicToastFill');
  if (!node || !textNode) return;
  window.clearTimeout(toastTimer);
  textNode.textContent = message;
  toastUndoFn = typeof undo === 'function' ? undo : null;
  if (undoBtn) undoBtn.hidden = !toastUndoFn;
  if (fill) {
    fill.style.transition = 'none';
    fill.style.transform = 'scaleX(1)';
  }
  node.hidden = false;
  void node.offsetWidth;
  node.classList.add('is-visible');
  if (fill) {
    fill.style.transition = `transform ${duration}ms linear`;
    fill.style.transform = 'scaleX(0)';
  }
  toastTimer = window.setTimeout(hideToast, duration);
}

function bindToast() {
  el('unicToastUndo')?.addEventListener('click', () => {
    const fn = toastUndoFn;
    hideToast();
    if (fn) {
      haptic('light');
      fn();
    }
  });
}

/* ── Локальные реакции-метки на карточках пар ── */
function readReactions() {
  try {
    const parsed = JSON.parse(store.get(REACTIONS_KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeReactions(map) {
  store.set(REACTIONS_KEY, JSON.stringify(map));
}

function cardLessonMeta(card) {
  return {
    subject: card.dataset.ctxSubject || 'Пара',
    pair: card.dataset.ctxPair || '',
    start: card.dataset.ctxStart || '',
    end: card.dataset.ctxEnd || '',
    room: card.dataset.ctxRoom || '',
    teacher: card.dataset.ctxTeacher || '',
    type: card.dataset.ctxType || '',
    subgroup: card.dataset.ctxSub || '',
    ovKey: card.dataset.ctxOv || '',
  };
}

function paintCardReactions() {
  if (!dom.scheduleBody) return;
  const map = readReactions();
  dom.scheduleBody.querySelectorAll('.l2-card[data-ctx-subject]').forEach((card) => {
    const box = card.querySelector('.l2-reactions');
    if (!box) return;
    const key = lessonReactionKey(state.date, cardLessonMeta(card));
    const list = Array.isArray(map[key]) ? map[key] : [];
    const active = REACTION_META.filter((item) => list.includes(item.id));
    if (!active.length) {
      box.hidden = true;
      box.innerHTML = '';
      return;
    }
    box.hidden = false;
    box.innerHTML = active
      .map((item) => `<button class="l2-react-chip" type="button" data-inline-react="${escapeHtml(item.id)}" data-react-key="${escapeHtml(key)}">${escapeHtml(item.label)}</button>`)
      .join('');
  });
}

function toggleReaction(key, reactId) {
  const map = readReactions();
  const prev = Array.isArray(map[key]) ? map[key].slice() : [];
  const next = prev.includes(reactId) ? prev.filter((id) => id !== reactId) : [...prev, reactId];
  if (next.length) map[key] = next;
  else delete map[key];
  writeReactions(map);
  paintCardReactions();
  const label = REACTION_META.find((item) => item.id === reactId)?.label || reactId;
  const added = next.includes(reactId);
  showToast(added ? `Метка «${label}» добавлена` : `Метка «${label}» снята`, {
    undo: () => {
      const cur = readReactions();
      if (prev.length) cur[key] = prev;
      else delete cur[key];
      writeReactions(cur);
      paintCardReactions();
    },
  });
}

/* ── Контекстное меню пары по долгому тапу / правому клику ── */
let ctxCard = null;
let ctxMeta = null;

function openLessonCtx(card) {
  const backdrop = el('lessonCtxBackdrop');
  if (!backdrop || !card) return;
  ctxCard = card;
  ctxMeta = cardLessonMeta(card);
  const key = lessonReactionKey(state.date, ctxMeta);
  const active = readReactions()[key] || [];
  el('lessonCtxMeta').textContent = [
    ctxMeta.pair ? `${ctxMeta.pair}-я пара` : '',
    [ctxMeta.start, ctxMeta.end].filter(Boolean).join('–'),
    ctxMeta.type,
  ].filter(Boolean).join(' · ');
  el('lessonCtxTitle').textContent = ctxMeta.subject;
  el('lessonCtxSub').textContent = [
    ctxMeta.room ? `ауд. ${ctxMeta.room}` : '',
    ctxMeta.teacher,
  ].filter(Boolean).join(' · ');
  backdrop.querySelectorAll('[data-ctx-react]').forEach((btn) => {
    const on = active.includes(btn.dataset.ctxReact);
    btn.classList.toggle('is-active', on);
    btn.setAttribute('aria-pressed', String(on));
  });
  const editBtn = backdrop.querySelector('[data-ctx-action="edit"]');
  if (editBtn) editBtn.hidden = !ctxMeta.ovKey;
  haptic('medium');
  backdrop.hidden = false;
  void backdrop.offsetWidth;
  backdrop.classList.add('is-open');
}

function closeLessonCtx() {
  const backdrop = el('lessonCtxBackdrop');
  if (!backdrop || backdrop.hidden) return;
  backdrop.classList.remove('is-open');
  window.setTimeout(() => {
    if (!backdrop.classList.contains('is-open')) backdrop.hidden = true;
  }, 180);
}

async function copyLessonText(text, successMsg) {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
    } else {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
    }
    hapticResult('success');
    showToast(successMsg);
  } catch {
    showToast('Не удалось скопировать');
  }
}

function bindLessonContextMenu() {
  const backdrop = el('lessonCtxBackdrop');
  let pressTimer = 0;
  let startX = 0;
  let startY = 0;

  dom.scheduleBody?.addEventListener('click', (event) => {
    const chip = event.target.closest('[data-inline-react]');
    if (!chip) return;
    event.stopPropagation();
    haptic('light');
    toggleReaction(chip.dataset.reactKey, chip.dataset.inlineReact);
  });

  dom.scheduleBody?.addEventListener('contextmenu', (event) => {
    const card = event.target.closest('.l2-card[data-ctx-subject]');
    if (!card) return;
    event.preventDefault();
    openLessonCtx(card);
  });

  dom.scheduleBody?.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    const card = event.target.closest('.l2-card[data-ctx-subject]');
    if (!card || event.target.closest('button')) return;
    startX = event.touches[0].clientX;
    startY = event.touches[0].clientY;
    window.clearTimeout(pressTimer);
    pressTimer = window.setTimeout(() => {
      openLessonCtx(card);
    }, 420);
  }, { passive: true });

  const cancelPress = () => window.clearTimeout(pressTimer);
  dom.scheduleBody?.addEventListener('touchmove', (event) => {
    if (!event.touches[0]) return;
    if (Math.hypot(event.touches[0].clientX - startX, event.touches[0].clientY - startY) > 10) {
      cancelPress();
    }
  }, { passive: true });
  dom.scheduleBody?.addEventListener('touchend', cancelPress, { passive: true });
  dom.scheduleBody?.addEventListener('touchcancel', cancelPress, { passive: true });

  backdrop?.addEventListener('click', (event) => {
    if (event.target === backdrop) {
      closeLessonCtx();
      return;
    }
    const reactBtn = event.target.closest('[data-ctx-react]');
    if (reactBtn && ctxMeta) {
      const key = lessonReactionKey(state.date, ctxMeta);
      haptic('light');
      toggleReaction(key, reactBtn.dataset.ctxReact);
      closeLessonCtx();
      return;
    }
    const actionBtn = event.target.closest('[data-ctx-action]');
    if (!actionBtn || !ctxMeta) return;
    const action = actionBtn.dataset.ctxAction;
    const meta = ctxMeta;
    const card = ctxCard;
    closeLessonCtx();
    if (action === 'edit') {
      card?.querySelector('.ov-edit')?.click();
      return;
    }
    const text = formatLessonShareText(meta, {
      dateLabel: state.date ? ruDate(state.date) : '',
      groupName: state.group || '',
    });
    if (action === 'copy') {
      void copyLessonText(text, 'Пара скопирована ✓');
    } else if (action === 'share') {
      if (navigator.share) {
        navigator.share({ text }).catch(() => {
          void copyLessonText(text, 'Текст готов для пересылки');
        });
      } else {
        void copyLessonText(text, 'Текст готов для пересылки');
      }
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') closeLessonCtx();
  });
}

/* ── Pull-to-refresh сверху ленты расписания ── */
function bindPullToRefresh() {
  const indicator = el('pullRefreshIndicator');
  if (!indicator) return;
  let tracking = false;
  let startY = 0;
  let pull = 0;
  let refreshing = false;

  document.addEventListener('touchstart', (event) => {
    if (refreshing || event.touches.length !== 1 || state.screen !== 'schedule') return;
    if (window.scrollY > 2 || event.target.closest('.sheet-backdrop, .calendar-backdrop, .ctx-backdrop')) return;
    tracking = true;
    startY = event.touches[0].clientY;
    pull = 0;
  }, { passive: true });

  document.addEventListener('touchmove', (event) => {
    if (!tracking || !event.touches[0]) return;
    const dy = event.touches[0].clientY - startY;
    if (dy <= 0 || window.scrollY > 2) {
      if (pull > 0) {
        pull = 0;
        indicator.style.transform = '';
        indicator.classList.remove('is-pulling', 'is-armed');
      }
      return;
    }
    pull = Math.min(82, dy * 0.45);
    indicator.classList.add('is-pulling');
    indicator.classList.toggle('is-armed', pull >= 50);
    indicator.style.transform = `translate3d(0, ${pull - 44}px, 0)`;
    indicator.style.opacity = String(Math.min(1, pull / 48));
  }, { passive: true });

  const endPull = () => {
    if (!tracking) return;
    tracking = false;
    const armed = pull >= 50 && !refreshing;
    pull = 0;
    indicator.classList.remove('is-armed');
    if (armed) {
      refreshing = true;
      haptic('medium');
      indicator.classList.add('is-refreshing');
      indicator.style.transform = 'translate3d(0, 8px, 0)';
      indicator.style.opacity = '1';
      Promise.resolve(loadData()).finally(() => {
        refreshing = false;
        indicator.classList.remove('is-pulling', 'is-refreshing');
        indicator.style.transform = '';
        indicator.style.opacity = '';
        showToast('Расписание обновлено');
      });
      return;
    }
    indicator.classList.remove('is-pulling');
    indicator.style.transform = '';
    indicator.style.opacity = '';
  };

  document.addEventListener('touchend', endPull, { passive: true });
  document.addEventListener('touchcancel', endPull, { passive: true });
}

function bindStickyScroll() {
  const dock = el('scheduleStickyDock');
  const pill = el('scrollDatePill');
  let lastStuck = false;
  let hidePillTimer = 0;

  const updateScrollPill = () => {
    if (!pill) return;
    let text = '';
    if (state.screen === 'schedule' && state.view === 'week') {
      const headings = [...document.querySelectorAll('#scheduleBody .w2-day .w2-name b')];
      const active = headings.filter((h) => h.getBoundingClientRect().top <= 130).pop();
      text = active ? active.textContent.trim() : '';
    }
    if (!text || window.scrollY < 160) {
      pill.classList.remove('is-visible');
      return;
    }
    pill.textContent = text;
    pill.classList.add('is-visible');
    window.clearTimeout(hidePillTimer);
    hidePillTimer = window.setTimeout(() => pill.classList.remove('is-visible'), 950);
  };

  let scrollTick = false;
  const runSync = () => {
    scrollTick = false;
    const y = window.scrollY;
    if (dock) {
      const stuck = lastStuck ? y > 24 : y > 56;
      if (stuck !== lastStuck) {
        lastStuck = stuck;
        dock.classList.toggle('is-stuck', stuck);
      }
    }
    updateScrollPill();
  };
  const sync = () => {
    if (scrollTick) return;
    scrollTick = true;
    requestAnimationFrame(runSync);
  };
  window.addEventListener('scroll', sync, { passive: true });
  runSync();
}

function bindSheetSwipeDismiss() {
  let activeSheet = null;
  let startY = 0;
  let startX = 0;
  let deltaY = 0;
  let dragging = false;

  document.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    const target = event.target;
    const sheet = target.closest('.sheet, .calendar-sheet');
    if (!sheet) return;
    const fromHandle = Boolean(target.closest('.sheet-drag-handle, .cal-sheet-handle'));
    if (!fromHandle && sheet.scrollTop > 0) return;
    activeSheet = sheet;
    startY = event.touches[0].clientY;
    startX = event.touches[0].clientX;
    deltaY = 0;
    dragging = false;
  }, { passive: true });

  document.addEventListener('touchmove', (event) => {
    if (!activeSheet) return;
    const dy = event.touches[0].clientY - startY;
    const dx = event.touches[0].clientX - startX;
    if (!dragging) {
      if (dy < 8 || Math.abs(dx) > dy) {
        if (Math.abs(dx) > 16 || dy < -8) activeSheet = null;
        return;
      }
      if (activeSheet.scrollTop > 0) {
        activeSheet = null;
        return;
      }
      dragging = true;
      activeSheet.classList.add('is-dragging');
    }
    deltaY = Math.max(0, dy);
    activeSheet.style.transform = `translate3d(0, ${deltaY}px, 0)`;
  }, { passive: true });

  const settle = () => {
    if (!activeSheet) return;
    const sheet = activeSheet;
    const moved = deltaY;
    const wasDragging = dragging;
    activeSheet = null;
    dragging = false;
    deltaY = 0;
    sheet.classList.remove('is-dragging');
    if (wasDragging && moved > 76) {
      sheet.style.transform = '';
      haptic();
      sheet.querySelector('.sheet-close, .calendar-close')?.click();
      return;
    }
    sheet.style.transform = '';
  };
  document.addEventListener('touchend', settle, { passive: true });
  document.addEventListener('touchcancel', settle, { passive: true });
}

/**
 * Свайп по экрану расписания листает дни (в режиме «Неделя» — недели): влево — вперёд, вправо — назад.
 * Список следует за пальцем, поэтому жест понятен ещё до отпускания.
 * Срабатывает только на явно горизонтальном жесте и не мешает вертикальной прокрутке.
 * Вкладки переключаются таббаром — свайпы по ним убраны, чтобы не путать два действия.
 */
const SWIPE_THRESHOLD = 64;
const SWIPE_EDGE = 24; // у левого края iOS/Telegram ловят «назад» — там жест не начинаем

function shiftScheduleDate(direction) {
  const step = state.view === 'week' ? 7 : 1;
  setScheduleDate(toISODate(addDays(fromISODate(state.date), direction * step)));
  state.followToday = state.date === toISODate(minskNow());
  renderAll();
}

function bindSwipes() {
  let startX = 0;
  let startY = 0;
  let tracking = false;
  let dragging = false;
  const body = () => dom.scheduleBody;

  const resetDrag = (animate) => {
    const node = body();
    if (!node) return;
    node.classList.remove('is-dragging');
    if (animate && !prefersReducedMotion()) {
      node.classList.add('is-settling');
      window.setTimeout(() => node.classList.remove('is-settling'), 220);
    }
    node.style.transform = '';
    node.style.opacity = '';
  };

  document.addEventListener(
    'touchstart',
    (event) => {
      const touch = event.touches[0];
      tracking =
        event.touches.length === 1 &&
        state.screen === 'schedule' &&
        Boolean(state.data) &&
        touch.clientX > SWIPE_EDGE &&
        !event.target.closest('input, textarea, .sheet-backdrop, .calendar-backdrop, .tabbar, .holiday-banner');
      dragging = false;
      if (!tracking) return;
      startX = touch.clientX;
      startY = touch.clientY;
    },
    { passive: true },
  );

  document.addEventListener(
    'touchmove',
    (event) => {
      if (!tracking) return;
      const dx = event.touches[0].clientX - startX;
      const dy = event.touches[0].clientY - startY;
      if (!dragging) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
          tracking = false; // вертикальная прокрутка — не наш жест
          return;
        }
        if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
        dragging = true;
        body()?.classList.add('is-dragging');
      }
      if (prefersReducedMotion()) return;
      // сопротивление: список двигается на треть пути пальца и не дальше 72px
      const shift = Math.max(-72, Math.min(72, dx / 3));
      const node = body();
      if (node) {
        node.style.transform = `translate3d(${shift}px,0,0)`;
        node.style.opacity = String(1 - Math.min(Math.abs(shift) / 240, 0.25));
      }
    },
    { passive: true },
  );

  const finish = (event, cancelled) => {
    if (!tracking) return;
    tracking = false;
    const wasDragging = dragging;
    dragging = false;
    const touch = event.changedTouches && event.changedTouches[0];
    const dx = touch ? touch.clientX - startX : 0;
    const dy = touch ? touch.clientY - startY : 0;
    const accepted = !cancelled && wasDragging && Math.abs(dx) >= SWIPE_THRESHOLD && Math.abs(dx) >= Math.abs(dy) * 1.5;
    if (!accepted) {
      if (wasDragging) resetDrag(true);
      return;
    }
    resetDrag(false);
    haptic();
    shiftScheduleDate(dx < 0 ? 1 : -1);
  };

  document.addEventListener('touchend', (event) => finish(event, false), { passive: true });
  document.addEventListener('touchcancel', (event) => finish(event, true), { passive: true });
}

/**
 * Удаляет локальные следы прежней версии с офлайн-расписанием.
 * Очистка выполняется в фоне и не задерживает первый экран.
 */
function cleanupLegacyOfflineArtifacts() {
  // Удаляем следы старой версии с локальной копией расписания.
  try {
    ['bteu.data.v2','unic.offline.ready.v1','unic.offline.saved-at.v1','unic.offline.persistent.v1']
      .forEach((key) => localStorage.removeItem(key));
  } catch (error) {}

  // Старый Service Worker мог остаться активным в уже открывавшемся Telegram WebView.
  try {
    if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        registrations.forEach((registration) => {
          const worker = registration.active || registration.waiting || registration.installing;
          if (!worker || !worker.scriptURL) return;
          try {
            const url = new URL(worker.scriptURL);
            if (url.origin === location.origin && url.pathname === '/offline-worker.js') {
              registration.unregister().catch(() => {});
            }
          } catch (error) {}
        });
      }).catch(() => {});
    }
  } catch (error) {}

  // Удаляем только кэши, созданные старым офлайн-режимом Unic.
  try {
    if (window.caches && typeof window.caches.keys === 'function') {
      window.caches.keys().then((keys) => Promise.all(
        keys.filter((key) => key.indexOf('unic-shell-') === 0)
          .map((key) => window.caches.delete(key)),
      )).catch(() => {});
    }
  } catch (error) {}
}

// СТАРТ
function boot() {
  window.__bteuBoot = true; // скрипт разобран и выполняется (сторожок в index.html это проверяет)
  try {
    startApp();
  } catch (error) {
    fatal(error);
  }
}

async function isExternalAccessEnabled() {
  try {
    const result = await fetchJson('/api/access', {}, 3500);
    return Boolean(result.ok && result.data && result.data.externalAccess === true);
  } catch {
    return false;
  }
}

function bootMain() {
  overrideController.wire();
  if (initData) void overrideController.sync();

  // Диплинк из бота: /?group=Р-11&lang=de&tab=calls&view=week
  const params = new URLSearchParams(location.search);
  const urlGroup = params.get('group');
  const urlLang = params.get('lang');
  const urlTab = params.get('tab');
  const urlView = params.get('view');
  const saved = store.get(GROUP_KEY);
  const pendingSync = store.get(PENDING_KEY) === '1' && Boolean(saved);
  state.group = (pendingSync ? saved : urlGroup || saved) || null;
  state.lang = (pendingSync ? store.get(LANG_KEY) : urlLang || store.get(LANG_KEY)) || null;
  // локально пусто (очистили хранилище или оно закрыто): параллельно достаём группу с сервера и из облака Telegram
  const restoring = !state.group && initData ? restoreSettings() : null;
  const today = toISODate(minskNow());
  const requestedDate = params.get('date');
  state.date = isValidISODate(requestedDate) ? requestedDate : today;
  state.followToday = state.date === today;
  const savedView = store.get(VIEW_KEY);
  if (urlView === 'week' || urlView === 'day') state.view = urlView;
  else if (savedView === 'week' || savedView === 'day') state.view = savedView;
  const SCREENS = ['schedule', 'calls', 'exams', 'profile', 'picker', 'feedback'];
  const targetScreen = SCREENS.includes(urlTab) ? urlTab : 'schedule';

  renderSkeletons();
  showScreen(state.group && targetScreen !== 'picker' ? targetScreen : state.group ? 'schedule' : 'picker');

  // Telegram закрывает свою заставку сразу после появления интерфейса.
  // Сеть и получение расписания работают уже в фоне и не блокируют открытие Mini App.
  const dataLoading = loadData({ fromBoot: true });
  markReady();
  dataLoading
    .then(() => finalizeLoadedData({ targetScreen, restoring, pendingSync }))
    .catch(fatal);
}

function startApp() {
  initTelegram();
  cleanupLegacyOfflineArtifacts();
  applyDesign(store.get(DESIGN_KEY));
  applyBehaviorPrefs();
  bindEvents();

  // Вне Telegram проверяем серверный флаг доступа (управляется основателем через /web в боте).
  if (!initData) {
    renderSkeletons();
    isExternalAccessEnabled().then((allowed) => {
      if (allowed) {
        bootMain();
        return;
      }
      showScreen('gate');
      renderGate('missing_init_data');
      markReady();
    });
    return;
  }

  bootMain();
}

/** Открывает экран выбора группы с предзаполненным текущим выбором. */
function openPickerScreen() {
  state.picker.group = state.group || null;
  state.picker.lang = state.lang || null;
  state.picker.faculty =
    (state.group && facultyOf(state.data, state.group)?.code) ||
    state.data?.faculties?.[0]?.code ||
    null;
  renderPicker();
  showScreen('picker');
}

function renderGate(reason = 'data_unavailable') {
  const messages = {
    missing_init_data: [
      'Только через Telegram',
      'Расписание открывается только внутри мини-приложения Telegram, в обычном браузере оно недоступно.',
      'Откройте бота в Telegram и нажмите кнопку с расписанием.',
      'search',
    ],
    expired: [
      'Сессия запуска устарела',
      'Параметры входа больше недействительны.',
      'Обновите страницу или откройте приложение повторно.',
      'search',
    ],
    bot_token_missing: [
      'Сервис временно не настроен',
      'На сервере приложения не завершена настройка интеграции.',
      'Сообщите администратору сервиса.',
      'signal',
    ],
    bad_signature: [
      'Не удалось проверить подпись',
      'Параметры запуска не совпали с настройками сервера.',
      'Попробуйте обновить страницу или открыть веб-версию без параметров.',
      'signal',
    ],
    data_unavailable: [
      'Не удалось загрузить расписание',
      'Проверьте подключение к интернету. Если интернет работает, а расписание не открывается, временно отключите личный DNS или VPN.',
      'Нажмите кнопку ниже — мы сразу попробуем загрузить расписание снова.',
      'signal',
    ],
  };
  const [title, message, hint, formKind] = messages[reason] || messages.data_unavailable;
  const formSlot = el('gateForm');
  if (formSlot) formSlot.innerHTML = spatialForm(formKind || 'signal');
  el('gateTitle').textContent = title;
  el('gateMessage').textContent = message;
  el('gateHint').textContent = hint;
  const codeBox = el('gateCode');
  if (codeBox) {
    const rawCode = reason === 'data_unavailable' && lastDataError ? String(lastDataError).slice(0, 80) : '';
    codeBox.hidden = !rawCode;
    codeBox.textContent = rawCode ? `Код: ${rawCode}` : '';
  }
  const retry = el('gateRetry');
  if (retry) {
    retry.hidden = ['bot_token_missing', 'bad_signature', 'missing_init_data'].includes(reason);
    retry.disabled = false;
    const label = retry.querySelector('span');
    if (label) label.textContent = reason === 'data_unavailable' ? 'Попробовать снова' : 'Обновить';
  }
  if (dom.tabbar) dom.tabbar.hidden = true;
}

boot();