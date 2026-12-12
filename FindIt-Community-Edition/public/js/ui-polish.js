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
    '.hero.hero-photo{background-image:none;background-color:#0b1220}',
    '.hero.hero-photo:before{content:"";position:absolute;inset:0;z-index:1;pointer-events:none;background:linear-gradient(95deg,rgba(5,9,18,.92) 0%,rgba(5,9,18,.80) 44%,rgba(5,9,18,.46) 100%)}',
    '.fi-hero-slides{position:absolute;inset:0;z-index:0;overflow:hidden}',
    '.fi-hero-slide{position:absolute;inset:0;background-position:center 45%;background-size:cover;background-repeat:no-repeat;opacity:0;transition:opacity 1.2s ease}',
    '.fi-hero-slide.on{opacity:1}',
    '@media(prefers-reduced-motion:reduce){.fi-hero-slide{transition:none}}',
    '#nav [data-page="dashboard"],#nav [data-page="my"],#nav [data-page="ai"],#nav [data-page="insights"],#nav a[href="/profile.html"]{display:none!important}',
    '.hero.hero-photo:after{color:#ffffff12}',
    '.hero:after{content:none !important}',
    '.fi-wm{position:fixed;inset:0;z-index:0;background:url("/assets/hitit-mark.svg") no-repeat;background-size:min(95vw,1150px);background-position:center center;opacity:.05;pointer-events:none}',
    'header,.main-shell,#content,footer{position:relative;z-index:1}',
    '@media(max-width:760px){.fi-wm{display:none}}',
    '.brand .brand-icon{transition:transform .3s cubic-bezier(.34,1.56,.64,1)}',
    '.brand:hover .brand-icon,.brand:focus-visible .brand-icon{transform:scale(1.14) rotate(-5deg)}',
    '@media(hover:none){.brand:hover .brand-icon,.brand:focus-visible .brand-icon{transform:none}}',
    '@media(max-width:760px){.hero.hero-photo{padding-bottom:18%}.hero.hero-photo:before{background:linear-gradient(165deg,rgba(5,9,18,.94) 0%,rgba(5,9,18,.86) 40%,rgba(5,9,18,.55) 68%,rgba(5,9,18,.22) 100%)}.fi-hero-slide{background-position:25% 45%}}',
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

  // Campus photos behind the home hero. Add a path here and it joins the
  // rotation; the first one shows immediately.
  var HERO_PHOTOS = ['/assets/hero-campus.jpg', '/assets/2-hero-sungurlu.jpg', '/assets/1-hero-gate-aerial.jpg', '/assets/2-hero-faculty-lawn.jpg'];
  var heroTimer = null;

  function reducedMotion() {
    try { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return false; }
  }

  function stopHero() {
    if (heroTimer) { clearInterval(heroTimer); heroTimer = null; }
  }

  function markHero() {
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    var hero = document.querySelector('#content .hero');
    if (!hero) { stopHero(); return; }
    var wanted = page === 'home' && photoOk;
    if (!wanted) {
      if (hero.classList.contains('hero-photo')) hero.classList.remove('hero-photo');
      stopHero();
      return;
    }
    if (!hero.classList.contains('hero-photo')) hero.classList.add('hero-photo');
    slides(hero);
  }

  // One absolutely positioned layer per photo, so a photo of any size sits in the
  // same box and the page never shifts. Crossfades every couple of seconds; with
  // reduced motion, or a single photo, it just shows the first one.
  function slides(hero) {
    var box = hero.querySelector('.fi-hero-slides');
    if (box && box.getAttribute('data-n') === String(HERO_PHOTOS.length)) return;
    stopHero();
    if (box) box.remove();
    box = document.createElement('div');
    box.className = 'fi-hero-slides';
    box.setAttribute('data-n', String(HERO_PHOTOS.length));
    box.setAttribute('aria-hidden', 'true');
    HERO_PHOTOS.forEach(function (src, i) {
      var d = document.createElement('div');
      d.className = 'fi-hero-slide' + (i === 0 ? ' on' : '');
      d.style.backgroundImage = 'url("' + src + '")';
      box.appendChild(d);
      if (i > 0) { var pre = new Image(); pre.src = src; }
    });
    hero.insertBefore(box, hero.firstChild);
    if (HERO_PHOTOS.length < 2 || reducedMotion()) return;
    var all = box.querySelectorAll('.fi-hero-slide');
    var i = 0;
    heroTimer = setInterval(function () {
      if (!document.body.contains(hero)) { stopHero(); return; }
      all[i].classList.remove('on');
      i = (i + 1) % all.length;
      all[i].classList.add('on');
    }, 2600);
  }

  // ---- the four stat cards sit above the listings ----------------------
  function placeStats() {
    var content = document.getElementById('content');
    if (!content) return;
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    if (page !== 'home') return;
    var stats = content.querySelector(':scope > .stats');
    if (!stats) return;
    var first = null;
    var kids = content.children;
    for (var i = 0; i < kids.length; i++) {
      if (kids[i].classList && kids[i].classList.contains('section-head')) { first = kids[i]; break; }
    }
    if (!first) return;
    if (stats.nextElementSibling !== first) content.insertBefore(stats, first);
  }

  // ---- Insights material at the bottom of the home page ---------------
  var CAT_EMOJI = { Electronics: '\ud83c\udfa7', Accessories: '\ud83e\udde2', Keys: '\ud83d\udd11', Bags: '\ud83c\udf92', Documents: '\ud83d\udcc4', Other: '\ud83d\udce6' };
  var insightData = null, insightDrawn = '';

  function esc2(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function ensureInsightData() {
    if (insightData) return;
    insightData = { items: [], stats: {} };
    fetch('/api/items?limit=500').then(function (r) { return r.json(); }).then(function (a) {
      insightData.items = Array.isArray(a) ? a : []; drawInsights();
    }).catch(function () {});
    fetch('/api/stats').then(function (r) { return r.json(); }).then(function (s) {
      insightData.stats = s || {}; drawInsights();
    }).catch(function () {});
  }

  function drawInsights() {
    var content = document.getElementById('content');
    if (!content || !insightData) return;
    var page = 'home';
    try { page = localStorage.getItem('fi-page') || 'home'; } catch (e) { page = 'home'; }
    var box = document.getElementById('homeInsights');
    if (page !== 'home') { if (box) box.remove(); return; }
    var d = insightData;
    var keys = Object.keys(CAT_EMOJI);
    var counts = keys.map(function (k) { return { k: k, n: d.items.filter(function (x) { return x.category === k; }).length }; });
    var acts = d.stats.activity || [];
    var sig = JSON.stringify([counts, acts.length, lang(), acts.map(function (x) { return x.points || 0; }).join(',')]);
    if (sig === insightDrawn && box && box.parentNode === content) {
      if (content.lastElementChild !== box) content.appendChild(box);
      return;
    }
    var max = Math.max.apply(null, [1].concat(counts.map(function (x) { return x.n; })));
    var tr = lang() === 'tr';
    var bars = counts.map(function (x) {
      return '<div class="bar-row"><div class="bar-label"><span>' + CAT_EMOJI[x.k] + ' ' + x.k + '</span><b>' + x.n + '</b></div><div class="bar"><span style="width:' + (x.n / max * 100) + '%"></span></div></div>';
    }).join('');
    var act = acts.length ? acts.map(function (x) {
      return '<div class="activity-row"><div class="activity-dot"></div><div><strong>' + esc2(x.user) + ' \u00b7 ' + esc2(x.action) + (x.points && x.earned ? '<span class="p-points">\u2b50 ' + x.points + '</span>' : '') + '</strong><small>' + esc2(x.detail) + '</small></div></div>';
    }).join('') : '<p class="muted">' + (tr ? 'Hen\u00fcz etkinlik yok' : 'No activity yet') + '</p>';
    if (!box) {
      box = document.createElement('div');
      box.id = 'homeInsights';
      box.className = 'home-insights';
    }
    box.innerHTML = '<div class="section-head"><div><div class="eyebrow">\u2726 LIVE ANALYTICS</div><h2>' + (tr ? 'Kamp\u00fcs i\u00e7g\u00f6r\u00fcs\u00fc' : 'Campus insights') + '</h2></div></div>' +
      '<div class="two-col"><div class="panel"><h3>' + (tr ? 'Kategori da\u011f\u0131l\u0131m\u0131' : 'Category breakdown') + '</h3>' + bars + '</div>' +
      '<div class="panel"><h3>' + (tr ? 'Son etkinlik' : 'Recent activity') + '</h3>' + act + '</div></div>';
    content.appendChild(box);
    insightDrawn = sig;
  }

  function watermark() {
    var host = document.body;
    var wm = document.querySelector('.fi-wm');
    if (!wm) { wm = document.createElement('div'); wm.className = 'fi-wm'; wm.setAttribute('aria-hidden', 'true'); }
    if (wm.parentNode !== host) host.appendChild(wm);
  }

  function palette() {
    var pal = '';
    try { pal = new URLSearchParams(location.search).get('palette') || ''; } catch (e) { pal = ''; }
    if (!/^p[123][ld]$/.test(pal)) return;
    var root = document.documentElement;
    if (root.className !== 'pal-' + pal) root.className = 'pal-' + pal;
  }

  function tick() {
    injectStyle();
    palette();
    watermark();
    buildMenu();
    labelMenu();
    wireStats();
    markHero();
    placeStats();
    ensureInsightData();
    drawInsights();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  function start() {
    tick();
    checkPhoto();
    setInterval(tick, 700);
  }
})();
