// public/js/chat-stream.js : send the question, read the answer while it is written.
// The chat used to wait for the whole reply before showing a word. Now the server
// streams it, so the first line appears while the model is still writing the rest.
(function () {
  'use strict';

  function siteLang() {
    if (window.fiPickedLang) return window.fiPickedLang();
    var l = localStorage.getItem('fi-voice-lang') || localStorage.getItem('fi-lang') || 'en';
    return (l === 'tr' || l === 'ar') ? l : 'en';
  }
  var NUDGE = { tr: '\n(L\u00fctfen T\u00fcrk\u00e7e yan\u0131tla.)', ar: '\n(\u0623\u062c\u0628 \u0628\u0627\u0644\u0644\u063a\u0629 \u0627\u0644\u0639\u0631\u0628\u064a\u0629 \u0641\u0642\u0637.)', en: '\n(Please answer in English.)' };
  var TAG = { tr: 'tr-TR', ar: 'ar-EG', en: 'en-US' };
  function speakReply(text) {
    try {
      if (localStorage.getItem('fi-voice-mute') === '1' || !window.speechSynthesis || !text) return;
      var lg = siteLang();
      var u = new SpeechSynthesisUtterance(text.slice(0, 400));
      u.lang = TAG[lg] || 'en-US';
      var vs = window.speechSynthesis.getVoices() || [];
      var v = vs.filter(function (x) { return (x.lang || '').toLowerCase().indexOf(lg) === 0; })[0];
      if (v) u.voice = v;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch (e) { /* no voice available */ }
  }
  function isTr() { return siteLang() === 'tr'; }
  var hist = [];

  function logEl() { return document.getElementById('chatLog'); }
  function scroll() { var l = logEl(); if (l) { try { l.scrollTop = l.scrollHeight; } catch (e) { /* not scrollable */ } } }

  function chatForm(el) {
    if (!el || !el.closest) return null;
    var f = el.closest('#chatWindow form');
    if (!f || !f.querySelector('#aiInput')) return null;
    return f;
  }

  function addBubble(text, who) {
    var l = logEl();
    if (!l) return null;
    var b = document.createElement('div');
    b.className = 'chat-bubble' + (who ? ' ' + who : '');
    b.textContent = text;
    l.appendChild(b);
    scroll();
    return b;
  }

  function send(message, bubble) {
    var body = {
      message: message + (NUDGE[siteLang()] || ''),
      history: hist,
      lang: siteLang()
    };
    var written = '';
    function paint() { bubble.textContent = written || '\u2026'; scroll(); }

    function finish(reply, data) {
      bubble.textContent = reply;
      if (data && window.fiAgentRender) { try { window.fiAgentRender(bubble, data); } catch (e) { /* nothing to add */ } }
      speakReply(reply);
      hist.push({ role: 'user', content: message }, { role: 'assistant', content: reply });
      scroll();
    }

    return fetch('/api/ai/chat/stream', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok || !r.body || !r.body.getReader) throw new Error('no stream');
      var reader = r.body.getReader();
      var dec = new TextDecoder();
      var buf = '';
      var done = false;
      function handle(ev) {
        if (ev.reset) { written = ''; paint(); return; }
        if (ev.delta) { written += ev.delta; paint(); return; }
        if (ev.done) { done = true; finish(ev.reply || written || 'Error', ev); }
      }
      function pump() {
        return reader.read().then(function (res) {
          if (res.done) return;
          buf += dec.decode(res.value, { stream: true });
          var cut;
          while ((cut = buf.indexOf('\n\n')) >= 0) {
            var block = buf.slice(0, cut);
            buf = buf.slice(cut + 2);
            var line = block.split('\n').filter(function (l) { return l.indexOf('data:') === 0; })[0];
            if (!line) continue;
            var ev = null;
            try { ev = JSON.parse(line.slice(5).trim()); } catch (e) { continue; }
            handle(ev);
          }
          return pump();
        });
      }
      return pump().then(function () {
        if (!done) finish(written || 'Error');
      });
    }).catch(function () {
      return fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: message, history: hist, lang: siteLang() })
      }).then(function (r) { return r.json(); }).then(function (d) {
        finish(d.reply || d.error || 'Connection error', d);
      }).catch(function () {
        finish('Connection error');
      });
    });
  }

  document.addEventListener('submit', function (e) {
    var f = chatForm(e.target);
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    var input = f.querySelector('#aiInput');
    var message = (input.value || '').trim();
    if (!message) return;
    input.value = '';
    addBubble(message, 'user');
    var bubble = addBubble('\u2026', '');
    if (bubble) send(message, bubble);
  }, true);
})();
