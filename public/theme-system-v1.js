/* UNIC theme system v2: complete interface themes and a live custom color editor. */
(function (root) {
  'use strict';
  var APPEARANCE_KEY = 'unic.theme.appearance.v1';
  var PALETTE_KEY = 'unic.theme.palette.v1';
  var CUSTOM_KEY = 'unic.theme.custom.v1';
  var APPEARANCES = ['system', 'dark', 'light'];
  var PALETTE_IDS = ['bteu', 'ocean', 'emerald', 'violet', 'rose', 'amber'];
  var FIELDS = ['background', 'surface', 'accent', 'text', 'muted'];
  var APPEARANCE_LABELS = { system: 'Автоматически', dark: 'Тёмная', light: 'Светлая' };
  var PRESETS = {
    bteu: { label: 'БТЭУ', dark: ['#060b17','#111b2e','#3d7ee6','#8bb9ff','#f1f5ff','#9eabc4','#f2c24f','#57d6bd'], light: ['#f3f6fb','#ffffff','#285fbb','#2258ac','#1b2940','#65748c','#b7832e','#178b79'] },
    ocean: { label: 'Океан', dark: ['#07151b','#10262f','#168d9e','#72d6e0','#eaf8fa','#9bb8bf','#e7bd69','#68cdb5'], light: ['#f2f9fa','#ffffff','#117887','#0d6d7b','#18373d','#66838a','#b58a43','#168b70'] },
    emerald: { label: 'Изумруд', dark: ['#071812','#10281f','#16845f','#65d6ad','#eaf8f1','#9bb9aa','#e8c477','#62cba5'], light: ['#f3faf6','#ffffff','#147653','#0f6948','#19382b','#668275','#ad8742','#168a65'] },
    violet: { label: 'Лаванда', dark: ['#100d1c','#211b35','#8067d6','#b6a5ff','#f3efff','#b1a7ce','#e9c27c','#74cbb9'], light: ['#f7f5fc','#ffffff','#7055c4','#6347b6','#302747','#7c7198','#b28a48','#278c78'] },
    rose: { label: 'Розовый кварц', dark: ['#1a0d14','#2d1923','#bd5f87','#efa5c0','#fff0f5','#c9a5b4','#e9c17b','#72c8b7'], light: ['#fdf5f8','#ffffff','#ae4f78','#9a4169','#3f2632','#896875','#b88e4c','#248977'] },
    amber: { label: 'Янтарь', dark: ['#191208','#2b2114','#b87825','#efbd68','#fff6e8','#c6b397','#efbd68','#70c7b1'], light: ['#fcf8f1','#ffffff','#9d641e','#875315','#3d2c19','#8a765c','#a8762e','#278a72'] }
  };
  var DEFAULT_CUSTOM = { background:'#080e1b', surface:'#121e32', accent:'#5d8dff', text:'#f1f5ff', muted:'#9eabc4' };

  function normalizeAppearance(value) { return APPEARANCES.indexOf(value) >= 0 ? value : 'system'; }
  function normalizePalette(value) { return value === 'custom' || PALETTE_IDS.indexOf(value) >= 0 ? value : 'bteu'; }
  function normalizeHex(value, fallback) {
    var color = String(value || '').replace(/\s/g, '');
    if (/^#[0-9a-f]{3}$/i.test(color)) color = '#' + color.charAt(1)+color.charAt(1)+color.charAt(2)+color.charAt(2)+color.charAt(3)+color.charAt(3);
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
    try { if (root.localStorage) root.localStorage.setItem(key, value); } catch (error) { /* настройка остаётся в памяти */ }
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
    return [parseInt(h.slice(0,2),16),parseInt(h.slice(2,4),16),parseInt(h.slice(4,6),16)];
  }
  function rgbText(hex) { return rgb(hex).join(', '); }
  function rgba(hex, alpha) { return 'rgba(' + rgbText(hex) + ', ' + alpha + ')'; }
  function mix(a, b, amount) {
    var x = rgb(a), y = rgb(b), p = Math.max(0,Math.min(1,amount));
    function part(m,n) { var v=Math.round(m+(n-m)*p).toString(16); return v.length<2?'0'+v:v; }
    return '#' + part(x[0],y[0]) + part(x[1],y[1]) + part(x[2],y[2]);
  }
  // Единая стандартная тема БТЭУ: пользовательские варианты отключены.
  try {
    if (root.localStorage) {
      root.localStorage.removeItem(APPEARANCE_KEY);
      root.localStorage.removeItem(PALETTE_KEY);
      root.localStorage.removeItem(CUSTOM_KEY);
    }
  } catch (error) {}
  var state = {
    appearance: 'dark', palette: 'bteu',
    customColors: cloneColors(DEFAULT_CUSTOM),
    customDraft: cloneColors(DEFAULT_CUSTOM),
    customPreview: false, previewReturnPalette: null
  };
  var doc = root.document;
  if (!doc) {
    root.UnicTheme = {
      normalizeAppearance:normalizeAppearance, normalizePalette:normalizePalette, normalizeHex:normalizeHex,
      normalizeCustomColors:normalizeCustom, appearanceKey:APPEARANCE_KEY, paletteKey:PALETTE_KEY,
      customKey:CUSTOM_KEY, appearances:APPEARANCES.slice(), palettes:PALETTE_IDS.slice(),
      getState:function(){return {appearance:state.appearance,palette:state.palette,customColors:cloneColors(state.customColors)};}
    };
    return;
  }
  var html = doc.documentElement;

  function getColors(mode) {
    if (state.palette === 'custom') {
      var c = state.customPreview ? state.customDraft : state.customColors;
      return {
        background:c.background, surface:c.surface, accent:c.accent,
        accentStrong:mix(c.accent, mode === 'dark' ? '#ffffff' : '#000000', mode === 'dark' ? .25 : .14),
        text:c.text, muted:c.muted, gold:'#d9b36b', info:mix(c.accent,'#36b995',.58)
      };
    }
    var preset = PRESETS[state.palette] || PRESETS.bteu;
    var values = preset[mode] || preset.dark;
    return { background:values[0],surface:values[1],accent:values[2],accentStrong:values[3],text:values[4],muted:values[5],gold:values[6],info:values[7] };
  }
  function makeTokens(c, mode) {
    var light = mode === 'light';
    var deep = mix(c.accent,c.background,light ? .36 : .64);
    var dim = mix(c.muted,c.background,.2);
    var live = light ? '#168d62' : '#39d995';
    var exam = light ? '#c74757' : '#ff8b98';
    var border = light ? '#263c5a' : '#d9e5ff';
    return {
      '--bg':c.background,'--surface':c.surface,'--surface-soft':mix(c.surface,c.background,.38),
      '--surface-strong':mix(c.surface,c.text,.08),'--border':rgba(border,light ? .12 : .11),
      '--border-strong':rgba(border,light ? .19 : .18),'--text':c.text,'--muted':c.muted,'--dim':dim,
      '--accent':c.accent,'--accent-strong':c.accentStrong,'--accent-soft':rgba(c.accent,.17),
      '--accent-border':rgba(c.accentStrong,.42),'--gold':c.gold,'--gold-soft':rgba(c.gold,.15),
      '--gold-border':rgba(c.gold,.34),'--teal':c.info,'--teal-soft':rgba(c.info,.15),
      '--exam':exam,'--exam-soft':rgba(exam,.14),'--live':live,'--live-soft':rgba(live,.14),
      '--live-border':rgba(live,.34),'--brand-blue':c.accent,'--brand-deep':deep,
      '--brand-sky':c.accentStrong,'--brand-gold':c.gold,'--brand-silver':mix(c.surface,c.text,.42),
      '--tone-lecture':c.gold,'--tone-practice':c.accentStrong,'--tone-info':c.info,'--tone-exam':exam,
      '--theme-bg-rgb':rgbText(c.background),'--theme-surface-rgb':rgbText(c.surface),
      '--theme-accent-rgb':rgbText(c.accent),'--theme-deep-rgb':rgbText(deep),
      '--theme-gold-rgb':rgbText(c.gold),'--theme-live-rgb':rgbText(live)
    };
  }
  function pressed(selector, attribute, selected) {
    var nodes=doc.querySelectorAll(selector);
    for(var i=0;i<nodes.length;i++){
      var active=nodes[i].getAttribute(attribute)===selected;
      if(active) nodes[i].classList.add('is-active'); else nodes[i].classList.remove('is-active');
      nodes[i].setAttribute('aria-pressed',active?'true':'false');
    }
  }
  function fillInputs() {
    var c=state.customPreview?state.customDraft:state.customColors;
    for(var i=0;i<FIELDS.length;i++){
      var f=FIELDS[i], cap=f.charAt(0).toUpperCase()+f.slice(1);
      var picker=doc.getElementById('themeColor'+cap), hex=doc.getElementById('themeHex'+cap);
      if(picker) picker.value=c[f];
      if(hex) hex.value=c[f];
    }
  }
  function updatePreview(c) {
    var el=doc.getElementById('themeLivePreview');
    if(!el||!el.style) return;
    el.style.setProperty('--preview-background',c.background);
    el.style.setProperty('--preview-surface',c.surface);
    el.style.setProperty('--preview-accent',c.accent);
    el.style.setProperty('--preview-text',c.text);
    el.style.setProperty('--preview-muted',c.muted);
  }
  function updateActions() {
    var save=doc.querySelector('[data-theme-custom-save]');
    var cancel=doc.querySelector('[data-theme-custom-cancel]');
    if(save) save.disabled=!state.customPreview;
    if(cancel) cancel.disabled=!state.customPreview;
  }
  function chrome(mode,c) {
    var tg=root.Telegram&&root.Telegram.WebApp;
    var meta=doc.querySelector('meta[name="theme-color"]');
    var scheme=doc.querySelector('meta[name="color-scheme"]');
    if(meta) meta.setAttribute('content',c.background);
    if(scheme) scheme.setAttribute('content',mode);
    try {
      if(tg&&(!tg.isVersionAtLeast||tg.isVersionAtLeast('6.1'))){
        if(typeof tg.setHeaderColor==='function') tg.setHeaderColor(c.background);
        if(typeof tg.setBackgroundColor==='function') tg.setBackgroundColor(c.background);
      }
    } catch(error) {}
  }
  function statusText() {
    var name=state.palette==='custom'?'Своя палитра':(PRESETS[state.palette]||PRESETS.bteu).label;
    return state.customPreview?'Предпросмотр своей палитры включён. Сохрани изменения или отмени их.':APPEARANCE_LABELS[state.appearance]+' · палитра «'+name+'».';
  }
  function apply() {
    var mode=effectiveAppearance(state.appearance), c=getColors(mode), tokens=makeTokens(c,mode);
    var keys=Object.keys(tokens);
    for(var i=0;i<keys.length;i++) html.style.setProperty(keys[i],tokens[keys[i]]);
    html.setAttribute('data-appearance',state.appearance);
    html.setAttribute('data-effective-appearance',mode);
    html.setAttribute('data-palette',state.palette);
    html.setAttribute('data-theme-ready','true');
    html.setAttribute('data-theme-custom',state.palette==='custom'?'true':'false');
    pressed('[data-appearance-mode]','data-appearance-mode',state.appearance);
    pressed('[data-theme-palette]','data-theme-palette',state.palette);
    var status=doc.getElementById('themeSystemStatus');
    if(status) status.textContent=statusText();
    fillInputs(); updateActions(); updatePreview(c); chrome(mode,c);
  }
  function haptic() {
    try {
      var tg=root.Telegram&&root.Telegram.WebApp;
      if(tg&&tg.HapticFeedback&&tg.HapticFeedback.impactOccurred) tg.HapticFeedback.impactOccurred('light');
    } catch(error) {}
  }
  // Запрещаем любые пользовательские изменения темы на уровне API.
  function setAppearance() { state.appearance='dark'; state.palette='bteu'; state.customPreview=false; apply(); }
  function setPalette() { state.appearance='dark'; state.palette='bteu'; state.customPreview=false; apply(); }
  function previewCustom() { state.appearance='dark'; state.palette='bteu'; state.customPreview=false; apply(); }
  function saveCustom() { state.appearance='dark'; state.palette='bteu'; state.customPreview=false; apply(); }
  function cancelCustom() { state.appearance='dark'; state.palette='bteu'; state.customPreview=false; apply(); }
  function reset() { state.appearance='dark'; state.palette='bteu'; state.customColors=cloneColors(DEFAULT_CUSTOM); state.customDraft=cloneColors(DEFAULT_CUSTOM); state.customPreview=false; apply(); }
  function colorInput(event) {
    var target=event&&event.target;
    if(!target||!target.getAttribute) return;
    var field=target.getAttribute('data-theme-color-input')||target.getAttribute('data-theme-color-hex');
    if(FIELDS.indexOf(field)<0) return;
    var value=normalizeHex(target.value,null);
    if(!value){target.setAttribute('aria-invalid','true');return;}
    target.removeAttribute('aria-invalid');
    var draft=cloneColors(state.customPreview?state.customDraft:state.customColors);
    draft[field]=value; previewCustom(draft);
    var cap=field.charAt(0).toUpperCase()+field.slice(1);
    var picker=doc.getElementById('themeColor'+cap), hex=doc.getElementById('themeHex'+cap);
    if(picker) picker.value=value;
    if(hex) hex.value=value;
  }
  root.UnicTheme = {
    normalizeAppearance:normalizeAppearance,normalizePalette:normalizePalette,normalizeHex:normalizeHex,
    normalizeCustomColors:normalizeCustom,appearanceKey:APPEARANCE_KEY,paletteKey:PALETTE_KEY,
    customKey:CUSTOM_KEY,appearances:APPEARANCES.slice(),palettes:PALETTE_IDS.slice(),
    getState:function(){return {appearance:state.appearance,palette:state.palette,customPreview:false,customColors:cloneColors(DEFAULT_CUSTOM),customDraft:cloneColors(DEFAULT_CUSTOM)};},
    setAppearance:setAppearance,setPalette:setPalette,previewCustom:previewCustom,saveCustom:saveCustom,
    cancelCustom:cancelCustom,reset:reset,apply:apply
  };
  // Пользовательские переключатели тем удалены; оставляем только стандартную палитру.
  apply();
  function syncAfterBoot(remaining){
    if(root.__bteuBoot){root.setTimeout(apply,100);return;}
    if(remaining>0) root.setTimeout(function(){syncAfterBoot(remaining-1);},150);
  }
  if(root.setTimeout) syncAfterBoot(40);
})(typeof window!=='undefined'?window:this);
