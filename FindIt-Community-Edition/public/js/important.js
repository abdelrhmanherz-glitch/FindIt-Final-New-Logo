// public/js/important.js : the "important item" flag (ID cards, keys, wallets).
// A report can be marked important when it is published and changed later from
// the edit window. Important ads carry a visible marker on their card, and the
// server gives them faster match alerts. Loaded after app.js, so it decorates
// what app.js renders instead of replacing it.
(function () {
  'use strict';
  var T = {
    en: {
      label: 'Important item',
      hint: 'ID card, keys, wallet or anything urgent. We alert you faster when something similar appears, and the card is marked.',
      tag: 'Important',
      aria: 'Important item'
    },
    tr: {
      label: 'Önemli eşya',
      hint: 'Kimlik, anahtar, cüzdan veya acil bir şey. Benzer bir ilan çıkınca daha hızlı haber veririz ve kart işaretlenir.',
      tag: 'Önemli',
      aria: 'Önemli eşya'
    }
  };
  function lang() { try { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; } catch (e) { return 'en'; } }
  function tx(k) { return T[lang()][k]; }

  var flags = {};       // item id -> true when the ad is flagged important
  var lastEditId = '';

  function injectStyle() {
    if (document.getElementById('fi-imp-style')) return;
    var s = document.createElement('style');
    s.id = 'fi-imp-style';
    s.textContent = [
      '.fi-imp{display:inline-flex;align-items:center;gap:4px;background:rgba(255,176,32,.16);color:#ffb020;',
      'border:1px solid rgba(255,176,32,.45);border-radius:999px;padding:1px 8px;font:700 11px/1.7 system-ui,sans-serif;',
      'margin-left:6px;vertical-align:middle;white-space:nowrap}',
      '.fi-imp i{font-style:normal}',
      '.fi-imp-box{display:flex;gap:10px;align-items:flex-start;cursor:pointer;margin:14px 0;padding:12px;border-radius:12px;',
      'border:1px solid rgba(255,176,32,.35);background:rgba(255,176,32,.07)}',
      '.fi-imp-box input{width:18px;height:18px;margin-top:2px;accent-color:#ffb020;flex:0 0 auto}',
      '.fi-imp-box strong{display:block;font-size:14px}',
      '.fi-imp-box small{display:block;opacity:.75;font-size:12px;line-height:1.4;margin-top:2px}'
    ].join('');
    document.head.appendChild(s);
  }

  function checkbox(id, checked) {
    var box = document.createElement('label');
    box.className = 'fi-imp-box';
    box.innerHTML = '<input type="checkbox" id="' + id + '"' + (checked ? ' checked' : '') + ' aria-label="' + tx('aria') + '">' +
      '<span><strong>' + tx('label') + '</strong><small>' + tx('hint') + '</small></span>';
    return box;
  }

  // The report form gets the checkbox above the tip line.
  function addToReportForm() {
    var form = document.getElementById('reportForm');
    if (!form || form.querySelector('#fiImportant')) return;
    // The tip line lives inside .form-grid, so only a direct child can be an
    // insertion anchor for the form itself.
    var tip = form.querySelector(':scope > .form-tip') || form.lastElementChild;
    var box = checkbox('fiImportant', false);
    form.insertBefore(box, tip);
  }

  // The edit window gets the same checkbox, set to the ad's current value.
  function addToEditForm() {
    var form = document.getElementById('edForm');
    if (!form || form.querySelector('#fiImportantEdit')) return;
    var err = form.querySelector('#edErr');
    var box = checkbox('fiImportantEdit', Boolean(flags[lastEditId]));
    form.insertBefore(box, err || form.lastElementChild);
  }

  function currentFlag() {
    var edit = document.getElementById('fiImportantEdit');
    if (edit) return Boolean(edit.checked);
    var post = document.getElementById('fiImportant');
    if (post) return Boolean(post.checked);
    return null;
  }

  // Add the flag to the publish and edit requests, and remember what comes back.
  var origFetch = window.fetch.bind(window);
  window.fetch = function (url, opts) {
    opts = opts || {};
    var u = typeof url === 'string' ? url : '';
    var method = String(opts.method || 'GET').toUpperCase();
    var isPost = method === 'POST' && u.replace(/\/$/, '') === '/api/items';
    var isEdit = method === 'POST' && /\/api\/items\/[^/]+\/edit$/.test(u);
    if (isPost || isEdit) {
      var flag = currentFlag();
      if (flag !== null) {
        try {
          var body = JSON.parse(opts.body || '{}');
          body.important = flag;
          opts = Object.assign({}, opts, { body: JSON.stringify(body) });
        } catch (e) { /* leave the request as it was */ }
      }
    }
    var p = origFetch(url, opts);
    if (u.indexOf('/api/items') === 0) {
      p.then(function (r) { return r.clone().json(); }).then(function (d) {
        if (Array.isArray(d)) {
          d.forEach(function (x) { if (x && x.id) flags[x.id] = Boolean(x.important); });
        } else if (d && d.id && isPost) {
          flags[d.id] = Boolean(d.important);
        }
        decorate();
      }).catch(function () {});
    }
    return p;
  };

  function decorate() {
    var cards = document.querySelectorAll('article.item-card');
    Array.prototype.forEach.call(cards, function (card) {
      var button = card.querySelector('[data-match]');
      if (!button) return;
      var id = button.getAttribute('data-match');
      var top = card.querySelector('.item-top');
      if (!top) return;
      var badge = top.querySelector('.fi-imp');
      if (flags[id]) {
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'fi-imp';
          badge.innerHTML = '<i>\u2691</i>' + tx('tag');
          top.appendChild(badge);
        } else if (badge.textContent.indexOf(tx('tag')) < 0) {
          badge.innerHTML = '<i>\u2691</i>' + tx('tag');
        }
      } else if (badge) {
        badge.remove();
      }
    });
  }

  // Remember which ad the edit window was opened for.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.fi-edit');
    if (b) lastEditId = b.getAttribute('data-eid') || '';
  }, true);

  // Each step is independent: a page that is missing one of the forms must not
  // stop the others from running.
  function step(fn) {
    try { fn(); } catch (e) { /* the next step still runs */ }
  }

  function tick() {
    step(injectStyle);
    step(addToReportForm);
    step(addToEditForm);
    step(decorate);
  }

  new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', tick);
  else tick();
  setInterval(tick, 1200);
})();
