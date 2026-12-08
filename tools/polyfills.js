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