// FindIt voice assistant.
// He taps the mic, speaks, the site does the thing and answers him aloud.
// The sentence goes to /api/ai/voice, which may only answer with one command from
// a fixed list. This file runs the real site controls for that command and reads
// the real counts off the page before it speaks.

(function () {
  'use strict';

  var LANG_TAGS = { en: 'en-US', tr: 'tr-TR', ar: 'ar-EG' };

  var TEXT = {
    en: {
      title: 'Voice assistant',
      mic: 'Speak',
      listening: 'Listening...',
      thinking: 'Working on it...',
      heard: 'I heard',
      explore: function (n) { return 'I am on the explore page. ' + n + ' ads.'; },
      filterType: function (kind, n) { return 'I filtered by ' + kind + '. ' + n + ' ads.'; },
      profile: 'I opened your profile.',
      signedOut: 'Sign in first and I will open your profile.',
      notifications: 'I opened your notifications.',
      saved: 'I opened your saved searches.',
      stats: 'I opened the stats page.',
      post: 'This is the post form. Fill it and tap Publish.',
      retry: 'Try again',
      hint: 'Try: open lost items, search for umbrella, open my ads',
      categories: { Electronics: 'electronics', Accessories: 'accessories', Keys: 'keys', Bags: 'bags', Documents: 'documents', Other: 'other' },
      noSpeech: 'This browser cannot listen. Use the search box instead.',
      blocked: 'The microphone is blocked. Allow it in your browser, or use the search box.',
      nothing: 'I did not catch that. Say: open lost items, search for umbrella, open my ads.',
      offline: 'The voice assistant is not available right now. Use the search box.',
      home: 'I am on the home page.',
      myAds: 'These are your own ads.',
      matching: 'I opened the matching tool for the first result.',
      noMatch: 'There is no result to match yet. Try a search first.',
      stopped: 'Stopped listening.',
      more: 'Showing more results.',
      all: 'That is the end of the list.',
      list: function (kind, n) { return 'I am in the ' + kind + ' list now. ' + n + ' ads.'; },
      search: function (q, n) { return 'I searched for ' + q + ' and found ' + n + ' ads. Anything else?'; },
      category: function (c, n) { return 'I filtered by ' + c + '. ' + n + ' ads.'; },
      result: function (n, title, place) { return 'Result ' + n + ' is ' + title + ', ' + place + '.'; },
      formReady: function (title) { return 'I filled the form with ' + title + '. Check it and tap Publish when it looks right.'; },
      colourLabel: 'Colour',
      formSignIn: 'Sign in first and I will fill the form for you.',
      noResult: function (n) { return 'There is no result ' + n + ' in this list.'; }
    },
    tr: {
      title: 'Sesli asistan',
      mic: 'Konuş',
      listening: 'Dinliyorum...',
      thinking: 'Bakıyorum...',
      heard: 'Duyduğum',
      explore: function (n) { return 'Keşfet sayfasındayım. ' + n + ' ilan var.'; },
      filterType: function (kind, n) { return kind + ' olarak filtreledim. ' + n + ' ilan.'; },
      profile: 'Profilini açtım.',
      signedOut: 'Önce giriş yap, sonra profilini açarım.',
      notifications: 'Bildirimlerini açtım.',
      saved: 'Kaydedilen aramaları açtım.',
      stats: 'İstatistikler sayfasını açtım.',
      post: 'İlan formu burada. Doldur ve Yayınla düğmesine bas.',
      retry: 'Tekrar dene',
      hint: 'Dene: kayıp eşyaları aç, şemsiye ara, ilanlarımı aç',
      categories: { Electronics: 'elektronik', Accessories: 'aksesuar', Keys: 'anahtarlar', Bags: 'çantalar', Documents: 'belgeler', Other: 'diğer' },
      noSpeech: 'Bu tarayıcı dinleyemiyor. Arama kutusunu kullanabilirsin.',
      blocked: 'Mikrofon kapalı. Tarayıcıdan izin ver veya arama kutusunu kullan.',
      nothing: 'Anlayamadım. Şöyle söyle: kayıp eşyaları aç, şemsiye ara, ilanlarımı aç.',
      offline: 'Sesli asistan şu an çalışmıyor. Arama kutusunu kullan.',
      home: 'Ana sayfadayım.',
      myAds: 'Bunlar senin ilanların.',
      matching: 'İlk sonuç için eşleştirme aracını açtım.',
      noMatch: 'Henüz eşleştirilecek sonuç yok. Önce bir arama yap.',
      stopped: 'Dinlemeyi bıraktım.',
      more: 'Daha fazla sonuç gösteriyorum.',
      all: 'Listenin sonundayız.',
      list: function (kind, n) { return 'Şimdi ' + kind + ' listesindeyim. ' + n + ' ilan var.'; },
      search: function (q, n) { return q + ' için aradım, ' + n + ' ilan buldum. Başka bir şey?' ; },
      category: function (c, n) { return c + ' kategorisine göre filtreledim. ' + n + ' ilan.'; },
      result: function (n, title, place) { return n + '. sonuç: ' + title + ', ' + place + '.'; },
      formReady: function (title) { return title + ' için formu doldurdum. Kontrol et ve doğruysa Yayınla düğmesine bas.'; },
      colourLabel: 'Renk',
      formSignIn: 'Önce giriş yap, formu senin için doldurayım.',
      noResult: function (n) { return 'Bu listede ' + n + '. sonuç yok.'; }
    },
    ar: {
      title: 'المساعد الصوتي',
      mic: 'تحدث',
      listening: 'أستمع...',
      thinking: 'لحظة...',
      heard: 'سمعت',
      explore: function (n) { return 'أنا في صفحة الاستكشاف. ' + n + ' إعلان.'; },
      filterType: function (kind, n) { return 'رشحت حسب ' + kind + '. ' + n + ' إعلان.'; },
      profile: 'فتحت ملفك الشخصي.',
      signedOut: 'سجل الدخول أولاً وسأفتح ملفك.',
      notifications: 'فتحت إشعاراتك.',
      saved: 'فتحت البحوث المحفوظة.',
      stats: 'فتحت صفحة الإحصائيات.',
      post: 'استمارة النشر هنا. املأها واضغط نشر.',
      retry: 'حاول مرة أخرى',
      hint: 'جرب: افتح المفقودات، ابحث عن مظلة، افتح إعلاناتي',
      categories: { Electronics: 'الإلكترونيات', Accessories: 'الإكسسوارات', Keys: 'المفاتيح', Bags: 'الشنط', Documents: 'المستندات', Other: 'أخرى' },
      noSpeech: 'هذا المتصفح لا يستطيع الاستماع. استخدم مربع البحث.',
      blocked: 'الميكروفون محظور. اسمح به من المتصفح أو استخدم مربع البحث.',
      nothing: 'لم أفهم. قل: افتح المفقودات، ابحث عن مظلة، افتح إعلاناتي.',
      offline: 'المساعد الصوتي غير متاح الآن. استخدم مربع البحث.',
      home: 'أنا في الصفحة الرئيسية.',
      myAds: 'هذه إعلاناتك.',
      matching: 'فتحت أداة المطابقة لأول نتيجة.',
      noMatch: 'لا توجد نتيجة للمطابقة بعد. ابحث أولاً.',
      stopped: 'أوقفت الاستماع.',
      more: 'أعرض المزيد من النتائج.',
      all: 'هذه نهاية القائمة.',
      list: function (kind, n) { return 'أنا الآن في قائمة ' + kind + '. ' + n + ' إعلان.'; },
      search: function (q, n) { return 'بحثت عن ' + q + ' ووجدت ' + n + ' إعلان. أي شيء آخر؟'; },
      category: function (c, n) { return 'رشحت حسب ' + c + '. ' + n + ' إعلان.'; },
      result: function (n, title, place) { return 'النتيجة ' + n + ' هي ' + title + '، ' + place + '.'; },
      formReady: function (title) { return 'ملأت الاستمارة بـ ' + title + '. راجعها واضغط نشر عندما تكون صحيحة.'; },
      colourLabel: 'اللون',
      formSignIn: 'سجّل الدخول أولاً وسأملأ الاستمارة لك.',
      noResult: function (n) { return 'لا توجد نتيجة رقم ' + n + ' في هذه القائمة.'; }
    }
  };

  var WORDS = {
    en: { lost: 'lost items', found: 'found items' },
    tr: { lost: 'kayıp eşya', found: 'bulunan eşya' },
    ar: { lost: 'المفقودات', found: 'الموجودات' }
  };

  var LANG = localStorage.getItem('fi-voice-lang') || 'en';
  var panel, micBtn, heardEl, replyEl, statusEl, retryBtn;
  var lastHeard = '';
  var heardSomething = false;
  var errored = false;
  var restarts = 0;
  var recognition = null;
  var listening = false;
  var watchdog = null;

  function siteLang() {
    var saved = localStorage.getItem('fi-lang') || 'en';
    return TEXT[saved] ? saved : 'en';
  }

  function t() {
    return TEXT[LANG];
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function buildUi() {
    var style = document.createElement('style');
    style.textContent = [
      '.voice-btn{position:fixed;left:24px;bottom:24px;z-index:60;display:flex;align-items:center;justify-content:center;',
      'width:64px;height:64px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.22);cursor:pointer;',
      'background:linear-gradient(140deg,#1d4ed8,#0ea5e9);color:#fff;font-weight:600;font-size:14px;',
      'box-shadow:0 12px 30px rgba(8,20,50,.35)}',
      '.voice-btn:hover{transform:translateY(-1px)}',
      '.voice-btn.live{background:linear-gradient(140deg,#dc2626,#f97316);animation:voice-pulse 1.2s ease-in-out infinite}',
      '.voice-btn .voice-icon{font-size:27px;line-height:1}',
      '@keyframes voice-pulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.55)}50%{box-shadow:0 0 0 12px rgba(220,38,38,0)}}',
      '.voice-panel{position:fixed;left:24px;bottom:92px;z-index:61;width:min(360px,calc(100vw - 32px));',
      'padding:16px 18px;border-radius:16px;background:rgba(12,22,40,.96);color:#eaf1ff;',
      'border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 40px rgba(4,10,24,.45);font-size:14px;line-height:1.45}',
      '.voice-panel h4{margin:0 0 6px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.7}',
      '.voice-panel p{margin:0 0 6px}',
      '.voice-panel .heard{font-weight:600}',
      '.voice-panel .retry{margin:2px 0 8px;border:1px solid rgba(255,255,255,.28);background:transparent;',
      'color:#dce8ff;border-radius:999px;padding:3px 12px;font-size:12px;cursor:pointer}',
      '.voice-panel .retry:hover{background:rgba(255,255,255,.1)}',
      '.voice-panel small{display:block;opacity:.65;margin-top:8px}',
      '.voice-panel .langs{display:flex;gap:6px;margin:0 0 10px}',
      '.voice-panel .langs button{border:1px solid rgba(255,255,255,.25);background:transparent;color:#dce8ff;',
      'border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}',
      '.voice-panel .langs button.on{background:#2563eb;border-color:#2563eb;color:#fff}',
      '.voice-panel .close{position:absolute;top:8px;right:10px;background:none;border:0;color:#cfe0ff;',
      'font-size:18px;cursor:pointer;line-height:1}',
      '@media(max-width:640px){.voice-btn{left:12px;bottom:78px;width:58px;height:58px}.voice-btn .voice-icon{font-size:25px}.voice-panel{left:12px;bottom:146px}}'
    ].join('');
    document.head.appendChild(style);

    micBtn = document.createElement('button');
    micBtn.id = 'voiceBtn';
    micBtn.className = 'voice-btn';
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', 'Voice assistant');
    micBtn.innerHTML = '<span class="voice-icon" aria-hidden="true">&#127908;</span>';
    document.body.appendChild(micBtn);

    panel = document.createElement('div');
    panel.id = 'voicePanel';
    panel.className = 'voice-panel';
    panel.hidden = true;
    panel.innerHTML =
      '<button class="close" type="button" aria-label="Close">&times;</button>' +
      '<div class="langs">' +
        '<button type="button" data-lang="tr">Türkçe</button>' +
        '<button type="button" data-lang="en">English</button>' +
        '<button type="button" data-lang="ar">العربية</button>' +
      '</div>' +
      '<h4 class="voice-title"></h4>' +
      '<p class="status"></p>' +
      '<p class="heard"></p>' +
      '<button class="retry" type="button" hidden></button>' +
      '<p class="reply"></p>' +
      '<small class="hint"></small>';
    document.body.appendChild(panel);

    statusEl = panel.querySelector('.status');
    heardEl = panel.querySelector('.heard');
    replyEl = panel.querySelector('.reply');
    retryBtn = panel.querySelector('.retry');
    retryBtn.addEventListener('click', function () {
      if (lastHeard) run(lastHeard);
      else start();
    });

    micBtn.addEventListener('click', function () {
      if (listening) stop();
      else start();
    });
    panel.querySelector('.close').addEventListener('click', function () {
      panel.hidden = true;
    });
    Array.prototype.slice.call(panel.querySelectorAll('.langs button')).forEach(function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
    });
    relabel();
  }

  function setLang(code) {
    if (!TEXT[code]) return;
    LANG = code;
    localStorage.setItem('fi-voice-lang', code);
    stop();
    relabel();
    show('', '', '');
  }

  function relabel() {
    if (!micBtn) return;
    Array.prototype.slice.call(panel.querySelectorAll('.langs button')).forEach(function (b) {
      b.className = b.getAttribute('data-lang') === LANG ? 'on' : '';
    });
    micBtn.title = t().mic;
    micBtn.setAttribute('aria-label', t().title);
    panel.querySelector('.voice-title').textContent = t().title;
    panel.querySelector('.hint').textContent = t().hint;
  }

  function show(status, heard, reply) {
    panel.hidden = false;
    if (status !== undefined) statusEl.textContent = status;
    if (heard !== undefined) heardEl.textContent = heard ? t().heard + ': "' + heard + '"' : '';
    if (reply !== undefined) replyEl.textContent = reply;
    if (retryBtn) {
      retryBtn.hidden = !(lastHeard && !listening);
      retryBtn.textContent = t().retry;
    }
  }

  function speak(text) {
    if (!text) return;
    try {
      window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANG_TAGS[LANG];
      utterance.rate = 1;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      // speaking is a nicety; the panel already shows the answer
    }
  }

  function answer(text) {
    replyEl.textContent = text;
    speak(text);
    return text;
  }

  function clickPage(page) {
    var button = document.querySelector('[data-page="' + page + '"]');
    if (button) button.click();
  }

  function setInput(selector, value) {
    var input = document.querySelector(selector);
    if (!input) return false;
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function setSelect(selector, value) {
    var select = document.querySelector(selector);
    if (!select) return false;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function countCards() {
    return document.querySelectorAll('#results .item-card').length;
  }

  function cards() {
    return Array.prototype.slice.call(document.querySelectorAll('#results .item-card'));
  }

  async function openExplore() {
    if (!document.querySelector('#results')) {
      clickPage('explore');
      await wait(500);
    }
  }

  async function execute(action, params) {
    params = params || {};
    if (action === 'open_home') {
      clickPage('home');
      await wait(400);
      return answer(t().home);
    }

    if (action === 'open_lost' || action === 'open_found') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', action === 'open_lost' ? 'lost' : 'found');
      await wait(500);
      var kind = action === 'open_lost' ? 'lost' : 'found';
      return answer(t().list(WORDS[LANG][kind], countCards()));
    }

    if (action === 'open_my_ads') {
      clickPage('my');
      await wait(500);
      return answer(t().myAds);
    }

    if (action === 'open_matching') {
      await openExplore();
      var matchButton = document.querySelector('#results [data-match]');
      if (!matchButton) return answer(t().noMatch);
      matchButton.click();
      await wait(800);
      return answer(t().matching);
    }

    if (action === 'search_name' || action === 'search_colour' || action === 'search_place') {
      clickPage('explore');
      await wait(500);
      setInput('#search', params.q || '');
      await wait(1500);
      return answer(t().search(params.q || '', countCards()));
    }

    if (action === 'filter_category') {
      clickPage('explore');
      await wait(500);
      setSelect('#categoryFilter', params.category);
      await wait(500);
      var shown = (t().categories && t().categories[params.category]) || params.category;
      return answer(t().category(shown, countCards()));
    }

    if (action === 'open_result') {
      await openExplore();
      var list = cards();
      var index = (params.n || 1) - 1;
      if (!list.length || !list[index]) return answer(t().noResult(params.n || 1));
      list[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
      await wait(500);
      var titleEl = list[index].querySelector('h3');
      var placeEl = list[index].querySelector('.item-foot');
      return answer(t().result(params.n || 1, titleEl ? titleEl.textContent.trim() : '', placeEl ? placeEl.textContent.trim() : ''));
    }

    if (action === 'next_page') {
      await openExplore();
      var total = cards().length;
      var more = window.scrollY + window.innerHeight + 40 < document.body.scrollHeight;
      if (more) {
        window.scrollBy({ top: Math.round(window.innerHeight * 0.8), behavior: 'smooth' });
        await wait(600);
        return answer(t().more + ' ' + total + ' ads in this list.');
      }
      return answer(t().all + ' ' + total + ' ads.');
    }

    if (action === 'post_item') {
      clickPage('report');
      await wait(600);
      var form = document.querySelector('#reportForm');
      if (!form) return answer(t().formSignIn);
      var titleInput = form.querySelector('input[name=title]');
      var placeInput = form.querySelector('input[name=location]');
      var descriptionInput = form.querySelector('textarea[name=description]');
      var categorySelect = form.querySelector('select[name=category]');
      var typeSelect = form.querySelector('select[name=type]');
      if (typeSelect && params.type) {
        typeSelect.value = params.type;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (categorySelect && params.category) {
        categorySelect.value = params.category;
        categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (titleInput) setInput('#reportForm input[name=title]', params.title || '');
      if (placeInput && params.place) setInput('#reportForm input[name=location]', params.place);
      if (descriptionInput) {
        var parts = [];
        if (params.description) parts.push(params.description);
        if (params.colour) parts.push(t().colourLabel + ': ' + params.colour + '.');
        setInput('#reportForm textarea[name=description]', parts.join(' '));
      }
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await wait(400);
      return answer(t().formReady(params.title || ''));
    }

    if (action === 'open_explore') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', 'all');
      setSelect('#categoryFilter', 'all');
      await wait(400);
      return answer(t().explore(countCards()));
    }

    if (action === 'filter_type') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', params.type || 'all');
      await wait(500);
      var kind = params.type === 'lost' ? WORDS[LANG].lost : params.type === 'found' ? WORDS[LANG].found : (LANG === 'tr' ? 'hepsi' : LANG === 'ar' ? 'الكل' : 'all items');
      return answer(t().filterType(kind, countCards()));
    }

    if (action === 'open_profile') {
      if (!sessionStorage.getItem('fi-token')) return answer(t().signedOut);
      window.location.href = '/profile.html';
      return answer(t().profile);
    }

    if (action === 'open_notifications') {
      var bell = document.getElementById('fi-bell');
      if (bell) {
        bell.click();
        return answer(t().notifications);
      }
      return answer(t().nothing);
    }

    if (action === 'open_saved') {
      var savedBtn = document.getElementById('fiSaved');
      if (savedBtn) {
        savedBtn.click();
        return answer(t().saved);
      }
      return answer(t().nothing);
    }

    if (action === 'open_stats') {
      clickPage('insights');
      await wait(500);
      return answer(t().stats);
    }

    if (action === 'open_post') {
      clickPage('report');
      await wait(600);
      return answer(t().post);
    }

    if (action === 'clarify') {
      var asked = params.question || t().nothing;
      answer(asked);
      var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (Recognition) {
        await wait(1400);
        start();
      }
      return asked;
    }

    if (action === 'stop_listening') {
      stop();
      return answer(t().stopped);
    }

    return answer(t().nothing);
  }

  async function run(heard) {
    var text = String(heard || '').trim();
    if (!text) return;
    lastHeard = text;
    show(t().thinking, text, '');
    var reply;
    try {
      var response = await fetch('/api/ai/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, lang: LANG })
      });
      reply = await response.json();
    } catch (e) {
      return answer(t().offline);
    }
    if (!response.ok || !reply || !reply.action) return answer(t().offline);
    statusEl.textContent = '';
    return execute(reply.action, reply.params || {});
  }

  function start() {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      show('', '', t().noSpeech);
      return;
    }
    try {
      recognition = new Recognition();
      recognition.lang = LANG_TAGS[LANG];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onspeechstart = function () {
        heardSomething = true;
        clearTimeout(watchdog);
      };
      recognition.onspeechend = function () {
        try { recognition.stop(); } catch (e) { /* already stopped */ }
      };
      recognition.onstart = function () {
        clearTimeout(watchdog);
        heardSomething = false;
        errored = false;
        listening = true;
        micBtn.classList.add('live');
        show(t().listening, '', '');
      };
      recognition.onresult = function (event) {
        clearTimeout(watchdog);
        heardSomething = true;
        var said = event.results[0][0].transcript;
        show('', said, t().thinking);
        run(said);
      };
      recognition.onerror = function (event) {
        clearTimeout(watchdog);
        errored = true;
        listening = false;
        micBtn.classList.remove('live');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') show('', '', t().blocked);
        else if (event.error === 'no-speech') show('', '', t().nothing);
        else show('', '', t().noSpeech);
      };
      recognition.onend = function () {
        listening = false;
        micBtn.classList.remove('live');
        // Chrome sometimes ends the turn before any speech arrives; give it two more tries.
        if (!heardSomething && !errored && restarts < 2) {
          restarts++;
          try { recognition.start(); } catch (e) { /* give up quietly */ }
        }
      };
      show(t().listening, '', '');
      recognition.start();
      // Some browsers never report a blocked microphone, they just stay silent.
      // Wait long enough for speech to start before calling the mic blocked.
      restarts = 0;
      clearTimeout(watchdog);
      watchdog = setTimeout(function () {
        if (!heardSomething) {
          show('', '', t().blocked);
          stop();
        }
      }, 12000);
    } catch (e) {
      show('', '', t().noSpeech);
    }
  }

  function stop() {
    clearTimeout(watchdog);
    if (recognition) {
      try { recognition.stop(); } catch (e) { /* already stopped */ }
    }
    listening = false;
    if (micBtn) micBtn.classList.remove('live');
  }

  function mount() {
    if (!localStorage.getItem('fi-voice-lang')) LANG = siteLang();
    if (!document.getElementById('voiceBtn')) buildUi();
    relabel();
  }

  window.FindItVoice = { run: run, start: start, stop: stop, execute: execute, mount: mount };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  document.addEventListener('click', function () {
    setTimeout(relabel, 300);
  });
})();

      noMatch: 'There is no result to match yet. Try a search first.',
      stopped: 'Stopped listening.',
      more: 'Showing more results.',
      all: 'That is the end of the list.',
      list: function (kind, n) { return 'I am in the ' + kind + ' list now. ' + n + ' ads.'; },
      search: function (q, n) { return 'I searched for ' + q + ' and found ' + n + ' ads. Anything else?'; },
      category: function (c, n) { return 'I filtered by ' + c + '. ' + n + ' ads.'; },
      result: function (n, title, place) { return 'Result ' + n + ' is ' + title + ', ' + place + '.'; },
      formReady: function (title) { return 'I filled the form with ' + title + '. Check it and tap Publish when it looks right.'; },
      colourLabel: 'Colour',
      formSignIn: 'Sign in first and I will fill the form for you.',
      noResult: function (n) { return 'There is no result ' + n + ' in this list.'; }
    },
    tr: {
      title: 'Sesli asistan',
      mic: 'Konuş',
      listening: 'Dinliyorum...',
      thinking: 'Bakıyorum...',
      heard: 'Duyduğum',
      explore: function (n) { return 'Keşfet sayfasındayım. ' + n + ' ilan var.'; },
      filterType: function (kind, n) { return kind + ' olarak filtreledim. ' + n + ' ilan.'; },
      profile: 'Profilini açtım.',
      signedOut: 'Önce giriş yap, sonra profilini açarım.',
      notifications: 'Bildirimlerini açtım.',
      saved: 'Kaydedilen aramaları açtım.',
      stats: 'İstatistikler sayfasını açtım.',
      post: 'İlan formu burada. Doldur ve Yayınla düğmesine bas.',
      retry: 'Tekrar dene',
      hint: 'Dene: kayıp eşyaları aç, şemsiye ara, ilanlarımı aç',
      categories: { Electronics: 'elektronik', Accessories: 'aksesuar', Keys: 'anahtarlar', Bags: 'çantalar', Documents: 'belgeler', Other: 'diğer' },
      noSpeech: 'Bu tarayıcı dinleyemiyor. Arama kutusunu kullanabilirsin.',
      blocked: 'Mikrofon kapalı. Tarayıcıdan izin ver veya arama kutusunu kullan.',
      nothing: 'Anlayamadım. Şöyle söyle: kayıp eşyaları aç, şemsiye ara, ilanlarımı aç.',
      offline: 'Sesli asistan şu an çalışmıyor. Arama kutusunu kullan.',
      home: 'Ana sayfadayım.',
      myAds: 'Bunlar senin ilanların.',
      matching: 'İlk sonuç için eşleştirme aracını açtım.',
      noMatch: 'Henüz eşleştirilecek sonuç yok. Önce bir arama yap.',
      stopped: 'Dinlemeyi bıraktım.',
      more: 'Daha fazla sonuç gösteriyorum.',
      all: 'Listenin sonundayız.',
      list: function (kind, n) { return 'Şimdi ' + kind + ' listesindeyim. ' + n + ' ilan var.'; },
      search: function (q, n) { return q + ' için aradım, ' + n + ' ilan buldum. Başka bir şey?' ; },
      category: function (c, n) { return c + ' kategorisine göre filtreledim. ' + n + ' ilan.'; },
      result: function (n, title, place) { return n + '. sonuç: ' + title + ', ' + place + '.'; },
      formReady: function (title) { return title + ' için formu doldurdum. Kontrol et ve doğruysa Yayınla düğmesine bas.'; },
      colourLabel: 'Renk',
      formSignIn: 'Önce giriş yap, formu senin için doldurayım.',
      noResult: function (n) { return 'Bu listede ' + n + '. sonuç yok.'; }
    },
    ar: {
      title: 'المساعد الصوتي',
      mic: 'تحدث',
      listening: 'أستمع...',
      thinking: 'لحظة...',
      heard: 'سمعت',
      explore: function (n) { return 'أنا في صفحة الاستكشاف. ' + n + ' إعلان.'; },
      filterType: function (kind, n) { return 'رشحت حسب ' + kind + '. ' + n + ' إعلان.'; },
      profile: 'فتحت ملفك الشخصي.',
      signedOut: 'سجل الدخول أولاً وسأفتح ملفك.',
      notifications: 'فتحت إشعاراتك.',
      saved: 'فتحت البحوث المحفوظة.',
      stats: 'فتحت صفحة الإحصائيات.',
      post: 'استمارة النشر هنا. املأها واضغط نشر.',
      retry: 'حاول مرة أخرى',
      hint: 'جرب: افتح المفقودات، ابحث عن مظلة، افتح إعلاناتي',
      categories: { Electronics: 'الإلكترونيات', Accessories: 'الإكسسوارات', Keys: 'المفاتيح', Bags: 'الشنط', Documents: 'المستندات', Other: 'أخرى' },
      noSpeech: 'هذا المتصفح لا يستطيع الاستماع. استخدم مربع البحث.',
      blocked: 'الميكروفون محظور. اسمح به من المتصفح أو استخدم مربع البحث.',
      nothing: 'لم أفهم. قل: افتح المفقودات، ابحث عن مظلة، افتح إعلاناتي.',
      offline: 'المساعد الصوتي غير متاح الآن. استخدم مربع البحث.',
      home: 'أنا في الصفحة الرئيسية.',
      myAds: 'هذه إعلاناتك.',
      matching: 'فتحت أداة المطابقة لأول نتيجة.',
      noMatch: 'لا توجد نتيجة للمطابقة بعد. ابحث أولاً.',
      stopped: 'أوقفت الاستماع.',
      more: 'أعرض المزيد من النتائج.',
      all: 'هذه نهاية القائمة.',
      list: function (kind, n) { return 'أنا الآن في قائمة ' + kind + '. ' + n + ' إعلان.'; },
      search: function (q, n) { return 'بحثت عن ' + q + ' ووجدت ' + n + ' إعلان. أي شيء آخر؟'; },
      category: function (c, n) { return 'رشحت حسب ' + c + '. ' + n + ' إعلان.'; },
      result: function (n, title, place) { return 'النتيجة ' + n + ' هي ' + title + '، ' + place + '.'; },
      formReady: function (title) { return 'ملأت الاستمارة بـ ' + title + '. راجعها واضغط نشر عندما تكون صحيحة.'; },
      colourLabel: 'اللون',
      formSignIn: 'سجّل الدخول أولاً وسأملأ الاستمارة لك.',
      noResult: function (n) { return 'لا توجد نتيجة رقم ' + n + ' في هذه القائمة.'; }
    }
  };

  var WORDS = {
    en: { lost: 'lost items', found: 'found items' },
    tr: { lost: 'kayıp eşya', found: 'bulunan eşya' },
    ar: { lost: 'المفقودات', found: 'الموجودات' }
  };

  var LANG = localStorage.getItem('fi-voice-lang') || 'en';
  var panel, micBtn, heardEl, replyEl, statusEl, retryBtn;
  var lastHeard = '';
  var heardSomething = false;
  var errored = false;
  var restarts = 0;
  var recognition = null;
  var listening = false;
  var watchdog = null;

  function siteLang() {
    var saved = localStorage.getItem('fi-lang') || 'en';
    return TEXT[saved] ? saved : 'en';
  }

  function t() {
    return TEXT[LANG];
  }

  function wait(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function buildUi() {
    var style = document.createElement('style');
    style.textContent = [
      '.voice-btn{position:fixed;left:24px;bottom:24px;z-index:60;display:flex;align-items:center;justify-content:center;',
      'width:64px;height:64px;padding:0;border-radius:50%;border:1px solid rgba(255,255,255,.22);cursor:pointer;',
      'background:linear-gradient(140deg,#1d4ed8,#0ea5e9);color:#fff;font-weight:600;font-size:14px;',
      'box-shadow:0 12px 30px rgba(8,20,50,.35)}',
      '.voice-btn:hover{transform:translateY(-1px)}',
      '.voice-btn.live{background:linear-gradient(140deg,#dc2626,#f97316);animation:voice-pulse 1.2s ease-in-out infinite}',
      '.voice-btn .voice-icon{font-size:27px;line-height:1}',
      '@keyframes voice-pulse{0%,100%{box-shadow:0 0 0 0 rgba(220,38,38,.55)}50%{box-shadow:0 0 0 12px rgba(220,38,38,0)}}',
      '.voice-panel{position:fixed;left:24px;bottom:92px;z-index:61;width:min(360px,calc(100vw - 32px));',
      'padding:16px 18px;border-radius:16px;background:rgba(12,22,40,.96);color:#eaf1ff;',
      'border:1px solid rgba(255,255,255,.14);box-shadow:0 18px 40px rgba(4,10,24,.45);font-size:14px;line-height:1.45}',
      '.voice-panel h4{margin:0 0 6px;font-size:13px;letter-spacing:.08em;text-transform:uppercase;opacity:.7}',
      '.voice-panel p{margin:0 0 6px}',
      '.voice-panel .heard{font-weight:600}',
      '.voice-panel .retry{margin:2px 0 8px;border:1px solid rgba(255,255,255,.28);background:transparent;',
      'color:#dce8ff;border-radius:999px;padding:3px 12px;font-size:12px;cursor:pointer}',
      '.voice-panel .retry:hover{background:rgba(255,255,255,.1)}',
      '.voice-panel small{display:block;opacity:.65;margin-top:8px}',
      '.voice-panel .langs{display:flex;gap:6px;margin:0 0 10px}',
      '.voice-panel .langs button{border:1px solid rgba(255,255,255,.25);background:transparent;color:#dce8ff;',
      'border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}',
      '.voice-panel .langs button.on{background:#2563eb;border-color:#2563eb;color:#fff}',
      '.voice-panel .close{position:absolute;top:8px;right:10px;background:none;border:0;color:#cfe0ff;',
      'font-size:18px;cursor:pointer;line-height:1}',
      '@media(max-width:640px){.voice-btn{left:12px;bottom:78px;width:58px;height:58px}.voice-btn .voice-icon{font-size:25px}.voice-panel{left:12px;bottom:146px}}'
    ].join('');
    document.head.appendChild(style);

    micBtn = document.createElement('button');
    micBtn.id = 'voiceBtn';
    micBtn.className = 'voice-btn';
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', 'Voice assistant');
    micBtn.innerHTML = '<span class="voice-icon" aria-hidden="true">&#127908;</span>';
    document.body.appendChild(micBtn);

    panel = document.createElement('div');
    panel.id = 'voicePanel';
    panel.className = 'voice-panel';
    panel.hidden = true;
    panel.innerHTML =
      '<button class="close" type="button" aria-label="Close">&times;</button>' +
      '<div class="langs">' +
        '<button type="button" data-lang="tr">Türkçe</button>' +
        '<button type="button" data-lang="en">English</button>' +
        '<button type="button" data-lang="ar">العربية</button>' +
      '</div>' +
      '<h4 class="voice-title"></h4>' +
      '<p class="status"></p>' +
      '<p class="heard"></p>' +
      '<button class="retry" type="button" hidden></button>' +
      '<p class="reply"></p>' +
      '<small class="hint"></small>';
    document.body.appendChild(panel);

    statusEl = panel.querySelector('.status');
    heardEl = panel.querySelector('.heard');
    replyEl = panel.querySelector('.reply');
    retryBtn = panel.querySelector('.retry');
    retryBtn.addEventListener('click', function () {
      if (lastHeard) run(lastHeard);
      else start();
    });

    micBtn.addEventListener('click', function () {
      if (listening) stop();
      else start();
    });
    panel.querySelector('.close').addEventListener('click', function () {
      panel.hidden = true;
    });
    Array.prototype.slice.call(panel.querySelectorAll('.langs button')).forEach(function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
    });
    relabel();
  }

  function setLang(code) {
    if (!TEXT[code]) return;
    LANG = code;
    localStorage.setItem('fi-voice-lang', code);
    stop();
    relabel();
    show('', '', '');
  }

  function relabel() {
    if (!micBtn) return;
    Array.prototype.slice.call(panel.querySelectorAll('.langs button')).forEach(function (b) {
      b.className = b.getAttribute('data-lang') === LANG ? 'on' : '';
    });
    micBtn.title = t().mic;
    micBtn.setAttribute('aria-label', t().title);
    panel.querySelector('.voice-title').textContent = t().title;
    panel.querySelector('.hint').textContent = t().hint;
  }

  function show(status, heard, reply) {
    panel.hidden = false;
    if (status !== undefined) statusEl.textContent = status;
    if (heard !== undefined) heardEl.textContent = heard ? t().heard + ': "' + heard + '"' : '';
    if (reply !== undefined) replyEl.textContent = reply;
    if (retryBtn) {
      retryBtn.hidden = !(lastHeard && !listening);
      retryBtn.textContent = t().retry;
    }
  }

  function speak(text) {
    if (!text) return;
    try {
      window.speechSynthesis.cancel();
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANG_TAGS[LANG];
      utterance.rate = 1;
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      // speaking is a nicety; the panel already shows the answer
    }
  }

  function answer(text) {
    replyEl.textContent = text;
    speak(text);
    return text;
  }

  function clickPage(page) {
    var button = document.querySelector('[data-page="' + page + '"]');
    if (button) button.click();
  }

  function setInput(selector, value) {
    var input = document.querySelector(selector);
    if (!input) return false;
    input.focus();
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    return true;
  }

  function setSelect(selector, value) {
    var select = document.querySelector(selector);
    if (!select) return false;
    select.value = value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }

  function countCards() {
    return document.querySelectorAll('#results .item-card').length;
  }

  function cards() {
    return Array.prototype.slice.call(document.querySelectorAll('#results .item-card'));
  }

  async function openExplore() {
    if (!document.querySelector('#results')) {
      clickPage('explore');
      await wait(500);
    }
  }

  async function execute(action, params) {
    params = params || {};
    if (action === 'open_home') {
      clickPage('home');
      await wait(400);
      return answer(t().home);
    }

    if (action === 'open_lost' || action === 'open_found') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', action === 'open_lost' ? 'lost' : 'found');
      await wait(500);
      var kind = action === 'open_lost' ? 'lost' : 'found';
      return answer(t().list(WORDS[LANG][kind], countCards()));
    }

    if (action === 'open_my_ads') {
      clickPage('my');
      await wait(500);
      return answer(t().myAds);
    }

    if (action === 'open_matching') {
      await openExplore();
      var matchButton = document.querySelector('#results [data-match]');
      if (!matchButton) return answer(t().noMatch);
      matchButton.click();
      await wait(800);
      return answer(t().matching);
    }

    if (action === 'search_name' || action === 'search_colour' || action === 'search_place') {
      clickPage('explore');
      await wait(500);
      setInput('#search', params.q || '');
      await wait(1500);
      return answer(t().search(params.q || '', countCards()));
    }

    if (action === 'filter_category') {
      clickPage('explore');
      await wait(500);
      setSelect('#categoryFilter', params.category);
      await wait(500);
      var shown = (t().categories && t().categories[params.category]) || params.category;
      return answer(t().category(shown, countCards()));
    }

    if (action === 'open_result') {
      await openExplore();
      var list = cards();
      var index = (params.n || 1) - 1;
      if (!list.length || !list[index]) return answer(t().noResult(params.n || 1));
      list[index].scrollIntoView({ behavior: 'smooth', block: 'center' });
      await wait(500);
      var titleEl = list[index].querySelector('h3');
      var placeEl = list[index].querySelector('.item-foot');
      return answer(t().result(params.n || 1, titleEl ? titleEl.textContent.trim() : '', placeEl ? placeEl.textContent.trim() : ''));
    }

    if (action === 'next_page') {
      await openExplore();
      var total = cards().length;
      var more = window.scrollY + window.innerHeight + 40 < document.body.scrollHeight;
      if (more) {
        window.scrollBy({ top: Math.round(window.innerHeight * 0.8), behavior: 'smooth' });
        await wait(600);
        return answer(t().more + ' ' + total + ' ads in this list.');
      }
      return answer(t().all + ' ' + total + ' ads.');
    }

    if (action === 'post_item') {
      clickPage('report');
      await wait(600);
      var form = document.querySelector('#reportForm');
      if (!form) return answer(t().formSignIn);
      var titleInput = form.querySelector('input[name=title]');
      var placeInput = form.querySelector('input[name=location]');
      var descriptionInput = form.querySelector('textarea[name=description]');
      var categorySelect = form.querySelector('select[name=category]');
      var typeSelect = form.querySelector('select[name=type]');
      if (typeSelect && params.type) {
        typeSelect.value = params.type;
        typeSelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (categorySelect && params.category) {
        categorySelect.value = params.category;
        categorySelect.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (titleInput) setInput('#reportForm input[name=title]', params.title || '');
      if (placeInput && params.place) setInput('#reportForm input[name=location]', params.place);
      if (descriptionInput) {
        var parts = [];
        if (params.description) parts.push(params.description);
        if (params.colour) parts.push(t().colourLabel + ': ' + params.colour + '.');
        setInput('#reportForm textarea[name=description]', parts.join(' '));
      }
      form.scrollIntoView({ behavior: 'smooth', block: 'center' });
      await wait(400);
      return answer(t().formReady(params.title || ''));
    }

    if (action === 'open_explore') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', 'all');
      setSelect('#categoryFilter', 'all');
      await wait(400);
      return answer(t().explore(countCards()));
    }

    if (action === 'filter_type') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', params.type || 'all');
      await wait(500);
      var kind = params.type === 'lost' ? WORDS[LANG].lost : params.type === 'found' ? WORDS[LANG].found : (LANG === 'tr' ? 'hepsi' : LANG === 'ar' ? 'الكل' : 'all items');
      return answer(t().filterType(kind, countCards()));
    }

    if (action === 'open_profile') {
      if (!sessionStorage.getItem('fi-token')) return answer(t().signedOut);
      window.location.href = '/profile.html';
      return answer(t().profile);
    }

    if (action === 'open_notifications') {
      var bell = document.getElementById('fi-bell');
      if (bell) {
        bell.click();
        return answer(t().notifications);
      }
      return answer(t().nothing);
    }

    if (action === 'open_saved') {
      var savedBtn = document.getElementById('fiSaved');
      if (savedBtn) {
        savedBtn.click();
        return answer(t().saved);
      }
      return answer(t().nothing);
    }

    if (action === 'open_stats') {
      clickPage('insights');
      await wait(500);
      return answer(t().stats);
    }

    if (action === 'open_post') {
      clickPage('report');
      await wait(600);
      return answer(t().post);
    }

    if (action === 'clarify') {
      var asked = params.question || t().nothing;
      answer(asked);
      var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (Recognition) {
        await wait(1400);
        start();
      }
      return asked;
    }

    if (action === 'stop_listening') {
      stop();
      return answer(t().stopped);
    }

    return answer(t().nothing);
  }

  async function run(heard) {
    var text = String(heard || '').trim();
    if (!text) return;
    lastHeard = text;
    show(t().thinking, text, '');
    var reply;
    try {
      var response = await fetch('/api/ai/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, lang: LANG })
      });
      reply = await response.json();
    } catch (e) {
      return answer(t().offline);
    }
    if (!response.ok || !reply || !reply.action) return answer(t().offline);
    statusEl.textContent = '';
    return execute(reply.action, reply.params || {});
  }

  function start() {
    var Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Recognition) {
      show('', '', t().noSpeech);
      return;
    }
    try {
      recognition = new Recognition();
      recognition.lang = LANG_TAGS[LANG];
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.continuous = false;
      recognition.onspeechstart = function () {
        heardSomething = true;
        clearTimeout(watchdog);
      };
      recognition.onspeechend = function () {
        try { recognition.stop(); } catch (e) { /* already stopped */ }
      };
      recognition.onstart = function () {
        clearTimeout(watchdog);
        heardSomething = false;
        errored = false;
        listening = true;
        micBtn.classList.add('live');
        show(t().listening, '', '');
      };
      recognition.onresult = function (event) {
        clearTimeout(watchdog);
        heardSomething = true;
        var said = event.results[0][0].transcript;
        show('', said, t().thinking);
        run(said);
      };
      recognition.onerror = function (event) {
        clearTimeout(watchdog);
        errored = true;
        listening = false;
        micBtn.classList.remove('live');
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') show('', '', t().blocked);
        else if (event.error === 'no-speech') show('', '', t().nothing);
        else show('', '', t().noSpeech);
      };
      recognition.onend = function () {
        listening = false;
        micBtn.classList.remove('live');
        // Chrome sometimes ends the turn before any speech arrives; give it two more tries.
        if (!heardSomething && !errored && restarts < 2) {
          restarts++;
          try { recognition.start(); } catch (e) { /* give up quietly */ }
        }
      };
      show(t().listening, '', '');
      recognition.start();
      // Some browsers never report a blocked microphone, they just stay silent.
      // Wait long enough for speech to start before calling the mic blocked.
      restarts = 0;
      clearTimeout(watchdog);
      watchdog = setTimeout(function () {
        if (!heardSomething) {
          show('', '', t().blocked);
          stop();
        }
      }, 12000);
    } catch (e) {
      show('', '', t().noSpeech);
    }
  }

  function stop() {
    clearTimeout(watchdog);
    if (recognition) {
      try { recognition.stop(); } catch (e) { /* already stopped */ }
    }
    listening = false;
    if (micBtn) micBtn.classList.remove('live');
  }

  function mount() {
    if (!localStorage.getItem('fi-voice-lang')) LANG = siteLang();
    if (!document.getElementById('voiceBtn')) buildUi();
    relabel();
  }

  window.FindItVoice = { run: run, start: start, stop: stop, execute: execute, mount: mount };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  document.addEventListener('click', function () {
    setTimeout(relabel, 300);
  });
})();
