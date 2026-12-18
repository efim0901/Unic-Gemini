/* build-src-hash: 166626a2a2711e36 · target chrome58 · НЕ РЕДАКТИРОВАТЬ: npm run build:client */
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
    return "".concat(year, "-").concat(month, "-").concat(day);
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
  function sessionEventCategory(item) {
    const type = String((item == null ? void 0 : item.type) || "Зачёт").toLocaleLowerCase("ru");
    if (type.includes("экзамен")) return "exams";
    if (type.includes("зачёт") || type.includes("зачет") || type.includes("защит")) return "credits";
    return null;
  }
  function sessionTeacherKey(value) {
    return String(value || "").toLocaleLowerCase("ru").replace(/[^a-zа-яё0-9]/gi, "");
  }
  function consultationTargetCategory(item, sorted) {
    const currentMoment = "".concat(item.date, " ").concat(item.start || "00:00");
    const futureAssessments = sorted.filter((candidate) => {
      if (!sessionEventCategory(candidate)) return false;
      return "".concat(candidate.date, " ").concat(candidate.start || "00:00") > currentMoment;
    });
    const teacherKey2 = sessionTeacherKey(item.teacher);
    if (teacherKey2) {
      const sameTeacher = futureAssessments.find((candidate) => sessionTeacherKey(candidate.teacher) === teacherKey2 && daysBetween(item.date, candidate.date) <= 14);
      if (sameTeacher) return sessionEventCategory(sameTeacher);
    }
    const nearest = futureAssessments[0];
    if (nearest && daysBetween(item.date, nearest.date) <= 3) {
      return sessionEventCategory(nearest);
    }
    return null;
  }
  function filterSessionEvents(items, filter = "all") {
    const sorted = [...items || []].sort(
      (a, b) => "".concat(a.date, " ").concat(a.start || "").localeCompare("".concat(b.date, " ").concat(b.start || ""))
    );
    if (filter !== "credits" && filter !== "exams") return sorted;
    return sorted.filter((item) => {
      const category = sessionEventCategory(item);
      if (category) return category === filter;
      if (String((item == null ? void 0 : item.type) || "").toLocaleLowerCase("ru") !== "консультация") return false;
      return consultationTargetCategory(item, sorted) === filter;
    });
  }
  function minutesOf(hhmm) {
    const [hours, minutes2] = String(hhmm || "0:00").split(":").map(Number);
    return (hours || 0) * 60 + (minutes2 || 0);
  }
  function currentPair(calls, now = /* @__PURE__ */ new Date()) {
    const minutes2 = now.getHours() * 60 + now.getMinutes();
    return (calls || []).find(
      (item) => minutes2 >= minutesOf(item.start) && minutes2 < minutesOf(item.end)
    ) || null;
  }
  function upcomingPair(calls, now = /* @__PURE__ */ new Date()) {
    const minutes2 = now.getHours() * 60 + now.getMinutes();
    return (calls || []).find((item) => minutesOf(item.start) > minutes2) || null;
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
    return "".concat(count, " ").concat(pluralize(count, "пара", "пары", "пар"));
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
  var EXAM_TYPES = ["Экзамен", "Зачёт", "Диф. зачёт", "Защита курсовой", "Консультация"];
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
    if (n < 60) return "".concat(n, " мин");
    const h = Math.floor(n / 60);
    const m = n % 60;
    return m ? "".concat(h, " ч ").concat(m, " мин") : "".concat(h, " ч");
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
    const minutes2 = now.getHours() * 60 + now.getMinutes();
    const first = segments[0] || null;
    const last = segments[segments.length - 1] || null;
    const current = segments.find((s) => minutes2 >= s.from && minutes2 < s.to) || null;
    const next = segments.find((s) => s.from > minutes2) || null;
    let progress = 0;
    if (first && last && last.to > first.from) {
      progress = Math.min(1, Math.max(0, (minutes2 - first.from) / (last.to - first.from)));
    }
    return {
      minutes: minutes2,
      current,
      next,
      progress,
      beforeStart: Boolean(first) && minutes2 < first.from,
      afterEnd: Boolean(last) && minutes2 >= last.to,
      left: current ? current.to - minutes2 : 0
    };
  }
  function timelineStatus(now) {
    if (now.beforeStart) return null;
    if (now.afterEnd) return "Занятия окончены";
    const c = now.current;
    if (!c) return null;
    if (c.kind === "hour") {
      const name = c.of === 2 ? "".concat(c.n, "-й академический час") : "Пара";
      return "".concat(name, " идёт · осталось ").concat(formatMinutes(now.left));
    }
    if (c.kind === "short") return "Перемена ".concat(SHORT_BREAK_MINUTES, " мин · осталось ").concat(formatMinutes(now.left));
    return "Перерыв · до следующей пары ".concat(formatMinutes(now.left));
  }
  var LATIN_TO_CYR = { C: "С", A: "А", B: "В", E: "Е", H: "Н", K: "К", M: "М", O: "О", P: "Р", T: "Т", X: "Х", c: "с", a: "а", e: "е", o: "о", p: "р", x: "х", y: "у" };
  var NAME_PATTERN = "([А-ЯЁA-Z][а-яёa-z-]+)\\s+([А-ЯЁA-Z])\\.(?:\\s*([А-ЯЁA-Z])\\.)?";
  function teacherKey(surname, first, second) {
    const raw = "".concat(surname, " ").concat(first).concat(second || "");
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
        const slot = "".concat(lesson.pair, "|").concat(lesson.lang || "", "|").concat(lesson.subgroup || "");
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
  function computeLiveIslandState(lessons, nowMinutes, options = {}) {
    const { groupName = "", isToday = false } = options;
    const timed = (lessons || []).filter((item) => item && item.start && item.end).slice().sort((a, b) => minutesOf(a.start) - minutesOf(b.start));
    if (!isToday || !timed.length) {
      return { visible: false, kind: "idle", label: "", meta: "", progress: 0, pair: null };
    }
    const prefix = groupName ? "".concat(groupName, " · ") : "";
    const active = timed.find(
      (item) => nowMinutes >= minutesOf(item.start) && nowMinutes < minutesOf(item.end)
    );
    if (active) {
      const start = minutesOf(active.start);
      const end = minutesOf(active.end);
      const progress = Math.max(0, Math.min(100, Math.round((nowMinutes - start) / Math.max(1, end - start) * 100)));
      const pairLabel = active.pair ? "".concat(active.pair, "-я пара") : active.subject;
      const roomLabel = active.room ? " · ".concat(active.room) : "";
      return {
        visible: true,
        kind: "now",
        label: "".concat(prefix).concat(pairLabel).concat(roomLabel),
        meta: "ещё ".concat(formatMinutes(end - nowMinutes)),
        progress,
        pair: active.pair || null
      };
    }
    const firstStart = minutesOf(timed[0].start);
    const next = timed.find((item) => minutesOf(item.start) > nowMinutes);
    if (next) {
      const nextStart = minutesOf(next.start);
      const wait = nextStart - nowMinutes;
      const isBefore = nowMinutes < firstStart;
      const prev = timed.filter((item) => minutesOf(item.end) <= nowMinutes).pop();
      const breakProgress = !isBefore && prev ? Math.max(0, Math.min(100, Math.round((nowMinutes - minutesOf(prev.end)) / Math.max(1, nextStart - minutesOf(prev.end)) * 100))) : 0;
      const roomLabel = next.room ? " · ".concat(next.room) : "";
      return {
        visible: true,
        kind: isBefore ? "before" : "break",
        label: "Далее: ".concat(next.subject).concat(roomLabel),
        meta: wait <= 90 ? "через ".concat(formatMinutes(wait)) : "в ".concat(next.start),
        progress: breakProgress,
        pair: next.pair || null
      };
    }
    return {
      visible: true,
      kind: "done",
      label: "".concat(prefix, "На сегодня пары всё"),
      meta: "свободно",
      progress: 100,
      pair: null
    };
  }
  function toggleQuickTag(subjectText, tag) {
    const cleanTag = String(tag || "").trim();
    const base = String(subjectText || "").trim();
    if (!cleanTag) return base;
    const escaped = cleanTag.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const tokenRe = new RegExp("(?:^|\\s*)\\[".concat(escaped, "\\](?:\\s*|$)"), "i");
    if (tokenRe.test(base)) {
      return base.replace(tokenRe, " ").replace(/\s{2,}/g, " ").trim();
    }
    return base ? "".concat(base, " [").concat(cleanTag, "]") : "[".concat(cleanTag, "]");
  }
  function computeUpcomingExamBadge(exams, todayIso, maxDays = 3) {
    if (!Array.isArray(exams) || !todayIso || !/^\d{4}-\d{2}-\d{2}$/.test(todayIso)) {
      return { count: 0, daysLeft: null, label: "" };
    }
    const todayUtc = Date.parse("".concat(todayIso, "T00:00:00Z"));
    let count = 0;
    let minDays = null;
    for (const item of exams) {
      if (!item || !item.date || !/^\d{4}-\d{2}-\d{2}$/.test(item.date)) continue;
      const diff = Math.round((Date.parse("".concat(item.date, "T00:00:00Z")) - todayUtc) / 864e5);
      if (diff >= 0 && diff <= maxDays) {
        count += 1;
        if (minDays === null || diff < minDays) minDays = diff;
      }
    }
    if (!count) return { count: 0, daysLeft: null, label: "" };
    const label = minDays === 0 ? "!" : "".concat(minDays, "д");
    return { count, daysLeft: minDays, label };
  }
  function lessonReactionKey(dateIso, lesson) {
    const date = String(dateIso || "").trim();
    const start = String((lesson == null ? void 0 : lesson.start) || "").trim();
    const subject = String((lesson == null ? void 0 : lesson.subject) || "").trim().toLowerCase().slice(0, 60);
    const subgroup = String((lesson == null ? void 0 : lesson.subgroup) || "").trim().toLowerCase();
    return "".concat(date, "|").concat(start, "|").concat(subject, "|").concat(subgroup);
  }
  function formatLessonShareText(lesson, { dateLabel = "", groupName = "" } = {}) {
    const lines = [];
    const head = [groupName, dateLabel].filter(Boolean).join(" · ");
    if (head) lines.push(head);
    const time = [lesson == null ? void 0 : lesson.start, lesson == null ? void 0 : lesson.end].filter(Boolean).join("–");
    const pairNum = (lesson == null ? void 0 : lesson.pair) ? "".concat(lesson.pair, "-я пара") : "";
    const type = (lesson == null ? void 0 : lesson.type) || "";
    const subject = (lesson == null ? void 0 : lesson.subject) || "Пара";
    lines.push("".concat(pairNum ? "".concat(pairNum, " · ") : "").concat(time ? "".concat(time, " · ") : "").concat(subject));
    const meta = [];
    if (type) meta.push(type);
    if (lesson == null ? void 0 : lesson.room) meta.push("ауд. ".concat(lesson.room));
    if (lesson == null ? void 0 : lesson.teacher) meta.push(lesson.teacher);
    if (meta.length) lines.push(meta.join(" · "));
    return lines.join("\n");
  }
  function parseTelegramUser(user) {
    var _a2;
    if (!user || typeof user !== "object") return null;
    const firstName = String(user.first_name || "").trim();
    const lastName = String(user.last_name || "").trim();
    const username = String(user.username || "").trim().replace(/^@+/, "");
    const fullName = [firstName, lastName].filter(Boolean).join(" ") || (username ? "@".concat(username) : "");
    if (!fullName) return null;
    const rawPhoto = String(user.photo_url || "").trim();
    const photoUrl = /^https:\/\//i.test(rawPhoto) ? rawPhoto : "";
    const initialParts = [firstName, lastName].filter(Boolean).map((part) => part.charAt(0).toUpperCase());
    const initials = (initialParts.join("") || username.charAt(0).toUpperCase() || "T").slice(0, 2);
    return {
      id: (_a2 = user.id) != null ? _a2 : null,
      firstName,
      lastName,
      fullName,
      username,
      photoUrl,
      initials
    };
  }
  function countStoredReactions(reactionsMap) {
    if (!reactionsMap || typeof reactionsMap !== "object") return 0;
    let total = 0;
    for (const val of Object.values(reactionsMap)) {
      if (Array.isArray(val)) total += val.length;
      else if (typeof val === "string" && val.trim()) total += 1;
    }
    return total;
  }
  function formatGroupShareText({ group = "", facultyShort = "", weekType = "", url = "" } = {}) {
    const parts = [];
    if (group) parts.push("Расписание группы ".concat(group).concat(facultyShort ? " (".concat(facultyShort, ")") : "", " — БТЭУ ПК"));
    else parts.push("Расписание занятий БТЭУ ПК — UNIC");
    if (weekType) parts.push("Текущая неделя: ".concat(weekType));
    if (url && /^https?:\/\//i.test(url)) parts.push(url);
    return parts.join("\n");
  }

  // public/layout-v2.js
  var DESIGN_KEY = "unic.design.v1";
  var DESIGNS = ["v2", "classic"];
  var DEFAULT_DESIGN = "v2";
  function normalizeDesign(value) {
    return DESIGNS.includes(value) ? value : DEFAULT_DESIGN;
  }
  var SPATIAL_FORM_KINDS = ["signal", "search", "chill", "exams", "calls"];
  function formRig(kind) {
    const srcByKind = {
      signal: "/assets/3d/ribbon.webp",
      search: "/assets/3d/search.webp",
      chill: "/assets/3d/flow.webp",
      exams: "/assets/3d/crystal.webp",
      calls: "/assets/3d/calls.webp"
    };
    const src = srcByKind[kind] || srcByKind.calls;
    return '<span class="sf-rig sf-rig-'.concat(kind, '" aria-hidden="true">\n      <img class="sf-model sf-model-main" src="').concat(src, '" alt="" decoding="async" onerror="this.style.display=\'none\'">\n    </span>');
  }
  function spatialForm(kind = "signal", { compact = false } = {}) {
    const safeKind = SPATIAL_FORM_KINDS.includes(kind) ? kind : "signal";
    return '<div class="sf-wrap'.concat(compact ? " is-compact" : "", '">\n      <button class="sf-stage-btn" type="button" data-spatial-form data-form-kind="').concat(safeKind, '" aria-label="Анимированная 3D-форма">\n        <span class="sf-ambient" aria-hidden="true"></span>\n        ').concat(formRig(safeKind), '\n        <span class="sf-wave" aria-hidden="true"><i></i><i></i></span>\n      </button>\n    </div>');
  }
  function gapKind(minutes2) {
    if (minutes2 >= 60) return "window";
    if (minutes2 >= 25) return "big";
    return "short";
  }
  function gapLabel(minutes2) {
    const kind = gapKind(minutes2);
    if (kind === "window") return "Окно ".concat(formatMinutes(minutes2));
    if (kind === "big") return "Большой перерыв ".concat(formatMinutes(minutes2));
    return "Перерыв ".concat(formatMinutes(minutes2));
  }
  function teacherLinks(raw) {
    return teacherParts(raw).map((part) => part.key ? '<button class="teacher-link" type="button" data-teacher="'.concat(escapeHtml(part.key), '" data-label="').concat(escapeHtml(part.text), '">').concat(escapeHtml(part.text), "</button>") : escapeHtml(part.text)).join("");
  }
  function itemKicker(item) {
    if (item.exam) return escapeHtml(item.type || "Зачёт");
    const type = item.type ? escapeHtml(item.type) : "Пара";
    return item.pair ? "".concat(type, '<span class="l2-pair">').concat(item.pair, "-я пара</span>") : type;
  }
  function pairProgress(item, minutes2) {
    const hours = pairHours({ start: item.start, end: item.end });
    const current = hours.find((h) => minutes2 >= h.from && minutes2 < h.to);
    let label;
    if (current) {
      const left = formatMinutes(current.to - minutes2);
      label = current.of === 2 ? "".concat(current.n, "-й час · ещё ").concat(left) : "Ещё ".concat(left);
    } else {
      const next = hours.find((h) => h.from > minutes2);
      label = next ? "Перемена · ещё ".concat(formatMinutes(next.from - minutes2)) : "Заканчивается";
    }
    return '<div class="l2-progress-label"><span>'.concat(escapeHtml(label), "</span><span>до ").concat(escapeHtml(item.end), "</span></div>");
  }
  function lessonBlock(item, { live, minutes: minutes2, notes }) {
    const tone = item.exam ? "exam" : typeTone(item.type);
    const room = item.room ? '<span class="l2-room">'.concat(escapeHtml(item.room), "</span>") : "";
    const teacher = item.teacher ? '<span class="l2-teacher teacher-names">'.concat(teacherLinks(item.teacher), "</span>") : "";
    const extra = item.subgroup ? '<span class="l2-sub">'.concat(escapeHtml(item.subgroup), "</span>") : "";
    const edit = item._ovKey && !item.exam ? '<button class="ov-edit" type="button" data-ov-edit="'.concat(escapeHtml(item._ovKey), '" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>') : "";
    const ownNote = item.custom ? "моя пара" : item.edited ? "изменено вами" : "";
    const noteText = [notes, ownNote].filter(Boolean).join(" · ");
    const ctxAttr = [
      'data-ctx-subject="'.concat(escapeHtml(item.subject || "Пара"), '"'),
      'data-ctx-pair="'.concat(escapeHtml(item.pair || ""), '"'),
      'data-ctx-start="'.concat(escapeHtml(item.start || ""), '"'),
      'data-ctx-end="'.concat(escapeHtml(item.end || ""), '"'),
      'data-ctx-room="'.concat(escapeHtml(item.room || ""), '"'),
      'data-ctx-teacher="'.concat(escapeHtml(item.teacher || ""), '"'),
      'data-ctx-type="'.concat(escapeHtml(item.type || ""), '"'),
      'data-ctx-sub="'.concat(escapeHtml(item.subgroup || ""), '"'),
      item._ovKey && !item.exam ? 'data-ctx-ov="'.concat(escapeHtml(item._ovKey), '"') : ""
    ].filter(Boolean).join(" ");
    return '<article class="l2-card'.concat(live ? " is-now" : "").concat(item.edited ? " is-edited" : "", '" data-tone="').concat(tone, '" ').concat(ctxAttr, ">\n      ").concat(edit, '\n      <div class="l2-kicker">').concat(itemKicker(item), '</div>\n      <h3 class="l2-subject">').concat(escapeHtml(item.subject || "Пара"), "</h3>\n      ").concat(room || teacher || extra ? '<div class="l2-meta">'.concat(room).concat(teacher).concat(extra, "</div>") : "", "\n      ").concat(noteText ? '<span class="note-chip">'.concat(escapeHtml(noteText), "</span>") : "", '\n      <div class="l2-reactions" hidden></div>\n      ').concat(live && item.end ? pairProgress(item, minutes2) : "", "\n    </article>");
  }
  function timeColumn(start, end, { state: state2 = "", minutes: minutes2 = 0 } = {}) {
    let track = "";
    if (start && end) {
      const hours = pairHours({ start, end });
      const parts = [];
      hours.forEach((h, k) => {
        const fill = state2 === "done" ? 1 : state2 === "now" ? Math.max(0, Math.min(1, (minutes2 - h.from) / (h.to - h.from))) : 0;
        parts.push('<i class="t2-hour" style="-webkit-box-flex:'.concat(h.to - h.from, ";flex:").concat(h.to - h.from, ' 1 0"><b style="height:').concat((fill * 100).toFixed(1), '%"></b></i>'));
        if (k === 0 && hours.length === 2) parts.push('<i class="t2-short" style="-webkit-box-flex:'.concat(SHORT_BREAK_MINUTES, ";flex:").concat(SHORT_BREAK_MINUTES, ' 1 0"></i>'));
      });
      track = '<span class="t2-track" aria-hidden="true">'.concat(parts.join(""), "</span>");
    }
    return '<div class="t2'.concat(state2 ? " is-".concat(state2) : "", '"><b class="t2-start">').concat(escapeHtml(start || ""), "</b>").concat(track).concat(end ? '<span class="t2-end">'.concat(escapeHtml(end), "</span>") : "", "</div>");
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
  function slotState(slot, isToday, minutes2) {
    if (!isToday || slot.items.every((item) => item.exam)) return "";
    const from = minutesOf(slot.start);
    const to = slot.end ? minutesOf(slot.end) : from;
    if (minutes2 >= to) return "done";
    if (minutes2 >= from) return "now";
    return "";
  }
  function dayRail(items, { isToday = false, minutes: minutes2 = 0, notesOf = () => "" } = {}) {
    const slots = groupSlots(items);
    const lessons = items.filter((item) => !item.exam);
    const first = slots[0];
    const lastEnd = slots.reduce((acc, slot) => slot.end && (!acc || minutesOf(slot.end) > minutesOf(acc)) ? slot.end : acc, "");
    const states = slots.map((slot) => slotState(slot, isToday, minutes2));
    const chips = [];
    if (lessons.length) chips.push('<span class="d2-chip">'.concat(pairsWord(lessons.length), "</span>"));
    if (first && lastEnd) chips.push('<span class="d2-chip">'.concat(escapeHtml(first.start), " — ").concat(escapeHtml(lastEnd), "</span>"));
    const nowIndex = states.indexOf("now");
    if (isToday && nowIndex >= 0) {
      const pair = slots[nowIndex].items[0].pair;
      chips.push('<span class="d2-chip is-live"><i></i>'.concat(pair ? "Сейчас ".concat(pair, "-я пара") : "Идёт занятие", "</span>"));
    } else if (isToday && first && minutes2 < minutesOf(first.start)) {
      chips.push('<span class="d2-chip is-soon">Начало через '.concat(formatMinutes(minutesOf(first.start) - minutes2), "</span>"));
    } else if (isToday && lastEnd && minutes2 >= minutesOf(lastEnd)) {
      chips.push('<span class="d2-chip is-done">Пары закончились</span>');
    }
    const rows = [];
    if (isToday && first && minutes2 < minutesOf(first.start) && minutesOf(first.start) - minutes2 <= 180) {
      rows.push(nextHint(first, minutesOf(first.start) - minutes2, "До первой пары"));
    }
    slots.forEach((slot, index) => {
      const st = states[index];
      const cards = slot.items.map((item) => lessonBlock(item, { live: st === "now", minutes: minutes2, notes: notesOf(item) })).join("");
      rows.push('<li class="d2-slot'.concat(st ? " is-".concat(st) : "", '" data-slot-index="').concat(index, '" style="--i:').concat(Math.min(index, 6), '">\n        ').concat(timeColumn(slot.start, slot.end, { state: st, minutes: minutes2 }), '\n        <div class="d2-cards">').concat(cards, "</div>\n      </li>"));
      const next = slots[index + 1];
      if (next && slot.end) {
        const gap = minutesOf(next.start) - minutesOf(slot.end);
        if (gap > 0) {
          const inGap = isToday && minutes2 >= minutesOf(slot.end) && minutes2 < minutesOf(next.start);
          if (inGap) {
            rows.push(nextHint(next, minutesOf(next.start) - minutes2, gapLabel(gap), gap));
          } else {
            rows.push('<li class="d2-gap is-'.concat(gapKind(gap)).concat(isToday && minutes2 >= minutesOf(next.start) ? " is-done" : "", '" style="--i:').concat(Math.min(index, 6), '"><span>').concat(escapeHtml(gapLabel(gap)), "</span>").concat(gapKind(gap) === "short" ? "" : "<small>".concat(escapeHtml(slot.end), " — ").concat(escapeHtml(next.start), "</small>"), "</li>"));
          }
        }
      }
    });
    let end = "";
    if (lastEnd) {
      end = isToday && minutes2 >= minutesOf(lastEnd) ? "На сегодня всё · хорошего вечера" : "Свободны с ".concat(lastEnd);
    }
    return '<div class="d2">\n      '.concat(chips.length ? '<div class="d2-summary">'.concat(chips.join(""), "</div>") : "", '\n      <ol class="d2-rail">').concat(rows.join(""), "</ol>\n      ").concat(end ? '<p class="d2-end">'.concat(escapeHtml(end), "</p>") : "", "\n    </div>");
  }
  function pairsWord(count) {
    const m10 = count % 10;
    const m100 = count % 100;
    if (m10 === 1 && m100 !== 11) return "".concat(count, " пара");
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return "".concat(count, " пары");
    return "".concat(count, " пар");
  }
  function spotlightKicker(item, slotIndex, state2, isToday, waitMinutes = 0) {
    if (isToday && state2 === "now") {
      return item.pair ? "Сейчас идёт · ".concat(item.pair, "-я пара") : "Сейчас идёт";
    }
    if (item.exam) return item.type || "Сессия";
    if (isToday && slotIndex === 0 && waitMinutes > 0 && waitMinutes <= 180) {
      return "До первой пары · через ".concat(formatMinutes(waitMinutes));
    }
    if (isToday && slotIndex > 0) {
      return item.pair ? "Следующая · ".concat(item.pair, "-я пара") : "Следующая пара";
    }
    if (item.pair === 1) return isToday ? "Первая пара сегодня" : "Первая пара";
    return item.pair ? "".concat(item.pair, "-я пара") : item.type || "Занятие";
  }
  function spotlightEntry(item, { isNow, minutes: minutes2, notes, showProgress = true }) {
    const details = [item.type, item.room ? "ауд. ".concat(item.room) : "", item.subgroup].filter(Boolean).map((part) => escapeHtml(part)).join(" · ");
    const teacher = item.teacher ? '<div class="v21-spot-teacher teacher-names">'.concat(teacherLinks(item.teacher), "</div>") : "";
    const edit = item._ovKey && !item.exam ? '<button class="ov-edit" type="button" data-ov-edit="'.concat(escapeHtml(item._ovKey), '" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>') : "";
    const ownNote = item.custom ? "моя пара" : item.edited ? "изменено вами" : "";
    let bar = "";
    if (showProgress && isNow && item.start && item.end) {
      const from = minutesOf(item.start);
      const to = minutesOf(item.end);
      const fill = to > from ? Math.max(0, Math.min(1, (minutes2 - from) / (to - from))) : 0;
      bar = '<div class="v21-spot-bar" aria-hidden="true"><b style="width:'.concat((fill * 100).toFixed(1), '%"></b></div>').concat(pairProgress(item, minutes2));
    }
    return '<div class="v21-spot-entry'.concat(item.edited ? " is-edited" : "", '">\n      ').concat(edit, '\n      <div class="v21-spot-sub">').concat(escapeHtml(item.subject || "Пара"), "</div>\n      ").concat(details ? '<div class="v21-spot-meta">'.concat(details, "</div>") : "", "\n      ").concat(teacher, "\n      ").concat([notes, ownNote].filter(Boolean).length ? '<span class="note-chip">'.concat(escapeHtml([notes, ownNote].filter(Boolean).join(" · ")), "</span>") : "", "\n      ").concat(bar, "\n    </div>");
  }
  function countWindows(slots) {
    let windows = 0;
    for (let i = 0; i < slots.length - 1; i += 1) {
      if (!slots[i].end) continue;
      const gap = minutesOf(slots[i + 1].start) - minutesOf(slots[i].end);
      if (gapKind(gap) === "window") windows += 1;
    }
    return windows;
  }
  function dayStepsMap(slots, states, isToday, activeIdx) {
    if (slots.length < 2) return "";
    const buttons = slots.map((slot, index) => {
      const first = slot.items[0];
      const st = states[index];
      const mark = first.exam ? examMark(first) : first.pair || index + 1;
      const isFocus = isToday && index === activeIdx && st !== "now";
      const cls = ["v21-step"];
      if (st === "now") cls.push("is-now");
      else if (st === "done") cls.push("is-done");
      else if (isFocus) cls.push("is-next");
      const title = first.subject || "Занятие";
      const stateLabel = st === "now" ? " (идёт сейчас)" : st === "done" ? " (прошла)" : "";
      const aria = "".concat(first.pair ? "".concat(first.pair, "-я пара") : "Занятие", ", ").concat(slot.start || "", ", ").concat(title).concat(stateLabel);
      return '<button class="'.concat(cls.join(" "), '" type="button" data-jump-slot="').concat(index, '" aria-label="').concat(escapeHtml(aria), '">\n        <span class="v21-step-num">').concat(escapeHtml(String(mark)), '</span>\n        <span class="v21-step-time">').concat(escapeHtml(slot.start || ""), "</span>\n      </button>");
    }).join("");
    return '<div class="v21-day-steps" role="group" aria-label="Переход к паре">'.concat(buttons, "</div>");
  }
  function daySpotlight(items, { isToday = false, minutes: minutes2 = 0, notesOf = () => "", heading = "Занятия на сегодня" } = {}) {
    const slots = groupSlots(items);
    if (!slots.length) return "";
    const states = slots.map((slot) => slotState(slot, isToday, minutes2));
    const lessons = items.filter((item) => !item.exam);
    const exams = items.filter((item) => item.exam);
    const firstSlot = slots[0];
    const lastEnd = slots.reduce((acc, slot) => slot.end && (!acc || minutesOf(slot.end) > minutesOf(acc)) ? slot.end : acc, "");
    const span = firstSlot.start && lastEnd ? "".concat(firstSlot.start, "–").concat(lastEnd) : firstSlot.start || "";
    const summaryParts = [];
    if (lessons.length) summaryParts.push(pairsWord(lessons.length));
    if (exams.length) summaryParts.push("".concat(exams.length, " ").concat(plural(exams.length, "зачёт", "зачёта", "зачётов")));
    if (span) summaryParts.push(span);
    const summaryText = summaryParts.join(" · ");
    const nowIdx = isToday ? states.indexOf("now") : -1;
    const nextIdx = isToday ? states.indexOf("") : 0;
    const hasDone = isToday && states.some((st) => st === "done");
    const allDone = isToday && nowIdx < 0 && nextIdx < 0 && hasDone;
    const inGap = isToday && nowIdx < 0 && nextIdx > 0 && slots[nextIdx - 1].end && minutes2 >= minutesOf(slots[nextIdx - 1].end) && minutes2 < minutesOf(slots[nextIdx].start);
    const beforeFirst = isToday && nowIdx < 0 && nextIdx === 0 && minutes2 < minutesOf(firstSlot.start);
    let spotCard = "";
    let activeStepIdx = nowIdx >= 0 ? nowIdx : nextIdx;
    if (isToday && nowIdx >= 0) {
      const slot = slots[nowIdx];
      const timeText = slot.end ? "".concat(slot.start, "–").concat(slot.end) : slot.start;
      const kicker = spotlightKicker(slot.items[0], nowIdx, "now", true);
      const entries = slot.items.map((item) => spotlightEntry(item, { isNow: true, minutes: minutes2, notes: notesOf(item), showProgress: true })).join("");
      const nextUp = nowIdx + 1 < slots.length ? slots[nowIdx + 1] : null;
      const nextHintLine = nextUp ? '<div class="v21-spot-meta v21-spot-next-inline">Далее в '.concat(escapeHtml(nextUp.start), ": ").concat(escapeHtml(nextUp.items[0].subject || "Пара")).concat(nextUp.items[0].room ? " · ауд. ".concat(escapeHtml(nextUp.items[0].room)) : "", "</div>") : "";
      spotCard = '<article class="v21-spot is-now" data-jump-slot="'.concat(nowIdx, '">\n        <div class="v21-spot-head">\n          <div class="v21-spot-kicker"><i class="v21-live-dot" aria-hidden="true"></i>').concat(escapeHtml(kicker), '</div>\n          <div class="v21-spot-time">').concat(escapeHtml(timeText), "</div>\n        </div>\n        ").concat(entries, "\n        ").concat(nextHintLine, "\n      </article>");
    } else if (inGap) {
      const prevSlot = slots[nextIdx - 1];
      const nextSlot = slots[nextIdx];
      const gapTotal = minutesOf(nextSlot.start) - minutesOf(prevSlot.end);
      const gapLeft = minutesOf(nextSlot.start) - minutes2;
      const fill = gapTotal > 0 ? Math.max(0, Math.min(1, 1 - gapLeft / gapTotal)) : 0;
      const nextTime = nextSlot.end ? "".concat(nextSlot.start, "–").concat(nextSlot.end) : nextSlot.start;
      const entries = nextSlot.items.map((item) => spotlightEntry(item, { isNow: false, minutes: minutes2, notes: notesOf(item), showProgress: false })).join("");
      spotCard = '<article class="v21-spot is-break" data-jump-slot="'.concat(nextIdx, '">\n        <div class="v21-spot-head">\n          <div class="v21-spot-kicker">').concat(escapeHtml(gapLabel(gapTotal)), " · через ").concat(escapeHtml(formatMinutes(gapLeft)), '</div>\n          <div class="v21-spot-time">').concat(escapeHtml(nextTime), '</div>\n        </div>\n        <div class="v21-spot-bar is-accent" aria-hidden="true"><b style="width:').concat((fill * 100).toFixed(1), '%"></b></div>\n        <div class="v21-spot-next-label">Далее по расписанию</div>\n        ').concat(entries, "\n      </article>");
    } else if (beforeFirst) {
      const wait = minutesOf(firstSlot.start) - minutes2;
      const timeText = firstSlot.end ? "".concat(firstSlot.start, "–").concat(firstSlot.end) : firstSlot.start;
      const kicker = spotlightKicker(firstSlot.items[0], 0, "", true, wait);
      const entries = firstSlot.items.map((item) => spotlightEntry(item, { isNow: false, minutes: minutes2, notes: notesOf(item), showProgress: false })).join("");
      spotCard = '<article class="v21-spot is-soon'.concat(wait > 180 ? " is-desktop-only-spot" : "", '" data-jump-slot="0">\n        <div class="v21-spot-head">\n          <div class="v21-spot-kicker">').concat(escapeHtml(kicker), '</div>\n          <div class="v21-spot-time">').concat(escapeHtml(timeText), "</div>\n        </div>\n        ").concat(entries, "\n      </article>");
    } else if (allDone) {
      activeStepIdx = -1;
      spotCard = '<article class="v21-spot is-done">\n        <div class="v21-spot-head">\n          <div class="v21-spot-kicker">Пары закончились</div>\n          <div class="v21-spot-time">'.concat(escapeHtml(lastEnd ? "с ".concat(lastEnd) : "Готово"), '</div>\n        </div>\n        <div class="v21-spot-sub">На сегодня всё</div>\n        <div class="v21-spot-meta">').concat(escapeHtml(lessons.length ? "".concat(pairsWord(lessons.length), " позади · расписание дня открыто ниже") : "Все занятия на сегодня завершены"), "</div>\n      </article>");
    } else {
      const windows = countWindows(slots);
      const firstItem = firstSlot.items[0];
      const cadence = lessons.length ? "".concat(pairsWord(lessons.length)).concat(windows ? " · ".concat(windows, " ").concat(plural(windows, "окно", "окна", "окон")) : slots.length > 1 ? " · без окон" : "") : "".concat(slots.length, " ").concat(plural(slots.length, "событие", "события", "событий"));
      const firstHint = [firstSlot.start ? "Первая в ".concat(firstSlot.start) : "", firstItem.subject, firstItem.room ? "ауд. ".concat(firstItem.room) : ""].filter(Boolean).join(" · ");
      const finishHint = lastEnd ? "Окончание занятий в ".concat(lastEnd) : "";
      spotCard = '<article class="v21-spot is-overview is-desktop-only-spot">\n        <div class="v21-spot-head">\n          <div class="v21-spot-kicker">Сводка дня</div>\n          <div class="v21-spot-time">'.concat(escapeHtml(span || firstSlot.start), '</div>\n        </div>\n        <div class="v21-spot-sub">').concat(escapeHtml(cadence), "</div>\n        ").concat(firstHint ? '<div class="v21-spot-meta v21-spot-first">'.concat(escapeHtml(firstHint), "</div>") : "", "\n        ").concat(finishHint ? '<div class="v21-spot-meta">'.concat(escapeHtml(finishHint), "</div>") : "", "\n      </article>");
    }
    const remaining = isToday ? states.filter((st) => st !== "done").length : slots.length;
    const railMeta = isToday ? remaining > 0 ? "осталось ".concat(remaining, " из ").concat(slots.length) : "день завершён" : "по порядку";
    const steps = dayStepsMap(slots, states, isToday, activeStepIdx);
    const rail = dayRail(items, { isToday, minutes: minutes2, notesOf });
    return '<div class="v21-day-grid">\n      <div class="v21-day-main">\n        <div class="v21-day-head">\n          <h2 class="v21-sec-title">'.concat(escapeHtml(heading), "</h2>\n          ").concat(summaryText ? '<span class="v21-sec-meta">'.concat(escapeHtml(summaryText), "</span>") : "", "\n        </div>\n        ").concat(spotCard, "\n        ").concat(steps, '\n      </div>\n      <div class="v21-rail-wrap is-open" id="v21DayRailWrap">\n        <div class="v21-rail-head">\n          <span>Все занятия дня</span>\n          <span>').concat(escapeHtml(railMeta), "</span>\n        </div>\n        ").concat(rail, "\n      </div>\n    </div>");
  }
  function nextHint(slot, left, title, total = 0) {
    const item = slot.items[0];
    const where = item.room ? " · ауд. ".concat(item.room) : "";
    const fill = total ? Math.max(0, Math.min(1, 1 - left / total)) : 0;
    return '<li class="d2-gap is-next">\n      <div class="d2-next-head"><span>'.concat(escapeHtml(title), "</span><b>через ").concat(escapeHtml(formatMinutes(left)), "</b></div>\n      ").concat(total ? '<div class="d2-next-bar"><b style="width:'.concat((fill * 100).toFixed(1), '%"></b></div>') : "", '\n      <div class="d2-next-what">Далее: <b>').concat(escapeHtml(item.subject || "пара"), "</b>").concat(escapeHtml(where), "</div>\n    </li>");
  }
  function examMark(item) {
    return item.type === "Консультация" || item.type === "Защита курсовой" ? "К" : "З";
  }
  function weekStrips(days, { minutes: minutes2 = 0, title = "", sub = "" } = {}) {
    const all = days.reduce((acc, day) => acc.concat(day.items.filter((item) => item.start)), []);
    let from = 9 * 60;
    let to = 18 * 60;
    if (all.length) {
      from = Math.min(from, Math.floor(Math.min(...all.map((item) => minutesOf(item.start))) / 60) * 60);
      to = Math.max(to, Math.ceil(Math.max(...all.map((item) => minutesOf(item.end || item.start) + (item.end ? 0 : 60))) / 60) * 60);
    }
    const span = to - from;
    const pct = (value) => "".concat(((value - from) / span * 100).toFixed(2), "%");
    const ticks = [];
    for (let h = Math.ceil(from / 60); h * 60 <= to; h += 1) ticks.push('<i class="w2-tick'.concat(h % 2 ? "" : " is-major", '" style="left:').concat(pct(h * 60), '"></i>'));
    const cards = days.map((day, index) => {
      const items = day.items;
      const lessons = items.filter((item) => !item.exam);
      const timed = items.filter((item) => item.start);
      const lastEnd = items.reduce((acc, item) => item.end && item.end > acc ? item.end : acc, "");
      const head = '<div class="w2-head-row">\n        <span class="w2-name"><b>'.concat(escapeHtml(day.short), "</b><span>").concat(escapeHtml(day.longDate || day.date), "</span>").concat(day.isToday ? '<em class="w2-today">Сегодня</em>' : "", '</span>\n        <span class="w2-meta">').concat(items.length ? [lessons.length ? pairsWord(lessons.length) : "", timed.length && lastEnd ? "".concat(escapeHtml(timed[0].start), "–").concat(escapeHtml(lastEnd)) : ""].filter(Boolean).join(" · ") : "пар нет", "</span>\n      </div>");
      if (!items.length) {
        return '<li class="w2-day is-empty'.concat(day.isToday ? " is-today" : "", '" style="--i:').concat(Math.min(index, 6), '">').concat(head, "</li>");
      }
      const segs = timed.map((item) => {
        const a = minutesOf(item.start);
        const b = item.end ? minutesOf(item.end) : a + 60;
        const tone = item.exam ? "exam" : typeTone(item.type);
        return '<i class="w2-seg'.concat(day.isToday && b <= minutes2 ? " is-past" : "", '" data-tone="').concat(tone, '" style="left:').concat(pct(a), ";width:calc(").concat(pct(b), " - ").concat(pct(a), ')"></i>');
      }).join("");
      const nowLine = day.isToday && minutes2 > from && minutes2 < to ? '<span class="w2-now" style="left:'.concat(pct(minutes2), '"></span>') : "";
      const rows = items.map((item) => {
        const tone = item.exam ? "exam" : typeTone(item.type);
        const done = day.isToday && item.end && minutesOf(item.end) <= minutes2;
        const live = day.isToday && item.end && minutesOf(item.start) <= minutes2 && minutes2 < minutesOf(item.end);
        const num = item.exam ? examMark(item) : item.pair || "·";
        return '<li class="w2-item'.concat(done ? " is-done" : "").concat(live ? " is-now" : "", '" data-tone="').concat(tone, '">\n          <span class="w2-num">').concat(escapeHtml(String(num)), '</span>\n          <span class="w2-time">').concat(escapeHtml(item.start || ""), '</span>\n          <span class="w2-subject">').concat(escapeHtml(item.subject || "Пара"), "</span>\n          ").concat(item.room ? '<span class="w2-room">'.concat(escapeHtml(item.room), "</span>") : "", "\n        </li>");
      }).join("");
      const aria = "".concat(day.name, ", ").concat(day.longDate || day.date, ": ").concat(lessons.length ? pairsWord(lessons.length) : "события сессии", ". Открыть день");
      return '<li class="w2-day'.concat(day.isToday ? " is-today" : "").concat(day.isPast ? " is-past" : "", '" style="--i:').concat(Math.min(index, 6), '" data-open-day="').concat(escapeHtml(day.iso), '" role="button" tabindex="0" aria-label="').concat(escapeHtml(aria), '">\n        ').concat(head, '\n        <div class="w2-bar" aria-hidden="true">').concat(ticks.join("")).concat(segs).concat(nowLine, '</div>\n        <ol class="w2-list">').concat(rows, "</ol>\n      </li>");
    }).join("");
    return '<div class="w2">\n      <div class="w2-head">\n        <button class="icon-button" type="button" data-week-shift="-1" aria-label="Предыдущая неделя"><svg class="icon"><use href="#i-chevron-left"/></svg></button>\n        <div class="w2-title"><b>'.concat(escapeHtml(title), "</b><span>").concat(escapeHtml(sub), '</span></div>\n        <button class="icon-button" type="button" data-week-shift="1" aria-label="Следующая неделя"><svg class="icon"><use href="#i-chevron-right"/></svg></button>\n      </div>\n      <div class="w2-legend" aria-hidden="true"><span data-tone="lecture">Лекция</span><span data-tone="practice">Практика</span><span data-tone="info">Инфочас</span><span data-tone="exam">Зачёт</span></div>\n      <ol class="w2-days">').concat(cards, "</ol>\n    </div>");
  }
  function callsRail(calls, segments, now) {
    if (!calls || !calls.length) {
      return '<div class="empty">'.concat(spatialForm("calls"), '<div class="empty-title">Звонки пока недоступны</div><div class="empty-sub">Расписание звонков появится, когда данные обновятся.</div></div>');
    }
    const running = now.current;
    const rows = [];
    calls.forEach((call, index) => {
      const hours = pairHours(call);
      const pairNow = running && running.pair === call.pair && running.kind !== "gap";
      const pairDone = now.minutes >= minutesOf(call.end);
      const hourRows = hours.map((h, k) => {
        const seg = segments.find((x) => x.kind === "hour" && x.pair === call.pair && x.n === h.n);
        const isNow = running === seg;
        const label = h.of === 2 ? "".concat(h.n, "-й час") : "Пара";
        const fill = isNow ? Math.max(0, Math.min(1, (now.minutes - h.from) / (h.to - h.from))) : 0;
        const row = '<div class="c2-hour'.concat(isNow ? " is-now" : "").concat(now.minutes >= h.to ? " is-done" : "", '"><span>').concat(label, "</span><b>").concat(escapeHtml(h.start), " — ").concat(escapeHtml(h.end), "</b>").concat(isNow ? '<i class="c2-fill" style="width:'.concat((fill * 100).toFixed(1), '%"></i>') : "", "</div>");
        const shortSeg = segments.find((x) => x.kind === "short" && x.pair === call.pair);
        const short = k === 0 && hours.length === 2 ? '<div class="c2-short'.concat(running === shortSeg ? " is-now" : "", '">перемена ').concat(SHORT_BREAK_MINUTES, " мин</div>") : "";
        return row + short;
      }).join("");
      rows.push('<li class="d2-slot'.concat(pairNow ? " is-now" : pairDone ? " is-done" : "", '" style="--i:').concat(Math.min(index, 6), '">\n        ').concat(timeColumn(call.start, call.end, { state: pairNow ? "now" : pairDone ? "done" : "", minutes: now.minutes }), '\n        <div class="d2-cards"><article class="l2-card c2-card').concat(pairNow ? " is-now" : "", '" data-tone="practice">\n          <div class="l2-kicker">').concat(call.pair, "-я пара").concat(pairNow ? '<span class="l2-pair">до конца '.concat(escapeHtml(formatMinutes(minutesOf(call.end) - now.minutes)), "</span>") : "", '</div>\n          <div class="c2-hours">').concat(hourRows, "</div>\n        </article></div>\n      </li>"));
      const next = calls[index + 1];
      if (next) {
        const gap = minutesOf(next.start) - minutesOf(call.end);
        const inGap = running && running.kind === "gap" && running.from === minutesOf(call.end);
        if (gap > 0) {
          rows.push('<li class="d2-gap is-'.concat(gapKind(gap)).concat(inGap ? " is-live" : "").concat(now.minutes >= minutesOf(next.start) ? " is-done" : "", '"><span>').concat(escapeHtml(gapLabel(gap)), "</span>").concat(inGap ? "<small>до ".concat(next.pair, "-й пары ").concat(escapeHtml(formatMinutes(now.left)), "</small>") : gapKind(gap) === "short" ? "" : "<small>".concat(escapeHtml(call.end), " — ").concat(escapeHtml(next.start), "</small>"), "</li>"));
        }
      }
    });
    const last = calls[calls.length - 1];
    return '<div class="d2 c2"><ol class="d2-rail">'.concat(rows.join(""), "</ol>").concat(last ? '<p class="d2-end">Окончание занятий в '.concat(escapeHtml(last.end), "</p>") : "", "</div>");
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
    if (diff < 0) return "Прошло";
    if (diff === 0) return "Сегодня";
    if (diff === 1) return "Завтра";
    if (diff === 2) return "Послезавтра";
    return "Через ".concat(diff, " ").concat(plural(diff, "день", "дня", "дней"));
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
    if (!list.length) {
      return '<div class="g2-empty">'.concat(spatialForm("search", { compact: true }), '<div class="g2-empty-title">Группа не найдена</div><div class="g2-empty-sub">По запросу «').concat(escapeHtml(query.trim()), '» ничего не нашлось. Проверьте букву и номер, например «П-11».</div><button class="g2-empty-reset" type="button" data-clear-group-search>Сбросить поиск</button></div>');
    }
    const byCourse = /* @__PURE__ */ new Map();
    for (const group of list) {
      const course = courseOf(group);
      if (!byCourse.has(course)) byCourse.set(course, []);
      byCourse.get(course).push(group);
    }
    return [...byCourse.keys()].sort((a, b) => a - b).map((course) => {
      const items = byCourse.get(course);
      const chips = items.map((group) => '<button class="g2-chip'.concat(group === selected ? " is-active" : "", '" data-group="').concat(escapeHtml(group), '" type="button" aria-pressed="').concat(group === selected, '">').concat(escapeHtml(group), "</button>")).join("");
      return '<section class="g2-course"><h3 class="g2-course-title"><b>'.concat(course ? "".concat(course, " курс") : "Другие", "</b><span>").concat(items.length, '</span></h3><div class="g2-grid">').concat(chips, "</div></section>");
    }).join("");
  }
  function calendarMarks(pairs, exams = 0) {
    if (!pairs && !exams) return "";
    const bars = Math.min(pairs, 4);
    let html = "";
    for (let i = 0; i < bars; i += 1) html += "<i></i>";
    if (exams) html += '<i class="is-exam"></i>';
    return '<span class="cal2-marks" aria-hidden="true">'.concat(html, "</span>");
  }
  function teacherDays(days, { today = "", minutes: minutes2 = 0, status = null } = {}) {
    const chip = status ? '<div class="d2-summary tv2-summary"><span class="d2-chip'.concat(status.kind === "now" ? " is-live" : status.kind === "next" ? " is-soon" : "", '">').concat(status.kind === "now" ? "<i></i>" : "").concat(escapeHtml(status.text), "</span></div>") : "";
    const filled = days.filter((day) => day.items.length);
    if (!filled.length) {
      return "".concat(chip, '<div class="g2-empty">').concat(spatialForm("chill", { compact: true }), '<div class="g2-empty-title">Свободная неделя</div><div class="g2-empty-sub">В ближайшие 7 дней пар в расписании не найдено.</div></div>');
    }
    const cards = filled.map((day, index) => {
      const isToday = day.iso === today;
      const lastEnd = day.items.reduce((acc, item) => item.end && item.end > acc ? item.end : acc, "");
      const rows = day.items.map((item) => {
        const done = isToday && item.end && minutesOf(item.end) <= minutes2;
        const live = isToday && item.end && minutesOf(item.start) <= minutes2 && minutes2 < minutesOf(item.end);
        return '<li class="tv2-item'.concat(done ? " is-done" : "").concat(live ? " is-now" : "", '" data-tone="').concat(typeTone(item.type), '">\n          <span class="tv2-time"><b>').concat(escapeHtml(item.start || ""), "</b>").concat(item.end ? "<span>".concat(escapeHtml(item.end), "</span>") : "", '</span>\n          <span class="tv2-main"><b>').concat(escapeHtml(item.subject || "Пара"), "</b>").concat(item.meta ? "<span>".concat(escapeHtml(item.meta), "</span>") : "", "</span>\n          ").concat(item.room ? '<span class="w2-room">'.concat(escapeHtml(item.room), "</span>") : "", "\n        </li>");
      }).join("");
      return '<li class="w2-day tv2-day'.concat(isToday ? " is-today" : "", '" style="--i:').concat(Math.min(index, 6), '">\n        <div class="w2-head-row">\n          <span class="w2-name"><b>').concat(escapeHtml(day.label), "</b><span>").concat(escapeHtml(day.date), '</span></span>\n          <span class="w2-meta">').concat(pairsWord(day.items.length)).concat(lastEnd ? " · ".concat(escapeHtml(day.items[0].start), "–").concat(escapeHtml(lastEnd)) : "", '</span>\n        </div>\n        <ol class="tv2-list">').concat(rows, "</ol>\n      </li>");
    }).join("");
    return "".concat(chip, '<ol class="w2-days tv2-days">').concat(cards, "</ol>");
  }
  function examKind(item) {
    if (item.type === "Консультация") return "consult";
    if (item.type === "Защита курсовой") return "defence";
    return "exam";
  }
  function examsList(items, { today = "" } = {}) {
    let month = "";
    const nextIndex = today ? items.findIndex((item) => item.date >= today) : 0;
    let prevDate = "";
    let html = "";
    const counts = {};
    for (const item of items) {
      const p = isoParts(item.date);
      const key = "".concat(p.y, "-").concat(p.m);
      counts[key] = (counts[key] || 0) + 1;
    }
    items.forEach((item, index) => {
      const p = isoParts(item.date);
      const key = "".concat(p.y, "-").concat(p.m);
      if (key !== month) {
        if (month) html += "</ol></section>";
        month = key;
        prevDate = "";
        html += '<section class="x2-month"><h3 class="x2-month-title"><b>'.concat(MONTHS_NOM[p.m - 1], " ").concat(p.y, "</b><span>").concat(counts[key], " ").concat(plural(counts[key], "событие", "события", "событий"), '</span></h3><ol class="x2-list">');
      }
      const same = item.date === prevDate;
      prevDate = item.date;
      const meta = [
        item.start ? '<span class="x2-at"><svg class="icon icon-sm"><use href="#i-clock"/></svg>'.concat(escapeHtml(item.start), "</span>") : "",
        item.room ? '<span class="x2-at"><svg class="icon icon-sm"><use href="#i-pin"/></svg>'.concat(escapeHtml(item.room), "</span>") : "",
        item.teacher ? '<span class="x2-at x2-teacher"><svg class="icon icon-sm"><use href="#i-teacher"/></svg><span>'.concat(teacherLinks(item.teacher), "</span></span>") : ""
      ].join("");
      html += '<li class="x2-item'.concat(index === nextIndex ? " is-next" : "").concat(same ? " is-same-day" : "", '" data-kind="').concat(examKind(item), '" style="--i:').concat(Math.min(index, 8), '">\n        <span class="x2-date" aria-label="').concat(p.d, " ").concat(MONTHS_GEN[p.m - 1], '"><b>').concat(p.d, "</b><span>").concat(MONTHS_SHORT[p.m - 1], "</span><em>").concat(WEEKDAYS_SHORT[p.weekday], '</em></span>\n        <span class="x2-body">\n          <span class="x2-top"><span class="x2-type">').concat(escapeHtml(item.type || "Зачёт"), '</span><span class="x2-until">').concat(escapeHtml(untilLabel(item.date, today)), '</span></span>\n          <b class="x2-subject">').concat(escapeHtml(item.subject || "Событие сессии"), '</b>\n          <span class="x2-meta">').concat(meta, "</span>\n        </span>\n      </li>");
    });
    if (month) html += "</ol></section>";
    return '<div class="x2">'.concat(html, "</div>");
  }

  // public/overrides.js
  var OVERRIDES_VERSION = 1;
  var MAX_ITEMS = 300;
  var MAX_BODY_BYTES = 64 * 1024;
  var KINDS = ["edit", "hide", "add"];
  var SCOPES = ["date", "series", "weekday"];
  var TYPES = ["Лекция", "Практика", "Лабораторная", "Семинар", "Информационный час", "Консультация"];
  var FIELD_LIMITS = { subject: 120, type: 40, room: 40, teacher: 160 };
  var EDITABLE = ["subject", "type", "room", "teacher", "start", "end", "pair"];
  var SPECIFICITY = { date: 3, series: 2, weekday: 1 };
  var ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
  function validISODate(value) {
    if (typeof value !== "string" || !ISO_DATE.test(value)) return false;
    const [year, month, day] = value.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
  }
  function emptyOverrides() {
    return { v: OVERRIDES_VERSION, updatedAt: 0, items: [] };
  }
  function localOverridesStorageKey(initData2) {
    try {
      const user = JSON.parse(new URLSearchParams(String(initData2 || "")).get("user") || "null");
      const id = Number(user == null ? void 0 : user.id);
      if (!Number.isSafeInteger(id) || id <= 0) return null;
      return "bteu.overrides.v1:".concat(id);
    } catch (e) {
      return null;
    }
  }
  function norm(value) {
    return String(value != null ? value : "").trim().toLowerCase().replace(/\s+/g, " ");
  }
  function lessonKey(lesson) {
    var _a2;
    return [(_a2 = lesson.pair) != null ? _a2 : "", norm(lesson.subject), norm(lesson.type), norm(lesson.subgroup), lesson.lang || ""].join("|");
  }
  function validTime(value) {
    return typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  }
  function minutes(value) {
    const [h, m] = value.split(":").map(Number);
    return h * 60 + m;
  }
  function newId() {
    return Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-4);
  }
  function cleanFields(raw, { full = false } = {}) {
    const fields = {};
    const src = raw && typeof raw === "object" ? raw : {};
    for (const key of EDITABLE) {
      if (!(key in src)) continue;
      const value = src[key];
      if (key === "pair") {
        if (value === "" || value === null) continue;
        const n = Number(value);
        if (!Number.isInteger(n) || n < 1 || n > 9) return { error: "Номер пары — от 1 до 9" };
        fields.pair = n;
      } else if (key === "start" || key === "end") {
        if (!validTime(value)) return { error: "Время — в формате ЧЧ:ММ" };
        fields[key] = value;
      } else {
        const text = String(value != null ? value : "").trim().replace(/\s+/g, " ");
        if (text.length > FIELD_LIMITS[key]) return { error: "Слишком длинное поле «".concat(key, "»") };
        fields[key] = text;
      }
    }
    if ("subject" in fields && !fields.subject) return { error: "Укажите название пары" };
    if (full) {
      if (!fields.subject) return { error: "Укажите название пары" };
      if (!fields.start || !fields.end) return { error: "Укажите начало и конец пары" };
    }
    if (fields.start && fields.end && minutes(fields.end) <= minutes(fields.start)) {
      return { error: "Конец пары должен быть позже начала" };
    }
    return { fields };
  }
  function sanitizeItem(raw) {
    if (!raw || typeof raw !== "object") return null;
    if (!KINDS.includes(raw.kind) || !SCOPES.includes(raw.scope)) return null;
    const id = typeof raw.id === "string" && /^[a-z0-9]{6,20}$/.test(raw.id) ? raw.id : null;
    const group = typeof raw.group === "string" && raw.group.length > 0 && raw.group.length <= 40 ? raw.group : null;
    if (!id || !group) return null;
    const item = { id, group, kind: raw.kind, scope: raw.scope };
    if (validISODate(raw.date)) item.date = raw.date;
    if (raw.scope === "date" && !item.date) return null;
    const weekday = Number(raw.weekday);
    if (!Number.isInteger(weekday) || weekday < 1 || weekday > 7) return null;
    item.weekday = weekday;
    if (raw.weekType === "над чертой" || raw.weekType === "под чертой") item.weekType = raw.weekType;
    if (raw.scope === "series" && !item.weekType) return null;
    if (typeof raw.title === "string" && raw.title.trim()) item.title = raw.title.trim().slice(0, 120);
    if (raw.kind !== "add") {
      if (typeof raw.key !== "string" || !raw.key || raw.key.length > 400) return null;
      item.key = raw.key;
    }
    if (raw.kind === "hide") {
      item.fields = {};
      return item;
    }
    const { fields, error } = cleanFields(raw.fields, { full: raw.kind === "add" });
    if (error) return null;
    if (raw.kind === "edit" && !Object.keys(fields).length) return null;
    item.fields = fields;
    return item;
  }
  function sanitizeOverrides(raw) {
    const out = emptyOverrides();
    if (!raw || typeof raw !== "object") return out;
    const updatedAt = Number(raw.updatedAt);
    out.updatedAt = Number.isFinite(updatedAt) && updatedAt > 0 ? Math.floor(updatedAt) : 0;
    const seen = /* @__PURE__ */ new Set();
    for (const candidate of Array.isArray(raw.items) ? raw.items : []) {
      if (out.items.length >= MAX_ITEMS) break;
      const item = sanitizeItem(candidate);
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id);
      out.items.push(item);
    }
    return out;
  }
  function matchScope(item, ctx) {
    if (item.scope === "date") return item.date === ctx.iso;
    if (item.weekday !== ctx.weekday) return false;
    if (item.scope === "series") return Boolean(ctx.weekType) && item.weekType === ctx.weekType;
    return true;
  }
  function applyOverrides(lessons, ctx, overrides, group) {
    const items = ((overrides == null ? void 0 : overrides.items) || []).filter((item) => item.group === group && matchScope(item, ctx));
    const out = [];
    for (const lesson of lessons || []) {
      const key = lessonKey(lesson);
      const candidates = items.filter((item) => item.kind !== "add" && item.key === key);
      candidates.sort((a, b) => SPECIFICITY[a.scope] - SPECIFICITY[b.scope]);
      const top = candidates[candidates.length - 1];
      if (top && top.kind === "hide") continue;
      if (top) {
        out.push(__spreadProps(__spreadValues(__spreadValues({}, lesson), top.fields), { edited: true, _ovKey: key, _ovId: top.id, _orig: __spreadValues({}, lesson) }));
      } else {
        out.push(__spreadProps(__spreadValues({}, lesson), { _ovKey: key }));
      }
    }
    for (const item of items) {
      if (item.kind !== "add") continue;
      const f = item.fields;
      out.push({
        pair: f.pair || "",
        start: f.start,
        end: f.end,
        subject: f.subject,
        type: f.type || "",
        room: f.room || "",
        teacher: f.teacher || "",
        custom: true,
        edited: true,
        _ovKey: "add:".concat(item.id),
        _ovId: item.id
      });
    }
    return out.sort((a, b) => {
      const aStart = validTime(a.start) ? minutes(a.start) : Number.MAX_SAFE_INTEGER;
      const bStart = validTime(b.start) ? minutes(b.start) : Number.MAX_SAFE_INTEGER;
      return aStart - bStart || Number(a.pair || 0) - Number(b.pair || 0);
    });
  }
  function upsertOverride(overrides, item) {
    const sameAnchor = (other) => item.scope === "date" ? other.date === item.date : other.weekday === item.weekday && (item.scope !== "series" || other.weekType === item.weekType);
    const same = (other) => item.kind === "add" ? other.id === item.id : other.kind !== "add" && other.group === item.group && other.key === item.key && other.scope === item.scope && sameAnchor(other);
    const items = ((overrides == null ? void 0 : overrides.items) || []).filter((other) => !same(other));
    items.push(item);
    return { v: OVERRIDES_VERSION, updatedAt: Date.now(), items: items.slice(-MAX_ITEMS) };
  }
  function removeOverride(overrides, id) {
    return {
      v: OVERRIDES_VERSION,
      updatedAt: Date.now(),
      items: ((overrides == null ? void 0 : overrides.items) || []).filter((item) => item.id !== id)
    };
  }
  function clearGroupOverrides(overrides, group) {
    return {
      v: OVERRIDES_VERSION,
      updatedAt: Date.now(),
      items: ((overrides == null ? void 0 : overrides.items) || []).filter((item) => item.group !== group)
    };
  }
  function countForGroup(overrides, group) {
    return ((overrides == null ? void 0 : overrides.items) || []).filter((item) => item.group === group).length;
  }
  var PORTABLE_OVERRIDES_FORMAT = "unic-overrides-v1";
  function exportOverridesJson(overrides, group = null) {
    const clean = sanitizeOverrides(overrides);
    const items = group ? clean.items.filter((it) => it.group === group) : clean.items;
    return JSON.stringify({
      format: PORTABLE_OVERRIDES_FORMAT,
      version: OVERRIDES_VERSION,
      exportedAt: Date.now(),
      group: group || null,
      items
    }, null, 2);
  }
  function importOverridesJson(existingOverrides, jsonString, targetGroup = null) {
    if (typeof jsonString !== "string" || !jsonString.trim()) {
      return { ok: false, error: "Пустой файл или текст" };
    }
    let payload;
    try {
      payload = JSON.parse(jsonString);
    } catch (e) {
      return { ok: false, error: "Некорректный JSON" };
    }
    if (!payload || typeof payload !== "object") {
      return { ok: false, error: "Неверная структура данных" };
    }
    const rawItems = Array.isArray(payload.items) ? payload.items : [];
    if (!rawItems.length) {
      return { ok: false, error: "В файле нет записей для импорта" };
    }
    const current = sanitizeOverrides(existingOverrides);
    let importedCount = 0;
    let skippedCount = 0;
    let next = __spreadProps(__spreadValues({}, current), { items: [...current.items] });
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
      skippedCount
    };
  }

  // public/overrides-ui.js
  var DAY_LABELS = ["", "по понедельникам", "по вторникам", "по средам", "по четвергам", "по пятницам", "по субботам", "по воскресеньям"];
  function createOverridesController(ctx) {
    const {
      state: state2,
      initData: initData2,
      store: store2,
      el: el2,
      dom: dom2,
      dayData: dayData2,
      renderAll: renderAll2,
      fetchJson: fetchJson2,
      INIT_DATA_HEADER: INIT_DATA_HEADER2,
      haptic: haptic2,
      formatCalendarDate: formatCalendarDate2,
      ruDate: ruDate2,
      escapeHtml: escapeHtml2,
      showOverlay: showOverlay2,
      hideOverlay: hideOverlay2,
      isOverlayOpen: isOverlayOpen2,
      syncTelegramBackButton: syncTelegramBackButton2
    } = ctx;
    const storageKey = localOverridesStorageKey(initData2) || "bteu.overrides.v1:web";
    const form = { add: false, lesson: null, iso: "" };
    let syncTimer = null;
    let resetArmed = false;
    let returnFocus = null;
    let wired = false;
    function loadLocal() {
      if (!storageKey) return emptyOverrides();
      try {
        return sanitizeOverrides(JSON.parse(store2.get(storageKey) || "null"));
      } catch (e) {
        return emptyOverrides();
      }
    }
    state2.overrides = loadLocal();
    function save(next) {
      var _a2;
      const clean = sanitizeOverrides(next);
      clean.updatedAt = Math.max(Date.now(), Number(((_a2 = state2.overrides) == null ? void 0 : _a2.updatedAt) || 0) + 1);
      state2.overrides = clean;
      if (storageKey) store2.set(storageKey, JSON.stringify(clean));
      clearTimeout(syncTimer);
      syncTimer = setTimeout(() => {
        push();
      }, 500);
    }
    function adopt(remote) {
      state2.overrides = sanitizeOverrides(remote);
      if (storageKey) store2.set(storageKey, JSON.stringify(state2.overrides));
      renderAll2();
    }
    function push() {
      if (!initData2 || !storageKey) return Promise.resolve(false);
      return fetchJson2("/api/me/overrides", {
        method: "PUT",
        headers: { "content-type": "application/json", [INIT_DATA_HEADER2]: initData2 },
        body: JSON.stringify({ overrides: state2.overrides })
      }, 8e3).then((result) => {
        var _a2;
        if (result.status === 409 && ((_a2 = result.data) == null ? void 0 : _a2.overrides)) adopt(result.data.overrides);
        return result.ok;
      }).catch(() => false);
    }
    function sync() {
      if (!initData2 || !storageKey) return Promise.resolve();
      return fetchJson2("/api/me/overrides", {
        headers: { [INIT_DATA_HEADER2]: initData2 }
      }, 5e3).then((result) => {
        if (!result.ok || !result.data) return;
        const remote = sanitizeOverrides(result.data.overrides);
        if (remote.updatedAt > state2.overrides.updatedAt) adopt(remote);
        else if (state2.overrides.updatedAt > remote.updatedAt) push();
      }).catch(() => {
      });
    }
    function contextFor(iso) {
      var _a2, _b, _c, _d, _e;
      const weekday = isoWeekday(fromISODate(iso));
      const group = (_b = (_a2 = state2.data) == null ? void 0 : _a2.groups) == null ? void 0 : _b[state2.group];
      const weekType = (group == null ? void 0 : group.form) === "заочная" || weekday === 7 ? null : resolveWeekType(iso, (_c = state2.data) == null ? void 0 : _c.weekCalendar, (_e = (_d = state2.data) == null ? void 0 : _d.meta) == null ? void 0 : _e.semesterStart) || null;
      return { iso, weekday, weekType };
    }
    function apply(lessons, context, groupName) {
      var _a2, _b;
      const group = (_b = (_a2 = state2.data) == null ? void 0 : _a2.groups) == null ? void 0 : _b[groupName];
      const weekType = (group == null ? void 0 : group.form) === "заочная" || context.weekday === 7 ? null : context.weekType;
      return applyOverrides(lessons, __spreadProps(__spreadValues({}, context), { weekType }), state2.overrides, groupName);
    }
    function addControls() {
      var _a2;
      if (!dom2.scheduleBody || state2.view === "week" || state2.error || !state2.data || !state2.group) return;
      if (!((_a2 = state2.data.groups) == null ? void 0 : _a2[state2.group]) || dom2.scheduleBody.querySelector(".ov-bar")) return;
      dom2.scheduleBody.insertAdjacentHTML(
        "beforeend",
        '<div class="ov-bar"><button class="ov-add" type="button" data-ov-add><svg class="icon icon-sm" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить свою пару</span></button><span class="ov-private-note">Эти изменения видны только вам</span></div>'
      );
    }
    function updateRow() {
      const sub = el2("profileOvSub");
      if (!sub) return;
      const count = state2.group ? countForGroup(state2.overrides, state2.group) : 0;
      const mod10 = count % 10;
      const mod100 = count % 100;
      const word = mod10 === 1 && mod100 !== 11 ? "правка" : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? "правки" : "правок";
      sub.textContent = count ? count + " " + word + " · только у вас" : "пока нет изменений";
    }
    function showError(message) {
      const box = el2("ovError");
      box.textContent = message || "";
      box.hidden = !message;
    }
    function selectedScope() {
      var _a2;
      return ((_a2 = document.querySelector('input[name="ovScope"]:checked')) == null ? void 0 : _a2.value) || "date";
    }
    function baseItem(scope) {
      const context = contextFor(form.iso);
      const item = { id: newId(), group: state2.group, scope, date: form.iso, weekday: context.weekday };
      if (context.weekType) item.weekType = context.weekType;
      return item;
    }
    function closeSheet2() {
      hideOverlay2(dom2.ovBackdrop);
      syncTelegramBackButton2();
      if (returnFocus == null ? void 0 : returnFocus.focus) returnFocus.focus();
      returnFocus = null;
    }
    function openSheet2({ key = null, add = false } = {}) {
      if (!state2.data || !state2.group || !dom2.ovBackdrop) return;
      const iso = state2.date;
      const lesson = add ? null : dayData2(iso).lessons.find((item) => item._ovKey === key);
      if (!add && !lesson) return;
      form.add = add;
      form.lesson = lesson;
      form.iso = iso;
      const context = contextFor(iso);
      el2("ovTitle").textContent = add ? "Новая пара" : lesson.custom ? "Моя пара" : "Изменить пару";
      el2("ovHint").textContent = formatCalendarDate2(iso) + (context.weekType ? " · " + context.weekType : "") + ". Изменения сохраняются только в вашем расписании.";
      el2("ovSubject").value = (lesson == null ? void 0 : lesson.subject) || "";
      el2("ovStart").value = (lesson == null ? void 0 : lesson.start) || "";
      el2("ovEnd").value = (lesson == null ? void 0 : lesson.end) || "";
      el2("ovRoom").value = (lesson == null ? void 0 : lesson.room) || "";
      el2("ovTeacher").value = (lesson == null ? void 0 : lesson.teacher) || "";
      const currentType = (lesson == null ? void 0 : lesson.type) || (add ? "Практика" : "");
      const types = TYPES.includes(currentType) || !currentType ? TYPES : TYPES.concat(currentType);
      el2("ovType").innerHTML = ['<option value="">Без типа</option>'].concat(types.map((type) => '<option value="' + escapeHtml2(type) + '"' + (type === currentType ? " selected" : "") + ">" + escapeHtml2(type) + "</option>")).join("");
      const existing = (lesson == null ? void 0 : lesson._ovId) ? state2.overrides.items.find((item) => item.id === lesson._ovId) : null;
      const scopes = [
        ["date", "Только " + ruDate2(iso)],
        context.weekType ? ["series", DAY_LABELS[context.weekday] + " на неделе «" + context.weekType + "»"] : null,
        ["weekday", DAY_LABELS[context.weekday] + ", на обеих неделях"]
      ].filter(Boolean);
      const chosen = existing && scopes.some((scope) => scope[0] === existing.scope) ? existing.scope : "date";
      el2("ovScope").innerHTML = "<legend>Когда действует</legend>" + scopes.map(([value, label]) => '<label class="ov-radio"><input type="radio" name="ovScope" value="' + value + '"' + (value === chosen ? " checked" : "") + "><span>" + escapeHtml2(label) + "</span></label>").join("");
      el2("ovHide").hidden = add;
      el2("ovHide").querySelector("span").textContent = (lesson == null ? void 0 : lesson.custom) ? "Удалить мою пару" : "Убрать пару";
      el2("ovReset").hidden = add || !lesson || !lesson.edited || Boolean(lesson.custom);
      showError("");
      syncQuickTags();
      returnFocus = document.activeElement;
      showOverlay2(dom2.ovBackdrop);
      syncTelegramBackButton2();
      el2("ovSubject").focus();
    }
    function syncQuickTags() {
      const container = el2("ovQuickTags");
      const input = el2("ovSubject");
      if (!container || !input) return;
      const text = String(input.value || "").toLowerCase();
      container.querySelectorAll("[data-quick-tag]").forEach((chip) => {
        const tag = String(chip.dataset.quickTag || "").toLowerCase();
        const active = Boolean(tag) && text.includes("[".concat(tag, "]"));
        chip.classList.toggle("is-active", active);
        chip.setAttribute("aria-pressed", String(active));
      });
    }
    function closeList() {
      hideOverlay2(dom2.ovListBackdrop);
      syncTelegramBackButton2();
      if (returnFocus == null ? void 0 : returnFocus.focus) returnFocus.focus();
      returnFocus = null;
    }
    function itemText(item) {
      const when = item.scope === "date" ? ruDate2(item.date) : item.scope === "series" ? DAY_LABELS[item.weekday] + " · " + item.weekType : DAY_LABELS[item.weekday];
      const fields = item.fields || {};
      if (item.kind === "add") return { title: "+ " + fields.subject, detail: fields.start + "–" + fields.end + " · " + when };
      if (item.kind === "hide") return { title: "Убрана: " + (item.title || "пара"), detail: when };
      const parts = [];
      if (fields.subject) parts.push("«" + fields.subject + "»");
      if (fields.start || fields.end) parts.push((fields.start || "…") + "–" + (fields.end || "…"));
      if ("room" in fields) parts.push(fields.room ? "ауд. " + fields.room : "без аудитории");
      if ("teacher" in fields) parts.push(fields.teacher || "без преподавателя");
      if (fields.type) parts.push(fields.type);
      return { title: "Изменена: " + (item.title || "пара"), detail: parts.join(" · ") + " · " + when };
    }
    function renderList() {
      const items = state2.overrides.items.filter((item) => item.group === state2.group);
      const box = el2("ovListBody");
      resetArmed = false;
      if (!items.length) {
        box.innerHTML = '<p class="ov-empty">Здесь появятся ваши изменения. Нажмите карандаш на паре или добавьте свою пару на экране расписания.</p>';
        return;
      }
      box.innerHTML = '<ul class="ov-list">' + items.map((item) => {
        const text = itemText(item);
        return '<li class="ov-item"><div><b>' + escapeHtml2(text.title) + "</b><span>" + escapeHtml2(text.detail) + '</span></div><button class="ov-del" type="button" data-ov-del="' + escapeHtml2(item.id) + '">Убрать</button></li>';
      }).join("") + '</ul><button class="button ov-reset-all" type="button" id="ovResetAll"><span>Сбросить все правки</span></button>';
    }
    function openList() {
      renderList();
      returnFocus = document.activeElement;
      showOverlay2(dom2.ovListBackdrop);
      syncTelegramBackButton2();
      el2("ovListClose").focus();
    }
    function commit(next) {
      save(next);
      closeSheet2();
      renderAll2();
    }
    function saveForm() {
      const raw = {
        subject: el2("ovSubject").value,
        start: el2("ovStart").value,
        end: el2("ovEnd").value,
        type: el2("ovType").value,
        room: el2("ovRoom").value,
        teacher: el2("ovTeacher").value
      };
      if (!raw.subject.trim()) return showError("Укажите название пары");
      const time = cleanFields({ start: raw.start, end: raw.end });
      if (time.error) return showError(time.error);
      const scope = selectedScope();
      const lesson = form.lesson;
      const previous = (lesson == null ? void 0 : lesson._ovId) ? state2.overrides.items.find((entry) => entry.id === lesson._ovId) : null;
      let item;
      if (form.add || (lesson == null ? void 0 : lesson.custom)) {
        const checked = cleanFields(raw, { full: true });
        if (checked.error) return showError(checked.error);
        item = __spreadProps(__spreadValues({}, baseItem(scope)), { id: (previous == null ? void 0 : previous.id) || newId(), kind: "add", fields: checked.fields, title: checked.fields.subject });
      } else {
        const original = lesson._orig || lesson;
        const changed = {};
        ["subject", "type", "room", "teacher", "start", "end"].forEach((field) => {
          var _a2;
          if (raw[field].trim() !== String((_a2 = original[field]) != null ? _a2 : "")) changed[field] = raw[field];
        });
        if (!Object.keys(changed).length) {
          if (previous) return commit(removeOverride(state2.overrides, previous.id));
          return closeSheet2();
        }
        const checked = cleanFields(changed);
        if (checked.error) return showError(checked.error);
        item = __spreadProps(__spreadValues({}, baseItem(scope)), { id: (previous == null ? void 0 : previous.id) || newId(), kind: "edit", key: lesson._ovKey, fields: checked.fields, title: original.subject });
      }
      const clean = sanitizeItem(item);
      if (!clean) return showError("Не удалось сохранить: проверьте поля");
      const base = previous ? removeOverride(state2.overrides, previous.id) : state2.overrides;
      commit(upsertOverride(base, clean));
    }
    function hideLesson() {
      const lesson = form.lesson;
      if (!lesson) return;
      if (lesson.custom) return commit(removeOverride(state2.overrides, lesson._ovId));
      const clean = sanitizeItem(__spreadProps(__spreadValues({}, baseItem(selectedScope())), {
        kind: "hide",
        key: lesson._ovKey,
        fields: {},
        title: (lesson._orig || lesson).subject
      }));
      if (!clean) return showError("Не удалось убрать пару");
      const previous = lesson._ovId ? state2.overrides.items.find((entry) => entry.id === lesson._ovId) : null;
      const base = previous ? removeOverride(state2.overrides, previous.id) : state2.overrides;
      commit(upsertOverride(base, clean));
    }
    function resetLesson() {
      const lesson = form.lesson;
      if (lesson == null ? void 0 : lesson._ovId) commit(removeOverride(state2.overrides, lesson._ovId));
    }
    function closeTop() {
      if (isOverlayOpen2(dom2.ovBackdrop)) {
        closeSheet2();
        return true;
      }
      if (isOverlayOpen2(dom2.ovListBackdrop)) {
        closeList();
        return true;
      }
      return false;
    }
    function wire() {
      var _a2, _b;
      if (wired) return;
      wired = true;
      el2("ovClose").addEventListener("click", closeSheet2);
      dom2.ovBackdrop.addEventListener("click", (event) => {
        if (event.target === dom2.ovBackdrop) closeSheet2();
      });
      (_a2 = el2("ovQuickTags")) == null ? void 0 : _a2.addEventListener("click", (event) => {
        const chip = event.target.closest("[data-quick-tag]");
        const input = el2("ovSubject");
        if (!chip || !input) return;
        input.value = toggleQuickTag(input.value, chip.dataset.quickTag);
        haptic2();
        syncQuickTags();
      });
      (_b = el2("ovSubject")) == null ? void 0 : _b.addEventListener("input", syncQuickTags);
      el2("ovSave").addEventListener("click", saveForm);
      el2("ovHide").addEventListener("click", hideLesson);
      el2("ovReset").addEventListener("click", resetLesson);
      el2("ovListClose").addEventListener("click", closeList);
      dom2.ovListBackdrop.addEventListener("click", (event) => {
        if (event.target === dom2.ovListBackdrop) {
          closeList();
          return;
        }
        const remove = event.target.closest("[data-ov-del]");
        if (remove) {
          save(removeOverride(state2.overrides, remove.dataset.ovDel));
          renderList();
          renderAll2();
          return;
        }
        if (event.target.closest("#ovResetAll")) {
          const button = el2("ovResetAll");
          if (!resetArmed) {
            resetArmed = true;
            button.querySelector("span").textContent = "Нажмите ещё раз для сброса";
            return;
          }
          save(clearGroupOverrides(state2.overrides, state2.group));
          renderList();
          renderAll2();
        }
      });
      el2("rowOverrides").addEventListener("click", openList);
      document.addEventListener("click", (event) => {
        const edit = event.target.closest("[data-ov-edit]");
        if (edit) {
          event.preventDefault();
          event.stopPropagation();
          haptic2();
          openSheet2({ key: edit.dataset.ovEdit });
          return;
        }
        if (event.target.closest("[data-ov-add]")) {
          event.preventDefault();
          event.stopPropagation();
          haptic2();
          openSheet2({ add: true });
        }
      }, true);
      document.addEventListener("keydown", (event) => {
        if (event.key === "Escape" && closeTop()) event.preventDefault();
      });
    }
    const exportJson = () => exportOverridesJson(state2.overrides, state2.group);
    const importJson = (jsonString) => {
      const res = importOverridesJson(state2.overrides, jsonString, state2.group);
      if (res.ok) {
        save(res.overrides);
        renderAll2();
      }
      return res;
    };
    const controller = {
      apply,
      addControls,
      updateRow,
      sync,
      wire,
      isOpen: () => isOverlayOpen2(dom2.ovBackdrop) || isOverlayOpen2(dom2.ovListBackdrop),
      closeTop,
      exportJson,
      importJson
    };
    if (typeof window !== "undefined") window.UnicOverrides = controller;
    return controller;
  }

  // public/app.js
  var DATA_URL = "/data/schedule.json";
  var APP_VERSION = "0.7.1";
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
      overrideController.addControls();
    } else if (state.screen === "schedule") {
      renderLiveCard({ quiet: true });
      renderLiveIsland();
      refreshLessonTimeStates(now);
      if (state.view === "day" && state.dayTimelineSource) {
        renderDayTimeline(state.dayTimelineSource.lessons, state.dayTimelineSource.iso, { quiet: true });
      }
    }
  }, 3e4);
  var GROUP_KEY = "bteu.group";
  var LANG_KEY = "bteu.lang";
  var VIEW_KEY = "bteu.view";
  var PENDING_KEY = "bteu.sync";
  var PREF_LIVE_ISLAND = "unic.pref.liveIsland.v1";
  var PREF_COMPACT_DAY = "unic.pref.compactDay.v1";
  var PREF_HAPTICS = "unic.pref.haptics.v1";
  var REACTIONS_KEY = "unic.reactions.v1";
  var REACTION_META = [
    { id: "seen", label: "✓ Был" },
    { id: "hw", label: "⚠ ДЗ" },
    { id: "pin", label: "📌 Важно" }
  ];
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
    view: "day",
    screen: null,
    previousScreen: "schedule",
    picker: { faculty: null, group: null, lang: null, query: "" },
    error: null,
    sending: false,
    feedbackTopic: "schedule",
    wantReply: false,
    dayTimelineSource: null,
    sessionFilter: "all",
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
    ovBackdrop: el("ovBackdrop"),
    ovListBackdrop: el("ovListBackdrop"),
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
  var overrideController = createOverridesController({
    state,
    initData,
    store,
    el,
    dom,
    dayData,
    renderAll,
    fetchJson,
    INIT_DATA_HEADER,
    haptic,
    formatCalendarDate,
    ruDate,
    escapeHtml,
    showOverlay,
    hideOverlay,
    isOverlayOpen,
    syncTelegramBackButton
  });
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
  function tgSupports(version) {
    return Boolean(tg) && (typeof tg.isVersionAtLeast !== "function" || tg.isVersionAtLeast(version));
  }
  function readBoolPref(key, fallback) {
    const raw = store.get(key);
    if (raw === "true") return true;
    if (raw === "false") return false;
    return fallback;
  }
  function applyBehaviorPrefs() {
    var _a2, _b, _c;
    const liveOn = readBoolPref(PREF_LIVE_ISLAND, true);
    const compactOn = readBoolPref(PREF_COMPACT_DAY, false);
    const hapticsOn = readBoolPref(PREF_HAPTICS, true);
    if (compactOn) document.documentElement.setAttribute("data-compact-day", "true");
    else document.documentElement.removeAttribute("data-compact-day");
    (_a2 = el("prefLiveIslandSwitch")) == null ? void 0 : _a2.setAttribute("aria-checked", String(liveOn));
    (_b = el("prefCompactDaySwitch")) == null ? void 0 : _b.setAttribute("aria-checked", String(compactOn));
    (_c = el("prefHapticsSwitch")) == null ? void 0 : _c.setAttribute("aria-checked", String(hapticsOn));
    renderLiveIsland();
  }
  function haptic(style = "light") {
    var _a2, _b;
    if (!readBoolPref(PREF_HAPTICS, true)) return;
    if (!tgSupports("6.1")) return;
    try {
      (_b = (_a2 = tg == null ? void 0 : tg.HapticFeedback) == null ? void 0 : _a2.impactOccurred) == null ? void 0 : _b.call(_a2, style);
    } catch (e) {
    }
  }
  function hapticResult(type = "success") {
    var _a2, _b;
    if (!readBoolPref(PREF_HAPTICS, true)) return;
    if (!tgSupports("6.1")) return;
    try {
      (_b = (_a2 = tg == null ? void 0 : tg.HapticFeedback) == null ? void 0 : _a2.notificationOccurred) == null ? void 0 : _b.call(_a2, type);
    } catch (e) {
    }
  }
  function initTelegram() {
    var _a2, _b, _c, _d, _e;
    if (!tg) return;
    try {
      tg.ready();
      tg.expand();
      if (tgSupports("6.1")) {
        if ((_a2 = window.UnicTheme) == null ? void 0 : _a2.apply) {
          window.UnicTheme.apply();
        } else {
          (_b = tg.setHeaderColor) == null ? void 0 : _b.call(tg, "#0c1220");
          (_c = tg.setBackgroundColor) == null ? void 0 : _c.call(tg, "#0c1220");
        }
        (_d = tg.BackButton) == null ? void 0 : _d.onClick(() => {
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
          if ((state.screen === "picker" || state.screen === "feedback") && state.group) {
            showScreen("schedule");
          }
        });
        syncTelegramBackButton();
      }
      if (tgSupports("7.7")) {
        (_e = tg.disableVerticalSwipes) == null ? void 0 : _e.call(tg);
      }
    } catch (error) {
      console.warn("Telegram WebApp недоступен", error);
    }
  }
  var FETCH_TIMEOUT_MS = 1e4;
  var FETCH_ATTEMPTS = 2;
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
          diag = " len=".concat(text.length, " head=").concat(JSON.stringify(text.slice(0, 40)));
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
      lastDataError = code;
      showScreen("gate");
      renderGate("data_unavailable");
      markReady();
    } catch (inner) {
      if (window.__bteuFail) window.__bteuFail("Не удалось запустить приложение", "Закройте мини-приложение и откройте его заново.", code);
    }
  }
  function showDataWarning(message, { retry = false } = {}) {
    const box = el("dataWarning");
    if (!box) return;
    box.innerHTML = '<span class="data-warning-dot" aria-hidden="true"></span><span class="data-warning-text">'.concat(escapeHtml(message), "</span>").concat(retry ? '<button class="data-warning-btn" type="button" data-retry-online>Обновить</button>' : "", '<button class="data-warning-close" type="button" data-dismiss-warning aria-label="Скрыть предупреждение"><svg class="icon icon-sm"><use href="#i-close"/></svg></button>');
    box.hidden = false;
  }
  function hideDataWarning() {
    const box = el("dataWarning");
    if (!box) return;
    box.hidden = true;
    box.innerHTML = "";
  }
  async function finalizeLoadedData({ targetScreen = null, restoring = null, pendingSync = false } = {}) {
    var _a2, _b, _c;
    if (!state.group && restoring && state.data) {
      const restored = await restoring;
      if (restored && restored.group) {
        state.group = restored.group;
        if (restored.lang && !state.lang) state.lang = restored.lang;
      }
    }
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
    if (targetScreen) {
      if (targetScreen === "picker") {
        openPickerScreen();
        return;
      }
      if (targetScreen === "feedback") renderFeedback();
      showScreen(targetScreen);
      return;
    }
    if (state.screen === "gate") {
      showScreen(state.previousScreen && state.previousScreen !== "gate" ? state.previousScreen : "schedule");
    }
  }
  async function loadData({ fromBoot = false } = {}) {
    state.data = null;
    state.error = null;
    renderSkeletons();
    const requestOptions = initData ? { headers: { [INIT_DATA_HEADER]: initData } } : {};
    for (let attempt = 1; attempt <= FETCH_ATTEMPTS; attempt += 1) {
      try {
        const result = await fetchJson(DATA_URL, requestOptions);
        const data = result.data;
        if (!result.ok || !data || !data.groups || !data.faculties) throw new Error("HTTP " + result.status + (result.diag || ""));
        state.data = data;
        state.error = null;
        hideDataWarning();
        if (!fromBoot) await finalizeLoadedData();
        return;
      } catch (error) {
        lastDataError = error && error.message ? error.message : "network";
        console.warn("Не удалось загрузить расписание (попытка " + attempt + " из " + FETCH_ATTEMPTS + ")", error);
        if (attempt < FETCH_ATTEMPTS) await new Promise((resolve) => setTimeout(resolve, 1500 * attempt));
      }
    }
    state.data = null;
    state.error = "data_unavailable";
    showScreen("gate");
    renderGate(state.error);
    markReady();
  }
  var TAB_BY_SCREEN = { schedule: 0, calls: 0, exams: 1, profile: 2 };
  var TAB_SCREENS = ["schedule", "exams", "profile"];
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
    if (!(tg == null ? void 0 : tg.BackButton) || !tgSupports("6.1")) return;
    const overlayOpen = dom.datePickerBackdrop && isOverlayOpen(dom.datePickerBackdrop) || dom.teacherBackdrop && isOverlayOpen(dom.teacherBackdrop) || dom.sheetBackdrop && isOverlayOpen(dom.sheetBackdrop) || overrideController.isOpen();
    const nestedScreen = state.group && (state.screen === "picker" || state.screen === "feedback");
    if (overlayOpen || nestedScreen) tg.BackButton.show();
    else tg.BackButton.hide();
  }
  function showScreen(name) {
    var _a2;
    const previous = state.screen;
    if (previous && previous !== name && previous !== "picker" && previous !== "feedback" && previous !== "gate") {
      state.previousScreen = previous;
    }
    state.screen = name;
    if (staleScreens.has(name)) renderLazyScreen(name);
    const pickerBack = el("pickerBack");
    if (pickerBack) pickerBack.hidden = !state.group;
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
    const fullScreen = name === "picker" || name === "gate" || name === "feedback";
    if (dom.tabbar) dom.tabbar.hidden = fullScreen;
    const items = ((_a2 = dom.tabbar) == null ? void 0 : _a2.querySelectorAll(".tabbar-item")) || [];
    items.forEach((item, index) => {
      const active = index === TAB_BY_SCREEN[name];
      item.classList.toggle("is-active", active);
      if (active) item.setAttribute("aria-current", "page");
      else item.removeAttribute("aria-current");
    });
    moveGlider(TAB_BY_SCREEN[name]);
    if (name === "schedule") moveViewThumb();
    if (name === "profile") syncProfileHero();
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
    dom.tabbarGlider.style.width = "".concat(item.offsetWidth, "px");
    dom.tabbarGlider.style.transform = "translateX(".concat(item.offsetLeft, "px)");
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
    thumb.style.width = "".concat(active.offsetWidth, "px");
    thumb.style.transform = "translateX(".concat(active.offsetLeft, "px)");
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
    const baseLessons = resolveLessons(raw, iso);
    const lessons = overrideController.apply(baseLessons, { iso, weekday, weekType }, state.group);
    return { group, weekType, weekday, raw, lessons, cancelled: [], exams: examLessons(group, iso) };
  }
  function variantCount(raw, pair) {
    const seen = new Set(
      raw.filter((lesson) => lesson.pair === pair).map((lesson) => "".concat(lesson.subject, "|").concat(lesson.room || "", "|").concat(lesson.teacher || ""))
    );
    return seen.size;
  }
  function langLabel(code) {
    var _a2, _b;
    if (!code) return null;
    return ((_b = (_a2 = state.data) == null ? void 0 : _a2.languages) == null ? void 0 : _b[code]) || code;
  }
  function ordinal(number) {
    return "".concat(number, "-я");
  }
  function renderAll() {
    if (!state.data) return;
    renderHeader();
    renderSchedule();
    overrideController.addControls();
    overrideController.updateRow();
    paintCardReactions();
    syncDockDateChip();
    syncExamsTabBadge();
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
    else if (name === "profile") {
      renderProfile();
      overrideController.updateRow();
    }
  }
  function renderSkeletons() {
    dom.scheduleBody.innerHTML = Array.from({ length: 4 }).map(() => '<div class="skeleton"></div>').join("");
  }
  function syncPickerStage() {
    const pickerContainer = el("pickerContainer");
    if (!pickerContainer) return;
    pickerContainer.classList.toggle("has-faculty", Boolean(state.picker.faculty));
    pickerContainer.classList.toggle("is-searching", Boolean((state.picker.query || "").trim()));
  }
  function renderPicker() {
    var _a2;
    const data = state.data;
    if (!data) return;
    const pickerBack = el("pickerBack");
    if (pickerBack) pickerBack.hidden = !state.group;
    dom.pickerSemester.textContent = ((_a2 = data.meta) == null ? void 0 : _a2.semester) || "Расписание";
    dom.facultyGrid.innerHTML = data.faculties.map(
      (faculty) => '\n          <button class="faculty-card'.concat(state.picker.faculty === faculty.code ? " is-active" : "", '"\n              data-faculty="').concat(escapeHtml(faculty.code), '" type="button"\n              aria-pressed="').concat(state.picker.faculty === faculty.code, '">\n        <span class="faculty-code">').concat(escapeHtml(faculty.short), '</span>\n        <span class="faculty-name">').concat(escapeHtml(faculty.name), "</span>\n      </button>")
    ).join("");
    renderGroupGrid();
  }
  function renderGroupGrid() {
    const data = state.data;
    const faculty = data == null ? void 0 : data.faculties.find((item) => item.code === state.picker.faculty);
    syncPickerStage();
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
      (group) => '\n      <button class="chip'.concat(state.picker.group === group ? " is-active" : "", '"\n              data-group="').concat(escapeHtml(group), '" type="button">\n        ').concat(escapeHtml(group), '\n        <span class="chip-note">').concat(courseLabel(group), "</span>\n      </button>")
    ).join("");
    const note = "".concat(faculty.short, " · ").concat(faculty.groups.length, " ").concat(faculty.groups.length === 1 ? "группа" : "групп");
    dom.groupHint.textContent = isV2() ? "".concat(note) : "".concat(note, " — выберите группу ниже");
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
        return '\n      <button class="chip'.concat((state.picker.lang || null) === chip.code ? " is-active" : "", '"\n              data-lang="').concat((_a2 = chip.code) != null ? _a2 : "", '" type="button">\n        ').concat(escapeHtml(chip.label), "\n      </button>");
      }
    ).join("");
  }
  function courseLabel(group) {
    const match = group.match(/(\d)/);
    return match ? "".concat(match[1], " курс") : "";
  }
  function renderHeader() {
    var _a2;
    const name = state.group;
    const faculty = name ? facultyOf(state.data, name) : null;
    dom.groupPillText.textContent = name ? isV2() && faculty && faculty.short ? "".concat(faculty.short, " / ").concat(name) : name : "Выбрать группу";
    const language = langLabel(state.lang);
    dom.profileGroupSub.textContent = name ? "".concat(name, " · ").concat((faculty == null ? void 0 : faculty.short) || "", " · ").concat(courseLabel(name)) : "не выбрана";
    dom.profileLangSub.textContent = language ? language : languagesOf(state.data, name || "").length ? "не выбран — потоки скрыты" : "у группы нет отдельных потоков";
    const date = fromISODate(state.date);
    const dayMonthLabel = date.toLocaleDateString("ru-RU", { day: "numeric", month: "long" });
    dom.dateMain.textContent = dayMonthLabel;
    const heroDayNum = el("heroDayNum");
    const heroMonth = el("heroMonth");
    if (heroDayNum) heroDayNum.textContent = String(date.getDate()).padStart(2, "0");
    if (heroMonth) {
      const monthPart = dayMonthLabel.replace(/^\d+\s*/, "");
      heroMonth.textContent = monthPart ? monthPart.charAt(0).toLocaleUpperCase("ru-RU") + monthPart.slice(1) : "";
    }
    const info = dayData(state.date);
    const sessionGroup = Boolean(info.group && info.group.form === "заочная");
    const weekBit = state.view === "day" && info.weekType && !sessionGroup ? ' · <span class="week-badge"><span class="week-dot" data-week="'.concat(escapeHtml(info.weekType), '"></span>').concat(escapeHtml(info.weekType), "</span>") : sessionGroup && state.view === "day" ? ' · <span class="week-badge">сессия</span>' : "";
    const langBit = langLabel(state.lang) ? " · ".concat(escapeHtml(langLabel(state.lang))) : "";
    dom.dateSub.innerHTML = "".concat(escapeHtml(DAY_NAMES[info.weekday] || "")).concat(weekBit).concat(langBit);
    dom.dateNav.hidden = state.view !== "day";
    dom.quickRow.hidden = state.view !== "day";
    const weekHeroStage = el("weekHeroStage");
    if (weekHeroStage) weekHeroStage.hidden = !(state.view === "week" && isV2() && state.group && !state.error);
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
    dom.profileWeekSub.textContent = "Пн — Сб · неделя ".concat(resolveWeekType(toISODate(startOfWeek), state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart));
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
      title = "Сейчас идёт ".concat(ordinal(running.pair), " пара");
      sub = "".concat(lesson.subject).concat(lesson.room ? " · ауд. ".concat(lesson.room) : "");
    } else if (next && minutesUntil(next.start, now) <= 60 && has(next.pair)) {
      const lesson = info.lessons.find((item) => item.pair === next.pair);
      title = "Следующая пара через ".concat(minutesUntil(next.start, now), " мин");
      sub = "".concat(ordinal(next.pair), " пара в ").concat(next.start, " · ").concat(lesson.subject);
      color = ' style="background:var(--gold);animation:none"';
    }
    if (!title) {
      dom.liveCard.innerHTML = "";
      return;
    }
    dom.liveCard.innerHTML = '\n    <div class="live-card">\n      <span class="live-dot"'.concat(color, '></span>\n      <span class="live-text">\n        <span class="live-title">').concat(escapeHtml(title), '</span>\n        <span class="live-sub">').concat(escapeHtml(sub), "</span>\n      </span>\n    </div>");
  }
  function renderLiveIsland() {
    const island = el("liveStatusIsland");
    if (!island) return;
    if (!readBoolPref(PREF_LIVE_ISLAND, true) || !state.data || !state.group || state.error || state.view !== "day") {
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
      isToday
    });
    if (!status.visible) {
      island.hidden = true;
      return;
    }
    island.hidden = false;
    island.dataset.kind = status.kind;
    const label = el("liveIslandLabel");
    const meta = el("liveIslandMeta");
    const fill = el("liveIslandFill");
    if (label) label.textContent = status.label;
    if (meta) meta.textContent = status.meta;
    if (fill) fill.style.width = "".concat(status.progress, "%");
  }
  function teacherMeta(raw) {
    return teacherParts(raw).map((part) => part.key ? '<button class="teacher-link" type="button" data-teacher="'.concat(escapeHtml(part.key), '" data-label="').concat(escapeHtml(part.text), '">').concat(escapeHtml(part.text), "</button>") : escapeHtml(part.text)).join("");
  }
  function lessonCard(lesson, index, variants = 0, dateISO = state.date) {
    const now = minskNow();
    const isToday = dateISO === toISODate(now);
    const minutes2 = now.getHours() * 60 + now.getMinutes();
    const toMinutes = (value) => {
      const [h, m] = String(value).split(":").map(Number);
      return h * 60 + m;
    };
    const isNow = !lesson.exam && isToday && minutes2 >= toMinutes(lesson.start) && minutes2 <= toMinutes(lesson.end);
    const isPassed = !lesson.exam && isToday && minutes2 > toMinutes(lesson.end);
    const numberLabel = lesson.exam ? lesson.type === "Консультация" || lesson.type === "Защита курсовой" ? "К" : "З" : lesson.pair;
    const timeLabel = lesson.end ? "<b>".concat(escapeHtml(lesson.start), "</b> — ").concat(escapeHtml(lesson.end)) : "<b>".concat(escapeHtml(lesson.start), "</b>");
    const badgeText = lesson.type;
    const tone = typeTone(lesson.type);
    const editButton = lesson._ovKey && !lesson.exam ? '<button class="ov-edit" type="button" data-ov-edit="'.concat(escapeHtml(lesson._ovKey), '" aria-label="Изменить пару"><svg class="icon icon-sm" aria-hidden="true"><use href="#i-edit"/></svg></button>') : "";
    const meta = [];
    if (lesson.room) {
      meta.push('<span class="meta-item"><svg class="icon"><use href="#i-pin"/></svg>'.concat(escapeHtml(lesson.room), "</span>"));
    }
    if (lesson.teacher) {
      meta.push('<span class="meta-item"><svg class="icon"><use href="#i-teacher"/></svg><span class="teacher-names">'.concat(teacherMeta(lesson.teacher), "</span></span>"));
    }
    if (lesson.subgroup) {
      meta.push('<span class="meta-item">'.concat(escapeHtml(lesson.subgroup), "</span>"));
    }
    const notes = [];
    if (variants > 1 && lesson.from && !lesson.curriculum) notes.push("с ".concat(ruDate(lesson.from)));
    if (lesson.lang) notes.push(langLabel(lesson.lang) || "языковой поток");
    if (lesson.curriculum) notes.push("по учебному плану");
    return '\n    <article class="lesson'.concat(isNow ? " is-now" : "").concat(isPassed ? " is-passed" : "", '"\n      data-date="').concat(escapeHtml(dateISO), '" data-start="').concat(escapeHtml(lesson.start || ""), '" data-end="').concat(escapeHtml(lesson.end || ""), '" style="--i:').concat(index, '">\n      <div class="lesson-num" data-tone="').concat(tone, '">').concat(numberLabel, '</div>\n      <div class="lesson-body">\n        ').concat(editButton, '\n        <div class="lesson-top">\n          <span class="lesson-time">').concat(timeLabel, "</span>\n          ").concat(badgeText ? '<span class="badge" data-tone="'.concat(tone, '">').concat(escapeHtml(badgeText), "</span>") : "", '\n        </div>\n        <div class="lesson-subject">').concat(escapeHtml(lesson.subject || "Пара"), "</div>\n        ").concat(lesson.edited ? '<span class="note-chip">'.concat(lesson.custom ? "моя пара" : "изменено вами", "</span>") : "", "\n        ").concat(meta.length ? '<div class="lesson-meta">'.concat(meta.join(""), "</div>") : "", "\n        ").concat(notes.length ? '<span class="note-chip">'.concat(escapeHtml(notes.join(" · ")), "</span>") : "", "\n\n      </div>\n    </article>");
  }
  function refreshLessonTimeStates(now = minskNow()) {
    if (!dom.scheduleBody) return;
    const today = toISODate(now);
    const minutes2 = now.getHours() * 60 + now.getMinutes();
    dom.scheduleBody.querySelectorAll(".lesson[data-date][data-start][data-end]").forEach((card) => {
      const isToday = card.dataset.date === today;
      const start = card.dataset.start.split(":").map(Number);
      const end = card.dataset.end.split(":").map(Number);
      const startMinutes = start[0] * 60 + start[1];
      const endMinutes = end[0] * 60 + end[1];
      const active = isToday && minutes2 >= startMinutes && minutes2 <= endMinutes;
      const passed = isToday && minutes2 > endMinutes;
      card.classList.toggle("is-now", active);
      card.classList.toggle("is-passed", passed);
    });
  }
  function ruDate(iso) {
    const [year, month, day] = iso.split("-");
    return "".concat(day, ".").concat(month, ".").concat(year.slice(2));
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
      return '<span class="tl-seg tl-'.concat(seg.kind, '" data-state="').concat(stateOf, '" style="flex:').concat(seg.to - seg.from, ' 1 0"></span>');
    }).join("");
    const showCursor = isToday && now.progress > 0 && now.progress < 1;
    let status;
    if (!isToday) status = "Занятия ".concat(first.start, " — ").concat(last.end);
    else if (now.beforeStart) status = "До первой пары ".concat(formatMinutes(first.from - now.minutes));
    else if (now.afterEnd) status = "Занятия окончены";
    else status = timelineStatus(now) || "Занятий сейчас нет";
    box.innerHTML = '\n    <div class="tl-bar">'.concat(bar, '<span class="tl-cursor').concat(showCursor ? "" : " is-hidden", '" style="left:').concat((now.progress * 100).toFixed(2), '%"></span></div>\n    <div class="tl-scale"><span>').concat(escapeHtml(first.start), "</span><span>").concat(escapeHtml(last.end), '</span></div>\n    <p class="tl-status').concat(running ? " is-live" : "", '">').concat(escapeHtml(status), "</p>");
  }
  function setScheduleDate(iso) {
    if (iso !== state.date) {
      state.swapDir = iso > state.date ? "next" : "prev";
    }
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
      renderLiveIsland();
      dom.scheduleBody.innerHTML = emptyState("Нет связи с сервером", "Не удалось загрузить расписание — проверьте сеть или отключите VPN.", true, "signal");
      return;
    }
    if (!state.group) {
      dom.liveCard.innerHTML = "";
      renderLiveIsland();
      dom.scheduleBody.innerHTML = emptyState("Группа не выбрана", "Выберите факультет и группу, чтобы увидеть пары на каждый день.", "picker", "search");
      return;
    }
    if (state.view === "week") {
      dom.liveCard.innerHTML = "";
      renderLiveIsland();
      const box = document.getElementById("dayTimeline");
      if (box) box.hidden = true;
      if (isV2()) renderWeekV2();
      else renderWeek();
      return;
    }
    if (isV2()) dom.liveCard.innerHTML = "";
    else renderLiveCard();
    renderLiveIsland();
    const info = dayData(state.date);
    const todayIso = toISODate(minskNow());
    if (info.weekday === 7 && !info.exams.length && !info.lessons.length) {
      dom.scheduleBody.innerHTML = emptyState(
        "Воскресенье — выходной",
        "Сегодня можно выспаться и набраться сил перед новой неделей.",
        state.date !== todayIso ? "today" : "calendar",
        "chill"
      );
      return;
    }
    if (!info.group) {
      dom.scheduleBody.innerHTML = emptyState("Группа не найдена", "В обновлённой базе нет группы ".concat(state.group, " — выберите актуальную."), "picker", "search");
      return;
    }
    state.dayTimelineSource = { lessons: info.lessons, iso: state.date };
    const items = info.lessons.concat(info.exams).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    if (isV2()) {
      const box = document.getElementById("dayTimeline");
      if (box) box.hidden = true;
      if (!items.length) {
        dom.scheduleBody.innerHTML = emptyState(
          "Свободный день",
          "На эту дату занятий не запланировано — хороший повод отдохнуть.",
          state.date !== todayIso ? "today" : "calendar",
          "chill"
        );
        return;
      }
      const now = minskNow();
      const tomorrowIso = toISODate(addDays(fromISODate(todayIso), 1));
      const heading = state.date === todayIso ? "Занятия на сегодня" : state.date === tomorrowIso ? "Занятия на завтра" : "Занятия на ".concat(monthDay(fromISODate(state.date)));
      dom.scheduleBody.innerHTML = daySpotlight(items, {
        isToday: state.date === todayIso,
        minutes: now.getHours() * 60 + now.getMinutes(),
        notesOf: (lesson) => lessonNotes(lesson, lesson.exam ? 0 : variantCount(info.raw, lesson.pair)),
        heading
      });
      return;
    }
    renderDayTimeline(info.lessons, state.date);
    if (!items.length) {
      dom.scheduleBody.innerHTML = emptyState(
        "Свободный день",
        "На эту дату занятий не запланировано — хороший повод отдохнуть.",
        state.date !== todayIso ? "today" : "calendar",
        "chill"
      );
      return;
    }
    dom.scheduleBody.innerHTML = items.map((lesson, index) => lessonCard(lesson, index, lesson.exam ? 0 : variantCount(info.raw, lesson.pair))).join("");
  }
  function lessonNotes(lesson, variants = 0) {
    const notes = [];
    if (variants > 1 && lesson.from && !lesson.curriculum) notes.push("с ".concat(ruDate(lesson.from)));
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
        date: "".concat(date.getDate(), ".").concat(String(date.getMonth() + 1).padStart(2, "0")),
        longDate: monthDay(date),
        isToday: iso === today,
        isPast: iso < today,
        items: info2.lessons.concat(info2.exams).sort((a, b) => a.start < b.start ? -1 : a.start > b.start ? 1 : 0)
      });
    }
    const total = days.reduce((sum, day) => sum + day.items.filter((item) => !item.exam).length, 0);
    const sessionTotal = days.reduce((sum, day) => sum + day.items.filter((item) => item.exam).length, 0);
    const saturday = addDays(monday, 5);
    const sameMonth = monday.getMonth() === saturday.getMonth();
    const title = sameMonth ? "".concat(monday.getDate(), " — ").concat(monthDay(saturday)) : "".concat(monthDay(monday), " — ").concat(monthDay(saturday));
    const info = dayData(toISODate(monday));
    const sessionGroup = Boolean(info.group && info.group.form === "заочная");
    const weekType = sessionGroup ? "" : resolveWeekType(toISODate(monday), state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart);
    const sub = [
      weekType ? "Неделя ".concat(weekType) : "",
      total ? pairsWord(total) : "пар нет",
      sessionTotal ? "".concat(eventsLabel(sessionTotal), " сессии") : ""
    ].filter(Boolean).join(" · ");
    const weekHeroTitle = el("weekHeroTitle");
    const weekHeroSub = el("weekHeroSub");
    if (weekHeroTitle) weekHeroTitle.textContent = weekType ? "Неделя ".concat(weekType) : "Учебная неделя";
    if (weekHeroSub) weekHeroSub.textContent = [
      total ? pairsWord(total) : "Занятий нет",
      sessionTotal ? "".concat(eventsLabel(sessionTotal), " сессии") : "",
      "шкала времени по дням"
    ].filter(Boolean).join(" · ");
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
        examCount ? examCount === 1 ? info.exams[0].type === "Экзамен" ? "1 экзамен" : "1 событие сессии" : "".concat(eventsLabel(examCount), " сессии") : ""
      ].filter(Boolean).join(" · ") || "нет пар";
      const head = '\n      <div class="week-day-head">\n        <div class="week-day-name">'.concat(escapeHtml(DAY_NAMES[offset + 1]), "<span>").concat(date.getDate(), ".").concat(String(date.getMonth() + 1).padStart(2, "0"), '</span></div>\n        <div class="week-day-count">').concat(countLabel, "</div>\n      </div>");
      const cards = info.lessons.map((lesson) => ({ lesson, variants: variantCount(info.raw, lesson.pair) })).concat(info.exams.map((lesson) => ({ lesson, variants: 0 }))).sort((a, b) => a.lesson.start < b.lesson.start ? -1 : a.lesson.start > b.lesson.start ? 1 : 0);
      const body = cards.length ? '<div class="stack">'.concat(cards.map((item, index) => lessonCard(item.lesson, index, item.variants, iso)).join(""), "</div>") : '<div class="empty" style="padding:22px"><div class="empty-sub">Занятий нет</div></div>';
      parts.push('<section class="week-day">'.concat(head).concat(body, "</section>"));
    }
    dom.scheduleBody.innerHTML = parts.join("");
  }
  function eventsLabel(count, one = "", many = "") {
    const m10 = count % 10;
    const m100 = count % 100;
    const form = m10 === 1 && m100 !== 11 ? "событие" : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? "события" : "событий";
    const adjective = m10 === 1 && m100 !== 11 ? one : many;
    return "".concat(count, " ").concat(adjective ? "".concat(adjective, " ") : "").concat(form);
  }
  var EXAMS_SUB_DEFAULT = "Предстоящие события выбранной группы";
  var examsRendered = null;
  function renderExams() {
    if (!dom.examsBody || !state.data) return;
    const examsKey = [state.data, state.group, state.design, state.sessionFilter, toISODate(minskNow())];
    if (examsRendered && examsRendered.every((value, index) => value === examsKey[index])) return;
    examsRendered = examsKey;
    document.querySelectorAll("[data-session-filter]").forEach((button) => {
      const active = button.dataset.sessionFilter === state.sessionFilter;
      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
    const group = groupData(state.group);
    if (!group) {
      if (dom.examsSub) dom.examsSub.textContent = EXAMS_SUB_DEFAULT;
      dom.examsBody.innerHTML = emptyState("Группа не выбрана", "Выберите свою группу, чтобы увидеть зачёты, консультации и защиты.", "picker", "search");
      return;
    }
    const today = toISODate(minskNow());
    const items = filterSessionEvents(group.exams || [], state.sessionFilter);
    if (!items.length) {
      if (dom.examsSub) dom.examsSub.textContent = "Группа ".concat(state.group, " · предстоящих событий нет");
      dom.examsBody.innerHTML = emptyState("Пока всё спокойно", "Предстоящих зачётов, защит и консультаций для этой группы нет.", "schedule", "exams");
      return;
    }
    const parts = [];
    let currentDate = "";
    let dayItems = [];
    const flushDay = () => {
      if (!dayItems.length) return;
      const date = fromISODate(currentDate);
      const heading = "".concat(DAY_NAMES[isoWeekday(date)], ", ").concat(ruDate(currentDate));
      parts.push('<section class="week-day"><div class="week-day-head"><div class="week-day-name">'.concat(escapeHtml(heading), '</div><div class="week-day-count">').concat(eventsLabel(dayItems.length), '</div></div><div class="stack">').concat(dayItems.map((item, index) => lessonCard(__spreadProps(__spreadValues({}, item), { exam: true }), index, 0)).join(""), "</div></section>"));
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
    if (dom.examsSub) dom.examsSub.textContent = "Группа ".concat(state.group, " · ").concat(eventsLabel(items.length, "предстоящее", "предстоящих"));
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
        if (!calls.length) {
          timeline.innerHTML = "";
        } else {
          const status = now.beforeStart && segments.length ? "До начала занятий ".concat(formatMinutes(segments[0].from - now.minutes)) : timelineStatus(now) || "Сейчас перерыв";
          const live = running && running.kind !== "gap";
          timeline.innerHTML = '<div class="d2-summary"><span class="d2-chip'.concat(live ? " is-live" : "", '">').concat(live ? "<i></i>" : "").concat(escapeHtml(status), '</span><span class="d2-chip">').concat(escapeHtml(calls[0].start), " — ").concat(escapeHtml(calls[calls.length - 1].end), "</span></div>");
        }
      }
      dom.callsBody.innerHTML = callsRail(calls, segments, now);
      return;
    }
    if (!calls.length) {
      if (timeline) {
        timeline.hidden = true;
        timeline.innerHTML = "";
      }
      dom.callsBody.innerHTML = emptyState("Звонки пока недоступны", "Расписание звонков появится, когда данные обновятся.", false, "calls");
      return;
    }
    if (timeline) {
      timeline.hidden = false;
      timeline.classList.toggle("is-quiet", quiet);
      const bar = segments.map((seg) => {
        const seg2 = seg.to <= now.minutes ? "done" : seg === running ? "now" : "todo";
        return '<span class="tl-seg tl-'.concat(seg.kind, '" data-state="').concat(seg2, '" style="flex:').concat(seg.to - seg.from, ' 1 0"></span>');
      }).join("");
      const status = now.beforeStart ? "До начала занятий ".concat(formatMinutes(segments[0].from - now.minutes)) : timelineStatus(now) || "Сейчас перерыв";
      timeline.innerHTML = '\n      <div class="tl-bar">'.concat(bar, '<span class="tl-cursor').concat(now.progress > 0 && now.progress < 1 ? "" : " is-hidden", '" style="left:').concat((now.progress * 100).toFixed(2), '%"></span></div>\n      <div class="tl-scale"><span>').concat(escapeHtml(calls[0].start), "</span><span>").concat(escapeHtml(calls[calls.length - 1].end), '</span></div>\n      <p class="tl-status').concat(running ? " is-live" : "", '">').concat(escapeHtml(status), "</p>");
    }
    dom.callsBody.innerHTML = calls.map((call, index) => {
      const hours = pairHours(call);
      const rows = hours.map((h, k) => {
        const seg = segments.find((x) => x.kind === "hour" && x.pair === call.pair && x.n === h.n);
        const label = h.of === 2 ? "".concat(h.n, "-й час") : "пара";
        const hourRow = '<div class="call-row'.concat(running === seg ? " is-now" : "", '"><span class="call-row-time">').concat(escapeHtml(h.start), " — ").concat(escapeHtml(h.end), '</span><span class="call-row-label">').concat(label, "</span></div>");
        const shortSeg = segments.find((x) => x.kind === "short" && x.pair === call.pair);
        const shortRow = k === 0 && hours.length === 2 ? '<div class="call-short'.concat(running === shortSeg ? " is-now" : "", '">перемена ').concat(SHORT_BREAK_MINUTES, " мин</div>") : "";
        return hourRow + shortRow;
      }).join("");
      return '\n      <div class="call'.concat(running && running.pair === call.pair ? " is-now" : "", '" style="--i:').concat(index, '">\n        <div class="call-num">').concat(call.pair, '</div>\n        <div class="call-body">\n          <div class="call-time">').concat(escapeHtml(call.start), " — ").concat(escapeHtml(call.end), '</div>\n          <div class="call-rows">').concat(rows, '</div>\n          <div class="call-break').concat(call.break === "30 мин" ? " is-big" : "", '">').concat(index === calls.length - 1 ? "Окончание занятий" : "Перерыв ".concat(escapeHtml(call.break)), "</div>\n        </div>\n      </div>");
    }).join("");
  }
  function syncProfileHero() {
    var _a2, _b, _c;
    const card = el("profileIdentityCard");
    const syncNote = el("tgSyncNote");
    const tgUser = parseTelegramUser((_a2 = tg == null ? void 0 : tg.initDataUnsafe) == null ? void 0 : _a2.user);
    const inTelegram = Boolean(tgUser);
    if (card) card.hidden = !inTelegram;
    if (syncNote) syncNote.hidden = inTelegram;
    const shareRow = el("rowShareSchedule");
    if (shareRow) shareRow.hidden = inTelegram;
    const shareSub = el("profileShareSub");
    if (shareSub) {
      shareSub.textContent = state.group ? "скопировать ссылку для группы ".concat(state.group) : "скопировать ссылку на расписание";
    }
    if (!inTelegram) return;
    const nameEl = el("tgProfileName");
    const userEl = el("tgProfileUsername");
    const metaEl = el("tgProfileMeta");
    const badgeEl = el("tgSyncBadge");
    const initialsEl = el("tgProfileInitials");
    const photoEl = el("tgProfilePhoto");
    const groupChipText = el("tgStatGroupText");
    const activityText = el("tgStatActivityText");
    if (nameEl) nameEl.textContent = tgUser.fullName;
    if (userEl) {
      userEl.textContent = tgUser.username ? "@".concat(tgUser.username) : "";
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
        if (photoEl.getAttribute("src") !== tgUser.photoUrl) {
          photoEl.setAttribute("src", tgUser.photoUrl);
        } else if (photoEl.complete && photoEl.naturalWidth > 0) {
          photoEl.hidden = false;
          if (initialsEl) initialsEl.hidden = true;
        }
      } else {
        photoEl.removeAttribute("src");
        photoEl.hidden = true;
        if (initialsEl) initialsEl.hidden = false;
      }
    }
    if (badgeEl) {
      const synced = Boolean(initData);
      badgeEl.textContent = synced ? "Синхронизация TG" : "Telegram";
      badgeEl.classList.toggle("is-synced", synced);
    }
    const faculty = state.data && state.group ? facultyOf(state.data, state.group) : null;
    const weekType = state.data ? resolveWeekType(toISODate(minskNow()), state.data.weekCalendar, (_b = state.data.meta) == null ? void 0 : _b.semesterStart) : "";
    if (metaEl) {
      const parts = [
        (faculty == null ? void 0 : faculty.short) || "",
        state.group ? courseLabel(state.group) : "",
        weekType ? "неделя ".concat(weekType) : ""
      ].filter(Boolean);
      metaEl.textContent = parts.length ? parts.join(" · ") : "Расписание БТЭУ ПК";
    }
    if (groupChipText) {
      groupChipText.textContent = state.group ? "".concat(state.group).concat((faculty == null ? void 0 : faculty.short) ? " · ".concat(faculty.short) : "") : "Выбрать группу";
    }
    if (activityText) {
      const reactionsCount = countStoredReactions(readReactions());
      const ovSub = ((_c = el("profileOvSub")) == null ? void 0 : _c.textContent) || "";
      const ovMatch = ovSub.match(/\d+/);
      const editsCount = ovMatch ? Number(ovMatch[0]) : 0;
      const stats = [];
      stats.push(editsCount > 0 ? "".concat(editsCount, " прав.") : "0 правок");
      if (reactionsCount > 0) stats.push("".concat(reactionsCount, " мет."));
      activityText.textContent = stats.join(" · ");
    }
  }
  async function shareCurrentSchedule() {
    var _a2, _b;
    haptic("light");
    const faculty = state.data && state.group ? facultyOf(state.data, state.group) : null;
    const weekType = state.data ? resolveWeekType(toISODate(minskNow()), state.data.weekCalendar, (_a2 = state.data.meta) == null ? void 0 : _a2.semesterStart) : "";
    const shareUrl = (() => {
      try {
        const u = new URL(window.location.href);
        u.search = "";
        u.hash = "";
        if (state.group) u.searchParams.set("group", state.group);
        return u.toString();
      } catch (e) {
        return "";
      }
    })();
    const text = formatGroupShareText({
      group: state.group || "",
      facultyShort: (faculty == null ? void 0 : faculty.short) || "",
      weekType,
      url: shareUrl
    });
    try {
      if (navigator.share && typeof navigator.share === "function") {
        await navigator.share({ title: "Расписание БТЭУ ПК", text });
        return;
      }
    } catch (err) {
      if (err && err.name === "AbortError") return;
    }
    try {
      if ((_b = navigator.clipboard) == null ? void 0 : _b.writeText) {
        await navigator.clipboard.writeText(text);
        showToast("Ссылка скопирована");
        return;
      }
    } catch (e) {
    }
    showToast("Не удалось скопировать");
  }
  function renderProfile() {
    var _a2;
    if (!state.data) return;
    syncProfileHero();
    dom.faqPanel.innerHTML = FAQ.map(
      (item, index) => '\n    <div class="faq-item'.concat(index === 0 ? " is-open" : "", '">\n      <button class="faq-q" type="button" aria-expanded="').concat(index === 0, '" aria-controls="faq-answer-').concat(index, '">\n        <span>').concat(escapeHtml(item.q), '</span>\n        <svg class="icon chevron"><use href="#i-chevron-down"/></svg>\n      </button>\n      <div class="faq-a" id="faq-answer-').concat(index, '" aria-hidden="').concat(index !== 0, '">').concat(escapeHtml(item.a), "</div>\n    </div>")
    ).join("");
    const { meta } = state.data;
    const updated = (meta == null ? void 0 : meta.updated_at) ? new Date(meta.updated_at).toLocaleDateString("ru-RU", { day: "numeric", month: "long", year: "numeric" }) : "—";
    dom.footerNote.innerHTML = '\n    <span class="unic-footer-brand">\n      <span class="unic-footer-3d-slot" aria-hidden="true">\n        <img class="unic-ribbon-3d unic-footer-ribbon" src="/assets/3d/ribbon.webp" alt="" decoding="async" onerror="this.style.display=\'none\'">\n      </span>\n      <span>UNIC · цифровой сервис расписания БТЭУ ПК</span>\n    </span>\n    <span class="unic-footer-meta">Источник: bteu.by · база от '.concat(escapeHtml(updated), " · ").concat(escapeHtml("".concat((_a2 = meta == null ? void 0 : meta.total_groups) != null ? _a2 : 0, " групп · v").concat(APP_VERSION)), "</span>");
    refreshHomeScreenStatus();
  }
  function emptyIllustration(kind) {
    const map = {
      signal: "signal",
      search: "search",
      chill: "chill",
      exams: "exams",
      calls: "calls",
      crystal: "exams",
      flow: "chill"
    };
    return spatialForm(map[kind] || "chill");
  }
  function emptyActionMarkup(action) {
    if (!action) return "";
    if (action === true || action === "retry") {
      return '<button class="button button-primary empty-cta" id="retryButton" type="button"><span>Попробовать снова</span></button>';
    }
    if (action === "picker") {
      return '<button class="button button-primary empty-cta" type="button" data-open-picker><span>Выбрать группу</span></button>';
    }
    if (action === "today") {
      return '<div class="empty-actions"><button class="button button-primary empty-cta" type="button" data-quick-jump-today><span>К сегодняшнему дню</span></button><button class="button empty-cta-ghost" type="button" data-calendar-open><span>Календарь</span></button></div>';
    }
    if (action === "calendar") {
      return '<button class="button empty-cta-ghost" type="button" data-calendar-open><span>Открыть календарь</span></button>';
    }
    if (action === "schedule") {
      return '<button class="button empty-cta-ghost" type="button" data-open-schedule><span>К расписанию</span></button>';
    }
    return "";
  }
  function emptyState(title, sub, action = false, kind = "chill") {
    return '\n    <div class="empty">\n      '.concat(emptyIllustration(kind), '\n      <div class="empty-title">').concat(escapeHtml(title), '</div>\n      <div class="empty-sub">').concat(escapeHtml(sub), "</div>\n      ").concat(emptyActionMarkup(action), "\n    </div>");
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
      (topic) => '\n    <button class="topic-chip'.concat(topic.code === state.feedbackTopic ? " is-active" : "", '"\n            data-topic="').concat(topic.code, '" type="button" aria-pressed="').concat(topic.code === state.feedbackTopic, '">\n      ').concat(escapeHtml(topic.label), "\n    </button>")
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
    dom.feedbackCounter.textContent = "".concat(length, "/").concat(FEEDBACK_MAX);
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
      setFeedbackStatus("Опишите чуть подробнее — минимум ".concat(FEEDBACK_MIN, " символов."), "error");
      hapticResult("error");
      return;
    }
    state.sending = true;
    dom.feedbackSend.disabled = true;
    dom.feedbackSend.querySelector("span").textContent = "Отправляем…";
    try {
      if (!initData) throw new Error("Откройте приложение через Telegram.");
      const endpoint = "/api/feedback";
      const headers = { "content-type": "application/json" };
      if (initData) headers[INIT_DATA_HEADER] = initData;
      const response = await fetch(endpoint, {
        method: "POST",
        headers,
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
          "Спасибо! Обращение отправлено." + (typeof result.left === "number" && result.left <= 2 ? " Осталось на сегодня: ".concat(result.left, ".") : ""),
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
  var deferredInstallPrompt = null;
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
  });
  function renderShortcutSteps() {
    const steps = el("sheetSteps");
    if (!steps) return;
    if (initData) {
      steps.innerHTML = [
        "<li>Нажмите <b>⋮</b> (Android) или <b>⋯</b> (iOS) в правом верхнем углу мини-приложения.</li>",
        "<li>Выберите пункт <b>«Добавить на главный экран»</b>.</li>",
        "<li>Ярлык появится рядом с другими приложениями — расписание будет открываться одним нажатием.</li>"
      ].join("");
      return;
    }
    const isApple = /iPad|iPhone|iPod|Macintosh/.test(navigator.userAgent || "");
    steps.innerHTML = isApple ? [
      "<li>Нажмите кнопку <b>Поделиться</b> в панели браузера Safari.</li>",
      "<li>Выберите пункт <b>«На экран «Домой»»</b> или <b>«Добавить в Dock»</b>.</li>",
      "<li>Расписание будет открываться как отдельное приложение одним нажатием.</li>"
    ].join("") : [
      "<li>Нажмите меню браузера <b>⋮</b> в правом верхнем углу экрана.</li>",
      "<li>Выберите <b>«Добавить на главный экран»</b> или <b>«Установить приложение»</b>.</li>",
      "<li>Ярлык сохранит выбранную группу и откроет расписание одним нажатием.</li>"
    ].join("");
  }
  async function handleAddToHomeScreen() {
    const canAdd = typeof (tg == null ? void 0 : tg.addToHomeScreen) === "function" && (typeof tg.isVersionAtLeast !== "function" || tg.isVersionAtLeast("8.0"));
    if (canAdd) {
      try {
        tg.addToHomeScreen();
        return;
      } catch (e) {
      }
    }
    if (deferredInstallPrompt) {
      try {
        deferredInstallPrompt.prompt();
        await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        return;
      } catch (e) {
      }
    }
    renderShortcutSteps();
    openSheet();
  }
  function refreshHomeScreenStatus() {
    if (!initData) {
      dom.homeScreenSub.textContent = "Как добавить ярлык в браузере";
      return;
    }
    if (typeof (tg == null ? void 0 : tg.checkHomeScreenStatus) !== "function" || !tgSupports("8.0")) return;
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
    return "".concat(groups.slice(0, TEACHER_GROUPS_SHOWN).join(", "), " и ещё ").concat(groups.length - TEACHER_GROUPS_SHOWN);
  }
  function teacherItemLine(item) {
    const bits = [];
    if (item.type && item.type !== item.subject) bits.push(item.type);
    if (item.room) bits.push("ауд. ".concat(item.room));
    if (item.groups.length) bits.push(teacherGroupsLabel(item.groups));
    if (item.lang) bits.push(langLabel(item.lang) || "языковой поток");
    const time = item.end ? "".concat(item.start, "–").concat(item.end) : item.start;
    return '<li class="teacher-item"><span class="teacher-time">'.concat(escapeHtml(time), '</span><span class="teacher-main"><b>').concat(escapeHtml(item.subject || "Пара"), "</b><span>").concat(escapeHtml(bits.join(" · ")), "</span></span></li>");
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
      const where = status.item.room ? "ауд. ".concat(status.item.room) : "аудитория не указана";
      return status.kind === "now" ? { kind: "now", text: "Сейчас ведёт пару · ".concat(where) } : { kind: "next", text: "Сегодня в ".concat(status.item.start, " · ").concat(where) };
    }
    return { kind: "none", text: todayItems.length ? "Сегодня пары закончились" : "Сегодня пар по расписанию нет" };
  }
  function teacherStatusHtml(days, today, now = minskNow()) {
    const todayItems = (days.find((day) => day.iso === today) || { items: [] }).items;
    const status = teacherStatus(todayItems, now);
    if (status) {
      const where = status.item.room ? "ауд. ".concat(status.item.room) : "аудитория не указана";
      const text2 = status.kind === "now" ? "Сейчас ведёт пару: ".concat(where, " · ").concat(status.item.subject) : "Ближайшая пара сегодня в ".concat(status.item.start, ": ").concat(where);
      return '<div class="teacher-status" data-kind="'.concat(status.kind, '">').concat(escapeHtml(text2), "</div>");
    }
    const text = todayItems.length ? "Сегодня пары закончились" : "Сегодня пар по расписанию нет";
    return '<div class="teacher-status" data-kind="none">'.concat(text, "</div>");
  }
  var modalReturnFocus = null;
  function openTeacher(key, label) {
    if (!state.data) return;
    modalReturnFocus = document.activeElement;
    const now = minskNow();
    const today = toISODate(now);
    const days = teacherRange(state.data, key, today, 7);
    const filled = days.filter((day) => day.items.length);
    const list = filled.length ? filled.map((day) => '<section class="teacher-day"><h3><b>'.concat(escapeHtml(relativeDayLabel(day.iso, now)), "</b> · ").concat(escapeHtml(ruDate(day.iso)), " · ").concat(escapeHtml(DAY_SHORT[isoWeekday(fromISODate(day.iso))] || ""), "</h3><ul>").concat(day.items.map(teacherItemLine).join(""), "</ul></section>")).join("") : '<div class="teacher-empty">'.concat(spatialForm("chill", { compact: true }), '<div class="g2-empty-title">Свободная неделя</div><div class="g2-empty-sub">В ближайшие 7 дней пар в расписании не найдено.</div></div>');
    dom.teacherTitle.textContent = label;
    if (isV2()) {
      const v2days = days.map((day) => ({
        iso: day.iso,
        label: relativeDayLabel(day.iso, now),
        date: "".concat(ruDate(day.iso), " · ").concat(DAY_SHORT[isoWeekday(fromISODate(day.iso))] || ""),
        items: day.items.map((item) => __spreadProps(__spreadValues({}, item), { meta: teacherItemMeta(item) }))
      }));
      dom.teacherBody.innerHTML = "".concat(teacherDays(v2days, { today, minutes: now.getHours() * 60 + now.getMinutes(), status: teacherStatusInfo(days, today, now) }), '<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>');
    } else dom.teacherBody.innerHTML = "".concat(teacherStatusHtml(days, today, now)).concat(list, '<p class="teacher-note">По расписанию на семестр. Переносы и замены аудиторий в нём не отражены.</p>');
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
      if (examsCount) parts.push(examsCount === 1 ? "зачёт" : "зачёты (" + examsCount + ")");
      if (!lessonsCount && !examsCount) parts.push("свободный день");
    }
    return parts.join(" · ") || "Выберите день для просмотра";
  }
  function renderDatePicker() {
    if (!datePickerMonth || !datePickerDraft) return;
    var year = datePickerMonth.getFullYear();
    var monthIndex = datePickerMonth.getMonth();
    var monthLabel = datePickerMonth.toLocaleDateString("ru-RU", { month: "long", year: "numeric" }).replace(/\s*г\.?$/i, "");
    dom.datePickerMonth.textContent = monthLabel.charAt(0).toLocaleUpperCase("ru-RU") + monthLabel.slice(1);
    dom.datePickerSelected.textContent = formatCalendarDate(datePickerDraft);
    var dayNumNode = el("datePickerDayNum");
    if (dayNumNode && isValidISODate(datePickerDraft)) {
      dayNumNode.textContent = String(fromISODate(datePickerDraft).getDate()).padStart(2, "0");
    }
    var summaryNode = el("datePickerSummary");
    if (summaryNode && isValidISODate(datePickerDraft)) {
      summaryNode.textContent = formatCalendarSummary(datePickerDraft);
    }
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
    if (dom.datePickerGrid) delete dom.datePickerGrid.dataset.monthDir;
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
    if (dom.datePickerGrid) dom.datePickerGrid.dataset.monthDir = offset >= 0 ? "next" : "prev";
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
  function bindEvents() {
    var _a2, _b, _c, _d, _e, _f, _g, _h, _i, _j;
    const sessionFilters = el("sessionFilters");
    sessionFilters == null ? void 0 : sessionFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-session-filter]");
      if (!button || !sessionFilters.contains(button)) return;
      const nextFilter = button.dataset.sessionFilter;
      if (!["all", "credits", "exams"].includes(nextFilter) || nextFilter === state.sessionFilter) return;
      state.sessionFilter = nextFilter;
      examsRendered = null;
      haptic();
      renderExams();
    });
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
      var _a3;
      if (event.target.closest("[data-clear-group-search]")) {
        haptic();
        state.picker.query = "";
        if (dom.groupSearch) dom.groupSearch.value = "";
        renderGroupGrid();
        (_a3 = dom.groupSearch) == null ? void 0 : _a3.focus();
        return;
      }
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
    (_c = el("pickerBack")) == null ? void 0 : _c.addEventListener("click", () => {
      haptic();
      showScreen(state.previousScreen && state.previousScreen !== "picker" ? state.previousScreen : "schedule");
    });
    (_d = el("feedbackBack")) == null ? void 0 : _d.addEventListener("click", () => {
      haptic();
      showScreen(state.previousScreen && state.previousScreen !== "feedback" ? state.previousScreen : "profile");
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
    window.addEventListener("online", () => {
      hideDataWarning();
      if (!state.data || state.error) loadData();
    });
    window.addEventListener("offline", () => {
      if (state.data) {
        showDataWarning("Нет подключения к сети — показываем уже открытое расписание.");
        return;
      }
      state.data = null;
      state.error = "data_unavailable";
      showScreen("gate");
      renderGate(state.error);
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
      store.set(VIEW_KEY, state.view);
      showScreen("schedule");
      renderAll();
    });
    dom.viewSwitch.addEventListener("click", (event) => {
      const item = event.target.closest("[data-view]");
      if (!item) return;
      state.view = item.dataset.view;
      store.set(VIEW_KEY, state.view);
      renderAll();
    });
    dom.quickRow.addEventListener("click", (event) => {
      if (event.target.closest("[data-calendar-open]")) return;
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
      const jumpSlot = event.target.closest("[data-jump-slot]");
      if (jumpSlot && !event.target.closest("button.teacher-link")) {
        const slotIndex = jumpSlot.dataset.jumpSlot;
        if (jumpSlot.classList.contains("v21-step")) {
          jumpSlot.classList.remove("is-just-picked");
          void jumpSlot.offsetWidth;
          jumpSlot.classList.add("is-just-picked");
          setTimeout(() => jumpSlot.classList.remove("is-just-picked"), 480);
        }
        const target = dom.scheduleBody.querySelector('#v21DayRailWrap [data-slot-index="'.concat(slotIndex, '"]'));
        if (target) {
          haptic();
          target.scrollIntoView({ behavior: "smooth", block: "center" });
          dom.scheduleBody.querySelectorAll("#v21DayRailWrap .d2-slot.is-highlighted").forEach((elNode) => {
            elNode.classList.remove("is-highlighted");
          });
          target.classList.add("is-highlighted");
          setTimeout(() => target.classList.remove("is-highlighted"), 1100);
          return;
        }
      }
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
      const formBtn = event.target.closest("[data-spatial-form]");
      if (formBtn) {
        haptic("light");
        formBtn.classList.remove("is-spun");
        void formBtn.offsetWidth;
        formBtn.classList.add("is-spun");
        window.clearTimeout(Number(formBtn.dataset.spinTimer || 0));
        const timer = window.setTimeout(() => formBtn.classList.remove("is-spun"), 820);
        formBtn.dataset.spinTimer = String(timer);
        return;
      }
      if (event.target.closest("[data-open-picker]")) {
        haptic();
        openPickerScreen();
        return;
      }
      if (event.target.closest("[data-quick-jump-today]")) {
        haptic();
        setScheduleDate(toISODate(minskNow()));
        state.followToday = true;
        renderAll();
        return;
      }
      if (event.target.closest("[data-calendar-open]")) {
        haptic();
        openDatePicker();
        return;
      }
      if (event.target.closest("[data-open-schedule]")) {
        haptic();
        showScreen("schedule");
        return;
      }
      if (event.target.closest("[data-dismiss-warning]")) {
        haptic();
        hideDataWarning();
        return;
      }
      if (event.target.closest("[data-retry-online]")) {
        haptic();
        loadData();
        return;
      }
      const gateRetry = event.target.closest("#gateRetry");
      if (gateRetry) {
        haptic();
        if (state.error === "data_unavailable") {
          gateRetry.disabled = true;
          const label = gateRetry.querySelector("span");
          if (label) label.textContent = "Проверяем…";
          loadData();
        } else {
          location.reload();
        }
        return;
      }
      if (event.target.closest("#retryButton")) {
        state.error = null;
        renderSkeletons();
        loadData();
      }
    });
    (_e = el("liveStatusIsland")) == null ? void 0 : _e.addEventListener("click", () => {
      var _a3;
      haptic();
      const island = el("liveStatusIsland");
      if ((island == null ? void 0 : island.dataset.kind) === "done") {
        showScreen("calls");
        return;
      }
      const nowSlot = (_a3 = dom.scheduleBody) == null ? void 0 : _a3.querySelector(".d2-slot.is-now, .lesson.is-now, .d2-gap.is-next, .d2-slot");
      if (nowSlot) {
        nowSlot.scrollIntoView({ behavior: "smooth", block: "center" });
        nowSlot.classList.add("is-highlighted");
        setTimeout(() => nowSlot.classList.remove("is-highlighted"), 1100);
      }
    });
    (_f = el("tgStatGroup")) == null ? void 0 : _f.addEventListener("click", () => {
      var _a3;
      haptic("light");
      (_a3 = el("rowGroup")) == null ? void 0 : _a3.click();
    });
    (_g = el("tgStatActivity")) == null ? void 0 : _g.addEventListener("click", () => {
      var _a3;
      haptic("light");
      (_a3 = el("rowOverrides")) == null ? void 0 : _a3.click();
    });
    (_h = el("tgShareGroupBtn")) == null ? void 0 : _h.addEventListener("click", () => {
      void shareCurrentSchedule();
    });
    (_i = el("rowShareSchedule")) == null ? void 0 : _i.addEventListener("click", () => {
      void shareCurrentSchedule();
    });
    const bindPrefToggle = (id, key, fallback, rerender = false) => {
      var _a3;
      (_a3 = el(id)) == null ? void 0 : _a3.addEventListener("click", () => {
        const next = !readBoolPref(key, fallback);
        store.set(key, String(next));
        applyBehaviorPrefs();
        haptic();
        if (rerender && state.data && isV2()) renderSchedule({ quiet: true });
      });
    };
    bindPrefToggle("prefLiveIslandSwitch", PREF_LIVE_ISLAND, true, false);
    bindPrefToggle("prefCompactDaySwitch", PREF_COMPACT_DAY, false, true);
    bindPrefToggle("prefHapticsSwitch", PREF_HAPTICS, true, false);
    (_j = el("dockDateChip")) == null ? void 0 : _j.addEventListener("click", () => {
      haptic("light");
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
    bindStickyScroll();
    bindSheetSwipeDismiss();
    bindSwipes();
    bindPullToRefresh();
    bindLessonContextMenu();
    bindToast();
  }
  function syncDockDateChip() {
    const chip = el("dockDateChip");
    if (!chip || !state.date) return;
    const date = fromISODate(state.date);
    const shortMonths = ["янв", "фев", "мар", "апр", "мая", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];
    const label = state.view === "week" ? "Неделя" : "".concat(date.getDate(), " ").concat(shortMonths[date.getMonth()]);
    chip.textContent = label;
  }
  function syncExamsTabBadge() {
    const badge = el("examsTabBadge");
    if (!badge) return;
    const group = state.data && state.group ? groupData(state.group) : null;
    const info = computeUpcomingExamBadge((group == null ? void 0 : group.exams) || [], toISODate(minskNow()), 3);
    if (!info.count) {
      badge.hidden = true;
      badge.textContent = "";
      return;
    }
    badge.hidden = false;
    badge.textContent = info.label;
    badge.dataset.urgent = info.daysLeft === 0 ? "true" : "false";
  }
  var toastTimer = 0;
  var toastUndoFn = null;
  function hideToast() {
    const node = el("unicToast");
    if (!node) return;
    window.clearTimeout(toastTimer);
    toastUndoFn = null;
    node.classList.remove("is-visible");
    window.setTimeout(() => {
      if (!node.classList.contains("is-visible")) node.hidden = true;
    }, 220);
  }
  function showToast(message, { undo = null, duration = 3e3 } = {}) {
    const node = el("unicToast");
    const textNode = el("unicToastText");
    const undoBtn = el("unicToastUndo");
    const fill = el("unicToastFill");
    if (!node || !textNode) return;
    window.clearTimeout(toastTimer);
    textNode.textContent = message;
    toastUndoFn = typeof undo === "function" ? undo : null;
    if (undoBtn) undoBtn.hidden = !toastUndoFn;
    if (fill) {
      fill.style.transition = "none";
      fill.style.transform = "scaleX(1)";
    }
    node.hidden = false;
    void node.offsetWidth;
    node.classList.add("is-visible");
    if (fill) {
      fill.style.transition = "transform ".concat(duration, "ms linear");
      fill.style.transform = "scaleX(0)";
    }
    toastTimer = window.setTimeout(hideToast, duration);
  }
  function bindToast() {
    var _a2;
    (_a2 = el("unicToastUndo")) == null ? void 0 : _a2.addEventListener("click", () => {
      const fn = toastUndoFn;
      hideToast();
      if (fn) {
        haptic("light");
        fn();
      }
    });
  }
  function readReactions() {
    try {
      const parsed = JSON.parse(store.get(REACTIONS_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (e) {
      return {};
    }
  }
  function writeReactions(map) {
    store.set(REACTIONS_KEY, JSON.stringify(map));
  }
  function cardLessonMeta(card) {
    return {
      subject: card.dataset.ctxSubject || "Пара",
      pair: card.dataset.ctxPair || "",
      start: card.dataset.ctxStart || "",
      end: card.dataset.ctxEnd || "",
      room: card.dataset.ctxRoom || "",
      teacher: card.dataset.ctxTeacher || "",
      type: card.dataset.ctxType || "",
      subgroup: card.dataset.ctxSub || "",
      ovKey: card.dataset.ctxOv || ""
    };
  }
  function paintCardReactions() {
    if (!dom.scheduleBody) return;
    const map = readReactions();
    dom.scheduleBody.querySelectorAll(".l2-card[data-ctx-subject]").forEach((card) => {
      const box = card.querySelector(".l2-reactions");
      if (!box) return;
      const key = lessonReactionKey(state.date, cardLessonMeta(card));
      const list = Array.isArray(map[key]) ? map[key] : [];
      const active = REACTION_META.filter((item) => list.includes(item.id));
      if (!active.length) {
        box.hidden = true;
        box.innerHTML = "";
        return;
      }
      box.hidden = false;
      box.innerHTML = active.map((item) => '<button class="l2-react-chip" type="button" data-inline-react="'.concat(escapeHtml(item.id), '" data-react-key="').concat(escapeHtml(key), '">').concat(escapeHtml(item.label), "</button>")).join("");
    });
  }
  function toggleReaction(key, reactId) {
    var _a2;
    const map = readReactions();
    const prev = Array.isArray(map[key]) ? map[key].slice() : [];
    const next = prev.includes(reactId) ? prev.filter((id) => id !== reactId) : [...prev, reactId];
    if (next.length) map[key] = next;
    else delete map[key];
    writeReactions(map);
    paintCardReactions();
    const label = ((_a2 = REACTION_META.find((item) => item.id === reactId)) == null ? void 0 : _a2.label) || reactId;
    const added = next.includes(reactId);
    showToast(added ? "Метка «".concat(label, "» добавлена") : "Метка «".concat(label, "» снята"), {
      undo: () => {
        const cur = readReactions();
        if (prev.length) cur[key] = prev;
        else delete cur[key];
        writeReactions(cur);
        paintCardReactions();
      }
    });
  }
  var ctxCard = null;
  var ctxMeta = null;
  function openLessonCtx(card) {
    const backdrop = el("lessonCtxBackdrop");
    if (!backdrop || !card) return;
    ctxCard = card;
    ctxMeta = cardLessonMeta(card);
    const key = lessonReactionKey(state.date, ctxMeta);
    const active = readReactions()[key] || [];
    el("lessonCtxMeta").textContent = [
      ctxMeta.pair ? "".concat(ctxMeta.pair, "-я пара") : "",
      [ctxMeta.start, ctxMeta.end].filter(Boolean).join("–"),
      ctxMeta.type
    ].filter(Boolean).join(" · ");
    el("lessonCtxTitle").textContent = ctxMeta.subject;
    el("lessonCtxSub").textContent = [
      ctxMeta.room ? "ауд. ".concat(ctxMeta.room) : "",
      ctxMeta.teacher
    ].filter(Boolean).join(" · ");
    backdrop.querySelectorAll("[data-ctx-react]").forEach((btn) => {
      const on = active.includes(btn.dataset.ctxReact);
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-pressed", String(on));
    });
    const editBtn = backdrop.querySelector('[data-ctx-action="edit"]');
    if (editBtn) editBtn.hidden = !ctxMeta.ovKey;
    haptic("medium");
    backdrop.hidden = false;
    void backdrop.offsetWidth;
    backdrop.classList.add("is-open");
  }
  function closeLessonCtx() {
    const backdrop = el("lessonCtxBackdrop");
    if (!backdrop || backdrop.hidden) return;
    backdrop.classList.remove("is-open");
    window.setTimeout(() => {
      if (!backdrop.classList.contains("is-open")) backdrop.hidden = true;
    }, 180);
  }
  async function copyLessonText(text, successMsg) {
    var _a2;
    try {
      if ((_a2 = navigator.clipboard) == null ? void 0 : _a2.writeText) {
        await navigator.clipboard.writeText(text);
      } else {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        ta.remove();
      }
      hapticResult("success");
      showToast(successMsg);
    } catch (e) {
      showToast("Не удалось скопировать");
    }
  }
  function bindLessonContextMenu() {
    var _a2, _b, _c, _d, _e, _f;
    const backdrop = el("lessonCtxBackdrop");
    let pressTimer = 0;
    let startX = 0;
    let startY = 0;
    (_a2 = dom.scheduleBody) == null ? void 0 : _a2.addEventListener("click", (event) => {
      const chip = event.target.closest("[data-inline-react]");
      if (!chip) return;
      event.stopPropagation();
      haptic("light");
      toggleReaction(chip.dataset.reactKey, chip.dataset.inlineReact);
    });
    (_b = dom.scheduleBody) == null ? void 0 : _b.addEventListener("contextmenu", (event) => {
      const card = event.target.closest(".l2-card[data-ctx-subject]");
      if (!card) return;
      event.preventDefault();
      openLessonCtx(card);
    });
    (_c = dom.scheduleBody) == null ? void 0 : _c.addEventListener("touchstart", (event) => {
      if (event.touches.length !== 1) return;
      const card = event.target.closest(".l2-card[data-ctx-subject]");
      if (!card || event.target.closest("button")) return;
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(() => {
        openLessonCtx(card);
      }, 420);
    }, { passive: true });
    const cancelPress = () => window.clearTimeout(pressTimer);
    (_d = dom.scheduleBody) == null ? void 0 : _d.addEventListener("touchmove", (event) => {
      if (!event.touches[0]) return;
      if (Math.hypot(event.touches[0].clientX - startX, event.touches[0].clientY - startY) > 10) {
        cancelPress();
      }
    }, { passive: true });
    (_e = dom.scheduleBody) == null ? void 0 : _e.addEventListener("touchend", cancelPress, { passive: true });
    (_f = dom.scheduleBody) == null ? void 0 : _f.addEventListener("touchcancel", cancelPress, { passive: true });
    backdrop == null ? void 0 : backdrop.addEventListener("click", (event) => {
      var _a3;
      if (event.target === backdrop) {
        closeLessonCtx();
        return;
      }
      const reactBtn = event.target.closest("[data-ctx-react]");
      if (reactBtn && ctxMeta) {
        const key = lessonReactionKey(state.date, ctxMeta);
        haptic("light");
        toggleReaction(key, reactBtn.dataset.ctxReact);
        closeLessonCtx();
        return;
      }
      const actionBtn = event.target.closest("[data-ctx-action]");
      if (!actionBtn || !ctxMeta) return;
      const action = actionBtn.dataset.ctxAction;
      const meta = ctxMeta;
      const card = ctxCard;
      closeLessonCtx();
      if (action === "edit") {
        (_a3 = card == null ? void 0 : card.querySelector(".ov-edit")) == null ? void 0 : _a3.click();
        return;
      }
      const text = formatLessonShareText(meta, {
        dateLabel: state.date ? ruDate(state.date) : "",
        groupName: state.group || ""
      });
      if (action === "copy") {
        void copyLessonText(text, "Пара скопирована ✓");
      } else if (action === "share") {
        if (navigator.share) {
          navigator.share({ text }).catch(() => {
            void copyLessonText(text, "Текст готов для пересылки");
          });
        } else {
          void copyLessonText(text, "Текст готов для пересылки");
        }
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") closeLessonCtx();
    });
  }
  function bindPullToRefresh() {
    const indicator = el("pullRefreshIndicator");
    if (!indicator) return;
    let tracking = false;
    let startY = 0;
    let pull = 0;
    let refreshing = false;
    document.addEventListener("touchstart", (event) => {
      if (refreshing || event.touches.length !== 1 || state.screen !== "schedule") return;
      if (window.scrollY > 2 || event.target.closest(".sheet-backdrop, .calendar-backdrop, .ctx-backdrop")) return;
      tracking = true;
      startY = event.touches[0].clientY;
      pull = 0;
    }, { passive: true });
    document.addEventListener("touchmove", (event) => {
      if (!tracking || !event.touches[0]) return;
      const dy = event.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 2) {
        if (pull > 0) {
          pull = 0;
          indicator.style.transform = "";
          indicator.classList.remove("is-pulling", "is-armed");
        }
        return;
      }
      pull = Math.min(82, dy * 0.45);
      indicator.classList.add("is-pulling");
      indicator.classList.toggle("is-armed", pull >= 50);
      indicator.style.transform = "translate3d(0, ".concat(pull - 44, "px, 0)");
      indicator.style.opacity = String(Math.min(1, pull / 48));
    }, { passive: true });
    const endPull = () => {
      if (!tracking) return;
      tracking = false;
      const armed = pull >= 50 && !refreshing;
      pull = 0;
      indicator.classList.remove("is-armed");
      if (armed) {
        refreshing = true;
        haptic("medium");
        indicator.classList.add("is-refreshing");
        indicator.style.transform = "translate3d(0, 8px, 0)";
        indicator.style.opacity = "1";
        Promise.resolve(loadData()).finally(() => {
          refreshing = false;
          indicator.classList.remove("is-pulling", "is-refreshing");
          indicator.style.transform = "";
          indicator.style.opacity = "";
          showToast("Расписание обновлено");
        });
        return;
      }
      indicator.classList.remove("is-pulling");
      indicator.style.transform = "";
      indicator.style.opacity = "";
    };
    document.addEventListener("touchend", endPull, { passive: true });
    document.addEventListener("touchcancel", endPull, { passive: true });
  }
  function bindStickyScroll() {
    const dock = el("scheduleStickyDock");
    const pill = el("scrollDatePill");
    let lastStuck = false;
    let hidePillTimer = 0;
    const updateScrollPill = () => {
      if (!pill) return;
      let text = "";
      if (state.screen === "schedule" && state.view === "week") {
        const headings = [...document.querySelectorAll("#scheduleBody .w2-day .w2-name b")];
        const active = headings.filter((h) => h.getBoundingClientRect().top <= 130).pop();
        text = active ? active.textContent.trim() : "";
      }
      if (!text || window.scrollY < 160) {
        pill.classList.remove("is-visible");
        return;
      }
      pill.textContent = text;
      pill.classList.add("is-visible");
      window.clearTimeout(hidePillTimer);
      hidePillTimer = window.setTimeout(() => pill.classList.remove("is-visible"), 950);
    };
    let scrollTick = false;
    const runSync = () => {
      scrollTick = false;
      const y = window.scrollY;
      if (dock) {
        const stuck = lastStuck ? y > 24 : y > 56;
        if (stuck !== lastStuck) {
          lastStuck = stuck;
          dock.classList.toggle("is-stuck", stuck);
        }
      }
      updateScrollPill();
    };
    const sync = () => {
      if (scrollTick) return;
      scrollTick = true;
      requestAnimationFrame(runSync);
    };
    window.addEventListener("scroll", sync, { passive: true });
    runSync();
  }
  function bindSheetSwipeDismiss() {
    let activeSheet = null;
    let startY = 0;
    let startX = 0;
    let deltaY = 0;
    let dragging = false;
    document.addEventListener("touchstart", (event) => {
      if (event.touches.length !== 1) return;
      const target = event.target;
      const sheet = target.closest(".sheet, .calendar-sheet");
      if (!sheet) return;
      const fromHandle = Boolean(target.closest(".sheet-drag-handle, .cal-sheet-handle"));
      if (!fromHandle && sheet.scrollTop > 0) return;
      activeSheet = sheet;
      startY = event.touches[0].clientY;
      startX = event.touches[0].clientX;
      deltaY = 0;
      dragging = false;
    }, { passive: true });
    document.addEventListener("touchmove", (event) => {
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
        activeSheet.classList.add("is-dragging");
      }
      deltaY = Math.max(0, dy);
      activeSheet.style.transform = "translate3d(0, ".concat(deltaY, "px, 0)");
    }, { passive: true });
    const settle = () => {
      var _a2;
      if (!activeSheet) return;
      const sheet = activeSheet;
      const moved = deltaY;
      const wasDragging = dragging;
      activeSheet = null;
      dragging = false;
      deltaY = 0;
      sheet.classList.remove("is-dragging");
      if (wasDragging && moved > 76) {
        sheet.style.transform = "";
        haptic();
        (_a2 = sheet.querySelector(".sheet-close, .calendar-close")) == null ? void 0 : _a2.click();
        return;
      }
      sheet.style.transform = "";
    };
    document.addEventListener("touchend", settle, { passive: true });
    document.addEventListener("touchcancel", settle, { passive: true });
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
          node.style.transform = "translate3d(".concat(shift, "px,0,0)");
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
  function cleanupLegacyOfflineArtifacts() {
    try {
      ["bteu.data.v2", "unic.offline.ready.v1", "unic.offline.saved-at.v1", "unic.offline.persistent.v1"].forEach((key) => localStorage.removeItem(key));
    } catch (error) {
    }
    try {
      if (navigator.serviceWorker && navigator.serviceWorker.getRegistrations) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          registrations.forEach((registration) => {
            const worker = registration.active || registration.waiting || registration.installing;
            if (!worker || !worker.scriptURL) return;
            try {
              const url = new URL(worker.scriptURL);
              if (url.origin === location.origin && url.pathname === "/offline-worker.js") {
                registration.unregister().catch(() => {
                });
              }
            } catch (error) {
            }
          });
        }).catch(() => {
        });
      }
    } catch (error) {
    }
    try {
      if (window.caches && typeof window.caches.keys === "function") {
        window.caches.keys().then((keys) => Promise.all(
          keys.filter((key) => key.indexOf("unic-shell-") === 0).map((key) => window.caches.delete(key))
        )).catch(() => {
        });
      }
    } catch (error) {
    }
  }
  function boot() {
    window.__bteuBoot = true;
    try {
      startApp();
    } catch (error) {
      fatal(error);
    }
  }
  async function isExternalAccessEnabled() {
    try {
      const result = await fetchJson("/api/access", {}, 3500);
      return Boolean(result.ok && result.data && result.data.externalAccess === true);
    } catch (e) {
      return false;
    }
  }
  function bootMain() {
    overrideController.wire();
    if (initData) void overrideController.sync();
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
    const savedView = store.get(VIEW_KEY);
    if (urlView === "week" || urlView === "day") state.view = urlView;
    else if (savedView === "week" || savedView === "day") state.view = savedView;
    const SCREENS = ["schedule", "calls", "exams", "profile", "picker", "feedback"];
    const targetScreen = SCREENS.includes(urlTab) ? urlTab : "schedule";
    renderSkeletons();
    showScreen(state.group && targetScreen !== "picker" ? targetScreen : state.group ? "schedule" : "picker");
    const dataLoading = loadData({ fromBoot: true });
    markReady();
    dataLoading.then(() => finalizeLoadedData({ targetScreen, restoring, pendingSync })).catch(fatal);
  }
  function startApp() {
    initTelegram();
    cleanupLegacyOfflineArtifacts();
    applyDesign(store.get(DESIGN_KEY));
    applyBehaviorPrefs();
    bindEvents();
    if (!initData) {
      renderSkeletons();
      isExternalAccessEnabled().then((allowed) => {
        if (allowed) {
          bootMain();
          return;
        }
        showScreen("gate");
        renderGate("missing_init_data");
        markReady();
      });
      return;
    }
    bootMain();
  }
  function openPickerScreen() {
    var _a2, _b, _c, _d;
    state.picker.group = state.group || null;
    state.picker.lang = state.lang || null;
    state.picker.faculty = state.group && ((_a2 = facultyOf(state.data, state.group)) == null ? void 0 : _a2.code) || ((_d = (_c = (_b = state.data) == null ? void 0 : _b.faculties) == null ? void 0 : _c[0]) == null ? void 0 : _d.code) || null;
    renderPicker();
    showScreen("picker");
  }
  function renderGate(reason = "data_unavailable") {
    const messages = {
      missing_init_data: [
        "Только через Telegram",
        "Расписание открывается только внутри мини-приложения Telegram, в обычном браузере оно недоступно.",
        "Откройте бота в Telegram и нажмите кнопку с расписанием.",
        "search"
      ],
      expired: [
        "Сессия запуска устарела",
        "Параметры входа больше недействительны.",
        "Обновите страницу или откройте приложение повторно.",
        "search"
      ],
      bot_token_missing: [
        "Сервис временно не настроен",
        "На сервере приложения не завершена настройка интеграции.",
        "Сообщите администратору сервиса.",
        "signal"
      ],
      bad_signature: [
        "Не удалось проверить подпись",
        "Параметры запуска не совпали с настройками сервера.",
        "Попробуйте обновить страницу или открыть веб-версию без параметров.",
        "signal"
      ],
      data_unavailable: [
        "Не удалось загрузить расписание",
        "Проверьте подключение к интернету. Если интернет работает, а расписание не открывается, временно отключите личный DNS или VPN.",
        "Нажмите кнопку ниже — мы сразу попробуем загрузить расписание снова.",
        "signal"
      ]
    };
    const [title, message, hint, formKind] = messages[reason] || messages.data_unavailable;
    const formSlot = el("gateForm");
    if (formSlot) formSlot.innerHTML = spatialForm(formKind || "signal");
    el("gateTitle").textContent = title;
    el("gateMessage").textContent = message;
    el("gateHint").textContent = hint;
    const codeBox = el("gateCode");
    if (codeBox) {
      const rawCode = reason === "data_unavailable" && lastDataError ? String(lastDataError).slice(0, 80) : "";
      codeBox.hidden = !rawCode;
      codeBox.textContent = rawCode ? "Код: ".concat(rawCode) : "";
    }
    const retry = el("gateRetry");
    if (retry) {
      retry.hidden = ["bot_token_missing", "bad_signature", "missing_init_data"].includes(reason);
      retry.disabled = false;
      const label = retry.querySelector("span");
      if (label) label.textContent = reason === "data_unavailable" ? "Попробовать снова" : "Обновить";
    }
    if (dom.tabbar) dom.tabbar.hidden = true;
  }
  boot();
})();
