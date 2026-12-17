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
  /* [background, surface, accent, accentStrong, text, muted, gold, info] */
  var PRESETS = {
    bteu: {
      label: 'БТЭУ',
      dark: ['#060b17', '#111b2e', '#3d7ee6', '#8bb9ff', '#f1f5ff', '#9db4dc', '#f2c24f', '#57d6bd'],
      light: ['#eef3fb', '#ffffff', '#2962c9', '#1e4ec2', '#12203a', '#4d6185', '#b57f1f', '#128571']
    },
    teal2026: {
      label: 'Морской 2026',
      /* WGSN & Coloro Color of the Year 2026: Transformative Teal (092-37-14) */
      dark: ['#04151a', '#0b252d', '#13848c', '#4ed6d1', '#eaf9fa', '#8ec0c5', '#ecc46c', '#5ce0b8'],
      light: ['#eaf6f7', '#ffffff', '#0b6e75', '#10848c', '#0b292e', '#446d73', '#ae7d1e', '#11876e']
    },
    emerald: {
      label: 'Изумруд',
      dark: ['#061611', '#0e281f', '#188862', '#64dbb0', '#eaf8f2', '#95bfb0', '#e8c477', '#5ad4a4'],
      light: ['#eef8f3', '#ffffff', '#127351', '#0e5e42', '#123023', '#496e5e', '#ad8433', '#158662']
    },
    violet: {
      label: 'Лаванда',
      dark: ['#0e0b1c', '#1e1836', '#7b61d9', '#b8a6ff', '#f3efff', '#aea2d4', '#e9c27c', '#70cdb9'],
      light: ['#f3f0fa', '#ffffff', '#684cc4', '#563cb0', '#251c42', '#635688', '#ab8136', '#1e8873']
    },
    rose: {
      label: 'Розовый кварц',
      dark: ['#180b13', '#2b1623', '#be5c86', '#f2a4c2', '#fff0f6', '#c9a1b3', '#e9c17b', '#6ec9b8'],
      light: ['#fcf1f5', '#ffffff', '#a94872', '#91385f', '#381e2b', '#7a5968', '#ae7f36', '#1c8674']
    },
    amber: {
      label: 'Янтарь',
      dark: ['#161007', '#291e12', '#bf7a22', '#f2bd64', '#fff6e8', '#c6b194', '#f2bd64', '#6bc9b1'],
      light: ['#fbf5eb', '#ffffff', '#9c6218', '#83500f', '#362512', '#786349', '#a66d20', '#1f876f']
    }
  };
  var DEFAULT_CUSTOM = { background: '#080e1b', surface: '#121e32', accent: '#5d8dff', text: '#f1f5ff', muted: '#9eabc4' };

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
        accentStrong: mix(c.accent, mode === 'dark' ? '#ffffff' : '#000000', mode === 'dark' ? 0.25 : 0.14),
        text: c.text,
        muted: c.muted,
        gold: '#d9b36b',
        info: mix(c.accent, '#36b995', 0.58)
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
    var deep = mix(c.accent, light ? '#061520' : c.background, light ? 0.28 : 0.54);
    var dim = mix(c.muted, c.background, light ? 0.18 : 0.22);
    var live = light ? '#108556' : '#39d995';
    var exam = light ? '#c74757' : '#ff8b98';
    var border = light ? deep : '#d9e5ff';
    return {
      '--bg': c.background,
      '--ink': c.text,
      '--surface': c.surface,
      '--surface-soft': mix(c.surface, c.background, light ? 0.32 : 0.38),
      '--surface-strong': mix(c.surface, c.text, light ? 0.04 : 0.08),
      '--border': rgba(border, light ? 0.12 : 0.12),
      '--border-strong': rgba(border, light ? 0.20 : 0.20),
      '--text': c.text,
      '--mut': c.muted,
      '--muted': c.muted,
      '--dim': dim,
      '--accent': c.accent,
      '--accent-strong': c.accentStrong,
      '--accent-soft': rgba(c.accent, light ? 0.13 : 0.18),
      '--accent-border': rgba(c.accentStrong, light ? 0.36 : 0.42),
      '--gold': c.gold,
      '--gold-soft': rgba(c.gold, light ? 0.14 : 0.15),
      '--gold-border': rgba(c.gold, light ? 0.34 : 0.36),
      '--teal': c.info,
      '--teal-soft': rgba(c.info, light ? 0.14 : 0.15),
      '--exam': exam,
      '--exam-soft': rgba(exam, 0.14),
      '--live': live,
      '--live-soft': rgba(live, 0.14),
      '--live-border': rgba(live, light ? 0.32 : 0.36),
      '--brand-blue': c.accent,
      '--brand-deep': deep,
      '--brand-sky': c.accentStrong,
      '--brand-gold': c.gold,
      '--brand-silver': mix(c.surface, c.text, 0.42),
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
