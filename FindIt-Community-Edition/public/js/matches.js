// public/js/matches.js : the "find matches" window.
// Shows the five closest reports with a confidence percentage and the reason the
// pair was matched (written when the two reports were compared, so it is the same
// line everywhere). A percentage is a hint, never a decision: the window says so.
(function () {
  'use strict';
  var T = {
    en: {
      title: 'Possible matches',
      score: 'similar',
      hint: 'A hint, not a decision. Open a report and check the details yourself.',
      none: 'Nothing close yet. We keep comparing as new reports arrive.',
      why: 'Why',
      open: 'Open report',
      close: 'Close',
      text: 'matched on words',
      photo: 'matched on photo and words'
    },
    tr: {
      title: 'Olası eşleşmeler',
      score: 'benzer',
      hint: 'Bu bir ipucu, karar değil. İlanı açıp ayrıntılara kendiniz bakın.',
      none: 'Henüz yakın bir şey yok. Yeni ilanlar geldikçe karşılaştırmaya devam ediyoruz.',
      why: 'Neden',
      open: 'İlanı aç',
      close: 'Kapat',
      text: 'kelimelerle eşleşti',
      photo: 'fotoğraf ve kelimelerle eşleşti'
    }
  };
  function lang() { try { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { return T[lang()][k]; }
  function tk() { return sessionStorage.getItem('fi-token') || ''; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function reasonOf(row) {
    var r = row.matchReason || {};
    return r[lang()] || r.en || '';
  }

  function injectStyle() {
    if (document.getElementById('fi-match-style')) return;
    var s = document.createElement('style');
    s.id = 'fi-match-style';
    s.textContent = [
      '.fi-mrow{border:1px solid var(--border,#334);border-radius:14px;padding:12px;margin:10px 0;background:rgba(255,255,255,.02)}',
      '.fi-mhead{display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap}',
      '.fi-mhead strong{font-size:15px}',
      '.fi-pct{font:800 15px/1 system-ui,sans-serif;color:#4f8fd0;white-space:nowrap}',
      '.fi-bar{height:6px;border-radius:3px;background:rgba(255,255,255,.1);margin:8px 0 6px;overflow:hidden}',
      '.fi-bar span{display:block;height:100%;border-radius:3px;background:linear-gradient(90deg,#4f8fd0,#1e9fd8)}',
      '.fi-why{font-size:13px;margin:4px 0 0;opacity:.9}',
      '.fi-why b{opacity:.65;font-weight:700}',
      '.fi-kind{font-size:11px;opacity:.6;margin-left:6px}',
      '.fi-meta{font-size:12px;opacity:.65;margin:2px 0 8px}',
      '.fi-hint{font-size:12.5px;opacity:.75;margin:6px 0 12px}',
      '.fi-mrow .btn{padding:7px 12px;font-size:13px}'
    ].join('');
    document.head.appendChild(s);
  }

  function openModal(itemId, rows, title) {
    var root = document.getElementById('modalRoot');
    if (!root) return;
    var body = rows.length ? rows.map(function (r) {
      var pct = Math.max(1, Math.min(100, Math.round(r.matchScore || 0)));
      return '<div class="fi-mrow">' +
        '<div class="fi-mhead"><strong>' + esc(r.title) + '</strong><span class="fi-pct">' + pct + '% ' + tx('score') + '</span></div>' +
        '<div class="fi-bar"><span style="width:' + pct + '%"></span></div>' +
        '<div class="fi-meta">' + esc(r.location || '') + ' \u00b7 ' + esc(r.category || '') + '<span class="fi-kind">' + (r.matchKind === 'photo' ? tx('photo') : tx('text')) + '</span></div>' +
        (reasonOf(r) ? '<p class="fi-why"><b>' + tx('why') + ':</b> ' + esc(reasonOf(r)) + '</p>' : '') +
        '<button class="btn ghost" type="button" data-fi-open="' + esc(r.id) + '">' + tx('open') + ' \u2192</button>' +
        '</div>';
    }).join('') : '<div class="empty">' + tx('none') + '</div>';
    root.innerHTML = '<div class="overlay" id="fiMatchOverlay"><div class="modal fade">' +
      '<div class="modal-head"><h2>\u2727 ' + tx('title') + '</h2><button type="button" data-close>\u2715</button></div>' +
      '<p style="margin:0 0 4px;opacity:.8">' + esc(title || '') + '</p>' +
      '<p class="fi-hint">' + tx('hint') + '</p>' + body +
      '</div></div>';
    var overlay = root.querySelector('#fiMatchOverlay');
    overlay.addEventListener('click', function (e) {
      if (e.target.id === 'fiMatchOverlay') root.innerHTML = '';
      var go = e.target.closest && e.target.closest('[data-fi-open]');
      if (go) {
        var id = go.getAttribute('data-fi-open');
        root.innerHTML = '';
        openReport(id);
      }
    });
  }

  // Open one report's details the same way a click on its card does.
  function openReport(id) {
    var card = document.querySelector('article.item-card [data-match="' + id + '"]');
    if (card) { card.closest('article').click(); return; }
    var nav = document.querySelector('[data-page="explore"]');
    if (nav) nav.click();
    setTimeout(function () {
      var again = document.querySelector('article.item-card [data-match="' + id + '"]');
      if (again) again.closest('article').click();
    }, 600);
  }

  // Take over the "find matches" button: app.js opens a score-only window.
  document.addEventListener('click', function (e) {
    var button = e.target.closest && e.target.closest('[data-match]');
    if (!button) return;
    if (!tk()) return;               // app.js asks guests to sign in
    e.preventDefault();
    e.stopPropagation();
    var id = button.getAttribute('data-match');
    var card = button.closest('article');
    var title = card ? (card.querySelector('h3') || {}).textContent : '';
    fetch('/api/items/' + encodeURIComponent(id) + '/matches', { headers: { Authorization: 'Bearer ' + tk() } })
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (rows) { injectStyle(); openModal(id, Array.isArray(rows) ? rows : [], title); })
      .catch(function () { injectStyle(); openModal(id, [], title); });
  }, true);

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectStyle);
  else injectStyle();
})();
