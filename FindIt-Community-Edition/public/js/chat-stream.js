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

  function authHeaders() {
    var h = { 'Content-Type': 'application/json' };
    var tk = sessionStorage.getItem('fi-token') || '';
    if (tk) h.Authorization = 'Bearer ' + tk;
    return h;
  }

  // One question to the assistant. The answer is held back until we know the sentence
  // was not a site command (open a page, search), so a command never also gets a chat
  // answer; a plain question starts streaming at once.
  function ask(message, bubble, gate, signal) {
    var body = {
      message: message + (NUDGE[siteLang()] || ''),
      history: hist,
      lang: siteLang()
    };
    var written = '', done = false, finished = false;
    function paint() { bubble.textContent = written || '\u2026'; scroll(); }
    function finish(reply, data) {
      if (finished) return;
      finished = true;
      bubble.textContent = reply;
      var extra = '';
      if (data && window.fiAgentRender) { try { extra = window.fiAgentRender(bubble, data) || ''; } catch (e) { /* nothing to add */ } }
      speakReply(reply + (extra ? ' ' + extra : ''));
      hist.push({ role: 'user', content: message }, { role: 'assistant', content: reply });
      scroll();
    }
    function handle(ev) {
      if (!gate.open) { gate.queue.push(ev); return; }
      if (ev.reset) { written = ''; paint(); return; }
      if (ev.delta) { written += ev.delta; paint(); return; }
      if (ev.done) { done = true; finish(ev.reply || written || 'Error', ev); }
    }
    gate.release = function () {
      gate.open = true;
      var q = gate.queue.splice(0);
      q.forEach(handle);
      if (gate.streamEnded && !done) finish(written || 'Error');
    };
    return fetch('/api/ai/chat/stream', { method: 'POST', signal: signal, headers: authHeaders(), body: JSON.stringify(body) })
      .then(function (r) {
        if (!r.ok || !r.body || !r.body.getReader) throw new Error('no stream');
        var reader = r.body.getReader(), dec = new TextDecoder(), buf = '';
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
          gate.streamEnded = true;
          if (gate.open && !done) finish(written || 'Error');
        });
      }).catch(function (err) {
        if (err && err.name === 'AbortError') return;
        return fetch('/api/ai/chat', { method: 'POST', headers: authHeaders(), body: JSON.stringify({ message: message, history: hist, lang: siteLang() }) })
          .then(function (r) { return r.json(); })
          .then(function (d) { gate.open = true; finish(d.reply || d.error || 'Connection error', d); })
          .catch(function () { gate.open = true; finish('Connection error'); });
      });
  }

  function submit(message) {
    message = String(message || '').trim();
    if (!message) return;
    addBubble(message, 'user');
    // A site command (open a page, search, filter) runs through the voice pipeline.
    // Site commands are short. A long sentence is a question or a description, so it
    // is never mistaken for a command like "show found items".
    var shortCmd = message.split(/\s+/).length <= 6;
    if (shortCmd && window.fiLocalCommand && window.fiLocalCommand(message)) return;
    var bubble = addBubble('\u2026', '');
    if (!bubble) return;
    var gate = { open: false, queue: [], release: null, streamEnded: false };
    var ac = typeof AbortController === 'function' ? new AbortController() : null;
    ask(message, bubble, gate, ac && ac.signal);
    if (!shortCmd || !window.fiServerCommand) { if (gate.release) gate.release(); return; }
    window.fiServerCommand(message, ac && ac.signal).then(function (handled) {
      if (handled) {
        if (ac) ac.abort();
        if (bubble.parentNode) bubble.parentNode.removeChild(bubble);
        return;
      }
      if (gate.release) gate.release();
    }, function () { if (gate.release) gate.release(); });
  }
  window.fiChatSubmit = submit;

  document.addEventListener('submit', function (e) {
    var f = chatForm(e.target);
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    var input = f.querySelector('#aiInput');
    var message = (input.value || '').trim();
    if (!message) return;
    input.value = '';
    submit(message);
  }, true);
})();
