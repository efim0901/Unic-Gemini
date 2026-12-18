
import {
  TYPES, applyOverrides, cleanFields, clearGroupOverrides, countForGroup,
  emptyOverrides, exportOverridesJson, importOverridesJson, localOverridesStorageKey, newId, removeOverride,
  sanitizeItem, sanitizeOverrides, upsertOverride,
} from './overrides.js';
import { fromISODate, isoWeekday, resolveWeekType, toggleQuickTag } from './core.js';

const DAY_LABELS = ['', 'по понедельникам', 'по вторникам', 'по средам', 'по четвергам', 'по пятницам', 'по субботам', 'по воскресеньям'];

export function createOverridesController(ctx) {
  const {
    state, initData, store, el, dom, dayData, renderAll, fetchJson,
    INIT_DATA_HEADER, haptic, formatCalendarDate, ruDate, escapeHtml,
    showOverlay, hideOverlay, isOverlayOpen, syncTelegramBackButton,
  } = ctx;

  const storageKey = localOverridesStorageKey(initData) || 'bteu.overrides.v1:web';
  const form = { add: false, lesson: null, iso: '' };
  let syncTimer = null;
  let resetArmed = false;
  let returnFocus = null;
  let wired = false;

  function loadLocal() {
    if (!storageKey) return emptyOverrides();
    try {
      return sanitizeOverrides(JSON.parse(store.get(storageKey) || 'null'));
    } catch {
      return emptyOverrides();
    }
  }

  state.overrides = loadLocal();

  function save(next) {
    const clean = sanitizeOverrides(next);
    clean.updatedAt = Math.max(Date.now(), Number(state.overrides?.updatedAt || 0) + 1);
    state.overrides = clean;
    if (storageKey) store.set(storageKey, JSON.stringify(clean));
    clearTimeout(syncTimer);
    syncTimer = setTimeout(() => { push(); }, 500);
  }

  function adopt(remote) {
    state.overrides = sanitizeOverrides(remote);
    if (storageKey) store.set(storageKey, JSON.stringify(state.overrides));
    renderAll();
  }

  function push() {
    if (!initData || !storageKey) return Promise.resolve(false);
    return fetchJson('/api/me/overrides', {
      method: 'PUT',
      headers: { 'content-type': 'application/json', [INIT_DATA_HEADER]: initData },
      body: JSON.stringify({ overrides: state.overrides }),
    }, 8000).then((result) => {
      if (result.status === 409 && result.data?.overrides) adopt(result.data.overrides);
      return result.ok;
    }).catch(() => false);
  }

  function sync() {
    if (!initData || !storageKey) return Promise.resolve();
    return fetchJson('/api/me/overrides', {
      headers: { [INIT_DATA_HEADER]: initData },
    }, 5000).then((result) => {
      if (!result.ok || !result.data) return;
      const remote = sanitizeOverrides(result.data.overrides);
      if (remote.updatedAt > state.overrides.updatedAt) adopt(remote);
      else if (state.overrides.updatedAt > remote.updatedAt) push();
    }).catch(() => {});
  }

  function contextFor(iso) {
    const weekday = isoWeekday(fromISODate(iso));
    const group = state.data?.groups?.[state.group];
    const weekType = group?.form === 'заочная' || weekday === 7
      ? null
      : resolveWeekType(iso, state.data?.weekCalendar, state.data?.meta?.semesterStart) || null;
    return { iso, weekday, weekType };
  }

  function apply(lessons, context, groupName) {
    const group = state.data?.groups?.[groupName];
    const weekType = group?.form === 'заочная' || context.weekday === 7 ? null : context.weekType;
    return applyOverrides(lessons, { ...context, weekType }, state.overrides, groupName);
  }

  function addControls() {
    if (!dom.scheduleBody || state.view === 'week' || state.error || !state.data || !state.group) return;
    if (!state.data.groups?.[state.group] || dom.scheduleBody.querySelector('.ov-bar')) return;
    dom.scheduleBody.insertAdjacentHTML('beforeend',
      '<div class="ov-bar"><button class="ov-add" type="button" data-ov-add><svg class="icon icon-sm" aria-hidden="true"><use href="#i-plus"/></svg><span>Добавить свою пару</span></button><span class="ov-private-note">Эти изменения видны только вам</span></div>');
  }

  function updateRow() {
    const sub = el('profileOvSub');
    if (!sub) return;
    const count = state.group ? countForGroup(state.overrides, state.group) : 0;
    const mod10 = count % 10;
    const mod100 = count % 100;
    const word = mod10 === 1 && mod100 !== 11 ? 'правка'
      : mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14) ? 'правки' : 'правок';
    sub.textContent = count ? count + ' ' + word + ' · только у вас' : 'пока нет изменений';
  }

  function showError(message) {
    const box = el('ovError');
    box.textContent = message || '';
    box.hidden = !message;
  }

  function selectedScope() {
    return document.querySelector('input[name="ovScope"]:checked')?.value || 'date';
  }

  function baseItem(scope) {
    const context = contextFor(form.iso);
    const item = { id: newId(), group: state.group, scope, date: form.iso, weekday: context.weekday };
    if (context.weekType) item.weekType = context.weekType;
    return item;
  }

  function closeSheet() {
    hideOverlay(dom.ovBackdrop);
    syncTelegramBackButton();
    if (returnFocus?.focus) returnFocus.focus();
    returnFocus = null;
  }

  function openSheet({ key = null, add = false } = {}) {
    if (!state.data || !state.group || !dom.ovBackdrop) return;
    const iso = state.date;
    const lesson = add ? null : dayData(iso).lessons.find((item) => item._ovKey === key);
    if (!add && !lesson) return;

    form.add = add;
    form.lesson = lesson;
    form.iso = iso;
    const context = contextFor(iso);
    el('ovTitle').textContent = add ? 'Новая пара' : lesson.custom ? 'Моя пара' : 'Изменить пару';
    el('ovHint').textContent = formatCalendarDate(iso) + (context.weekType ? ' · ' + context.weekType : '') +
      '. Изменения сохраняются только в вашем расписании.';
    el('ovSubject').value = lesson?.subject || '';
    el('ovStart').value = lesson?.start || '';
    el('ovEnd').value = lesson?.end || '';
    el('ovRoom').value = lesson?.room || '';
    el('ovTeacher').value = lesson?.teacher || '';

    const currentType = lesson?.type || (add ? 'Практика' : '');
    const types = TYPES.includes(currentType) || !currentType ? TYPES : TYPES.concat(currentType);
    el('ovType').innerHTML = ['<option value="">Без типа</option>']
      .concat(types.map((type) => '<option value="' + escapeHtml(type) + '"' +
        (type === currentType ? ' selected' : '') + '>' + escapeHtml(type) + '</option>')).join('');

    const existing = lesson?._ovId ? state.overrides.items.find((item) => item.id === lesson._ovId) : null;
    const scopes = [
      ['date', 'Только ' + ruDate(iso)],
      context.weekType ? ['series', DAY_LABELS[context.weekday] + ' на неделе «' + context.weekType + '»'] : null,
      ['weekday', DAY_LABELS[context.weekday] + ', на обеих неделях'],
    ].filter(Boolean);
    const chosen = existing && scopes.some((scope) => scope[0] === existing.scope) ? existing.scope : 'date';
    el('ovScope').innerHTML = '<legend>Когда действует</legend>' + scopes.map(([value, label]) =>
      '<label class="ov-radio"><input type="radio" name="ovScope" value="' + value + '"' +
      (value === chosen ? ' checked' : '') + '><span>' + escapeHtml(label) + '</span></label>').join('');

    el('ovHide').hidden = add;
    el('ovHide').querySelector('span').textContent = lesson?.custom ? 'Удалить мою пару' : 'Убрать пару';
    el('ovReset').hidden = add || !lesson || !lesson.edited || Boolean(lesson.custom);
    showError('');
    syncQuickTags();
    returnFocus = document.activeElement;
    showOverlay(dom.ovBackdrop);
    syncTelegramBackButton();
    el('ovSubject').focus();
  }

  function syncQuickTags() {
    const container = el('ovQuickTags');
    const input = el('ovSubject');
    if (!container || !input) return;
    const text = String(input.value || '').toLowerCase();
    container.querySelectorAll('[data-quick-tag]').forEach((chip) => {
      const tag = String(chip.dataset.quickTag || '').toLowerCase();
      const active = Boolean(tag) && text.includes(`[${tag}]`);
      chip.classList.toggle('is-active', active);
      chip.setAttribute('aria-pressed', String(active));
    });
  }

  function closeList() {
    hideOverlay(dom.ovListBackdrop);
    syncTelegramBackButton();
    if (returnFocus?.focus) returnFocus.focus();
    returnFocus = null;
  }

  function itemText(item) {
    const when = item.scope === 'date' ? ruDate(item.date)
      : item.scope === 'series' ? DAY_LABELS[item.weekday] + ' · ' + item.weekType
      : DAY_LABELS[item.weekday];
    const fields = item.fields || {};
    if (item.kind === 'add') return { title: '+ ' + fields.subject, detail: fields.start + '–' + fields.end + ' · ' + when };
    if (item.kind === 'hide') return { title: 'Убрана: ' + (item.title || 'пара'), detail: when };
    const parts = [];
    if (fields.subject) parts.push('«' + fields.subject + '»');
    if (fields.start || fields.end) parts.push((fields.start || '…') + '–' + (fields.end || '…'));
    if ('room' in fields) parts.push(fields.room ? 'ауд. ' + fields.room : 'без аудитории');
    if ('teacher' in fields) parts.push(fields.teacher || 'без преподавателя');
    if (fields.type) parts.push(fields.type);
    return { title: 'Изменена: ' + (item.title || 'пара'), detail: parts.join(' · ') + ' · ' + when };
  }

  function renderList() {
    const items = state.overrides.items.filter((item) => item.group === state.group);
    const box = el('ovListBody');
    resetArmed = false;
    if (!items.length) {
      box.innerHTML = '<p class="ov-empty">Здесь появятся ваши изменения. Нажмите карандаш на паре или добавьте свою пару на экране расписания.</p>';
      return;
    }
    box.innerHTML = '<ul class="ov-list">' + items.map((item) => {
      const text = itemText(item);
      return '<li class="ov-item"><div><b>' + escapeHtml(text.title) + '</b><span>' +
        escapeHtml(text.detail) + '</span></div><button class="ov-del" type="button" data-ov-del="' +
        escapeHtml(item.id) + '">Убрать</button></li>';
    }).join('') + '</ul><button class="button ov-reset-all" type="button" id="ovResetAll"><span>Сбросить все правки</span></button>';
  }

  function openList() {
    renderList();
    returnFocus = document.activeElement;
    showOverlay(dom.ovListBackdrop);
    syncTelegramBackButton();
    el('ovListClose').focus();
  }

  function commit(next) {
    save(next);
    closeSheet();
    renderAll();
  }

  function saveForm() {
    const raw = {
      subject: el('ovSubject').value,
      start: el('ovStart').value,
      end: el('ovEnd').value,
      type: el('ovType').value,
      room: el('ovRoom').value,
      teacher: el('ovTeacher').value,
    };
    if (!raw.subject.trim()) return showError('Укажите название пары');
    const time = cleanFields({ start: raw.start, end: raw.end });
    if (time.error) return showError(time.error);

    const scope = selectedScope();
    const lesson = form.lesson;
    const previous = lesson?._ovId ? state.overrides.items.find((entry) => entry.id === lesson._ovId) : null;
    let item;

    if (form.add || lesson?.custom) {
      const checked = cleanFields(raw, { full: true });
      if (checked.error) return showError(checked.error);
      item = { ...baseItem(scope), id: previous?.id || newId(), kind: 'add', fields: checked.fields, title: checked.fields.subject };
    } else {
      const original = lesson._orig || lesson;
      const changed = {};
      ['subject', 'type', 'room', 'teacher', 'start', 'end'].forEach((field) => {
        if (raw[field].trim() !== String(original[field] ?? '')) changed[field] = raw[field];
      });
      if (!Object.keys(changed).length) {
        if (previous) return commit(removeOverride(state.overrides, previous.id));
        return closeSheet();
      }
      const checked = cleanFields(changed);
      if (checked.error) return showError(checked.error);
      item = { ...baseItem(scope), id: previous?.id || newId(), kind: 'edit', key: lesson._ovKey, fields: checked.fields, title: original.subject };
    }

    const clean = sanitizeItem(item);
    if (!clean) return showError('Не удалось сохранить: проверьте поля');
    const base = previous ? removeOverride(state.overrides, previous.id) : state.overrides;
    commit(upsertOverride(base, clean));
  }

  function hideLesson() {
    const lesson = form.lesson;
    if (!lesson) return;
    if (lesson.custom) return commit(removeOverride(state.overrides, lesson._ovId));
    const clean = sanitizeItem({
      ...baseItem(selectedScope()), kind: 'hide', key: lesson._ovKey, fields: {},
      title: (lesson._orig || lesson).subject,
    });
    if (!clean) return showError('Не удалось убрать пару');
    const previous = lesson._ovId ? state.overrides.items.find((entry) => entry.id === lesson._ovId) : null;
    const base = previous ? removeOverride(state.overrides, previous.id) : state.overrides;
    commit(upsertOverride(base, clean));
  }

  function resetLesson() {
    const lesson = form.lesson;
    if (lesson?._ovId) commit(removeOverride(state.overrides, lesson._ovId));
  }

  function closeTop() {
    if (isOverlayOpen(dom.ovBackdrop)) { closeSheet(); return true; }
    if (isOverlayOpen(dom.ovListBackdrop)) { closeList(); return true; }
    return false;
  }

  function wire() {
    if (wired) return;
    wired = true;
    el('ovClose').addEventListener('click', closeSheet);
    dom.ovBackdrop.addEventListener('click', (event) => { if (event.target === dom.ovBackdrop) closeSheet(); });
    el('ovQuickTags')?.addEventListener('click', (event) => {
      const chip = event.target.closest('[data-quick-tag]');
      const input = el('ovSubject');
      if (!chip || !input) return;
      input.value = toggleQuickTag(input.value, chip.dataset.quickTag);
      haptic();
      syncQuickTags();
    });
    el('ovSubject')?.addEventListener('input', syncQuickTags);
    el('ovSave').addEventListener('click', saveForm);
    el('ovHide').addEventListener('click', hideLesson);
    el('ovReset').addEventListener('click', resetLesson);
    el('ovListClose').addEventListener('click', closeList);
    dom.ovListBackdrop.addEventListener('click', (event) => {
      if (event.target === dom.ovListBackdrop) { closeList(); return; }
      const remove = event.target.closest('[data-ov-del]');
      if (remove) {
        save(removeOverride(state.overrides, remove.dataset.ovDel));
        renderList();
        renderAll();
        return;
      }
      if (event.target.closest('#ovResetAll')) {
        const button = el('ovResetAll');
        if (!resetArmed) {
          resetArmed = true;
          button.querySelector('span').textContent = 'Нажмите ещё раз для сброса';
          return;
        }
        save(clearGroupOverrides(state.overrides, state.group));
        renderList();
        renderAll();
      }
    });
    el('rowOverrides').addEventListener('click', openList);

    // Перехватываем нажатие в capture-фазе, чтобы карточка-родитель не приняла его за переход к паре.
    document.addEventListener('click', (event) => {
      const edit = event.target.closest('[data-ov-edit]');
      if (edit) {
        event.preventDefault();
        event.stopPropagation();
        haptic();
        openSheet({ key: edit.dataset.ovEdit });
        return;
      }
      if (event.target.closest('[data-ov-add]')) {
        event.preventDefault();
        event.stopPropagation();
        haptic();
        openSheet({ add: true });
      }
    }, true);

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && closeTop()) event.preventDefault();
    });
  }

  const exportJson = () => exportOverridesJson(state.overrides, state.group);
  const importJson = (jsonString) => {
    const res = importOverridesJson(state.overrides, jsonString, state.group);
    if (res.ok) {
      save(res.overrides);
      renderAll();
    }
    return res;
  };

  const controller = {
    apply,
    addControls,
    updateRow,
    sync,
    wire,
    isOpen: () => isOverlayOpen(dom.ovBackdrop) || isOverlayOpen(dom.ovListBackdrop),
    closeTop,
    exportJson,
    importJson,
  };

  if (typeof window !== 'undefined') window.UnicOverrides = controller;
  return controller;
}
