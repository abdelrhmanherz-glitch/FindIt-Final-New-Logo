// public/js/dictate.js : tap the microphone, speak, tap again to send.
// The browser's own speech recognition does the listening, so the words appear in the
// message box while he talks. No audio leaves the phone to be transcribed.
(function () {
  'use strict';

  // The header buttons (voice.js) save fi-voice-lang; the EN/TR toggle saves fi-lang.
  // Whichever he touched last wins, and it is read again at every tap.
  var lastPicked = '';
  function siteLang() {
    var l = lastPicked || localStorage.getItem('fi-voice-lang') || localStorage.getItem('fi-lang') || 'en';
    return (l === 'tr' || l === 'ar') ? l : 'en';
  }
  window.fiPickedLang = function () { return siteLang(); };
  function isTr() { return siteLang() === 'tr'; }
  function langTag() {
    var l = siteLang();
    if (l === 'tr') return 'tr-TR';
    if (l === 'ar') return 'ar-EG';
    return 'en-US';
  }
  function recognizer() {
    // Android Chrome has shipped this under more than one name.
    return window.SpeechRecognition || window.webkitSpeechRecognition ||
      window.mozSpeechRecognition || window.msSpeechRecognition || null;
  }
  function browserName() {
    var ua = navigator.userAgent || '';
    var name = /Edg\//.test(ua) ? 'Edge' : /SamsungBrowser/.test(ua) ? 'Samsung Internet'
      : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /CriOS/.test(ua) ? 'Chrome iOS'
      : /Chrome/.test(ua) ? 'Chrome' : /Safari/.test(ua) ? 'Safari' : 'this browser';
    var v = (ua.match(/(?:Chrome|CriOS|Firefox|Version)\/(\d+)/) || [])[1];
    var os = /Android/.test(ua) ? 'Android' : /iPhone|iPad/.test(ua) ? 'iOS' : '';
    return [name, v, os].filter(Boolean).join(' ');
  }
  var T = {
    idle: { en: 'Tap to speak', tr: 'Konusmak icin dokun' },
    rec: { en: 'Recording... tap to send', tr: 'Kaydediyorum... gondermek icin dokun' },
    sending: { en: 'Sending...', tr: 'Gonderiliyor...' },
    noSupport: {
      en: 'This browser has no speech recognition. Type your message instead.',
      tr: 'Bu tarayicida konusma tanima yok. Mesajini yazarak gonder.'
    },
    quiet: { en: 'No words were heard. Tap and speak.', tr: 'Soz duyulmadi. Dokun ve konus.' }
  };
  function t(k) { var r = T[k] || {}; return r[isTr() ? 'tr' : 'en'] || ''; }

  var btn = null, labelEl = null, statusEl = null;
  var state = 'idle';
  var rec = null, prefix = '', committed = '', interim = '', processed = 0, heard = false;

  function box() { return document.getElementById('aiInput'); }
  function style() {
    if (document.getElementById('dictStyle')) return;
    var s = document.createElement('style');
    s.id = 'dictStyle';
    s.textContent =
      '#chatWindow .chat-header strong,#chatWindow .chat-header small{display:none!important}' +
      'html body #chatWindow form .panel-mic,html body #chatWindow .panel-mic,html body .voice-panel .panel-mic{display:none!important}' +
      '#chatWindow .panel-mic,#chatWindow form .panel-mic,form .panel-mic,#chatWindow .mode-btn,#chatWindow .wake,#chatWindow .wake-hint{display:none!important}' +
      '#dictBar{order:4;flex:0 0 auto;display:flex;flex-direction:column;align-items:center;gap:6px;padding:4px 12px 22px}' +
      '#dictMic{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;max-width:340px;padding:13px 18px;' +
      'border:0;border-radius:14px;background:linear-gradient(135deg,#7465f5,#12b7ba);color:#fff;font:inherit;font-weight:800;' +
      'font-size:15px;line-height:1.2;cursor:pointer;box-shadow:0 10px 26px #16193e70;touch-action:manipulation;' +
      '-webkit-tap-highlight-color:transparent}' +
      '#dictMic .dict-glyph{font-size:21px;line-height:1}' +
      '#dictMic.rec{background:linear-gradient(135deg,#dc2626,#f97316);animation:dictPulse 1.1s ease-in-out infinite}' +
      '#dictMic.sending{background:linear-gradient(135deg,#2563eb,#12b7ba);opacity:.9}' +
      '@keyframes dictPulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.5)}50%{box-shadow:0 0 0 14px rgba(220,38,38,0)}}' +
      '#dictStatus{margin:0;padding:0 6px 6px;font-size:11px;line-height:1.4;text-align:center;color:#ffd9d0;max-width:340px;overflow-wrap:anywhere}' +
      '#dictStatus:empty{display:none}' +
      '@media(max-width:640px){body.fi-chat-open #chatLauncher,body.fi-chat-open #fi-bell{display:none!important}}';
    document.head.appendChild(s);
  }
  function say(msg) { if (statusEl) statusEl.textContent = msg || ''; }
  function squash(x) { return String(x || '').replace(/\s+/g, ' ').trim(); }
  function commit(txt) {
    txt = squash(txt);
    if (!txt) return;
    // Never add words the committed text already ends with.
    if (committed === txt || committed.slice(-txt.length - 1) === ' ' + txt) return;
    committed = squash(committed + ' ' + txt);
  }
  function paint() {
    var f = box();
    if (!f) return;
    f.value = [prefix.trim(), committed, interim].filter(Boolean).join(' ');
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function setState(next) {
    state = next;
    if (!btn) return;
    btn.classList.toggle('rec', next === 'rec');
    btn.classList.toggle('sending', next === 'sending');
    labelEl.textContent = next === 'rec' ? t('rec') + ' (' + langTag() + ')' : (next === 'sending' ? t('sending') : t('idle'));
    btn.setAttribute('aria-label', labelEl.textContent);
  }

  function start() {
    var SR = recognizer();
    if (!SR) { say(t('noSupport') + ' (' + browserName() + ')'); return; }
    var f = box();
    if (!f) return;
    prefix = f.value || '';
    committed = ''; interim = ''; processed = 0; heard = false;
    say('');
    try { rec = new SR(); } catch (e) { say('recognition-failed (' + browserName() + ')'); return; }
    rec.lang = langTag();
    rec.interimResults = true;
    rec.continuous = false;   // one utterance per session; onend starts the next, so Android's cumulative results cannot pile up
    rec.maxAlternatives = 1;
    rec.onresult = function (ev) {
      var res = ev.results, n = res.length;
      // Commit each newly final result exactly once, then show only the newest
      // unfinished result as the interim text.
      while (processed < n && res[processed].isFinal) {
        commit((res[processed][0] && res[processed][0].transcript) || '');
        processed++;
      }
      interim = '';
      if (n > processed) {
        var last = res[n - 1];
        if (!last.isFinal) interim = squash((last[0] && last[0].transcript) || '');
      }
      if ((committed + interim).length) heard = true;
      if (state === 'rec') paint();
    };
    rec.onerror = function (ev) {
      var code = (ev && ev.error) || 'unknown';
      if (code === 'aborted') return;
      if (code === 'no-speech' && state === 'rec') return;
      // Any other error ends the session: show the code and go back to idle so the
      // button never sits on Recording with nothing listening.
      var wasRec = state === 'rec';
      if (wasRec) { state = 'idle'; setState('idle'); rec = null; }
      say(code + ' - ' + browserName() + (code === 'not-allowed' || code === 'service-not-allowed'
        ? (isTr() ? ' - mikrofon iznini bu site icin ac' : ' - allow the microphone for this site')
        : ''));
    };
    rec.onend = function () {
      // A session that ended on unfinished words keeps them; interim is then dropped.
      commit(interim);
      interim = ''; processed = 0;
      if (state === 'rec') {
        rec.lang = langTag();
        setState('rec');
        try { rec.start(); return; } catch (e) { /* fall through */ }
      }
      if (state === 'sending') finish();
    };
    // Started inside the tap, which is the user gesture the phone needs to open the mic.
    try { rec.start(); } catch (e) { say('start-failed (' + browserName() + ')'); return; }
    setState('rec');
  }

  function stop() {
    if (state !== 'rec') return;
    setState('sending');
    if (rec) { try { rec.stop(); } catch (e) { finish(); } }
    else finish();
    setTimeout(function () { if (state === 'sending') finish(); }, 1500);
  }

  function finish() {
    if (state === 'idle') return;
    commit(interim);
    interim = '';
    rec = null;
    if (!heard && !committed) {
      setState('idle');
      say(t('quiet'));
      return;
    }
    paint();
    setState('idle');
    var f = box();
    if (f && f.form) f.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  function tap() {
    if (state === 'rec') { stop(); return; }
    if (state === 'sending') return;
    start();
  }

  function ensure() {
    var win = document.getElementById('chatWindow');
    if (!win) return;
    style();
    if (!win.__dictWatch) {
      win.__dictWatch = true;
      var sync = function () { document.body.classList.toggle('fi-chat-open', !win.hidden); };
      new MutationObserver(sync).observe(win, { attributes: true, attributeFilter: ['hidden'] });
      sync();
    }
    if (document.getElementById('dictBar')) {
      if (state === 'idle' && labelEl) labelEl.textContent = t('idle');
      return;
    }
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
    btn.addEventListener('click', function (e) { e.preventDefault(); tap(); });
    setState('idle');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
  setTimeout(ensure, 400);
  document.addEventListener('click', function (e) {
    var el = e.target;
    var lb = el && el.closest && el.closest('.langs button[data-lang]');
    if (lb) lastPicked = lb.getAttribute('data-lang');
    if (el && el.id === 'language') {
      // The EN/TR toggle flips the saved site language after this click runs.
      setTimeout(function () { lastPicked = localStorage.getItem('fi-lang') || ''; if (state === 'rec' && rec) { try { rec.stop(); } catch (x) { /* ended */ } } ensure(); }, 50);
    }
    if (lb && state === 'rec' && rec) { try { rec.stop(); } catch (x) { /* ended */ } }
    if (lb || (el && el.id === 'language')) setTimeout(function () { if (state === 'idle') setState('idle'); else if (state === 'rec') setState('rec'); }, 80);
    if (el && el.closest && el.closest('#chatLauncher,#helperBtn')) setTimeout(ensure, 60);
  }, true);
})();
