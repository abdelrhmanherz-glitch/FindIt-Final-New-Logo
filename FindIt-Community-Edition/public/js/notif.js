// public/js/notif.js : notifications for FindIt.
// A bell in the bottom-right corner with an unread count and a panel of the latest
// notifications: possible matches, accepted or rejected claims, and answers to a
// support question. The count clears as each one is read, and clicking a
// notification opens the report or the question it is about. Matches for a report
// flagged important arrive marked urgent and sit at the top.
(() => {
  'use strict';
  const lang = () => (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en';
  const token = () => sessionStorage.getItem('fi-token') || '';
  const text = {
    en: {
      title: 'Notifications', empty: 'Nothing yet. We will tell you when a report matches yours.',
      read: 'Mark all as read', bell: 'Notifications', urgent: 'Important', open: 'Open'
    },
    tr: {
      title: 'Bildirimler', empty: 'Henüz bir şey yok. Bir ilan size uyduğunda haber vereceğiz.',
      read: 'Tümünü okundu işaretle', bell: 'Bildirimler', urgent: 'Önemli', open: 'Aç'
    }
  };
  let data = { notifications: [], unread: 0 };
  let root, panel, badge;

  function injectStyle() {
    if (document.getElementById('fi-notif-style')) return;
    const s = document.createElement('style');
    s.id = 'fi-notif-style';
    s.textContent = [
      '.fi-bell{position:fixed;right:22px;bottom:22px;z-index:9998;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;',
      'background:linear-gradient(140deg,#2ee6c5,#1e9fd8);color:#04222b;font-size:24px;line-height:1;box-shadow:0 10px 24px rgba(0,0,0,.28);display:flex;align-items:center;justify-content:center}',
      '.fi-bell:hover{filter:brightness(1.06)}',
      '.fi-bell-badge{position:absolute;top:-4px;right:-4px;min-width:22px;height:22px;padding:0 6px;border-radius:11px;background:#e5484d;color:#fff;font:700 12px/22px system-ui,sans-serif;text-align:center}',
      '.fi-notif-panel{position:fixed;right:22px;bottom:88px;z-index:9999;width:min(380px,calc(100vw - 44px));max-height:min(70vh,540px);overflow:auto;',
      'background:#101a24;color:#e8f1f8;border:1px solid rgba(255,255,255,.12);border-radius:16px;box-shadow:0 18px 40px rgba(0,0,0,.45);padding:14px;font:14px/1.45 system-ui,sans-serif}',
      '.fi-notif-panel[hidden]{display:none}',
      '.fi-notif-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}',
      '.fi-notif-head strong{font-size:15px}',
      '.fi-notif-head button{background:none;border:0;color:inherit;opacity:.7;cursor:pointer;font-size:13px}',
      '.fi-notif-item{border-top:1px solid rgba(255,255,255,.08);padding:10px 0;cursor:pointer;border-radius:10px}',
      '.fi-notif-item:first-of-type{border-top:0}',
      '.fi-notif-item.unread{background:rgba(46,230,197,.08);margin:0 -8px;padding:10px 8px}',
      '.fi-notif-item.urgent{border-left:3px solid #ffb020;padding-left:8px}',
      '.fi-notif-item:hover{background:rgba(255,255,255,.06)}',
      '.fi-notif-item strong{display:block;font-size:13.5px;margin-bottom:2px}',
      '.fi-notif-item p{margin:0;opacity:.85;font-size:13px}',
      '.fi-notif-item small{opacity:.55;font-size:11px}',
      '.fi-notif-flag{display:inline-block;font:700 10px/1.6 system-ui,sans-serif;color:#ffb020;border:1px solid rgba(255,176,32,.5);',
      'border-radius:999px;padding:0 6px;margin-left:6px;vertical-align:middle}',
      '.fi-notif-empty{opacity:.7;padding:10px 0}'
    ].join('');
    document.head.appendChild(s);
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function build() {
    if (document.getElementById('fi-bell')) return;
    injectStyle();
    root = document.createElement('button');
    root.id = 'fi-bell';
    root.className = 'fi-bell';
    root.type = 'button';
    root.setAttribute('aria-label', text[lang()].bell);
    root.innerHTML = '\uD83D\uDD14<span class="fi-bell-badge" hidden>0</span>';
    badge = root.querySelector('.fi-bell-badge');
    panel = document.createElement('div');
    panel.className = 'fi-notif-panel';
    panel.hidden = true;
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-label', text[lang()].title);
    document.body.appendChild(root);
    document.body.appendChild(panel);
    root.addEventListener('click', () => { panel.hidden = !panel.hidden; if (!panel.hidden) render(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape') panel.hidden = true; });
  }

  // Urgent first, then newest.
  function sorted() {
    const items = (data.notifications || []).slice();
    items.sort((a, b) => {
      if (Boolean(a.urgent) !== Boolean(b.urgent)) return a.urgent ? -1 : 1;
      return String(b.date || '').localeCompare(String(a.date || ''));
    });
    return items;
  }

  function render() {
    if (!panel) return;
    const L = text[lang()];
    const items = sorted();
    panel.innerHTML = '<div class="fi-notif-head"><strong>' + L.title + '</strong><button type="button" id="fi-notif-read">' + L.read + '</button></div>' +
      (items.length ? items.map(n => {
        const t = n[lang()] || n.en || { title: '', body: '' };
        return '<div class="fi-notif-item' + (n.read ? '' : ' unread') + (n.urgent ? ' urgent' : '') + '" data-nid="' + esc(n.id) + '" role="button" tabindex="0">' +
          '<strong>' + esc(t.title) + (n.urgent ? '<span class="fi-notif-flag">\u2691 ' + L.urgent + '</span>' : '') + '</strong>' +
          '<p>' + esc(t.body) + '</p><small>' + new Date(n.date).toLocaleString() + '</small></div>';
      }).join('') : '<div class="fi-notif-empty">' + L.empty + '</div>');
    const btn = panel.querySelector('#fi-notif-read');
    if (btn) btn.addEventListener('click', markAllRead);
    badge.hidden = !data.unread;
    badge.textContent = data.unread > 9 ? '9+' : String(data.unread);
  }

  async function load() {
    if (!token()) { if (root) root.hidden = true; return; }
    try {
      const r = await fetch('/api/notifications', { headers: { Authorization: 'Bearer ' + token() } });
      if (!r.ok) { if (root) root.hidden = true; return; }
      data = await r.json();
      if (root) root.hidden = false;
      render();
    } catch (e) { /* offline: keep the last list */ }
  }

  async function markRead(id) {
    try {
      await fetch('/api/notifications/read', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token() },
        body: JSON.stringify(id ? { id } : {})
      });
      if (id) {
        data.notifications = data.notifications.map(n => n.id === id ? Object.assign({}, n, { read: true }) : n);
        data.unread = data.notifications.filter(n => !n.read).length;
      } else {
        data.notifications = data.notifications.map(n => Object.assign({}, n, { read: true }));
        data.unread = 0;
      }
      render();
    } catch (e) { /* ignore */ }
  }

  const markAllRead = () => markRead('');

  // Open the report a notification is about, or the support question it answers.
  function openTarget(n) {
    const link = n.link || {};
    if (link.page === 'support' || n.kind === 'ticket') {
      const nav = document.querySelector('[data-page="support"]');
      if (nav) nav.click();
      setTimeout(() => {
        const cards = document.querySelectorAll('#content .ticket-card');
        Array.prototype.forEach.call(cards, c => {
          c.style.outline = '2px solid rgba(46,230,197,.55)';
          setTimeout(() => { c.style.outline = ''; }, 4000);
        });
      }, 700);
      return;
    }
    const id = link.id || n.itemId || n.otherId;
    if (!id) return;
    const button = document.querySelector('article.item-card [data-match="' + id + '"]');
    if (button) { button.closest('article').click(); return; }
    const explore = document.querySelector('[data-page="explore"]');
    if (explore) explore.click();
    setTimeout(() => {
      const again = document.querySelector('article.item-card [data-match="' + id + '"]');
      if (again) again.closest('article').click();
    }, 700);
  }

  document.addEventListener('click', async e => {
    const item = e.target.closest && e.target.closest('.fi-notif-item');
    if (!item) return;
    const id = item.getAttribute('data-nid');
    const note = (data.notifications || []).find(n => n.id === id);
    panel.hidden = true;
    if (note && !note.read) await markRead(id);
    if (note) openTarget(note);
  });

  function start() {
    build();
    load();
    setInterval(load, 60000);
    document.addEventListener('click', e => {
      const t = e.target.closest && e.target.closest('[data-go="report"], #login button, #signup button, [data-logout]');
      if (t) setTimeout(load, 1500);
    }, true);
    // A report that was just published can produce a match within seconds.
    document.addEventListener('submit', e => {
      if (e.target && e.target.id === 'reportForm') setTimeout(load, 9000);
    }, true);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
