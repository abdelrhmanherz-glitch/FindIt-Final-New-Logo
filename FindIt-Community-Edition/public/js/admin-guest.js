// Admin console: the guest desk. Shows the QR that opens the guest session,
// lets the admin replace it (which kills the old code), and lists the posts the
// guest desk made so any of them can be deleted.
(function () {
  'use strict';
  function token() { return sessionStorage.getItem('fi-admin-token') || ''; }
  function $(id) { return document.getElementById(id); }
  function msg(text, bad) {
    var m = $('guestMsg');
    if (!m) return;
    m.textContent = text || '';
    m.style.color = bad ? '#ff8a8a' : '';
  }
  function api(path, options) {
    options = options || {};
    options.headers = Object.assign({ Authorization: 'Bearer ' + token() }, options.headers || {});
    return fetch('/api' + path, options).then(function (r) {
      return r.json().then(function (d) { return { ok: r.ok, d: d }; });
    });
  }

  var current = '';

  function drawQr(text) {
    var box = $('guestQrBox');
    if (!box || typeof qrcode !== 'function') return;
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    box.innerHTML = qr.createSvgTag({ cellSize: 6, margin: 3, scalable: true });
    var svg = box.querySelector('svg');
    if (svg) { svg.setAttribute('width', '220'); svg.setAttribute('height', '220'); }
  }

  function pngFor(text, cb) {
    var qr = qrcode(0, 'M');
    qr.addData(text);
    qr.make();
    var n = qr.getModuleCount(), cell = 12, margin = 48, size = n * cell + margin * 2;
    var c = document.createElement('canvas');
    c.width = c.height = size;
    var x = c.getContext('2d');
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, size, size);
    x.fillStyle = '#0b1020';
    for (var r = 0; r < n; r++) {
      for (var col = 0; col < n; col++) {
        if (qr.isDark(r, col)) x.fillRect(margin + col * cell, margin + r * cell, cell, cell);
      }
    }
    cb(c.toDataURL('image/png'));
  }

  function renderPosts(posts) {
    var box = $('guestPosts');
    if (!box) return;
    if (!posts || !posts.length) { box.innerHTML = '<p class="muted">The guest desk has not posted anything yet.</p>'; return; }
    box.innerHTML = '<table style="width:100%;border-collapse:collapse"><thead><tr style="text-align:left"><th>Item</th><th>Room</th><th>Date</th><th></th></tr></thead><tbody>' +
      posts.map(function (p) {
        return '<tr style="border-top:1px solid var(--border)"><td style="padding:8px 6px">' + esc(p.title) + '</td>' +
          '<td style="padding:8px 6px">' + esc(p.room || '') + '</td>' +
          '<td style="padding:8px 6px">' + esc(p.date || '') + '</td>' +
          '<td style="padding:8px 6px"><button type="button" data-del="' + esc(p.id) + '" style="background:#ff6f8220;color:#ff8494;border:0;border-radius:10px;padding:6px 10px">Delete</button></td></tr>';
      }).join('') + '</tbody></table>';
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function load() {
    if (!$('guestQrBox') || !token()) return;
    api('/admin/guest/link').then(function (res) {
      if (!res.ok) { msg(res.d && res.d.error ? res.d.error : 'Could not load the guest desk', true); return; }
      current = location.origin + res.d.url;
      var link = $('guestLink');
      if (link) link.value = current;
      drawQr(current);
      renderPosts(res.d.posts);
    }).catch(function () { msg('Could not load the guest desk', true); });
  }

  document.addEventListener('click', function (e) {
    var del = e.target.closest && e.target.closest('[data-del]');
    if (del) {
      const dialog=document.createElement('dialog');
      dialog.style.cssText='background:var(--panel);color:var(--text);border:1px solid var(--border);border-radius:12px;padding:20px';
      dialog.innerHTML='<form method="dialog"><p>Delete this guest post?</p><button value="cancel" class="secondary" autofocus>Cancel</button><button value="delete" class="danger">Delete guest post</button></form>';
      dialog.addEventListener('close',function(){
        const ok=dialog.returnValue==='delete';dialog.remove();if(!ok)return;
      api('/admin/items/' + encodeURIComponent(del.getAttribute('data-del')) + '/delete', { method: 'POST' }).then(function (res) {
        if (!res.ok) { msg(res.d && res.d.error ? res.d.error : 'Could not delete it', true); return; }
        msg('Deleted.');
        load();
      });
      },{once:true});
      document.body.append(dialog);dialog.showModal();
      return;
    }
    if (e.target.closest && e.target.closest('#guestRegen')) {
      if (!confirm('Replace the guest QR? The old code stops working immediately.')) return;
      api('/admin/guest/regenerate', { method: 'POST' }).then(function (res) {
        if (!res.ok) { msg(res.d && res.d.error ? res.d.error : 'Could not regenerate', true); return; }
        current = location.origin + res.d.url;
        var link = $('guestLink');
        if (link) link.value = current;
        drawQr(current);
        msg('New code ready. The old one no longer works. Print the new one.');
      });
      return;
    }
    if (e.target.closest && e.target.closest('#guestPrint')) {
      if (!current) return;
      pngFor(current, function (dataUrl) {
        var a = document.createElement('a');
        a.href = dataUrl;
        a.download = 'findit-guest-qr.png';
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
    }
  });

  function tick() { load(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick); else tick();
  setInterval(function () {
    var sec = document.getElementById('guest');
    if (sec && !document.getElementById('guestQrBox').querySelector('svg')) load();
  }, 4000);
})();
