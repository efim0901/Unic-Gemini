/* UNIC theme system v3: appearance modes, curated Spatial Glass palettes (incl. Transformative Teal 2026) and live custom editor API. */
(function (root) {
  'use strict';
  var APPEARANCE_KEY = 'unic.theme.appearance.v1';
  var PALETTE_KEY = 'unic.theme.palette.v1';
  var CUSTOM_KEY = 'unic.theme.custom.v1';
  var APPEARANCES = ['system', 'dark', 'light'];
  var PALETTE_IDS = ['bteu', 'teal2026', 'emerald', 'violet', 'rose', 'amber'];
  var FIELDS = ['background', 'surface', 'accent', 'text', 'muted'];
  var APPEARANCE_LABELS = { system: 'Авто', dark: 'Тёмная', light: 'Светлая' };
  /* [background, surface, accent, accentStrong, text, muted, gold, info] — Calm Studio Matte */
  var PRESETS = {
    bteu: {
      label: 'БТЭУ',
      dark: ['#0c1220', '#141c2e', '#3b74d6', '#78aef5', '#eef2f8', '#8d9bb3', '#dcb458', '#5aa8d8'],
      light: ['#edf1f7', '#f7f9fc', '#2459b8', '#173f8c', '#141d2e', '#5b6b84', '#a97d22', '#2d6ea3']
    },
    teal2026: {
      label: 'Морской 2026',
      /* Desaturated Transformative Teal matte variant */
      dark: ['#11171a', '#182126', '#3b787f', '#67a5ad', '#e9eeef', '#85969b', '#b89b6a', '#5c989e'],
      light: ['#eaeef0', '#f5f7f8', '#336b72', '#265359', '#192225', '#5e6e73', '#967b4c', '#3d767d']
    },
    emerald: {
      label: 'Хвоя',
      dark: ['#121714', '#1a211d', '#487c63', '#73aa8f', '#eaece9', '#87958c', '#b59b69', '#61967b'],
      light: ['#ecefe9', '#f5f7f3', '#3e6c56', '#2e5442', '#1b231e', '#627067', '#947b4b', '#4b7b63']
    },
    violet: {
      label: 'Дымка',
      dark: ['#151419', '#1e1c24', '#6e6396', '#9d92c4', '#eceaef', '#8e8b99', '#b69a6b', '#6e8e88'],
      light: ['#eeedf2', '#f7f6fa', '#5e5384', '#4a406b', '#201e28', '#6b6778', '#967b4d', '#547873']
    },
    rose: {
      label: 'Терракота',
      dark: ['#181416', '#231d1f', '#8f606d', '#bf8e9b', '#efeaec', '#99898e', '#b89b6a', '#6d928b'],
      light: ['#f2ecee', '#faf6f7', '#7d4f5c', '#633d48', '#271e21', '#756469', '#997b4d', '#547871']
    },
    amber: {
      label: 'Песок',
      dark: ['#171512', '#211e1a', '#94774b', '#c2a373', '#efece6', '#948d82', '#c2a373', '#6a9185'],
      light: ['#f2efe9', '#faf8f3', '#7e6239', '#634c2b', '#25211b', '#736b60', '#947442', '#4f776b']
    }
  };
  var DEFAULT_CUSTOM = { background: '#0c1220', surface: '#141c2e', accent: '#3b74d6', text: '#eef2f8', muted: '#8d9bb3' };

  function normalizeAppearance(value) { return APPEARANCES.indexOf(value) >= 0 ? value : 'dark'; }
  function normalizePalette(value) {
    if (value === 'ocean') return 'teal2026';
    return value === 'custom' || PALETTE_IDS.indexOf(value) >= 0 ? value : 'bteu';
  }
  function normalizeHex(value, fallback) {
    var color = String(value || '').replace(/\s/g, '');
    if (/^#[0-9a-f]{3}$/i.test(color)) {
      color = '#' + color.charAt(1) + color.charAt(1) + color.charAt(2) + color.charAt(2) + color.charAt(3) + color.charAt(3);
    }
    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : fallback;
  }
  function normalizeCustom(value) {
    var source = value && typeof value === 'object' ? value : {};
    var result = {};
    for (var i = 0; i < FIELDS.length; i++) result[FIELDS[i]] = normalizeHex(source[FIELDS[i]], DEFAULT_CUSTOM[FIELDS[i]]);
    return result;
  }
  function cloneColors(value) {
    var result = {};
    for (var i = 0; i < FIELDS.length; i++) result[FIELDS[i]] = value[FIELDS[i]];
    return result;
  }
  function read(key, fallback) {
    try { var value = root.localStorage && root.localStorage.getItem(key); return value || fallback; }
    catch (error) { return fallback; }
  }
  function write(key, value) {
    try { if (root.localStorage) root.localStorage.setItem(key, value); } catch (error) {}
  }
  function remove(key) {
    try { if (root.localStorage) root.localStorage.removeItem(key); } catch (error) {}
  }
  function parseJson(value) { try { return JSON.parse(value || 'null'); } catch (error) { return null; } }
  function effectiveAppearance(preference) {
    if (preference === 'light' || preference === 'dark') return preference;
    try {
      var tg = root.Telegram && root.Telegram.WebApp;
      if (tg && (tg.colorScheme === 'light' || tg.colorScheme === 'dark')) return tg.colorScheme;
    } catch (error) {}
    try { return root.matchMedia && root.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'; }
    catch (error) { return 'dark'; }
  }
  function rgb(hex) {
    var h = normalizeHex(hex, '#000000').slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
  }
  function rgbText(hex) { return rgb(hex).join(', '); }
  function rgba(hex, alpha) { return 'rgba(' + rgbText(hex) + ', ' + alpha + ')'; }
  function mix(a, b, amount) {
    var x = rgb(a), y = rgb(b), p = Math.max(0, Math.min(1, amount));
    function part(m, n) { var v = Math.round(m + (n - m) * p).toString(16); return v.length < 2 ? '0' + v : v; }
    return '#' + part(x[0], y[0]) + part(x[1], y[1]) + part(x[2], y[2]);
  }

  var doc = root.document;
  var savedCustom = doc ? parseJson(read(CUSTOM_KEY, '')) : null;
  var state = {
    appearance: doc ? normalizeAppearance(read(APPEARANCE_KEY, 'dark')) : 'dark',
    palette: doc ? normalizePalette(read(PALETTE_KEY, 'bteu')) : 'bteu',
    customColors: normalizeCustom(savedCustom),
    customDraft: normalizeCustom(savedCustom),
    customPreview: false,
    previewReturnPalette: null
  };

  if (!doc) {
    root.UnicTheme = {
      normalizeAppearance: normalizeAppearance,
      normalizePalette: normalizePalette,
      normalizeHex: normalizeHex,
      normalizeCustomColors: normalizeCustom,
      appearanceKey: APPEARANCE_KEY,
      paletteKey: PALETTE_KEY,
      customKey: CUSTOM_KEY,
      appearances: APPEARANCES.slice(),
      palettes: PALETTE_IDS.slice(),
      presets: PRESETS,
      getState: function () {
        return {
          appearance: state.appearance,
          palette: state.palette,
          customPreview: state.customPreview,
          customColors: cloneColors(state.customColors),
          customDraft: cloneColors(state.customDraft)
        };
      }
    };
    return;
  }

  var html = doc.documentElement;

  function getColors(mode) {
    if (state.palette === 'custom') {
      var c = state.customPreview ? state.customDraft : state.customColors;
      return {
        background: c.background,
        surface: c.surface,
        accent: c.accent,
        accentStrong: mix(c.accent, mode === 'dark' ? '#ffffff' : '#000000', mode === 'dark' ? 0.22 : 0.14),
        text: c.text,
        muted: c.muted,
        gold: '#dcb458',
        info: mix(c.accent, '#5aa8d8', 0.45)
      };
    }
    var preset = PRESETS[state.palette] || PRESETS.bteu;
    var values = preset[mode] || preset.dark;
    return {
      background: values[0],
      surface: values[1],
      accent: values[2],
      accentStrong: values[3],
      text: values[4],
      muted: values[5],
      gold: values[6],
      info: values[7]
    };
  }

  function makeTokens(c, mode) {
    var light = mode === 'light';
    var deep = mix(c.accent, light ? '#101b30' : c.background, light ? 0.28 : 0.52);
    var dim = mix(c.muted, c.background, light ? 0.14 : 0.18);
    var live = light ? '#356f55' : '#5da382';
    var exam = light ? '#a84b44' : '#d27e76';
    var border = light ? '#141d2e' : '#eef2f8';
    return {
      '--bg': c.background,
      '--ink': c.text,
      '--surface': c.surface,
      '--surface-soft': mix(c.surface, c.background, light ? 0.28 : 0.32),
      '--surface-strong': mix(c.surface, c.text, light ? 0.03 : 0.05),
      '--border': rgba(border, light ? 0.09 : 0.08),
      '--border-strong': rgba(border, light ? 0.15 : 0.14),
      '--text': c.text,
      '--mut': c.muted,
      '--muted': c.muted,
      '--dim': dim,
      '--accent': c.accent,
      '--accent-strong': c.accentStrong,
      '--accent-soft': rgba(c.accent, light ? 0.12 : 0.16),
      '--accent-border': rgba(c.accentStrong, light ? 0.30 : 0.32),
      '--gold': c.gold,
      '--gold-soft': rgba(c.gold, light ? 0.13 : 0.14),
      '--gold-border': rgba(c.gold, light ? 0.28 : 0.30),
      '--teal': c.info,
      '--teal-soft': rgba(c.info, light ? 0.13 : 0.14),
      '--exam': exam,
      '--exam-soft': rgba(exam, 0.14),
      '--live': live,
      '--live-soft': rgba(live, 0.14),
      '--live-border': rgba(live, light ? 0.30 : 0.32),
      '--brand-blue': c.accent,
      '--brand-deep': deep,
      '--brand-sky': c.accentStrong,
      '--brand-gold': c.gold,
      '--brand-silver': mix(c.surface, c.text, 0.38),
      '--tone-lecture': c.gold,
      '--tone-practice': c.accentStrong,
      '--tone-info': c.info,
      '--tone-exam': exam,
      '--theme-bg-rgb': rgbText(c.background),
      '--theme-surface-rgb': rgbText(c.surface),
      '--theme-accent-rgb': rgbText(c.accent),
      '--theme-accent-strong-rgb': rgbText(c.accentStrong),
      '--theme-deep-rgb': rgbText(deep),
      '--theme-gold-rgb': rgbText(c.gold),
      '--theme-live-rgb': rgbText(live),
      '--theme-teal-rgb': rgbText(c.info),
      '--theme-text-rgb': rgbText(c.text),
      '--theme-muted-rgb': rgbText(c.muted)
    };
  }

  function pressed(selector, attribute, selected) {
    var nodes = doc.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i++) {
      var active = nodes[i].getAttribute(attribute) === selected;
      if (active) nodes[i].classList.add('is-active');
      else nodes[i].classList.remove('is-active');
      nodes[i].setAttribute('aria-pressed', active ? 'true' : 'false');
    }
  }

  function fillInputs() {
    var c = state.customPreview ? state.customDraft : state.customColors;
    for (var i = 0; i < FIELDS.length; i++) {
      var f = FIELDS[i], cap = f.charAt(0).toUpperCase() + f.slice(1);
      var picker = doc.getElementById('themeColor' + cap), hex = doc.getElementById('themeHex' + cap);
      if (picker) picker.value = c[f];
      if (hex) hex.value = c[f];
    }
  }

  function updatePreview(c) {
    var el = doc.getElementById('themeLivePreview');
    if (!el || !el.style) return;
    el.style.setProperty('--preview-background', c.background);
    el.style.setProperty('--preview-surface', c.surface);
    el.style.setProperty('--preview-accent', c.accent);
    el.style.setProperty('--preview-text', c.text);
    el.style.setProperty('--preview-muted', c.muted);
  }

  function updateActions() {
    var save = doc.querySelector('[data-theme-custom-save]');
    var cancel = doc.querySelector('[data-theme-custom-cancel]');
    var resetBtn = doc.querySelector('[data-theme-reset]');
    if (save) save.disabled = !state.customPreview;
    if (cancel) cancel.disabled = !state.customPreview;
    if (resetBtn) {
      var isDefault = state.appearance === 'dark' && state.palette === 'bteu' && !state.customPreview;
      if (isDefault) resetBtn.setAttribute('hidden', '');
      else resetBtn.removeAttribute('hidden');
    }
  }

  function chrome(mode, c) {
    var tg = root.Telegram && root.Telegram.WebApp;
    var meta = doc.querySelector('meta[name="theme-color"]');
    var scheme = doc.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', c.background);
    if (scheme) scheme.setAttribute('content', mode);
    try {
      if (tg && (!tg.isVersionAtLeast || tg.isVersionAtLeast('6.1'))) {
        if (typeof tg.setHeaderColor === 'function') tg.setHeaderColor(c.background);
        if (typeof tg.setBackgroundColor === 'function') tg.setBackgroundColor(c.background);
      }
    } catch (error) {}
  }

  function statusText() {
    var name = state.palette === 'custom' ? 'Своя палитра' : (PRESETS[state.palette] || PRESETS.bteu).label;
    if (state.customPreview) return 'Предпросмотр своей палитры включён. Сохрани изменения или отмени их.';
    var note = state.palette === 'teal2026' ? ' · Transformative Teal' : '';
    return APPEARANCE_LABELS[state.appearance] + ' · палитра «' + name + '»' + note + '.';
  }

  function apply() {
    var mode = effectiveAppearance(state.appearance);
    var c = getColors(mode);
    var tokens = makeTokens(c, mode);
    var keys = Object.keys(tokens);
    for (var i = 0; i < keys.length; i++) html.style.setProperty(keys[i], tokens[keys[i]]);
    html.setAttribute('data-appearance', state.appearance);
    html.setAttribute('data-effective-appearance', mode);
    html.setAttribute('data-palette', state.palette);
    html.setAttribute('data-theme-ready', 'true');
    html.setAttribute('data-theme-custom', state.palette === 'custom' ? 'true' : 'false');
    pressed('[data-appearance-mode]', 'data-appearance-mode', state.appearance);
    pressed('[data-theme-palette]', 'data-theme-palette', state.palette);
    var status = doc.getElementById('themeSystemStatus');
    if (status) status.textContent = statusText();
    fillInputs();
    updateActions();
    updatePreview(c);
    chrome(mode, c);
  }

  function haptic() {
    try {
      var tg = root.Telegram && root.Telegram.WebApp;
      if (tg && tg.HapticFeedback && tg.HapticFeedback.impactOccurred) tg.HapticFeedback.impactOccurred('light');
    } catch (error) {}
  }

  function setAppearance(value) {
    state.appearance = normalizeAppearance(value);
    write(APPEARANCE_KEY, state.appearance);
    apply();
    haptic();
  }

  function setPalette(value) {
    state.palette = normalizePalette(value);
    state.customPreview = false;
    state.previewReturnPalette = null;
    write(PALETTE_KEY, state.palette);
    apply();
    haptic();
  }

  function previewCustom(colors) {
    if (!state.customPreview && state.palette !== 'custom') state.previewReturnPalette = state.palette;
    state.customDraft = normalizeCustom(colors);
    state.customPreview = true;
    state.palette = 'custom';
    apply();
  }

  function saveCustom(colors) {
    state.customColors = normalizeCustom(colors || state.customDraft);
    state.customDraft = cloneColors(state.customColors);
    state.customPreview = false;
    state.previewReturnPalette = null;
    state.palette = 'custom';
    write(CUSTOM_KEY, JSON.stringify(state.customColors));
    write(PALETTE_KEY, 'custom');
    apply();
    haptic();
  }

  function cancelCustom() {
    state.customDraft = cloneColors(state.customColors);
    state.customPreview = false;
    state.palette = state.previewReturnPalette || 'bteu';
    state.previewReturnPalette = null;
    apply();
  }

  function reset() {
    state.appearance = 'dark';
    state.palette = 'bteu';
    state.customColors = cloneColors(DEFAULT_CUSTOM);
    state.customDraft = cloneColors(DEFAULT_CUSTOM);
    state.customPreview = false;
    state.previewReturnPalette = null;
    remove(APPEARANCE_KEY);
    remove(PALETTE_KEY);
    remove(CUSTOM_KEY);
    apply();
    haptic();
  }

  function colorInput(event) {
    var target = event && event.target;
    if (!target || !target.getAttribute) return;
    var field = target.getAttribute('data-theme-color-input') || target.getAttribute('data-theme-color-hex');
    if (FIELDS.indexOf(field) < 0) return;
    var value = normalizeHex(target.value, null);
    if (!value) { target.setAttribute('aria-invalid', 'true'); return; }
    target.removeAttribute('aria-invalid');
    var draft = cloneColors(state.customPreview ? state.customDraft : state.customColors);
    draft[field] = value;
    previewCustom(draft);
    var cap = field.charAt(0).toUpperCase() + field.slice(1);
    var picker = doc.getElementById('themeColor' + cap), hex = doc.getElementById('themeHex' + cap);
    if (picker) picker.value = value;
    if (hex) hex.value = value;
  }

  function bindUi() {
    doc.addEventListener('click', function (event) {
      var target = event.target && event.target.closest ? event.target : null;
      if (!target) return;
      var appBtn = target.closest('[data-appearance-mode]');
      if (appBtn) { setAppearance(appBtn.getAttribute('data-appearance-mode')); return; }
      var palBtn = target.closest('[data-theme-palette]');
      if (palBtn) { setPalette(palBtn.getAttribute('data-theme-palette')); return; }
      if (target.closest('[data-theme-reset]')) { reset(); return; }
      if (target.closest('[data-theme-custom-save]')) { saveCustom(); return; }
      if (target.closest('[data-theme-custom-cancel]')) { cancelCustom(); }
    });
    doc.addEventListener('input', colorInput);
    try {
      var mql = root.matchMedia && root.matchMedia('(prefers-color-scheme: light)');
      if (mql) {
        var onScheme = function () { if (state.appearance === 'system') apply(); };
        if (mql.addEventListener) mql.addEventListener('change', onScheme);
        else if (mql.addListener) mql.addListener(onScheme);
      }
    } catch (error) {}
    try {
      var tg = root.Telegram && root.Telegram.WebApp;
      if (tg && typeof tg.onEvent === 'function') {
        tg.onEvent('themeChanged', function () { if (state.appearance === 'system') apply(); });
      }
    } catch (error) {}
  }

  root.UnicTheme = {
    normalizeAppearance: normalizeAppearance,
    normalizePalette: normalizePalette,
    normalizeHex: normalizeHex,
    normalizeCustomColors: normalizeCustom,
    appearanceKey: APPEARANCE_KEY,
    paletteKey: PALETTE_KEY,
    customKey: CUSTOM_KEY,
    appearances: APPEARANCES.slice(),
    palettes: PALETTE_IDS.slice(),
    presets: PRESETS,
    getState: function () {
      return {
        appearance: state.appearance,
        palette: state.palette,
        customPreview: state.customPreview,
        customColors: cloneColors(state.customColors),
        customDraft: cloneColors(state.customDraft)
      };
    },
    setAppearance: setAppearance,
    setPalette: setPalette,
    previewCustom: previewCustom,
    saveCustom: saveCustom,
    cancelCustom: cancelCustom,
    reset: reset,
    apply: apply
  };

  apply();
  bindUi();
  if (doc.readyState === 'loading') {
    doc.addEventListener('DOMContentLoaded', apply);
  }
  function syncAfterBoot(remaining) {
    if (root.__bteuBoot) { root.setTimeout(apply, 100); return; }
    if (remaining > 0) root.setTimeout(function () { syncAfterBoot(remaining - 1); }, 150);
  }
  if (root.setTimeout) syncAfterBoot(40);
})(typeof window !== 'undefined' ? window : this);
