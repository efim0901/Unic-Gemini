/* UNIC hidden rewards build 2026-12-01 r7: сворачиваемое поздравление, вспышка Юника в точке касания */
/* Сезонное новогоднее оформление: 41 ежедневное поздравление, локальные данные, без сети.
 * Работает с баннерами [data-holiday-banner] (экран выбора группы и расписание).
 * Стиль ES5, чтобы файл читался старыми Android WebView без сборки. */
(function (root) {
  'use strict';

  var DAY = 86400000;

  var CONFIG = {
    // Europe/Minsk = UTC+3 без летнего времени с 2011 года: фиксированное смещение точнее и проще Intl.
    utcOffsetMs: 3 * 60 * 60 * 1000,
    seasonStart: '2026-12-01',
    seasonEnd: '2027-01-10',
    eveDay: '2026-12-31',
    newYearDay: '2027-01-01',
    snowFlakes: 9
  };

  /* [заголовок, основной текст] — по одному на календарный день (ключ YYYY-MM-DD, Минск). */
  var GREETINGS = {
    '2026-12-01': ['Декабрь официально вступил в свои права', 'Время доставать гирлянды, строить планы и постепенно переключаться на праздничное настроение. Пусть этот месяц будет особенно хорошим!'],
    '2026-12-02': ['До Нового года становится ближе', 'Самое время начинать ждать маленькие чудеса, выбирать подарки и находить поводы для хорошего настроения.'],
    '2026-12-03': ['Пусть день будет чуточку теплее', 'За окном уже декабрь, а значит, самое время добавить немного уюта, доброты и праздничного настроения.'],
    '2026-12-04': ['Пятница уже на горизонте!', 'Пусть дела решаются быстрее, настроение становится лучше, а впереди ждёт приятный отдых.'],
    '2026-12-05': ['Выходные созданы для счастья', 'Желаем выспаться, отдохнуть от забот и провести этот день именно так, как хочется.'],
    '2026-12-06': ['Немного волшебства не помешает', 'Пусть сегодняшний день подарит приятные неожиданности и хотя бы одну причину улыбнуться.'],
    '2026-12-07': ['Новая неделя — новые возможности', 'Начинаем неделю с хороших мыслей. Пусть всё задуманное получается, а трудности оказываются не такими уж сложными.'],
    '2026-12-08': ['Декабрь набирает обороты', 'Праздник приближается, а вместе с ним — время приятных встреч, тёплых вечеров и новых впечатлений.'],
    '2026-12-09': ['Пора добавить немного уюта', 'Горячий напиток, любимая музыка и хорошее настроение — иногда для счастья нужно совсем немного.'],
    '2026-12-10': ['До праздника осталось совсем немного', 'Пусть каждый день декабря приносит что-то хорошее. Даже небольшие радости делают ожидание праздника особенным.'],
    '2026-12-11': ['Пятница, ты вовремя!', 'Желаем завершить все дела, отложить лишние переживания и встретить выходные с лёгкой головой.'],
    '2026-12-12': ['Время для маленьких радостей', 'Сегодня отличный повод уделить время себе, близким и всему тому, что действительно приносит удовольствие.'],
    '2026-12-13': ['Пусть всё складывается удачно', 'Желаем спокойного дня, приятных новостей и побольше поводов гордиться собой.'],
    '2026-12-14': ['Вторая половина декабря уже близко', 'Продолжаем двигаться к праздникам. Пусть эта неделя будет продуктивной, но не забывайте находить время для отдыха.'],
    '2026-12-15': ['Половина декабря позади!', 'Если ты ещё не почувствовал приближение праздника — самое время. До Нового года осталось совсем немного!'],
    '2026-12-16': ['Добавляем немного волшебства', 'Пусть сегодняшний день будет наполнен приятными моментами, хорошими людьми и неожиданно удачными совпадениями.'],
    '2026-12-17': ['Праздничное настроение уже рядом', 'Самое время задуматься о планах на праздники и оставить немного места для спонтанных приключений.'],
    '2026-12-18': ['Пятница — маленький праздник', 'Ещё одна неделя позади! Желаем отлично провести выходные и набраться сил перед финальным рывком декабря.'],
    '2026-12-19': ['Пора замедлиться', 'Не обязательно успевать всё и сразу. Иногда лучший план на день — просто хорошо провести время.'],
    '2026-12-20': ['До Нового года — меньше двух недель!', 'Праздничная атмосфера становится всё ближе. Пусть ожидание Нового года будет таким же приятным, как сам праздник.'],
    '2026-12-21': ['Начинается последняя декабрьская неделя', 'Финальный этап перед праздниками! Желаем сил, хорошего настроения и успешного завершения всех дел.'],
    '2026-12-22': ['Праздник всё ближе', 'Самое время включить любимую зимнюю музыку, украсить пространство вокруг себя и немного помечтать.'],
    '2026-12-23': ['Осталось совсем чуть-чуть', 'Пусть предпраздничные хлопоты будут приятными, а каждый день приносит что-то хорошее.'],
    '2026-12-24': ['Время загадывать желания', 'Не бойся строить большие планы. Пусть впереди будет больше возможностей, ярких событий и счастливых моментов.'],
    '2026-12-25': ['Праздничное настроение на максимум', 'Желаем тепла, уюта и приятных встреч. Пусть сегодня найдётся время для того, что действительно важно.'],
    '2026-12-26': ['Последние выходные года', 'Самое время немного выдохнуть, вспомнить хорошие моменты уходящего года и насладиться атмосферой праздника.'],
    '2026-12-27': ['До Нового года четыре дня!', 'Планы почти готовы, настроение всё ближе к праздничному. Пусть последние дни года будут особенно приятными.'],
    '2026-12-28': ['Финишная прямая!', 'Совсем скоро начнётся новая глава. Желаем оставить позади всё лишнее и взять с собой только хорошее.'],
    '2026-12-29': ['Три дня до Нового года!', 'Пусть предпраздничная суета будет приятной, подарки найдут своих адресатов, а настроение не подводит.'],
    '2026-12-30': ['Завтра уже тот самый день', 'Последние приготовления, любимые люди рядом и ожидание чего-то нового. Пусть всё будет именно так, как хочется!'],
    '2026-12-31': ['Ну что, дождались!', 'Пусть всё плохое останется в уходящем году, а новый принесёт побольше хороших новостей, ярких событий и счастливых моментов. С наступающим Новым годом!'],
    '2027-01-01': ['С Новым 2027 годом!', 'Пусть этот год принесёт новые возможности, интересные знакомства, большие достижения и множество счастливых моментов. С праздником!'],
    '2027-01-02': ['Пусть праздник продолжается', 'Желаем наслаждаться отдыхом, проводить время с близкими и не торопиться возвращаться в привычный ритм.'],
    '2027-01-03': ['Время для новых впечатлений', 'Пусть первые дни года будут наполнены улыбками, уютом и приятными событиями.'],
    '2027-01-04': ['Новый год — новые возможности', 'Необязательно менять всё сразу. Начни с небольших шагов, и пусть они приведут к чему-то большому.'],
    '2027-01-05': ['Побольше поводов улыбаться', 'Желаем, чтобы в новом году хороших новостей было больше, чем уведомлений, а приятные сюрпризы встречались чаще.'],
    '2027-01-06': ['Продолжаем наслаждаться праздниками', 'Пусть сегодняшний день подарит спокойствие, тепло и время для самых любимых занятий.'],
    '2027-01-07': ['Тепла, добра и уюта', 'Пусть рядом будут дорогие люди, дома царит уют, а в душе всегда остаётся место для радости.'],
    '2027-01-08': ['Праздники ещё не закончились', 'Наслаждайся оставшимися свободными днями, отдыхай и набирайся сил. Впереди ещё много интересного!'],
    '2027-01-09': ['Сохраняем праздничное настроение', 'Даже когда праздники подходят к концу, хорошее настроение совершенно необязательно убирать вместе с ёлкой.'],
    '2027-01-10': ['До новых встреч, праздник!', 'Надеемся, праздники подарили тебе хорошие воспоминания. Пусть праздничное настроение останется с тобой, а впереди ждут только хорошие события!']
  };

  function dayKey(date) {
    return new Date(date.getTime() + CONFIG.utcOffsetMs).toISOString().slice(0, 10);
  }

  function dayDiff(fromKey, toKey) {
    return Math.round((Date.parse(toKey + 'T00:00:00Z') - Date.parse(fromKey + 'T00:00:00Z')) / DAY);
  }

  function plural(n) {
    var m10 = n % 10;
    var m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return 'день';
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return 'дня';
    return 'дней';
  }

  /* Крупное число и подпись для блока отсчёта. */
  function countdownParts(key) {
    if (key === CONFIG.eveDay) return { num: '', label: 'Сегодня Новый год!' };
    if (key < CONFIG.eveDay) {
      var days = dayDiff(key, CONFIG.newYearDay);
      return { num: String(days), label: plural(days) + ' до Нового года' };
    }
    return { num: CONFIG.newYearDay.slice(0, 4), label: '' };
  }

  /* За последнюю неделю до праздника — отдельная строка. */
  function extraFor(key) {
    if (key >= CONFIG.eveDay) return '';
    var days = dayDiff(key, CONFIG.newYearDay);
    return days <= 7 ? 'Осталась неделя: самое время для последних подарков' : '';
  }

  /* Декоративный вариант баннера: меняется по периодам, основная композиция остаётся прежней. */
  function variantFor(key) {
    if (key === CONFIG.eveDay) return 'ny-eve';
    if (key === CONFIG.newYearDay) return 'ny-day';
    if (key < '2026-12-12') return 'snow';
    if (key < '2026-12-22') return 'gold';
    if (key < CONFIG.eveDay) return 'festive';
    return 'calm';
  }

  /* Состояние на момент now; null — праздничное оформление выключено. */
  function state(now) {
    var key = dayKey(now);
    if (key < CONFIG.seasonStart || key > CONFIG.seasonEnd) return null;
    var g = GREETINGS[key];
    if (!g) return null;
    var c = countdownParts(key);
    return {
      key: key,
      title: g[0],
      text: g[1],
      num: c.num,
      label: c.label,
      extra: extraFor(key),
      variant: variantFor(key)
    };
  }


  var PREF_KEY = 'unic.theme.preference.v1';
  var runtimePreference = 'auto';

  function getPreference() {
    try {
      var saved = root.localStorage && root.localStorage.getItem(PREF_KEY);
      if (saved === 'normal' || saved === 'auto') return saved;
    } catch (e) { /* storage may be unavailable in older WebViews */ }
    return runtimePreference;
  }

  function themeState(now, preference) {
    if (preference === 'normal') return null;
    return state(now || new Date());
  }

  function updatePreferenceControls(doc, now) {
    var preference = getPreference();
    var season = state(now || new Date());
    var buttons = doc.querySelectorAll('[data-holiday-mode]');
    for (var i = 0; i < buttons.length; i++) {
      var active = buttons[i].getAttribute('data-holiday-mode') === preference;
      if (active) buttons[i].classList.add('is-active');
      else buttons[i].classList.remove('is-active');
      buttons[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
    var status = doc.getElementById('holidayThemeStatus');
    if (status) {
      if (preference === 'normal') status.textContent = 'Включена обычная тема. Сезонное оформление не будет включаться автоматически.';
      else if (season) status.textContent = 'Новогодняя тема активна. Она автоматически выключится после 10 января.';
      else status.textContent = 'Автоматический режим выбран. До начала праздничного периода используется обычная тема.';
    }
  }

  function setPreference(value, doc) {
    runtimePreference = value === 'normal' ? 'normal' : 'auto';
    try {
      if (root.localStorage) root.localStorage.setItem(PREF_KEY, runtimePreference);
    } catch (e) { /* this session still uses the selected mode */ }
    if (doc) apply(doc);
    return runtimePreference;
  }

  function bindPreferenceControls(doc) {
    doc.addEventListener('click', function (e) {
      var button = e.target.closest ? e.target.closest('[data-holiday-mode]') : null;
      if (!button) return;
      setPreference(button.getAttribute('data-holiday-mode'), doc);
    });
    updatePreferenceControls(doc);
  }

  function fill(banner, field, value) {
    var el = banner.querySelector('[data-holiday="' + field + '"]');
    if (el) el.textContent = value;
  }

  /* Снежинки: позиции и скорость фиксированы (без случайности), работают только в период «snow». */
  function renderSnow(banner, on) {
    var box = banner.querySelector('.holiday-snow');
    if (!box) return;
    box.innerHTML = '';
    if (!on) return;
    for (var i = 0; i < CONFIG.snowFlakes; i++) {
      var f = banner.ownerDocument.createElement('i');
      f.style.left = (5 + i * 11) + '%';
      f.style.width = (2 + (i % 3)) + 'px';
      f.style.height = f.style.width;
      f.style.animationDuration = (9 + (i % 4) * 2) + 's';
      f.style.animationDelay = (-i * 1.7) + 's';
      box.appendChild(f);
    }
  }

  /* Поздравление дня показывается целиком при первом открытии за день, дальше — компактной лентой.
   * Выбор пользователя («развернуть» / «свернуть») действует до конца дня. */
  var BANNER_SEEN_KEY = 'unic.holiday.seenDay.v1';
  var bannerChoice = { day: null, collapsed: null };

  function storageGet(key) {
    try { return root.localStorage ? root.localStorage.getItem(key) : null; } catch (e) { return null; }
  }
  function storageSet(key, value) {
    try { if (root.localStorage) root.localStorage.setItem(key, value); } catch (e) { /* приватный режим */ }
  }

  function bannerCollapsedFor(dayKeyValue) {
    if (bannerChoice.day === dayKeyValue && bannerChoice.collapsed !== null) return bannerChoice.collapsed;
    var seen = storageGet(BANNER_SEEN_KEY);
    bannerChoice.day = dayKeyValue;
    bannerChoice.collapsed = seen === dayKeyValue;
    if (seen !== dayKeyValue) storageSet(BANNER_SEEN_KEY, dayKeyValue);
    return bannerChoice.collapsed;
  }

  function prefersReducedMotion() {
    try { return !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches); } catch (e) { return false; }
  }

  function setBannerCollapsed(banner, collapsed, animate) {
    var from = 0;
    if (animate && banner.animate && banner.getBoundingClientRect && !prefersReducedMotion()) {
      from = banner.getBoundingClientRect().height;
    }
    if (collapsed) banner.classList.add('is-collapsed');
    else banner.classList.remove('is-collapsed');
    var toggle = banner.querySelector('[data-holiday-toggle]');
    if (toggle) {
      toggle.setAttribute('aria-expanded', collapsed ? 'false' : 'true');
      toggle.setAttribute('aria-label', collapsed ? 'Развернуть поздравление' : 'Свернуть поздравление');
    }
    if (from) {
      var to = banner.getBoundingClientRect().height;
      if (Math.abs(to - from) > 1) animateBannerResize(banner, from, to);
    }
  }

  /* Раньше анимировалась высота баннера: на каждом кадре браузер заново раскладывал весь экран
   * под ним (расписание, карточки), и на телефонах раскрытие заметно дёргалось.
   * Теперь раскладка меняется один раз, а движение — только transform и clip-path:
   * содержимое ниже баннера «доезжает» сдвигом, сам баннер раскрывается маской. */
  var RESIZE_MS = 260;
  var RESIZE_EASE = 'cubic-bezier(.22,.8,.3,1)';
  function animateBannerResize(banner, from, to) {
    var delta = to - from;
    var opts = { duration: RESIZE_MS, easing: RESIZE_EASE };
    for (var el = banner.nextElementSibling; el; el = el.nextElementSibling) {
      if (el.hidden || !el.animate) continue;
      el.animate([{ transform: 'translate3d(0,' + (-delta) + 'px,0)' }, { transform: 'translate3d(0,0,0)' }], opts);
    }
    if (delta > 0) {
      banner.animate([
        { clipPath: 'inset(0 0 ' + delta + 'px 0 round 16px)' },
        { clipPath: 'inset(0 0 0 0 round 20px)' }
      ], opts);
    } else {
      banner.animate([{ opacity: 0.6, transform: 'scale(0.985)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: RESIZE_EASE });
    }
  }

  function toggleBanners(doc, collapsed) {
    bannerChoice.collapsed = collapsed;
    var banners = doc.querySelectorAll('[data-holiday-banner]');
    for (var i = 0; i < banners.length; i++) {
      // анимируем только видимый баннер, второй (на скрытом экране) меняем мгновенно
      setBannerCollapsed(banners[i], collapsed, banners[i].offsetParent !== null);
    }
  }

  function apply(doc, now) {
    var preference = getPreference();
    var s = themeState(now || new Date(), preference);
    var banners = doc.querySelectorAll('[data-holiday-banner]');
    if (!s) {
      doc.documentElement.classList.remove('holiday-season');
      doc.documentElement.setAttribute('data-holiday-mode', preference);
      for (var n = 0; n < banners.length; n++) banners[n].hidden = true;
      updatePreferenceControls(doc, now || new Date());
      return null;
    }
    doc.documentElement.classList.add('holiday-season');
    doc.documentElement.setAttribute('data-holiday-mode', preference);
    for (var i = 0; i < banners.length; i++) {
      var b = banners[i];
      b.hidden = false;
      b.setAttribute('data-variant', s.variant);
      fill(b, 'title', s.title);
      fill(b, 'text', s.text);
      fill(b, 'num', s.num);
      fill(b, 'label', s.label);
      var extra = b.querySelector('[data-holiday="extra"]');
      if (extra) {
        extra.textContent = s.extra;
        extra.hidden = !s.extra;
      }
      renderSnow(b, s.variant === 'snow');
      setBannerCollapsed(b, bannerCollapsedFor(s.key), false);
    }
    updatePreferenceControls(doc, now || new Date());
    return s;
  }

  var EASTER_STORAGE_KEY = 'unic.easterEggs.found.v3';
  var LEGACY_EASTER_STORAGE_KEYS = [
    'unic.easterEggs.found.v1',
    'unic.easterEggs.found.v2'
  ];

  /* Глобальный сброс прогресса старых версий при первом запуске нового файла. */
  try {
    if (root.localStorage && root.localStorage.removeItem) {
      for (var legacyIndex = 0; legacyIndex < LEGACY_EASTER_STORAGE_KEYS.length; legacyIndex++) {
        root.localStorage.removeItem(LEGACY_EASTER_STORAGE_KEYS[legacyIndex]);
      }
    }
  } catch (e) { /* storage may be unavailable in older WebViews */ }
  var easterEggRegistry = Object.create(null);
  var easterEggMemory = [];

  function readEasterEggs() {
    try {
      var storage = root.localStorage;
      if (!storage || !storage.getItem) return easterEggMemory.slice();
      var raw = storage.getItem(EASTER_STORAGE_KEY);
      if (!raw) return easterEggMemory.slice();
      var saved = JSON.parse(raw);
      if (Array.isArray(saved)) return saved.filter(function (id) {
        return typeof id === 'string' && !!easterEggRegistry[id];
      });
    } catch (e) { /* storage may be unavailable in older WebViews */ }
    return easterEggMemory.slice();
  }

  function saveEasterEggs(ids) {
    easterEggMemory = ids.slice();
    try {
      var storage = root.localStorage;
      if (storage) storage.setItem(EASTER_STORAGE_KEY, JSON.stringify(ids));
    } catch (e) { /* retain discoveries in memory for this session */ }
  }

  function getEasterEggStats() {
    var ids = Object.keys(easterEggRegistry);
    var found = readEasterEggs();
    return {
      foundCount: found.length,
      totalCount: ids.length,
      foundIds: found.slice(),
      remainingCount: Math.max(0, ids.length - found.length)
    };
  }

  function updateEasterEggCounter(doc) {
    doc = doc || root.document;
    if (!doc || !doc.getElementById) return getEasterEggStats();
    var card = doc.getElementById('easterEggCounter');
    if (!card) return getEasterEggStats();

    var stats = getEasterEggStats();
    card.hidden = stats.foundCount === 0;
    var count = doc.getElementById('easterEggCount');
    var hint = doc.getElementById('easterEggHint');
    var progress = doc.getElementById('easterEggProgress');
    if (count) count.textContent = stats.foundCount + ' / ' + stats.totalCount;
    if (hint) {
      hint.textContent = stats.remainingCount === 0
        ? 'Все Юники найдены. Возможно, скоро появятся новые!'
        : 'Открыто ' + stats.foundCount + ' из ' + stats.totalCount + ' Юников. Продолжай искать их в приложении.';
    }
    if (progress && progress.style) {
      progress.style.width = (stats.totalCount ? Math.round(stats.foundCount / stats.totalCount * 100) : 0) + '%';
    }
    return stats;
  }

  function registerEasterEgg(id, label) {
    if (typeof id !== 'string' || !id || id.length > 64) return getEasterEggStats();
    if (!easterEggRegistry[id]) easterEggRegistry[id] = label || id;
    return updateEasterEggCounter();
  }

  var easterCounterTimer = null;
  /* Последняя точка касания: вспышка Юника появляется там, где его нашли, а не в центре экрана. */
  var lastPointer = null;

  function rememberPointer(e) {
    var point = e && e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e;
    if (!point || typeof point.clientX !== 'number') return;
    lastPointer = { x: Math.round(point.clientX), y: Math.round(point.clientY), at: new Date().getTime() };
  }

  function celebrateEasterDiscovery(doc) {
    doc = doc || root.document;
    if (!doc || !doc.body || !doc.createElement) return;
    try {
      var previous = doc.getElementById ? doc.getElementById('easterEggBurst') : null;
      if (previous && previous.parentNode) previous.parentNode.removeChild(previous);
      var burst = doc.createElement('div');
      if (!burst || !burst.appendChild) return;
      burst.id = 'easterEggBurst';
      burst.className = 'easter-egg-burst';
      burst.setAttribute('aria-hidden', 'true');
      if (lastPointer && new Date().getTime() - lastPointer.at < 1500) {
        burst.style.cssText = '--x:' + lastPointer.x + 'px;--y:' + lastPointer.y + 'px;';
      }
      var radius = 92;
      for (var i = 0; i < 16; i++) {
        var angle = (Math.PI * 2 * i / 16) - Math.PI / 2;
        var distance = radius + (i % 3) * 18;
        var particle = doc.createElement('i');
        particle.style.cssText = '--dx:' + Math.round(Math.cos(angle) * distance) + 'px;--dy:' + Math.round(Math.sin(angle) * distance) + 'px;--delay:' + (i % 4 * 18) + 'ms;';
        burst.appendChild(particle);
      }
      doc.body.appendChild(burst);
      setTimeout(function () {
        if (burst.parentNode && burst.parentNode.removeChild) burst.parentNode.removeChild(burst);
      }, 1100);
    } catch (e) {
      /* декоративный эффект не должен мешать основной функции */
    }
  }

  function pulseEasterCounter(doc) {
    doc = doc || root.document;
    if (!doc || !doc.getElementById) return;
    var card = doc.getElementById('easterEggCounter');
    if (!card || !card.classList) return;
    card.classList.remove('is-celebrating');
    void card.offsetWidth;
    card.classList.add('is-celebrating');
    if (easterCounterTimer) clearTimeout(easterCounterTimer);
    easterCounterTimer = setTimeout(function () {
      card.classList.remove('is-celebrating');
    }, 850);
  }

  function discoverEasterEgg(id, label, doc) {
    if (typeof id !== 'string' || !id || id.length > 64) return { newlyFound: false, stats: getEasterEggStats() };
    registerEasterEgg(id, label);
    var found = readEasterEggs();
    var newlyFound = found.indexOf(id) === -1;
    if (newlyFound) {
      found.push(id);
      saveEasterEggs(found);
    }
    var stats = updateEasterEggCounter(doc);
    if (newlyFound) {
      pulseEasterCounter(doc);
      celebrateEasterDiscovery(doc);
    }
    return { newlyFound: newlyFound, stats: stats };
  }

  /* Новый публичный бренд — Юники. Старый alias оставлен для совместимости. */
  root.Unics = {
    register: registerEasterEgg,
    discover: discoverEasterEgg,
    getStats: getEasterEggStats,
    refresh: updateEasterEggCounter,
    bindInteractions: bindSecretInteractions
  };
  root.EasterEggs = root.Unics;
  registerEasterEgg('winter-snowflake', 'Зимняя снежинка');
  registerEasterEgg('winter-supernova', 'Сверхновая снежинка');
  registerEasterEgg('profile-star', 'Звезда профиля');
  registerEasterEgg('eighth-pair', 'Восьмая пара');
  registerEasterEgg('semester-insider', 'Секрет семестра');
  registerEasterEgg('explorer-route', 'Маршрут исследователя');

  /* Миллисекунды до ближайшей полуночи по Минску. */
  function msToNextMinskMidnight(now) {
    var local = (now.getTime() + CONFIG.utcOffsetMs) % DAY;
    return DAY - local + 1000;
  }

  var easterToastTimer = null;

  function showEasterToast(doc, message) {
    doc = doc || root.document;
    if (!doc || !doc.body || !doc.createElement) return;
    var toast = doc.getElementById ? doc.getElementById('easterEggToast') : null;
    if (!toast) {
      toast = doc.createElement('div');
      toast.id = 'easterEggToast';
      toast.className = 'easter-egg-toast';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      doc.body.appendChild(toast);
    }
    toast.classList.remove('is-visible');
    void toast.offsetWidth;
    toast.textContent = message;
    toast.classList.add('is-visible');
    if (easterToastTimer) clearTimeout(easterToastTimer);
    easterToastTimer = setTimeout(function () {
      toast.classList.remove('is-visible');
    }, 2600);
  }

  function revealEasterEgg(id, label, message, doc) {
    var result = discoverEasterEgg(id, label, doc);
    if (result.newlyFound) showEasterToast(doc, message);
    return result;
  }

  function tapBurst(state, limit, windowMs) {
    var now = new Date().getTime();
    if (!state.last || now - state.last > windowMs) state.count = 0;
    state.last = now;
    state.count += 1;
    if (state.count < limit) return false;
    state.count = 0;
    state.last = 0;
    return true;
  }

  /* Секреты используют клики по уже существующим элементам; прокрутку и свайпы не перехватывают. */
  function bindSecretInteractions(doc) {
    var listenOptions = { capture: true, passive: true };
    doc.addEventListener('pointerdown', rememberPointer, listenOptions);
    doc.addEventListener('touchstart', rememberPointer, listenOptions);
    doc.addEventListener('mousedown', rememberPointer, listenOptions);
    var profileTaps = { count: 0, last: 0 };
    var callsTaps = { count: 0, last: 0 };
    var semesterTaps = { count: 0, last: 0 };
    var route = ['profile', 'calls', 'schedule', 'exams', 'profile'];
    var routeIndex = 0;
    var routeLast = 0;

    doc.addEventListener('click', function (e) {
      var target = e.target;
      if (!target || !target.closest) return;

      if (target.closest('#screen-profile .screen-head .screen-title')) {
        if (tapBurst(profileTaps, 5, 2300)) {
          revealEasterEgg('profile-star', 'Звезда профиля', 'Юник «Звезда профиля» найден. Не зря ты так внимательно смотришь на заголовки.', doc);
        }
        return;
      }

      if (
        target.closest('#callsBody .call:last-child .call-num') ||
        target.closest('#callsBody .d2-slot:last-of-type .t2, #callsBody .d2-slot:last-of-type .c2-card')
      ) {
        if (tapBurst(callsTaps, 7, 3200)) {
          revealEasterEgg('eighth-pair', 'Восьмая пара', 'Юник «Восьмая пара» открыт. По расписанию её нет, но легенда гласит, что она существует.', doc);
        }
        return;
      }

      if (target.closest('#pickerSemester')) {
        if (tapBurst(semesterTaps, 3, 1800)) {
          revealEasterEgg('semester-insider', 'Секрет семестра', 'Юник «Секрет семестра» найден. Пусть зачёты будут лёгкими, а расписание — коротким.', doc);
        }
        return;
      }

      var tab = target.closest('.tabbar-item');
      if (!tab || !tab.dataset) return;
      var name = tab.dataset.target;
      var now = new Date().getTime();
      if (routeLast && now - routeLast > 8000) routeIndex = 0;
      routeLast = now;
      if (name === route[routeIndex]) {
        routeIndex += 1;
      } else {
        routeIndex = name === route[0] ? 1 : 0;
      }
      if (routeIndex >= route.length) {
        routeIndex = 0;
        routeLast = 0;
        revealEasterEgg('explorer-route', 'Маршрут исследователя', 'Юник «Маршрут исследователя» открыт. Ты знаешь это приложение почти наизусть.', doc);
      }
    });
  }

  /* Праздничная снежинка: доступна касанием, Enter и пробелом. */
  function bindOrnament(banner) {
    var ornament = banner.querySelector('.holiday-ornament');
    if (ornament) {
      ornament.removeAttribute('aria-hidden');
      ornament.setAttribute('role', 'button');
      ornament.setAttribute('tabindex', '0');
      ornament.setAttribute('aria-label', 'Показать блеск снежинки');
    }

    var quickTaps = { count: 0, last: 0 };
    var effectTimer = null;

    function twinkle() {
      banner.classList.remove('is-twinkle');
      void banner.offsetWidth;
      banner.classList.add('is-twinkle');
      revealEasterEgg('winter-snowflake', 'Зимняя снежинка', 'Юник «Зимняя снежинка» найден. Хороший глаз!', banner.ownerDocument);

      if (tapBurst(quickTaps, 3, 4200)) {
        banner.classList.add('is-super-twinkle');
        revealEasterEgg('winter-supernova', 'Сверхновая снежинка', 'Юник «Сверхновая снежинка» найден. Это второй уровень зимнего Юника.', banner.ownerDocument);
        if (effectTimer) clearTimeout(effectTimer);
        effectTimer = setTimeout(function () {
          banner.classList.remove('is-twinkle', 'is-super-twinkle');
        }, 1200);
      } else {
        if (effectTimer) clearTimeout(effectTimer);
        effectTimer = setTimeout(function () {
          banner.classList.remove('is-twinkle');
        }, 1000);
      }
    }

    banner.addEventListener('click', function (e) {
      if (!e.target.closest) return;
      if (e.target.closest('.holiday-ornament')) {
        twinkle();
        return;
      }
      var doc = banner.ownerDocument;
      var collapsed = banner.classList.contains('is-collapsed');
      if (e.target.closest('[data-holiday-toggle]')) {
        toggleBanners(doc, !collapsed);
      } else if (collapsed) {
        toggleBanners(doc, false);
      }
    });
    banner.addEventListener('keydown', function (e) {
      if (!e.target.closest || !e.target.closest('.holiday-ornament')) return;
      if (e.key !== 'Enter' && e.key !== ' ' && e.key !== 'Spacebar') return;
      e.preventDefault();
      twinkle();
    });
    banner.addEventListener('animationend', function (e) {
      if (e.target.classList && e.target.classList.contains('holiday-ornament')) {
        banner.classList.remove('is-twinkle', 'is-super-twinkle');
      }
    });
  }

  /* Один таймер на полночь (без интервалов) и обновление при возврате в приложение. */
  function start(doc) {
    var timer = null;
    function refresh() {
      apply(doc);
      if (timer) clearTimeout(timer);
      timer = setTimeout(refresh, msToNextMinskMidnight(new Date()));
    }
    bindPreferenceControls(doc);
    bindSecretInteractions(doc);
    var banners = doc.querySelectorAll('[data-holiday-banner]');
    for (var i = 0; i < banners.length; i++) bindOrnament(banners[i]);
    refresh();
    doc.addEventListener('visibilitychange', function () {
      if (!doc.hidden) refresh();
    });
  }

  root.NewYearSeason = {
    CONFIG: CONFIG,
    GREETINGS: GREETINGS,
    dayKey: dayKey,
    state: state,
    themeState: themeState,
    getPreference: getPreference,
    setPreference: setPreference,
    apply: apply,
    msToNextMinskMidnight: msToNextMinskMidnight
  };

  if (typeof document !== 'undefined' && document.querySelector('[data-holiday-banner]')) start(document);
})(typeof window !== 'undefined' ? window : this);