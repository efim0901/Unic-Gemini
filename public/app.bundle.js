/* build-src-hash: be72d3144e00a917 · target chrome58 · НЕ РЕДАКТИРОВАТЬ: npm run build:client */
/* Мелкие полифилы для старых Android WebView (Chrome < 73). Подмешиваются в public/app.bundle.js при сборке. */
(function () {
  var A = Array.prototype;
  function define(target, name, value) {
    if (!(name in target)) Object.defineProperty(target, name, { value: value, configurable: true, writable: true });
  }
  define(A, 'flat', function (depth) {
    var out = [];
    (function walk(list, level) {
      for (var i = 0; i < list.length; i++) {
        if (Array.isArray(list[i]) && level > 0) walk(list[i], level - 1);
        else out.push(list[i]);
      }
    })(this, depth === undefined ? 1 : Number(depth));
    return out;
  });
  define(A, 'flatMap', function (fn, thisArg) { return A.map.call(this, fn, thisArg).flat(1); });
  define(Object, 'fromEntries', function (entries) {
    var result = {};
    Array.from(entries).forEach(function (pair) { result[pair[0]] = pair[1]; });
    return result;
  });
  define(String.prototype, 'padStart', function (length, fill) {
    var text = String(this), pad = fill === undefined ? ' ' : String(fill);
    while (text.length < length && pad) text = pad + text;
    return text.length > length ? text.slice(text.length - length) : text;
  });
  if (typeof Promise !== 'undefined') {
    define(Promise.prototype, 'finally', function (callback) {
      var P = this.constructor;
      return this.then(
        function (value) { return P.resolve(callback()).then(function () { return value; }); },
        function (reason) { return P.resolve(callback()).then(function () { throw reason; }); }
      );
    });
  }
  if (typeof Element !== 'undefined' && !Element.prototype.closest) {
    Element.prototype.closest = function (selector) {
      var node = this;
      var matches = Element.prototype.matches || Element.prototype.webkitMatchesSelector || Element.prototype.msMatchesSelector;
      while (node && node.nodeType === 1) {
        if (matches.call(node, selector)) return node;
        node = node.parentElement;
      }
      return null;
    };
  }
})();
(() => {
  var __defProp = Object.defineProperty;
  var __defProps = Object.defineProperties;
  var __getOwnPropDescs = Object.getOwnPropertyDescriptors;
  var __getOwnPropSymbols = Object.getOwnPropertySymbols;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __propIsEnum = Object.prototype.propertyIsEnumerable;
  var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
  var __spreadValues = (a, b) => {
    for (var prop in b || (b = {}))
      if (__hasOwnProp.call(b, prop))
        __defNormalProp(a, prop, b[prop]);
    if (__getOwnPropSymbols)
      for (var prop of __getOwnPropSymbols(b)) {
        if (__propIsEnum.call(b, prop))
          __defNormalProp(a, prop, b[prop]);
      }
    return a;
  };
  var __spreadProps = (a, b) => __defProps(a, __getOwnPropDescs(b));

  // public/core.js
  var DAY_NAMES = {
    1: "Понедельник",
    2: "Вторник",
    3: "Среда",
    4: "Четверг",
    5: "Пятница",
    6: "Суббота",
    7: "Воскресенье"
  };
  var DAY_SHORT = { 1: "Пн", 2: "Вт", 3: "Ср", 4: "Чт", 5: "Пт", 6: "Сб", 7: "Вс" };
  function isoWeekday(date) {
    const day = date.getDay();
    return day === 0 ? 7 : day;
  }
  function toISODate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  function fromISODate(iso) {
    const [year, month, day] = String(iso).split("-").map(Number);
    return new Date(year, (month || 1) - 1, day || 1);
  }
  function isValidISODate(value) {
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value || ""));
    if (!match) return false;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  function minskNow(now = /* @__PURE__ */ new Date()) {
    const shifted = new Date(now.getTime() + 3 * 60 * 60 * 1e3);
    return {
      getFullYear: () => shifted.getUTCFullYear(),
      getMonth: () => shifted.getUTCMonth(),
      getDate: () => shifted.getUTCDate(),
      getDay: () => shifted.getUTCDay(),
      getHours: () => shifted.getUTCHours(),
      getMinutes: () => shifted.getUTCMinutes(),
      getSeconds: () => shifted.getUTCSeconds(),
      getMilliseconds: () => shifted.getUTCMilliseconds()
    };
  }
  function addDays(date, amount) {
    const copy = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    copy.setDate(copy.getDate() + amount);
    return copy;
  }
  function daysBetween(fromISO, toISO) {
    return Math.round((fromISODate(toISO) - fromISODate(fromISO)) / 864e5);
  }
  function resolveWeekType(iso, calendar, semesterStart = "2026-09-14") {
    if (calendar) {
      for (const [weekType, ranges] of Object.entries(calendar)) {
        for (const [start, end] of ranges) {
          if (iso >= start && iso <= end) return weekType;
        }
      }
    }
    return Math.floor(daysBetween(semesterStart, iso) / 7) % 2 === 0 ? "над чертой" : "под чертой";
  }
  function pickVariant(variants, iso) {
    if (!variants || variants.length === 0) return null;
    if (variants.length === 1) return variants[0];
    const byDate = (a, b) => {
      if (a.from !== b.from) return a.from < b.from ? -1 : 1;
      return Number(Boolean(a.curriculum)) - Number(Boolean(b.curriculum));
    };
    const started = variants.filter((item) => item.from && item.from <= iso).sort(byDate);
    if (started.length) return started[started.length - 1];
    const undated = variants.find((item) => !item.from);
    if (undated) return undated;
    return variants.filter((item) => item.from).sort(byDate)[0] || variants[0];
  }
  function resolveLessons(lessons, iso) {
    const byPair = /* @__PURE__ */ new Map();
    for (const lesson of lessons || []) {
      const bucket = byPair.get(lesson.pair);
      if (bucket) bucket.push(lesson);
      else byPair.set(lesson.pair, [lesson]);
    }
    return [...byPair.entries()].sort((a, b) => a[0] - b[0]).map(([, variants]) => pickVariant(variants, iso));
  }
  function filterByLanguage(lessons, lang) {
    return (lessons || []).filter((lesson) => !lesson.lang || lesson.lang === lang);
  }
  function languagesOf(data, groupName) {
    var _a2, _b;
    const codes = ((_b = (_a2 = data == null ? void 0 : data.groups) == null ? void 0 : _a2[groupName]) == null ? void 0 : _b.languages) || [];
    return codes.map((code) => {
      var _a3;
      return { code, label: ((_a3 = data == null ? void 0 : data.languages) == null ? void 0 : _a3[code]) || code };
    });
  }
  function sessionLessons(group, iso) {
    const items = group && group.sessions || [];
    return items.filter((item) => item.date === iso).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0).map((item, index) => ({
      pair: index + 1,
      subject: item.subject,
      type: item.type || null,
      room: item.room || null,
      teacher: item.teacher || null,
      start: item.start,
      end: item.end,
      from: item.date,
      session: true
    }));
  }
  function curriculumLessons(group, iso) {
    const items = group && group.curriculum || [];
    return items.filter((item) => item.date === iso).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0).map((item) => ({
      pair: item.pair,
      subject: item.subject,
      type: item.type || null,
      room: item.room || null,
      teacher: item.teacher || null,
      subgroup: item.subgroup || null,
      start: item.start,
      end: item.end,
      from: item.date,
      curriculum: true
    }));
  }
  function examLessons(group, iso) {
    const items = group && group.exams || [];
    return items.filter((item) => item.date === iso).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0).map((item) => ({
      exam: true,
      pair: null,
      subject: item.subject,
      type: item.type || "Зачёт",
      room: item.room || null,
      teacher: item.teacher || null,
      start: item.start,
      end: null
    }));
  }
  function minutesOf(hhmm) {
    const [hours, minutes] = String(hhmm || "0:00").split(":").map(Number);
    return (hours || 0) * 60 + (minutes || 0);
  }
  function currentPair(calls, now = /* @__PURE__ */ new Date()) {
    const minutes = now.getHours() * 60 + now.getMinutes();
    return (calls || []).find(
      (item) => minutes >= minutesOf(item.start) && minutes <= minutesOf(item.end)
    ) || null;
  }
  function upcomingPair(calls, now = /* @__PURE__ */ new Date()) {
    const minutes = now.getHours() * 60 + now.getMinutes();
    return (calls || []).find((item) => minutesOf(item.start) > minutes) || null;
  }
  function minutesUntil(hhmm, now = /* @__PURE__ */ new Date()) {
    return minutesOf(hhmm) - (now.getHours() * 60 + now.getMinutes());
  }
  function relativeDayLabel(iso, today = /* @__PURE__ */ new Date()) {
    const todayISO = toISODate(today);
    if (iso === todayISO) return "Сегодня";
    if (iso === toISODate(addDays(today, 1))) return "Завтра";
    if (iso === toISODate(addDays(today, -1))) return "Вчера";
    return DAY_SHORT[isoWeekday(fromISODate(iso))] || "";
  }
  function pluralize(count, one, few, many) {
    const mod10 = count % 10;
    const mod100 = count % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 10 || mod100 >= 20)) return few;
    return many;
  }
  function pairsLabel(count) {
    return `${count} ${pluralize(count, "пара", "пары", "пар")}`;
  }
  function normalizeGroupName(raw) {
    return String(raw || "").toUpperCase().replace(/\s+/g, "").replace(/[—–]/g, "-");
  }
  function findGroup(data, raw) {
    var _a2;
    const name = normalizeGroupName(raw);
    if (!name) return null;
    if ((_a2 = data == null ? void 0 : data.groups) == null ? void 0 : _a2[name]) return name;
    const compact = name.replace(/-/g, "");
    return Object.keys((data == null ? void 0 : data.groups) || {}).find((key) => key.toUpperCase().replace(/-/g, "") === compact) || null;
  }
  function facultyOf(data, groupName) {
    return ((data == null ? void 0 : data.faculties) || []).find((faculty) => faculty.groups.includes(groupName)) || null;
  }
  var EXAM_TYPES = ["Зачёт", "Диф. зачёт", "Защита курсовой", "Консультация"];
  function typeTone(type) {
    if (EXAM_TYPES.includes(type)) return "exam";
    if (type === "Лекция") return "lecture";
    if (type === "Информационный час") return "info";
    return "practice";
  }
  function escapeHtml(value) {
    return String(value != null ? value : "").replace(
      /[&<>"']/g,
      (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]
    );
  }
  var HOUR_MINUTES = 45;
  var SHORT_BREAK_MINUTES = 5;
  function clockOf(total) {
    const h = Math.floor(total / 60) % 24;
    const m = total % 60;
    return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m;
  }
  function formatMinutes(total) {
    const n = Math.max(0, Math.round(total));
    if (n < 60) return `${n} мин`;
    const h = Math.floor(n / 60);
    const m = n % 60;
    return m ? `${h} ч ${m} мин` : `${h} ч`;
  }
  function pairHours(call) {
    const start = minutesOf(call.start);
    const end = minutesOf(call.end);
    if (start + 2 * HOUR_MINUTES + SHORT_BREAK_MINUTES !== end) {
      return [{ n: 1, of: 1, start: call.start, end: call.end, from: start, to: end }];
    }
    const secondStart = start + HOUR_MINUTES + SHORT_BREAK_MINUTES;
    return [
      { n: 1, of: 2, start: call.start, end: clockOf(start + HOUR_MINUTES), from: start, to: start + HOUR_MINUTES },
      { n: 2, of: 2, start: clockOf(secondStart), end: call.end, from: secondStart, to: end }
    ];
  }
  function dayTimeline(calls) {
    const list = calls || [];
    const segments = [];
    list.forEach((call, index) => {
      const hours = pairHours(call);
      hours.forEach((h, k) => {
        segments.push({ kind: "hour", pair: call.pair, n: h.n, of: h.of, start: h.start, end: h.end, from: h.from, to: h.to });
        if (k === 0 && hours.length === 2) {
          segments.push({
            kind: "short",
            pair: call.pair,
            start: h.end,
            end: hours[1].start,
            from: h.to,
            to: hours[1].from
          });
        }
      });
      const next = list[index + 1];
      if (next && minutesOf(next.start) > minutesOf(call.end)) {
        segments.push({
          kind: "gap",
          pair: null,
          start: call.end,
          end: next.start,
          from: minutesOf(call.end),
          to: minutesOf(next.start)
        });
      }
    });
    return segments;
  }
  function timelineNow(segments, now = /* @__PURE__ */ new Date()) {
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
      left: current ? current.to - minutes : 0
    };
  }
  function timelineStatus(now) {
    if (now.beforeStart) return null;
    if (now.afterEnd) return "Занятия окончены";
    const c = now.current;
    if (!c) return null;
    if (c.kind === "hour") {
      const name = c.of === 2 ? `${c.n}-й академический час` : "Пара";
      return `${name} идёт · осталось ${formatMinutes(now.left)}`;
    }
    if (c.kind === "short") return `Перемена ${SHORT_BREAK_MINUTES} мин · осталось ${formatMinutes(now.left)}`;
    return `Перерыв · до следующей пары ${formatMinutes(now.left)}`;
  }
  var LATIN_TO_CYR = { C: "С", A: "А", B: "В", E: "Е", H: "Н", K: "К", M: "М", O: "О", P: "Р", T: "Т", X: "Х", c: "с", a: "а", e: "е", o: "о", p: "р", x: "х", y: "у" };
  var NAME_PATTERN = "([А-ЯЁA-Z][а-яёa-z-]+)\\s+([А-ЯЁA-Z])\\.(?:\\s*([А-ЯЁA-Z])\\.)?";
  function teacherKey(surname, first, second) {
    const raw = `${surname} ${first}${second || ""}`;
    return raw.replace(/[A-Za-z]/g, (ch) => LATIN_TO_CYR[ch] || ch).toLowerCase().replace(/ё/g, "е");
  }
  function teacherParts(raw) {
    const text = String(raw || "");
    const re = new RegExp(NAME_PATTERN, "g");
    const parts = [];
    let last = 0;
    let match;
    while (match = re.exec(text)) {
      if (match.index > last) parts.push({ text: text.slice(last, match.index) });
      parts.push({ text: match[0], key: teacherKey(match[1], match[2], match[3]) });
      last = match.index + match[0].length;
    }
    if (last < text.length) parts.push({ text: text.slice(last) });
    return parts;
  }
  function teacherKeys(raw) {
    const keys = [];
    for (const part of teacherParts(raw)) if (part.key && !keys.includes(part.key)) keys.push(part.key);
    return keys;
  }
  function teacherDay(data, key, iso) {
    var _a2, _b, _c;
    const weekType = resolveWeekType(iso, data == null ? void 0 : data.weekCalendar, (_a2 = data == null ? void 0 : data.meta) == null ? void 0 : _a2.semesterStart);
    const weekday = isoWeekday(fromISODate(iso));
    const found = /* @__PURE__ */ new Map();
    const add = (groupName, lesson) => {
      if (!lesson || !lesson.teacher || !teacherKeys(lesson.teacher).includes(key)) return;
      const id = [lesson.start, lesson.end || "", lesson.subject, lesson.type || "", lesson.room || ""].join("|");
      let item = found.get(id);
      if (!item) {
        item = { start: lesson.start, end: lesson.end || null, pair: lesson.pair || null, subject: lesson.subject, type: lesson.type || null, room: lesson.room || null, lang: lesson.lang || null, exam: Boolean(lesson.exam), groups: [] };
        found.set(id, item);
      }
      if (!item.groups.includes(groupName)) item.groups.push(groupName);
    };
    for (const name of Object.keys((data == null ? void 0 : data.groups) || {})) {
      const group = data.groups[name];
      const regular = weekday === 7 ? [] : ((_c = (_b = group.weeks) == null ? void 0 : _b[weekType]) == null ? void 0 : _c[String(weekday)]) || [];
      const raw = regular.concat(sessionLessons(group, iso), curriculumLessons(group, iso));
      const slots = /* @__PURE__ */ new Map();
      for (const lesson of raw) {
        const slot = `${lesson.pair}|${lesson.lang || ""}|${lesson.subgroup || ""}`;
        if (!slots.has(slot)) slots.set(slot, []);
        slots.get(slot).push(lesson);
      }
      slots.forEach((variants) => add(name, pickVariant(variants, iso)));
      for (const exam of examLessons(group, iso)) add(name, exam);
    }
    const items = [...found.values()];
    items.forEach((item) => item.groups.sort());
    return items.sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : a.subject < b.subject ? -1 : 1);
  }
  function teacherRange(data, key, startISO, days = 7) {
    const out = [];
    for (let i = 0; i < days; i++) {
      const iso = toISODate(addDays(fromISODate(startISO), i));
      out.push({ iso, items: teacherDay(data, key, iso) });
    }
    return out;
  }
  function teacherStatus(todayItems, now = /* @__PURE__ */ new Date()) {
    const current = now.getHours() * 60 + now.getMinutes();
    const live = todayItems.find((item) => !item.exam && item.end && minutesOf(item.start) <= current && current <= minutesOf(item.end));
    if (live) return { kind: "now", item: live };
    const next = todayItems.find((item) => minutesOf(item.start) > current);
    return next ? { kind: "next", item: next } : null;
  }

  // public/layout-v2.js
  var DESIGN_KEY = "unic.design.v1";
  var DESIGNS = ["v2", "classic"];
  var DEFAULT_DESIGN = "v2";
  function normalizeDesign(value) {
    return DESIGNS.includes(value) ? value : DEFAULT_DESIGN;
  }
  function gapKind(minutes) {
    if (minutes >= 60) return "window";
    if (minutes >= 25) return "big";
    return "short";
  }
  function gapLabel(minutes) {
    const kind = gapKind(minutes);
    if (kind === "window") return `Окно ${formatMinutes(minutes)}`;
    if (kind === "big") return `Большой перерыв ${formatMinutes(minutes)}`;
    return `Перерыв ${formatMinutes(minutes)}`;
  }
  function teacherLinks(raw) {
    return teacherParts(raw).map((part) => part.key ? `<button class="teacher-link" type="button" data-teacher="${escapeHtml(part.key)}" data-label="${escapeHtml(part.text)}">${escapeHtml(part.text)}</button>` : escapeHtml(part.text)).join("");
  }
  function itemKicker(item) {
    if (item.exam) return escapeHtml(item.type || "Зачёт");
    const type = item.type ? escapeHtml(item.type) : "Пара";
    return item.pair ? `${type}<span class="l2-pair">${item.pair}-я пара</span>` : type;
  }
  function pairProgress(item, minutes) {
    const hours = pairHours({ start: item.start, end: item.end });
    const current = hours.find((h) => minutes >= h.from && minutes < h.to);
    let label;
    if (current) {
      const left = formatMinutes(current.to - minutes);
      label = current.of === 2 ? `${current.n}-й час · ещё ${left}` : `Ещё ${left}`;
    } else {
      const next = hours.find((h) => h.from > minutes);
      label = next ? `Перемена · ещё ${formatMinutes(next.from - minutes)}` : "Заканчивается";
    }
    return `<div class="l2-progress-label"><span>${escapeHtml(label)}</span><span>до ${escapeHtml(item.end)}</span></div>`;
  }
  function lessonBlock(item, { live, minutes, notes }) {
    const tone = item.exam ? "exam" : typeTone(item.type);
    const room = item.room ? `<span class="l2-room">${escapeHtml(item.room)}</span>` : "";
    const teacher = item.teacher ? `<span class="l2-teacher teacher-names">${teacherLinks(item.teacher)}</span>` : "";
    const extra = item.subgroup ? `<span class="l2-sub">${escapeHtml(item.subgroup)}</span>` : "";
    return `<article class="l2-card${live ? " is-now" : ""}" data-tone="${tone}">
      <div class="l2-kicker">${itemKicker(item)}</div>
      <h3 class="l2-subject">${escapeHtml(item.subject || "Пара")}</h3>
      ${room || teacher || extra ? `<div class="l2-meta">${room}${teacher}${extra}</div>` : ""}
      ${notes ? `<span class="note-chip">${escapeHtml(notes)}</span>` : ""}
      ${live && item.end ? pairProgress(item, minutes) : ""}
    </article>`;
  }
  function timeColumn(start, end, { state: state2 = "", minutes = 0 } = {}) {
    let track = "";
    if (start && end) {
      const hours = pairHours({ start, end });
      const parts = [];
      hours.forEach((h, k) => {
        const fill = state2 === "done" ? 1 : state2 === "now" ? Math.max(0, Math.min(1, (minutes - h.from) / (h.to - h.from))) : 0;
        parts.push(`<i class="t2-hour" style="-webkit-box-flex:${h.to - h.from};flex:${h.to - h.from} 1 0"><b style="height:${(fill * 100).toFixed(1)}%"></b></i>`);
        if (k === 0 && hours.length === 2) parts.push(`<i class="t2-short" style="-webkit-box-flex:${SHORT_BREAK_MINUTES};flex:${SHORT_BREAK_MINUTES} 1 0"></i>`);
      });
      track = `<span class="t2-track" aria-hidden="true">${parts.join("")}</span>`;
    }
    return `<div class="t2${state2 ? ` is-${state2}` : ""}"><b class="t2-start">${escapeHtml(start || "")}</b>${track}${end ? `<span class="t2-end">${escapeHtml(end)}</span>` : ""}</div>`;
  }
  function groupSlots(items) {
    const slots = [];
    items.forEach((item) => {
      const last = slots[slots.length - 1];
      if (last && last.start === item.start) {
        last.items.push(item);
        if (item.end && (!last.end || minutesOf(item.end) > minutesOf(last.end))) last.end = item.end;
      } else {
        slots.push({ start: item.start, end: item.end || "", items: [item] });
      }
    });
    return slots;
  }
  function slotState(slot, isToday, minutes) {
    if (!isToday || slot.items.every((item) => item.exam)) return "";
    const from = minutesOf(slot.start);
    const to = slot.end ? minutesOf(slot.end) : from;
    if (minutes >= to) return "done";
    if (minutes >= from) return "now";
    return "";
  }
  function dayRail(items, { isToday = false, minutes = 0, notesOf = () => "" } = {}) {
    const slots = groupSlots(items);
    const lessons = items.filter((item) => !item.exam);
    const first = slots[0];
    const lastEnd = slots.reduce((acc, slot) => slot.end && (!acc || minutesOf(slot.end) > minutesOf(acc)) ? slot.end : acc, "");
    const states = slots.map((slot) => slotState(slot, isToday, minutes));
    const chips = [];
    if (lessons.length) chips.push(`<span class="d2-chip">${pairsWord(lessons.length)}</span>`);
    if (first && lastEnd) chips.push(`<span class="d2-chip">${escapeHtml(first.start)} — ${escapeHtml(lastEnd)}</span>`);
    const nowIndex = states.indexOf("now");
    if (isToday && nowIndex >= 0) {
      const pair = slots[nowIndex].items[0].pair;
      chips.push(`<span class="d2-chip is-live"><i></i>${pair ? `Сейчас ${pair}-я пара` : "Идёт занятие"}</span>`);
    } else if (isToday && first && minutes < minutesOf(first.start)) {
      chips.push(`<span class="d2-chip is-soon">Начало через ${formatMinutes(minutesOf(first.start) - minutes)}</span>`);
    } else if (isToday && lastEnd && minutes >= minutesOf(lastEnd)) {
      chips.push('<span class="d2-chip is-done">Пары закончились</span>');
    }
    const rows = [];
    if (isToday && first && minutes < minutesOf(first.start) && minutesOf(first.start) - minutes <= 180) {
      rows.push(nextHint(first, minutesOf(first.start) - minutes, "До первой пары"));
    }
    slots.forEach((slot, index) => {
      const st = states[index];
      const cards = slot.items.map((item) => lessonBlock(item, { live: st === "now", minutes, notes: notesOf(item) })).join("");
      rows.push(`<li class="d2-slot${st ? ` is-${st}` : ""}" style="--i:${Math.min(index, 6)}">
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
            rows.push(`<li class="d2-gap is-${gapKind(gap)}${isToday && minutes >= minutesOf(next.start) ? " is-done" : ""}" style="--i:${Math.min(index, 6)}"><span>${escapeHtml(gapLabel(gap))}</span>${gapKind(gap) === "short" ? "" : `<small>${escapeHtml(slot.end)} — ${escapeHtml(next.start)}</small>`}</li>`);
          }
        }
      }
    });
    let end = "";
    if (lastEnd) {
      end = isToday && minutes >= minutesOf(lastEnd) ? "На сегодня всё · хорошего вечера" : `Свободны с ${lastEnd}`;
    }
    return `<div class="d2">
      ${chips.length ? `<div class="d2-summary">${chips.join("")}</div>` : ""}
      <ol class="d2-rail">${rows.join("")}</ol>
      ${end ? `<p class="d2-end">${escapeHtml(end)}</p>` : ""}
    </div>`;
  }
  function pairsWord(count) {
    const m10 = count % 10;
    const m100 = count % 100;
    if (m10 === 1 && m100 !== 11) return `${count} пара`;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return `${count} пары`;
    return `${count} пар`;
  }
  function nextHint(slot, left, title, total = 0) {
    const item = slot.items[0];
    const where = item.room ? ` · ауд. ${item.room}` : "";
    const fill = total ? Math.max(0, Math.min(1, 1 - left / total)) : 0;
    return `<li class="d2-gap is-next">
      <div class="d2-next-head"><span>${escapeHtml(title)}</span><b>через ${escapeHtml(formatMinutes(left))}</b></div>
      ${total ? `<div class="d2-next-bar"><b style="width:${(fill * 100).toFixed(1)}%"></b></div>` : ""}
      <div class="d2-next-what">Далее: <b>${escapeHtml(item.subject || "пара")}</b>${escapeHtml(where)}</div>
    </li>`;
  }
  function examMark(item) {
    return item.type === "Консультация" || item.type === "Защита курсовой" ? "К" : "З";
  }
  function weekStrips(days, { minutes = 0, title = "", sub = "" } = {}) {
    const all = days.reduce((acc, day) => acc.concat(day.items.filter((item) => item.start)), []);
    let from = 9 * 60;
    let to = 18 * 60;
    if (all.length) {
      from = Math.min(from, Math.floor(Math.min(...all.map((item) => minutesOf(item.start))) / 60) * 60);
      to = Math.max(to, Math.ceil(Math.max(...all.map((item) => minutesOf(item.end || item.start) + (item.end ? 0 : 60))) / 60) * 60);
    }
    const span = to - from;
    const pct = (value) => `${((value - from) / span * 100).toFixed(2)}%`;
    const ticks = [];
    for (let h = Math.ceil(from / 60); h * 60 <= to; h += 1) ticks.push(`<i class="w2-tick${h % 2 ? "" : " is-major"}" style="left:${pct(h * 60)}"></i>`);
    const cards = days.map((day, index) => {
      const items = day.items;
      const lessons = items.filter((item) => !item.exam);
      const timed = items.filter((item) => item.start);
      const lastEnd = items.reduce((acc, item) => item.end && item.end > acc ? item.end : acc, "");
      const head = `<div class="w2-head-row">
        <span class="w2-name"><b>${escapeHtml(day.short)}</b><span>${escapeHtml(day.longDate || day.date)}</span>${day.isToday ? '<em class="w2-today">Сегодня</em>' : ""}</span>
        <span class="w2-meta">${items.length ? [lessons.length ? pairsWord(lessons.length) : "", timed.length && lastEnd ? `${escapeHtml(timed[0].start)}–${escapeHtml(lastEnd)}` : ""].filter(Boolean).join(" · ") : "пар нет"}</span>
      </div>`;
      if (!items.length) {
        return `<li class="w2-day is-empty${day.isToday ? " is-today" : ""}" style="--i:${Math.min(index, 6)}">${head}</li>`;
      }
      const segs = timed.map((item) => {
        const a = minutesOf(item.start);
        const b = item.end ? minutesOf(item.end) : a + 60;
        const tone = item.exam ? "exam" : typeTone(item.type);
        return `<i class="w2-seg${day.isToday && b <= minutes ? " is-past" : ""}" data-tone="${tone}" style="left:${pct(a)};width:calc(${pct(b)} - ${pct(a)})"></i>`;
      }).join("");
      const nowLine = day.isToday && minutes > from && minutes < to ? `<span class="w2-now" style="left:${pct(minutes)}"></span>` : "";
      const rows = items.map((item) => {
        const tone = item.exam ? "exam" : typeTone(item.type);
        const done = day.isToday && item.end && minutesOf(item.end) <= minutes;
        const live = day.isToday && item.end && minutesOf(item.start) <= minutes && minutes < minutesOf(item.end);
        const num = item.exam ? examMark(item) : item.pair || "·";
        return `<li class="w2-item${done ? " is-done" : ""}${live ? " is-now" : ""}" data-tone="${tone}">
          <span class="w2-num">${escapeHtml(String(num))}</span>
          <span class="w2-time">${escapeHtml(item.start || "")}</span>
          <span class="w2-subject">${escapeHtml(item.subject || "Пара")}</span>
          ${item.room ? `<span class="w2-room">${escapeHtml(item.room)}</span>` : ""}
        </li>`;
      }).join("");
      const aria = `${day.name}, ${day.longDate || day.date}: ${lessons.length ? pairsWord(lessons.length) : "события сессии"}. Открыть день`;
      return `<li class="w2-day${day.isToday ? " is-today" : ""}${day.isPast ? " is-past" : ""}" style="--i:${Math.min(index, 6)}" data-open-day="${escapeHtml(day.iso)}" role="button" tabindex="0" aria-label="${escapeHtml(aria)}">
        ${head}
        <div class="w2-bar" aria-hidden="true">${ticks.join("")}${segs}${nowLine}</div>
        <ol class="w2-list">${rows}</ol>
      </li>`;
    }).join("");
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
  function callsRail(calls, segments, now) {
    const running = now.current;
    const rows = [];
    calls.forEach((call, index) => {
      const hours = pairHours(call);
      const pairNow = running && running.pair === call.pair && running.kind !== "gap";
      const pairDone = now.minutes >= minutesOf(call.end);
      const hourRows = hours.map((h, k) => {
        const seg = segments.find((x) => x.kind === "hour" && x.pair === call.pair && x.n === h.n);
        const isNow = running === seg;
        const label = h.of === 2 ? `${h.n}-й час` : "Пара";
        const fill = isNow ? Math.max(0, Math.min(1, (now.minutes - h.from) / (h.to - h.from))) : 0;
        const row = `<div class="c2-hour${isNow ? " is-now" : ""}${now.minutes >= h.to ? " is-done" : ""}"><span>${label}</span><b>${escapeHtml(h.start)} — ${escapeHtml(h.end)}</b>${isNow ? `<i class="c2-fill" style="width:${(fill * 100).toFixed(1)}%"></i>` : ""}</div>`;
        const shortSeg = segments.find((x) => x.kind === "short" && x.pair === call.pair);
        const short = k === 0 && hours.length === 2 ? `<div class="c2-short${running === shortSeg ? " is-now" : ""}">перемена ${SHORT_BREAK_MINUTES} мин</div>` : "";
        return row + short;
      }).join("");
      rows.push(`<li class="d2-slot${pairNow ? " is-now" : pairDone ? " is-done" : ""}" style="--i:${Math.min(index, 6)}">
        ${timeColumn(call.start, call.end, { state: pairNow ? "now" : pairDone ? "done" : "", minutes: now.minutes })}
        <div class="d2-cards"><article class="l2-card c2-card${pairNow ? " is-now" : ""}" data-tone="practice">
          <div class="l2-kicker">${call.pair}-я пара${pairNow ? `<span class="l2-pair">до конца ${escapeHtml(formatMinutes(minutesOf(call.end) - now.minutes))}</span>` : ""}</div>
          <div class="c2-hours">${hourRows}</div>
        </article></div>
      </li>`);
      const next = calls[index + 1];
      if (next) {
        const gap = minutesOf(next.start) - minutesOf(call.end);
        const inGap = running && running.kind === "gap" && running.from === minutesOf(call.end);
        if (gap > 0) {
          rows.push(`<li class="d2-gap is-${gapKind(gap)}${inGap ? " is-live" : ""}${now.minutes >= minutesOf(next.start) ? " is-done" : ""}"><span>${escapeHtml(gapLabel(gap))}</span>${inGap ? `<small>до ${next.pair}-й пары ${escapeHtml(formatMinutes(now.left))}</small>` : gapKind(gap) === "short" ? "" : `<small>${escapeHtml(call.end)} — ${escapeHtml(next.start)}</small>`}</li>`);
        }
      }
    });
    const last = calls[calls.length - 1];
    return `<div class="d2 c2"><ol class="d2-rail">${rows.join("")}</ol>${last ? `<p class="d2-end">Окончание занятий в ${escapeHtml(last.end)}</p>` : ""}</div>`;
  }
  var MONTHS_GEN = ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"];
  var MONTHS_SHORT = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
  var MONTHS_NOM = ["Январь", "Февраль", "Март", "Апрель", "Май", "Июнь", "Июль", "Август", "Сентябрь", "Октябрь", "Ноябрь", "Декабрь"];
  var WEEKDAYS_SHORT = ["Вс", "Пн", "Вт", "Ср", "Чт", "Пт", "Сб"];
  function isoParts(iso) {
    const [y, m, d] = String(iso).split("-").map(Number);
    return { y, m, d, weekday: new Date(Date.UTC(y, m - 1, d)).getUTCDay(), day: Date.UTC(y, m - 1, d) / 864e5 };
  }
  function plural(n, one, few, many) {
    const m10 = n % 10;
    const m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  }
  function untilLabel(iso, todayIso) {
    const diff = Math.round(isoParts(iso).day - isoParts(todayIso).day);
    if (diff <= 0) return "Сегодня";
    if (diff === 1) return "Завтра";
    if (diff === 2) return "Послезавтра";
    return `Через ${diff} ${plural(diff, "день", "дня", "дней")}`;
  }
  function courseOf(group) {
    const match = String(group).match(/(\d)/);
    return match ? Number(match[1]) : 0;
  }
  var LOOKALIKE = { a: "а", b: "в", c: "с", e: "е", h: "н", k: "к", m: "м", o: "о", p: "р", t: "т", x: "х", y: "у" };
  function searchKey(value) {
    return String(value || "").toLowerCase().replace(/[\s\-–—_.]+/g, "").replace(/[abcehkmoptxy]/g, (ch) => LOOKALIKE[ch]);
  }
  function groupPicker(groups, { selected = null, query = "" } = {}) {
    const q = searchKey(query);
    const list = q ? groups.filter((group) => searchKey(group).includes(q)) : groups.slice();
    if (!list.length) return `<p class="g2-empty">Группа «${escapeHtml(query.trim())}» не найдена. Проверьте букву и номер, например «П-11».</p>`;
    const byCourse = /* @__PURE__ */ new Map();
    for (const group of list) {
      const course = courseOf(group);
      if (!byCourse.has(course)) byCourse.set(course, []);
      byCourse.get(course).push(group);
    }
    return [...byCourse.keys()].sort((a, b) => a - b).map((course) => {
      const items = byCourse.get(course);
      const chips = items.map((group) => `<button class="g2-chip${group === selected ? " is-active" : ""}" data-group="${escapeHtml(group)}" type="button" aria-pressed="${group === selected}">${escapeHtml(group)}</button>`).join("");
      return `<section class="g2-course"><h3 class="g2-course-title"><b>${course ? `${course} курс` : "Другие"}</b><span>${items.length}</span></h3><div class="g2-grid">${chips}</div></section>`;
    }).join("");
  }
  function calendarMarks(pairs, exams = 0) {
    if (!pairs && !exams) return "";
    const bars = Math.min(pairs, 4);
    let html = "";
    for (let i = 0; i < bars; i += 1) html += "<i></i>";
    if (exams) html += '<i class="is-exam"></i>';
    return `<span class="cal2-marks" aria-hidden="true">${html}</span>`;
  }
  function teacherDays(days, { today = "", minutes = 0, status = null } = {}) {
    const chip = status ? `<div class="d2-summary tv2-summary"><span class="d2-chip${status.kind === "now" ? " is-live" : status.kind === "next" ? " is-soon" : ""}">${status.kind === "now" ? "<i></i>" : ""}${escapeHtml(status.text)}</span></div>` : "";
    const filled = days.filter((day) => day.items.length);
    if (!filled.length) return `${chip}<p class="g2-empty">В ближайшие 7 дней пар в расписании не найдено.</p>`;
    const cards = filled.map((day, index) => {
      const isToday = day.iso === today;
      const lastEnd = day.items.reduce((acc, item) => item.end && item.end > acc ? item.end : acc, "");
      const rows = day.items.map((item) => {
        const done = isToday && item.end && minutesOf(item.end) <= minutes;
        const live = isToday && item.end && minutesOf(item.start) <= minutes && minutes < minutesOf(item.end);
        return `<li class="tv2-item${done ? " is-done" : ""}${live ? " is-now" : ""}" data-tone="${typeTone(item.type)}">
          <span class="tv2-time"><b>${escapeHtml(item.start || "")}</b>${item.end ? `<span>${escapeHtml(item.end)}</span>` : ""}</span>
          <span class="tv2-main"><b>${escapeHtml(item.subject || "Пара")}</b>${item.meta ? `<span>${escapeHtml(item.meta)}</span>` : ""}</span>
          ${item.room ? `<span class="w2-room">${escapeHtml(item.room)}</span>` : ""}
        </li>`;
      }).join("");
      return `<li class="w2-day tv2-day${isToday ? " is-today" : ""}" style="--i:${Math.min(index, 6)}">
        <div class="w2-head-row">
          <span class="w2-name"><b>${escapeHtml(day.label)}</b><span>${escapeHtml(day.date)}</span></span>
          <span class="w2-meta">${pairsWord(day.items.length)}${lastEnd ? ` · ${escapeHtml(day.items[0].start)}–${escapeHtml(lastEnd)}` : ""}</span>
        </div>
        <ol class="tv2-list">${rows}</ol>
      </li>`;
    }).join("");
    return `${chip}<ol class="w2-days tv2-days">${cards}</ol>`;
  }
  function examKind(item) {
    if (item.type === "Консультация") return "consult";
    if (item.type === "Защита курсовой") return "defence";
    return "exam";
  }
  function examsList(items, { today = "" } = {}) {
    let month = "";
    let prevDate = "";
    let html = "";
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
        if (month) html += "</ol></section>";
        month = key;
        prevDate = "";
        html += `<section class="x2-month"><h3 class="x2-month-title"><b>${MONTHS_NOM[p.m - 1]} ${p.y}</b><span>${counts[key]} ${plural(counts[key], "событие", "события", "событий")}</span></h3><ol class="x2-list">`;
      }
      const same = item.date === prevDate;
      prevDate = item.date;
      const meta = [
        item.start ? `<span class="x2-at"><svg class="icon icon-sm"><use href="#i-clock"/></svg>${escapeHtml(item.start)}</span>` : "",
        item.room ? `<span class="x2-at"><svg class="icon icon-sm"><use href="#i-pin"/></svg>${escapeHtml(item.room)}</span>` : "",
        item.teacher ? `<span class="x2-at x2-teacher"><svg class="icon icon-sm"><use href="#i-teacher"/></svg><span>${teacherLinks(item.teacher)}</span></span>` : ""
      ].join("");
      html += `<li class="x2-item${index === 0 ? " is-next" : ""}${same ? " is-same-day" : ""}" data-kind="${examKind(item)}" style="--i:${Math.min(index, 8)}">
        <span class="x2-date"${same ? ' aria-hidden="true"' : ""} aria-label="${p.d} ${MONTHS_GEN[p.m - 1]}"><b>${p.d}</b><span>${MONTHS_SHORT[p.m - 1]}</span><em>${WEEKDAYS_SHORT[p.weekday]}</em></span>
        <span class="x2-body">
          <span class="x2-top"><span class="x2-type">${escapeHtml(item.type || "Зачёт")}</span><span class="x2-until">${escapeHtml(untilLabel(item.date, today))}</span></span>
          <b class="x2-subject">${escapeHtml(item.subject || "Событие сессии")}</b>
          <span class="x2-meta">${meta}</span>
        </span>
      </li>`;
    });
    if (month) html += "</ol></section>";
    return `<div class="x2">${html}</div>`;
  }

  // public/app.js
  var DATA_URL = "/data/schedule.json";
  var observedMinskDate = toISODate(minskNow());
  setInterval(() => {
    const now = minskNow();
    const today = toISODate(now);
    if (today !== observedMinskDate) {
      observedMinskDate = today;
      if (state.followToday) state.date = today;
      renderAll();
    }
    if (state.screen === "calls") renderCalls({ quiet: true });
    if (state.screen === "schedule" && isV2()) {
      renderSchedule({ quiet: true });
    } else if (state.screen === "schedule") {
      renderLiveCard({ quiet: true });
      refreshLessonTimeStates(now);
      if (state.view === "day" && state.dayTimelineSource) {
        renderDayTimeline(state.dayTimelineSource.lessons, state.dayTimelineSource.iso, { quiet: true });
      }
    }
  }, 3e4);
  var CACHE_KEY = "bteu.data.v2";
  var GROUP_KEY = "bteu.group";
  var LANG_KEY = "bteu.lang";
  var PENDING_KEY = "bteu.sync";
  var memoryStore = {};
  var store = {
    get(key) {
      try {
        const value = localStorage.getItem(key);
        if (value !== null) return value;
      } catch (error) {
      }
      return Object.prototype.hasOwnProperty.call(memoryStore, key) ? memoryStore[key] : null;
    },
    set(key, value) {
      memoryStore[key] = value;
      try {
        localStorage.setItem(key, value);
      } catch (error) {
      }
    },
    remove(key) {
      delete memoryStore[key];
      try {
        localStorage.removeItem(key);
      } catch (error) {
      }
    }
  };
  function cloudStorage() {
    try {
      const cloud = tg && tg.CloudStorage;
      if (!cloud || !cloud.getItems) return null;
      if (tg.isVersionAtLeast && !tg.isVersionAtLeast("6.9")) return null;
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
      if (value) cloud.setItem(key, value, () => {
      });
      else cloud.removeItem(key, () => {
      });
    } catch (error) {
    }
  }
  function serverSettings() {
    if (!initData) return Promise.resolve(null);
    return fetchJson("/api/me/settings", { headers: { [INIT_DATA_HEADER]: initData } }, 3500).then((result) => result.ok && result.data ? result.data : null).catch(() => null);
  }
  async function restoreSettings() {
    const [server, cloud] = await Promise.all([serverSettings(), cloudRead()]);
    if (server && server.group) return { group: server.group, lang: server.lang || null };
    if (cloud && cloud[GROUP_KEY]) return { group: cloud[GROUP_KEY], lang: cloud[LANG_KEY] || null };
    return null;
  }
  var INIT_DATA_HEADER = "X-Telegram-Init-Data";
  var _a;
  var tg = (_a = window.Telegram) == null ? void 0 : _a.WebApp;
  function readInitData() {
    if (tg == null ? void 0 : tg.initData) return tg.initData;
    try {
      const fromHash = new URLSearchParams(location.hash.replace(/^#/, "")).get("tgWebAppData");
      if (fromHash) return fromHash;
      const stored = JSON.parse(sessionStorage.getItem("__telegram__initParams") || "{}");
      return stored.tgWebAppData || "";
    } catch (error) {
      return "";
    }
  }
  var initData = readInitData();
  var state = {
    data: null,
    group: null,
    lang: null,
    date: toISODate(minskNow()),
    followToday: true,
    swapDir: null,
    offline: false,
    view: "day",
    screen: null,
    picker: { faculty: null, group: null, lang: null, query: "" },
    error: null,
    sending: false,
    feedbackTopic: "schedule",
    wantReply: false,
    dayTimelineSource: null,
    design: "v2"
  };
  function isV2() {
    return state.design === "v2";
  }
  function applyDesign(value) {
    state.design = normalizeDesign(value);
    document.documentElement.setAttribute("data-design", state.design);
    document.querySelectorAll("[data-design-mode]").forEach((button) => {
      const active = button.dataset.designMode === state.design;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }
  var el = (id) => document.getElementById(id);
  var dom = {
    dataWarning: el("dataWarning"),
    screens: {
      gate: el("screen-gate"),
      picker: el("screen-picker"),
      schedule: el("screen-schedule"),
      calls: el("screen-calls"),
      exams: el("screen-exams"),
      profile: el("screen-profile"),
      feedback: el("screen-feedback")
    },
    tabbar: el("tabbar"),
    facultyGrid: el("facultyGrid"),
    groupGrid: el("groupGrid"),
    groupSearch: el("groupSearch"),
    groupHint: el("groupHint"),
    langBlock: el("langBlock"),
    langGrid: el("langGrid"),
    pickerConfirm: el("pickerConfirm"),
    pickerSemester: el("pickerSemester"),
    groupPill: el("groupPill"),
    groupPillText: el("groupPillText"),
    viewSwitch: el("viewSwitch"),
    dateNav: el("dateNav"),
    dateMain: el("dateMain"),
    dateSub: el("dateSub"),
    datePickerBackdrop: el("datePickerBackdrop"),
    datePickerMonth: el("datePickerMonth"),
    datePickerGrid: el("datePickerGrid"),
    datePickerSelected: el("datePickerSelected"),
    datePickerConfirm: el("datePickerConfirm"),
    dateTitle: el("dateTitle"),
    quickRow: el("quickRow"),
    liveCard: el("liveCard"),
    scheduleBody: el("scheduleBody"),
    callsBody: el("callsBody"),
    examsBody: el("examsBody"),
    examsSub: el("examsSub"),
    viewSwitchThumb: el("viewSwitchThumb"),
    profileGroupSub: el("profileGroupSub"),
    profileLangSub: el("profileLangSub"),
    profileWeekSub: el("profileWeekSub"),
    faqPanel: el("faqPanel"),
    footerNote: el("footerNote"),
    feedbackTopicGrid: el("topicGrid"),
    feedbackText: el("feedbackText"),
    feedbackCounter: el("feedbackCounter"),
    feedbackReplySwitch: el("feedbackReplySwitch"),
    feedbackContactWrap: el("feedbackContactWrap"),
    feedbackContact: el("feedbackContact"),
    feedbackSend: el("feedbackSend"),
    feedbackStatus: el("feedbackStatus"),
    homeScreenSub: el("homeScreenSub"),
    tabbarGlider: el("tabbarGlider"),
    sheetBackdrop: el("sheetBackdrop"),
    teacherBackdrop: el("teacherBackdrop"),
    teacherTitle: el("teacherTitle"),
    teacherBody: el("teacherBody")
  };
  var FAQ = [
    {
      q: "Что означают «над чертой» и «под чертой»?",
      a: "Учебные недели в БТЭУ ПК чередуются. Одну неделю пары идут по верхней строке стабильного расписания, следующую — по нижней. Приложение само определяет тип недели по дате, поэтому переключать ничего не нужно."
    },
    {
      q: "Почему на одну пару иногда две разные дисциплины?",
      a: "В стабильном расписании встречаются замены с даты: например, «с 12.11.26» вместо прежнего предмета. Мы показываем только тот вариант, который действует на выбранную дату, и помечаем его отметкой «с …»."
    },
    {
      q: "Откуда берутся данные?",
      a: "Источник — файлы стабильного расписания с bteu.by для двух факультетов: ФЭУ и ФКИФ. Файл формируется при ручной пересборке проекта; дата его формирования указана внизу экрана. Автоматическое ежедневное обновление пока не настроено."
    },
    {
      q: "Расписание не совпадает с сайтом",
      a: "Деканат может менять расписание в течение семестра: переносы и замены появляются раньше, чем обновляется стабильное расписание. Всегда сверяйтесь с объявлениями кафедры или сайтом bteu.by."
    }
  ];
  function haptic(style = "light") {
    var _a2, _b;
    try {
      (_b = (_a2 = tg == null ? void 0 : tg.HapticFeedback) == null ? void 0 : _a2.impactOccurred) == null ? void 0 : _b.call(_a2, style);
    } catch (e) {
    }
  }
  function hapticResult(type = "success") {
    var _a2, _b;
    try {
      (_b = (_a2 = tg == null ? void 0 : tg.HapticFeedback) == null ? void 0 : _a2.notificationOccurred) == null ? void 0 : _b.call(_a2, type);
    } catch (e) {
    }
  }
  function initTelegram() {
    var _a2, _b, _c, _d;
    if (!tg) return;
    try {
      tg.ready();
      tg.expand();
      (_a2 = tg.setHeaderColor) == null ? void 0 : _a2.call(tg, "#070A14");
      (_b = tg.setBackgroundColor) == null ? void 0 : _b.call(tg, "#070A14");
      (_c = tg.disableVerticalSwipes) == null ? void 0 : _c.call(tg);
      (_d = tg.BackButton) == null ? void 0 : _d.onClick(() => {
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
        if ((state.screen === "picker" || state.screen === "feedback") && state.group) {
          showScreen("schedule");
        }
      });
      syncTelegramBackButton();
    } catch (error) {
      console.warn("Telegram WebApp недоступен", error);
    }
  }
  var FETCH_TIMEOUT_MS = 2e4;
  var FETCH_ATTEMPTS = 3;
  var lastDataError = null;
  async function fetchJson(url, options = {}, timeout = FETCH_TIMEOUT_MS) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer;
    const timeoutPromise = new Promise((resolve, reject) => {
      timer = setTimeout(() => {
        if (controller) controller.abort();
        reject(new Error("timeout"));
      }, timeout);
    });
    try {
      const request = (async () => {
        const response = await fetch(url, controller ? __spreadProps(__spreadValues({}, options), { signal: controller.signal }) : options);
        let data = null;
        let diag = "";
        const buffer = await response.arrayBuffer();
        const bytes = new Uint8Array(buffer);
        let text;
        if (bytes[0] === 31 && bytes[1] === 139 && typeof DecompressionStream === "function") {
          text = await new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream("gzip"))).text();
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
  function markReady() {
    window.__bteuReady = true;
    const boot2 = document.getElementById("boot");
    if (boot2) boot2.style.display = "none";
  }
  function fatal(error) {
    console.error("Сбой запуска", error);
    const code = String(error && error.message || error).slice(0, 120);
    try {
      showScreen("gate");
      renderGate("data_unavailable");
      el("gateHint").textContent += ` (код: ${code})`;
      markReady();
    } catch (inner) {
      if (window.__bteuFail) window.__bteuFail("Не удалось запустить приложение", "Закройте мини-приложение и откройте его заново.", code);
    }
  }
  async function loadData() {
    if (!initData) {
      state.error = null;
      renderAll();
      return;
    }
    const cached = readCache();
    state.offline = false;
    if (cached) {
      state.data = cached;
      renderAll();
      markReady();
    } else {
      renderSkeletons();
    }
    for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
      try {
        const { status, ok, data, diag } = await fetchJson(DATA_URL, {
          // данные отдаются только по подписи Telegram - без неё Worker вернёт 401
          headers: { [INIT_DATA_HEADER]: initData }
        });
        if (status === 401) {
          state.data = null;
          state.offline = false;
          state.error = data && data.reason || "unauthorized";
          showScreen("gate");
          renderGate(state.error);
          markReady();
          return;
        }
        if (!ok || !data || !data.groups || !data.faculties) throw new Error(`HTTP ${status}${diag || ""}`);
        const changed = !cached || (cached.meta && cached.meta.updated_at) !== (data.meta && data.meta.updated_at);
        const wasOffline = state.offline;
        state.data = data;
        state.offline = false;
        state.error = null;
        if (changed) writeCache(data);
        if (changed || wasOffline) renderAll();
        return;
      } catch (error) {
        lastDataError = error && error.message ? error.message : "network";
        console.warn(`Не удалось загрузить расписание (попытка ${attempt} из ${FETCH_ATTEMPTS})`, error);
        if (attempt < FETCH_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      }
    }
    if (cached) {
      state.offline = true;
      renderAll();
    } else {
      state.error = "data_unavailable";
    }
  }
  function readCache() {
    try {
      const raw = localStorage.getItem(CACHE_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch (e) {
      return null;
    }
  }
  function writeCache(data) {
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify(data));
    } catch (e) {
    }
  }
  var TAB_BY_SCREEN = { schedule: 0, calls: 1, exams: 2, profile: 3 };
  var TAB_SCREENS = ["schedule", "calls", "exams", "profile"];
  var overlayTimers = /* @__PURE__ */ new Map();
  function isOverlayOpen(node) {
    return Boolean(node) && !node.hidden && !node.classList.contains("is-closing");
  }
  function showOverlay(node) {
    if (overlayTimers.has(node)) {
      clearTimeout(overlayTimers.get(node));
      overlayTimers.delete(node);
    }
    node.classList.remove("is-closing");
    node.hidden = false;
  }
  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }
  function hideOverlay(node) {
    if (!isOverlayOpen(node)) return;
    if (prefersReducedMotion()) {
      node.hidden = true;
      return;
    }
    node.classList.add("is-closing");
    overlayTimers.set(node, setTimeout(() => {
      overlayTimers.delete(node);
      node.classList.remove("is-closing");
      node.hidden = true;
    }, 200));
  }
  function syncTelegramBackButton() {
    if (!(tg == null ? void 0 : tg.BackButton)) return;
    const overlayOpen = dom.datePickerBackdrop && isOverlayOpen(dom.datePickerBackdrop) || dom.teacherBackdrop && isOverlayOpen(dom.teacherBackdrop) || dom.sheetBackdrop && isOverlayOpen(dom.sheetBackdrop);
    const nestedScreen = state.group && (state.screen === "picker" || state.screen === "feedback");
    if (overlayOpen || nestedScreen) tg.BackButton.show();
    else tg.BackButton.hide();
  }
  function showScreen(name) {
    var _a2;
    const previous = state.screen;
    state.screen = name;
    if (staleScreens.has(name)) renderLazyScreen(name);
    const fromIndex = TAB_SCREENS.indexOf(previous);
    const toIndex = TAB_SCREENS.indexOf(name);
    for (const [key, node] of Object.entries(dom.screens)) {
      if (!node) continue;
      const isTarget = key === name;
      if (isTarget) node.querySelectorAll(".is-quiet").forEach((box) => box.classList.remove("is-quiet"));
      if (isTarget && previous !== name && dom.scheduleBody) delete dom.scheduleBody.dataset.dir;
      node.hidden = !isTarget;
      if (!isTarget) {
        node.classList.remove("enter-left", "enter-right", "enter-up");
        continue;
      }
      if (previous && previous !== name) {
        let animation = "enter-up";
        if (fromIndex !== -1 && toIndex !== -1) {
          animation = toIndex > fromIndex ? "enter-right" : "enter-left";
        }
        node.classList.remove("enter-left", "enter-right", "enter-up");
        void node.offsetWidth;
        node.classList.add(animation);
      } else if (!previous) {
        node.classList.add("enter-up");
      }
    }
    const items = ((_a2 = dom.tabbar) == null ? void 0 : _a2.querySelectorAll(".tabbar-item")) || [];
    items.forEach((item, index) => {
      const active = index === TAB_BY_SCREEN[name];
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    moveGlider(TAB_BY_SCREEN[name]);
    if (name === "schedule") moveViewThumb();
    const fullScreen = name === "picker" || name === "gate" || name === "feedback";
    if (dom.tabbar) dom.tabbar.hidden = fullScreen && !state.group;
    syncTelegramBackButton();
    window.scrollTo(0, 0);
  }
  function moveGlider(index) {
    if (!dom.tabbarGlider || !dom.tabbar) return;
    const items = dom.tabbar.querySelectorAll(".tabbar-item");
    const item = items[index];
    if (!item || dom.tabbar.hidden) {
      dom.tabbarGlider.classList.add("is-hidden");
      return;
    }
    dom.tabbarGlider.classList.remove("is-hidden");
    dom.tabbarGlider.style.width = `${item.offsetWidth}px`;
    dom.tabbarGlider.style.transform = `translateX(${item.offsetLeft}px)`;
    if (!dom.tabbarGlider.classList.contains("is-ready")) {
      void dom.tabbarGlider.offsetWidth;
      dom.tabbarGlider.classList.add("is-ready");
    }
  }
  function moveViewThumb() {
    const thumb = dom.viewSwitchThumb;
    if (!thumb || !dom.viewSwitch) return;
    const active = dom.viewSwitch.querySelector(".segmented-item.is-active");
    if (!active || !active.offsetWidth) return;
    thumb.style.width = `${active.offsetWidth}px`;
    thumb.style.transform = `translateX(${active.offsetLeft}px)`;
    if (!dom.viewSwitch.classList.contains("has-thumb")) {
      dom.viewSwitch.classList.add("has-thumb");
      void thumb.offsetWidth;
      thumb.classList.add("is-ready");
    }
  }
  function persistSettings() {
    if (state.group) {
      store.set(GROUP_KEY, state.group);
      cloudWrite(GROUP_KEY, state.group);
    }
    if (state.lang) store.set(LANG_KEY, state.lang);
    else store.remove(LANG_KEY);
    cloudWrite(LANG_KEY, state.lang || "");
  }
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
    showScreen("schedule");
  }
  function syncSettingsToBot() {
    if (!initData || !state.group) return Promise.resolve(false);
    store.set(PENDING_KEY, "1");
    return fetchJson(
      "/api/me/settings",
      {
        method: "POST",
        headers: { "content-type": "application/json", [INIT_DATA_HEADER]: initData },
        body: JSON.stringify({ group: state.group, lang: state.lang })
      },
      8e3
    ).then((result) => {
      if (result.ok || result.status >= 400 && result.status < 500 && result.status !== 401) store.remove(PENDING_KEY);
      return result.ok;
    }).catch(() => false);
  }
  function groupData(name) {
    var _a2, _b;
    return ((_b = (_a2 = state.data) == null ? void 0 : _a2.groups) == null ? void 0 : _b[name]) || null;
  }
  function dayData(iso) {
    var _a2, _b, _c;
    const group = groupData(state.group);
    if (!group) return { group: null, weekType: null, weekday: 0, raw: [], lessons: [], cancelled: [], exams: [] };
    const weekType = resolveWeekType(iso, state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart);
    const weekday = isoWeekday(fromISODate(iso));
    const all = weekday === 7 ? [] : ((_c = (_b = group.weeks) == null ? void 0 : _b[weekType]) == null ? void 0 : _c[String(weekday)]) || [];
    const raw = filterByLanguage(all, state.lang).concat(
      sessionLessons(group, iso),
      curriculumLessons(group, iso)
    );
    return { group, weekType, weekday, raw, lessons: resolveLessons(raw, iso), cancelled: [], exams: examLessons(group, iso) };
  }
  function variantCount(raw, pair) {
    const seen = new Set(
      raw.filter((lesson) => lesson.pair === pair).map((lesson) => `${lesson.subject}|${lesson.room || ""}|${lesson.teacher || ""}`)
    );
    return seen.size;
  }
  function langLabel(code) {
    var _a2, _b;
    if (!code) return null;
    return ((_b = (_a2 = state.data) == null ? void 0 : _a2.languages) == null ? void 0 : _b[code]) || code;
  }
  function ordinal(number) {
    return `${number}-я`;
  }
  function renderAll() {
    if (dom.dataWarning) {
      dom.dataWarning.hidden = !state.offline;
      dom.dataWarning.textContent = state.offline ? "Нет соединения с сервером. Показана сохранённая версия расписания." : "";
    }
    document.querySelectorAll(".dns-warning").forEach((node) => {
      node.hidden = !state.offline;
    });
    if (!state.data) return;
    renderHeader();
    renderSchedule();
    LAZY_SCREENS.forEach((name) => {
      if (!state.screen || state.screen === name) renderLazyScreen(name);
      else staleScreens.add(name);
    });
    scheduleIdleRender();
  }
  var LAZY_SCREENS = ["picker", "calls", "exams", "profile"];
  var staleScreens = /* @__PURE__ */ new Set();
  var idleRenderPending = false;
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
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 3e3 });
    else setTimeout(run, 400);
  }
  function renderLazyScreen(name) {
    staleScreens.delete(name);
    if (name === "picker") renderPicker();
    else if (name === "calls") renderCalls();
    else if (name === "exams") renderExams();
    else if (name === "profile") renderProfile();
  }
  function renderSkeletons() {
    dom.scheduleBody.innerHTML = Array.from({ length: 4 }).map(() => '<div class="skeleton"></div>').join("");
  }
  function renderPicker() {
    var _a2;
    const data = state.data;
    if (!data) return;
    dom.pickerSemester.textContent = ((_a2 = data.meta) == null ? void 0 : _a2.semester) || "Расписание";
    dom.facultyGrid.innerHTML = data.faculties.map(
      (faculty) => `
          <button class="faculty-card${state.picker.faculty === faculty.code ? " is-active" : ""}"
              data-faculty="${escapeHtml(faculty.code)}" type="button"
              aria-pressed="${state.picker.faculty === faculty.code}">
        <span class="faculty-code">${escapeHtml(faculty.short)}</span>
        <span class="faculty-name">${escapeHtml(faculty.name)}</span>
      </button>`
    ).join("");
    renderGroupGrid();
  }
  function renderGroupGrid() {
    const data = state.data;
    const faculty = data == null ? void 0 : data.faculties.find((item) => item.code === state.picker.faculty);
    if (!faculty) {
      dom.groupGrid.innerHTML = '<p class="grid-empty">Сначала выберите факультет</p>';
      if (dom.groupSearch) dom.groupSearch.closest(".g2-search").hidden = true;
      dom.groupHint.textContent = "Всего два факультета: ФЭУ и ФКИФ";
      dom.langBlock.hidden = true;
      dom.pickerConfirm.disabled = true;
      return;
    }
    if (dom.groupSearch) dom.groupSearch.closest(".g2-search").hidden = false;
    dom.groupGrid.innerHTML = isV2() ? groupPicker(faculty.groups, { selected: state.picker.group, query: state.picker.query || "" }) : faculty.groups.map(
      (group) => `
      <button class="chip${state.picker.group === group ? " is-active" : ""}"
              data-group="${escapeHtml(group)}" type="button">
        ${escapeHtml(group)}
        <span class="chip-note">${courseLabel(group)}</span>
      </button>`
    ).join("");
    const note = `${faculty.short} · ${faculty.groups.length} ${faculty.groups.length === 1 ? "группа" : "групп"}`;
    dom.groupHint.textContent = isV2() ? `${note}` : `${note} — выберите группу ниже`;
    dom.pickerConfirm.disabled = !state.picker.group;
    renderLanguageBlock();
  }
  function renderLanguageBlock() {
    const options = state.picker.group ? languagesOf(state.data, state.picker.group) : [];
    if (!options.length) {
      dom.langBlock.hidden = true;
      return;
    }
    dom.langBlock.hidden = false;
    const chips = [
      { code: null, label: "Не изучаю" },
      ...options.map((option) => ({ code: option.code, label: option.label }))
    ];
    dom.langGrid.innerHTML = chips.map(
      (chip) => {
        var _a2;
        return `
      <button class="chip${(state.picker.lang || null) === chip.code ? " is-active" : ""}"
              data-lang="${(_a2 = chip.code) != null ? _a2 : ""}" type="button">
        ${escapeHtml(chip.label)}
      </button>`;
      }
    ).join("");
  }
  function courseLabel(group) {
    const match = group.match(/(\d)/);
    return match ? `${match[1]} курс` : "";
  }
  function renderHeader() {
    var _a2;
    const name = state.group;
    dom.groupPillText.textContent = name || "Выбрать группу";
    const faculty = name ? facultyOf(state.data, name) : null;
    const language = langLabel(state.lang);
    dom.profileGroupSub.textContent = name ? `${name} · ${(faculty == null ? void 0 : faculty.short) || ""} · ${courseLabel(name)}` : "не выбрана";
    dom.profileLangSub.textContent = language ? language : languagesOf(state.data, name || "").length ? "не выбран — потоки скрыты" : "у группы нет отдельных потоков";
    const date = fromISODate(state.date);
    dom.dateMain.textContent = `${date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" })}`;
    const info = dayData(state.date);
    const sessionGroup = Boolean(info.group && info.group.form === "заочная");
    const weekBit = state.view === "day" && info.weekType && !sessionGroup ? ` · <span class="week-badge"><span class="week-dot" data-week="${escapeHtml(info.weekType)}"></span>${escapeHtml(info.weekType)}</span>` : sessionGroup && state.view === "day" ? ' · <span class="week-badge">сессия</span>' : "";
    const langBit = langLabel(state.lang) ? ` · ${escapeHtml(langLabel(state.lang))}` : "";
    dom.dateSub.innerHTML = `${escapeHtml(DAY_NAMES[info.weekday] || "")}${weekBit}${langBit}`;
    dom.dateNav.hidden = state.view !== "day";
    dom.quickRow.hidden = state.view !== "day";
    const todayDate = minskNow();
    const today = toISODate(todayDate);
    const tomorrow = toISODate(addDays(fromISODate(today), 1));
    dom.quickRow.querySelectorAll(".quick-chip[data-quick]").forEach((chip) => {
      const target = chip.dataset.quick === "today" ? today : tomorrow;
      chip.classList.toggle("is-active", state.date === target);
    });
    dom.viewSwitch.querySelectorAll(".segmented-item").forEach((item) => {
      const active = item.dataset.view === state.view;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-selected", String(active));
      item.tabIndex = active ? 0 : -1;
    });
    moveViewThumb();
    const startOfWeek = addDays(fromISODate(state.date), 1 - isoWeekday(fromISODate(state.date)));
    dom.profileWeekSub.textContent = `Пн — Сб · неделя ${resolveWeekType(toISODate(startOfWeek), state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart)}`;
  }
  function renderLiveCard({ quiet = false } = {}) {
    dom.liveCard.classList.toggle("is-quiet", quiet);
    if (!state.data || state.view !== "day" || state.date !== toISODate(minskNow())) {
      dom.liveCard.innerHTML = "";
      return;
    }
    const now = minskNow();
    const calls = state.data.calls || [];
    const info = dayData(state.date);
    const has = (pair) => info.lessons.some((lesson) => lesson.pair === pair);
    const running = currentPair(calls, now);
    const next = upcomingPair(calls, now);
    let title = "";
    let sub = "";
    let color = "";
    if (running && has(running.pair)) {
      const lesson = info.lessons.find((item) => item.pair === running.pair);
      title = `Сейчас идёт ${ordinal(running.pair)} пара`;
      sub = `${lesson.subject}${lesson.room ? ` · ауд. ${lesson.room}` : ""}`;
    } else if (next && minutesUntil(next.start, now) <= 60 && has(next.pair)) {
      const lesson = info.lessons.find((item) => item.pair === next.pair);
      title = `Следующая пара через ${minutesUntil(next.start, now)} мин`;
      sub = `${ordinal(next.pair)} пара в ${next.start} · ${lesson.subject}`;
      color = ' style="background:var(--gold);animation:none"';
    }
    if (!title) {
      dom.liveCard.innerHTML = "";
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
  function teacherMeta(raw) {
    return teacherParts(raw).map((part) => part.key ? `<button class="teacher-link" type="button" data-teacher="${escapeHtml(part.key)}" data-label="${escapeHtml(part.text)}">${escapeHtml(part.text)}</button>` : escapeHtml(part.text)).join("");
  }
  function lessonCard(lesson, index, variants = 0, dateISO = state.date) {
    const now = minskNow();
    const isToday = dateISO === toISODate(now);
    const minutes = now.getHours() * 60 + now.getMinutes();
    const toMinutes = (value) => {
      const [h, m] = String(value).split(":").map(Number);
      return h * 60 + m;
    };
    const isNow = !lesson.exam && isToday && minutes >= toMinutes(lesson.start) && minutes <= toMinutes(lesson.end);
    const isPassed = !lesson.exam && isToday && minutes > toMinutes(lesson.end);
    const numberLabel = lesson.exam ? lesson.type === "Консультация" || lesson.type === "Защита курсовой" ? "К" : "З" : lesson.pair;
    const timeLabel = lesson.end ? `<b>${escapeHtml(lesson.start)}</b> — ${escapeHtml(lesson.end)}` : `<b>${escapeHtml(lesson.start)}</b>`;
    const badgeText = lesson.type;
    const tone = typeTone(lesson.type);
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
    if (lesson.lang) notes.push(langLabel(lesson.lang) || "языковой поток");
    if (lesson.curriculum) notes.push("по учебному плану");
    return `
    <article class="lesson${isNow ? " is-now" : ""}${isPassed ? " is-passed" : ""}"
      data-date="${escapeHtml(dateISO)}" data-start="${escapeHtml(lesson.start || "")}" data-end="${escapeHtml(lesson.end || "")}" style="--i:${index}">
      <div class="lesson-num" data-tone="${tone}">${numberLabel}</div>
      <div class="lesson-body">
        <div class="lesson-top">
          <span class="lesson-time">${timeLabel}</span>
          ${badgeText ? `<span class="badge" data-tone="${tone}">${escapeHtml(badgeText)}</span>` : ""}
        </div>
        <div class="lesson-subject">${escapeHtml(lesson.subject || "Пара")}</div>
        ${meta.length ? `<div class="lesson-meta">${meta.join("")}</div>` : ""}
        ${notes.length ? `<span class="note-chip">${escapeHtml(notes.join(" · "))}</span>` : ""}

      </div>
    </article>`;
  }
  function refreshLessonTimeStates(now = minskNow()) {
    if (!dom.scheduleBody) return;
    const today = toISODate(now);
    const minutes = now.getHours() * 60 + now.getMinutes();
    dom.scheduleBody.querySelectorAll(".lesson[data-date][data-start][data-end]").forEach((card) => {
      const isToday = card.dataset.date === today;
      const start = card.dataset.start.split(":").map(Number);
      const end = card.dataset.end.split(":").map(Number);
      const startMinutes = start[0] * 60 + start[1];
      const endMinutes = end[0] * 60 + end[1];
      const active = isToday && minutes >= startMinutes && minutes <= endMinutes;
      const passed = isToday && minutes > endMinutes;
      card.classList.toggle("is-now", active);
      card.classList.toggle("is-passed", passed);
    });
  }
  function ruDate(iso) {
    const [year, month, day] = iso.split("-");
    return `${day}.${month}.${year.slice(2)}`;
  }
  function renderDayTimeline(lessons, iso, { quiet = false } = {}) {
    const box = document.getElementById("dayTimeline");
    if (!box) return;
    box.classList.toggle("is-quiet", quiet);
    const calls = lessons.map((lesson) => ({ pair: lesson.pair, start: lesson.start, end: lesson.end, break: "" })).filter((c) => c.start && c.end).sort((a, b) => a.pair - b.pair);
    if (!calls.length) {
      box.hidden = true;
      box.innerHTML = "";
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
    const bar = segments.map((seg) => {
      const stateOf = !isToday ? "todo" : seg.to <= now.minutes ? "done" : seg === running ? "now" : "todo";
      return `<span class="tl-seg tl-${seg.kind}" data-state="${stateOf}" style="flex:${seg.to - seg.from} 1 0"></span>`;
    }).join("");
    const showCursor = isToday && now.progress > 0 && now.progress < 1;
    let status;
    if (!isToday) status = `Занятия ${first.start} — ${last.end}`;
    else if (now.beforeStart) status = `До первой пары ${formatMinutes(first.from - now.minutes)}`;
    else if (now.afterEnd) status = "Занятия окончены";
    else status = timelineStatus(now) || "Занятий сейчас нет";
    box.innerHTML = `
    <div class="tl-bar">${bar}<span class="tl-cursor${showCursor ? "" : " is-hidden"}" style="left:${(now.progress * 100).toFixed(2)}%"></span></div>
    <div class="tl-scale"><span>${escapeHtml(first.start)}</span><span>${escapeHtml(last.end)}</span></div>
    <p class="tl-status${running ? " is-live" : ""}">${escapeHtml(status)}</p>`;
  }
  function setScheduleDate(iso) {
    if (iso !== state.date) state.swapDir = iso > state.date ? "next" : "prev";
    state.date = iso;
  }
  function renderSchedule({ quiet = false } = {}) {
    if (!state.data) return;
    dom.scheduleBody.classList.toggle("is-quiet", quiet);
    if (state.swapDir) dom.scheduleBody.dataset.dir = state.swapDir;
    else delete dom.scheduleBody.dataset.dir;
    state.swapDir = null;
    if (state.error) {
      dom.liveCard.innerHTML = "";
      dom.scheduleBody.innerHTML = emptyState("Нет данных", state.error, true);
      return;
    }
    if (!state.group) {
      dom.liveCard.innerHTML = "";
      dom.scheduleBody.innerHTML = emptyState("Группа не выбрана", "Выберите факультет и группу, чтобы увидеть пары.", true);
      return;
    }
    if (state.view === "week") {
      dom.liveCard.innerHTML = "";
      const box = document.getElementById("dayTimeline");
      if (box) box.hidden = true;
      if (isV2()) renderWeekV2();
      else renderWeek();
      return;
    }
    if (isV2()) dom.liveCard.innerHTML = "";
    else renderLiveCard();
    const info = dayData(state.date);
    if (info.weekday === 7 && !info.exams.length && !info.lessons.length) {
      dom.scheduleBody.innerHTML = emptyState("Воскресенье", "Выходной день — занятий нет.");
      return;
    }
    if (!info.group) {
      dom.scheduleBody.innerHTML = emptyState("Группа не найдена", `В базе нет группы ${state.group}.`);
      return;
    }
    state.dayTimelineSource = { lessons: info.lessons, iso: state.date };
    const items = info.lessons.concat(info.exams).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    if (isV2()) {
      const box = document.getElementById("dayTimeline");
      if (box) box.hidden = true;
      if (!items.length) {
        dom.scheduleBody.innerHTML = emptyState("Свободный день", "На эту дату пар нет.");
        return;
      }
      const now = minskNow();
      dom.scheduleBody.innerHTML = dayRail(items, {
        isToday: state.date === toISODate(now),
        minutes: now.getHours() * 60 + now.getMinutes(),
        notesOf: (lesson) => lessonNotes(lesson, lesson.exam ? 0 : variantCount(info.raw, lesson.pair))
      });
      return;
    }
    renderDayTimeline(info.lessons, state.date);
    if (!items.length) {
      dom.scheduleBody.innerHTML = emptyState("Свободный день", "На эту дату пар нет.");
      return;
    }
    dom.scheduleBody.innerHTML = items.map((lesson, index) => lessonCard(lesson, index, lesson.exam ? 0 : variantCount(info.raw, lesson.pair))).join("");
  }
  function lessonNotes(lesson, variants = 0) {
    const notes = [];
    if (variants > 1 && lesson.from && !lesson.curriculum) notes.push(`с ${ruDate(lesson.from)}`);
    if (lesson.lang) notes.push(langLabel(lesson.lang) || "языковой поток");
    if (lesson.curriculum) notes.push("по учебному плану");
    return notes.join(" · ");
  }
  function monthDay(date) {
    return date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
  }
  function renderWeekV2() {
    var _a2;
    const now = minskNow();
    const today = toISODate(now);
    const selectedDate = fromISODate(state.date);
    const monday = addDays(selectedDate, 1 - isoWeekday(selectedDate));
    const days = [];
    for (let offset = 0; offset < 6; offset += 1) {
      const date = addDays(monday, offset);
      const iso = toISODate(date);
      const info2 = dayData(iso);
      days.push({
        iso,
        name: DAY_NAMES[offset + 1],
        short: DAY_SHORT[offset + 1],
        date: `${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}`,
        longDate: monthDay(date),
        isToday: iso === today,
        isPast: iso < today,
        items: info2.lessons.concat(info2.exams).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0)
      });
    }
    const total = days.reduce((sum, day) => sum + day.items.filter((item) => !item.exam).length, 0);
    const saturday = addDays(monday, 5);
    const sameMonth = monday.getMonth() === saturday.getMonth();
    const title = sameMonth ? `${monday.getDate()} — ${monthDay(saturday)}` : `${monthDay(monday)} — ${monthDay(saturday)}`;
    const info = dayData(toISODate(monday));
    const sessionGroup = Boolean(info.group && info.group.form === "заочная");
    const weekType = sessionGroup ? "" : resolveWeekType(toISODate(monday), state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart);
    const sub = [weekType ? `Неделя ${weekType}` : "", total ? pairsWord(total) : "пар нет"].filter(Boolean).join(" · ");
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
        info.lessons.length ? pairsLabel(info.lessons.length) : "",
        examCount ? examCount === 1 ? "1 зачёт" : `${eventsLabel(examCount)} сессии` : ""
      ].filter(Boolean).join(" · ") || "нет пар";
      const head = `
      <div class="week-day-head">
        <div class="week-day-name">${escapeHtml(DAY_NAMES[offset + 1])}<span>${date.getDate()}.${String(date.getMonth() + 1).padStart(2, "0")}</span></div>
        <div class="week-day-count">${countLabel}</div>
      </div>`;
      const cards = info.lessons.map((lesson) => ({ lesson, variants: variantCount(info.raw, lesson.pair) })).concat(info.exams.map((lesson) => ({ lesson, variants: 0 }))).sort((a, b) => a.lesson.start < b.lesson.start ? -1 : a.lesson.start > b.lesson.start ? 1 : 0);
      const body = cards.length ? `<div class="stack">${cards.map((item, index) => lessonCard(item.lesson, index, item.variants, iso)).join("")}</div>` : '<div class="empty" style="padding:22px"><div class="empty-sub">Занятий нет</div></div>';
      parts.push(`<section class="week-day">${head}${body}</section>`);
    }
    dom.scheduleBody.innerHTML = parts.join("");
  }
  function eventsLabel(count, one = "", many = "") {
    const m10 = count % 10;
    const m100 = count % 100;
    const form = m10 === 1 && m100 !== 11 ? "событие" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "события" : "событий";
    const adjective = m10 === 1 && m100 !== 11 ? one : many;
    return `${count} ${adjective ? `${adjective} ` : ""}${form}`;
  }
  var EXAMS_SUB_DEFAULT = "Предстоящие события выбранной группы";
  var examsRendered = null;
  function renderExams() {
    if (!dom.examsBody || !state.data) return;
    const examsKey = [state.data, state.group, state.design, toISODate(minskNow())];
    if (examsRendered && examsRendered.every((value, index) => value === examsKey[index])) return;
    examsRendered = examsKey;
    const group = groupData(state.group);
    if (!group) {
      if (dom.examsSub) dom.examsSub.textContent = EXAMS_SUB_DEFAULT;
      dom.examsBody.innerHTML = emptyState("Группа не выбрана", "Выберите группу, чтобы посмотреть зачёты и защиты.");
      return;
    }
    const today = toISODate(minskNow());
    const items = (group.exams || []).filter((item) => item.date >= today).slice().sort((a, b) => `${a.date} ${a.start}`.localeCompare(`${b.date} ${b.start}`));
    if (!items.length) {
      if (dom.examsSub) dom.examsSub.textContent = `Группа ${state.group} · предстоящих событий нет`;
      dom.examsBody.innerHTML = emptyState("Предстоящих событий нет", "Для выбранной группы пока нет будущих зачётов, защит или консультаций.");
      return;
    }
    const parts = [];
    let currentDate = "";
    let dayItems = [];
    const flushDay = () => {
      if (!dayItems.length) return;
      const date = fromISODate(currentDate);
      const heading = `${DAY_NAMES[isoWeekday(date)]}, ${ruDate(currentDate)}`;
      parts.push(`<section class="week-day"><div class="week-day-head"><div class="week-day-name">${escapeHtml(heading)}</div><div class="week-day-count">${eventsLabel(dayItems.length)}</div></div><div class="stack">${dayItems.map((item, index) => lessonCard(__spreadProps(__spreadValues({}, item), { exam: true }), index, 0)).join("")}</div></section>`);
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
    if (dom.examsSub) dom.examsSub.textContent = `Группа ${state.group} · ${eventsLabel(items.length, "предстоящее", "предстоящих")}`;
    dom.examsBody.innerHTML = parts.join("");
  }
  function renderCalls({ quiet = false } = {}) {
    if (!state.data) return;
    dom.callsBody.classList.toggle("is-quiet", quiet);
    const calls = state.data.calls || [];
    const segments = dayTimeline(calls);
    const now = timelineNow(segments, minskNow());
    const running = now.current;
    const timeline = document.getElementById("callsTimeline");
    if (isV2()) {
      if (timeline) {
        timeline.classList.toggle("is-quiet", quiet);
        const status = now.beforeStart && segments.length ? `До начала занятий ${formatMinutes(segments[0].from - now.minutes)}` : timelineStatus(now) || "Сейчас перерыв";
        const live = running && running.kind !== "gap";
        timeline.innerHTML = `<div class="d2-summary"><span class="d2-chip${live ? " is-live" : ""}">${live ? "<i></i>" : ""}${escapeHtml(status)}</span>${calls.length ? `<span class="d2-chip">${escapeHtml(calls[0].start)} — ${escapeHtml(calls[calls.length - 1].end)}</span>` : ""}</div>`;
      }
      dom.callsBody.innerHTML = callsRail(calls, segments, now);
      return;
    }
    if (timeline) {
      timeline.classList.toggle("is-quiet", quiet);
      const bar = segments.map((seg) => {
        const seg2 = seg.to <= now.minutes ? "done" : seg === running ? "now" : "todo";
        return `<span class="tl-seg tl-${seg.kind}" data-state="${seg2}" style="flex:${seg.to - seg.from} 1 0"></span>`;
      }).join("");
      const status = now.beforeStart ? `До начала занятий ${formatMinutes(segments[0].from - now.minutes)}` : timelineStatus(now) || "Сейчас перерыв";
      timeline.innerHTML = `
      <div class="tl-bar">${bar}<span class="tl-cursor${now.progress > 0 && now.progress < 1 ? "" : " is-hidden"}" style="left:${(now.progress * 100).toFixed(2)}%"></span></div>
      <div class="tl-scale"><span>${calls.length ? escapeHtml(calls[0].start) : ""}</span><span>${calls.length ? escapeHtml(calls[calls.length - 1].end) : ""}</span></div>
      <p class="tl-status${running ? " is-live" : ""}">${escapeHtml(status)}</p>`;
    }
    dom.callsBody.innerHTML = calls.map((call, index) => {
      const hours = pairHours(call);
      const rows = hours.map((h, k) => {
        const seg = segments.find((x) => x.kind === "hour" && x.pair === call.pair && x.n === h.n);
        const label = h.of === 2 ? `${h.n}-й час` : "пара";
        const hourRow = `<div class="call-row${running === seg ? " is-now" : ""}"><span class="call-row-time">${escapeHtml(h.start)} — ${escapeHtml(h.end)}</span><span class="call-row-label">${label}</span></div>`;
        const shortSeg = segments.find((x) => x.kind === "short" && x.pair === call.pair);
        const shortRow = k === 0 && hours.length === 2 ? `<div class="call-short${running === shortSeg ? " is-now" : ""}">перемена ${SHORT_BREAK_MINUTES} мин</div>` : "";
        return hourRow + shortRow;
      }).join("");
      return `
      <div class="call${running && running.pair === call.pair ? " is-now" : ""}" style="--i:${index}">
        <div class="call-num">${call.pair}</div>
        <div class="call-body">
          <div class="call-time">${escapeHtml(call.start)} — ${escapeHtml(call.end)}</div>
          <div class="call-rows">${rows}</div>
          <div class="call-break${call.break === "30 мин" ? " is-big" : ""}">${index === calls.length - 1 ? "Окончание занятий" : `Перерыв ${escapeHtml(call.break)}`}</div>
        </div>
      </div>`;
    }).join("");
  }
  function renderProfile() {
    var _a2, _b;
    if (!state.data) return;
    dom.faqPanel.innerHTML = FAQ.map(
      (item, index) => `
    <div class="faq-item${index === 0 ? " is-open" : ""}">
      <button class="faq-q" type="button" aria-expanded="${index === 0}" aria-controls="faq-answer-${index}">
        <span>${escapeHtml(item.q)}</span>
        <svg class="icon chevron"><use href="#i-chevron-down"/></svg>
      </button>
      <div class="faq-a" id="faq-answer-${index}" aria-hidden="${index !== 0}">${escapeHtml(item.a)}</div>
    </div>`
    ).join("");
    const { meta } = state.data;
    const updated = (meta == null ? void 0 : meta.updated_at) ? new Date(meta.updated_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "—";
    dom.footerNote.innerHTML = `Источник: bteu.by · сборка от ${escapeHtml(updated)}<br>${escapeHtml(
      `${(_a2 = meta == null ? void 0 : meta.total_groups) != null ? _a2 : 0} групп · ${(_b = meta == null ? void 0 : meta.total_lessons) != null ? _b : 0} пар в базе`
    )}`;
    refreshHomeScreenStatus();
  }
  function emptyState(title, sub, retry = false) {
    return `
    <div class="empty">
      <div class="empty-title">${escapeHtml(title)}</div>
      <div class="empty-sub">${escapeHtml(sub)}</div>
      ${retry ? '<button class="button button-primary" style="margin-top:14px;max-width:220px" id="retryButton" type="button"><span>Повторить</span></button>' : ""}
    </div>`;
  }
  var FEEDBACK_TOPICS = [
    { code: "schedule", label: "Ошибка в расписании" },
    { code: "app", label: "Ошибка в приложении" },
    { code: "idea", label: "Предложение" },
    { code: "question", label: "Вопрос" },
    { code: "other", label: "Другое" }
  ];
  var FEEDBACK_MAX = 2e3;
  var FEEDBACK_MIN = 5;
  function renderFeedback() {
    dom.feedbackTopicGrid.innerHTML = FEEDBACK_TOPICS.map(
      (topic) => `
    <button class="topic-chip${topic.code === state.feedbackTopic ? " is-active" : ""}"
            data-topic="${topic.code}" type="button" aria-pressed="${topic.code === state.feedbackTopic}">
      ${escapeHtml(topic.label)}
    </button>`
    ).join("");
    dom.feedbackText.value = "";
    dom.feedbackContact.value = "";
    setWantReply(false);
    setFeedbackStatus("");
    updateFeedbackForm();
  }
  function setWantReply(on) {
    state.wantReply = on;
    dom.feedbackReplySwitch.setAttribute("aria-checked", String(on));
    dom.feedbackContactWrap.hidden = !on;
    if (on) dom.feedbackContact.focus();
  }
  function updateFeedbackForm() {
    const length = dom.feedbackText.value.length;
    dom.feedbackCounter.textContent = `${length}/${FEEDBACK_MAX}`;
    dom.feedbackCounter.classList.toggle("is-max", length >= FEEDBACK_MAX);
    dom.feedbackSend.disabled = state.sending || dom.feedbackText.value.trim().length < FEEDBACK_MIN;
  }
  function setFeedbackStatus(text, kind = null) {
    dom.feedbackStatus.textContent = text;
    dom.feedbackStatus.classList.toggle("is-ok", kind === "ok");
    dom.feedbackStatus.classList.toggle("is-error", kind === "error");
  }
  async function sendFeedback() {
    if (state.sending) return;
    const text = dom.feedbackText.value.trim();
    if (text.length < FEEDBACK_MIN) {
      setFeedbackStatus(`Опишите чуть подробнее — минимум ${FEEDBACK_MIN} символов.`, "error");
      hapticResult("error");
      return;
    }
    state.sending = true;
    dom.feedbackSend.disabled = true;
    dom.feedbackSend.querySelector("span").textContent = "Отправляем…";
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "content-type": "application/json", [INIT_DATA_HEADER]: initData },
        body: JSON.stringify({
          text,
          topic: state.feedbackTopic,
          contact: state.wantReply ? dom.feedbackContact.value.trim() || null : null,
          group: state.group,
          lang: state.lang
        })
      });
      const result = await response.json().catch(() => ({}));
      if (response.ok && result.ok) {
        dom.feedbackText.value = "";
        dom.feedbackContact.value = "";
        setFeedbackStatus(
          "Спасибо! Обращение отправлено автору проекта." + (typeof result.left === "number" && result.left <= 2 ? ` Осталось на сегодня: ${result.left}.` : ""),
          "ok"
        );
        hapticResult("success");
      } else if (response.status === 429) {
        setFeedbackStatus("Слишком много обращений за сутки. Попробуйте завтра.", "error");
        hapticResult("error");
      } else if (result.error === "too_short") {
        setFeedbackStatus("Слишком коротко — опишите чуть подробнее.", "error");
        hapticResult("error");
      } else {
        setFeedbackStatus("Не удалось отправить. Попробуйте ещё раз.", "error");
        hapticResult("error");
      }
    } catch (e) {
      setFeedbackStatus("Нет связи. Попробуйте ещё раз.", "error");
      hapticResult("error");
    } finally {
      state.sending = false;
      dom.feedbackSend.querySelector("span").textContent = "Отправить";
      updateFeedbackForm();
    }
  }
  function handleAddToHomeScreen() {
    const canAdd = typeof (tg == null ? void 0 : tg.addToHomeScreen) === "function" && (typeof tg.isVersionAtLeast !== "function" || tg.isVersionAtLeast("8.0"));
    if (canAdd) {
      try {
        tg.addToHomeScreen();
        return;
      } catch (e) {
      }
    }
    openSheet();
  }
  function refreshHomeScreenStatus() {
    if (typeof (tg == null ? void 0 : tg.checkHomeScreenStatus) !== "function") return;
    try {
      tg.checkHomeScreenStatus((status) => {
        if (status === "added") dom.homeScreenSub.textContent = "Ярлык уже добавлен ✓";
        if (status === "unsupported") dom.homeScreenSub.textContent = "Покажем, как добавить ярлык";
      });
    } catch (e) {
    }
  }
  var TEACHER_GROUPS_SHOWN = 3;
  function teacherGroupsLabel(groups) {
    if (groups.length <= TEACHER_GROUPS_SHOWN) return groups.join(", ");
    return `${groups.slice(0, TEACHER_GROUPS_SHOWN).join(", ")} и ещё ${groups.length - TEACHER_GROUPS_SHOWN}`;
  }
  function teacherItemLine(item) {
    const bits = [];
    if (item.type && item.type !== item.subject) bits.push(item.type);
    if (item.room) bits.push(`ауд. ${item.room}`);
    if (item.groups.length) bits.push(teacherGroupsLabel(item.groups));
    if (item.lang) bits.push(langLabel(item.lang) || "языковой поток");
    const time = item.end ? `${item.start}–${item.end}` : item.start;
    return `<li class="teacher-item"><span class="teacher-time">${escapeHtml(time)}</span><span class="teacher-main"><b>${escapeHtml(item.subject || "Пара")}</b><span>${escapeHtml(bits.join(" · "))}</span></span></li>`;
  }
  function teacherItemMeta(item) {
    const bits = [];
    if (item.type && item.type !== item.subject) bits.push(item.type);
    if (item.groups.length) bits.push(teacherGroupsLabel(item.groups));
    if (item.lang) bits.push(langLabel(item.lang) || "языковой поток");
    return bits.join(" · ");
  }
  function teacherStatusInfo(days, today, now = minskNow()) {
    const todayItems = (days.find((day) => day.iso === today) || { items: [] }).items;
    const status = teacherStatus(todayItems, now);
    if (status) {
      const where = status.item.room ? `ауд. ${status.item.room}` : "аудитория не указана";
      return status.kind === "now" ? { kind: "now", text: `Сейчас ведёт пару · ${where}` } : { kind: "next", text: `Сегодня в ${status.item.start} · ${where}` };
    }
    return { kind: "none", text: todayItems.length ? "Сегодня пары закончились" : "Сегодня пар по расписанию нет" };
  }
  function teacherStatusHtml(days, today, now = minskNow()) {
    const todayItems = (days.find((day) => day.iso === today) || { items: [] }).items;
    const status = teacherStatus(todayItems, now);
    if (status) {
      const where = status.item.room ? `ауд. ${status.item.room}` : "аудитория не указана";
      const text2 = status.kind === "now" ? `Сейчас ведёт пару: ${where} · ${status.item.subject}` : `Ближайшая пара сегодня в ${status.item.start}: ${where}`;
      return `<div class="teacher-status" data-kind="${status.kind}">${escapeHtml(text2)}</div>`;
    }
    const text = todayItems.length ? "Сегодня пары закончились" : "Сегодня пар по расписанию нет";
    return `<div class="teacher-status" data-kind="none">${text}</div>`;
  }
  var modalReturnFocus = null;
  function openTeacher(key, label) {
    if (!state.data) return;
    modalReturnFocus = document.activeElement;
    const now = minskNow();
    const today = toISODate(now);
    const days = teacherRange(state.data, key, today, 7);
    const filled = days.filter((day) => day.items.length);
    const list = filled.length ? filled.map((day) => `<section class="teacher-day"><h3><b>${escapeHtml(relativeDayLabel(day.iso, now))}</b> · ${escapeHtml(ruDate(day.iso))} · ${escapeHtml(DAY_SHORT[isoWeekday(fromISODate(day.iso))] || "")}</h3><ul>${day.items.map(teacherItemLine).join("")}</ul></section>`).join("") : '<p class="teacher-empty">В ближайшие 7 дней пар в расписании не найдено.</p>';
    dom.teacherTitle.textContent = label;
    if (isV2()) {
      const v2days = days.map((day) => ({
        iso: day.iso,
        label: relativeDayLabel(day.iso, now),
        date: `${ruDate(day.iso)} · ${DAY_SHORT[isoWeekday(fromISODate(day.iso))] || ""}`,
        items: day.items.map((item) => __spreadProps(__spreadValues({}, item), { meta: teacherItemMeta(item) }))
      }));
      dom.teacherBody.innerHTML = `${teacherDays(v2days, { today, minutes: now.getHours() * 60 + now.getMinutes(), status: teacherStatusInfo(days, today, now) })}<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>`;
    } else dom.teacherBody.innerHTML = `${teacherStatusHtml(days, today, now)}${list}<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>`;
    dom.teacherBody.scrollTop = 0;
    showOverlay(dom.teacherBackdrop);
    syncTelegramBackButton();
    el("teacherClose").focus();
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
    el("sheetClose").focus();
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
    var dayMonth = date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    return dayMonth + " · " + (DAY_NAMES[isoWeekday(date)] || "");
  }
  function renderDatePicker() {
    if (!datePickerMonth || !datePickerDraft) return;
    var year = datePickerMonth.getFullYear();
    var monthIndex = datePickerMonth.getMonth();
    var monthLabel = datePickerMonth.toLocaleDateString("ru-RU", { month: "long", year: "numeric" });
    dom.datePickerMonth.textContent = monthLabel.charAt(0).toLocaleUpperCase("ru-RU") + monthLabel.slice(1);
    dom.datePickerSelected.textContent = formatCalendarDate(datePickerDraft);
    var today = toISODate(minskNow());
    var marks = isV2() && state.group && state.data;
    var firstDay = new Date(year, monthIndex, 1);
    var mondayOffset = (firstDay.getDay() + 6) % 7;
    var gridStart = new Date(year, monthIndex, 1 - mondayOffset);
    var markup = "";
    for (var index = 0; index < 42; index += 1) {
      var date = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index);
      var iso = toISODate(date);
      var classes = ["calendar-day"];
      if (date.getMonth() !== monthIndex) classes.push("is-outside");
      if (isoWeekday(date) >= 6) classes.push("is-weekend");
      if (iso === today) classes.push("is-today");
      if (iso === datePickerDraft) classes.push("is-selected");
      var label = date.toLocaleDateString("ru-RU", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
      markup += '<button class="' + classes.join(" ") + '" type="button" data-calendar-date="' + iso + '" aria-label="' + escapeHtml(label) + '" aria-pressed="' + String(iso === datePickerDraft) + '"><span>' + date.getDate() + "</span>" + (marks && date.getMonth() === monthIndex ? calendarMarksFor(iso) : iso === today ? '<i class="calendar-day-dot" aria-hidden="true"></i>' : "") + "</button>";
    }
    dom.datePickerGrid.innerHTML = markup;
    dom.datePickerConfirm.disabled = !isValidISODate(datePickerDraft);
  }
  var calendarMarksCache = {};
  function calendarMarksFor(iso) {
    var key = state.group + "|" + (state.lang || "") + "|" + iso;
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
    renderDatePicker();
    showOverlay(dom.datePickerBackdrop);
    document.body.classList.add("calendar-open");
    syncTelegramBackButton();
    el("datePickerClose").focus();
  }
  function closeDatePicker() {
    if (!isOverlayOpen(dom.datePickerBackdrop)) return;
    hideOverlay(dom.datePickerBackdrop);
    document.body.classList.remove("calendar-open");
    syncTelegramBackButton();
    if (datePickerReturnFocus && datePickerReturnFocus.focus) datePickerReturnFocus.focus();
    datePickerReturnFocus = null;
  }
  function moveDatePickerMonth(offset) {
    datePickerMonth = new Date(datePickerMonth.getFullYear(), datePickerMonth.getMonth() + offset, 1);
    renderDatePicker();
  }
  function chooseDatePickerDay(iso) {
    if (!isValidISODate(iso)) return;
    datePickerDraft = iso;
    var selected = fromISODate(iso);
    if (selected.getMonth() !== datePickerMonth.getMonth() || selected.getFullYear() !== datePickerMonth.getFullYear()) {
      datePickerMonth = new Date(selected.getFullYear(), selected.getMonth(), 1);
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
  function bindEvents() {
    var _a2, _b;
    dom.tabbar.addEventListener("click", (event) => {
      const item = event.target.closest(".tabbar-item");
      if (!item) return;
      haptic();
      if (item.dataset.target === "exams") renderExams();
      showScreen(item.dataset.target);
    });
    dom.feedbackTopicGrid.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-topic]");
      if (!chip) return;
      state.feedbackTopic = chip.dataset.topic;
      haptic();
      dom.feedbackTopicGrid.querySelectorAll(".topic-chip").forEach((node) => {
        const active = node.dataset.topic === state.feedbackTopic;
        node.classList.toggle("is-active", active);
        node.setAttribute("aria-pressed", String(active));
      });
    });
    dom.feedbackText.addEventListener("input", updateFeedbackForm);
    dom.feedbackReplySwitch.addEventListener("click", () => {
      setWantReply(!state.wantReply);
      haptic();
    });
    el("rowHomeScreen").addEventListener("click", () => {
      haptic();
      handleAddToHomeScreen();
    });
    el("sheetClose").addEventListener("click", closeSheet);
    el("sheetOk").addEventListener("click", closeSheet);
    el("teacherClose").addEventListener("click", closeTeacher);
    dom.teacherBackdrop.addEventListener("click", (event) => {
      if (event.target === dom.teacherBackdrop) closeTeacher();
    });
    document.addEventListener("click", (event) => {
      const link = event.target.closest(".teacher-link");
      if (!link) return;
      haptic();
      openTeacher(link.dataset.teacher, link.dataset.label || "");
    });
    dom.sheetBackdrop.addEventListener("click", (event) => {
      if (event.target === dom.sheetBackdrop) closeSheet();
    });
    const relayoutThumbs = () => {
      moveGlider(TAB_BY_SCREEN[state.screen]);
      moveViewThumb();
    };
    window.addEventListener("resize", relayoutThumbs);
    (_b = (_a2 = document.fonts) == null ? void 0 : _a2.ready) == null ? void 0 : _b.then(relayoutThumbs).catch(() => {
    });
    dom.facultyGrid.addEventListener("click", (event) => {
      const card = event.target.closest("[data-faculty]");
      if (!card) return;
      state.picker.faculty = card.dataset.faculty;
      state.picker.group = null;
      state.picker.query = "";
      if (dom.groupSearch) dom.groupSearch.value = "";
      renderPicker();
    });
    dom.groupGrid.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-group]");
      if (!chip) return;
      state.picker.group = chip.dataset.group;
      state.picker.lang = null;
      renderGroupGrid();
      if (!languagesOf(state.data, state.picker.group).length) {
        selectGroup(state.picker.group, null);
        return;
      }
      commitChoice(state.picker.group, null);
    });
    if (dom.groupSearch) {
      dom.groupSearch.addEventListener("input", () => {
        state.picker.query = dom.groupSearch.value;
        renderGroupGrid();
      });
    }
    dom.langGrid.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-lang]");
      if (!chip) return;
      state.picker.lang = chip.dataset.lang || null;
      renderLanguageBlock();
      if (state.picker.group) commitChoice(state.picker.group, state.picker.lang);
    });
    dom.pickerConfirm.addEventListener("click", () => {
      if (state.picker.group) selectGroup(state.picker.group, state.picker.lang);
    });
    const openPicker = () => openPickerScreen();
    dom.groupPill.addEventListener("click", openPicker);
    el("rowGroup").addEventListener("click", openPicker);
    el("rowLang").addEventListener("click", () => {
      if (!state.group) return openPickerScreen();
      if (!languagesOf(state.data, state.group).length) {
        dom.profileLangSub.textContent = "у группы нет отдельных языковых потоков";
        return;
      }
      openPickerScreen();
    });
    el("rowFeedback").addEventListener("click", () => {
      renderFeedback();
      showScreen("feedback");
    });
    dom.feedbackSend.addEventListener("click", sendFeedback);
    document.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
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
    el("rowCalls").addEventListener("click", () => showScreen("calls"));
    el("rowWeek").addEventListener("click", () => {
      state.view = "week";
      showScreen("schedule");
      renderAll();
    });
    dom.viewSwitch.addEventListener("click", (event) => {
      const item = event.target.closest("[data-view]");
      if (!item) return;
      state.view = item.dataset.view;
      renderAll();
    });
    dom.quickRow.addEventListener("click", (event) => {
      if (event.target.closest("[data-calendar-open]")) {
        openDatePicker();
        return;
      }
      const chip = event.target.closest("[data-quick]");
      if (!chip) return;
      const base = minskNow();
      setScheduleDate(toISODate(chip.dataset.quick === "today" ? base : addDays(fromISODate(toISODate(base)), 1)));
      state.followToday = chip.dataset.quick === "today";
      renderAll();
    });
    el("prevDay").addEventListener("click", () => {
      setScheduleDate(toISODate(addDays(fromISODate(state.date), -1)));
      state.followToday = state.date === toISODate(minskNow());
      renderAll();
    });
    el("nextDay").addEventListener("click", () => {
      setScheduleDate(toISODate(addDays(fromISODate(state.date), 1)));
      state.followToday = state.date === toISODate(minskNow());
      renderAll();
    });
    dom.dateTitle.addEventListener("click", openDatePicker);
    dom.scheduleBody.addEventListener("click", (event) => {
      const shift = event.target.closest("[data-week-shift]");
      if (shift) {
        haptic();
        shiftScheduleDate(Number(shift.dataset.weekShift));
        return;
      }
      const open = event.target.closest("[data-open-day]");
      if (open) {
        haptic();
        state.view = "day";
        setScheduleDate(open.dataset.openDay);
        state.swapDir = null;
        state.followToday = state.date === toISODate(minskNow());
        renderAll();
        return;
      }
    });
    dom.scheduleBody.addEventListener("keydown", (event) => {
      if (event.key !== "Enter" && event.key !== " ") return;
      const card = event.target.closest("[data-open-day]");
      if (!card || card.tagName === "BUTTON") return;
      event.preventDefault();
      card.click();
    });
    document.addEventListener("click", (event) => {
      const button = event.target.closest("[data-design-mode]");
      if (!button || button.dataset.designMode === state.design) return;
      haptic();
      applyDesign(button.dataset.designMode);
      store.set(DESIGN_KEY, state.design);
      renderAll();
      moveViewThumb();
    });
    el("datePickerClose").addEventListener("click", closeDatePicker);
    el("datePickerPrev").addEventListener("click", () => moveDatePickerMonth(-1));
    el("datePickerNext").addEventListener("click", () => moveDatePickerMonth(1));
    el("datePickerToday").addEventListener("click", () => chooseDatePickerDay(toISODate(minskNow())));
    dom.datePickerGrid.addEventListener("click", (event) => {
      const day = event.target.closest("[data-calendar-date]");
      if (day) chooseDatePickerDay(day.dataset.calendarDate);
    });
    dom.datePickerConfirm.addEventListener("click", confirmDatePicker);
    dom.datePickerBackdrop.addEventListener("click", (event) => {
      if (event.target === dom.datePickerBackdrop) closeDatePicker();
    });
    dom.faqPanel.addEventListener("click", (event) => {
      const button = event.target.closest(".faq-q");
      if (!button) return;
      const item = button.parentElement;
      const answer = item.querySelector(".faq-a");
      const isOpen = item.classList.toggle("is-open");
      button.setAttribute("aria-expanded", String(isOpen));
      if (answer) answer.setAttribute("aria-hidden", String(!isOpen));
    });
    document.addEventListener("click", (event) => {
      if (event.target.closest("#gateRetry")) {
        location.reload();
        return;
      }
      if (event.target.closest("#retryButton")) {
        state.error = null;
        renderSkeletons();
        loadData();
      }
    });
    bindSwipes();
  }
  var SWIPE_THRESHOLD = 64;
  var SWIPE_EDGE = 24;
  function shiftScheduleDate(direction) {
    const step = state.view === "week" ? 7 : 1;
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
      node.classList.remove("is-dragging");
      if (animate && !prefersReducedMotion()) {
        node.classList.add("is-settling");
        window.setTimeout(() => node.classList.remove("is-settling"), 220);
      }
      node.style.transform = "";
      node.style.opacity = "";
    };
    document.addEventListener(
      "touchstart",
      (event) => {
        const touch = event.touches[0];
        tracking = event.touches.length === 1 && state.screen === "schedule" && Boolean(state.data) && touch.clientX > SWIPE_EDGE && !event.target.closest("input, textarea, .sheet-backdrop, .calendar-backdrop, .tabbar, .holiday-banner");
        dragging = false;
        if (!tracking) return;
        startX = touch.clientX;
        startY = touch.clientY;
      },
      { passive: true }
    );
    document.addEventListener(
      "touchmove",
      (event) => {
        var _a2;
        if (!tracking) return;
        const dx = event.touches[0].clientX - startX;
        const dy = event.touches[0].clientY - startY;
        if (!dragging) {
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) {
            tracking = false;
            return;
          }
          if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
          dragging = true;
          (_a2 = body()) == null ? void 0 : _a2.classList.add("is-dragging");
        }
        if (prefersReducedMotion()) return;
        const shift = Math.max(-72, Math.min(72, dx / 3));
        const node = body();
        if (node) {
          node.style.transform = `translate3d(${shift}px,0,0)`;
          node.style.opacity = String(1 - Math.min(Math.abs(shift) / 240, 0.25));
        }
      },
      { passive: true }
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
    document.addEventListener("touchend", (event) => finish(event, false), { passive: true });
    document.addEventListener("touchcancel", (event) => finish(event, true), { passive: true });
  }
  function boot() {
    window.__bteuBoot = true;
    try {
      startApp();
    } catch (error) {
      fatal(error);
    }
  }
  function startApp() {
    initTelegram();
    applyDesign(store.get(DESIGN_KEY));
    bindEvents();
    if (!initData) {
      showScreen("gate");
      renderGate("missing_init_data");
      markReady();
      return;
    }
    const params = new URLSearchParams(location.search);
    const urlGroup = params.get("group");
    const urlLang = params.get("lang");
    const urlTab = params.get("tab");
    const urlView = params.get("view");
    const saved = store.get(GROUP_KEY);
    const pendingSync = store.get(PENDING_KEY) === "1" && Boolean(saved);
    state.group = (pendingSync ? saved : urlGroup || saved) || null;
    state.lang = (pendingSync ? store.get(LANG_KEY) : urlLang || store.get(LANG_KEY)) || null;
    const restoring = !state.group && initData ? restoreSettings() : null;
    const today = toISODate(minskNow());
    const requestedDate = params.get("date");
    state.date = isValidISODate(requestedDate) ? requestedDate : today;
    state.followToday = state.date === today;
    if (urlView === "week" || urlView === "day") state.view = urlView;
    const SCREENS = ["schedule", "calls", "exams", "profile", "picker", "feedback"];
    const targetScreen = SCREENS.includes(urlTab) ? urlTab : "schedule";
    renderSkeletons();
    showScreen(state.group && targetScreen !== "picker" ? targetScreen : state.group ? "schedule" : "picker");
    loadData().then(async () => {
      var _a2, _b, _c;
      if (!state.group && restoring && state.data) {
        const restored = await restoring;
        if (restored && restored.group) {
          state.group = restored.group;
          if (restored.lang && !state.lang) state.lang = restored.lang;
        }
      }
      markReady();
      if (!state.data) {
        showScreen("gate");
        renderGate(state.error || "data_unavailable");
        return;
      }
      if (state.group) {
        const valid = findGroup(state.data, state.group);
        state.group = valid;
        if (valid) {
          persistSettings();
          if (pendingSync) syncSettingsToBot();
        }
        if (valid && state.lang && !languagesOf(state.data, valid).some((o) => o.code === state.lang)) {
          state.lang = null;
        }
      }
      if (!state.group) {
        state.picker.faculty = ((_c = (_b = (_a2 = state.data) == null ? void 0 : _a2.faculties) == null ? void 0 : _b[0]) == null ? void 0 : _c.code) || null;
        state.picker.group = null;
        state.picker.lang = null;
        renderPicker();
        showScreen("picker");
        return;
      }
      renderAll();
      if (targetScreen === "picker") {
        openPickerScreen();
        return;
      }
      if (targetScreen === "feedback") renderFeedback();
      showScreen(targetScreen);
    }).catch(fatal);
  }
  function openPickerScreen() {
    var _a2, _b, _c, _d;
    state.picker.group = state.group || null;
    state.picker.lang = state.lang || null;
    state.picker.faculty = state.group && ((_a2 = facultyOf(state.data, state.group)) == null ? void 0 : _a2.code) || ((_d = (_c = (_b = state.data) == null ? void 0 : _b.faculties) == null ? void 0 : _c[0]) == null ? void 0 : _d.code) || null;
    renderPicker();
    showScreen("picker");
  }
  function renderGate(reason = "missing_init_data") {
    const messages = {
      missing_init_data: [
        "Откройте мини-приложение из Telegram",
        "Telegram не передал данные запуска, необходимые для проверки доступа.",
        "Вернитесь в чат с ботом и откройте приложение кнопкой меню слева от поля ввода или кнопкой «📱 Открыть в приложении» под сообщением бота. Обычная ссылка в браузере не передаёт подпись Telegram."
      ],
      expired: [
        "Данные запуска устарели",
        "Telegram передал устаревшую подпись мини-приложения.",
        "Полностью закройте мини-приложение и откройте его заново из чата с ботом (кнопка меню слева от поля ввода)."
      ],
      bot_token_missing: [
        "Не настроен доступ к боту",
        "На сервере приложения не задан токен Telegram-бота.",
        "Сообщите автору проекта: нужно настроить TELEGRAM_BOT_TOKEN в Cloudflare Worker."
      ],
      bad_signature: [
        "Не удалось проверить запуск",
        "Подпись Telegram не совпала с настройками сервера.",
        "Автору проекта нужно проверить, что Worker использует токен именно этого бота."
      ],
      data_unavailable: [
        "Не удалось загрузить расписание",
        "Проверьте подключение к интернету. Если интернет есть, а расписание не открывается, мешают личный DNS (AdGuard, Intra, NextDNS) или VPN: отключите их и попробуйте снова.",
        "Если ошибка повторится, откройте приложение заново из чата с ботом."
      ]
    };
    const [title, message, hint] = messages[reason] || messages.data_unavailable;
    el("gateTitle").textContent = title;
    el("gateMessage").textContent = message;
    el("gateHint").textContent = reason === "data_unavailable" && lastDataError ? `${hint} (код: ${String(lastDataError).slice(0, 80)})` : hint;
    const retry = el("gateRetry");
    if (retry) retry.hidden = ["missing_init_data", "bot_token_missing", "bad_signature"].includes(reason);
    if (dom.tabbar) dom.tabbar.hidden = true;
  }
  boot();
})();
