// Voice assistant for FindIt.
// The browser sends the sentence it heard. Gemini reads the whole sentence and
// picks the closest command from the fixed list below; the server rejects
// anything outside the list, so the model can never invent a command or a URL.

const ACTIONS = {
 open_explore: { params: [] },
 open_lost: { params: [] },
 open_found: { params: [] },
 open_my_ads: { params: [] },
 open_matching: { params: [] },
 open_home: { params: [] },
 describe_page: { params: [] },
 open_profile: { params: [] },
 open_notifications: { params: [] },
 open_saved: { params: [] },
 open_stats: { params: [] },
 open_post: { params: [] },
 filter_type: { params: ['type'] },
 search_name: { params: ['q'] },
 search_colour: { params: ['q'] },
 search_place: { params: ['q'] },
 filter_category: { params: ['category'] },
 open_result: { params: ['n'] },
 next_page: { params: [] },
 stop_listening: { params: [] },
 post_item: { params: ['title'] },
 clarify: { params: ['question'] }
};

const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];

// People name the categories in their own language, so map what they say onto the
// six categories the site stores.
const CATEGORY_WORDS = {
 Electronics: ['electronics', 'electronic', 'elektronik', 'الالكترونيات', 'إلكترونيات', 'الكترونيات', 'اجهزة', 'أجهزة'],
 Accessories: ['accessories', 'aksesuar', 'aksesuarlar', 'اكسسوارات', 'إكسسوارات'],
 Keys: ['keys', 'key', 'anahtar', 'anahtarlar', 'مفاتيح', 'مفتاح'],
 Bags: ['bags', 'bag', 'canta', 'çantalar', 'شنط', 'حقيبة', 'حقائب'],
 Documents: ['documents', 'document', 'belge', 'belgeler', 'مستندات', 'وثائق', 'اوراق', 'أوراق'],
 Other: ['other', 'diger', 'diğer', 'اخرى', 'أخرى']
};

function matchCategory(value) {
 const wanted = clean(value, 40).toLowerCase();
 if (!wanted) return '';
 const exact = CATEGORIES.filter(function (c) { return c.toLowerCase() === wanted; })[0];
 if (exact) return exact;
 const found = Object.keys(CATEGORY_WORDS).filter(function (name) {
 return CATEGORY_WORDS[name].some(function (word) { return wanted.indexOf(word) >= 0 || word.indexOf(wanted) >= 0; });
 })[0];
 return found || '';
}

// The prompt teaches the model what each command means with everyday sentences in
// the three languages people actually speak here, so it reads intent rather than
// matching single words.
const GUIDE = [
 'open_lost — show the lost items list.',
 ' en: "show me the lost items", "what have people lost", "open the missing stuff"',
 ' tr: "kayıp eşyaları aç", "kayıpları göster", "ne kaybolmuş bakayım"',
 ' ar: "افتح الحاجات الضايعة", "وريني المفقودات", "اللي ضاع"',
 'open_found — show the found items list.',
 ' en: "show the found items", "what did people find", "open found stuff"',
 ' tr: "bulunanları göster", "bulunan eşyaları aç"',
 ' ar: "افتح الموجودات", "وريني اللي لقوه"',
 'open_my_ads — the ads the person posted.',
 ' en: "open my ads", "show my reports", "what did I post"',
 ' tr: "ilanlarımı aç", "benim ilanlarım", "ne paylaştım"',
 ' ar: "افتح إعلاناتي", "وريني اللي نشرته"',
 'open_matching — run the matching tool on the first result.',
 ' en: "find matches", "look for a match", "match it"',
 ' tr: "eşleştir", "eşleşme bul"',
 ' ar: "طابق", "دور على تطابق"',
 'open_home — go back to the home page.',
 ' en: "go home", "take me back", "start page"',
 ' tr: "ana sayfaya dön", "eve dön", "başa dön"',
 ' ar: "روح للرئيسية", "رجّعني للبداية"',
 'open_explore — show the explore page with all items. No verb needed: a bare noun is still a command.',
 ' en: "go to explore items", "open explore", "explore", "items", "listings", "browse", "show all items"',
 ' tr: "keşfet", "ilanlara git", "eşyalar", "hepsini göster"',
 ' ar: "افتح الاستكشاف", "المنشورات", "كل الحاجات"',
 'describe_page — he asks where he is or what is in front of him: describe the current page out loud. No params.',
 ' en: "where am I", "what is in front of me", "what can I do here", "what is on this page"',
 ' tr: "neredeyim", "burada ne var", "önümde ne var", "bu sayfada ne yapabilirim"',
 ' ar: "احنا فين", "شايف ايه قدامك", "اقدر اعمل ايه هنا", "في ايه في الصفحة"',
 'open_profile — open his own profile / account page.',
 ' en: "open my profile", "my account", "profile"',
 ' tr: "profilim", "hesabım", "profil aç"',
 ' ar: "الملف الشخصي", "حسابي"',
 'open_notifications — open his notifications.',
 ' en: "notifications", "my alerts", "anything new for me"',
 ' tr: "bildirimler", "bildirimlerim"',
 ' ar: "الإشعارات", "التنبيهات"',
 'open_saved — open his saved searches.',
 ' en: "saved searches", "my saved searches"',
 ' tr: "kaydedilen aramalar", "kayıtlı aramalar"',
 ' ar: "البحوث المحفوظة", "بحثي المحفوظ"',
 'open_stats — open the stats / insights page.',
 ' en: "stats", "insights", "how many items", "statistics"',
 ' tr: "istatistikler", "insights", "kaç ilan var"',
 ' ar: "الإحصائيات", "الأرقام"',
 'open_post — go to the post form to publish a new report (without filling it).',
 ' en: "post an item", "new report", "report a lost item", "I want to post"',
 ' tr: "ilan ver", "yeni ilan", "kayıp bildir"',
 ' ar: "انشر إعلان", "بلاغ جديد"',
 'filter_type — filter the list by lost or found. params {type} = "lost", "found" or "all".',
 ' en: "filter lost", "only lost", "lost only", "show found", "show found items", "show me the lost ones"',
 ' tr: "sadece kayıp", "kayıpları filtrele", "bulunanları göster", "sadece bulunan"',
 ' ar: "المفقود فقط", "وريني الموجود", "فلتر المفقود"',
 'search_name — search by the item name. params {q} = the item word he said.',
 ' en: "search for umbrella", "look for a key", "anything called miftah"',
 ' tr: "şemsiye ara", "miftah diye ara", "kalem var mı"',
 ' ar: "دور على مظلة", "ابحث عن مفتاح", "في قلم؟"',
 'search_colour — search by colour. params {q} = the colour he said.',
 ' en: "search blue", "show me the black ones", "anything red"',
 ' tr: "mavi olanları göster", "siyah ara", "kırmızı var mı"',
 ' ar: "دور على الأزرق", "وريني الأسود", "في أحمر؟"',
 'search_place — search by the place where it was lost or found. params {q} = the place.',
 ' en: "show what was found in the library", "search the cafeteria", "things from the lab"',
 ' tr: "kütüphanedekileri göster", "kafeteryada ne var", "labdekiler"',
 ' ar: "وريني اللي في المكتبة", "دور في الكافيتيريا", "اللي في المختبر"',
 'filter_category — filter the list by category. params {category} must be one of: ' + CATEGORIES.join(', ') + '.',
 ' en: "only electronics", "show keys", "just bags"',
 ' tr: "sadece elektronik", "anahtarlar", "çantalar kalsın"',
 ' ar: "الالكترونيات بس", "المفاتيح فقط", "الشنط بس"',
 'open_result — open the Nth result in the list. params {n} = 1, 2, 3 ...',
 ' en: "open the first one", "show me the second result", "the third ad"',
 ' tr: "ilkini aç", "ikinciyi göster", "üçüncü ilan"',
 ' ar: "افتح اول واحدة", "وريني التانية", "التالتة"',
 'next_page — show more results further down the list.',
 ' en: "more results", "next", "keep going"',
 ' tr: "devamı", "daha fazla göster", "sonraki"',
 ' ar: "كمّل", "وريني كمان", "التالي"',
 'stop_listening — stop the voice assistant.',
 ' en: "stop", "stop listening", "that is all"',
 ' tr: "dur", "dinlemeyi bırak", "yeter"',
 ' ar: "وقف", "بس كده", "خلاص"',
 'post_item — he is telling you about something he lost or found and wants the post form filled. params {title, colour, place, category, description, type}. title is the item name only (for example "blue umbrella" -> title "umbrella", colour "blue"). place is where it happened. category is one of ' + CATEGORIES.join(', ') + ' or "". type is "lost" or "found". description is one short sentence in his own words.',
 ' en: "I lost my black wallet in the cafeteria", "found a blue umbrella at the library"',
 ' tr: "kütüphanede mavi şemsiye buldum", "kafeteryada siyah cüzdanımı kaybettim"',
 ' ar: "لقيت مظلة زرقاء في المكتبة", "ضاع مني محفظة سوداء في الكافيتيريا"',
 'clarify — you truly cannot tell what he wants. params {question} = one short question in his language, offering the two or three commands you think are closest.',
 'unknown — only when the sentence has nothing to do with FindIt.'
].join('\n');

const limits = new Map();

function clean(value, max) {
 return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').slice(0, max);
}

function readParams(action, raw) {
 const params = {};
 const source = raw && typeof raw === 'object' ? raw : {};

 if (action === 'post_item') {
 const title = clean(source.title, 60);
 if (!title) return null;
 params.title = title;
 params.colour = clean(source.colour, 30);
 params.place = clean(source.place, 60);
 params.category = matchCategory(source.category);
 params.description = clean(source.description, 200);
 params.type = /lost|kayıp|ضاع|مفقود/i.test(String(source.type || '')) ? 'lost' : 'found';
 return params;
 }

 if (action === 'clarify') {
 const question = clean(source.question, 120);
 if (!question) return null;
 params.question = question;
 return params;
 }

 const wanted = ACTIONS[action].params;
 if (wanted.indexOf('q') >= 0) {
 const q = clean(source.q || source.query || source.name || source.text || source.value, 60);
 if (!q) return null;
 params.q = q;
 }
 if (wanted.indexOf('category') >= 0) {
 const match = matchCategory(source.category);
 if (!match) return null;
 params.category = match;
 }
 if (wanted.indexOf('type') >= 0) {
 const raw = String(source.type || source.kind || source.filter || source.value || '').toLowerCase();
 const match = ['lost', 'found', 'all'].filter(function (v) { return raw.indexOf(v) >= 0; })[0];
 if (!match) return null;
 params.type = match;
 }
 if (wanted.indexOf('n') >= 0) {
 const n = parseInt(source.n, 10);
 if (!n || n < 1 || n > 20) return null;
 params.n = n;
 }
 return params;
}

function parseJson(text) {
 const s = String(text || '').trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
 try {
 return JSON.parse(s);
 } catch (e) {
 const a = s.indexOf('{');
 const b = s.lastIndexOf('}');
 if (a >= 0 && b > a) {
 try { return JSON.parse(s.slice(a, b + 1)); } catch (e2) { return null; }
 }
 return null;
 }
}


// The plainest sentences are answered here, without a model round trip. Only exact
// matches from this short list take the shortcut; anything else goes to the model.
const FAST = [
  { action: 'describe_page', words: ['merhaba', 'selam', 'hello', 'hi', 'hey', 'مرحبا', 'السلام عليكم', 'what can you do', 'yardim', 'help', 'naber', 'merhaba nasilsin'] },
  { action: 'open_lost', words: ['lost items', 'lost', 'kayip esya', 'kayip esyalar', 'kayip esyalari ac', 'kayiplar', 'kayiplari ac', 'kayip esyalari goster', 'المفقودات', 'المفقود', 'افتح المفقودات', 'اعرض المفقودات'] },
  { action: 'open_found', words: ['found items', 'found', 'bulunan esya', 'bulunanlar', 'bulunan esyalari ac', 'الموجودات', 'افتح الموجودات'] },
  { action: 'open_my_ads', words: ['my ads', 'show my ads', 'open my ads', 'ilanlarim', 'ilanlarimi ac', 'ilanlarimi goster', 'إعلاناتي', 'اعلاناتي', 'افتح اعلاناتي'] },
  { action: 'open_home', words: ['home', 'go home', 'home page', 'ana sayfa', 'ana sayfaya git', 'الرئيسية', 'الصفحة الرئيسية'] }
];

function foldText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[?!.,;:"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fastCommand(text) {
  const said = foldText(text);
  if (!said || said.split(' ').length > 5) return null;
  for (let i = 0; i < FAST.length; i++) {
    const words = FAST[i].words.map(foldText);
    if (words.indexOf(said) >= 0) return { action: FAST[i].action, params: {} };
  }
  return null;
}


// One short call that both picks the command and writes the sentence, streamed back so
// the panel can show the words while the model is still writing them.
const SHORT_GUIDE = [
  'open_lost lost items list', 'open_found found items list', 'open_explore the explore page',
  'open_my_ads his own ads', 'open_matching the matching tool', 'open_home the home page',
  'describe_page describe the page he is on', 'open_profile his profile', 'open_notifications notifications',
  'open_saved saved items', 'open_stats statistics', 'open_post the post form',
  'filter_type type=lost|found', 'search_name q=name', 'search_colour q=colour', 'search_place q=place',
  'filter_category category=Electronics|Accessories|Keys|Bags|Documents|Other',
  'open_result n=number', 'next_page more results', 'stop_listening stop', 'post_item title=...',
  'clarify question=one short question'
].join('\n');

function shortPrompt(text, lang) {
  return 'You are the voice command reader for FindIt, a campus lost-and-found site.\n' +
    'Commands:\n' + SHORT_GUIDE + '\n' +
    'He is speaking ' + lang + '. Read the whole sentence, not single words.\n' +
    'Reply with JSON only, in this exact order: {"action":"<command>","params":{},"reply":"<one short spoken sentence in the same language as his sentence>"}.\n' +
    'The reply is what the site says back to him, so keep it under 20 words, and put no quotes inside it.\n' +
    'If nothing fits, use clarify with a short question in his language.\n' +
    'Sentence: ' + JSON.stringify(text);
}

function replySoFar(raw) {
  // The reply is the last field, so it can be shown while it is still being written.
  var m = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!m) return '';
  return m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

async function streamCommand(key, text, lang, onDelta) {
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
  ];
  const gen = { maxOutputTokens: 160, responseMimeType: 'application/json', temperature: 0 };
  const bodies = [
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: shortPrompt(text, lang) }] }], generationConfig: Object.assign({ thinkingConfig: { thinkingBudget: 0 } }, gen) }),
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: shortPrompt(text, lang) }] }], generationConfig: gen })
  ];
  for (let i = 0; i < models.length; i++) {
   for (let v = 0; v < bodies.length; v++) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 9000);
    let raw = '';
    let sent = 0;
    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':streamGenerateContent?alt=sse',
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
          body: bodies[v]
        }
      );
      if (!response.ok || !response.body) {
        if (response.status === 400 && v === 0) continue;
        if (i === models.length - 1) return null;
        continue;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 1);
          if (line.indexOf('data:') !== 0) continue;
          let piece;
          try { piece = JSON.parse(line.slice(5).trim()); } catch (e) { continue; }
          const parts = (piece.candidates && piece.candidates[0] && piece.candidates[0].content && piece.candidates[0].content.parts) || [];
          raw += parts.map(function (p) { return p.text || ''; }).join('');
          const seen = replySoFar(raw);
          if (seen.length > sent) { onDelta(seen.slice(sent)); sent = seen.length; }
        }
      }
      const answer = parseJson(raw);
      if (answer && answer.action) return answer;
      if (i === models.length - 1) return null;
    } catch (e) {
      if (i === models.length - 1) return null;
    } finally {
      clearTimeout(timer);
    }
   }
  }
  return null;
}

async function askGemini(key, text, lang) {
  // One fast model, one fallback, and no thinking: thinking time was the largest
  // part of every answer.
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
  ];
const prompt =
 'You are the command reader for FindIt, a campus lost-and-found website.\n' +
 'Work out what the person wants from the whole sentence. Do not match single words: ' +
 'accept synonyms, dialect, colloquial and mixed phrasing, small typos, and sentences that ' +
 'combine several wishes (pick the main one). The sentence may be Turkish, Arabic, English or a mix.\n\n' +
 'The only commands are:\n' + GUIDE + '\n\n' +
 'Reply with JSON only, no prose: {"action":" ","params":{}}\n' +
 'If you are not sure which command he means, use "clarify" and ask one short question in his language ' +
 'that offers the closest choices inside the question itself, for example: "Did you mean show the lost ' +
 'items, or search by name?" Never invent a command outside the list.\n' +
 'A bare noun with no verb is still a command: "items", "explore", "listings" mean open_explore; ' +
 '"keys", "bags" mean filter_category. When the sentence itself says search, look for or find ' +
 '(or ara, bul, "دور على"), use search_name even if the word is also a category name: "search for keys" ' +
 'is search_name with q=keys, while plain "keys" is filter_category Keys. ' +
 'A one-word answer is a full answer: if you asked a question and ' +
 'he replies with one word such as "lost", "found", "yes" or "no", read it as that choice.\n' +
 'He is speaking ' + lang + ' now.\n' +
 'Sentence: ' + JSON.stringify(text);
   const bodies = [
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 300, responseMimeType: 'application/json', temperature: 0 } })
  ];
  for (let i = 0; i < models.length; i++) {
    if (i > 0) await new Promise(function (r) { setTimeout(r, 300); });
    for (let v = 0; v < bodies.length; v++) {
      const controller = new AbortController();
      const timer = setTimeout(function () { controller.abort(); }, 9000);
      try {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent',
          {
            method: 'POST',
            signal: controller.signal,
            headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
            body: bodies[v]
          }
        );
        const data = await response.json().catch(function () { return {}; });
        if (!response.ok) {
          // A model that rejects the no-thinking option still gets a plain try.
          if (response.status === 400 && v === 0) continue;
          if ([400, 401, 403].indexOf(response.status) >= 0) return null;
          continue;
        }
        const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const answer = parseJson(parts.map(function (p) { return p.text || ''; }).join(''));
        if (answer) return answer;
      } catch (e) {
        // try the next body or model
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return null;
}

async function runCommand(key, text, lang) {
 let answer = await askGemini(key, text, lang);
 if (!answer || !answer.action || !ACTIONS[answer.action]) {
 answer = await askGemini(key, text, lang);
 }
 if (!answer || !answer.action || !ACTIONS[answer.action]) {
 return { action: 'unknown', params: {} };
 }
 const params = readParams(answer.action, answer.params);
 if (!params) return { action: 'unknown', params: {} };
 return { action: answer.action, params: params };
}

// Speech recognition in the browser is unreliable on some machines, so the page can send
// the recorded audio here instead. Gemini reads it and we run the same command pipeline.
async function transcribe(key, base64, mime, lang) {
 // A transcript is one short line, so thinking is off and the token budget is small.
 // Several attempts run at once and the first clear transcript wins: one slow request
 // can no longer hold the whole answer back, which is what made this take ten seconds.
 const models = [
 process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
 process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
 ];
 // The panel knows which language he is using, and saying it out loud stops the model
 // from writing Arabic as Latin letters or turning Turkish into nonsense.
 const langName = { en: 'English', tr: 'Turkish', ar: 'Arabic' }[lang] || 'English';
 const prompt =
 'Transcribe this recording exactly as it was spoken. It is a command for a campus ' +
 'lost-and-found website. The speaker is most likely speaking ' + langName + ', so write ' +
 'the transcript in that language and its own script. Reply with the transcript only, no ' +
 'quotes and no commentary. If the recording has no clear speech, is silence or noise, ' +
 'reply with exactly NONE and nothing else.';
 const contents = [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }] }];
 const fast = { maxOutputTokens: 64, temperature: 0, thinkingConfig: { thinkingBudget: 0 } };

 function ask(model, config) {
 return (async function () {
 const controller = new AbortController();
 const timer = setTimeout(function () { controller.abort(); }, 5000);
 try {
 const response = await fetch(
 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
 {
 method: 'POST',
 signal: controller.signal,
 headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
 body: JSON.stringify({ contents: contents, generationConfig: config })
 }
 );
 if (!response.ok) return '';
 const data = await response.json().catch(function () { return {}; });
 const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
 const said = clean(parts.map(function (p) { return p.text || ''; }).join(' '), 200);
 // The model answers NONE for silence, so a quiet recording never turns into a made-up command.
 if (!said || /^none\.?$/i.test(said)) return '';
 return said;
 } catch (e) {
 return '';
 } finally {
 clearTimeout(timer);
 }
 })();
 }

 const attempts = [ask(models[0], fast), ask(models[1], fast)];
 return await new Promise(function (resolve) {
 let done = false;
 let left = attempts.length;
 attempts.forEach(function (p) {
 p.then(function (said) {
 if (done) return;
 if (said) { done = true; resolve(said); return; }
 left--;
 if (!left) { done = true; resolve(''); }
 }).catch(function () {
 left--;
 if (!left && !done) { done = true; resolve(''); }
 });
 });
 });
}

module.exports = async function voiceRoute(route, req, res, db, ctx) {
 if (['/api/ai/voice', '/api/ai/voice/audio', '/api/ai/voice/stream'].indexOf(route) < 0 || req.method !== 'POST') return false;
 const json = ctx.json;
 const body = ctx.body;
 const auth = require('./auth');

 const key = process.env.GEMINI_API_KEY;
 if (!key) {
 json(res, 503, { error: 'The voice assistant is not configured.' });
 return true;
 }

 const ip = auth.clientIp(req);
 const now = Date.now();
 const record = limits.get(ip) || { count: 0, reset: now + 600000 };
 if (now > record.reset) { record.count = 0; record.reset = now + 600000; }
 record.count++;
 limits.set(ip, record);
 if (record.count > 60) {
 json(res, 429, { error: 'Too many voice commands. Please wait a minute.' });
 return true;
 }

 const b = await body(req);
 const lang = ['en', 'tr', 'ar'].indexOf(String(b.lang)) >= 0 ? String(b.lang) : 'en';

 if (route === '/api/ai/voice/audio') {
 const startedAt = Date.now();
 const audio = String(b.audio || '');
 const mime = clean(b.mime, 60) || 'audio/webm';
// The browser sends the sentence it heard. Gemini reads the whole sentence and
// picks the closest command from the fixed list below; the server rejects
// anything outside the list, so the model can never invent a command or a URL.

const ACTIONS = {
 open_explore: { params: [] },
 open_lost: { params: [] },
 open_found: { params: [] },
 open_my_ads: { params: [] },
 open_matching: { params: [] },
 open_home: { params: [] },
 describe_page: { params: [] },
 open_profile: { params: [] },
 open_notifications: { params: [] },
 open_saved: { params: [] },
 open_stats: { params: [] },
 open_post: { params: [] },
 filter_type: { params: ['type'] },
 search_name: { params: ['q'] },
 search_colour: { params: ['q'] },
 search_place: { params: ['q'] },
 filter_category: { params: ['category'] },
 open_result: { params: ['n'] },
 next_page: { params: [] },
 stop_listening: { params: [] },
 post_item: { params: ['title'] },
 clarify: { params: ['question'] }
};

const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];

// People name the categories in their own language, so map what they say onto the
// six categories the site stores.
const CATEGORY_WORDS = {
 Electronics: ['electronics', 'electronic', 'elektronik', 'الالكترونيات', 'إلكترونيات', 'الكترونيات', 'اجهزة', 'أجهزة'],
 Accessories: ['accessories', 'aksesuar', 'aksesuarlar', 'اكسسوارات', 'إكسسوارات'],
 Keys: ['keys', 'key', 'anahtar', 'anahtarlar', 'مفاتيح', 'مفتاح'],
 Bags: ['bags', 'bag', 'canta', 'çantalar', 'شنط', 'حقيبة', 'حقائب'],
 Documents: ['documents', 'document', 'belge', 'belgeler', 'مستندات', 'وثائق', 'اوراق', 'أوراق'],
 Other: ['other', 'diger', 'diğer', 'اخرى', 'أخرى']
};

function matchCategory(value) {
 const wanted = clean(value, 40).toLowerCase();
 if (!wanted) return '';
 const exact = CATEGORIES.filter(function (c) { return c.toLowerCase() === wanted; })[0];
 if (exact) return exact;
 const found = Object.keys(CATEGORY_WORDS).filter(function (name) {
 return CATEGORY_WORDS[name].some(function (word) { return wanted.indexOf(word) >= 0 || word.indexOf(wanted) >= 0; });
 })[0];
 return found || '';
}

// The prompt teaches the model what each command means with everyday sentences in
// the three languages people actually speak here, so it reads intent rather than
// matching single words.
const GUIDE = [
 'open_lost — show the lost items list.',
 ' en: "show me the lost items", "what have people lost", "open the missing stuff"',
 ' tr: "kayıp eşyaları aç", "kayıpları göster", "ne kaybolmuş bakayım"',
 ' ar: "افتح الحاجات الضايعة", "وريني المفقودات", "اللي ضاع"',
 'open_found — show the found items list.',
 ' en: "show the found items", "what did people find", "open found stuff"',
 ' tr: "bulunanları göster", "bulunan eşyaları aç"',
 ' ar: "افتح الموجودات", "وريني اللي لقوه"',
 'open_my_ads — the ads the person posted.',
 ' en: "open my ads", "show my reports", "what did I post"',
 ' tr: "ilanlarımı aç", "benim ilanlarım", "ne paylaştım"',
 ' ar: "افتح إعلاناتي", "وريني اللي نشرته"',
 'open_matching — run the matching tool on the first result.',
 ' en: "find matches", "look for a match", "match it"',
 ' tr: "eşleştir", "eşleşme bul"',
 ' ar: "طابق", "دور على تطابق"',
 'open_home — go back to the home page.',
 ' en: "go home", "take me back", "start page"',
 ' tr: "ana sayfaya dön", "eve dön", "başa dön"',
 ' ar: "روح للرئيسية", "رجّعني للبداية"',
 'open_explore — show the explore page with all items. No verb needed: a bare noun is still a command.',
 ' en: "go to explore items", "open explore", "explore", "items", "listings", "browse", "show all items"',
 ' tr: "keşfet", "ilanlara git", "eşyalar", "hepsini göster"',
 ' ar: "افتح الاستكشاف", "المنشورات", "كل الحاجات"',
 'describe_page — he asks where he is or what is in front of him: describe the current page out loud. No params.',
 ' en: "where am I", "what is in front of me", "what can I do here", "what is on this page"',
 ' tr: "neredeyim", "burada ne var", "önümde ne var", "bu sayfada ne yapabilirim"',
 ' ar: "احنا فين", "شايف ايه قدامك", "اقدر اعمل ايه هنا", "في ايه في الصفحة"',
 'open_profile — open his own profile / account page.',
 ' en: "open my profile", "my account", "profile"',
 ' tr: "profilim", "hesabım", "profil aç"',
 ' ar: "الملف الشخصي", "حسابي"',
 'open_notifications — open his notifications.',
 ' en: "notifications", "my alerts", "anything new for me"',
 ' tr: "bildirimler", "bildirimlerim"',
 ' ar: "الإشعارات", "التنبيهات"',
 'open_saved — open his saved searches.',
 ' en: "saved searches", "my saved searches"',
 ' tr: "kaydedilen aramalar", "kayıtlı aramalar"',
 ' ar: "البحوث المحفوظة", "بحثي المحفوظ"',
 'open_stats — open the stats / insights page.',
 ' en: "stats", "insights", "how many items", "statistics"',
 ' tr: "istatistikler", "insights", "kaç ilan var"',
 ' ar: "الإحصائيات", "الأرقام"',
 'open_post — go to the post form to publish a new report (without filling it).',
 ' en: "post an item", "new report", "report a lost item", "I want to post"',
 ' tr: "ilan ver", "yeni ilan", "kayıp bildir"',
 ' ar: "انشر إعلان", "بلاغ جديد"',
 'filter_type — filter the list by lost or found. params {type} = "lost", "found" or "all".',
 ' en: "filter lost", "only lost", "lost only", "show found", "show found items", "show me the lost ones"',
 ' tr: "sadece kayıp", "kayıpları filtrele", "bulunanları göster", "sadece bulunan"',
 ' ar: "المفقود فقط", "وريني الموجود", "فلتر المفقود"',
 'search_name — search by the item name. params {q} = the item word he said.',
 ' en: "search for umbrella", "look for a key", "anything called miftah"',
 ' tr: "şemsiye ara", "miftah diye ara", "kalem var mı"',
 ' ar: "دور على مظلة", "ابحث عن مفتاح", "في قلم؟"',
 'search_colour — search by colour. params {q} = the colour he said.',
 ' en: "search blue", "show me the black ones", "anything red"',
 ' tr: "mavi olanları göster", "siyah ara", "kırmızı var mı"',
 ' ar: "دور على الأزرق", "وريني الأسود", "في أحمر؟"',
 'search_place — search by the place where it was lost or found. params {q} = the place.',
 ' en: "show what was found in the library", "search the cafeteria", "things from the lab"',
 ' tr: "kütüphanedekileri göster", "kafeteryada ne var", "labdekiler"',
 ' ar: "وريني اللي في المكتبة", "دور في الكافيتيريا", "اللي في المختبر"',
 'filter_category — filter the list by category. params {category} must be one of: ' + CATEGORIES.join(', ') + '.',
 ' en: "only electronics", "show keys", "just bags"',
 ' tr: "sadece elektronik", "anahtarlar", "çantalar kalsın"',
 ' ar: "الالكترونيات بس", "المفاتيح فقط", "الشنط بس"',
 'open_result — open the Nth result in the list. params {n} = 1, 2, 3 ...',
 ' en: "open the first one", "show me the second result", "the third ad"',
 ' tr: "ilkini aç", "ikinciyi göster", "üçüncü ilan"',
 ' ar: "افتح اول واحدة", "وريني التانية", "التالتة"',
 'next_page — show more results further down the list.',
 ' en: "more results", "next", "keep going"',
 ' tr: "devamı", "daha fazla göster", "sonraki"',
 ' ar: "كمّل", "وريني كمان", "التالي"',
 'stop_listening — stop the voice assistant.',
 ' en: "stop", "stop listening", "that is all"',
 ' tr: "dur", "dinlemeyi bırak", "yeter"',
 ' ar: "وقف", "بس كده", "خلاص"',
 'post_item — he is telling you about something he lost or found and wants the post form filled. params {title, colour, place, category, description, type}. title is the item name only (for example "blue umbrella" -> title "umbrella", colour "blue"). place is where it happened. category is one of ' + CATEGORIES.join(', ') + ' or "". type is "lost" or "found". description is one short sentence in his own words.',
 ' en: "I lost my black wallet in the cafeteria", "found a blue umbrella at the library"',
 ' tr: "kütüphanede mavi şemsiye buldum", "kafeteryada siyah cüzdanımı kaybettim"',
 ' ar: "لقيت مظلة زرقاء في المكتبة", "ضاع مني محفظة سوداء في الكافيتيريا"',
 'clarify — you truly cannot tell what he wants. params {question} = one short question in his language, offering the two or three commands you think are closest.',
 'unknown — only when the sentence has nothing to do with FindIt.'
].join('\n');

const limits = new Map();

function clean(value, max) {
 return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').slice(0, max);
}

function readParams(action, raw) {
 const params = {};
 const source = raw && typeof raw === 'object' ? raw : {};

 if (action === 'post_item') {
 const title = clean(source.title, 60);
 if (!title) return null;
 params.title = title;
 params.colour = clean(source.colour, 30);
 params.place = clean(source.place, 60);
 params.category = matchCategory(source.category);
 params.description = clean(source.description, 200);
 params.type = /lost|kayıp|ضاع|مفقود/i.test(String(source.type || '')) ? 'lost' : 'found';
 return params;
 }

 if (action === 'clarify') {
 const question = clean(source.question, 120);
 if (!question) return null;
 params.question = question;
 return params;
 }

 const wanted = ACTIONS[action].params;
 if (wanted.indexOf('q') >= 0) {
 const q = clean(source.q || source.query || source.name || source.text || source.value, 60);
 if (!q) return null;
 params.q = q;
 }
 if (wanted.indexOf('category') >= 0) {
 const match = matchCategory(source.category);
 if (!match) return null;
 params.category = match;
 }
 if (wanted.indexOf('type') >= 0) {
 const raw = String(source.type || source.kind || source.filter || source.value || '').toLowerCase();
 const match = ['lost', 'found', 'all'].filter(function (v) { return raw.indexOf(v) >= 0; })[0];
 if (!match) return null;
 params.type = match;
 }
 if (wanted.indexOf('n') >= 0) {
 const n = parseInt(source.n, 10);
 if (!n || n < 1 || n > 20) return null;
 params.n = n;
 }
 return params;
}

function parseJson(text) {
 const s = String(text || '').trim().replace(/^```json/i, '').replace(/^```/, '').replace(/```$/, '').trim();
 try {
 return JSON.parse(s);
 } catch (e) {
 const a = s.indexOf('{');
 const b = s.lastIndexOf('}');
 if (a >= 0 && b > a) {
 try { return JSON.parse(s.slice(a, b + 1)); } catch (e2) { return null; }
 }
 return null;
 }
}


// The plainest sentences are answered here, without a model round trip. Only exact
// matches from this short list take the shortcut; anything else goes to the model.
const FAST = [
  { action: 'describe_page', words: ['merhaba', 'selam', 'hello', 'hi', 'hey', 'مرحبا', 'السلام عليكم', 'what can you do', 'yardim', 'help', 'naber', 'merhaba nasilsin'] },
  { action: 'open_lost', words: ['lost items', 'lost', 'kayip esya', 'kayip esyalar', 'kayip esyalari ac', 'kayiplar', 'kayiplari ac', 'kayip esyalari goster', 'المفقودات', 'المفقود', 'افتح المفقودات', 'اعرض المفقودات'] },
  { action: 'open_found', words: ['found items', 'found', 'bulunan esya', 'bulunanlar', 'bulunan esyalari ac', 'الموجودات', 'افتح الموجودات'] },
  { action: 'open_my_ads', words: ['my ads', 'show my ads', 'open my ads', 'ilanlarim', 'ilanlarimi ac', 'ilanlarimi goster', 'إعلاناتي', 'اعلاناتي', 'افتح اعلاناتي'] },
  { action: 'open_home', words: ['home', 'go home', 'home page', 'ana sayfa', 'ana sayfaya git', 'الرئيسية', 'الصفحة الرئيسية'] }
];

function foldText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[?!.,;:"']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function fastCommand(text) {
  const said = foldText(text);
  if (!said || said.split(' ').length > 5) return null;
  for (let i = 0; i < FAST.length; i++) {
    const words = FAST[i].words.map(foldText);
    if (words.indexOf(said) >= 0) return { action: FAST[i].action, params: {} };
  }
  return null;
}


// One short call that both picks the command and writes the sentence, streamed back so
// the panel can show the words while the model is still writing them.
const SHORT_GUIDE = [
  'open_lost lost items list', 'open_found found items list', 'open_explore the explore page',
  'open_my_ads his own ads', 'open_matching the matching tool', 'open_home the home page',
  'describe_page describe the page he is on', 'open_profile his profile', 'open_notifications notifications',
  'open_saved saved items', 'open_stats statistics', 'open_post the post form',
  'filter_type type=lost|found', 'search_name q=name', 'search_colour q=colour', 'search_place q=place',
  'filter_category category=Electronics|Accessories|Keys|Bags|Documents|Other',
  'open_result n=number', 'next_page more results', 'stop_listening stop', 'post_item title=...',
  'clarify question=one short question'
].join('\n');

function shortPrompt(text, lang) {
  return 'You are the voice command reader for FindIt, a campus lost-and-found site.\n' +
    'Commands:\n' + SHORT_GUIDE + '\n' +
    'He is speaking ' + lang + '. Read the whole sentence, not single words.\n' +
    'Reply with JSON only, in this exact order: {"action":"<command>","params":{},"reply":"<one short spoken sentence in the same language as his sentence>"}.\n' +
    'The reply is what the site says back to him, so keep it under 20 words, and put no quotes inside it.\n' +
    'If nothing fits, use clarify with a short question in his language.\n' +
    'Sentence: ' + JSON.stringify(text);
}

function replySoFar(raw) {
  // The reply is the last field, so it can be shown while it is still being written.
  var m = raw.match(/"reply"\s*:\s*"((?:[^"\\]|\\.)*)/);
  if (!m) return '';
  return m[1].replace(/\\n/g, ' ').replace(/\\"/g, '"').replace(/\\\\/g, '\\');
}

async function streamCommand(key, text, lang, onDelta) {
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
  ];
  const gen = { maxOutputTokens: 160, responseMimeType: 'application/json', temperature: 0 };
  const bodies = [
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: shortPrompt(text, lang) }] }], generationConfig: Object.assign({ thinkingConfig: { thinkingBudget: 0 } }, gen) }),
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: shortPrompt(text, lang) }] }], generationConfig: gen })
  ];
  for (let i = 0; i < models.length; i++) {
   for (let v = 0; v < bodies.length; v++) {
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 9000);
    let raw = '';
    let sent = 0;
    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':streamGenerateContent?alt=sse',
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
          body: bodies[v]
        }
      );
      if (!response.ok || !response.body) {
        if (response.status === 400 && v === 0) continue;
        if (i === models.length - 1) return null;
        continue;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      for (;;) {
        const step = await reader.read();
        if (step.done) break;
        buffer += decoder.decode(step.value, { stream: true });
        let cut;
        while ((cut = buffer.indexOf('\n')) >= 0) {
          const line = buffer.slice(0, cut).trim();
          buffer = buffer.slice(cut + 1);
          if (line.indexOf('data:') !== 0) continue;
          let piece;
          try { piece = JSON.parse(line.slice(5).trim()); } catch (e) { continue; }
          const parts = (piece.candidates && piece.candidates[0] && piece.candidates[0].content && piece.candidates[0].content.parts) || [];
          raw += parts.map(function (p) { return p.text || ''; }).join('');
          const seen = replySoFar(raw);
          if (seen.length > sent) { onDelta(seen.slice(sent)); sent = seen.length; }
        }
      }
      const answer = parseJson(raw);
      if (answer && answer.action) return answer;
      if (i === models.length - 1) return null;
    } catch (e) {
      if (i === models.length - 1) return null;
    } finally {
      clearTimeout(timer);
    }
   }
  }
  return null;
}

async function askGemini(key, text, lang) {
  // One fast model, one fallback, and no thinking: thinking time was the largest
  // part of every answer.
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
  ];
const prompt =
 'You are the command reader for FindIt, a campus lost-and-found website.\n' +
 'Work out what the person wants from the whole sentence. Do not match single words: ' +
 'accept synonyms, dialect, colloquial and mixed phrasing, small typos, and sentences that ' +
 'combine several wishes (pick the main one). The sentence may be Turkish, Arabic, English or a mix.\n\n' +
 'The only commands are:\n' + GUIDE + '\n\n' +
 'Reply with JSON only, no prose: {"action":" ","params":{}}\n' +
 'If you are not sure which command he means, use "clarify" and ask one short question in his language ' +
 'that offers the closest choices inside the question itself, for example: "Did you mean show the lost ' +
 'items, or search by name?" Never invent a command outside the list.\n' +
 'A bare noun with no verb is still a command: "items", "explore", "listings" mean open_explore; ' +
 '"keys", "bags" mean filter_category. When the sentence itself says search, look for or find ' +
 '(or ara, bul, "دور على"), use search_name even if the word is also a category name: "search for keys" ' +
 'is search_name with q=keys, while plain "keys" is filter_category Keys. ' +
 'A one-word answer is a full answer: if you asked a question and ' +
 'he replies with one word such as "lost", "found", "yes" or "no", read it as that choice.\n' +
 'He is speaking ' + lang + ' now.\n' +
 'Sentence: ' + JSON.stringify(text);
   const bodies = [
    JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 300, responseMimeType: 'application/json', temperature: 0 } })
  ];
  for (let i = 0; i < models.length; i++) {
    if (i > 0) await new Promise(function (r) { setTimeout(r, 300); });
    for (let v = 0; v < bodies.length; v++) {
      const controller = new AbortController();
      const timer = setTimeout(function () { controller.abort(); }, 9000);
      try {
        const response = await fetch(
          'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent',
          {
            method: 'POST',
            signal: controller.signal,
            headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
            body: bodies[v]
          }
        );
        const data = await response.json().catch(function () { return {}; });
        if (!response.ok) {
          // A model that rejects the no-thinking option still gets a plain try.
          if (response.status === 400 && v === 0) continue;
          if ([400, 401, 403].indexOf(response.status) >= 0) return null;
          continue;
        }
        const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
        const answer = parseJson(parts.map(function (p) { return p.text || ''; }).join(''));
        if (answer) return answer;
      } catch (e) {
        // try the next body or model
      } finally {
        clearTimeout(timer);
      }
    }
  }
  return null;
}

async function runCommand(key, text, lang) {
 let answer = await askGemini(key, text, lang);
 if (!answer || !answer.action || !ACTIONS[answer.action]) {
 answer = await askGemini(key, text, lang);
 }
 if (!answer || !answer.action || !ACTIONS[answer.action]) {
 return { action: 'unknown', params: {} };
 }
 const params = readParams(answer.action, answer.params);
 if (!params) return { action: 'unknown', params: {} };
 return { action: answer.action, params: params };
}

// Speech recognition in the browser is unreliable on some machines, so the page can send
// the recorded audio here instead. Gemini reads it and we run the same command pipeline.
async function transcribe(key, base64, mime, lang) {
 // A transcript is one short line, so thinking is off and the token budget is small.
 // Several attempts run at once and the first clear transcript wins: one slow request
 // can no longer hold the whole answer back, which is what made this take ten seconds.
 const models = [
 process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
 process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
 ];
 // The panel knows which language he is using, and saying it out loud stops the model
 // from writing Arabic as Latin letters or turning Turkish into nonsense.
 const langName = { en: 'English', tr: 'Turkish', ar: 'Arabic' }[lang] || 'English';
 const prompt =
 'Transcribe this recording exactly as it was spoken. It is a command for a campus ' +
 'lost-and-found website. The speaker is most likely speaking ' + langName + ', so write ' +
 'the transcript in that language and its own script. Reply with the transcript only, no ' +
 'quotes and no commentary. If the recording has no clear speech, is silence or noise, ' +
 'reply with exactly NONE and nothing else.';
 const contents = [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }] }];
 const fast = { maxOutputTokens: 64, temperature: 0, thinkingConfig: { thinkingBudget: 0 } };

 function ask(model, config) {
 return (async function () {
 const controller = new AbortController();
 const timer = setTimeout(function () { controller.abort(); }, 5000);
 try {
 const response = await fetch(
 'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
 {
 method: 'POST',
 signal: controller.signal,
 headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
 body: JSON.stringify({ contents: contents, generationConfig: config })
 }
 );
 if (!response.ok) return '';
 const data = await response.json().catch(function () { return {}; });
 const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
 const said = clean(parts.map(function (p) { return p.text || ''; }).join(' '), 200);
 // The model answers NONE for silence, so a quiet recording never turns into a made-up command.
 if (!said || /^none\.?$/i.test(said)) return '';
 return said;
 } catch (e) {
 return '';
 } finally {
 clearTimeout(timer);
 }
 })();
 }

 const attempts = [ask(models[0], fast), ask(models[1], fast)];
 return await new Promise(function (resolve) {
 let done = false;
 let left = attempts.length;
 attempts.forEach(function (p) {
 p.then(function (said) {
 if (done) return;
 if (said) { done = true; resolve(said); return; }
 left--;
 if (!left) { done = true; resolve(''); }
 }).catch(function () {
 left--;
 if (!left && !done) { done = true; resolve(''); }
 });
 });
 });
}

// One model does the whole job: it hears the recording and picks the command from the
// same action list the typed sentences use. No separate transcription step to go wrong,
// and the words it heard come back with the decision so the panel can show them.
async function askGeminiAudio(key, base64, mime, lang) {
 const models = [
 process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
 process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
 ];
 const prompt =
 'You are the voice of FindIt, a campus lost-and-found website. You are given a short ' +
 'recording of one person speaking a command. Work out what they want from the whole ' +
 'sentence. Accept synonyms, dialect, colloquial and mixed phrasing, small mishearings, ' +
 'and sentences that combine several wishes (pick the main one). The sentence may be ' +
 'Turkish, Arabic, English or a mix.\n\n' +
 'The only commands are:\n' + GUIDE + '\n\n' +
 'Reply with JSON only, no prose, exactly these keys: ' +
 '{"heard":"the words you heard, written in their own script","action":"one command from the list","params":{},"reply":"one short sentence to show him, in his language"}\n' +
 'If you are not sure which command he means, use "clarify" with params {"question":"..."} and ask one short ' +
 'question in his language that offers the closest choices inside the question itself. Never invent a command ' +
 'outside the list. A bare noun with no verb is still a command: "items", "explore", "listings" mean open_explore; ' +
 '"keys", "bags" mean filter_category. When the sentence itself says search, look for or find (or ara, bul, ' +
 '"دور على"), use search_name even if the word is also a category name.\n' +
 'He is speaking ' + lang + ' now.';
 const contents = [{ role: 'user', parts: [{ text: prompt }, { inline_data: { mime_type: mime, data: base64 } }] }];
 const bodies = [
 JSON.stringify({ contents: contents, generationConfig: { maxOutputTokens: 300, responseMimeType: 'application/json', temperature: 0, thinkingConfig: { thinkingBudget: 0 } } }),
 JSON.stringify({ contents: contents, generationConfig: { maxOutputTokens: 300, responseMimeType: 'application/json', temperature: 0 } })
 ];
 for (let i = 0; i < models.length; i++) {
 for (let v = 0; v < bodies.length; v++) {
 const controller = new AbortController();
 const timer = setTimeout(function () { controller.abort(); }, 9000);
 try {
 const response = await fetch(
 'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent',
 {
 method: 'POST',
 signal: controller.signal,
 headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
 body: bodies[v]
 }
 );
 const data = await response.json().catch(function () { return {}; });
 if (!response.ok) {
 if (response.status === 400 && v === 0) continue;
 if ([400, 401, 403].indexOf(response.status) >= 0) return null;
 continue;
 }
 const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
 const answer = parseJson(parts.map(function (p) { return p.text || ''; }).join(''));
 if (answer) return answer;
 } catch (e) {
 // try the next body or model
 } finally {
 clearTimeout(timer);
 }
 }
 }
 return null;
}

async function runAudioCommand(key, base64, mime, lang) {
 const answer = await askGeminiAudio(key, base64, mime, lang);
 if (!answer) return { action: 'unknown', params: {}, heard: '', reply: '' };
 const heard = clean(answer.heard, 200);
 const reply = clean(answer.reply, 200);
 if (!answer.action || !ACTIONS[answer.action]) return { action: 'unknown', params: {}, heard: heard, reply: reply };
 const params = readParams(answer.action, answer.params);
 if (!params) return { action: 'unknown', params: {}, heard: heard, reply: reply };
 return { action: answer.action, params: params, heard: heard, reply: reply };
}

module.exports = async function voiceRoute(route, req, res, db, ctx) {
 if (['/api/ai/voice', '/api/ai/voice/audio', '/api/ai/voice/stream'].indexOf(route) < 0 || req.method !== 'POST') return false;
 const json = ctx.json;
 const body = ctx.body;
 const auth = require('./auth');

 const key = process.env.GEMINI_API_KEY;
 if (!key) {
 json(res, 503, { error: 'The voice assistant is not configured.' });
 return true;
 }

 const ip = auth.clientIp(req);
 const now = Date.now();
 const record = limits.get(ip) || { count: 0, reset: now + 600000 };
 if (now > record.reset) { record.count = 0; record.reset = now + 600000; }
 record.count++;
 limits.set(ip, record);
 if (record.count > 60) {
 json(res, 429, { error: 'Too many voice commands. Please wait a minute.' });
 return true;
 }

 const b = await body(req);
 const lang = ['en', 'tr', 'ar'].indexOf(String(b.lang)) >= 0 ? String(b.lang) : 'en';

 if (route === '/api/ai/voice/audio') {
 const startedAt = Date.now();
 const audio = String(b.audio || '');
 const mime = clean(b.mime, 60) || 'audio/webm';
 if (audio.length < 100) {
 json(res, 400, { error: 'Send a recording first.' });
 return true;
 }
 if (audio.length > 700000) {
 json(res, 413, { error: 'That recording is too long. Keep it under ten seconds.' });
 return true;
 }
 // A command recording goes straight to the model with the action list: it hears the
 // words and picks the command in one call.
 if (!b.heard_only) {
 const decision = await runAudioCommand(key, audio, mime, lang);
 json(res, 200, {
 action: decision.action,
 params: decision.params,
 heard: decision.heard,
 reply: decision.reply,
 ms: Date.now() - startedAt
 });
 return true;
 }
 // The wake phrase only needs the words, so it never waits for the model to decide.
 const heard = await transcribe(key, audio, mime, lang);
 const ms = Date.now() - startedAt;
 if (!heard || heard.length < 2) {
 json(res, 200, { action: 'unknown', params: {}, heard: '', ms: ms });
 return true;
 }
 json(res, 200, { action: 'unknown', params: {}, heard: heard, ms: ms });
 return true;
 }

 const text = clean(b.text, 200);
 if (text.length < 2) {
 json(res, 400, { error: 'Say a command first.' });
 return true;
 }

 if (route === '/api/ai/voice/stream') {
 res.writeHead(200, {
 'Content-Type': 'text/event-stream; charset=utf-8',
 'Cache-Control': 'no-cache, no-transform',
 'Connection': 'keep-alive',
 'X-Accel-Buffering': 'no'
 });
 const send = function (obj) { res.write('data: ' + JSON.stringify(obj) + '\n\n'); };
 const quick = fastCommand(text);
 if (quick) {
 send({ action: quick.action, params: quick.params, reply: '', done: true });
 res.end();
 return true;
 }
 let answer = null;
 try {
 answer = await streamCommand(key, text, lang, function (delta) { send({ delta: delta }); });
 } catch (e) { answer = null; }
 if (!answer || !answer.action || !ACTIONS[answer.action]) {
 send({ action: 'unknown', params: {}, reply: '', done: true });
 res.end();
 return true;
 }
 const params = readParams(answer.action, answer.params) || {};
 send({ action: answer.action, params: params, reply: clean(answer.reply, 200), done: true });
 res.end();
 return true;
 }
 const quick = fastCommand(text);
 const result = quick || await runCommand(key, text, lang);
 json(res, 200, { action: result.action, params: result.params, heard: text });
 return true;
};
