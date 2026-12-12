// public/js/agent-ui.js : shows what the assistant found.
// The assistant answers with real reports it looked up on the site: each one is
// drawn under its reply with the score and the reason the matching code stored,
// and a button that opens it. A report it created is named too.
(function () {
  'use strict';
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  var TXT = {
    en: { open: 'Open', created: 'Published', hint: 'A hint, not a decision' },
    tr: { open: 'A\u00e7', created: 'Yay\u0131nland\u0131', hint: 'Bir ipucu, kesin de\u011fil' }
  };
  function lang() { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; }

  var PH = {
    en: { ask: 'Do you have a photo of it? Add it here.', cam: 'Take photo', gal: 'From gallery', later: 'Not now', edit: 'Open edit screen', saving: 'Adding the photo\u2026', done: 'Photo added to your post.', fail: 'Could not add the photo. You can add it from the edit screen.' },
    tr: { ask: 'E\u015fyan\u0131n foto\u011fraf\u0131 var m\u0131? Buradan ekleyebilirsin.', cam: 'Foto\u011fraf \u00e7ek', gal: 'Galeriden se\u00e7', later: '\u015eimdi de\u011fil', edit: 'D\u00fczenleme ekran\u0131n\u0131 a\u00e7', saving: 'Foto\u011fraf ekleniyor\u2026', done: 'Foto\u011fraf ilana eklendi.', fail: 'Foto\u011fraf eklenemedi. D\u00fczenleme ekran\u0131ndan ekleyebilirsin.' },
    ar: { ask: '\u0647\u0644 \u0639\u0646\u062f\u0643 \u0635\u0648\u0631\u0629 \u0644\u0644\u063a\u0631\u0636\u061f \u0623\u0636\u0641\u0647\u0627 \u0647\u0646\u0627.', cam: '\u0627\u0644\u062a\u0642\u0637 \u0635\u0648\u0631\u0629', gal: '\u0645\u0646 \u0627\u0644\u0645\u0639\u0631\u0636', later: '\u0644\u064a\u0633 \u0627\u0644\u0622\u0646', edit: '\u0641\u062a\u062d \u0634\u0627\u0634\u0629 \u0627\u0644\u062a\u0639\u062f\u064a\u0644', saving: '\u062c\u0627\u0631\u064d \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0635\u0648\u0631\u0629\u2026', done: '\u062a\u0645\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0635\u0648\u0631\u0629 \u0625\u0644\u0649 \u0625\u0639\u0644\u0627\u0646\u0643.', fail: '\u062a\u0639\u0630\u0631\u062a \u0625\u0636\u0627\u0641\u0629 \u0627\u0644\u0635\u0648\u0631\u0629. \u064a\u0645\u0643\u0646\u0643 \u0625\u0636\u0627\u0641\u062a\u0647\u0627 \u0645\u0646 \u0634\u0627\u0634\u0629 \u0627\u0644\u062a\u0639\u062f\u064a\u0644.' }
  };
  function pickedLang() {
    var l = (window.fiPickedLang && window.fiPickedLang()) || lang();
    return PH[l] ? l : 'en';
  }

  // Returns the sentence the assistant should also say aloud, or ''.
  window.fiAgentRender = function (host, data) {
    if (!host || !data) return '';
    var L = TXT[lang()];
    var html = '';
    if (data.created) {
      html += '<div class="agent-created">\u2714 ' + L.created + ': <strong>' + esc(data.created.title) + '</strong></div>';
    }
    var list = Array.isArray(data.listings) ? data.listings : [];
    if (list.length) {
      html += '<div class="agent-list">' + list.map(function (x) {
        var reason = x.reason ? (x.reason[lang()] || x.reason.en || '') : '';
        return '<div class="agent-item">' +
          '<div class="agent-item-top"><strong>' + esc(x.title) + '</strong>' +
          (x.score != null ? '<span class="agent-score">' + esc(x.score) + '%</span>' : '') + '</div>' +
          '<small>' + esc(x.location || '') + (x.type ? ' \u00b7 ' + esc(x.type) : '') + (x.date ? ' \u00b7 ' + esc(x.date) : '') + '</small>' +
          (reason ? '<p>' + esc(reason) + '</p>' : '') +
          '<button type="button" class="btn ghost agent-open" data-open-listing="' + esc(x.id) + '">' + L.open + '</button>' +
          '</div>';
      }).join('') + '</div>';
    }
    // Once, at the end of a report made through the assistant: ask for a photo. It is
    // never required.
    var spoken = '';
    if (data.created && data.created.id) {
      var P = PH[pickedLang()];
      spoken = P.ask;
      html += '<div class="agent-photo" data-pid="' + esc(data.created.id) + '" style="margin-top:10px">' +
        '<p style="margin:0 0 8px">' + esc(P.ask) + '</p>' +
        '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
        '<label class="btn ghost" style="cursor:pointer">\ud83d\udcf7 ' + esc(P.cam) + '<input type="file" accept="image/*" capture="environment" data-agent-photo hidden></label>' +
        '<label class="btn ghost" style="cursor:pointer">\ud83d\uddbc ' + esc(P.gal) + '<input type="file" accept="image/*" data-agent-photo hidden></label>' +
        '<button type="button" class="btn ghost" data-agent-photo-edit>' + esc(P.edit) + '</button>' +
        '<button type="button" class="btn ghost" data-agent-photo-later>' + esc(P.later) + '</button>' +
        '</div><p class="agent-photo-msg" style="margin:8px 0 0;font-size:12px"></p></div>';
    }
    host.insertAdjacentHTML('beforeend', html);
    var log = document.getElementById('chatLog');
    if (log) log.scrollTop = log.scrollHeight;
    return spoken;
  };

  document.addEventListener('change', function (e) {
    var inp = e.target;
    if (!inp || !inp.matches || !inp.matches('[data-agent-photo]')) return;
    var box = inp.closest('.agent-photo'), file = inp.files && inp.files[0];
    if (!box || !file) return;
    var P = PH[pickedLang()], msg = box.querySelector('.agent-photo-msg'), id = box.getAttribute('data-pid');
    msg.textContent = P.saving;
    if (!window.fiShrinkPhoto || !window.fiSavePostPhoto) { msg.textContent = P.fail; return; }
    window.fiShrinkPhoto(file).then(function (d) { return window.fiSavePostPhoto(id, d); }).then(function (res) {
      if (res.ok) {
        msg.textContent = P.done;
        [].forEach.call(box.querySelectorAll('label,button'), function (x) { x.hidden = true; });
        if (window.__fiRefresh) { try { window.__fiRefresh(); } catch (x) { /* list refreshes later */ } }
      } else msg.textContent = P.fail;
    }, function () { msg.textContent = P.fail; });
  });
  document.addEventListener('click', function (e) {
    var ed = e.target.closest && e.target.closest('[data-agent-photo-edit]');
    var lt = e.target.closest && e.target.closest('[data-agent-photo-later]');
    if (!ed && !lt) return;
    var box = (ed || lt).closest('.agent-photo');
    if (lt) { box.remove(); return; }
    var cw = document.getElementById('chatWindow');
    if (cw) cw.hidden = true;
    if (window.fiEditPost) window.fiEditPost(box.getAttribute('data-pid'), { focusPhoto: true });
  });

  // Open one of those reports: go to Explore and open its card.
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-open-listing]');
    if (!b) return;
    var id = b.getAttribute('data-open-listing');
    var explore = document.querySelector('[data-page="explore"]');
    if (explore) explore.click();
    setTimeout(function () {
      var hit = document.querySelector('article.item-card [data-match="' + id + '"]');
      if (hit) hit.closest('article').click();
    }, 700);
  });
})();
