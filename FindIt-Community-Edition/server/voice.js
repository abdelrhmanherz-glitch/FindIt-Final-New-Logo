// Voice assistant for FindIt.
// The browser sends the sentence it heard. Gemini may only answer with one action
// from the fixed list below, and the server rejects anything else, so the model
// can never invent a command, a URL or a page.

const ACTIONS = {
  open_lost: { params: [] },
  open_found: { params: [] },
  open_my_ads: { params: [] },
  open_matching: { params: [] },
  open_home: { params: [] },
  search_name: { params: ['q'] },
  search_colour: { params: ['q'] },
  search_place: { params: ['q'] },
  filter_category: { params: ['category'] },
  open_result: { params: ['n'] },
  next_page: { params: [] },
  stop_listening: { params: [] },
  post_item: { params: ['title'] }
};

const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];

const HELP = [
  'open_lost = show lost items',
  'open_found = show found items',
  'open_my_ads = show the ads the user posted',
  'open_matching = open the matching tool for the first result',
  'open_home = go to the home page',
  'search_name = search by item name, params {q}',
  'search_colour = search by colour, params {q}',
  'search_place = search by place, params {q}',
  'filter_category = filter the list by category, params {category} one of ' + CATEGORIES.join(', '),
  'open_result = open the Nth result in the list, params {n} starting at 1',
  'next_page = show more results further down the list',
  'stop_listening = stop listening',
  'post_item = he is telling you about an item he lost or found, so fill the post form for him. params {title, colour, place, category, description}. title is the item name only, colour is the colour word if he said one, place is where it was lost or found, category is one of ' + CATEGORIES.join(', ') + ' or leave it out, description is one short sentence in his own words'
].join('\n');

const limits = new Map();

function clean(value, max) {
  return String(value == null ? '' : value).trim().replace(/\s+/g, ' ').slice(0, max);
}

function readParams(action, raw) {
  const params = {};
  const wanted = ACTIONS[action].params;
  const source = raw && typeof raw === 'object' ? raw : {};
  if (wanted.indexOf('q') >= 0) {
    const q = clean(source.q || source.query || source.name || source.text, 60);
    if (!q) return null;
    params.q = q;
  }
  if (wanted.indexOf('category') >= 0) {
    const wanted2 = clean(source.category, 30).toLowerCase();
    const match = CATEGORIES.filter(function (c) { return c.toLowerCase() === wanted2; })[0];
    if (!match) return null;
    params.category = match;
  }
  if (action === 'post_item') {
    const title = clean(source.title, 60);
    if (!title) return null;
    params.title = title;
    params.colour = clean(source.colour, 30);
    params.place = clean(source.place, 60);
    const wantedCategory = clean(source.category, 30).toLowerCase();
    params.category = CATEGORIES.filter(function (c) { return c.toLowerCase() === wantedCategory; })[0] || '';
    params.description = clean(source.description, 200);
    params.type = /lost/i.test(String(source.type || '')) ? 'lost' : 'found';
    return params;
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

async function askGemini(key, text, lang) {
  const models = [
    process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite',
    process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'
  ];
  const prompt =
    'You turn one spoken sentence into one command for the FindIt lost-and-found website.\n' +
    'The only commands are:\n' + HELP + '\n\n' +
    'Answer with JSON only, no prose: {"action":"<command>","params":{}}\n' +
    'Use "unknown" as the action when the sentence is not one of these commands.\n' +
    'The speaker language code is ' + lang + '.\n' +
    'Sentence: ' + JSON.stringify(text);
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { maxOutputTokens: 200, responseMimeType: 'application/json', temperature: 0 }
  });
  for (let i = 0; i < models.length; i++) {
    if (i > 0) await new Promise(function (r) { setTimeout(r, 500); });
    const controller = new AbortController();
    const timer = setTimeout(function () { controller.abort(); }, 9000);
    try {
      const response = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/' + models[i] + ':generateContent',
        {
          method: 'POST',
          signal: controller.signal,
          headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
          body: payload
        }
      );
      const data = await response.json().catch(function () { return {}; });
      if (!response.ok) {
        if ([400, 401, 403].indexOf(response.status) >= 0) return null;
        continue;
      }
      const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
      const answer = parseJson(parts.map(function (p) { return p.text || ''; }).join(''));
      if (answer) return answer;
    } catch (e) {
      // try the next model
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

module.exports = async function voiceRoute(route, req, res, db, ctx) {
  if (route !== '/api/ai/voice' || req.method !== 'POST') return false;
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
  if (record.count > 40) {
    json(res, 429, { error: 'Too many voice commands. Please wait a minute.' });
    return true;
  }

  const b = await body(req);
  const text = clean(b.text, 200);
  const lang = ['en', 'tr', 'ar'].indexOf(String(b.lang)) >= 0 ? String(b.lang) : 'en';
  if (text.length < 2) {
    json(res, 400, { error: 'Say a command first.' });
    return true;
  }

  const answer = await askGemini(key, text, lang);
  if (!answer || !answer.action || !ACTIONS[answer.action]) {
    json(res, 200, { action: 'unknown', params: {}, heard: text });
    return true;
  }

  const params = readParams(answer.action, answer.params);
  if (!params) {
    json(res, 200, { action: 'unknown', params: {}, heard: text });
    return true;
  }

  json(res, 200, { action: answer.action, params: params, heard: text });
  return true;
};
