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
    starting: { en: 'Opening the microphone...', tr: 'Mikrofon aciliyor...' },
    noSupport: {
      en: 'This browser has no speech recognition. Type your message instead.',
      tr: 'Bu tarayicida konusma tanima yok. Mesajini yazarak gonder.'
    },
    quiet: { en: 'I did not catch that. Tap and speak, or type your message.', tr: 'Bir sey duyamadim. Dokunup konus ya da mesajini yaz.' },
    blocked: { en: 'The microphone is blocked for this site. Allow it from the address bar, then tap again, or type your message.', tr: 'Mikrofon bu site icin kapali. Adres cubugundan izin ver ve tekrar dokun ya da mesajini yaz.' },
    noDevice: { en: 'No microphone was found on this computer. Type your message instead.', tr: 'Bu bilgisayarda mikrofon bulunamadi. Mesajini yazarak gonder.' },
    busy: { en: 'Another app is using the microphone. Close it, then tap again, or type your message.', tr: 'Mikrofonu baska bir uygulama kullaniyor. Kapatip tekrar dokun ya da mesajini yaz.' },
    failed: { en: 'The microphone could not start. Type your message instead.', tr: 'Mikrofon baslatilamadi. Mesajini yazarak gonder.' },
    net: { en: 'The speech service could not be reached. Type your message instead.', tr: 'Konusma servisine ulasilamadi. Mesajini yazarak gonder.' }
  };
  function t(k) { var r = T[k] || {}; return r[isTr() ? 'tr' : 'en'] || ''; }

  var btn = null, labelEl = null, statusEl = null;
  var state = 'idle';
  var rec = null, prefix = '', committed = '', interim = '', processed = 0, heard = false;
  // Desktop Chrome often starts the browser's own recogniser and ends it again without
  // a word and without an error. So on a desktop (no touch) the microphone records and
  // the server writes the words; phones keep the browser recogniser, which shows words
  // while he talks. 'mode' says which one this tap is using.
  var mode = '';
  var stream = null, recorder = null, chunks = [], recTimer = null, srStarted = false, srTimer = null, srWords = null;
  var desktopFirst = false;

  function desktop() {
    var ua = navigator.userAgent || '';
    if (/Android|iPhone|iPad|iPod|Mobile|SamsungBrowser|CriOS|FxiOS/.test(ua)) return false;
    if (window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return false;
    return true;
  }
  function micError(e) {
    var n = (e && (e.name || e.code)) || '';
    if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError') return t('blocked');
    if (n === 'NotFoundError' || n === 'DevicesNotFoundError' || n === 'OverconstrainedError') return t('noDevice');
    if (n === 'NotReadableError' || n === 'TrackStartError') return t('busy');
    return t('failed');
  }
  function dropStream() {
    if (stream) { try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* already stopped */ } }
    stream = null;
  }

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
    btn.classList.toggle('sending', next === 'sending' || next === 'starting');
    labelEl.textContent = next === 'rec' ? t('rec') + ' (' + langTag() + ')'
      : next === 'sending' ? t('sending')
      : next === 'starting' ? t('starting') : t('idle');
    btn.setAttribute('aria-label', labelEl.textContent);
  }

  function submitNow() {
    var f = box();
    if (f && f.form) f.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  function start() {
    if (state !== 'idle') return;
    var f = box();
    if (!f) return;
    prefix = f.value || '';
    committed = ''; interim = ''; processed = 0; heard = false;
    say('');
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { say(t('failed')); return; }
    desktopFirst = desktop();
    setState('starting');
    // Ask for the microphone first, before any recognition. On a first visit this is what
    // makes the browser show its permission prompt, and a refusal comes back here as a
    // clear sentence instead of an empty recording.
    navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } })
      .then(function (st) {
        stream = st;
        if (state !== 'starting') { dropStream(); return; }
        // The browser's own recogniser first, because it is free and needs no service:
        // it shows the words while he talks. On a desktop that recogniser often dies
        // without a word, so there a short silence hands the same microphone over to the
        // recording path, and the server writes the words instead.
        mode = recognizer() ? 'sr' : 'rec';
        if (mode === 'rec') record(); else listen();
      }, function (e) {
        setState('idle');
        say(micError(e));
      });
  }

  // ---- record, upload, put the words in the box ----
  function record() {
    chunks = [];
    try {
      recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 32000 });
    } catch (e) {
      try { recorder = new MediaRecorder(stream); } catch (err) { recorder = null; }
    }
    if (!recorder) { dropStream(); setState('idle'); say(t('failed')); return; }
    recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    recorder.onstop = upload;
    try { recorder.start(); } catch (e) { recorder = null; dropStream(); setState('idle'); say(t('failed')); return; }
    setState('rec');
    // Nothing else ends it: he taps again, or it stops itself after 20 seconds.
    clearTimeout(recTimer);
    recTimer = setTimeout(function () { if (state === 'rec' && mode === 'rec') stop(); }, 20000);
  }

  function upload() {
    clearTimeout(recTimer);
    var type = (recorder && recorder.mimeType) || 'audio/webm';
    var blob = null;
    try { blob = new Blob(chunks, { type: type }); } catch (e) { blob = null; }
    chunks = [];
    recorder = null;
    dropStream();
    if (!blob || blob.size < 1200) { setState('idle'); say(t('quiet')); return; }
    var tries = 0;
    var send = function (payload) {
      tries++;
      fetch('/api/ai/voice/audio', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: payload.data, mime: payload.mime, lang: siteLang(), heard_only: true })
      }).then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (j) {
        var said = squash(j && j.heard);
        // The transcription can come back empty when it was too slow the first time.
        // One more try with the same recording costs him nothing.
        if (!said && tries < 2) { send(payload); return; }
        if (!said) { setState('idle'); say(t('quiet')); return; }
        commit(said);
        paint();
        setState('idle');
        say('');
        submitNow();
      }).catch(function () { setState('idle'); say(t('net')); });
    };
    var raw = function () {
      var reader = new FileReader();
      reader.onload = function () { send({ data: String(reader.result || '').split(',')[1] || '', mime: type }); };
      reader.onerror = function () { setState('idle'); say(t('failed')); };
      reader.readAsDataURL(blob);
    };
    if (window.fiToWav) window.fiToWav(blob).then(send, raw); else raw();
  }

  // Hand the microphone we already hold from the browser's recogniser to the recorder.
  function toRecorder() {
    clearTimeout(srTimer);
    clearTimeout(srWords);
    try { if (rec) { rec.onend = null; rec.onerror = null; rec.abort(); } } catch (e) { /* already over */ }
    rec = null;
    mode = 'rec';
    if (stream) record(); else { setState('idle'); say(t('failed')); }
  }

  // ---- the browser's own recogniser: live words while he talks ----
  function listen() {
    var SR = recognizer();
    if (!SR) { record(); return; }
    try { rec = new SR(); } catch (e) { record(); return; }
    srStarted = false;
    rec.lang = langTag();
    rec.interimResults = true;
    rec.continuous = false;   // one utterance per session; onend starts the next, so Android's cumulative results cannot pile up
    rec.maxAlternatives = 1;
    rec.onstart = function () {
      srStarted = true;
      clearTimeout(srTimer);
      // On a desktop the recogniser can sit there and never produce a word. If nothing
      // is heard shortly after it starts listening, record instead with the same mic.
      if (desktopFirst) {
        clearTimeout(srWords);
        srWords = setTimeout(function () {
          if (mode === 'sr' && state === 'rec' && !heard) toRecorder();
        }, 4500);
      }
    };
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
      clearTimeout(srTimer);
      if (code === 'aborted') return;
      if (code === 'no-speech') return;   // onend decides whether to carry on
      // The microphone is already open (getUserMedia handed us a live stream), so any
      // remaining error is the recogniser's own service or device problem: record with
      // the stream we hold instead of stopping. A blocked or missing microphone was
      // already caught before this point.
      if (code === 'not-allowed' || code === 'service-not-allowed' || code === 'audio-capture') { toRecorder(); return; }
      if (code === 'network' || code === 'language-not-supported') {
        // The browser cannot reach its speech service. Record instead and let the server
        // write the words, with the microphone we already hold.
        toRecorder();
        return;
      }
      toRecorder();
    };
    rec.onend = function () {
      clearTimeout(srTimer);
      // A session that ended on unfinished words keeps them; interim is then dropped.
      commit(interim);
      interim = ''; processed = 0;
      if (state === 'rec') {
        if (!srStarted || (desktopFirst && !heard)) {
          // It ended without ever listening, or without a single word: record instead.
          toRecorder();
          return;
        }
        rec.lang = langTag();
        setState('rec');
        try { rec.start(); return; } catch (e) { /* fall through */ }
      }
      if (state === 'sending') finish();
    };
    try { rec.start(); } catch (e) {
      rec = null;
      mode = 'rec';
      if (stream) { record(); return; }
      setState('idle'); say(t('failed')); return;
    }
    setState('rec');
    // No onstart at all means this browser will not listen: record instead.
    clearTimeout(srTimer);
    srTimer = setTimeout(function () {
      if (state === 'rec' && mode === 'sr' && !srStarted) toRecorder();
    }, 3500);
  }

  function stop() {
    if (state !== 'rec') return;
    setState('sending');
    if (mode === 'rec') {
      clearTimeout(recTimer);
      if (recorder && recorder.state !== 'inactive') {
        try { recorder.stop(); return; } catch (e) { /* fall through */ }
      }
      setState('idle');
      dropStream();
      say(t('quiet'));
      return;
    }
    if (rec) { try { rec.stop(); } catch (e) { finish(); } }
    else finish();
    setTimeout(function () { if (state === 'sending') finish(); }, 1500);
  }

  function finish() {
    if (state === 'idle' || mode === 'rec') return;   // the recorder uploads by itself
    clearTimeout(srTimer);
    commit(interim);
    interim = '';
    rec = null;
    dropStream();
    if (!heard && !committed) {
      setState('idle');
      say(t('quiet'));
      return;
    }
    paint();
    setState('idle');
    submitNow();
  }

  function tap() {
    if (state === 'rec') { stop(); return; }
    if (state === 'sending' || state === 'starting') return;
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
