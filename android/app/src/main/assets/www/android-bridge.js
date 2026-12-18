(function (root) {
  'use strict';

  var OVERRIDES_KEY = 'unic.android.overrides.v1';
  var GROUP_KEY = 'bteu.group';
  var LANG_KEY = 'bteu.lang';
  var CLOUD_PREFIX = 'unic.cloud.';
  var pendingRequests = Object.create(null);
  var reqSeq = 0;

  function storage() {
    try {
      return root.localStorage || null;
    } catch (e) {
      return null;
    }
  }

  function lsGet(key) {
    try {
      var s = storage();
      return s ? s.getItem(key) : null;
    } catch (e) {
      return null;
    }
  }

  function lsSet(key, val) {
    try {
      var s = storage();
      if (s) s.setItem(key, String(val));
    } catch (e) {}
  }

  function lsRemove(key) {
    try {
      var s = storage();
      if (s) s.removeItem(key);
    } catch (e) {}
  }

  function bridge() {
    return root.AndroidUnic || null;
  }

  function syncWidgetSelection(group, lang) {
    try {
      var b = bridge();
      if (b && typeof b.saveWidgetSelection === 'function') {
        b.saveWidgetSelection(String(group || ''), String(lang || ''));
      }
    } catch (e) {}
  }

  function syncWidgetOverrides(raw) {
    try {
      var b = bridge();
      if (b && typeof b.saveWidgetOverrides === 'function') {
        b.saveWidgetOverrides(String(raw || '{"items":[]}'));
      }
    } catch (e) {}
  }

  function applySafeInsets(topPx, bottomPx) {
    var doc = root.document;
    if (!doc || !doc.documentElement || !doc.documentElement.style) return;
    var t = Math.max(0, Math.round(Number(topPx) || 0));
    var b = Math.max(0, Math.round(Number(bottomPx) || 0));
    doc.documentElement.style.setProperty('--android-safe-top', t + 'px');
    doc.documentElement.style.setProperty('--android-safe-bottom', b + 'px');
  }

  function initSafeInsets() {
    var doc = root.document;
    if (doc && doc.documentElement && doc.documentElement.classList) {
      doc.documentElement.classList.add('unic-android-shell');
    }
    try {
      var b = bridge();
      if (b && typeof b.getSafeInsetsJson === 'function') {
        var parsed = JSON.parse(b.getSafeInsetsJson() || '{}');
        applySafeInsets(parsed.top, parsed.bottom);
      }
    } catch (e) {}
  }

  root.__unicApplySafeInsets = applySafeInsets;
  root.__UNIC_ANDROID__ = true;

  // Синхронизация системных баров Android с текущей темой мини-приложения
  var lastBarColor = '';
  var lastBarLight = null;
  function syncSystemBars(explicitBg) {
    try {
      var doc = root.document;
      var html = doc && doc.documentElement;
      var isLight = html ? html.getAttribute('data-effective-appearance') === 'light' : false;
      var bg = explicitBg;
      if (!bg && html && root.getComputedStyle) {
        bg = root.getComputedStyle(html).getPropertyValue('--bg').trim();
      }
      if (!bg) bg = isLight ? '#EFECE6' : '#131518';
      if (bg === lastBarColor && isLight === lastBarLight) return;
      lastBarColor = bg;
      lastBarLight = isLight;
      var b = bridge();
      if (b && typeof b.setSystemBars === 'function') b.setSystemBars(String(bg), Boolean(isLight));
    } catch (e) {}
  }

  var backCallbacks = [];
  var backVisible = false;

  root.__unicAndroidBack = function () {
    if (!backVisible || !backCallbacks.length) return false;
    for (var i = 0; i < backCallbacks.length; i++) {
      try {
        backCallbacks[i]();
      } catch (e) {}
    }
    return true;
  };

  root.__unicResolveBridge = function (reqId, status, jsonText) {
    var entry = pendingRequests[reqId];
    if (!entry) return;
    delete pendingRequests[reqId];
    clearTimeout(entry.timer);
    entry.resolve(jsonResponse(Number(status) || 200, jsonText || '{}'));
  };

  function jsonResponse(status, bodyOrText) {
    var text = typeof bodyOrText === 'string' ? bodyOrText : JSON.stringify(bodyOrText);
    if (typeof root.Response === 'function') {
      return new root.Response(text, {
        status: status,
        headers: { 'content-type': 'application/json; charset=utf-8' }
      });
    }
    return {
      ok: status >= 200 && status < 300,
      status: status,
      text: function () { return Promise.resolve(text); },
      json: function () { return Promise.resolve(JSON.parse(text)); },
      arrayBuffer: function () {
        var enc = new TextEncoder();
        return Promise.resolve(enc.encode(text).buffer);
      }
    };
  }

  function buildTelegramWebApp() {
    var lightScheme = false;
    try {
      lightScheme = Boolean(root.matchMedia && root.matchMedia('(prefers-color-scheme: light)').matches);
    } catch (e) {}

    return {
      initData: 'android_shell_v1',
      initDataUnsafe: { user: { id: 0 } },
      version: '8.0',
      platform: 'android',
      colorScheme: lightScheme ? 'light' : 'dark',
      isExpanded: true,
      isVersionAtLeast: function () { return true; },
      ready: function () {
        syncSystemBars();
        try { bridge() && bridge().onAppReady && bridge().onAppReady(); } catch (e) {}
      },
      expand: function () {},
      disableVerticalSwipes: function () {},
      setHeaderColor: function (color) { syncSystemBars(color); },
      setBackgroundColor: function (color) { syncSystemBars(color); },
      openLink: function (url) {
        try {
          var b = bridge();
          if (b && typeof b.openExternal === 'function') b.openExternal(String(url));
        } catch (e) {}
      },
      BackButton: {
        isVisible: false,
        onClick: function (cb) {
          if (typeof cb === 'function' && backCallbacks.indexOf(cb) === -1) backCallbacks.push(cb);
        },
        offClick: function (cb) {
          backCallbacks = backCallbacks.filter(function (fn) { return fn !== cb; });
        },
        show: function () {
          backVisible = true;
          this.isVisible = true;
          try { bridge() && bridge().setBackEnabled && bridge().setBackEnabled(true); } catch (e) {}
        },
        hide: function () {
          backVisible = false;
          this.isVisible = false;
          try { bridge() && bridge().setBackEnabled && bridge().setBackEnabled(false); } catch (e) {}
        }
      },
      HapticFeedback: {
        impactOccurred: function (style) {
          try { bridge() && bridge().haptic && bridge().haptic(String(style || 'light')); } catch (e) {}
        },
        notificationOccurred: function (type) {
          try { bridge() && bridge().haptic && bridge().haptic(String(type || 'success')); } catch (e) {}
        },
        selectionChanged: function () {
          try { bridge() && bridge().haptic && bridge().haptic('selection'); } catch (e) {}
        }
      },
      CloudStorage: {
        getItem: function (key, cb) {
          var val = lsGet(CLOUD_PREFIX + key);
          if (typeof cb === 'function') cb(null, val === null ? '' : val);
        },
        getItems: function (keys, cb) {
          var out = {};
          if (Array.isArray(keys)) {
            for (var i = 0; i < keys.length; i++) {
              var v = lsGet(CLOUD_PREFIX + keys[i]);
              if (v !== null) out[keys[i]] = v;
            }
          }
          if (typeof cb === 'function') cb(null, out);
        },
        setItem: function (key, value, cb) {
          lsSet(CLOUD_PREFIX + key, value == null ? '' : value);
          if (typeof cb === 'function') cb(null, true);
        },
        removeItem: function (key, cb) {
          lsRemove(CLOUD_PREFIX + key);
          if (typeof cb === 'function') cb(null, true);
        }
      },
      addToHomeScreen: function () {
        var group = lsGet(GROUP_KEY) || '';
        try {
          var b = bridge();
          if (b && typeof b.addToHomeScreen === 'function') b.addToHomeScreen(group);
        } catch (e) {}
      },
      checkHomeScreenStatus: function (cb) {
        var status = 'unknown';
        try {
          var b = bridge();
          if (b && typeof b.isShortcutSupported === 'function' && !b.isShortcutSupported()) {
            status = 'unsupported';
          }
        } catch (e) {}
        if (typeof cb === 'function') cb(status);
      }
    };
  }

  function installFetchShim() {
    if (typeof root.fetch !== 'function') return;
    var nativeFetch = root.fetch.bind(root);

    root.fetch = function (input, init) {
      var rawUrl = typeof input === 'string' ? input : (input && input.url) || '';
      var method = ((init && init.method) || (typeof input !== 'string' && input && input.method) || 'GET').toUpperCase();
      var parsedPath = '';
      try {
        parsedPath = new URL(rawUrl, (root.location && root.location.href) || 'https://appassets.androidplatform.net/').pathname;
      } catch (e) {
        parsedPath = rawUrl;
      }

      if (parsedPath === '/api/me/settings') {
        if (method === 'GET') {
          return Promise.resolve(jsonResponse(200, {
            group: lsGet(GROUP_KEY) || null,
            lang: lsGet(LANG_KEY) || null
          }));
        }
        if (method === 'POST') {
          try {
            var body = init && init.body ? JSON.parse(String(init.body)) : {};
            if (body.group) lsSet(GROUP_KEY, body.group);
            if (body.lang) lsSet(LANG_KEY, body.lang);
            else lsRemove(LANG_KEY);
            syncWidgetSelection(body.group || '', body.lang || '');
          } catch (e) {}
          return Promise.resolve(jsonResponse(200, { ok: true }));
        }
      }

      if (parsedPath === '/api/me/overrides') {
        var current = null;
        try {
          current = JSON.parse(lsGet(OVERRIDES_KEY) || 'null');
        } catch (e) { current = null; }
        if (!current || typeof current !== 'object') {
          current = { version: 1, updatedAt: 0, items: [] };
        }
        if (method === 'GET') {
          return Promise.resolve(jsonResponse(200, { ok: true, overrides: current }));
        }
        if (method === 'PUT') {
          try {
            var putBody = init && init.body ? JSON.parse(String(init.body)) : {};
            if (putBody && putBody.overrides && typeof putBody.overrides === 'object') {
              current = putBody.overrides;
              lsSet(OVERRIDES_KEY, JSON.stringify(current));
              syncWidgetOverrides(JSON.stringify(current));
            }
          } catch (e) {}
          return Promise.resolve(jsonResponse(200, { ok: true, overrides: current }));
        }
      }

      if (parsedPath === '/api/feedback' && method === 'POST') {
        var b = bridge();
        if (b && typeof b.submitFeedbackAsync === 'function') {
          var reqId = 'fb_' + (++reqSeq);
          var payload = init && init.body ? String(init.body) : '{}';
          return new Promise(function (resolve) {
            var timer = setTimeout(function () {
              delete pendingRequests[reqId];
              resolve(jsonResponse(503, { ok: false, error: 'timeout' }));
            }, 12000);
            pendingRequests[reqId] = { resolve: resolve, timer: timer };
            try {
              b.submitFeedbackAsync(reqId, payload);
            } catch (e) {
              clearTimeout(timer);
              delete pendingRequests[reqId];
              resolve(jsonResponse(503, { ok: false, error: 'bridge_error' }));
            }
          });
        }
        return Promise.resolve(jsonResponse(503, { ok: false, error: 'offline' }));
      }

      return nativeFetch(input, init);
    };
  }

  initSafeInsets();
  root.Telegram = root.Telegram || {};
  root.Telegram.WebApp = buildTelegramWebApp();
  installFetchShim();
  syncWidgetSelection(lsGet(GROUP_KEY) || '', lsGet(LANG_KEY) || '');
  syncWidgetOverrides(lsGet(OVERRIDES_KEY) || '{"items":[]}');

  try {
    if (typeof root.MutationObserver === 'function' && root.document && root.document.documentElement) {
      var obs = new root.MutationObserver(function () { syncSystemBars(); });
      obs.observe(root.document.documentElement, {
        attributes: true,
        attributeFilter: ['data-effective-appearance', 'data-palette', 'style']
      });
    }
  } catch (e) {}
})(typeof window !== 'undefined' ? window : globalThis);
