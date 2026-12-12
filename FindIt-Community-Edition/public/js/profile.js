// FindIt profile page: the student's hub.
// Photo, name, student number, join date, the verified slot (empty for now), the
// dashboard numbers and every ad he posted, in one place.

(function () {
  'use strict';

  var TEXT = {
    en: {
      title: 'Your profile',
      home: 'Home',
      signOut: 'Sign out',
      changePhoto: 'Change photo',
      removePhoto: 'Remove photo',
      photoHint: 'The photo is shrunk in your browser before it is saved.',
      studentNo: 'Student number',
      joined: 'Joined',
      noStudentNo: 'Not set',
      verified: 'Verified student',
      verifiedSoon: 'Student card check coming soon',
      cardLocked: 'Read from your student card',
      points: 'Points',
      pointsHint: 'One point for every item you returned to its owner.',
      returns: 'Items returned',
      myAds: 'My ads',
      openAds: 'Open',
      resolvedAds: 'Resolved',
      siteAds: 'Ads on FindIt',
      adsTitle: 'My ads',
      noAds: 'You have not posted an ad yet.',
      resolve: 'Mark returned',
      reopen: 'Reopen',
      remove: 'Delete',
      confirmDelete: 'Delete this ad?',
      signInFirst: 'Please sign in on the home page to see your profile.',
      goHome: 'Back to FindIt',
      saved: 'Photo saved.',
      removed: 'Photo removed.',
      tooBig: 'That photo could not be saved.',
      notImage: 'Please choose an image file.',
      updated: 'Updated.',
      deleted: 'Ad deleted.',
      myFeedback: 'My feedback',
      noFeedback: 'You have not left feedback yet.',
      myTickets: 'My questions & complaints',
      noTickets: 'You have not sent a question or complaint yet.',
      feedbackNote: 'Only you see this here. The public community feedback page shows everyone\'s reviews.',
      more: 'More'
    },
    tr: {
      title: 'Profilin',
      home: 'Ana sayfa',
      signOut: 'Çıkış yap',
      changePhoto: 'Fotoğrafı değiştir',
      removePhoto: 'Fotoğrafı kaldır',
      photoHint: 'Fotoğraf kaydedilmeden önce tarayıcında küçültülür.',
      studentNo: 'Öğrenci numarası',
      joined: 'Katılım',
      noStudentNo: 'Belirtilmedi',
      verified: 'Doğrulanmış öğrenci',
      verifiedSoon: 'Öğrenci kartı doğrulaması yakında',
      cardLocked: 'Öğrenci kartınızdan okundu',
      points: 'Puan',
      pointsHint: 'Sahibine ulaştırdığın her eşya için bir puan.',
      returns: 'Teslim edilen eşya',
      myAds: 'İlanlarım',
      openAds: 'Açık',
      resolvedAds: 'Bulundu',
      siteAds: 'FindIt ilanları',
      adsTitle: 'İlanlarım',
      noAds: 'Henüz bir ilan vermedin.',
      resolve: 'Teslim edildi',
      reopen: 'Yeniden aç',
      remove: 'Sil',
      confirmDelete: 'Bu ilan silinsin mi?',
      signInFirst: 'Profilini görmek için ana sayfadan giriş yap.',
      goHome: 'FindIt ana sayfa',
      saved: 'Fotoğraf kaydedildi.',
      removed: 'Fotoğraf kaldırıldı.',
      tooBig: 'Fotoğraf kaydedilemedi.',
      notImage: 'Lütfen bir görsel dosyası seç.',
      updated: 'Güncellendi.',
      deleted: 'İlan silindi.',
      myFeedback: 'Geri bildirimlerim',
      noFeedback: 'Henüz geri bildirim bırakmadın.',
      myTickets: 'Sorularım ve şikayetlerim',
      noTickets: 'Henüz soru veya şikayet göndermedin.',
      feedbackNote: 'Bunu yalnızca sen görürsün. Herkese açık geri bildirim sayfası tüm yorumları gösterir.',
      more: 'Daha fazla'
    }
  };

  var LANG = localStorage.getItem('fi-lang') === 'tr' ? 'tr' : 'en';
  var token = sessionStorage.getItem('fi-token') || '';
  var me = null;
  var items = [];
  var stats = {};

  function t() {
    return TEXT[LANG];
  }

  function el(id) {
    return document.getElementById(id);
  }

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function api(path, options) {
    options = options || {};
    return fetch('/api' + path, {
      method: options.method || 'GET',
      headers: Object.assign({ 'Content-Type': 'application/json' }, token ? { Authorization: 'Bearer ' + token } : {}),
      body: options.body
    }).then(function (r) {
      return r.json().then(function (data) {
        if (!r.ok) throw new Error(data.error || 'Request failed');
        return data;
      });
    });
  }

  function toast(message) {
    var box = el('profileToast');
    if (!box) {
      box = document.createElement('div');
      box.id = 'profileToast';
      box.style.cssText = 'position:fixed;left:50%;transform:translateX(-50%);bottom:24px;background:var(--panel);color:var(--text);padding:10px 18px;border-radius:999px;border:1px solid var(--border);box-shadow:var(--shadow);font-size:14px;z-index:80';
      document.body.appendChild(box);
    }
    box.textContent = message;
    box.style.display = 'block';
    clearTimeout(toast.timer);
    toast.timer = setTimeout(function () { box.style.display = 'none'; }, 3200);
  }

  function dateLabel(value) {
    if (!value) return '';
    var d = new Date(value);
    if (isNaN(d.getTime())) return '';
    return d.toLocaleDateString(LANG === 'tr' ? 'tr-TR' : 'en-US', { year: 'numeric', month: 'short', day: 'numeric' });
  }

  function initials(name) {
    return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w.charAt(0).toUpperCase(); }).join('');
  }

  function renderShell() {
    document.documentElement.lang = LANG;
    document.title = t().title + ' — FindIt';
    el('homeLink').textContent = t().home;
    el('signOutBtn').textContent = t().signOut;
    el('langBtn').textContent = LANG === 'tr' ? 'TR / EN' : 'EN / TR';
  }

  function renderGate() {
    el('profileRoot').innerHTML =
      '<div class="profile-empty"><h2>' + esc(t().signInFirst) + '</h2>' +
      '<p style="margin-top:14px"><a class="btn" href="/">' + esc(t().goHome) + '</a></p></div>';
  }

  var myFeedback = [], myTickets = [];

  // The three-dot menu that lets the author change or remove what they wrote.
  // It only ever appears on their own entries; the server checks the author too.
  function ownDots(kind, id) {
    return '<button class="own-dots" type="button" data-own="' + kind + '" data-id="' + esc(id) + '" aria-label="' + esc(t().more) + '">\u22ee</button>';
  }

  function feedbackList() {
    if (!myFeedback.length) return '<div class="profile-empty">' + esc(t().noFeedback) + '</div>';
    return myFeedback.map(function (f) {
      var stars = '\u2605'.repeat(Math.max(0, Math.min(5, f.rating || 0)));
      return '<article class="profile-ad" data-fb="' + esc(f.id) + '" style="display:block;position:relative"><div class="body">' +
        '<div style="display:flex;align-items:flex-start;gap:8px">' +
        '<p data-own-stars style="margin:0 0 6px;color:#f5c451;flex:1">' + stars + '</p>' + ownDots('feedback', f.id) +
        '</div>' +
        '<p data-own-msg style="margin:0 0 6px">' + esc(f.message || '') + '</p>' +
        '<p style="opacity:.6;margin:0">' + esc(dateLabel(f.date)) + '</p>' +
        '</div></article>';
    }).join('');
  }

  function ticketList() {
    if (!myTickets.length) return '<div class="profile-empty">' + esc(t().noTickets) + '</div>';
    return myTickets.map(function (k) {
      return '<article class="profile-ad" data-sup="' + esc(k.id) + '" style="display:block;position:relative"><div class="body">' +
        '<div style="display:flex;align-items:flex-start;gap:8px">' +
        '<p data-own-subject style="margin:0 0 6px;flex:1"><strong>' + esc(k.subject || '') + '</strong></p>' + ownDots('support', k.id) +
        '</div>' +
        '<p data-own-msg style="margin:0 0 6px">' + esc(k.message || '') + '</p>' +
        '<p style="opacity:.6;margin:0">' + esc(dateLabel(k.date)) + (k.status ? ' \u00b7 ' + esc(k.status) : '') + '</p>' +
        '</div></article>';
    }).join('');
  }

  function renderProfile() {
    var photo = me.photo
      ? '<div class="profile-photo"><img src="' + esc(me.photo) + '" alt="' + esc(me.name) + '"></div>'
      : '<div class="profile-photo">' + esc(initials(me.name)) + '</div>';

    var mine = items.filter(function (x) { return x.owner === me.id; });
    var open = mine.filter(function (x) { return x.status === 'open'; }).length;
    var resolved = mine.filter(function (x) { return x.status !== 'open'; }).length;

    var ads = mine.length
      ? mine.map(function (x) {
        var art = x.image ? '<img src="' + esc(x.image) + '" alt="">' : '<img src="/assets/' + esc(String(x.category || 'Other').toLowerCase()) + '.svg" alt="">';
        var tag = x.status === 'resolved' ? 'resolved' : (x.type === 'lost' ? 'lost' : 'found');
        return '<article class="profile-ad">' + art +
          '<div class="body">' +
          '<span class="p-tag ' + tag + '">' + esc(tag) + '</span>' +
          '<h3>' + esc(x.title) + '</h3>' +
          '<p>' + esc(x.location) + ' · ' + esc(x.category) + '</p>' +
          '<p style="opacity:.6">' + esc(dateLabel(x.createdAt)) + '</p>' +
          '<div class="row">' +
          '<button class="btn ghost" data-act="' + (x.status === 'open' ? 'resolve' : 'reopen') + '" data-id="' + esc(x.id) + '">' + esc(x.status === 'open' ? t().resolve : t().reopen) + '</button>' +
          '<button class="btn danger" data-act="delete" data-id="' + esc(x.id) + '">' + esc(t().remove) + '</button>' +
          '</div></div></article>';
      }).join('')
      : '<div class="profile-empty">' + esc(t().noAds) + '</div>';

    el('profileRoot').innerHTML =
      '<div class="profile-card">' + photo +
        '<div class="profile-meta">' +
          '<h1>' + esc(me.name) + '<span class="p-points" title="' + esc(t().pointsHint) + '">\u2b50 ' + (me.points || 0) + ' ' + esc(t().points) + '</span></h1>' +
          '<p>' + esc(me.email) + '</p>' +
          '<div class="profile-facts">' +
            '<span><b>' + esc(t().studentNo) + '</b>' + esc(me.studentNo || t().noStudentNo) + (me.cardVerified ? ' &#10003;' : '') + '</span>' +
            '<span><b>' + esc(t().joined) + '</b>' + esc(dateLabel(me.joinedAt) || '—') + '</span>' +
          '</div>' +
          (me.cardVerified
            ? '<div class="verified-slot" style="border-color:rgba(52,211,153,.45);color:#34d399" title="' + esc(t().cardLocked) + '">&#10003; ' + esc(t().verified) + '</div>'
            : '<div class="verified-slot" title="' + esc(t().verifiedSoon) + '">&#9679; ' + esc(t().verifiedSoon) + '</div>') +
          (me.cardVerified ? '<p style="opacity:.6;font-size:12px;margin-top:6px">' + esc(t().cardLocked) + '</p>' : '') +
          '<div class="photo-actions">' +
            '<button class="btn" id="pickPhoto" type="button">' + esc(t().changePhoto) + '</button>' +
            (me.photo ? '<button class="btn ghost" id="clearPhoto" type="button">' + esc(t().removePhoto) + '</button>' : '') +
          '</div>' +
          '<p style="opacity:.6;font-size:12px;margin-top:8px">' + esc(t().photoHint) + '</p>' +
        '</div>' +
      '</div>' +
      '<div class="profile-stats">' +
        '<div class="profile-stat p-points-card" title="' + esc(t().pointsHint) + '"><strong>\u2b50 ' + (me.points || 0) + '</strong><small>' + esc(t().points) + '</small></div>' +
        '<div class="profile-stat"><strong>' + (me.returns || 0) + '</strong><small>' + esc(t().returns) + '</small></div>' +
        '<div class="profile-stat"><strong>' + mine.length + '</strong><small>' + esc(t().myAds) + '</small></div>' +
        '<div class="profile-stat"><strong>' + open + '</strong><small>' + esc(t().openAds) + '</small></div>' +
        '<div class="profile-stat"><strong>' + resolved + '</strong><small>' + esc(t().resolvedAds) + '</small></div>' +
        '<div class="profile-stat"><strong>' + (stats.total || 0) + '</strong><small>' + esc(t().siteAds) + '</small></div>' +
      '</div>' +
      '<h2 style="margin:26px 0 14px">' + esc(t().adsTitle) + '</h2>' +
      '<div class="profile-ads">' + ads + '</div>' +
      '<h2 style="margin:30px 0 6px">' + esc(t().myFeedback) + '</h2>' +
      '<p style="opacity:.6;font-size:12px;margin-bottom:12px">' + esc(t().feedbackNote) + '</p>' +
      '<div class="profile-feedback">' + feedbackList() + '</div>' +
      '<h2 style="margin:30px 0 14px">' + esc(t().myTickets) + '</h2>' +
      '<div class="profile-tickets">' + ticketList() + '</div>';

    var pick = el('pickPhoto');
    if (pick) pick.addEventListener('click', function () { el('photoInput').click(); });
    var clear = el('clearPhoto');
    if (clear) clear.addEventListener('click', function () { savePhoto(''); });
    Array.prototype.slice.call(document.querySelectorAll('.profile-ad button[data-act]')).forEach(function (b) {
      b.addEventListener('click', function () { act(b.getAttribute('data-act'), b.getAttribute('data-id')); });
    });
  }

  // Shrink the chosen picture to 256x256 in the browser so only a small image is
  // ever sent to the server.
  function shrink(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () {
        var img = new Image();
        img.onload = function () {
          var size = 256;
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext('2d');
          var side = Math.min(img.width, img.height);
          var sx = (img.width - side) / 2;
          var sy = (img.height - side) / 2;
          ctx.drawImage(img, sx, sy, side, side, 0, 0, size, size);
          resolve(canvas.toDataURL('image/jpeg', 0.82));
        };
        img.onerror = function () { reject(new Error('bad image')); };
        img.src = reader.result;
      };
      reader.onerror = function () { reject(new Error('bad file')); };
      reader.readAsDataURL(file);
    });
  }

  function savePhoto(dataUrl) {
    return api('/me/photo', { method: 'POST', body: JSON.stringify({ photo: dataUrl }) })
      .then(function (user) {
        me = user;
        renderProfile();
        toast(dataUrl ? t().saved : t().removed);
      })
      .catch(function () { toast(t().tooBig); });
  }

  function act(action, id) {
    if (action === 'delete') {
      if (!confirm(t().confirmDelete)) return;
      api('/items/' + encodeURIComponent(id) + '/delete', { method: 'POST' })
        .then(function () { return load(); })
        .then(function () { toast(t().deleted); })
        .catch(function (e) { toast(e.message); });
      return;
    }
    api('/items/' + encodeURIComponent(id) + '/' + action, { method: 'POST' })
      .then(function () { return load(); })
      .then(function () { toast(t().updated); })
      .catch(function (e) { toast(e.message); });
  }

  function load() {
    var safe = function (p) { return p.catch(function () { return []; }); };
    return Promise.all([api('/me'), api('/items?limit=500'), api('/stats'), safe(api('/feedback/mine')), safe(api('/support/mine'))])
      .then(function (out) {
        me = out[0];
        items = Array.isArray(out[1]) ? out[1] : [];
        stats = out[2] || {};
        myFeedback = Array.isArray(out[3]) ? out[3] : [];
        myTickets = Array.isArray(out[4]) ? out[4] : [];
        renderProfile();
      })
      .catch(function (e) {
        if (/sign in/i.test(e.message)) renderGate();
        else toast(e.message);
      });
  }

  // The "Your pages" shortcuts carry ?page=... for a fresh browser, but a cached
  // copy of the home script would ignore it, so remember the page here as well.
  Array.prototype.forEach.call(document.querySelectorAll('.profile-quick a[data-fi-page]'), function (a) {
    a.addEventListener('click', function () {
      try { localStorage.setItem('fi-page', a.getAttribute('data-fi-page')); } catch (e) {}
    });
  });

  // own-entries.js calls this after an edit or a delete so the page redraws.
  window.__fiProfileReload = load;

  el('photoInput').addEventListener('change', function (event) {
    var file = event.target.files && event.target.files[0];
    if (!file) return;
    if (!/^image\//.test(file.type)) { toast(t().notImage); return; }
    shrink(file)
      .then(savePhoto)
      .catch(function () { toast(t().notImage); });
    event.target.value = '';
  });

  el('langBtn').addEventListener('click', function () {
    LANG = LANG === 'tr' ? 'en' : 'tr';
    localStorage.setItem('fi-lang', LANG);
    renderShell();
    if (me) renderProfile(); else renderGate();
  });

  function paintTheme() {
    var btn = el('themeBtn');
    if (btn) btn.textContent = document.body.classList.contains('light') ? '\u2600' : '\u263e';
  }

  el('themeBtn').addEventListener('click', function () {
    var light = !document.body.classList.contains('light');
    document.body.classList.toggle('light', light);
    try { localStorage.setItem('fi-theme', light ? 'light' : 'dark'); } catch (e) {}
    paintTheme();
  });

  window.addEventListener('storage', function (event) {
    if (event.key !== 'fi-theme') return;
    document.body.classList.toggle('light', (event.newValue || 'dark') === 'light');
    paintTheme();
  });

  el('signOutBtn').addEventListener('click', function () {
    sessionStorage.removeItem('fi-token');
    token = '';
    location.href = '/';
  });

  renderShell();
  paintTheme();
  if (!token) {
    renderGate();
  } else {
    el('profileRoot').innerHTML = '<div class="profile-empty">…</div>';
    load();
  }
})();
