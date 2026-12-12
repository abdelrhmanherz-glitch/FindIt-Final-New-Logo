// public/js/dictate.js : the big microphone under "New chat".
// Hold it and speak; the words land in the message box while he talks.
// Release stops the listening and leaves the text in the box so he can fix a word
// before he taps send. Nothing is sent from here.
(function () {
  'use strict';

  function siteLang() { return localStorage.getItem('fi-lang') || 'en'; }
  function isTr() { return siteLang() === 'tr'; }
  function langTag() {
    var l = siteLang();
    if (l === 'tr') return 'tr-TR';
    if (l === 'ar') return 'ar-EG';
    return 'en-US';
  }
  var T = {
    hold: { en: 'Hold to speak', tr: 'Bas\u0131l\u0131 tut ve konu\u015f' },
    live: { en: 'Listening\u2026 let go when you are done', tr: 'Dinliyorum\u2026 bitince b\u0131rak' },
    denied: {
      en: 'The microphone is blocked. Allow the microphone for this site in your browser, then hold the button again.',
      tr: 'Mikrofon engellendi. Taray\u0131c\u0131 ayarlar\u0131ndan bu siteye mikrofon izni verin, sonra d\u00fc\u011fmeye tekrar bas\u0131l\u0131 tutun.'
    },
    noDevice: {
      en: 'No microphone was found. Plug one in or check the phone, then hold the button again.',
      tr: 'Mikrofon bulunamad\u0131. Bir mikrofon ba\u011flay\u0131n veya telefonu kontrol edin, sonra d\u00fc\u011fmeye tekrar bas\u0131l\u0131 tutun.'
    },
    unsupported: {
      en: 'This browser cannot turn speech into text. Type your message instead.',
      tr: 'Bu taray\u0131c\u0131 konu\u015fmay\u0131 yaz\u0131ya \u00e7eviremiyor. Mesaj\u0131n\u0131 yazarak g\u00f6nder.'
    },
    quiet: {
      en: 'I did not hear anything. Hold the button, wait for it to turn red, then speak.',
      tr: 'Ses duyulmad\u0131. D\u00fc\u011fmeye bas\u0131l\u0131 tut, k\u0131rm\u0131z\u0131 olunca konu\u015f.'
    },
    net: {
      en: 'The speech service could not be reached. Check the connection and try again.',
      tr: 'Konu\u015fma servisine ula\u015f\u0131lamad\u0131. Ba\u011flant\u0131y\u0131 kontrol edip tekrar dene.'
    },
    listening: { en: 'Listening\u2026', tr: 'Dinliyorum\u2026' }
  };
  function t(key) { var row = T[key] || {}; return row[isTr() ? 'tr' : 'en'] || ''; }

  var btn = null, labelEl = null, statusEl = null;
  var holding = false, released = false, rec = null;
  var prefix = '', accFinal = '', instFinal = '', instInterim = '', heardAny = false;
  var clearTimer = null;

  function box() {
    return document.getElementById('aiInput') ||
      document.querySelector('#chatWindow form input[type="text"], #chatWindow form input:not([type])');
  }

  function style() {
    if (document.getElementById('dictStyle')) return;
    var s = document.createElement('style');
    s.id = 'dictStyle';
    s.textContent =
      '#chatWindow .chat-header strong,#chatWindow .chat-header small{display:none!important}' +
      '#chatWindow .panel-mic,#chatWindow form .panel-mic,form .panel-mic,#chatWindow .mode-btn,#chatWindow .wake,#chatWindow .wake-hint{display:none!important}' +
      '#dictBar{order:4;flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 12px 22px}' +
      '#dictMic{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;max-width:340px;' +
      'padding:13px 18px;border:0;border-radius:14px;background:linear-gradient(135deg,#7465f5,#12b7ba);' +
      'color:#fff;font:inherit;font-weight:800;font-size:15px;line-height:1.2;cursor:pointer;' +
      'box-shadow:0 10px 26px #16193e70;touch-action:none;user-select:none;-webkit-user-select:none;-webkit-tap-highlight-color:transparent}' +
      '#dictMic .dict-glyph{font-size:21px;line-height:1}' +
      '#dictMic:active,#dictMic.live{background:linear-gradient(135deg,#dc2626,#f97316);animation:dictPulse 1.1s ease-in-out infinite}' +
      '@keyframes dictPulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.5)}50%{box-shadow:0 0 0 14px rgba(220,38,38,0)}}' +
      '#dictStatus{margin:0;padding:0 6px 6px;font-size:11px;line-height:1.4;text-align:center;color:#ffd9d0;max-width:340px;overflow-wrap:anywhere}' +'@media(max-width:640px){body.fi-chat-open #chatLauncher,body.fi-chat-open #fi-bell{display:none!important}}' +
      '#dictStatus:empty{display:none}';
    document.head.appendChild(s);
  }

  function say(msg, isError) {
    if (!statusEl) return;
    if (clearTimer) { clearTimeout(clearTimer); clearTimer = null; }
    statusEl.textContent = msg || '';
    if (msg && !isError) {
      clearTimer = setTimeout(function () { statusEl.textContent = ''; }, 4000);
    }
  }

  function relabel() {
    if (!btn) return;
    labelEl.textContent = holding ? t('listening') : t('hold');
    btn.setAttribute('aria-label', t('hold'));
    btn.setAttribute('title', t('hold'));
  }

  function paint() {
    var field = box();
    if (!field) return;
    var spoken = (accFinal + ' ' + instFinal + ' ' + instInterim).replace(/\s+/g, ' ').trim();
    field.value = [prefix.trim(), spoken].filter(Boolean).join(' ');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function finish(msg, isError) {
    holding = false;
    if (rec) { try { rec.onend = null; rec.onresult = null; rec.onerror = null; rec.stop(); } catch (e) { /* already stopped */ } }
    rec = null;
    if (btn) btn.classList.remove('live');
    relabel();
    if (msg) say(msg, isError);
  }

  function listen() {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) { finish(t('unsupported'), true); return; }
    var field = box();
    if (!field) { finish('', false); return; }
    prefix = field.value || '';
    accFinal = ''; instFinal = ''; instInterim = ''; heardAny = false; released = false;
    try { rec = new Recognition(); } catch (e) { finish(t('unsupported'), true); return; }
    rec.lang = langTag();
    rec.interimResults = true;
    rec.continuous = true;
    rec.maxAlternatives = 1;
    rec.onresult = function (ev) {
      var fin = '', itr = '';
      for (var i = 0; i < ev.results.length; i++) {
        var r = ev.results[i];
        var txt = (r[0] && r[0].transcript) || '';
        if (r.isFinal) fin += txt; else itr += txt;
      }
      instFinal = fin;
      instInterim = itr;
      if ((fin + itr).trim()) heardAny = true;
      if (holding) paint();
    };
    rec.onerror = function (ev) {
      var code = ev && ev.error;
      if (code === 'aborted' || code === 'no-speech') return;   // keep the hold alive
      if (code === 'not-allowed' || code === 'service-not-allowed') return finish(t('denied'), true);
      if (code === 'network') return finish(t('net'), true);
      if (code === 'audio-capture') return finish(t('noDevice'), true);
    };
    rec.onend = function () {
      accFinal = (accFinal + ' ' + instFinal).replace(/\s+/g, ' ').trim();
      instFinal = ''; instInterim = '';
      if (holding && rec) {
        // Chrome ends a session after a pause; start it again while the finger is down
        // so a long sentence is not cut off.
        try { rec.start(); return; } catch (e) { /* fall through to stop */ }
      }
      if (!heardAny && !accFinal) finish(t('quiet'), true);
      else finish('', false);
      if (field) { try { field.focus(); } catch (e) { /* not focusable */ } }
    };
    try { rec.start(); } catch (e) { finish(t('unsupported'), true); return; }
    say(t('live'), false);
  }

  function prime() {
    // Ask for the microphone on the press itself, so the browser shows its permission
    // question at a moment the person is already expecting the mic to open.
    var md = navigator.mediaDevices;
    if (!md || !md.getUserMedia) return Promise.resolve();
    return md.getUserMedia({ audio: true }).then(function (stream) {
      try { stream.getTracks().forEach(function (track) { track.stop(); }); } catch (e) { /* nothing playing */ }
    });
  }

  function start() {
    if (holding) return;
    if (!box()) return;
    holding = true;
    btn.classList.add('live');
    relabel();
    say('', false);
    prime().then(listen, function (err) {
      var name = (err && err.name) || '';
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') return finish(t('denied'), true);
      if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') return finish(t('noDevice'), true);
      listen();
    });
  }

  function stop() {
    if (!holding) return;
    released = true;
    holding = false;
    if (btn) btn.classList.remove('live');
    relabel();
    say('', false);
    if (rec) { try { rec.stop(); } catch (e) { /* already stopped */ } }
    var field = box();
    if (field) { try { field.focus(); } catch (e) { /* not focusable */ } }
  }

  function wire() {
    btn.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      e.preventDefault();
      start();
    });
    btn.addEventListener('keydown', function (e) {
      if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); start(); }
    });
    btn.addEventListener('keyup', function (e) {
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); stop(); }
    });
    btn.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    // Release anywhere ends it, not only over the button.
    window.addEventListener('pointerup', function () { if (holding) stop(); }, true);
    window.addEventListener('pointercancel', function () { if (holding) stop(); }, true);
    window.addEventListener('blur', function () { if (holding) stop(); });
    document.addEventListener('click', function (e) {
      var el = e.target;
      if (el && el.id === 'language') setTimeout(relabel, 0);
      if (el && el.closest && el.closest('#chatLauncher,#helperBtn')) setTimeout(ensure, 60);
    }, true);
  }

  function ensure() {
    var win = document.getElementById('chatWindow');
    if (!win) return;
    style();
    if (!win.__dictWatch) {
      win.__dictWatch = true;
      var sync = function () {
        // While the panel is open on a phone it fills the screen, so the floating
        // launcher and bell are put away instead of sitting on top of the controls.
        document.body.classList.toggle('fi-chat-open', !win.hidden);
      };
      new MutationObserver(sync).observe(win, { attributes: true, attributeFilter: ['hidden'] });
      sync();
    }
    if (document.getElementById('dictBar')) { relabel(); return; }
    var bar = document.createElement('div');
    bar.id = 'dictBar';
    btn = document.createElement('button');
    btn.type = 'button';
    btn.id = 'dictMic';
    btn.innerHTML = '<span class="dict-glyph" aria-hidden="true">\uD83C\uDFA4</span><span class="dict-label"></span>';
    labelEl = btn.querySelector('.dict-label');
    statusEl = document.createElement('p');
    statusEl.id = 'dictStatus';
    statusEl.setAttribute('role', 'status');
    statusEl.setAttribute('aria-live', 'polite');
    bar.appendChild(btn);
    bar.appendChild(statusEl);
    var reset = document.getElementById('chatReset');
    if (reset && reset.parentNode === win) reset.parentNode.insertBefore(bar, reset.nextSibling);
    else win.appendChild(bar);
    wire();
    relabel();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
  setTimeout(ensure, 400);
})();
