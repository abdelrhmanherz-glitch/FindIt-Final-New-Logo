// public/js/own-posts.js : the three-dot menu on your own posts, with Edit inside.
// Edit can add or replace the photo from the camera or the gallery. The same photo
// helpers are used by the assistant when it asks for a photo after a voice report.
(function () {
  'use strict';

  function tr() { return (localStorage.getItem('fi-lang') || 'en') === 'tr'; }
  var L = {
    edit: ['Edit', 'D\u00fczenle'], more: ['More', 'Daha fazla'],
    title: ['Edit post', '\u0130lan\u0131 d\u00fczenle'], name: ['Item name', 'E\u015fya ad\u0131'],
    cat: ['Category', 'Kategori'], loc: ['Location', 'Konum'], desc: ['Description', 'A\u00e7\u0131klama'],
    photo: ['Photo', 'Foto\u011fraf'], camera: ['Take photo', 'Foto\u011fraf \u00e7ek'], gallery: ['From gallery', 'Galeriden se\u00e7'],
    save: ['Save changes', 'Kaydet'], cancel: ['Cancel', '\u0130ptal'], saving: ['Saving\u2026', 'Kaydediliyor\u2026'],
    fail: ['Could not save. Try again.', 'Kaydedilemedi. Tekrar dene.'], nophoto: ['No photo yet', 'Hen\u00fcz foto\u011fraf yok'],
    newphoto: ['New photo ready', 'Yeni foto\u011fraf haz\u0131r'], badimg: ['That file is not a usable photo.', 'Bu dosya kullan\u0131labilir bir foto\u011fraf de\u011fil.']
  };
  function t(k) { return L[k][tr() ? 1 : 0]; }
  var CATS = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];
  var CATTR = { Electronics: 'Elektronik', Accessories: 'Aksesuarlar', Keys: 'Anahtarlar', Bags: '\u00c7antalar', Documents: 'Belgeler', Other: 'Di\u011fer' };
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function token() { return sessionStorage.getItem('fi-token') || ''; }
  function myId() {
    try { return JSON.parse(atob(token().split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))).id || ''; } catch (e) { return ''; }
  }

  // ---- photo helpers (shared) ----
  window.fiShrinkPhoto = function (file) {
    return new Promise(function (resolve, reject) {
      if (!file || !/^image\//.test(file.type || 'image/')) { reject(new Error('not an image')); return; }
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        var side = 1280, out = '';
        for (var round = 0; round < 6; round++) {
          var k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight));
          var c = document.createElement('canvas');
          c.width = Math.max(1, Math.round(img.naturalWidth * k));
          c.height = Math.max(1, Math.round(img.naturalHeight * k));
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          var q = 0.82;
          out = c.toDataURL('image/jpeg', q);
          while (out.length > 680000 && q > 0.4) { q -= 0.1; out = c.toDataURL('image/jpeg', q); }
          if (out.length <= 680000) break;
          side = Math.round(side * 0.75);
        }
        if (out.length > 690000) reject(new Error('too large')); else resolve(out);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('bad image')); };
      img.src = url;
    });
  };
  window.fiSavePostPhoto = function (id, dataUrl) {
    return fetch('/api/items/' + encodeURIComponent(id) + '/edit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
      body: JSON.stringify({ image: dataUrl })
    }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); });
  };

  function loadItem(id) {
    return fetch('/api/items?limit=500', { headers: { Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.json(); })
      .then(function (all) { return (Array.isArray(all) ? all : []).filter(function (x) { return x.id === id; })[0] || null; });
  }

  function styleOnce() {
    if (document.getElementById('fiOwnPostsStyle')) return;
    var s = document.createElement('style');
    s.id = 'fiOwnPostsStyle';
    s.textContent =
      '.fi-dots{margin-left:auto;width:38px;height:38px;border-radius:50%;border:1px solid var(--border,#3a4663);background:var(--panel2,#222b45);color:inherit;font-size:22px;line-height:1;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;padding:0}' +
      '.fi-dots:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}' +
      '.card-actions .fi-edit{display:none!important}' +
      '.fi-menu{position:absolute;z-index:3000;min-width:160px;padding:6px;border-radius:12px;background:var(--panel,#1a2238);color:var(--text,#f4f7ff);border:1px solid var(--border,#3a4663);box-shadow:0 14px 40px rgba(0,0,0,.35)}' +
      '.fi-menu button{display:flex;gap:8px;align-items:center;width:100%;text-align:left;padding:11px 12px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;cursor:pointer}' +
      '.fi-menu button:hover{background:var(--panel2,#222b45)}' +
      '#fiEditHost{position:fixed;inset:0;z-index:4000;background:rgba(5,9,20,.62);display:flex;align-items:flex-start;justify-content:center;overflow-y:auto;padding:16px 12px}' +
      '#fiEditHost .fi-sheet{width:min(520px,100%);background:var(--panel,#1a2238);color:var(--text,#f4f7ff);border:1px solid var(--border,#3a4663);border-radius:18px;padding:18px;margin:auto 0}' +
      '#fiEditHost h2{margin:0 0 12px;font-size:20px}' +
      '#fiEditHost label.fi-l{display:block;font-size:12px;letter-spacing:.05em;text-transform:uppercase;opacity:.7;margin:12px 0 4px}' +
      '#fiEditHost input[type=text],#fiEditHost select,#fiEditHost textarea{width:100%;box-sizing:border-box;padding:11px 12px;border-radius:10px;border:1px solid var(--border,#3a4663);background:var(--panel2,#222b45);color:inherit;font:inherit}' +
      '#fiEditHost textarea{min-height:86px;resize:vertical}' +
      '#fiEditHost .fi-ph{display:flex;gap:12px;align-items:center;flex-wrap:wrap}' +
      '#fiEditHost .fi-ph img{width:96px;height:96px;object-fit:cover;border-radius:12px;background:var(--panel2,#222b45)}' +
      '#fiEditHost .fi-ph .fi-none{width:96px;height:96px;border-radius:12px;border:1px dashed var(--border,#3a4663);display:flex;align-items:center;justify-content:center;text-align:center;font-size:11px;opacity:.7;padding:6px}' +
      '#fiEditHost .fi-btns{display:flex;gap:8px;flex-wrap:wrap}' +
      '#fiEditHost .fi-pick{display:inline-flex;align-items:center;gap:6px;padding:11px 14px;border-radius:10px;border:1px solid var(--border,#3a4663);background:var(--panel2,#222b45);cursor:pointer;font-weight:600}' +
      '#fiEditHost .fi-pick input{display:none}' +
      '#fiEditHost .fi-foot{display:flex;gap:10px;margin-top:18px}' +
      '#fiEditHost .fi-foot button{flex:1;padding:13px;border-radius:12px;border:0;font:inherit;font-weight:700;cursor:pointer}' +
      '#fiEditHost .fi-save{background:linear-gradient(135deg,#7465f5,#12b7ba);color:#fff}' +
      '#fiEditHost .fi-cancel{background:var(--panel2,#222b45);color:inherit}' +
      '#fiEditHost .fi-err{color:#fda4af;font-size:13px;min-height:18px;margin-top:8px}';
    document.head.appendChild(s);
  }

  function closeEditor() { var h = document.getElementById('fiEditHost'); if (h) h.remove(); }

  function refreshAfter() {
    if (document.getElementById('profileRoot')) { location.reload(); return; }
    if (window.__fiRefresh) { try { window.__fiRefresh(); closeEditor(); return; } catch (e) { /* fall through */ } }
    location.reload();
  }

  window.fiEditPost = function (id, opts) {
    opts = opts || {};
    styleOnce();
    loadItem(id).then(function (it) {
      if (!it) return;
      closeEditor();
      var host = document.createElement('div');
      host.id = 'fiEditHost';
      var catOpts = CATS.map(function (c) { return '<option value="' + c + '"' + (it.category === c ? ' selected' : '') + '>' + esc(tr() ? CATTR[c] : c) + '</option>'; }).join('');
      host.innerHTML =
        '<div class="fi-sheet" role="dialog" aria-modal="true"><h2>' + esc(t('title')) + '</h2><form id="fiEditForm" novalidate>' +
        '<label class="fi-l">' + esc(t('photo')) + '</label><div class="fi-ph" id="fiPhArea">' +
        (it.image ? '<img id="fiPhImg" src="' + esc(it.image) + '" alt="">' : '<div class="fi-none" id="fiPhNone">' + esc(t('nophoto')) + '</div>') +
        '<div class="fi-btns"><label class="fi-pick" id="fiCamLbl">\ud83d\udcf7 ' + esc(t('camera')) + '<input id="fiCam" type="file" accept="image/*" capture="environment"></label>' +
        '<label class="fi-pick" id="fiGalLbl">\ud83d\uddbc ' + esc(t('gallery')) + '<input id="fiGal" type="file" accept="image/*"></label></div></div>' +
        '<label class="fi-l">' + esc(t('name')) + '</label><input type="text" name="title" maxlength="90" value="' + esc(it.title) + '">' +
        '<label class="fi-l">' + esc(t('cat')) + '</label><select name="category">' + catOpts + '</select>' +
        '<label class="fi-l">' + esc(t('loc')) + '</label><input type="text" name="location" maxlength="100" value="' + esc(it.location) + '">' +
        '<label class="fi-l">' + esc(t('desc')) + '</label><textarea name="description" maxlength="700">' + esc(it.description || '') + '</textarea>' +
        '<div class="fi-err" id="fiErr" role="alert"></div>' +
        '<div class="fi-foot"><button type="button" class="fi-cancel" id="fiCancel">' + esc(t('cancel')) + '</button><button type="submit" class="fi-save" id="fiSave">' + esc(t('save')) + '</button></div></form></div>';
      document.body.appendChild(host);
      var newImage = '', err = host.querySelector('#fiErr');
      function onFile(ev) {
        var f = ev.target.files && ev.target.files[0];
        if (!f) return;
        err.textContent = '';
        window.fiShrinkPhoto(f).then(function (d) {
          newImage = d;
          var area = host.querySelector('#fiPhArea'), cur = host.querySelector('#fiPhImg') || host.querySelector('#fiPhNone');
          var img = document.createElement('img');
          img.id = 'fiPhImg'; img.alt = ''; img.src = d;
          area.replaceChild(img, cur);
          err.style.color = '#86efac'; err.textContent = t('newphoto');
        }, function () { err.style.color = ''; err.textContent = t('badimg'); });
      }
      host.querySelector('#fiCam').addEventListener('change', onFile);
      host.querySelector('#fiGal').addEventListener('change', onFile);
      host.querySelector('#fiCancel').addEventListener('click', closeEditor);
      host.addEventListener('click', function (e) { if (e.target === host) closeEditor(); });
      host.querySelector('#fiEditForm').addEventListener('submit', function (e) {
        e.preventDefault();
        var f = e.target, btn = host.querySelector('#fiSave');
        var body = {
          title: f.title.value.trim(), category: f.category.value,
          location: f.location.value.trim(), description: f.description.value.trim()
        };
        if (newImage) body.image = newImage;
        btn.disabled = true; btn.textContent = t('saving'); err.style.color = ''; err.textContent = '';
        fetch('/api/items/' + encodeURIComponent(id) + '/edit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
          body: JSON.stringify(body)
        }).then(function (r) { return r.json().catch(function () { return {}; }).then(function (d) { return { ok: r.ok, d: d }; }); })
          .then(function (res) {
            if (!res.ok) { btn.disabled = false; btn.textContent = t('save'); err.textContent = (tr() && res.d.error_tr) || res.d.error || t('fail'); return; }
            refreshAfter();
          }).catch(function () { btn.disabled = false; btn.textContent = t('save'); err.textContent = t('fail'); });
      });
      if (opts.focusPhoto) {
        var cam = host.querySelector('#fiCamLbl');
        if (cam) { try { cam.scrollIntoView({ block: 'center' }); cam.setAttribute('tabindex', '0'); cam.focus(); } catch (e) { /* not focusable */ } }
      }
    });
  };

  // ---- the menu ----
  function closeMenu() { var m = document.querySelector('.fi-menu'); if (m) m.remove(); }
  function openMenu(btn) {
    closeMenu();
    var id = btn.getAttribute('data-pid');
    var m = document.createElement('div');
    m.className = 'fi-menu';
    m.setAttribute('role', 'menu');
    m.innerHTML = '<button type="button" role="menuitem" data-fi-edit="1">\u270e ' + esc(t('edit')) + '</button>';
    document.body.appendChild(m);
    var r = btn.getBoundingClientRect();
    m.style.top = (window.scrollY + r.bottom + 6) + 'px';
    m.style.left = Math.max(8, window.scrollX + r.right - 170) + 'px';
    m.querySelector('button').addEventListener('click', function () { closeMenu(); window.fiEditPost(id); });
  }
  function dotsButton(id) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'fi-dots'; b.setAttribute('data-pid', id);
    b.setAttribute('aria-label', t('more')); b.setAttribute('aria-haspopup', 'menu');
    b.textContent = '\u22ef';
    return b;
  }
  document.addEventListener('click', function (e) {
    var d = e.target.closest && e.target.closest('.fi-dots');
    if (d) { e.preventDefault(); e.stopPropagation(); openMenu(d); return; }
    if (!(e.target.closest && e.target.closest('.fi-menu'))) closeMenu();
  }, true);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeMenu(); });

  var ownCache = null, ownAt = 0;
  function ownItems() {
    if (ownCache && Date.now() - ownAt < 15000) return Promise.resolve(ownCache);
    return fetch('/api/items?limit=500', { headers: { Authorization: 'Bearer ' + token() } })
      .then(function (r) { return r.json(); })
      .then(function (all) { ownAt = Date.now(); ownCache = (Array.isArray(all) ? all : []).filter(function (x) { return x.owner === myId(); }); return ownCache; })
      .catch(function () { return []; });
  }

  var lastCardId = '';
  document.addEventListener('click', function (e) {
    var c = e.target.closest && e.target.closest('article.item-card');
    if (!c) return;
    var m = c.querySelector('[data-match]');
    if (m) lastCardId = m.getAttribute('data-match');
  }, true);

  function decorate() {
    if (!token()) return;
    styleOnce();
    // item cards (Explore / My reports): own cards carry a Delete button
    [].slice.call(document.querySelectorAll('.card-actions [data-action="delete"]')).forEach(function (d) {
      var box = d.parentNode;
      if (!box || box.querySelector('.fi-dots')) return;
      box.appendChild(dotsButton(d.getAttribute('data-id')));
    });
    // own cards without a Delete button (Explore): still get the menu
    var bare = [].slice.call(document.querySelectorAll('article.item-card')).filter(function (c) {
      return !c.querySelector('.fi-dots') && c.querySelector('[data-match]');
    });
    if (bare.length) {
      ownItems().then(function (mine) {
        var ids = {};
        mine.forEach(function (x) { ids[x.id] = 1; });
        bare.forEach(function (c) {
          if (c.querySelector('.fi-dots')) return;
          var id = c.querySelector('[data-match]').getAttribute('data-match');
          if (!ids[id]) return;
          var box = c.querySelector('.card-actions');
          if (!box) return;
          box.appendChild(dotsButton(id));
        });
      });
    }
    // profile "my posts"
    [].slice.call(document.querySelectorAll('.profile-ad .row [data-act="delete"]')).forEach(function (d) {
      var box = d.parentNode;
      if (!box || box.querySelector('.fi-dots')) return;
      box.appendChild(dotsButton(d.getAttribute('data-id')));
    });
    // the detail window opened from a card
    var head = document.querySelector('#ctOverlay .modal-head');
    if (head && !head.querySelector('.fi-dots') && !head.getAttribute('data-fi-own')) {
      head.setAttribute('data-fi-own', '1');
      var title = (head.querySelector('h2') || {}).textContent || '';
      ownItems().then(function (mine) {
        var hit = mine.filter(function (x) { return x.id === lastCardId; })[0] ||
          mine.filter(function (x) { return x.title === title; })[0];
        if (!hit || head.querySelector('.fi-dots')) return;
        var b = dotsButton(hit.id);
        var close = head.querySelector('[data-close]');
        if (close) head.insertBefore(b, close); else head.appendChild(b);
      });
    }
  }
  var pending = false;
  new MutationObserver(function () {
    if (pending) return; pending = true;
    setTimeout(function () { pending = false; decorate(); }, 80);
  }).observe(document.body, { childList: true, subtree: true });
  decorate();
})();
