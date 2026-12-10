// public/js/saved-searches.js : saved searches on the ads page.
// A signed-in student saves what they are looking for (item name, colour, place,
// category), sees the list, and deletes a search. New ads that fit send them a
// notification and an email (see server/savedSearches.js).
(() => {
  'use strict';

  const isTR = () => (localStorage.getItem('fi-lang') || 'en') === 'tr';
  const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];
  const CAT_TR = { Electronics: 'Elektronik', Accessories: 'Aksesuar', Keys: 'Anahtar', Bags: 'Çanta', Documents: 'Belge', Other: 'Diğer' };

  const TEXT = {
    en: {
      title: 'Saved searches',
      hint: 'Save what you are looking for. We email you when a new ad fits.',
      name: 'Item name',
      colour: 'Colour',
      place: 'Place',
      category: 'Any category',
      save: 'Save search',
      saveCurrent: 'Save this search',
      empty: 'No saved searches yet.',
      signin: 'Sign in to save searches and get an email when a matching ad is posted.',
      of: 'of',
      remove: 'Delete',
      saved: 'Saved. We will email you when a matching ad is posted.',
      deleted: 'Deleted.',
      full: 'You can save up to',
      limit: 'searches.'
    },
    tr: {
      title: 'Kayıtlı aramalar',
      hint: 'Aradığınızı kaydedin. Yeni bir ilan uyduğunda e-posta göndeririz.',
      name: 'Eşya adı',
      colour: 'Renk',
      place: 'Konum',
      category: 'Tüm kategoriler',
      save: 'Aramayı kaydet',
      saveCurrent: 'Bu aramayı kaydet',
      empty: 'Henüz kayıtlı arama yok.',
      signin: 'Arama kaydetmek ve uyan bir ilan yayınlandığında e-posta almak için giriş yapın.',
      of: '/',
      remove: 'Sil',
      saved: 'Kaydedildi. Uyan bir ilan yayınlandığında e-posta göndereceğiz.',
      deleted: 'Silindi.',
      full: 'En fazla',
      limit: 'arama kaydedebilirsiniz.'
    }
  };

  const t = () => TEXT[isTR() ? 'tr' : 'en'];
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const token = () => sessionStorage.getItem('fi-token') || '';

  let searches = [];
  let max = 10;
  let loaded = false;
  let busy = false;

  function style() {
    if (document.getElementById('fi-ss-style')) return;
    const st = document.createElement('style');
    st.id = 'fi-ss-style';
    st.textContent = [
      '.ss-wrap{margin:26px 0 8px;padding:20px;border:1px solid var(--border);border-radius:18px;background:var(--panel)}',
      '.ss-head{display:flex;justify-content:space-between;align-items:baseline;gap:12px;margin-bottom:4px}',
      '.ss-head h3{margin:0;font:700 18px "Space Grotesk",sans-serif;color:var(--text)}',
      '.ss-count{color:var(--muted);font-size:12px}',
      '.ss-hint{color:var(--muted);font-size:12.5px;margin:0 0 14px}',
      '.ss-form{display:grid;grid-template-columns:1.4fr .8fr 1fr .9fr auto;gap:10px;align-items:center}',
      '.ss-form input,.ss-form select{background:var(--panel2);border:1px solid var(--border);color:var(--text);padding:11px 12px;border-radius:11px;min-width:0;font:inherit}',
      '.ss-msg{font-size:13px;margin:10px 0 0;font-weight:700}',
      '.ss-msg.ok{color:#1f9d6b}.ss-msg.err{color:#e0556a}',
      '.ss-list{margin-top:14px;display:flex;flex-direction:column;gap:8px}',
      '.ss-row{display:flex;justify-content:space-between;align-items:center;gap:12px;padding:10px 12px;border-radius:11px;background:var(--panel2);font-size:13.5px}',
      '.ss-row b{color:var(--text)}.ss-row span{color:var(--muted)}',
      '.ss-del{background:transparent;border:1px solid var(--border);color:var(--muted);border-radius:9px;padding:6px 10px;font-size:12px;cursor:pointer}',
      '.ss-del:hover{color:#e0556a;border-color:#e0556a}',
      '@media(max-width:820px){.ss-form{grid-template-columns:1fr 1fr}.ss-form button{grid-column:1/-1}}',
      '@media(max-width:520px){.ss-form{grid-template-columns:1fr}}'
    ].join('');
    document.head.appendChild(st);
  }

  function row(search) {
    const bits = [search.colour, search.place, search.category].filter(Boolean);
    return '<div class="ss-row" data-id="' + esc(search.id) + '"><div><b>' + esc(search.name || (isTR() ? 'Arama' : 'Search')) + '</b>' +
      (bits.length ? ' <span>' + esc(bits.join(' · ')) + '</span>' : '') + '</div>' +
      '<button type="button" class="ss-del" data-del="' + esc(search.id) + '">' + esc(t().remove) + '</button></div>';
  }

  function panelHTML() {
    const T = t();
    const cats = CATEGORIES.map(c => '<option value="' + c + '">' + esc(isTR() ? CAT_TR[c] : c) + '</option>').join('');
    const signedIn = Boolean(token());
    const form = signedIn ? (
      '<form class="ss-form" id="ssForm" autocomplete="off">' +
        '<input name="name" maxlength="60" placeholder="' + esc(T.name) + '">' +
        '<input name="colour" maxlength="30" placeholder="' + esc(T.colour) + '">' +
        '<input name="place" maxlength="60" placeholder="' + esc(T.place) + '">' +
        '<select name="category"><option value="">' + esc(T.category) + '</option>' + cats + '</select>' +
        '<button class="btn" type="submit">' + esc(T.save) + '</button>' +
      '</form>'
    ) : '<p class="ss-hint">' + esc(T.signin) + '</p>';
    return '<div class="ss-wrap" id="fiSaved">' +
      '<div class="ss-head"><h3>' + esc(T.title) + '</h3><span class="ss-count" id="ssCount"></span></div>' +
      (signedIn ? '<p class="ss-hint">' + esc(T.hint) + '</p>' : '') +
      form +
      '<p class="ss-msg" id="ssMsg" hidden></p>' +
      '<div class="ss-list" id="ssList"></div>' +
    '</div>';
  }

  function paint() {
    const list = document.getElementById('ssList');
    const count = document.getElementById('ssCount');
    if (!list) return;
    const T = t();
    if (!token()) {
      if (count) count.textContent = '';
      list.innerHTML = '';
      return;
    }
    if (count) count.textContent = searches.length + ' ' + T.of + ' ' + max;
    list.innerHTML = searches.length
      ? searches.map(row).join('')
      : '<p class="ss-hint" style="margin:0">' + esc(T.empty) + '</p>';
  }

  function say(text, ok) {
    const box = document.getElementById('ssMsg');
    if (!box) return;
    box.hidden = false;
    box.textContent = text;
    box.className = 'ss-msg ' + (ok ? 'ok' : 'err');
  }

  async function api(path, options) {
    const res = await fetch('/api' + path, Object.assign({}, options, {
      headers: Object.assign({ 'Content-Type': 'application/json' }, token() ? { Authorization: 'Bearer ' + token() } : {})
    }));
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error((isTR() && data.error_tr) || data.error || 'Request failed');
    return data;
  }

  async function load(force) {
    if (!token()) { searches = []; paint(); return; }
    if (loaded && !force) { paint(); return; }
    try {
      const data = await api('/saved-searches');
      searches = data.searches || [];
      max = data.max || 10;
      loaded = true;
    } catch (e) { /* stay quiet: the panel still renders */ }
    paint();
  }

  // The "Save this search" button that sits next to the ads search box.
  function addShortcut() {
    const box = document.getElementById('search');
    if (!box || document.getElementById('ssShortcut')) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'ssShortcut';
    b.className = 'btn ghost';
    b.textContent = t().saveCurrent;
    b.style.marginLeft = '8px';
    b.addEventListener('click', () => {
      const form = document.getElementById('ssForm');
      if (!form) { location.hash = ''; return; }
      const name = box.value.trim();
      if (name) form.name.value = name;
      form.name.focus();
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
    });
    box.insertAdjacentElement('afterend', b);
  }

  function mount() {
    const results = document.getElementById('results');
    if (!results || !results.parentNode) return;
    style();
    if (!document.getElementById('fiSaved')) {
      results.insertAdjacentHTML('beforebegin', panelHTML());
      bind();
      load(false);
    }
    addShortcut();
  }

  function bind() {
    const form = document.getElementById('ssForm');
    if (form) {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        if (busy) return;
        const data = new FormData(form);
        const payload = {
          name: String(data.get('name') || '').trim(),
          colour: String(data.get('colour') || '').trim(),
          place: String(data.get('place') || '').trim(),
          category: String(data.get('category') || '')
        };
        if (!payload.name && !payload.colour && !payload.place && !payload.category) {
          say(isTR() ? 'Bir eşya adı, renk, konum veya kategori ekleyin' : 'Add an item name, a colour, a place or a category', false);
          return;
        }
        busy = true;
        try {
          const created = await api('/saved-searches', { method: 'POST', body: JSON.stringify(payload) });
          searches = [created].concat(searches);
          form.reset();
          say(t().saved, true);
          paint();
        } catch (err) { say(err.message, false); }
        busy = false;
      });
    }
    document.addEventListener('click', async (e) => {
      const btn = e.target.closest('[data-del]');
      if (!btn) return;
      const id = btn.getAttribute('data-del');
      btn.disabled = true;
      try {
        await api('/saved-searches/' + encodeURIComponent(id), { method: 'DELETE' });
        searches = searches.filter(s => s.id !== id);
        say(t().deleted, true);
        paint();
      } catch (err) { say(err.message, false); btn.disabled = false; }
    });
  }

  // The ads page is re-rendered by the app, so keep watching for it.
  function watch() {
    mount();
    const observer = new MutationObserver(() => {
      if (!document.getElementById('fiSaved') || !document.getElementById('ssShortcut')) mount();
    });
    observer.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', watch);
  else watch();
})();
