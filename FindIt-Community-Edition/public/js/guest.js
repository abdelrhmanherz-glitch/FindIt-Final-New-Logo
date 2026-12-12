// The security desk enters through a private link. The link carries a key; the
// server trades it for the shared guest session and sends the person straight to
// the found-item form. Nothing here is linked from the public pages.
(function () {
  'use strict';
  var msg = document.getElementById('gMsg');
  var spin = document.getElementById('gSpin');
  function fail(text) {
    if (spin) spin.remove();
    if (msg) { msg.textContent = text; msg.className = 'bad'; }
  }
  var key = '';
  try { key = new URLSearchParams(location.search).get('k') || ''; } catch (e) {}
  if (!key) { fail('Bu bağlantı eksik. Güvenlik odasındaki QR kodu okutun.'); return; }
  fetch('/api/guest/login?k=' + encodeURIComponent(key)).then(function (r) {
    return r.json().then(function (d) { return { ok: r.ok, d: d }; });
  }).then(function (res) {
    if (!res.ok) { fail(res.d && res.d.error ? res.d.error : 'Giriş yapılamadı.'); return; }
    try {
      sessionStorage.setItem('fi-token', res.d.token);
      sessionStorage.setItem('fi-guest', '1');
      localStorage.setItem('fi-page', 'report');
    } catch (e) {}
    if (msg) msg.textContent = 'Hoş geldiniz. Form açılıyor…';
    location.replace('/?page=report');
  }).catch(function () { fail('Sunucuya ulaşılamadı.'); });
})();
