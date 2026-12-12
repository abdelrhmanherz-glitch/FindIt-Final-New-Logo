// public/js/version-watch.js : notice a deploy while a tab is still open.
// Every asset URL carries ?v=<build> and the server sends no-store, so one normal
// reload always gets the new code. A tab left open across a deploy keeps the old
// code in memory, which is how a fixed microphone can still look broken. This
// checks the build once a minute and offers a reload; it never reloads on its own,
// so nothing he is typing is lost.
(function () {
  'use strict';
  function buildOf(text) {
    var m = /\/js\/dictate\.js\?v=([A-Za-z0-9]+)/.exec(text || '');
    return m ? m[1] : '';
  }
  var here = buildOf(document.documentElement.innerHTML);
  if (!here) return;
  var shown = false;
  function chip() {
    if (shown || document.getElementById('fiUpdateChip')) return;
    shown = true;
    var tr = (localStorage.getItem('fi-lang') || 'en') === 'tr';
    var b = document.createElement('button');
    b.id = 'fiUpdateChip';
    b.type = 'button';
    b.textContent = tr ? 'Yeni sürüm hazır - yenilemek için dokun' : 'Update ready - tap to reload';
    b.style.cssText = 'position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:5000;padding:12px 18px;' +
      'border:0;border-radius:999px;background:linear-gradient(135deg,#7465f5,#12b7ba);color:#fff;font:inherit;font-weight:700;' +
      'box-shadow:0 12px 30px rgba(8,20,50,.45);cursor:pointer';
    b.addEventListener('click', function () { location.reload(); });
    document.body.appendChild(b);
  }
  function check() {
    if (document.visibilityState !== 'visible' || navigator.onLine === false) return;
    fetch('/', { cache: 'no-store' }).then(function (r) { return r.text(); }).then(function (text) {
      var now = buildOf(text);
      if (now && now !== here) chip();
    }).catch(function () { /* offline or slow: try again next time */ });
  }
  setInterval(check, 60000);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible') check(); });
})();
