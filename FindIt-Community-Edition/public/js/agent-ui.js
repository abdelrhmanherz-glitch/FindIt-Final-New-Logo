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

  window.fiAgentRender = function (host, data) {
    if (!host || !data) return;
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
    host.insertAdjacentHTML('beforeend', html);
    var log = document.getElementById('chatLog');
    if (log) log.scrollTop = log.scrollHeight;
  };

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
