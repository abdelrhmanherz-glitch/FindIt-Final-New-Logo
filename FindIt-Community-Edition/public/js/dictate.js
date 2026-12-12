// public/js/dictate.js : tap the microphone, speak, tap again to send.
// The phone records with MediaRecorder and the server turns the audio into words, so
// this works in a browser that has no speech recognition at all (WhatsApp, Instagram).
// Each second of audio is sent while he is still talking and the text is painted as it
// comes back.
(function () {
  'use strict';

  function siteLang() { return localStorage.getItem('fi-lang') || 'en'; }
  function isTr() { return siteLang() === 'tr'; }
  var T = {
    idle: { en: 'Tap to speak', tr: 'Konu\u015fmak i\u00e7in dokun' },
    rec: { en: 'Recording\u2026 tap to send', tr: 'Kaydediyorum\u2026 g\u00f6ndermek i\u00e7in dokun' },
    sending: { en: 'Sending\u2026', tr: 'G\u00f6nderiliyor\u2026' },
    denied: {
      en: 'The microphone is blocked for this site. In Chrome tap the lock icon next to the address, set Microphone to Allow, then tap here again. If this page opened inside WhatsApp or Instagram, open it in your real browser first (menu \u203a Open in browser).',
      tr: 'Bu site i\u00e7in mikrofon engelli. Chrome\u2019da adresin yan\u0131ndaki kilit simgesine dokun, Mikrofon\u2019u \u0130zin ver yap, sonra buraya tekrar dokun. Sayfa WhatsApp veya Instagram i\u00e7inde a\u00e7\u0131ld\u0131ysa \u00f6nce ger\u00eek taray\u0131c\u0131da a\u00e7 (men\u00fc \u203a Taray\u0131c\u0131da a\u00e7).'
    },
    noDevice: {
      en: 'No microphone was found. Check that the phone is not on a call and that the mic is not taken by another app, then tap again.',
      tr: 'Mikrofon bulunamad\u0131. Telefon g\u00f6r\u00fc\u015fmede olmas\u0131n ve mikrofonu ba\u015fka bir uygulama kullanm\u0131yor olsun, sonra tekrar dokun.'
    },
    cannotRecord: {
      en: 'This browser cannot record audio. Open the page in Chrome or Safari and try again.',
      tr: 'Bu taray\u0131c\u0131 ses kaydedemiyor. Sayfay\u0131 Chrome veya Safari\u2019de a\u00e7 ve tekrar dene.'
    },
    quiet: { en: 'I did not hear any words. Tap and speak a little closer to the phone.', tr: 'S\u00f6z duyamad\u0131m. Dokun ve telefona biraz daha yak\u0131n konu\u015f.' },
    failed: { en: 'The words could not be read just now. Tap to try again.', tr: '\u015eu an s\u00f6zler okunamad\u0131. Tekrar denemek i\u00e7in dokun.' },
    tooLong: { en: 'That was a long one. I am sending what I heard.', tr: 'Uzun bir kay\u0131t oldu. Duydu\u011fumu g\u00f6nderiyorum.' }
  };
  function t(k) { var r = T[k] || {}; return r[isTr() ? 'tr' : 'en'] || ''; }

  var btn = null, labelEl = null, statusEl = null;
  var state = 'idle';
  var rec = null, stream = null, chunks = [], inflight = false, dirty = false, sentText = '';
  var prefix = '', timer = null, startedAt = 0;

  function box() { return document.getElementById('aiInput'); }
  function style() {
    if (document.getElementById('dictStyle')) return;
    var s = document.createElement('style');
    s.id = 'dictStyle';
    s.textContent =
      '#chatWindow .chat-header strong,#chatWindow .chat-header small{display:none!important}' +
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
  function paint() {
    var f = box();
    if (!f) return;
    f.value = [prefix.trim(), sentText.trim()].filter(Boolean).join(' ');
    f.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function setState(next) {
    state = next;
    if (!btn) return;
    btn.classList.toggle('rec', next === 'rec');
    btn.classList.toggle('sending', next === 'sending');
    btn.disabled = next === 'sending';
    labelEl.textContent = next === 'rec' ? t('rec') : (next === 'sending' ? t('sending') : t('idle'));
    btn.setAttribute('aria-label', labelEl.textContent);
  }

  function mime() {
    var list = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < list.length; i++) { if (MediaRecorder.isTypeSupported(list[i])) return list[i]; }
    return '';
  }

  function toBase64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () {
        var s = String(fr.result || '');
        resolve(s.slice(s.indexOf(',') + 1));
      };
      fr.onerror = reject;
      fr.readAsDataURL(blob);
    });
  }

  function pushAudio(final) {
    if (inflight || !chunks.length) return Promise.resolve();
    var blob = new Blob(chunks, { type: (rec && rec.mimeType) || 'audio/webm' });
    if (blob.size < 1200) return Promise.resolve();
    inflight = true;
    dirty = false;
    return toBase64(blob).then(function (b64) {
      return fetch('/api/ai/transcribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: b64, mime: blob.type || 'audio/webm', lang: siteLang() })
      });
    }).then(function (r) { return r.json(); }).then(function (d) {
      inflight = false;
      if (d && typeof d.text === 'string' && d.text) {
        sentText = d.text;
        paint();
      }
      return d;
    }).catch(function () { inflight = false; return null; });
  }

  function stopTracks() {
    try { if (stream) stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* already stopped */ }
    stream = null;
  }

  function start() {
    if (state !== 'idle') return;
    if (!window.MediaRecorder || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      say(t('cannotRecord'));
      return;
    }
    var f = box();
    prefix = f ? f.value : '';
    sentText = ''; chunks = []; dirty = false; inflight = false;
    say('');
    setState('sending');
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (st) {
      stream = st;
      var type = mime();
      try { rec = type ? new MediaRecorder(st, { mimeType: type }) : new MediaRecorder(st); }
      catch (e) { stopTracks(); setState('idle'); say(t('cannotRecord')); return; }
      rec.ondataavailable = function (ev) {
        if (ev.data && ev.data.size) { chunks.push(ev.data); dirty = true; pushAudio(false); }
      };
      rec.onstop = function () { finishAndSend(); };
      rec.start(900);
      startedAt = Date.now();
      setState('rec');
      clearInterval(timer);
      timer = setInterval(function () {
        if (Date.now() - startedAt > 60000) { say(t('tooLong')); stop(); }
      }, 1000);
    }, function (err) {
      setState('idle');
      var name = (err && err.name) || '';
      if (name === 'NotAllowedError' || name === 'SecurityError' || name === 'PermissionDeniedError') say(t('denied'));
      else if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'OverconstrainedError') say(t('noDevice'));
      else say(t('cannotRecord'));
    });
  }

  function stop() {
    if (state !== 'rec') return;
    clearInterval(timer);
    setState('sending');
    try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (e) { finishAndSend(); }
  }

  function finishAndSend() {
    stopTracks();
    var wait = function () {
      if (inflight) { setTimeout(wait, 200); return; }
      // One last pass over the whole recording, so the words said in the final second
      // are not lost, then send.
      var last = dirty || !sentText ? pushAudio(true) : Promise.resolve();
      last.then(function () {
        if (inflight) { setTimeout(wait, 200); return; }
        sendNow();
      });
    };
    wait();
  }

  function sendNow() {
    var f = box();
    if (!sentText.trim()) {
      setState('idle');
      say(t('quiet'));
      return;
    }
    paint();
    var form = f && f.form;
    setState('idle');
    if (form) form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  }

  function tap() {
    if (state === 'rec') { stop(); return; }
    if (state === 'sending') return;
    start();
  }

  function wire() {
    btn.addEventListener('click', function (e) { e.preventDefault(); tap(); });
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
    wire();
    setState('idle');
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensure);
  else ensure();
  setTimeout(ensure, 400);
  document.addEventListener('click', function (e) {
    var el = e.target;
    if (el && el.id === 'language') setTimeout(ensure, 0);
    if (el && el.closest && el.closest('#chatLauncher,#helperBtn')) setTimeout(ensure, 60);
  }, true);
})();
