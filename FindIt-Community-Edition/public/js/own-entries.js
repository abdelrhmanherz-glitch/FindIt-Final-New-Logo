// public/js/own-entries.js : edit or delete what you wrote yourself.
// Community feedback and support tickets get a three-dot menu, but only on the
// entries the signed-in person wrote. Deleting asks first. The server checks the
// author too, so the menu is a convenience, not the guard.
(function () {
  'use strict';
  function lang() { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; }
  function tx(en, tr) { return lang() === 'tr' ? tr : en; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function token() { return sessionStorage.getItem('fi-token') || ''; }

  function closeMenus() {
    var m = document.querySelector('.own-menu');
    if (m) m.remove();
  }

  function openMenu(btn) {
    closeMenus();
    var kind = btn.getAttribute('data-own'), id = btn.getAttribute('data-id');
    var menu = document.createElement('div');
    menu.className = 'own-menu';
    menu.innerHTML = '<button type="button" data-own-edit="1">\u270e ' + esc(tx('Edit', 'D\u00fczenle')) + '</button>' +
      '<button type="button" class="danger" data-own-del="1">\u2715 ' + esc(tx('Delete', 'Sil')) + '</button>';
    document.body.appendChild(menu);
    var r = btn.getBoundingClientRect();
    menu.style.top = (window.scrollY + r.bottom + 6) + 'px';
    menu.style.left = Math.max(8, window.scrollX + r.right - 150) + 'px';
    menu.querySelector('[data-own-edit]').addEventListener('click', function () { closeMenus(); edit(kind, id, btn); });
    menu.querySelector('[data-own-del]').addEventListener('click', function () { closeMenus(); remove(kind, id); });
  }

  function card(kind, id) {
    return document.querySelector(kind === 'feedback' ? '[data-fb="' + id + '"]' : '[data-sup="' + id + '"]');
  }

  function reload() {
    if (window.__fiProfileReload) { try { window.__fiProfileReload(); return; } catch (e) {} }
    var done = function () {
      var page = localStorage.getItem('fi-page') || 'feedback';
      var nav = document.querySelector('#nav [data-page="' + page + '"]');
      if (nav) nav.click();
    };
    if (window.__fiRefresh) window.__fiRefresh().then(done).catch(done); else done();
  }

  function remove(kind, id) {
    var what = kind === 'feedback' ? tx('this feedback', 'bu geri bildirimi') : tx('this support request', 'bu destek talebini');
    if (!confirm(tx('Delete ', 'Silinsin mi: ') + what + '?')) return;
    fetch('/api/' + (kind === 'feedback' ? 'feedback' : 'support') + '/' + encodeURIComponent(id), {
      method: 'DELETE', headers: { Authorization: 'Bearer ' + token() }
    }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
      .then(function (res) {
        if (!res.ok) { alert(res.d && res.d.error ? res.d.error : tx('Could not delete it', 'Silinemedi')); return; }
        reload();
      }).catch(function () { alert(tx('Could not delete it', 'Silinemedi')); });
  }

  function edit(kind, id, btn) {
    var box = card(kind, id);
    if (!box) return;
    var isFb = kind === 'feedback';
    var message = '', subject = '', rating = 5;
    var msgEl = box.querySelector('[data-own-msg]');
    if (isFb) {
      message = msgEl ? msgEl.textContent : (box.querySelector('p') ? box.querySelector('p').textContent : '');
      var stars = box.querySelector('[data-own-stars]') || box.querySelector('.stars');
      rating = stars ? Math.max(1, Math.min(5, (stars.textContent.match(/\u2605/g) || []).length)) : 5;
    } else {
      var s = box.querySelector('[data-own-subject]') || box.querySelector('strong');
      subject = s ? s.textContent : '';
      if (msgEl) message = msgEl.textContent;
      else { var ps = box.querySelectorAll('p'); message = ps.length ? ps[0].textContent : ''; }
    }
    var root = document.getElementById('modalRoot');
    if (!root) { root = document.createElement('div'); root.id = 'modalRoot'; document.body.appendChild(root); }
    root.innerHTML = '<div class="overlay" id="ownOverlay"><div class="modal fade">' +
      '<div class="modal-head"><h2>' + esc(isFb ? tx('Edit your feedback', 'Geri bildirimini d\u00fczenle') : tx('Edit your request', 'Talebi d\u00fczenle')) + '</h2>' +
      '<button type="button" data-close>\u2715</button></div>' +
      (isFb
        ? '<div class="form-group"><label>' + esc(tx('Rating', 'Puan')) + '</label><select class="field" name="rating">' +
          [5, 4, 3, 2, 1].map(function (n) { return '<option value="' + n + '"' + (n === rating ? ' selected' : '') + '>' + '\u2605'.repeat(n) + '</option>'; }).join('') + '</select></div>'
        : '<div class="form-group"><label>' + esc(tx('Subject', 'Konu')) + '</label><input class="field" name="subject" maxlength="100" value="' + esc(subject) + '"></div>') +
      '<div class="form-group"><label>' + esc(tx('Message', 'Mesaj')) + '</label><textarea class="field" name="message" rows="5">' + esc(message) + '</textarea></div>' +
      '<button type="button" class="btn" data-save>' + esc(tx('Save', 'Kaydet')) + '</button></div></div>';
    var close = function () { root.innerHTML = ''; };
    root.querySelector('[data-close]').addEventListener('click', close);
    root.querySelector('#ownOverlay').addEventListener('click', function (e) { if (e.target.id === 'ownOverlay') close(); });
    root.querySelector('[data-save]').addEventListener('click', function () {
      var body = { message: root.querySelector('[name=message]').value };
      if (isFb) body.rating = Number(root.querySelector('[name=rating]').value);
      else body.subject = root.querySelector('[name=subject]').value;
      fetch('/api/' + (isFb ? 'feedback' : 'support') + '/' + encodeURIComponent(id), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
        body: JSON.stringify(body)
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, d: d }; }); })
        .then(function (res) {
          if (!res.ok) { alert(res.d && res.d.error ? res.d.error : tx('Could not save it', 'Kaydedilemedi')); return; }
          close(); reload();
        }).catch(function () { alert(tx('Could not save it', 'Kaydedilemedi')); });
    });
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest && e.target.closest('.own-dots');
    if (btn) { e.preventDefault(); e.stopPropagation(); openMenu(btn); return; }
    if (!e.target.closest || !e.target.closest('.own-menu')) closeMenus();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenus(); });
})();
