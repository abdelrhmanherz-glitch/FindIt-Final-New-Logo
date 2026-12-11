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
    '#nav [data-page="dashboard"],#nav [data-page="my"],#nav [data-page="ai"],#nav [data-page="insights"],#nav a[href="/profile.html"]{display:none!important}',
    '.hero.hero-photo:after{color:#ffffff12}',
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
    wrap.innerHTML =
      '<button class="icon-btn profile-btn" type="button" aria-haspopup="true" aria-expanded="false" aria-label="Profile menu">&#9786;</button>' +
      '<div class="profile-drop" hidden>' +
        '<a class="profile-item" href="/profile.html"></a>' +
        '<button class="profile-item" type="button" data-nav="dashboard"></button>' +
        '<button class="profile-item" type="button" data-nav="my"></button>' +
        '<button class="profile-item" type="button" data-nav="feedback"></button>' +
        '<button class="profile-item" type="button" data-nav="support"></button>' +
      '</div>';
    var auth = actions.querySelector('#authBtn');
    if (auth) actions.insertBefore(wrap, auth);
    else actions.appendChild(wrap);
    var btn = wrap.querySelector('.profile-btn');
    var drop = wrap.querySelector('.profile-drop');
    function close() { drop.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      drop.hidden = !drop.hidden;
      btn.setAttribute('aria-expanded', drop.hidden ? 'false' : 'true');
    });
    document.addEventListener('click', function () { if (!drop.hidden) close(); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') close(); });
    drop.addEventListener('click', function (e) {
      var item = e.target.closest('[data-nav]');
      if (!item) return;
      go(item.getAttribute('data-nav'));
      close();
    });
    labelMenu();
  }

  function labelMenu() {
    var drop = document.querySelector('.profile-drop');
    if (!drop) return;
    var names = {
      dashboard: t('navDashboard', 'My dashboard'),
      my: t('myreports', 'My reports'),
      feedback: t('navFeedback', 'Community feedback'),
      support: t('navSupport', 'Customer service')
    };
    drop.querySelectorAll('[data-nav]').forEach(function (b) {
      var text = names[b.getAttribute('data-nav')] || '';
      if (b.textContent !== text) b.textContent = text;
    });
    var first = drop.querySelector('a');
    var profileText = lang() === 'tr' ? 'Profil' : 'Profile';
    if (first && first.textContent !== profileText) first.textContent = profileText;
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

  function tick() {
    injectStyle();
    buildMenu();
    labelMenu();
    wireStats();
    markHero();
    placeStats();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();

  function start() {
    tick();
    checkPhoto();
    setInterval(tick, 700);
  }
})();
