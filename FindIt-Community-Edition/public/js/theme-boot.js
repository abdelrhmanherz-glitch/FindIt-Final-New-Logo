// public/js/theme-boot.js : keeps the standalone pages on the site theme.
// The main site stores the choice in localStorage "fi-theme" and puts "light" on <body>.
// This lives in a file because the site's CSP blocks inline scripts.
(function () {
  'use strict';
  var KEY = 'fi-theme';

  function stored() {
    var system = matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';
    try { return localStorage.getItem(KEY) || system; } catch (e) { return system; }
  }

  function apply(value) {
    if (!document.body) return;
    document.body.classList.toggle('light', (value || 'dark') === 'light');
  }

  apply(stored());

  document.addEventListener('DOMContentLoaded', function () {
    apply(stored());

    var btn = document.querySelector('[data-theme-auto]');
    if (!btn) return;

    function paint() {
      btn.textContent = document.body.classList.contains('light') ? '\u2600' : '\u263e';
    }

    btn.addEventListener('click', function () {
      var light = !document.body.classList.contains('light');
      apply(light ? 'light' : 'dark');
      try { localStorage.setItem(KEY, light ? 'light' : 'dark'); } catch (e) {}
      paint();
    });

    window.addEventListener('storage', function (e) {
      if (e.key !== KEY) return;
      apply(e.newValue);
      paint();
    });

    paint();
  });
})();
