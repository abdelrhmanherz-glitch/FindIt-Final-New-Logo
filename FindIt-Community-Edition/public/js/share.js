// public/js/share.js : share bar for every ad, plus deep links (?item=<id>).
// The bar is added to the bottom of the ad card when it opens. It offers
// WhatsApp, Telegram, Facebook, copy link, and the phone's own share sheet
// when the browser supports it. Opening a shared link shows that one report.
(() => {
  'use strict';
  const lang = () => (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en';
  const T = {
    en: { label: 'Share this report', copy: 'Copy link', copied: 'Link copied', native: 'Share', kind: { lost: 'Lost', found: 'Found' }, signIn: 'Sign in to see the contact details', contact: 'Contact', all: 'See all reports' },
    tr: { label: 'Bu ilanı paylaş', copy: 'Bağlantıyı kopyala', copied: 'Bağlantı kopyalandı', native: 'Paylaş', kind: { lost: 'Kayıp', found: 'Bulundu' }, signIn: 'İletişim bilgileri için giriş yapın', contact: 'İletişim', all: 'Tüm ilanları gör' }
  };
  const SITE = location.origin;

  function style() {
    if (document.getElementById('fi-share-style')) return;
    const s = document.createElement('style');
    s.id = 'fi-share-style';
    s.textContent = [
      '.fi-share{display:flex;flex-wrap:wrap;align-items:center;gap:8px;margin:14px 0 4px;padding-top:12px;border-top:1px solid rgba(127,127,127,.25);font:13px/1.3 system-ui,sans-serif}',
      '.fi-share-label{opacity:.6;margin-right:2px}',
      '.fi-share a,.fi-share button{display:inline-flex;align-items:center;gap:6px;padding:7px 11px;border-radius:999px;border:1px solid rgba(127,127,127,.35);background:transparent;color:inherit;text-decoration:none;cursor:pointer;font:inherit}',
      '.fi-share a:hover,.fi-share button:hover{background:rgba(46,230,197,.12);border-color:rgba(46,230,197,.5)}',
      '.fi-share svg{width:15px;height:15px;display:block}',
      '.fi-share .fi-share-done{color:#12b886}',
      '.fi-deep{position:fixed;inset:0;z-index:9997;background:rgba(4,12,18,.72);display:flex;align-items:flex-start;justify-content:center;padding:40px 16px;overflow:auto}',
      '.fi-deep-card{width:min(560px,100%);background:#0f1a24;color:#e8f1f8;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:22px;font:15px/1.5 system-ui,sans-serif;box-shadow:0 24px 60px rgba(0,0,0,.5)}',
      '.fi-deep-card h2{margin:6px 0 4px;font-size:20px}',
      '.fi-deep-card .fi-kicker{font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#4f8fd0}',
      '.fi-deep-card img{width:100%;border-radius:12px;margin:12px 0;display:block}',
      '.fi-deep-card p{margin:6px 0;opacity:.9}',
      '.fi-deep-card .fi-row{display:flex;gap:10px;flex-wrap:wrap;margin-top:16px}',
      '.fi-deep-card .fi-row a,.fi-deep-card .fi-row button{padding:9px 14px;border-radius:999px;border:1px solid rgba(255,255,255,.2);background:rgba(46,230,197,.14);color:inherit;text-decoration:none;cursor:pointer;font:inherit}'
    ].join('');
    document.head.appendChild(s);
  }

  function icon(name) {
    const p = {
      whatsapp: '<path d="M12 3a9 9 0 0 0-7.7 13.6L3 21l4.5-1.2A9 9 0 1 0 12 3zm4.3 12.2c-.2.5-1.1 1-1.6 1.1-.4.1-1 .1-1.6-.1a9 9 0 0 1-4.4-3.9c-.4-.7-.6-1.4-.4-2 .1-.4.4-.9.8-1.1.2-.1.5-.1.7 0l.6 1.1c.1.2 0 .4-.1.5l-.4.5c-.1.1-.1.3 0 .4.4.7 1.1 1.4 1.9 1.8.2.1.3.1.4 0l.5-.5c.1-.1.3-.2.5-.1l1.1.6c.2.1.3.3.2.5z" fill="currentColor"/>',
      telegram: '<path d="M21 4.5 3.6 11.1c-.7.3-.7 1.2 0 1.4l4.2 1.3 1.6 4.8c.2.6 1 .7 1.4.2l2.2-2.5 4 2.8c.5.4 1.2.1 1.4-.5L21.9 5.4c.2-.6-.4-1.1-.9-.9z" fill="currentColor"/>',
      facebook: '<path d="M14 8h3V4h-3c-2.8 0-4.5 1.8-4.5 4.5V11H7v4h2.5v6H14v-6h3l.6-4H14V8.8c0-.5.3-.8 1-.8z" fill="currentColor"/>',
      link: '<path d="M10 13a4 4 0 0 0 5.7 0l2.3-2.3a4 4 0 1 0-5.7-5.7L11 6.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M14 11a4 4 0 0 0-5.7 0L6 13.3a4 4 0 1 0 5.7 5.7L13 17.7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      share: '<path d="M12 16V4m0 0L8 8m4-4 4 4M5 15v4h14v-4" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>'
    };
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (p[name] || '') + '</svg>';
  }

  function itemUrl(item) {
    return SITE + '/?item=' + encodeURIComponent(item.id);
  }
  function shareText(item) {
    const t = T[lang()];
    return t.kind[item.type === 'found' ? 'found' : 'lost'] + ': ' + item.title + ' — ' + item.location + ' · FindIt';
  }

  function copy(url, btn) {
    const done = () => {
      const t = T[lang()];
      const old = btn.getAttribute('data-label') || btn.textContent;
      btn.textContent = t.copied;
      btn.classList.add('fi-share-done');
      setTimeout(() => { btn.innerHTML = icon('link') + old; btn.classList.remove('fi-share-done'); }, 2000);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done).catch(() => fallback(url, done));
    } else fallback(url, done);
  }
  function fallback(url, done) {
    const ta = document.createElement('textarea');
    ta.value = url;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { /* the link stays in the box */ }
    document.body.removeChild(ta);
  }

  function bar(item) {
    const t = T[lang()];
    const url = itemUrl(item), text = shareText(item);
    const wrap = document.createElement('div');
    wrap.id = 'fi-share';
    wrap.className = 'fi-share';
    const link = (href, name, label) => '<a href="' + href + '" target="_blank" rel="noopener noreferrer">' + icon(name) + label + '</a>';
    let html = '<span class="fi-share-label">' + t.label + '</span>';
    html += link('https://wa.me/?text=' + encodeURIComponent(text + ' ' + url), 'whatsapp', 'WhatsApp');
    html += link('https://t.me/share/url?url=' + encodeURIComponent(url) + '&text=' + encodeURIComponent(text), 'telegram', 'Telegram');
    html += link('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url), 'facebook', 'Facebook');
    html += '<button type="button" data-act="copy" data-label="' + t.copy + '">' + icon('link') + t.copy + '</button>';
    if (navigator.share) html += '<button type="button" data-act="native">' + icon('share') + t.native + '</button>';
    wrap.innerHTML = html;
    const copyBtn = wrap.querySelector('[data-act="copy"]');
    if (copyBtn) copyBtn.addEventListener('click', () => copy(url, copyBtn));
    const nativeBtn = wrap.querySelector('[data-act="native"]');
    if (nativeBtn) nativeBtn.addEventListener('click', () => {
      navigator.share({ title: item.title, text: text, url: url }).catch(() => {});
    });
    return wrap;
  }

  function injectBar() {
    const root = document.getElementById('modalRoot');
    const item = window.__fiItem;
    if (!root || !item || !item.id) return;
    const card = root.querySelector('.modal, [role="dialog"], .sheet') || root.firstElementChild;
    if (!card || root.querySelector('#fi-share')) return;
    style();
    card.appendChild(bar(item));
  }

  function watch() {
    const root = document.getElementById('modalRoot');
    if (!root) return;
    new MutationObserver(() => injectBar()).observe(root, { childList: true });
    setInterval(injectBar, 900);
  }

  // A shared link opens that one report in a small card of its own.
  async function deepLink() {
    const id = new URLSearchParams(location.search).get('item');
    if (!id) return;
    style();
    const t = T[lang()];
    const wrap = document.createElement('div');
    wrap.className = 'fi-deep';
    wrap.innerHTML = '<div class="fi-deep-card">Loading…</div>';
    document.body.appendChild(wrap);
    const close = () => wrap.remove();
    wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
    try {
      const r = await fetch('/api/items?limit=200');
      const list = await r.json();
      const item = (Array.isArray(list) ? list : []).find(x => x.id === id);
      if (!item) { wrap.querySelector('.fi-deep-card').innerHTML = '<p>This report is no longer available.</p>'; return; }
      const contact = item.contactEmail ? '<a href="mailto:' + item.contactEmail + '">' + t.contact + '</a>' : item.contactPhone ? '<a href="tel:' + item.contactPhone + '">' + t.contact + '</a>' : (item.hasContact ? '<p style="opacity:.7">' + t.signIn + '</p>' : '');
      wrap.querySelector('.fi-deep-card').innerHTML =
        '<span class="fi-kicker">' + t.kind[item.type === 'found' ? 'found' : 'lost'] + '</span>' +
        '<h2>' + esc(item.title) + '</h2>' +
        '<p>' + esc(item.location) + ' · ' + esc(item.date || '') + '</p>' +
        (item.image ? '<img src="' + item.image + '" alt="">' : '') +
        (item.description ? '<p>' + esc(item.description) + '</p>' : '') +
        '<div class="fi-row">' + contact + '<button type="button" data-close>' + t.all + '</button></div>';
      const btn = wrap.querySelector('[data-close]');
      if (btn) btn.addEventListener('click', () => { close(); });
    } catch (e) {
      wrap.querySelector('.fi-deep-card').innerHTML = '<p>This report could not be loaded.</p>';
    }
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function start() {
    watch();
    deepLink();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
