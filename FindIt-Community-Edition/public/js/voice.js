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
      listening: 'Microphone on, recording...',
      tapToTalk: 'Tap the mic to talk.',
      modeTap: 'Tap to talk',
      modeHands: 'Hands-free in this tab',
      hintHands: 'Microphone on. Say "Hey FindIt" while this page is in front.',
      handsNotice: 'Hands-free keeps your microphone on while this page is in front and sends what you say to an AI service to understand it.',
      handsTurnOn: 'Turn on',
      handsCancel: 'Cancel',
      modeDict: 'Dictation',
      dictHint: 'Tap the mic, then talk. Your words go into the message box and send themselves.',
      dictOn: 'Dictation is on. Talk, then stop; it sends by itself.',
      muteOn: 'Sound off',
      muteOff: 'Sound on',
      gotIt: 'Got it.',
      heardNothing: 'I did not hear anything. Tap the mic and talk.',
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
      ask: 'Type or speak',
      send: 'Send',
      quietMic: 'Your microphone is very quiet. Move closer, check the input level, or type the command below.',
      quietMic: 'Your microphone is very quiet. Move closer, check the input level, or type the command below.',
      pageNames: { home: 'home page', explore: 'explore page', report: 'post page', my: 'my reports page', insights: 'stats page', dashboard: 'dashboard', ai: 'AI studio', feedback: 'feedback page', support: 'support page' },
      filterWords: { all: 'all items', lost: 'lost only', found: 'found only' },
      sortWords: { newest: 'newest first', oldest: 'oldest first' },
      actionsList: 'Search, change the filter, open an item, post an item, or go home.',
      actionsHome: 'Open the item list, post an item, read the stats, or leave feedback.',
      describe: function (pageName, count, filterName, sortName, actions) { return 'You are on the ' + pageName + '. ' + count + ' items are showing, ' + filterName + ', ' + sortName + '. You can: ' + actions; },
      status: function (pageName, count, filterName, sortName) { return 'You are on the ' + pageName + '. ' + count + ' items, ' + filterName + ', ' + sortName + '.'; },
      formReadBack: function (title, place, category, type, description) { var parts = ['Title: ' + title]; if (place) parts.push('place: ' + place); if (category) parts.push('category: ' + category); if (type) parts.push('type: ' + type); if (description) parts.push('description: ' + description); return 'I filled the form. ' + parts.join(', ') + '. Check it and tap Publish when it looks right.'; },
      close: 'Close',
      recording: 'Recording',
      micReady: 'Mic ready',
      ttsOn: 'spoken replies on',
      ttsOff: 'spoken replies unavailable',
      transcribing: 'Recording done, transcribing...',
      noSpeech: 'I did not hear anything. Tap the mic and speak right after it lights up.',
      assistant: 'FindIt Assistant',
      wakeToggle: 'Listen: Hey FindIt',
      wakeHint: 'Say "Hey FindIt" while this panel is open. The mic button works anywhere.',
      wakeOn: 'listening for "Hey FindIt"',
      wakeOff: 'wake word off',
      wakeHeard: "I hear you",
      wakeListening: 'Listening again…',
      wakeBlocked: 'This browser cannot listen for the wake word. The mic button still works.',
      wakeDenied: 'Microphone blocked. Allow the microphone for this site in Chrome, then come back to this tab.',
      wakeNoDevice: 'No microphone was found. Plug one in, then tap the mic once.',
      wakeNetwork: 'The speech service could not be reached. Check the connection, then tap the mic once.',
      wakeService: 'Chrome could not reach its speech service, so the wake word is off. The mic button still works.',
      shortcut: 'Press / to open this panel, Esc to close it.',
      micSpeak: 'Speak',
      micStop: 'Stop',
      didNotCatch: 'I did not catch that. Say it again.',
      wakeTap: 'Tap the mic once so the browser lets the assistant listen.',
      wakePending: 'wake word waiting for the mic',
      noVoice: 'This browser has no voice to speak with, so the answers are text only.',
      hint: 'Try: open lost items, search for umbrella, open my ads',
      categories: { Electronics: 'electronics', Accessories: 'accessories', Keys: 'keys', Bags: 'bags', Documents: 'documents', Other: 'other' },
      noSpeech: 'This browser cannot listen. Use the search box instead.',
      blocked: 'The microphone is blocked. Allow it in your browser, or use the search box.',
      nothing: 'I did not catch that. Say it again.',
      offline: 'The voice assistant is not available right now. Use the search box.',
      home: 'I am on the home page.',
      onMyWayHome: 'Going to the home page.',
      onMyWayPage: function (n) { return 'Opening ' + n + '.'; },
      goingBack: 'Going back.',
      closingPanel: 'Closing the assistant.',
      signingIn: 'Opening the sign in page.',
      signingOut: 'Signing you out.',
      onPage: function (n) { return 'You are on the ' + n + ' page.'; },
      pageLabels: { home: 'home', explore: 'explore', lost: 'lost items', found: 'found items', my: 'my reports', dashboard: 'dashboard', report: 'report an item', ai: 'AI Studio', feedback: 'community feedback', support: 'customer service', insights: 'insights', matching: 'possible matches', account: 'my account', notifications: 'notifications', saved: 'saved items' },
      onMyWayLost: 'Opening the lost items.',
      onMyWayFound: 'Opening the found items.',
      onMyWayAds: 'Opening your reports.',
      onMyWayMatching: 'Opening the matching tool.',
      onMyWayExplore: 'Opening the explore page.',
      onMyWaySearch: function (q) { return 'Searching for ' + q + '.'; },
      onMyWayFilter: function (c) { return 'Filtering by ' + c + '.'; },
      myAds: 'These are your own reports.',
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
      tapToTalk: 'Konuşmak için mikrofona dokun.',
      modeTap: 'Dokunarak konuş',
      modeHands: 'Bu sekmede serbest',
      hintHands: 'Mikrofon açık. Bu sayfa açıkken "Hey FindIt" de.',
      handsNotice: 'Serbest mod, bu sayfa açıkken mikrofonu açık tutar ve söylediklerinizi anlamak için bir yapay zeka servisine gönderir.',
      handsTurnOn: 'Aç',
      handsCancel: 'Vazgeç',
      modeDict: 'Dikte',
      dictHint: 'Mikrofona dokun ve konuş. Sözlerin mesaj kutusuna yazılır ve kendiliğinden gönderilir.',
      dictOn: 'Dikte açık. Konuş ve dur; kendisi gönderir.',
      muteOn: 'Sesi kapat',
      muteOff: 'Sesi aç',
      gotIt: 'Anladım.',
      heardNothing: 'Bir şey duymadım. Mikrofona dokunup konuş.',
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
      ask: 'Yaz veya konuş',
      send: 'Gönder',
      quietMic: 'Mikrofon çok sessiz. Biraz yaklaş, giriş seviyesini kontrol et ya da aşağıya komutu yaz.',
      quietMic: 'Mikrofon çok sessiz. Biraz yaklaş, giriş seviyesini kontrol et ya da aşağıya komutu yaz.',
      pageNames: { home: 'ana sayfadasın', explore: 'keşfet sayfasındasın', report: 'ilan verme sayfasındasın', my: 'ilanlarım sayfasındasın', insights: 'istatistikler sayfasındasın', dashboard: 'paneldesin', ai: 'yapay zekâ stüdyosundasın', feedback: 'geri bildirim sayfasındasın', support: 'destek sayfasındasın' },
      filterWords: { all: 'tüm ilanlar', lost: 'sadece kayıp', found: 'sadece bulunan' },
      sortWords: { newest: 'en yeni önce', oldest: 'en eski önce' },
      actionsList: 'Arama yapabilir, filtreyi değiştirebilir, bir ilanı açabilir, ilan verebilir veya ana sayfaya gidebilirsin.',
      actionsHome: 'İlan listesini açabilir, ilan verebilir, istatistikleri okuyabilir veya geri bildirim bırakabilirsin.',
      describe: function (pageName, count, filterName, sortName, actions) { return pageName + '. ' + count + ' ilan görünüyor, ' + filterName + ', ' + sortName + '. ' + actions; },
      status: function (pageName, count, filterName, sortName) { return pageName + '. ' + count + ' ilan, ' + filterName + ', ' + sortName + '.'; },
      formReadBack: function (title, place, category, type, description) { var parts = ['Başlık: ' + title]; if (place) parts.push('yer: ' + place); if (category) parts.push('kategori: ' + category); if (type) parts.push('tür: ' + type); if (description) parts.push('açıklama: ' + description); return 'Formu doldurdum. ' + parts.join(', ') + '. Kontrol et ve doğruysa Yayınla düğmesine bas.'; },
      close: 'Kapat',
      recording: 'Kayıt ediyor',
      micReady: 'Mikrofon hazır',
      ttsOn: 'sesli yanıt açık',
      ttsOff: 'sesli yanıt yok',
      transcribing: 'Kaydın yazıya çevriliyor...',
      noSpeech: 'Hiçbir şey duymadım. Mikrofona dokun ve ışık yanınca konuş.',
      assistant: 'FindIt Asistanı',
      wakeToggle: 'Dinle: Hey FindIt',
      wakeHint: 'Bu panel acikken "Hey FindIt" de. Mikrofon dugmesi her yerde calisir.',
      wakeOn: '"Hey FindIt" dinleniyor',
      wakeOff: 'uyandırma sözcüğü kapalı',
      wakeHeard: 'Seni duyuyorum',
      wakeListening: 'Yeniden dinliyorum…',
      wakeBlocked: 'Bu tarayıcı uyandırma sözcüğünü dinleyemiyor. Mikrofon düğmesi çalışmaya devam eder.',
      wakeDenied: 'Mikrofon engelli. Chrome icinde bu site icin mikrofona izin ver, sonra bu sekmeye don.',
      wakeNoDevice: 'Mikrofon bulunamadı. Bir mikrofon bağla ve mikrofona bir kez dokun.',
      wakeNetwork: 'Konuşma servisine ulaşılamadı. Bağlantını kontrol et ve mikrofona bir kez dokun.',
      wakeService: 'Chrome konuşma servisine ulaşamadı, uyandırma sözcüğü kapalı. Mikrofon düğmesi çalışmaya devam eder.',
      shortcut: 'Paneli açmak için /, kapatmak için Esc.',
      micSpeak: 'Konuş',
      micStop: 'Durdur',
      didNotCatch: 'Anlayamadım. Tekrar dene veya komutu aşağıya yaz.',
      wakeTap: 'Tarayıcının dinlemesine izin vermek için mikrofona bir kez dokun.',
      wakePending: 'uyandırma sözcüğü mikrofonu bekliyor',
      noVoice: 'Bu tarayıcıda konuşacak bir ses yok, yanıtlar sadece yazı olarak görünecek.',
      hint: 'Dene: kayıp eşyaları aç, şemsiye ara, ilanlarımı aç',
      categories: { Electronics: 'elektronik', Accessories: 'aksesuar', Keys: 'anahtarlar', Bags: 'çantalar', Documents: 'belgeler', Other: 'diğer' },
      noSpeech: 'Bu tarayıcı dinleyemiyor. Arama kutusunu kullanabilirsin.',
      blocked: 'Mikrofon kapalı. Tarayıcıdan izin ver veya arama kutusunu kullan.',
      nothing: 'Anlayamadım. Tekrar söyle.',
      offline: 'Sesli asistan şu an çalışmıyor. Arama kutusunu kullan.',
      home: 'Ana sayfadayım.',
      onMyWayHome: 'Ana sayfaya gidiyorum.',
      onMyWayPage: function (n) { return n + ' açıyorum.'; },
      goingBack: 'Geri dönüyorum.',
      closingPanel: 'Asistanı kapatıyorum.',
      signingIn: 'Giriş sayfasını açıyorum.',
      signingOut: 'Çıkış yapıyorum.',
      onPage: function (n) { return n + ' sayfasındasın.'; },
      pageLabels: { home: 'ana sayfa', explore: 'keşfet', lost: 'kayıp eşyalar', found: 'bulunan eşyalar', my: 'ilanların', dashboard: 'panel', report: 'ilan verme', ai: 'yapay zeka stüdyosu', feedback: 'topluluk geri bildirimi', support: 'müşteri hizmetleri', insights: 'istatistikler', matching: 'eşleştirme', account: 'hesabın', notifications: 'bildirimler', saved: 'kaydedilenler' },
      onMyWayLost: 'Kayıp eşyaları açıyorum.',
      onMyWayFound: 'Bulunan eşyaları açıyorum.',
      onMyWayAds: 'Raporlarını açıyorum.',
      onMyWayMatching: 'Eşleştirme aracını açıyorum.',
      onMyWayExplore: 'Keşfet sayfasını açıyorum.',
      onMyWaySearch: function (q) { return q + ' için arıyorum.'; },
      onMyWayFilter: function (c) { return c + ' için filtreliyorum.'; },
      myAds: 'Bunlar senin raporların.',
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
      tapToTalk: 'اضغط الميكروفون لتتكلم.',
      modeTap: 'اضغط لتتكلم',
      modeHands: 'بدون يد في هذا التبويب',
      hintHands: 'الميكروفون شغال. قل "Hey FindIt" وهذه الصفحة مفتوحة.',
      handsNotice: 'الوضع بدون يد يبقي الميكروفون مفتوحا ما دامت هذه الصفحة في المقدمة، ويرسل ما تقوله إلى خدمة ذكاء اصطناعي لتفهمه.',
      handsTurnOn: 'تشغيل',
      handsCancel: 'إلغاء',
      modeDict: 'إملاء',
      dictHint: 'اضغط الميكروفون وتكلم. كلامك يكتب في مربع الرسالة ويُرسل وحده.',
      dictOn: 'الإملاء شغال. تكلم ثم اسكت، يرسل لوحده.',
      muteOn: 'إسكات الصوت',
      muteOff: 'تشغيل الصوت',
      gotIt: 'فهمت.',
      heardNothing: 'لم أسمع شيئاً. اضغط الميكروفون وتكلم.',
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
      ask: 'اكتب أو تكلم',
      send: 'إرسال',
      quietMic: 'الميكروفون خافت جداً. اقترب أكثر أو اكتب الأمر في الأسفل.',
      quietMic: 'الميكروفون خافت جداً. اقترب أكثر أو اكتب الأمر في الأسفل.',
      pageNames: { home: 'الصفحة الرئيسية', explore: 'صفحة الاستكشاف', report: 'صفحة النشر', my: 'صفحة إعلاناتي', insights: 'صفحة الإحصائيات', dashboard: 'لوحة التحكم', ai: 'استوديو الذكاء', feedback: 'صفحة الملاحظات', support: 'صفحة الدعم' },
      filterWords: { all: 'كل الإعلانات', lost: 'المفقود فقط', found: 'الموجود فقط' },
      sortWords: { newest: 'الأحدث أولاً', oldest: 'الأقدم أولاً' },
      actionsList: 'أن تبحث، أو تغيّر الفلتر، أو تفتح إعلاناً، أو تنشر إعلاناً، أو تعود للرئيسية.',
      actionsHome: 'أن تفتح قائمة الإعلانات، أو تنشر إعلاناً، أو تقرأ الإحصائيات، أو تترك ملاحظة.',
      describe: function (pageName, count, filterName, sortName, actions) { return 'أنت في ' + pageName + '. ' + count + ' إعلاناً معروض، ' + filterName + '، ' + sortName + '. يمكنك ' + actions; },
      status: function (pageName, count, filterName, sortName) { return 'أنت في ' + pageName + '. ' + count + ' إعلاناً، ' + filterName + '، ' + sortName + '.'; },
      formReadBack: function (title, place, category, type, description) { var parts = ['العنوان: ' + title]; if (place) parts.push('المكان: ' + place); if (category) parts.push('الفئة: ' + category); if (type) parts.push('النوع: ' + type); if (description) parts.push('الوصف: ' + description); return 'ملأت الاستمارة. ' + parts.join('، ') + '. راجعها واضغط نشر.'; },
      close: 'إغلاق',
      recording: 'يسجل',
      micReady: 'الميكروفون جاهز',
      ttsOn: 'الردود الصوتية متاحة',
      ttsOff: 'الردود الصوتية غير متاحة',
      transcribing: 'أحوّل تسجيلك إلى نص...',
      noSpeech: 'لم أسمع شيئاً. اضغط الميكروفون وتكلم مباشرة بعد أن يضيء.',
      assistant: 'مساعد FindIt',
      wakeToggle: 'استمع: Hey FindIt',
      wakeHint: 'قل "Hey FindIt" وهذه اللوحة مفتوحة. زر الميكروفون يعمل في أي صفحة.',
      wakeOn: 'أستمع إلى "Hey FindIt"',
      wakeOff: 'كلمة التنبيه متوقفة',
      wakeHeard: 'أنا أسمع',
      wakeListening: 'أستمع مرة أخرى…',
      wakeBlocked: 'هذا المتصفح لا يستطيع الاستماع لكلمة التنبيه. زر الميكروفون يعمل.',
      wakeDenied: 'الميكروفون محظور. اسمح بالميكروفون لهذا الموقع في كروم ثم ارجع إلى هذا التبويب.',
      wakeNoDevice: 'لم أجد ميكروفوناً. وصّل واحداً ثم اضغط الميكروفون مرة واحدة.',
      wakeNetwork: 'تعذّر الوصول إلى خدمة الكلام. تحقق من الاتصال ثم اضغط الميكروفون مرة واحدة.',
      wakeService: 'لم يستطع كروم الوصول إلى خدمة الكلام، لذا كلمة التنبيه متوقفة. زر الميكروفون يعمل.',
      shortcut: 'اضغط / لفتح اللوحة و Esc لإغلاقها.',
      micSpeak: 'تكلم',
      micStop: 'توقف',
      didNotCatch: 'لم أفهم. حاول مرة أخرى أو اكتب الأمر أدناه.',
      wakeTap: 'اضغط الميكروفون مرة واحدة ليسمح المتصفح بالاستماع.',
      wakePending: 'كلمة التنبيه بانتظار الميكروفون',
      noVoice: 'لا يوجد صوت في هذا المتصفح، لذا ستظهر الردود كنص فقط.',
      hint: 'جرب: افتح المفقودات، ابحث عن مظلة، افتح إعلاناتي',
      categories: { Electronics: 'الإلكترونيات', Accessories: 'الإكسسوارات', Keys: 'المفاتيح', Bags: 'الشنط', Documents: 'المستندات', Other: 'أخرى' },
      noSpeech: 'هذا المتصفح لا يستطيع الاستماع. استخدم مربع البحث.',
      blocked: 'الميكروفون محظور. اسمح به من المتصفح أو استخدم مربع البحث.',
      nothing: 'لم أفهم. قل مرة أخرى.',
      offline: 'المساعد الصوتي غير متاح الآن. استخدم مربع البحث.',
      home: 'أنا في الصفحة الرئيسية.',
      onMyWayHome: 'أذهب إلى الصفحة الرئيسية.',
      onMyWayPage: function (n) { return 'أفتح ' + n + '.'; },
      goingBack: 'أرجع للخلف.',
      closingPanel: 'أغلق المساعد.',
      signingIn: 'أفتح صفحة الدخول.',
      signingOut: 'أسجّل خروجك.',
      onPage: function (n) { return 'أنت في صفحة ' + n + '.'; },
      pageLabels: { home: 'الرئيسية', explore: 'الاستكشاف', lost: 'المفقودات', found: 'الموجودات', my: 'إعلاناتك', dashboard: 'لوحة التحكم', report: 'الإبلاغ عن غرض', ai: 'استوديو الذكاء الاصطناعي', feedback: 'تقييمات المجتمع', support: 'خدمة العملاء', insights: 'الإحصائيات', matching: 'المطابقة', account: 'حسابك', notifications: 'الإشعارات', saved: 'المحفوظات' },
      onMyWayLost: 'أفتح المفقودات.',
      onMyWayFound: 'أفتح الموجودات.',
      onMyWayAds: 'أفتح تقاريرك.',
      onMyWayMatching: 'أفتح أداة المطابقة.',
      onMyWayExplore: 'أفتح صفحة الاستكشاف.',
      onMyWaySearch: function (q) { return 'أبحث عن ' + q + '.'; },
      onMyWayFilter: function (c) { return 'أرشح حسب ' + c + '.'; },
      myAds: 'هذه تقاريرك.',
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
  var panel, micBtn, heardEl, replyEl, statusEl, stateEl, retryBtn, askInput, askSend;
  var handsNoteEl = null, handsYesEl = null, handsNoEl = null;
  var ttsReady = false;
  var voices = [];
  var startFinish = null;
  var recChunks = [];
  var micStream = null;
  var meterTimer = null;
  var turn = 0;
  var wakeToggle = null;
  var shortcutEl = null;
  var wakeOn = true;
  // What he asked for (kept), separate from whether the browser is listening right now.
  var wakeWanted = false;
  var wakeNoteKey = '';
  var wakeRec = null;
  var wakeBusy = false;
  var wakeErrors = 0;
  var wakeEnds = 0;
  // Nothing listens until he has actually opened the panel in this page view.
  var panelUsed = false;
  var wakeNeedsGesture = false;
  var panelMic = null;
  var lastLoggedHeard = '';
  var embedTimer = null;
  var lastHeard = '';
  var heardSomething = false;
  var errored = false;
  var restarts = 0;
  var mediaRecorder = null;
  var listening = false;
  var watchdog = null;

  function siteLang() {
    var saved = localStorage.getItem('fi-lang') || 'en';
    return TEXT[saved] ? saved : 'en';
  }

  // The language he last picked in the panel header (dictate.js keeps it). A
  // confirmation of a page move has to come back in that language, the same way the
  // chat answers do, whatever language the sentence itself is written in.
  function pickedLang() {
    var l = '';
    try { l = (window.fiPickedLang && window.fiPickedLang()) || ''; } catch (e) { l = ''; }
    if (!l) l = localStorage.getItem('fi-voice-lang') || '';
    return TEXT[l] ? l : siteLang();
  }

  // The answer follows the language he typed or spoke. The panel's own language
  // is only the fallback when the sentence itself gives no clue.
  var answerLang = null;
  // How the microphone is opened: 'tap' (the default: the microphone stays closed
  // until the visitor presses the mic button) or 'hands' (hands-free, only after the
  // visitor turned it on themselves).
  var voiceMode = 'tap';
  try {
    var savedVoiceMode = localStorage.getItem('fi-voice-mode');
    if (savedVoiceMode === 'hands' || savedVoiceMode === 'dictation') voiceMode = savedVoiceMode;
  } catch (e) { voiceMode = 'tap'; }
  // Dictation: the microphone opens only when he presses the mic button, and each
  // finished sentence is typed into the message field and sent by itself.
  var dictationOn = false;

  function detectLang(text) {
    var s = String(text || '');
    if (/[\u0600-\u06FF]/.test(s)) return 'ar';
    if (/[çğıöşüÇĞİÖŞÜ]/.test(s)) return 'tr';
    if (/\b(merhaba|selam|bugun|bugün|hava|nasil|nasıl|bul|bulur|ara|kayip|kayıp|esya|eşya|ac|aç|goster|göster|lutfen|lütfen|evet|hayir|hayır|ilan|ilanlar|semsiye|şemsiye|anahtar|canta|çanta)\b/i.test(s)) return 'tr';
    if (/[a-z]/i.test(s)) return 'en';
    return null;
  }

  function t() {
    return TEXT[answerLang || LANG] || TEXT[LANG];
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
      '.voice-panel .ask{display:flex;gap:6px;margin:8px 0 0}',
      '.voice-panel .ask input{flex:1;min-width:0;border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.06);',
      'color:#eaf1ff;border-radius:10px;padding:7px 10px;font-size:13px}',
      '.voice-panel .ask input:focus{outline:2px solid #60a5fa;outline-offset:1px}',
      '.voice-panel .ask button{border:1px solid rgba(255,255,255,.28);background:rgba(255,255,255,.1);color:#eaf1ff;',
      'border-radius:10px;padding:7px 12px;font-size:13px;cursor:pointer}',
      '.voice-panel .ask button:focus{outline:2px solid #60a5fa;outline-offset:1px}',
      '.voice-btn:focus-visible,.voice-panel button:focus-visible,.voice-panel input:focus-visible{outline:3px solid #93c5fd;outline-offset:2px}',
      '.voice-panel .mic-state{margin:2px 0 6px;font-size:11px;letter-spacing:.04em;text-transform:uppercase;opacity:.75}',
      '.voice-panel .langs{display:flex;gap:4px;margin:0 6px 0 auto;padding:0}',
      '.voice-panel .langs button{padding:2px 8px;font-size:11px;line-height:1.4;border-radius:8px;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.08);color:#fff;cursor:pointer}',
      '.voice-panel .langs button.on{background:#6ba3e0;color:#062033;border-color:#6ba3e0;font-weight:700}',
      '.chat-header .langs{display:flex;gap:4px;margin:0 8px 0 auto}',
      '.chat-window > .voice-panel{order:5}',
      '.voice-panel .wake{display:flex;align-items:center;gap:8px;margin:4px 0 2px;font-size:12px;cursor:pointer}',
      '.voice-panel .wake input{width:16px;height:16px;accent-color:#6ba3e0}',
      '.voice-panel .shortcut{margin:2px 0 0;font-size:11px;opacity:.6}',
      '.voice-btn{display:none!important}',
      '.voice-panel.embedded{position:static;inset:auto;left:auto;top:auto;bottom:auto;right:auto;width:100%;max-width:none;max-height:none;box-shadow:none;border:0;background:transparent;padding:0;margin:0 0 8px}',
      '.voice-panel.embedded .close{display:none}',
      '.voice-panel p:empty,.voice-panel .retry[hidden]{display:none!important}',
      '.voice-panel .panel-mic{display:inline-flex;align-items:center;gap:4px;margin:0;padding:8px 10px;border-radius:10px;border:1px solid #456;background:#0b1626;color:#fff;font-weight:600;font-size:13px;cursor:pointer;flex:0 0 auto;white-space:nowrap}',
      '.voice-panel .panel-mic.live{background:linear-gradient(140deg,#b91c1c,#ef4444)}',
      '.voice-panel small{display:block;opacity:.65;margin-top:8px}',
      '.voice-panel .langs{display:flex;gap:6px;margin:0 0 10px}',
      '.voice-panel .langs button{border:1px solid rgba(255,255,255,.25);background:transparent;color:#dce8ff;',
      'border-radius:999px;padding:4px 10px;font-size:12px;cursor:pointer}',
      '.voice-panel .langs button.on{background:#2563eb;border-color:#2563eb;color:#fff}',
      '.voice-panel .close{position:absolute;top:8px;right:10px;background:none;border:0;color:#cfe0ff;',
      'font-size:18px;cursor:pointer;line-height:1}',
      '@media(max-width:640px){.voice-btn{left:12px;bottom:78px;width:58px;height:58px}.voice-btn .voice-icon{font-size:25px}.voice-panel{left:12px;bottom:146px}}',
      '@media(max-width:900px){#chatWindow{position:fixed!important;left:8px!important;right:8px!important;top:8px!important;bottom:8px!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;border-radius:16px!important;overflow:hidden!important}}',
      '#chatWindow>#chatLog{flex:1 1 auto!important;min-height:0!important;max-height:none!important;overflow-y:auto!important}',
      '#chatWindow>form,#chatWindow>.chat-header,#chatWindow>#chatOptions,#chatWindow>#chatReset,#chatWindow>.chat-note,#chatWindow>#voicePanel{flex:0 0 auto!important}',
      '.voice-panel .heard,.voice-panel .reply{display:none!important}',
      '#chatWindow form .panel-mic,form .panel-mic{display:inline-flex!important;align-items:center!important;justify-content:center!important;width:auto!important;height:auto!important;min-width:0!important;padding:8px 10px!important;font-size:15px!important;line-height:1!important;border:1px solid #456!important;border-radius:10px!important;background:#0b1626!important;color:#fff!important;cursor:pointer!important;flex:0 0 auto!important}',
      '#chatWindow form .panel-mic.live{background:linear-gradient(140deg,#b91c1c,#ef4444)!important}',
      '#chatWindow #chatOptions{display:flex!important;flex-wrap:nowrap!important;overflow-x:auto!important;overflow-y:hidden!important;gap:6px!important;padding:2px 0 6px!important;height:auto!important;max-height:46px!important;margin:0!important;-webkit-overflow-scrolling:touch!important;touch-action:pan-x!important;overscroll-behavior-x:contain!important;scrollbar-width:thin}',
      '#chatWindow #chatOptions>*{touch-action:pan-x!important;user-select:none}',
      '#chatWindow #chatOptions>*{flex:0 0 auto!important;white-space:nowrap!important;font-size:12px!important;padding:5px 10px!important;border-radius:999px!important}',
      '.voice-panel .hint,.voice-panel .shortcut{display:none!important}',
      '.voice-panel .wake-hint{display:block;font-size:11px;opacity:.6;margin:2px 0 4px}',
      '.voice-panel .mode-btn{display:inline-block;margin:0 0 4px;padding:4px 10px;border-radius:999px;border:1px solid rgba(255,255,255,.3);background:rgba(255,255,255,.08);color:#e6efff;font-size:11px;cursor:pointer}',
      '.voice-panel .mode-btn.hands{background:#0f9d58;border-color:#0f9d58;color:#fff;font-weight:700}',
      '.voice-panel .mute-btn{position:absolute;top:8px;right:38px;background:none;border:0;color:#cfe0ff;font-size:15px;line-height:1;cursor:pointer}',
      '.voice-panel .hands-note{margin:2px 0 8px;padding:9px 11px;border-radius:10px;background:rgba(56,189,248,.12);border:1px solid rgba(56,189,248,.45);font-size:12px;line-height:1.45}',
      '.voice-panel .hands-note p{margin:0 0 7px}',
      '.voice-panel .hands-note .hands-note-actions{display:flex;gap:6px}',
      '.voice-panel .hands-note button{border-radius:999px;padding:4px 12px;font-size:12px;cursor:pointer;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#eaf1ff}',
      '.voice-panel .hands-note .hands-yes{background:#0f9d58;border-color:#0f9d58;color:#fff;font-weight:700}',
      '.voice-panel .langs button{min-width:36px;font-weight:700}',
      '.chat-header .langs button{background:rgba(255,255,255,.10)!important;color:#dbe7ff!important;border:1px solid rgba(255,255,255,.30)!important;font-weight:600!important;opacity:.85!important}',
      '.chat-header .langs button.on{background:#0f9d58!important;color:#ffffff!important;border-color:#0f9d58!important;font-weight:800!important;opacity:1!important;box-shadow:0 0 0 2px rgba(15,157,88,.35)!important}',
      '.voice-panel .panel-mic{padding:8px 9px}'
    ].join('');
    document.head.appendChild(style);

    micBtn = document.createElement('button');
    micBtn.id = 'voiceBtn';
    micBtn.className = 'voice-btn';
    micBtn.type = 'button';
    micBtn.setAttribute('aria-label', 'FindIt Assistant');
    micBtn.setAttribute('title', 'FindIt Assistant');
    micBtn.innerHTML = '<span class="voice-icon" aria-hidden="true">&#127908;</span>';
    document.body.appendChild(micBtn);

    panel = document.createElement('div');
    panel.id = 'voicePanel';
    panel.className = 'voice-panel';
    panel.hidden = true;
    panel.innerHTML =
      '<button class="close" type="button" aria-label="Close">&times;</button>' +
      '<div class="langs">' +
        '<button type="button" data-lang="ar" title="العربية" aria-label="العربية">ع</button>' +
        '<button type="button" data-lang="tr" title="Türkçe" aria-label="Türkçe">Tü</button>' +
        '<button type="button" data-lang="en" title="English" aria-label="English">E</button>' +
      '</div>' +
      '<button class="mode-btn" type="button"></button>' +
      '<button class="mute-btn" type="button"></button>' +
      '<div class="hands-note" hidden>' +
        '<p class="hands-note-text"></p>' +
        '<div class="hands-note-actions">' +
          '<button class="hands-yes" type="button"></button>' +
          '<button class="hands-no" type="button"></button>' +
        '</div>' +
      '</div>' +
      '<label class="wake"><input type="checkbox" class="wake-toggle"><span class="wake-label"></span></label>' +
      '<small class="wake-hint"></small>' +
      '<p class="status"></p>' +
      '<p class="mic-state"></p>' +
      '<p class="heard"></p>' +
      '<button class="retry" type="button" hidden></button>' +
      '<p class="reply"></p>' +
      '';
    document.body.appendChild(panel);

    statusEl = panel.querySelector('.status');
    stateEl = panel.querySelector('.mic-state');
    heardEl = panel.querySelector('.heard');
    replyEl = panel.querySelector('.reply');
    retryBtn = panel.querySelector('.retry');
    wakeToggle = panel.querySelector('.wake-toggle');
    shortcutEl = panel.querySelector('.shortcut');
    wakeToggle.addEventListener('change', function () { setWake(wakeToggle.checked); });
    var modeBtnEl = panel.querySelector('.mode-btn');
    if (modeBtnEl) {
      modeBtnEl.addEventListener('click', function () {
        // Tap to talk -> Dictation -> Hands-free -> Tap to talk. Only hands-free asks
        // first, because only it keeps the microphone on without a tap.
        if (voiceMode === 'hands') return setVoiceMode('tap');
        if (voiceMode === 'tap') return setVoiceMode('dictation');
        handsNoticeShow();
        relabel();
      });
    }
    handsNoteEl = panel.querySelector('.hands-note');
    handsYesEl = panel.querySelector('.hands-yes');
    handsNoEl = panel.querySelector('.hands-no');
    if (handsYesEl) handsYesEl.addEventListener('click', function () {
      // The visitor said yes: only now does hands-free become their setting.
      setVoiceMode('hands');
    });
    if (handsNoEl) handsNoEl.addEventListener('click', function () {
      handsNoticeHide();
      relabel();
    });
    var muteBtnEl = panel.querySelector('.mute-btn');
    if (muteBtnEl) muteBtnEl.addEventListener('click', function () {
      muted = !muted;
      try { localStorage.setItem('fi-voice-mute', muted ? '1' : '0'); } catch (e) { /* private mode */ }
      if (muted) {
        // Silence what is playing right now, not only the next answer.
        speechQueue = [];
        speaking = false;
        try { if (window.speechSynthesis) window.speechSynthesis.cancel(); } catch (e) { /* nothing playing */ }
      }
      relabel();
    });
    panelMic = document.createElement('button');
    panelMic.type = 'button';
    panelMic.className = 'panel-mic';
    panelMic.innerHTML = '<span aria-hidden="true">&#127908;</span>';
    panelMic.addEventListener('click', function () {
      if (listening) stop();
      if (voiceMode === 'dictation') { dictationToggle(); return; }
      // Second tap stops and drops the turn; the silence window is what sends it.
      if (talkActive) talkStop();
      else talkStart();
    });
    retryBtn.addEventListener('click', function () {
      // Always record again; reusing the last sentence would repeat an old answer.
      lastHeard = '';
      start();
    });

    micBtn.addEventListener('click', function () {
      if (listening) stop();
      if (voiceMode === 'dictation') { dictationToggle(); return; }
      if (talkActive) talkStop();
      else talkStart();
    });
    panel.querySelector('.close').addEventListener('click', function () {
      panel.hidden = true;
      parkDock();
    });
    Array.prototype.slice.call(panel.querySelectorAll('.langs button')).forEach(function (b) {
      b.addEventListener('click', function () { setLang(b.getAttribute('data-lang')); });
    });
    relabel();
  }

  function setVoiceMode(mode) {
    voiceMode = mode;
    try { localStorage.setItem('fi-voice-mode', voiceMode); } catch (e) { /* private mode */ }
    if (voiceMode !== 'hands') handsStop();
    if (voiceMode !== 'dictation') dictationOn = false;
    handsNoticeHide();
    if (voiceMode === 'hands') { wakeNoteKey = ''; armWake(); }
    relabel();
  }

  function dictationToggle() {
    dictationOn = !dictationOn;
    if (dictationOn) { wakeNoteKey = ''; armWake(); }
    else handsStop();
    relabel();
  }

  // The finished sentence is typed into the message field exactly as if he had typed
  // it, then sent by itself a moment later. Every utterance carries its own number,
  // so the same sentence can never be sent twice.
  var dictateLastSeg = 0;

  function dictateField() {
    return document.querySelector('#aiInput') || askInput;
  }

  function dictateHeard(heard, segId) {
    var text = String(heard || '').trim();
    if (!text) return;
    if (segId && segId === dictateLastSeg) return;
    if (segId) dictateLastSeg = segId;
    var field = dictateField();
    if (field) {
      field.value = text;
      try { field.dispatchEvent(new Event('input', { bubbles: true })); } catch (e) { /* older browsers */ }
    }
    show('', text, '');
    var mine = segId || 0;
    setTimeout(function () {
      // A newer sentence replaced this one, or he typed over it: leave it alone.
      if (mine && mine !== dictateLastSeg) return;
      var f = dictateField();
      if (!f || String(f.value || '').trim() !== text) return;
      sendTyped();
    }, 900);
  }

  function handsNoticeFill(labels) {
    if (!handsNoteEl) return;
    var p = handsNoteEl.querySelector('.hands-note-text');
    if (p) p.textContent = labels.handsNotice || '';
    if (handsYesEl) handsYesEl.textContent = labels.handsTurnOn || '';
    if (handsNoEl) handsNoEl.textContent = labels.handsCancel || '';
  }

  function handsNoticeShow() {
    if (!handsNoteEl) return;
    handsNoticeFill(TEXT[LANG] || TEXT.en);
    handsNoteEl.hidden = false;
  }

  function handsNoticeHide() {
    if (handsNoteEl) handsNoteEl.hidden = true;
  }

  function setLang(code) {
    if (!TEXT[code]) return;
    LANG = code;
    localStorage.setItem('fi-voice-lang', code);
    stop();
    relabel();
    show('', '', '');
    if (wakeWanted) { wakeStopListening(); wakeArmSoon(300); }
  }

  function relabel() {
    if (!micBtn) return;
    // Panel labels always follow the panel's own language, never the language of the
    // sentence being answered right now.
    var labels = TEXT[LANG] || TEXT.en;
    // The buttons live in the chat header now, not inside the panel, so look for them
    // wherever they are.
    Array.prototype.slice.call(document.querySelectorAll('.chat-header .langs button, .voice-panel .langs button')).forEach(function (b) {
      b.className = b.getAttribute('data-lang') === LANG ? 'on' : '';
    });
    micBtn.title = labels.mic;
    micBtn.setAttribute('aria-label', labels.title);
    var wakeHintEl = panel.querySelector('.wake-hint');
    if (wakeHintEl) {
      wakeHintEl.textContent = (wakeNoteKey && labels[wakeNoteKey]) ||
        (voiceMode === 'hands'
          ? (HANDS && (HANDS.phase === 'command' || HANDS.busy) ? labels.listening : labels.hintHands)
          : (voiceMode === 'dictation'
            ? (dictationOn ? labels.dictOn : labels.dictHint)
            : (listening ? labels.listening : labels.tapToTalk)));
    }
    if (handsNoteEl && !handsNoteEl.hidden) handsNoticeFill(labels);
    var modeBtn = panel && panel.querySelector('.mode-btn');
    if (modeBtn) {
      var modeLabel = voiceMode === 'hands' ? labels.modeHands : (voiceMode === 'dictation' ? labels.modeDict : labels.modeTap);
      modeBtn.textContent = modeLabel;
      modeBtn.className = 'mode-btn' + (voiceMode === 'hands' ? ' hands' : '');
      modeBtn.setAttribute('aria-label', modeLabel);
    }
    var muteBtnEl = panel && panel.querySelector('.mute-btn');
    if (muteBtnEl) {
      muteBtnEl.textContent = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
      muteBtnEl.setAttribute('aria-label', muted ? labels.muteOff : labels.muteOn);
      muteBtnEl.setAttribute('title', muted ? labels.muteOff : labels.muteOn);
    }
    var closeBtn = panel.querySelector('.close');
    if (closeBtn) closeBtn.setAttribute('aria-label', labels.close);
    if (askInput) askInput.setAttribute('aria-label', labels.ask);
    if (wakeToggle) {
      var wakeLabel = panel.querySelector('.wake-label');
      if (wakeLabel) wakeLabel.textContent = labels.wakeToggle;
      wakeToggle.setAttribute('aria-label', labels.wakeToggle);
      wakeToggle.checked = wakeWanted;
    }
    if (shortcutEl) shortcutEl.textContent = labels.shortcut;
    if (panelMic) {
      panelMic.setAttribute('aria-label', listening ? labels.micStop : labels.micSpeak);
    }
    if (micBtn) {
      micBtn.setAttribute('aria-label', labels.assistant);
      micBtn.setAttribute('title', labels.assistant);
    }
    setStatus();
  }

  // Items on screen right now: the filtered list on the explore page, otherwise
  // whatever cards the current page is showing.
  function visibleItems() {
    var results = document.querySelector('#results');
    var scope = results || document;
    return scope.querySelectorAll('.item-card').length;
  }

  function statusLine() {
    var page = localStorage.getItem('fi-page') || 'home';
    var names = t().pageNames || {};
    var pageName = names[page] || page;
    var count = visibleItems();
    var tf = document.querySelector('#typeFilter');
    var cf = document.querySelector('#categoryFilter');
    var sf = document.querySelector('#sortFilter');
    var filterName = t().filterWords[(tf && tf.value) || 'all'] || t().filterWords.all;
    if (cf && cf.value && cf.value !== 'all') filterName = filterName + ', ' + cf.value;
    var sortName = t().sortWords[(sf && sf.value) || 'newest'] || '';
    return t().status(pageName, count, filterName, sortName);
  }

  function describePage() {
    var page = localStorage.getItem('fi-page') || 'home';
    var names = t().pageNames || {};
    var pageName = names[page] || page;
    var list = visibleItems();
    var tf = document.querySelector('#typeFilter');
    var cf = document.querySelector('#categoryFilter');
    var sf = document.querySelector('#sortFilter');
    var filterName = t().filterWords[(tf && tf.value) || 'all'] || t().filterWords.all;
    if (cf && cf.value && cf.value !== 'all') filterName = filterName + ', ' + cf.value;
    var sortName = t().sortWords[(sf && sf.value) || 'newest'] || '';
    var actions = page === 'home' ? t().actionsHome : t().actionsList;
    return t().describe(pageName, list, filterName, sortName, actions);
  }

  function sendTyped() {
    // The chat window can be rebuilt under us, so fall back to the field on the page.
    var field = askInput || document.querySelector('#aiInput');
    var value = field ? String(field.value || '').trim() : '';
    if (!value) return;
    if (field) field.value = '';
    stop();
    if (window.fiChatSubmit) { window.fiChatSubmit(value); return; }
    run(value);
  }

  function openStream() {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return Promise.reject(new Error('no mediaDevices'));
    return navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 }
    });
  }

  function blobToBase64(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onloadend = function () {
        var data = String(reader.result || '');
        var comma = data.indexOf(',');
        resolve(comma >= 0 ? data.slice(comma + 1) : data);
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  // Browser speech recognition is unreliable on some machines, so the recording itself
  // goes to the server, which transcribes it and runs the same command pipeline.
  async function uploadAudio(blob, myTurn) {
    if (!blob || !blob.size) { show('', '', t().nothing); return; }
    show(t().transcribing, '', t().thinking);
    var base64, mime = blob.type || 'audio/webm';
    try {
      if (window.fiToWav) {
        var wav = await window.fiToWav(blob);
        base64 = wav.data; mime = wav.mime;
      } else {
        base64 = await blobToBase64(blob);
      }
    } catch (e) {
      try { base64 = await blobToBase64(blob); mime = blob.type || 'audio/webm'; } catch (err) { return answer(t().offline); }
    }
    var response;
    var reply;
    try {
      response = await fetch('/api/ai/voice/audio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ audio: base64, mime: mime, lang: pickedLang() })
      });
      reply = await response.json();
    } catch (e) {
      return answer(t().offline);
    }
    if (myTurn !== turn) return;
    if (!response.ok || !reply || !reply.action) return answer(t().offline);
    if (!reply.heard) return answer(t().didNotCatch);
    show('', reply.heard, t().thinking);
    var heardLocal = localCommand(reply.heard);
    if (heardLocal) return execute(heardLocal.action, heardLocal.params || {});
    if (reply.action === 'unknown') return answer(t().nothing);
    return execute(reply.action, reply.params || {});
  }

  function parkDock() {
    if (panel.hidden) {
      if (panel.getAttribute('data-fi-voice-bottom') !== null) {
        panel.style.removeProperty('bottom');
        panel.removeAttribute('data-fi-voice-bottom');
      }
      return;
    }
    var dock = document.getElementById('assistantDock');
    if (!dock) return;
    var dockRect = dock.getBoundingClientRect();
    if (!dockRect.height || dock.hidden) return;
    var clear = Math.round(window.innerHeight - dockRect.top + 10);
    panel.setAttribute('data-fi-voice-bottom', '1');
    panel.style.setProperty('bottom', clear + 'px', 'important');
  }

  var streamBubble = null;

  function addBubble(text, who) {
    var log = document.getElementById('chatLog');
    if (!log) return null;
    var bubble = document.createElement('div');
    bubble.className = 'chat-bubble fi-' + who;
    bubble.textContent = text || '';
    log.appendChild(bubble);
    try { log.scrollTop = log.scrollHeight; } catch (e) { /* not scrollable */ }
    return bubble;
  }

  function scrollLog() {
    var log = document.getElementById('chatLog');
    if (log) { try { log.scrollTop = log.scrollHeight; } catch (e) { /* not scrollable */ } }
  }

  function show(status, heard, reply) {
    panel.hidden = false;
    if (status !== undefined) statusEl.textContent = status;
    if (heard !== undefined) {
      heardEl.textContent = heard ? t().heard + ': "' + heard + '"' : '';
      if (heard && heard !== lastLoggedHeard) { addBubble(heard, 'user'); lastLoggedHeard = heard; }
      if (!heard) lastLoggedHeard = '';
    }
    if (reply !== undefined) replyEl.textContent = reply;
    if (retryBtn) {
      retryBtn.hidden = !(lastHeard && !listening);
      retryBtn.textContent = (TEXT[LANG] || TEXT.en).retry;
    }
    parkDock();
  }

  var speechQueue = [];
  var speaking = false;
  var speechEndedAt = 0;
  var muted = false;
  try { muted = localStorage.getItem('fi-voice-mute') === '1'; } catch (e) { muted = false; }

  function loadVoices() {
    try {
      voices = window.speechSynthesis ? window.speechSynthesis.getVoices() || [] : [];
    } catch (e) {
      voices = [];
    }
    ttsReady = voices.length > 0;
    setStatus();
  }

  function pickVoice() {
    var want = LANG_TAGS[answerLang || LANG] || 'en-US';
    var base = want.slice(0, 2);
    var exact = null;
    var loose = null;
    for (var i = 0; i < voices.length; i++) {
      var lang = String(voices[i].lang || '').replace('_', '-');
      if (lang === want && !exact) exact = voices[i];
      if (lang.slice(0, 2) === base && !loose) loose = voices[i];
    }
    // No voice for this language: leave the voice unset so the browser picks
    // the best match for utterance.lang instead of reading it in another language.
    return exact || loose || null;
  }

  function setStatus() {
    if (!stateEl) return;
    stateEl.textContent = listening ? t().recording : '';
  }

  // Replies queue instead of cancelling each other, so a second answer never cuts the
  // first one off mid-sentence for someone who cannot read the panel.
  function speak(text) {
    if (!text || muted) return;
    speechQueue.push(text);
    if (!speaking) nextSpeech();
  }

  function nextSpeech() {
    var text = speechQueue.shift();
    if (!text) { speaking = false; wakeArmSoon(400); return; }
    speaking = true;
    // The hands-free loop keeps the microphone open and drops whatever it buffers
    // while we speak, so our own voice never comes back as a command.
    try {
      if (!ttsReady) loadVoices();
      if (!ttsReady) {
        show('', undefined, t().noVoice);
        speaking = false;
        return;
      }
      var utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = LANG_TAGS[answerLang || LANG];
      var voice = pickVoice();
      if (voice) utterance.voice = voice;
      utterance.rate = 1;
      utterance.onend = function () { speaking = false; speechEndedAt = Date.now(); setTimeout(nextSpeech, 120); };
      utterance.onerror = function () { speaking = false; speechEndedAt = Date.now(); setTimeout(nextSpeech, 120); };
      window.speechSynthesis.speak(utterance);
    } catch (e) {
      speaking = false;
    }
  }

  // Say it now, then keep the same bubble and fill in the numbers when the page is ready.
  function amend(bubble, text) {
    // Anything that is not a bubble (a plain string, an old call) still gets answered.
    if (!bubble || typeof bubble !== 'object' || !('textContent' in bubble)) return answer(text);
    bubble.textContent = text;
    if (replyEl) replyEl.textContent = text;
    scrollLog();
    return text;
  }

  function answer(text) {
    // The bubble itself is handed back: amend() fills the same bubble in with the
    // numbers once the page is ready, so a command answers once, not twice.
    var bubble = null;
    if (streamBubble) {
      streamBubble.textContent = text;
      bubble = streamBubble;
      streamBubble = null;
      scrollLog();
    } else {
      bubble = addBubble(text, 'bot');
    }
    // Keep this turn's transcript on screen; it is only cleared when a new turn starts.
    lastHeard = '';
    if (retryBtn) retryBtn.hidden = true;
    replyEl.textContent = text;
    speak(text);
    return bubble || text;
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
    if (action === 'go_back') {
      answer(t().goingBack);
      try { window.history.back(); } catch (e) { /* nothing to go back to */ }
      await wait(400);
      return t().goingBack;
    }

    if (action === 'close_panel') {
      answer(t().closingPanel);
      closePanel();
      return t().closingPanel;
    }

    if (action === 'open_login') {
      var signBubble = answer(t().signingIn);
      var signBtn = document.querySelector('#signInBtn, [data-signin], #loginBtn, a[href*="login"]');
      if (signBtn) { try { signBtn.click(); } catch (e) { /* already open */ } }
      else { window.location.href = '/login.html'; }
      await wait(500);
      return amend(signBubble, t().signingIn);
    }

    if (action === 'logout') {
      var outBubble = answer(t().signingOut);
      var outBtn = document.querySelector('#logoutBtn, [data-logout], #signOut');
      if (outBtn) { try { outBtn.click(); } catch (e) { /* nothing to sign out of */ } }
      await wait(400);
      return amend(outBubble, t().signingOut);
    }

    var PAGE_TARGETS = { open_dashboard: 'dashboard', open_feedback: 'feedback', open_support: 'support', open_ai: 'ai' };
    if (PAGE_TARGETS[action]) {
      var targetName = (t().pageLabels || {})[PAGE_TARGETS[action]] || PAGE_TARGETS[action];
      var pageBubble = answer(t().onMyWayPage(targetName));
      clickPage(PAGE_TARGETS[action]);
      await wait(500);
      return amend(pageBubble, t().onPage(targetName));
    }
    if (action === 'open_home') {
      var homeBubble = answer(t().onMyWayHome);
      clickPage('home');
      await wait(400);
      return amend(homeBubble, t().home);
    }

    if (action === 'open_lost' || action === 'open_found') {
      var listBubble = answer(action === 'open_lost' ? t().onMyWayLost : t().onMyWayFound);
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', action === 'open_lost' ? 'lost' : 'found');
      await wait(500);
      return amend(listBubble, statusLine());
    }

    if (action === 'open_my_ads') {
      var adsBubble = answer(t().onMyWayAds);
      clickPage('my');
      await wait(500);
      return amend(adsBubble, t().myAds);
    }

    if (action === 'open_matching') {
      var matchBubble = answer(t().onMyWayMatching);
      await openExplore();
      var matchButton = document.querySelector('#results [data-match]');
      if (!matchButton) return amend(matchBubble, t().noMatch);
      matchButton.click();
      await wait(800);
      return amend(matchBubble, t().matching);
    }

    if (action === 'search_name' || action === 'search_colour' || action === 'search_place') {
      var searchBubble = answer(t().onMyWaySearch(params.q || ''));
      clickPage('explore');
      await wait(500);
      setInput('#search', params.q || '');
      await wait(1500);
      return amend(searchBubble, t().search(params.q || '', countCards()) + ' ' + statusLine());
    }

    if (action === 'filter_category') {
      var shownName = (t().categories && t().categories[params.category]) || params.category;
      var filterBubble = answer(t().onMyWayFilter(shownName));
      clickPage('explore');
      await wait(500);
      setSelect('#categoryFilter', params.category);
      await wait(500);
      return amend(filterBubble, t().category(shownName, countCards()));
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
      return answer(t().formReadBack(params.title || '', params.place || '', params.category || '', params.type || '', params.description || ''));
    }

    if (action === 'open_explore') {
      var exploreBubble = answer(t().onMyWayExplore);
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', 'all');
      setSelect('#categoryFilter', 'all');
      await wait(400);
      return amend(exploreBubble, statusLine());
    }

    if (action === 'filter_type') {
      clickPage('explore');
      await wait(500);
      setSelect('#typeFilter', params.type || 'all');
      await wait(500);
      return answer(statusLine());
    }

    if (action === 'describe_page') {
      return answer(describePage());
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
      // Hands free is already listening; a tap recording reopens the microphone.
      if (voiceMode !== 'hands') { await wait(1400); start(); }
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
    answerLang = detectLang(text) || LANG;
    show(t().thinking, text, '');
    var reply;
    try {
      var response = await fetch('/api/ai/voice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, lang: answerLang })
      });
      reply = await response.json();
      if (!response.ok || !reply || !reply.action) return answer(t().offline);
      statusEl.textContent = '';
      return await execute(reply.action, reply.params || {});
    } catch (e) {
      return answer(t().offline);
    } finally {
      answerLang = null;
    }
  }

  async function start() {
    if (listening) { stop(); return; }
    // One microphone at a time: a tap recording takes the stream from the loop.
    if (voiceMode === 'hands') handsStop();
    turn++;
    var myTurn = turn;
    listening = true;
    lastHeard = '';
    micBtn.classList.add('live');
    if (panelMic) panelMic.classList.add('live');
    show(t().listening, '', '');
    setStatus();

    var stream;
    try {
      stream = await openStream();
    } catch (e) {
      listening = false;
      micBtn.classList.remove('live');
      // The wake turn never became a recording, so the wake listener gets the mic back.
      wakeTurnActive = false;
      wakeNoteKey = 'blocked';
      wakeArmSoon(2000);
      show('', '', t().blocked);
      relabel();
      setStatus();
      return;
    }
    if (myTurn !== turn) {
      stream.getTracks().forEach(function (tr) { tr.stop(); });
      return;
    }
    micStream = stream;
    // The mic opened: whatever the wake word said about the microphone is stale now.
    if (wakeNoteKey === 'wakeDenied' || wakeNoteKey === 'wakeNoDevice' || wakeNoteKey === 'blocked' || wakeNoteKey === 'wakeTap') {
      wakeNoteKey = '';
      relabel();
    }
    if (wakeWanted && !wakeRec) wakeArmSoon(600);

    // Everything the recording produces lives in this turn's own variables, so a
    // previous turn's audio can never be uploaded again.
    var chunks = [];
    var recorder = null;
    var startedRec = false;
    function beginRecording() {
      if (startedRec || !recorder) return;
      startedRec = true;
      try { recorder.start(); } catch (e) { startedRec = false; }
    }
    try {
      // Small mono, low bitrate upload: the transcription is only as good as it needs to be.
      try {
        recorder = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 24000 });
      } catch (e) {
        recorder = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      }
      recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
    } catch (e) {
      try {
        recorder = new MediaRecorder(stream);
        recorder.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
      } catch (err) {
        recorder = null;
      }
    }
    mediaRecorder = recorder;

    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    var ctx = null;
    var analyser = null;
    var spoke = false;
    var quietSince = 0;
    var startedAt = Date.now();
    if (AudioCtx) {
      try {
        ctx = new AudioCtx();
        if (ctx.state === 'suspended' && ctx.resume) {
          try { await ctx.resume(); } catch (e) { /* stay suspended */ }
        }
        analyser = ctx.createAnalyser();
        analyser.fftSize = 1024;
        ctx.createMediaStreamSource(stream).connect(analyser);
      } catch (e) {
        analyser = null;
      }
    }
    var metering = !!analyser;

    clearInterval(meterTimer);
    if (metering) {
      var buf = new Uint8Array(analyser.fftSize);
      meterTimer = setInterval(function () {
        analyser.getByteTimeDomainData(buf);
        var peak = 0;
        for (var i = 0; i < buf.length; i++) {
          var v = Math.abs(buf[i] - 128);
          if (v > peak) peak = v;
        }
        var now = Date.now();
        if (peak > 4) { spoke = true; quietSince = 0; beginRecording(); }
        else if (spoke && !quietSince) { quietSince = now; }
        if (spoke && quietSince && now - quietSince > 1000) finish();
        else if (!spoke && now - startedAt > 5000) finish();
        else if (now - startedAt > 9000) finish();
      }, 100);
    } else {
      // No level meter available: record a fixed window instead of hanging.
      beginRecording();
      meterTimer = setTimeout(finish, 6000);
    }
    // If the level never rises we still keep the audio, just without the lead-in.
    setTimeout(beginRecording, 1500);

    var finishing = false;
    function finish() {
      if (finishing) return;
      finishing = true;
      clearInterval(meterTimer);
      clearTimeout(meterTimer);
      meterTimer = null;
      var done = function () {
        if (ctx && ctx.close) { try { ctx.close(); } catch (e) { /* already closed */ } }
        if (micStream) {
          micStream.getTracks().forEach(function (tr) { tr.stop(); });
          micStream = null;
        }
        listening = false;
        startFinish = null;
        micBtn.classList.remove('live');
        if (panelMic) panelMic.classList.remove('live');
        relabel();
        setStatus();
        if (voiceMode === 'hands') wakeArmSoon(600);
        if (myTurn !== turn) return;
        var blob = null;
        if (chunks.length) {
          try { blob = new Blob(chunks, { type: (recorder && recorder.mimeType) || 'audio/webm' }); } catch (e) { blob = null; }
        }
        chunks = [];
        if (!blob || blob.size < 1200) {
          show('', '', spoke ? t().nothing : t().noSpeech);
          return;
        }
        uploadAudio(blob, myTurn);
      };
      if (recorder && startedRec && recorder.state !== 'inactive') {
        recorder.onstop = done;
        try { recorder.stop(); } catch (e) { done(); }
      } else {
        done();
      }
    }
    startFinish = finish;

    clearTimeout(watchdog);
    watchdog = setTimeout(function () {
      if (myTurn === turn && listening) finish();
    }, 12000);
  }

  function stop() {
    clearTimeout(watchdog);
    speechQueue.length = 0;
    turn++;
    if (startFinish) {
      var finishNow = startFinish;
      startFinish = null;
      try { finishNow(); } catch (e) { /* already finished */ }
    }
    if (micStream) {
      micStream.getTracks().forEach(function (tr) { tr.stop(); });
      micStream = null;
    }
    clearInterval(meterTimer);
    clearTimeout(meterTimer);
    meterTimer = null;
    listening = false;
    if (micBtn) micBtn.classList.remove('live');
    // The command turn is over: give the mic back to the wake listener.
    wakeTurnActive = false;
    wakeArmSoon(700);
    setStatus();
  }

  function bindChatInput(win) {
    var input = win.querySelector('#aiInput');
    if (!input) return;
    askInput = input;
    if (input.dataset.fiBound === '1') return;
    input.dataset.fiBound = '1';
    // The assistant's own field runs the voice command pipeline, not the old chat.
    // Capture at the window level so the assistant's own chat cannot answer too.
    if (input.dataset.fiKeys !== '1') {
      input.dataset.fiKeys = '1';
      // Bound on the field itself as well: whatever happens to the window listener,
      // typing a command and pressing Enter always runs it.
      input.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || e.shiftKey) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        sendTyped();
      }, true);
      window.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' || e.target !== input) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        sendTyped();
      }, true);
    }
    var form = input.form || win.querySelector('form');
    if (form) {
      form.addEventListener('submit', function (e) {
        e.preventDefault();
        e.stopImmediatePropagation();
        sendTyped();
      }, true);
    }
  }

  // The quick-question strip is wider than the phone. Native overflow scrolling is
  // unreliable inside the chat window, so the strip is dragged by hand as well.
  function enableChipSwipe() {
    var row = document.getElementById('chatOptions');
    if (!row || row.getAttribute('data-fi-swipe') === '1') return;
    row.setAttribute('data-fi-swipe', '1');
    row.style.setProperty('overflow-x', 'auto', 'important');
    row.style.setProperty('-webkit-overflow-scrolling', 'touch');
    row.style.setProperty('touch-action', 'pan-x');
    row.style.setProperty('overscroll-behavior-x', 'contain');
    var down = false, moved = false, startX = 0, startScroll = 0, id = null;
    row.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = true; moved = false; id = e.pointerId;
      startX = e.clientX; startScroll = row.scrollLeft;
    }, { passive: true });
    row.addEventListener('pointermove', function (e) {
      if (!down) return;
      var dx = e.clientX - startX;
      if (!moved && Math.abs(dx) < 6) return;
      moved = true;
      row.scrollLeft = startScroll - dx;
      if (e.cancelable) e.preventDefault();
    }, { passive: false });
    function end() { down = false; id = null; }
    row.addEventListener('pointerup', end, { passive: true });
    row.addEventListener('pointercancel', end, { passive: true });
    row.addEventListener('pointerleave', end, { passive: true });
    // A drag must not also press the chip underneath it.
    row.addEventListener('click', function (e) {
      if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; }
    }, true);
  }

  function embedPanel() {
    var win = document.getElementById('chatWindow');
    if (!win || !panel) return;
    var header = win.querySelector('.chat-header');
    var langs = panel.querySelector('.langs');
    if (header && langs && langs.parentElement !== header) {
      var closeBtn = header.querySelector('#chatClose');
      if (closeBtn) header.insertBefore(langs, closeBtn);
      else header.appendChild(langs);
    }
    var form = win.querySelector('form');
    if (form && panelMic && panelMic.parentElement !== form) {
      var sendBtn = form.querySelector('button[type=submit]') || form.querySelector('button');
      if (sendBtn) form.insertBefore(panelMic, sendBtn);
      else form.appendChild(panelMic);
    }
    if (panel.parentElement !== win) panel.classList.add('embedded');
    if (form && panel.previousElementSibling !== form) {
      // Controls sit under the input row, never over the conversation.
      if (form.nextElementSibling !== panel) form.insertAdjacentElement('afterend', panel);
    }
    panel.hidden = false;
    bindChatInput(win);
    enableChipSwipe();
  }

  function openPanel(focus) {
    var win = document.getElementById('chatWindow');
    var launcher = document.getElementById('chatLauncher');
    if (win && win.hidden && launcher) { try { launcher.click(); } catch (e) { /* already open */ } }
    embedPanel();
    if (panel) { panel.hidden = false; }
    panelUsed = true;
    wakeStopListening();
    if (focus && askInput) { try { askInput.focus(); } catch (e) { /* not focusable yet */ } }
    // The panel is in front now, so the wake word may listen again.
    if (wakeWanted) wakeArmSoon(500);
  }

  function closePanel() {
    if (listening) stop();
    wakeStopListening();
    var close = document.getElementById('chatClose');
    if (close) { try { close.click(); } catch (e) { /* already closed */ } }
  }

  // --- hands free: one microphone stream, speech segments, server transcript -----
  // The browser's own speech recognition chimes every time it restarts and loops on
  // some phones, so this page never uses it. One getUserMedia stream stays open, so
  // the phone shows one steady microphone icon instead of a blinking one. A level
  // meter finds where he speaks, MediaRecorder keeps the audio, and only that piece
  // is sent to the server to be transcribed.
  var HANDS = {
    on: false, opening: false, stream: null, ctx: null, analyser: null, rec: null,
    buf: null, header: null, chunks: [], index: 0, segFrom: 0, spoke: false,
    quietSince: 0, segStart: 0, busy: false, timer: null, phase: 'wait',
    phaseUntil: 0, peak: 0, lastMs: 0
  };
  var SPEECH_PEAK = 6;      // level that counts as speech
  var SEG_SILENCE_MS = 600; // quiet this long and the sentence is over
  var SEG_MAX_MS = 9000;    // never record longer than this
  var SEG_MIN_MS = 220;     // shorter than this was a knock, not a word
  var PREROLL_CHUNKS = 2;   // keep the 400 ms before the first word
  var KEEP_CHUNKS = 16;     // rolling buffer while waiting for speech
  var wakeRestartTimer = null;
  var SEG_SEQ = 0;
  // A command turn is in flight: the loop keeps the microphone but stays out of the way.
  var wakeTurnActive = false;

  function micPermissionState() {
    return new Promise(function (resolve) {
      try {
        if (!navigator.permissions || !navigator.permissions.query) { resolve(''); return; }
        navigator.permissions.query({ name: 'microphone' })
          .then(function (p) { resolve(p.state || ''); })
          .catch(function () { resolve(''); });
      } catch (e) { resolve(''); }
    });
  }

  // Say which failure it was, and only call the microphone blocked when it really is.
  function wakeNoteForError(why) {
    if (why === 'audio-capture') { wakeNoteKey = 'wakeNoDevice'; relabel(); return; }
    if (why === 'not-allowed' || why === 'service-not-allowed' || why === 'security') {
      wakeNoteKey = 'wakeDenied';
      relabel();
      return;
    }
    wakeNoteKey = 'wakeService';
    relabel();
  }

  function panelOpen() {
    return !!panel && !panel.hidden && !!document.getElementById('chatWindow') &&
      document.getElementById('chatWindow').hidden === false;
  }

  function wakeShouldRun() {
    if (document.visibilityState !== 'visible') return false;
    if (voiceMode === 'hands') return wakeWanted;
    if (voiceMode === 'dictation') return dictationOn;
    return false;
  }

  // Nothing to tear down any more: the stream itself is the listener.
  function wakeStopListening() { /* the open stream is the listener */ }

  function wakeArmSoon(delay) {
    // The wake word is gone: the microphone opens only while the hold button is down.
    return;
    clearTimeout(wakeRestartTimer);
    wakeRestartTimer = setTimeout(armWake, delay || 200);
  }

  function armWake() { handsEnsure(); }

  function handsPhaseSet(phase) {
    HANDS.phase = phase;
    HANDS.phaseUntil = phase === 'command' ? Date.now() + 9000 : 0;
    relabel();
  }

  function handsPeak() {
    if (!HANDS.analyser) return 0;
    if (!HANDS.buf) HANDS.buf = new Uint8Array(HANDS.analyser.fftSize);
    HANDS.analyser.getByteTimeDomainData(HANDS.buf);
    var peak = 0;
    for (var i = 0; i < HANDS.buf.length; i++) {
      var v = Math.abs(HANDS.buf[i] - 128);
      if (v > peak) peak = v;
    }
    return peak;
  }

  function handsEnsure() {
    if (!wakeShouldRun()) { handsStop(); return; }
    if (HANDS.on || HANDS.opening) return;
    handsOpen();
  }

  async function handsOpen() {
    if (HANDS.opening || HANDS.on) return;
    HANDS.opening = true;
    var stream = null;
    try {
      stream = await openStream();
    } catch (e) {
      HANDS.opening = false;
      var name = (e && e.name) || '';
      wakeNoteForError(name === 'NotAllowedError' || name === 'SecurityError' ? 'not-allowed'
        : (name === 'NotFoundError' || name === 'OverconstrainedError' ? 'audio-capture' : 'service'));
      wakeArmSoon(4000);
      return;
    }
    HANDS.opening = false;
    if (!wakeShouldRun()) {
      try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* already stopped */ }
      return;
    }
    HANDS.stream = stream;
    wakeNoteKey = '';
    HANDS.chunks = [];
    HANDS.index = 0;
    HANDS.header = null;
    HANDS.spoke = false;
    HANDS.quietSince = 0;
    HANDS.segStart = 0;
    HANDS.busy = false;
    // The meter only decides where a sentence starts and ends. The recorder runs the
    // whole time, so the words before the level rises are still in the upload.
    var AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (AudioCtx) {
      try {
        HANDS.ctx = new AudioCtx();
        if (HANDS.ctx.state === 'suspended' && HANDS.ctx.resume) {
          try { await HANDS.ctx.resume(); } catch (e) { /* stays suspended */ }
        }
        HANDS.analyser = HANDS.ctx.createAnalyser();
        HANDS.analyser.fftSize = 1024;
        HANDS.ctx.createMediaStreamSource(stream).connect(HANDS.analyser);
      } catch (e) { HANDS.analyser = null; }
    }
    try {
      var rec = null;
      try {
        rec = new MediaRecorder(stream, { mimeType: 'audio/webm;codecs=opus', audioBitsPerSecond: 24000 });
      } catch (e) {
        rec = new MediaRecorder(stream, { audioBitsPerSecond: 24000 });
      }
      rec.ondataavailable = function (e) {
        if (!e.data || !e.data.size) return;
        if (!HANDS.header) HANDS.header = e.data;
        HANDS.index++;
        HANDS.chunks.push({ i: HANDS.index, data: e.data });
        if (HANDS.chunks.length > KEEP_CHUNKS * 2) handsPrune();
      };
      rec.start(200);
      HANDS.rec = rec;
    } catch (e) {
      HANDS.rec = null;
    }
    HANDS.on = true;
    clearInterval(HANDS.timer);
    HANDS.timer = setInterval(handsTick, 100);
    handsPhaseSet('wait');
  }

  function handsPrune() {
    var keepFrom = HANDS.index - KEEP_CHUNKS;
    var kept = [];
    for (var i = 0; i < HANDS.chunks.length; i++) {
      if (HANDS.chunks[i].i >= keepFrom) kept.push(HANDS.chunks[i]);
    }
    HANDS.chunks = kept;
  }

  function handsStop() {
    clearInterval(HANDS.timer);
    HANDS.timer = null;
    HANDS.on = false;
    HANDS.opening = false;
    HANDS.spoke = false;
    HANDS.quietSince = 0;
    HANDS.segStart = 0;
    HANDS.busy = false;
    if (HANDS.rec) {
      var old = HANDS.rec;
      HANDS.rec = null;
      old.ondataavailable = null;
      try { old.stop(); } catch (e) { /* already stopped */ }
    }
    HANDS.chunks = [];
    HANDS.header = null;
    if (HANDS.ctx && HANDS.ctx.close) { try { HANDS.ctx.close(); } catch (e) { /* already closed */ } }
    HANDS.ctx = null;
    HANDS.analyser = null;
    HANDS.buf = null;
    if (HANDS.stream) {
      try { HANDS.stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* already stopped */ }
      HANDS.stream = null;
    }
    if (HANDS.phase !== 'wait') handsPhaseSet('wait');
    relabel();
  }

  function handsTick() {
    if (!HANDS.on) return;
    var now = Date.now();
    if (HANDS.phase === 'command' && HANDS.phaseUntil && now > HANDS.phaseUntil) handsPhaseSet('wait');
    // Our own voice comes back through the microphone: never take it as a command.
    // Our own spoken answer must never come back through the microphone: drop the
    // buffer while it plays and for a moment after it ends.
    if (speaking || HANDS.busy || (speechEndedAt && now - speechEndedAt < 700)) {
      HANDS.spoke = false;
      HANDS.quietSince = 0;
      HANDS.segStart = 0;
      return;
    }
    var peak = handsPeak();
    HANDS.peak = peak;
    if (peak > SPEECH_PEAK) {
      if (!HANDS.spoke) {
        HANDS.spoke = true;
        HANDS.segStart = now;
        HANDS.segFrom = Math.max(1, HANDS.index - PREROLL_CHUNKS);
        if (HANDS.phase === 'command') talkLine(t().listening);
      }
      HANDS.quietSince = 0;
    } else if (HANDS.spoke) {
      if (!HANDS.quietSince) HANDS.quietSince = now;
      if (now - HANDS.quietSince >= SEG_SILENCE_MS) handsSegmentDone();
    }
    if (HANDS.spoke && HANDS.segStart && now - HANDS.segStart > SEG_MAX_MS) handsSegmentDone();
  }

  function handsSegmentDone() {
    var now = Date.now();
    var spokeFor = HANDS.segStart ? now - HANDS.segStart : 0;
    var from = HANDS.segFrom || 1;
    HANDS.spoke = false;
    HANDS.quietSince = 0;
    HANDS.segStart = 0;
    if (spokeFor < SEG_MIN_MS) return;
    var parts = [];
    if (HANDS.header) parts.push(HANDS.header);
    for (var i = 0; i < HANDS.chunks.length; i++) {
      if (HANDS.chunks[i].i >= from) parts.push(HANDS.chunks[i].data);
    }
    var wordsOnly = HANDS.phase !== 'command';
    handsPrune();
    if (!parts.length) return;
    var blob = null;
    try { blob = new Blob(parts, { type: (HANDS.rec && HANDS.rec.mimeType) || 'audio/webm' }); } catch (e) { blob = null; }
    if (!blob || blob.size < 1200) return;
    handsUpload(blob, wordsOnly, ++SEG_SEQ);
  }

  async function handsUpload(blob, wordsOnly, segId) {
    HANDS.busy = true;
    var started = Date.now();
    if (HANDS.phase === 'command') talkLine(t().transcribing);
    var base64 = null;
    try { base64 = await blobToBase64(blob); } catch (e) { base64 = null; }
    var reply = null;
    if (base64) {
      try {
        var response = await fetch('/api/ai/voice/audio', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            audio: base64,
            mime: blob.type || 'audio/webm',
            lang: LANG,
            heard_only: !!wordsOnly
          })
        });
        reply = await response.json();
      } catch (e) { reply = null; }
    }
    HANDS.busy = false;
    HANDS.lastMs = Date.now() - started;
    var heard = (reply && reply.heard ? String(reply.heard) : '').trim();
    if (!heard) { relabel(); return; }
    if (voiceMode === 'dictation') return dictateHeard(heard, segId);
    if (wordsOnly) return handsAct(heard);
    return handsDecided(heard, (reply && reply.action) || '', (reply && reply.reply) || '');
  }

  // The model heard the recording and chose the command in the same call. The
  // dictionary is only a rescue when the model came back unsure and the words happen
  // to be an exact match; it never overrules the model.
  function handsDecided(heard, action, words) {
    handsPhaseSet('wait');
    show(t().thinking, heard, '');
    var local = localCommand(heard);
    if (!action || action === 'unknown') {
      var rescue = local ? execute(local.action, local.params || {}) : answer(words || t().nothing);
      Promise.resolve(rescue).then(clearTurnLines, clearTurnLines);
      return rescue;
    }
    var done;
    if (action === 'clarify') done = answer(words || t().nothing);
    else {
      if (words) answer(words);
      done = execute(action, {});
    }
    Promise.resolve(done).then(clearTurnLines, clearTurnLines);
    return done;
  }

  function stripWake(text) {
    return String(text || '')
      .replace(/\bhey\s+find\s*it\b/gi, ' ')
      .replace(/\bfind\s*it\b/gi, ' ')
      .replace(/فايند\s*ايت/g, ' ')
      .replace(/فيند\s*ايت/g, ' ')
      .replace(/فايندت/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // The wake phrase opens the assistant; anything said while it is open is a command.
  function handsAct(heard) {
    var hasWake = isWakePhrase(heard);
    var rest = hasWake ? stripWake(heard) : '';
    if (HANDS.phase === 'wait') {
      if (!hasWake) { relabel(); return; }
      if (rest.length >= 2) { wakeHeard(false); return handleSaid(rest); }
      wakeHeard(true);
      return;
    }
    handsPhaseSet('wait');
    if (hasWake && rest.length >= 2) return handleSaid(rest);
    return handleSaid(heard);
  }
  // Loose matching, so fast or accented speech still counts.
  function foldText(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^a-z0-9\u0600-\u06FF]+/g, '');
  }

  function edits(a, b) {
    var m = a.length, n = b.length, prev = [], cur = [], i, j;
    for (j = 0; j <= n; j++) prev[j] = j;
    for (i = 1; i <= m; i++) {
      cur[0] = i;
      for (j = 1; j <= n; j++) {
        cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1));
      }
      prev = cur.slice();
    }
    return prev[n];
  }

  function isWakePhrase(text) {
    var f = foldText(text);
    if (!f) return false;
    if (f.indexOf('findit') >= 0 || f.indexOf('heyfind') >= 0) return true;
    if (f.indexOf('فايند') >= 0 || f.indexOf('فيند') >= 0 || f.indexOf('فايندت') >= 0) return true;
    for (var i = 0; i + 6 <= f.length; i++) {
      if (edits(f.slice(i, i + 6), 'findit') <= 2) return true;
    }
    return false;
  }

  // One table of intents: the action it runs, the page route it opens (null for verbs),
  // and the words people actually use for it in the three languages.
  var INTENT_TABLE = [
    { action: 'open_home', route: 'home',
      en: ['home', 'home page', 'main page', 'start page', 'overview', 'go home', 'back home', 'the homepage', 'front page', 'main screen'],
      tr: ['ana sayfa', 'anasayfa', 'ana sayfaya git', 'baslangic', 'baslangic sayfasi', 'genel bakis', 'eve don', 'ana ekran', 'ilk sayfa', 'ana sayfayi ac'],
      ar: ['الرئيسية', 'الصفحة الرئيسية', 'الرئيسيه', 'الصفحه الرئيسيه', 'الصفحة الاولى', 'نظرة عامة', 'روح للرئيسية', 'افتح الرئيسية', 'الواجهة', 'الصفحة الاساسية'] },
    { action: 'open_explore', route: 'explore',
      en: ['explore', 'explore items', 'items', 'all items', 'listings', 'all listings', 'browse', 'browse items', 'the items page', 'show everything', 'all posts'],
      tr: ['kesfet', 'ilanlar', 'tum ilanlar', 'butun ilanlar', 'gozat', 'ilanlara bak', 'kesfet sayfasi', 'tum kayitlar', 'hepsini goster', 'ilan listesi'],
      ar: ['استكشاف', 'الاعلانات', 'الإعلانات', 'كل الاعلانات', 'تصفح', 'كل المنشورات', 'قائمة الاعلانات', 'وريني كل حاجة', 'كل البلاغات', 'الصفحه بتاعت الاعلانات'] },
    { action: 'open_lost', route: 'lost',
      en: ['lost', 'lost items', 'lost and found', 'missing', 'missing items', 'things people lost', 'show lost', 'lost stuff', 'what people lost', 'lost things list'],
      tr: ['kayip', 'kayiplar', 'kayip esya', 'kayip esyalar', 'kayip esyalari ac', 'kayip esyalari goster', 'kaybettiklerim', 'kayip listesi', 'kayip olanlar', 'kayiplari goster'],
      ar: ['المفقودات', 'مفقودات', 'مفقود', 'الاشياء المفقوده', 'الحاجات المفقوده', 'شوف المفقودات', 'افتح المفقودات', 'الضائع', 'اللي ضاع', 'قائمة المفقودات'] },
    { action: 'open_found', route: 'found',
      en: ['found', 'found items', 'things people found', 'show found', 'found stuff', 'found things list', 'what was found', 'found objects'],
      tr: ['bulunan', 'bulunanlar', 'bulunan esya', 'bulunan esyalar', 'bulunanlari goster', 'bulunan listesi', 'bulunan esyalari ac', 'bulunanlara bak', 'bulunan esyalar listesi'],
      ar: ['الموجودات', 'موجودات', 'الموجود', 'الاشياء الموجوده', 'الحاجات الموجوده', 'افتح الموجودات', 'شوف الموجودات', 'اللي اتلاقى', 'قائمة الموجودات'] },
    { action: 'open_my_ads', route: 'my',
      en: ['my reports', 'my report', 'reports', 'my ads', 'my listings', 'my items', 'my posts', 'my submissions', 'report list', 'what i reported', 'my lost reports', 'please show me my reports', 'show me my reports', 'open my reports'],
      tr: ['raporlarim', 'raporum', 'raporlar', 'ilanlarim', 'benim ilanlarim', 'ilanlarima bak', 'raporlarimi goster', 'ilanlarimi ac', 'benim raporlarim', 'kayitlarim'],
      ar: ['تقاريري', 'تقريري', 'تقارير', 'اعلاناتي', 'إعلاناتي', 'بلاغاتي', 'بلاغي', 'وريني تقاريري', 'افتح اعلاناتي', 'اللي بلغت عنه', 'قائمة تقاريري'] },
    { action: 'open_dashboard', route: 'dashboard',
      en: ['dashboard', 'dash', 'my dash', 'my dashboard', 'control panel', 'my panel', 'user panel', 'account panel', 'my overview', 'admin panel', 'control center'],
      tr: ['panel', 'panom', 'pano', 'panoyu', 'panoya', 'panelim', 'panelimi', 'paneli', 'hesap paneli', 'kontrol paneli', 'yonetim paneli', 'panelimi ac', 'panoyu ac', 'panoya git', 'hesabim paneli'],
      ar: ['لوحة التحكم', 'لوحتي', 'اللوحة', 'لوحة حسابي', 'لوحة التحكم بتاعتي', 'افتح لوحة التحكم', 'لوحة الادارة'] },
    { action: 'open_post', route: 'report',
      en: ['report an item', 'report item', 'new report', 'create report', 'add item', 'post an item', 'post item', 'make a report', 'i lost something', 'i found something', 'report a lost item', 'add a listing'],
      tr: ['ilan ver', 'yeni ilan', 'ilan olustur', 'rapor olustur', 'bildir', 'kayip bildir', 'bulundu bildir', 'ilan ekle', 'yeni kayit', 'bir sey kaybettim'],
      ar: ['ابلاغ', 'أبلغ', 'بلاغ جديد', 'اضف اعلان', 'أضف إعلان', 'اعمل بلاغ', 'عايز ابلغ', 'ضاع مني حاجة', 'لقيت حاجة', 'اعلان جديد'] },
    { action: 'open_ai', route: 'ai',
      en: ['ai studio', 'ai', 'assistant studio', 'studio', 'ai assistant', 'chat with ai', 'smart assistant'],
      tr: ['yapay zeka', 'yapay zeka studyosu', 'ai studyosu', 'asistan studyosu', 'akilli asistan', 'yapay zeka asistani'],
      ar: ['استوديو', 'ذكاء اصطناعي', 'الذكاء الاصطناعي', 'استوديو الذكاء الاصطناعي', 'المساعد الذكي', 'شات الذكاء الاصطناعي'] },
    { action: 'open_feedback', route: 'feedback',
      en: ['feedback', 'community feedback', 'reviews', 'review', 'comments', 'ratings', 'what people say', 'testimonials'],
      tr: ['geri bildirim', 'geri bildirimler', 'yorumlar', 'yorum', 'degerlendirmeler', 'topluluk geri bildirimi', 'insanlar ne diyor'],
      ar: ['تقييمات', 'اراء', 'آراء', 'ملاحظات', 'تعليقات', 'راي الناس', 'تقييم المجتمع', 'المراجعات'] },
    { action: 'open_support', route: 'support',
      en: ['support', 'customer service', 'contact support', 'help', 'help me', 'contact us', 'customer care', 'i need help', 'complaints'],
      tr: ['destek', 'musteri hizmetleri', 'yardim', 'yardim et', 'destek ekibi', 'bize ulasin', 'sikayet', 'iletisim'],
      ar: ['دعم', 'الدعم', 'خدمة العملاء', 'مساعدة', 'ساعدني', 'اتصل بينا', 'شكاوى', 'الدعم الفني', 'تواصل معنا'] },
    { action: 'open_stats', route: 'insights',
      en: ['insights', 'stats', 'statistics', 'analytics', 'numbers', 'the numbers', 'reports summary', 'data'],
      tr: ['istatistik', 'istatistikler', 'icgoruler', 'analiz', 'veriler', 'sayilar', 'rakamlar'],
      ar: ['احصائيات', 'إحصائيات', 'الاحصائيات', 'تحليلات', 'الارقام', 'بيانات', 'الاحصاءات'] },
    { action: 'open_matching', route: 'matching',
      en: ['matching', 'matches', 'possible matches', 'match tool', 'find matches', 'matching tool', 'match my item'],
      tr: ['eslestirme', 'eslesmeler', 'olasi eslesmeler', 'eslestirme araci', 'esimi bul'],
      ar: ['مطابقة', 'المطابقة', 'مطابقات', 'اداة المطابقة', 'شوف المطابقات'] },
    { action: 'open_profile', route: 'profile',
      en: ['account', 'my account', 'profile', 'my profile', 'settings', 'my settings', 'my page', 'user account'],
      tr: ['hesabim', 'hesap', 'profil', 'profilim', 'ayarlar', 'ayarlarim', 'kullanici hesabi'],
      ar: ['حسابي', 'الحساب', 'ملفي', 'الملف الشخصي', 'الاعدادات', 'إعدادات', 'اعداداتي', 'حساب المستخدم'] },
    { action: 'open_notifications', route: 'notifications',
      en: ['notifications', 'notification', 'alerts', 'my alerts', 'messages', 'inbox'],
      tr: ['bildirimler', 'bildirim', 'uyarilar', 'mesajlar', 'gelen kutusu'],
      ar: ['اشعارات', 'إشعارات', 'الاشعارات', 'التنبيهات', 'رسائلي', 'صندوق الوارد'] },
    { action: 'open_saved', route: 'saved',
      en: ['saved', 'saved items', 'favorites', 'favourites', 'bookmarks', 'my saved items'],
      tr: ['kaydedilenler', 'favoriler', 'kaydettiklerim', 'kaydedilen ogeler'],
      ar: ['محفوظات', 'المحفوظة', 'المفضلة', 'اللي حفظته', 'العناصر المحفوظة'] },
    { action: 'describe_page', route: null,
      en: ['where am i', 'where are we', 'which page', 'which page is this', 'what page', 'what page is this', 'what is this page', 'what am i looking at', 'tell me where i am'],
      tr: ['neredeyim', 'neredeyiz', 'hangi sayfa', 'hangi sayfadayim', 'hangi sayfadayız', 'burada neredeyim', 'bu sayfa ne', 'ne goruyorum'],
      ar: ['فين انا', 'وين انا', 'احنا فين', 'إحنا فين', 'احنا في اي صفحة', 'إحنا في أي صفحة', 'اي صفحة', 'أي صفحة', 'نحن في', 'الصفحه دي ايه', 'انا فين'] },
    { action: 'go_back', route: null,
      en: ['go back', 'back', 'previous', 'previous page', 'back one page', 'return'],
      tr: ['geri', 'geri don', 'geri dön', 'onceki', 'önceki', 'onceki sayfa', 'geri git'],
      ar: ['رجوع', 'ارجع', 'أرجع', 'ارجع لورا', 'الرجوع', 'الصفحة السابقة', 'ارجع تاني'] },
    { action: 'next_page', route: null,
      en: ['next', 'next page', 'more', 'more results', 'show more', 'continue'],
      tr: ['sonraki', 'ileri', 'sonraki sayfa', 'daha fazla', 'devam'],
      ar: ['التالي', 'الصفحة التالية', 'كمان', 'المزيد', 'اعرض المزيد'] },
    { action: 'close_panel', route: null,
      en: ['close', 'close this', 'close the assistant', 'close the panel', 'dismiss', 'hide', 'hide this panel', 'hide the panel', 'close this panel', 'hide the assistant'],
      tr: ['kapat', 'paneli kapat', 'asistani kapat', 'gizle', 'bu paneli gizle', 'asistani gizle'],
      ar: ['اقفل', 'أقفل', 'اغلق', 'إغلق', 'اقفل اللوحة', 'اخفي', 'اخفي اللوحة', 'اخفي هذه اللوحة', 'اقفل هذه اللوحة'] },
    { action: 'open_login', route: null,
      en: ['login', 'log in', 'sign in', 'signin', 'enter my account'],
      tr: ['giris', 'giriş', 'giris yap', 'hesabima gir'],
      ar: ['دخول', 'تسجيل الدخول', 'ادخل حسابي', 'سجل دخول'] },
    { action: 'logout', route: null,
      en: ['logout', 'log out', 'sign out', 'signout', 'exit my account'],
      tr: ['cikis', 'çıkış', 'cikis yap', 'hesabimdan cik'],
      ar: ['خروج', 'تسجيل الخروج', 'اخرج من حسابي', 'سجل خروج'] }
  ];

  var PAGE_WORDS = [];
  var INTENT_WORDS = [];
  (function () {
    for (var i = 0; i < INTENT_TABLE.length; i++) {
      var row = INTENT_TABLE[i];
      var words = (row.en || []).concat(row.tr || []).concat(row.ar || []);
      var entry = { action: row.action, words: words };
      if (row.route) PAGE_WORDS.push(entry); else INTENT_WORDS.push(entry);
    }
  })();

  // Words that carry no meaning on their own: politeness, verbs of intent, articles.
  var FILLERS = ['please', 'kindly', 'could you', 'can you', 'i want', 'i would like', 'let me see', 'take me',
    'go to', 'goto', 'go', 'open', 'show', 'show me', 'bring', 'navigate', 'switch', 'the', 'my', 'me', 'to',
    'page', 'section', 'tab', 'view', 'screen', 'now',
    'lutfen', 'beni', 'gotur', 'git', 'gider', 'ac', 'acarmisin', 'goster', 'gosterir', 'sayfasina', 'sayfasi',
    'sayfa', 'bolum', 'sekme', 'istiyorum', 'gormek', 'bakayim',
    'من فضلك', 'خدني', 'خذني', 'روح', 'على', 'الى', 'إلى', 'افتح', 'أفتح', 'وريني', 'ورني', 'عايز', 'بدي', 'اريد',
    'أريد', 'شوف', 'اظهر', 'أظهر', 'صفحة', 'الصفحة', 'قسم', 'تبويب'];

  function foldWords(text) {
    var folded = String(text || '')
      .toLowerCase()
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
      .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
      .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    // Arabic keeps its letters: strip diacritics and the tatweel, and fold the
    // hamza and alef forms so "ابلغ" and "أبلغ" are the same word.
    return folded
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[\u0623\u0625\u0622]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A');
  }

  function dropFillers(text) {
    var out = ' ' + text + ' ';
    for (var i = 0; i < FILLERS.length; i++) {
      var f = foldWords(FILLERS[i]);
      if (!f) continue;
      out = out.split(' ' + f + ' ').join(' ');
    }
    return out.replace(/\s+/g, ' ').trim();
  }

  // Score every page by the words it shares with the sentence; the best one wins.
  function matchPage(text) {
    var folded = foldWords(text);
    if (!folded) return null;
    var stripped = dropFillers(folded);
    var haystacks = [stripped, folded];
    var best = null;
    for (var p = 0; p < PAGE_WORDS.length; p++) {
      var entry = PAGE_WORDS[p];
      for (var w = 0; w < entry.words.length; w++) {
        var word = foldWords(entry.words[w]);
        if (word.length < 3) continue;
        for (var h = 0; h < haystacks.length; h++) {
          var hay = haystacks[h];
          if (!hay) continue;
          var hit = hay.indexOf(word) >= 0;
          if (!hit) continue;
          var score = word.split(' ').length * 10 + word.length + (h === 0 ? 5 : 0);
          if (!best || score > best.score) best = { action: entry.action, score: score, word: word };
        }
      }
    }
    return best;
  }

  function matchIntent(text) {
    var folded = foldWords(text);
    if (!folded) return null;
    var best = null;
    for (var i = 0; i < INTENT_WORDS.length; i++) {
      var entry = INTENT_WORDS[i];
      for (var w = 0; w < entry.words.length; w++) {
        var word = foldWords(entry.words[w]);
        if (word.length < 3) continue;
        if (folded.indexOf(word) < 0) continue;
        var score = word.split(' ').length * 10 + word.length;
        if (!best || score > best.score) best = { action: entry.action, score: score, word: word };
      }
    }
    return best;
  }

  function localCommand(text) {
    var raw = String(text || '').toLowerCase().trim();
    if (!raw) return null;
    var intent = matchIntent(raw);
    var page = matchPage(raw);
    if (intent && (!page || intent.score >= page.score)) return { action: intent.action, params: {} };
    if (page) return { action: page.action, params: {} };
    if (page) return { action: page.action, params: {} };
    var m = raw.match(/^(?:search for|search|find|look for|ابحث عن|دور على|ابحث)\s+(.{2,40})$/);
    if (!m) m = raw.match(/^(.{2,40})\s+(?:ara|bul)$/);
    if (m) return { action: 'search_name', params: { q: m[1].trim() } };
    return null;
  }

  // The words appear while the model is still writing them, then the action runs.
  async function streamTurn(said) {
    var resp;
    try {
      resp = await fetch('/api/ai/voice/stream', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: said, lang: answerLang || LANG })
      });
    } catch (e) {
      return run(said);
    }
    if (!resp || !resp.ok || !resp.body || !resp.body.getReader) return run(said);
    var reader = resp.body.getReader();
    var dec = new TextDecoder();
    var buf = '', shown = '', final = null;
    streamBubble = addBubble('', 'bot');
    try {
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        buf += dec.decode(step.value, { stream: true });
        var cut;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          var line = buf.slice(0, cut).replace(/^data:\s*/, '').trim();
          buf = buf.slice(cut + 2);
          if (!line) continue;
          var msg = null;
          try { msg = JSON.parse(line); } catch (e) { continue; }
          if (msg.delta) {
            shown += msg.delta;
            if (streamBubble) streamBubble.textContent = shown;
            scrollLog();
          }
          if (msg.done) final = msg;
        }
      }
    } catch (e) { /* fall back below */ }
    if (!final || !final.action || final.action === 'unknown') {
      if (streamBubble) { streamBubble.remove(); streamBubble = null; }
      return run(said);
    }
    if (final.reply && streamBubble) { streamBubble.textContent = final.reply; scrollLog(); }
    return execute(final.action, final.params || {});
  }

  // Used by the typed chat: a sentence that is a site command (open a page, search,
  // filter) runs here; anything else goes to the assistant's chat.
  window.fiLocalCommand = function (text) {
    var local = localCommand(text);
    if (!local) return false;
    answerLang = pickedLang();
    Promise.resolve(execute(local.action, local.params || {})).catch(function () { /* answered below */ })
      .then(function () { answerLang = null; });
    return true;
  };
  window.fiServerCommand = async function (text, signal) {
    var resp;
    try {
      resp = await fetch('/api/ai/voice/stream', {
        method: 'POST', signal: signal,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: text, lang: pickedLang() })
      });
    } catch (e) { return false; }
    if (!resp || !resp.ok || !resp.body || !resp.body.getReader) return false;
    var reader = resp.body.getReader(), dec = new TextDecoder(), buf = '', final = null;
    try {
      for (;;) {
        var step = await reader.read();
        if (step.done) break;
        buf += dec.decode(step.value, { stream: true });
        var cut;
        while ((cut = buf.indexOf('\n\n')) >= 0) {
          var line = buf.slice(0, cut).replace(/^data:\s*/, '').trim();
          buf = buf.slice(cut + 2);
          if (!line) continue;
          try { var m = JSON.parse(line); if (m.done) final = m; } catch (e) { /* skip */ }
        }
      }
    } catch (e) { return false; }
    if (!final || !final.action || final.action === 'unknown' || final.action === 'clarify') return false;
    answerLang = pickedLang();
    try { await execute(final.action, final.params || {}); } catch (e) { /* the page still moved */ }
    answerLang = null;
    return true;
  };

  // One turn may be heard in up to three languages before it is handed to the model.
  var listenTries = 0;
  var LISTEN_ORDER = ['en', 'tr', 'ar'];

  function nextListenLang() {
    if (listenTries >= 3) return null;
    var start = LISTEN_ORDER.indexOf(LANG);
    var code = LISTEN_ORDER[(start + listenTries) % 3];
    listenTries++;
    return code;
  }

  async function handleSaid(said) {
    lastHeard = said;
    answerLang = detectLang(said) || LANG;
    show(t().thinking, said, '');
    var local = localCommand(said);
    try {
      statusEl.textContent = '';
      if (local) { return await execute(local.action, local.params || {}); }
      return await streamTurn(said);
    } catch (e) {
      return answer(t().offline);
    } finally {
      answerLang = null;
      wakeTurnActive = false;
      handsPhaseSet('wait');
      clearTurnLines();
      if (!listening) wakeArmSoon(200);
    }
  }

  // Tap to talk: one tap records one sentence and the server transcribes it.
  var talkActive = false;

  function talkLine(text) {
    var el = document.querySelector('.wake-hint');
    if (el) el.textContent = text;
  }

  function talkStart() { start(); }
  function talkStop() { stop(); }

  // When a turn is over the small lines go quiet again, so nothing on the panel keeps
  // saying "Working on it" after the answer has already arrived.
  function clearTurnLines() {
    if (statusEl) statusEl.textContent = '';
    if (replyEl) replyEl.textContent = '';
    if (retryBtn) retryBtn.hidden = true;
  }

  function wakeHeard(withVoice) {
    // The panel reacts the instant the phrase lands, then the short line is spoken
    // while the same microphone keeps listening for the command.
    openPanel(true);
    show(t().wakeHeard, '', '');
    if (withVoice !== false) speak(t().wakeHeard);
    handsPhaseSet('command');
  }

  function setWake(on) {
    on = false;
    wakeWanted = false;
    try { localStorage.setItem('fi-wake2', on ? '1' : '0'); } catch (e) { /* private mode */ }
    wakeNoteKey = '';
    if (on) { wakeTurnActive = false; armWake(); }
    else { handsStop(); wakeOn = false; }
    if (wakeToggle) wakeToggle.checked = on;
    relabel();
    setStatus();
  }

  function mount() {
    document.addEventListener('keydown', function (e) {
      var el = e.target || {};
      var tag = String(el.tagName || '').toLowerCase();
      var typing = tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
      if (e.key === 'Escape') { closePanel(); return; }
      if (wakeNeedsGesture) { wakeNeedsGesture = false; armWake(); }
      if (e.key === '/' && !typing && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        openPanel(true);
      }
    });
    embedPanel();
    // On by default, and it stays on until he turns it off himself.
    wakeWanted = false;
    wakeOn = wakeWanted;
    if (wakeToggle) wakeToggle.checked = wakeWanted;
    // Opening the assistant himself is what allows the wake word to listen.
    function markOpened() { panelUsed = true; if (wakeWanted) wakeArmSoon(400); }
    var launcherBtn = document.getElementById('chatLauncher');
    if (launcherBtn) launcherBtn.addEventListener('click', markOpened);
    if (micBtn) micBtn.addEventListener('click', markOpened);
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState === 'visible') wakeArmSoon(400);
      else handsStop();
    });
    window.addEventListener('pageshow', function () { wakeArmSoon(500); });
    window.addEventListener('focus', function () {
      micPermissionState().then(function (state) {
        if (state === 'granted' && wakeNoteKey) { wakeNoteKey = ''; relabel(); }
        wakeArmSoon(600);
      });
    });
    window.addEventListener('online', function () { wakeArmSoon(800); });
    clearInterval(embedTimer);
    embedTimer = setInterval(embedPanel, 1500);
    if (window.speechSynthesis) {
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }
    if (!localStorage.getItem('fi-voice-lang')) LANG = siteLang();
    if (!document.getElementById('voiceBtn')) buildUi();
    relabel();
    // Hands-free runs only if the visitor turned it on. In the default tap mode the
    // microphone stays closed until the mic button is pressed.
    if (wakeWanted) wakeArmSoon(600);
  }

  window.FindItVoice = {
    run: run, start: start, stop: stop, execute: execute, mount: mount,
    openPanel: openPanel, wakeHeard: wakeHeard, setWake: setWake, match: localCommand,
    isWake: isWakePhrase, stripWake: stripWake, handsStart: armWake, handsStop: handsStop,
    hands: function () {
      return { on: HANDS.on, phase: HANDS.phase, busy: HANDS.busy, peak: HANDS.peak,
        lastMs: HANDS.lastMs, chunks: HANDS.index, note: wakeNoteKey };
    }
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount);
  } else {
    mount();
  }

  document.addEventListener('click', function () {
    setTimeout(relabel, 300);
  });
})();
