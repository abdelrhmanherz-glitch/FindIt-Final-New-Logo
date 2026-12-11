// FindIt UI polish: header profile menu, clickable stat cards, hover states,
// and the campus photo behind the home hero.
// Loaded after app.js, so it only decorates what app.js renders and never
// replaces its behaviour. Styles are injected here so the page needs one new
// file, not a stylesheet link plus a script.
(function () {
  'use strict';

  var STYLE = [
    // Hover states: lift or colour shift only, nothing that changes the layout.
    '.stat{cursor:pointer;transition:transform .18s ease,box-shadow .18s ease,border-color .18s ease}',
    '.stat:hover,.stat:focus-visible{transform:translateY(-3px);border-color:#4f8f92;box-shadow:0 16px 34px #00000038;outline:none}',
    '.item-card{transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease}',
    '.item-card:hover{transform:translateY(-4px);border-color:#5fd6c6;box-shadow:0 18px 38px #00000042}',
    '.nav{transition:background .18s ease,color .18s ease,transform .18s ease}',
    '.nav:hover{transform:translateX(2px)}',
    '.pill,.icon-btn,.profile,.admin-link,.chat-launcher{transition:transform .18s ease,border-color .18s ease,box-shadow .18s ease,filter .18s ease}',
    '.pill:hover,.icon-btn:hover{transform:translateY(-1px);border-color:#4f8f92;box-shadow:0 8px 18px #00000030}',
    '.admin-link:hover{transform:translateY(-1px);border-color:#6f7dc0}',
    '.btn:hover{box-shadow:0 10px 24px #00000033}',
    '.text-link:hover{text-decoration:underline}',
    // Profile menu in the header.
    '.profile-menu{position:relative;display:flex}',
    '.profile-btn{font-size:19px;line-height:1;display:grid;place-items:center}',
    '.profile-drop{position:absolute;right:0;top:calc(100% + 8px);min-width:215px;background:var(--panel);border:1px solid var(--border);border-radius:14px;padding:8px;box-shadow:var(--shadow);z-index:70;display:flex;flex-direction:column;gap:2px}',
    '.profile-drop[hidden]{display:none}',
    '.profile-item{display:block;width:100%;text-align:left;background:transparent;border:0;color:var(--text);padding:10px 12px;border-radius:10px;font:inherit;font-weight:600;cursor:pointer;text-decoration:none}',
    '.profile-item:hover,.profile-item:focus-visible{background:var(--panel2);color:var(--aqua);outline:none}',
    // The home hero photo, behind a dark overlay so the text stays readable.
    '.hero.hero-photo{background-image:linear-gradient(95deg,rgba(5,9,18,.92) 0%,rgba(5,9,18,.80) 44%,rgba(5,9,18,.46) 100%),url("/assets/hero-campus.jpg");background-size:cover;background-position:center 45%;background-repeat:no-repeat}',
    '#nav [data-page="dashboard"],#nav [data-page="my"],#nav [data-page="ai"],#nav [data-page="insights"],#nav [data-page="support"],#nav a[href="/profile.html"]{display:none!important}',
    '.hero.hero-photo:after{color:#ffffff12}',
    '.home-cats{margin:18px 0 6px;padding:16px 18px;border:1px solid var(--border);border-radius:16px;background:var(--panel)}',
    '.home-cats-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:10px;margin-bottom:10px}',
    '.home-cats-head strong{font-size:15px}',
    '.home-cats-head span{font-size:13px;opacity:.7}',
    '.home-cats-row{display:flex;flex-wrap:wrap;gap:8px}',
    '.home-cats .cat-chip{background:transparent;border:1px solid var(--border);color:inherit;padding:9px 14px;border-radius:999px;font-size:14px;cursor:pointer}',
    '.home-cats .cat-chip:hover{border-color:var(--aqua);color:var(--aqua)}',
    '@media(max-width:760px){.hero.hero-photo{padding-bottom:18%;background-image:linear-gradient(165deg,rgba(5,9,18,.94) 0%,rgba(5,9,18,.86) 40%,rgba(5,9,18,.55) 68%,rgba(5,9,18,.22) 100%),url("/assets/hero-campus.jpg");background-size:100% 100%,cover;background-position:center center,25% 45%;background-repeat:no-repeat,no-repeat}}',
  ].join('');

  function injectStyle() {
    if (document.getElementById('fi-ui-polish')) return;
    var style = document.createElement('style');
    style.id = 'fi-ui-polish';
    style.textContent = STYLE;
    document.head.appendChild(style);
  }

  function lang() {
    try { return localStorage.getItem('fi-lang') || 'en'; } catch (e) { return 'en'; }
  }

  function t(key, fallback) {
    var dict = window.I18N && window.I18N[lang()];
    return (dict && dict[key]) || fallback;
  }

  function go(page) {
    var button = document.querySelector('[data-page="' + page + '"]');
    if (button) { button.click(); return true; }
    return false;
  }

  // ---- profile menu in the header ---------------------------------------
  function buildMenu() {
    if (document.querySelector('.profile-menu')) return;
    var actions = document.querySelector('.top-actions');
    if (!actions) return;
    var wrap = document.createElement('div');
    wrap.className = 'profile-menu';
    var a = document.createElement('a');
    a.className = 'icon-btn profile-btn';
    a.href = '/profile.html';
    a.innerHTML = '&#9786;';
    a.style.textDecoration = 'none';
    wrap.appendChild(a);
    var auth = actions.querySelector('#authBtn');
    if (auth) actions.insertBefore(wrap, auth);
    else actions.appendChild(wrap);
    labelMenu();
  }

  function labelMenu() {
    var btn = document.querySelector('.profile-btn');
    if (!btn) return;
    var text = lang() === 'tr' ? 'Profil' : 'Profile';
    if (btn.getAttribute('aria-label') !== text) { btn.setAttribute('aria-label', text); btn.title = text; }
  }

  // ---- the four stat cards open the list with that filter ----------------
  var STAT_FILTERS = ['all', 'lost', 'found', 'resolved'];

  function wireStats() {
    var cards = document.querySelectorAll('.stats .stat');
    Array.prototype.forEach.call(cards, function (card, i) {
      if (card.dataset.fiStat === '1') return;
      card.dataset.fiStat = '1';
      card.setAttribute('role', 'button');
      card.setAttribute('tabindex', '0');
      card.addEventListener('click', function () { statGo(i); });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); statGo(i); }
      });
    });
  }

  function statGo(index) {
    var want = STAT_FILTERS[index] || 'all';
    go('explore');
    setTimeout(function () {
      var select = document.getElementById('typeFilter');
      if (want === 'resolved') {
        if (select) { select.value = 'all'; select.dispatchEvent(new Event('change', { bubbles: true })); }
        setTimeout(onlyResolved, 80);
        return;
      }
      if (select) { select.value = want; select.dispatchEvent(new Event('change', { bubbles: true })); }
    }, 80);
  }

  // The list's type filter has no "resolved" option, so the resolved card hides
  // the open items after the list renders. Changing a filter afterwards brings
  // the normal list back, which is what the filter controls themselves say.
  function onlyResolved() {
    var cards = document.querySelectorAll('#content .item-card');
    var shown = 0;
    Array.prototype.forEach.call(cards, function (card) {
      var tag = card.querySelector('.tag');
      var resolved = !!(tag && tag.classList.contains('resolved'));
      card.style.display = resolved ? '' : 'none';
      if (resolved) shown++;
    });
    var count = document.querySelector('#content .section-head p');
    if (count) {
      var parts = String(count.textContent || '').split(' ');
      count.textContent = shown + (parts.length > 1 ? ' ' + parts.slice(1).join(' ') : '');
    }
  }

  // ---- the campus photo behind the home hero ----------------------------
  var photoOk = false;

  function checkPhoto() {
    var img = new Image();
    img.onload = function () { photoOk = true; markHero(); };
    img.onerror = function () { photoOk = false; };
    img.src = '/assets/hero-campus.jpg';
  }

  function markHero() {
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    var hero = document.querySelector('#content .hero');
    if (!hero) return;
    var wanted = page === 'home' && photoOk;
    if (wanted && !hero.classList.contains('hero-photo')) hero.classList.add('hero-photo');
    if (!wanted && hero.classList.contains('hero-photo')) hero.classList.remove('hero-photo');
  }

  // ---- the category list on the Overview page ---------------------------
  var CATS = [['Electronics','\ud83c\udfa7'],['Accessories','\ud83e\udde2'],['Keys','\ud83d\udd11'],['Bags','\ud83c\udf92'],['Documents','\ud83d\udcc4'],['Other','\ud83d\udce6']];

  function wireCats() {
    var content = document.getElementById('content');
    if (!content) return;
    var hero = content.querySelector('.hero');
    var existing = document.getElementById('homeCats');
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    if (!hero || page !== 'home') { if (existing) existing.remove(); return; }
    if (existing) {
      if (hero.nextElementSibling !== existing) hero.parentNode.insertBefore(existing, hero.nextSibling);
      return;
    }
    var tr = lang() === 'tr';
    var wrap = document.createElement('div');
    wrap.id = 'homeCats';
    wrap.className = 'home-cats';
    var head = document.createElement('div');
    head.className = 'home-cats-head';
    head.innerHTML = '<strong>' + (tr ? 'Kategoriler' : 'Categories') + '</strong><span>' + (tr ? 'Kaybetti\u011fin ya da buldu\u011fun t\u00fcr\u00fc se\u00e7' : 'Pick the kind of item you lost or found') + '</span>';
    var row = document.createElement('div');
    row.className = 'home-cats-row';
    CATS.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'cat-chip';
      b.setAttribute('data-cat', c[0]);
      b.textContent = c[1] + ' ' + c[0];
      row.appendChild(b);
    });
    wrap.appendChild(head);
    wrap.appendChild(row);
    hero.parentNode.insertBefore(wrap, hero.nextSibling);
    row.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.cat-chip') : null;
      if (!b) return;
      var cat = b.getAttribute('data-cat');
      go('explore');
      setTimeout(function () {
        var sel = document.getElementById('categoryFilter');
        if (sel) { sel.value = cat; sel.dispatchEvent(new Event('change', { bubbles: true })); }
      }, 140);
    });
  }

  // ---- home order: hero, categories, listings, stats, feedback ----------
  function orderHome() {
    var content = document.getElementById('content');
    if (!content) return;
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    if (page !== 'home') return;
    var stats = content.querySelector(':scope > .stats');
    if (!stats) return;
    var heads = content.querySelectorAll(':scope > .section-head');
    var target = null;
    for (var i = 0; i < heads.length; i++) {
      if (/COMMUNITY FEEDBACK/i.test(heads[i].textContent || '')) { target = heads[i]; break; }
    }
    if (!target) return;
    if (stats.nextElementSibling !== target) content.insertBefore(stats, target);
  }

  function tick() {
    injectStyle();
    buildMenu();
    labelMenu();
    wireStats();
    markHero();
    wireCats();
    orderHome();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  function start() {
    tick();
    checkPhoto();
    setInterval(tick, 700);
  }
})();
