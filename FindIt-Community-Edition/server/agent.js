// server/agent.js : the assistant as an agent over the site's own data.
// One Gemini call per turn with function declarations. The model can search the
// real reports, open one, ask the person a question, or create a report from the
// conversation. Every listing it may talk about comes from a tool result, so it
// cannot invent one: if the search finds nothing, it is told nothing was found.
const { score } = require('./match');
const vision = require('./visionmatch');

const MAX_ROUNDS = 3;
const MAX_LISTINGS = 5;
const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];

const TOOLS = [{
  functionDeclarations: [
    {
      name: 'search_listings',
      description: 'Search the real lost-and-found reports on FindIt. Use it for every question about items. Returns up to five reports with a score and a short reason.',
      parameters: {
        type: 'OBJECT',
        properties: {
          query: { type: 'STRING', description: 'What the item is, e.g. "black headphones" or "cüzdan"' },
          description: { type: 'STRING', description: 'Any extra detail the person gave: colour, brand, marks' },
          type: { type: 'STRING', enum: ['lost', 'found'], description: 'Only reports of this kind' },
          category: { type: 'STRING', enum: CATEGORIES },
          place: { type: 'STRING', description: 'Where it was lost or found' }
        },
        required: ['query']
      }
    },
    {
      name: 'get_listing',
      description: 'Open one report by id and return its full details.',
      parameters: { type: 'OBJECT', properties: { id: { type: 'STRING' } }, required: ['id'] }
    },
    {
      name: 'create_listing',
      description: 'Publish a new report for the signed-in person. Only call it once you have the item name, whether it is lost or found, a category, a place and a short description. Never ask for an email or phone number: the signed-in account email is used.',
      parameters: {
        type: 'OBJECT',
        properties: {
          title: { type: 'STRING' },
          description: { type: 'STRING' },
          type: { type: 'STRING', enum: ['lost', 'found'] },
          category: { type: 'STRING', enum: CATEGORIES },
          location: { type: 'STRING' }
        },
        required: ['title', 'type', 'category', 'location']
      }
    },
    {
      name: 'ask_user',
      description: 'Ask the person one short question, for example about the colour, the place or the date, when their description is too vague to search.',
      parameters: { type: 'OBJECT', properties: { question: { type: 'STRING' } }, required: ['question'] }
    }
  ]
}];

function systemPrompt(lang) {
  return [
    'You are FindIt Assistant for a Turkish university lost-and-found site.',
    'Rules:',
    '- Answer in the language the person writes in (Arabic, Turkish or English).',
    '- Never invent a report, a person or a match. Only talk about reports returned by search_listings or get_listing. If a tool returns nothing, say nothing was found and suggest what to change.',
    '- A match is a hint, never a confirmation: say it looks similar and let the person decide.',
    '- Never reveal contact details of a found report before its finder accepts a claim.',
    '- When a description is vague, ask one short question about the colour, the place or the date before searching again. Use ask_user for that question.',
    '- When the person wants to post a report, collect the item, lost or found, a category, the place and a short description, then call create_listing. Never ask for an email address or phone number and never accept one in the chat; the account already has the contact details. If the person is not signed in, say they must sign in first; if create_listing succeeds they are signed in.',
    '- Keep replies short: two sentences at most, then the list of reports does the talking.',
    '- Never say a report was published unless create_listing returned ok:true. If it returned an error, say what is missing and ask for it.',
    lang ? '- The person chose ' + ({ ar: 'Arabic', tr: 'Turkish', en: 'English' }[lang] || lang) + ' in the interface. Write every reply, question and list reason in that language, even if the search results or earlier messages are in another language.' : ''
  ].filter(Boolean).join('\n');
}

function clean(v, max) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
}

function listingView(db, it, extra) {
  const base = {
    id: it.id,
    title: it.title,
    type: it.type,
    category: it.category,
    location: it.location,
    date: it.date,
    status: it.status,
    description: String(it.description || '').slice(0, 160)
  };
  return Object.assign(base, extra || {});
}

function queryItem(args) {
  return {
    id: 'query',
    type: args.type || 'lost',
    status: 'open',
    category: args.category || '',
    title: clean(args.query, 90),
    description: clean(args.description, 300),
    location: clean(args.place, 100)
  };
}

function tokensOf(text) {
  return String(text || '').toLowerCase().split(/[^a-z0-9ğüşöçıi\u0600-\u06FF]+/i).filter(w => w.length > 2);
}

// The five closest open reports to what the person described, each with the
// short reason the matching code already uses.
function searchListings(db, args) {
  const q = queryItem(args || {});
  const words = tokensOf(q.title + ' ' + q.description);
  const rows = [];
  for (const it of db.items || []) {
    if (!it || it.status !== 'open') continue;
    if (args && args.type && it.type !== args.type) continue;
    if (args && args.category && it.category !== args.category) continue;
    const hay = String(it.title + ' ' + (it.description || '') + ' ' + it.location).toLowerCase();
    const hits = words.filter(w => hay.indexOf(w) !== -1).length;
    const nameScore = score(q, it);
    const value = Math.max(nameScore, Math.min(100, hits * 20));
    if (value <= 0) continue;
    rows.push({ it, value });
  }
  rows.sort((a, b) => b.value - a.value);
  return rows.slice(0, MAX_LISTINGS).map(r => listingView(db, r.it, { score: Math.round(r.value), reason: vision.textReason(q, r.it) }));
}

function getListing(db, user, id) {
  const it = (db.items || []).find(x => x.id === String(id || ''));
  if (!it) return { ok: false, error: 'No report with that id' };
  const owner = user && (it.owner === user.id || user.role === 'admin');
  const out = listingView(db, it);
  if (it.type === 'found' && !owner) {
    out.contact = 'hidden until the finder accepts a claim';
  } else {
    out.contactEmail = it.contactEmail || '';
    out.contactPhone = it.contactPhone || '';
  }
  out.owner = owner ? 'the signed-in person' : 'another member';
  return { ok: true, listing: out };
}

async function createListing(db, deps, user, args) {
  if (!user) return { ok: false, error: 'The person must sign in before posting a report' };
  const title = clean(args.title, 90), description = clean(args.description, 700), location = clean(args.location, 100);
  const type = String(args.type || ''), category = String(args.category || '');
  const email = clean(args.contactEmail, 120) || String(user.email || '');
  const phone = clean(args.contactPhone, 30);
  if (title.length < 3) return { ok: false, error: 'The item name is too short' };
  if (!location) return { ok: false, error: 'A place is needed' };
  if (['lost', 'found'].indexOf(type) === -1) return { ok: false, error: 'Say whether it is lost or found' };
  if (CATEGORIES.indexOf(category) === -1) return { ok: false, error: 'Pick a category from: ' + CATEGORIES.join(', ') };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) && !phone) return { ok: false, error: 'An email or phone is needed to be contacted' };
  const { crypto, save, activity } = deps;
  const item = {
    contactEmail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : '',
    contactPhone: phone,
    id: crypto.randomUUID(),
    title, description, location, type, category,
    date: new Date().toLocaleDateString('en-CA', { timeZone: 'Europe/Istanbul' }),
    owner: user.id,
    status: 'open',
    createdAt: new Date().toISOString(),
    important: false,
    fromAssistant: true
  };
  db.items.push(item);
  if (activity) activity(db, user, 'Published', title);
  save(db);
  // The same comparisons a report posted from the form gets.
  const bg = deps.bgSave || save;
  require('./savedSearches').afterItemSaved(db, bg, crypto, activity, item).catch(e => console.error('saved searches', e && e.message));
  require('./visionmatch').afterItemSaved(db, bg, crypto, activity, item)
    .catch(e => console.error('vision match', e && e.message))
    .then(() => require('./alerts').afterItemSaved(db, bg, crypto, activity, item))
    .catch(e => console.error('alerts', e && e.message));
  return { ok: true, listing: listingView(db, item), matches: vision.matchesFor(db, item, MAX_LISTINGS).map(r => listingView(db, r.item, { score: r.matchScore, reason: r.matchReason })) };
}

async function runTool(db, deps, user, name, args) {
  try {
    if (name === 'search_listings') return { listings: searchListings(db, args) };
    if (name === 'get_listing') return getListing(db, user, args && args.id);
    if (name === 'create_listing') return await createListing(db, deps, user, args || {});
    return { ok: false, error: 'Unknown tool' };
  } catch (e) {
    return { ok: false, error: e && e.message ? e.message : 'tool failed' };
  }
}

function models() {
  return [process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'];
}

async function callModel(key, contents, lang) {
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt(lang) }] },
    contents,
    tools: TOOLS,
    generationConfig: { temperature: 0.3, maxOutputTokens: 500 }
  });
  const plan = models();
  for (let i = 0; i < plan.length; i++) {
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 12000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + plan[i] + ':generateContent', {
        method: 'POST', signal: ac.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: payload
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { if ([400, 401, 403].includes(r.status)) return null; continue; }
      const parts = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
      const calls = parts.filter(p => p.functionCall).map(p => ({ name: p.functionCall.name, args: p.functionCall.args || {} }));
      const text = parts.filter(p => p.text).map(p => p.text).join(' ').trim();
      if (!calls.length && !text) continue;
      return { calls, text, parts };
    } catch (e) {
      /* next model */
    } finally { clearTimeout(tm); }
  }
  return null;
}


// Same turn as callModel, but the words arrive as the model writes them. Each text
// delta is handed to onDelta so the person reads the answer while it is still being
// composed instead of watching a spinner.
async function streamModel(key, contents, lang, onDelta) {
  const payload = JSON.stringify({
    systemInstruction: { parts: [{ text: systemPrompt(lang) }] },
    contents,
    tools: TOOLS,
    generationConfig: { temperature: 0.3, maxOutputTokens: 500 }
  });
  const plan = models();
  for (let i = 0; i < plan.length; i++) {
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 15000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + plan[i] + ':streamGenerateContent?alt=sse', {
        method: 'POST', signal: ac.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: payload
      });
      if (!r.ok || !r.body) { if ([400, 401, 403].includes(r.status)) return null; continue; }
      const parts = [];
      const calls = [];
      let text = '';
      let buf = '';
      const decoder = new TextDecoder();
      for await (const chunk of r.body) {
        buf += decoder.decode(chunk, { stream: true });
        let cut;
        while ((cut = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, cut).trim();
          buf = buf.slice(cut + 1);
          if (line.indexOf('data:') !== 0) continue;
          const raw = line.slice(5).trim();
          if (!raw || raw === '[DONE]') continue;
          let data = null;
          try { data = JSON.parse(raw); } catch (e) { continue; }
          const ps = (data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts) || [];
          for (const part of ps) {
            if (part.text) { text += part.text; if (onDelta) onDelta(part.text); }
            if (part.functionCall) calls.push({ name: part.functionCall.name, args: part.functionCall.args || {} });
            parts.push(part);
          }
        }
      }
      if (!calls.length && !text.trim()) continue;
      return { calls, text: text.trim(), parts };
    } catch (e) {
      /* next model */
    } finally { clearTimeout(tm); }
  }
  return null;
}

// One conversation turn. Returns { reply, listings, created }.
async function answer(db, deps, user, body) {
  const key = process.env.GEMINI_API_KEY;
  const message = clean(body && body.message, 500);
  const lang = clean(body && body.lang, 5);
  if (!key) return { reply: 'The assistant is not set up right now. Please try again later.', listings: [], created: null };
  if (!message) return { reply: 'Ask me about a lost or found item.', listings: [], created: null };
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const contents = [];
  for (const m of history) {
    if (!m || typeof m.content !== 'string') continue;
    const role = m.role === 'assistant' ? 'model' : 'user';
    contents.push({ role, parts: [{ text: m.content.slice(0, 400) }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });
  let listings = [];
  let created = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const out = await callModel(key, contents, lang);
    if (!out) break;
    if (!out.calls.length) {
      return { reply: out.text || 'I could not find an answer for that.', listings, created };
    }
    const ask = out.calls.find(c => c.name === 'ask_user');
    if (ask) {
      return { reply: clean(ask.args.question, 300) || 'Can you tell me the colour and the place?', listings, created };
    }
    contents.push({ role: 'model', parts: out.parts });
    const responses = [];
    for (const call of out.calls) {
      const result = await runTool(db, deps, user, call.name, call.args);
      if (result && result.listings) listings = result.listings;
      if (result && result.ok && result.listing && call.name === 'create_listing') {
        created = result.listing;
        if (result.matches) listings = result.matches;
      }
      responses.push({ functionResponse: { name: call.name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  const last = listings.length
    ? 'Here are the closest reports I could find.'
    : 'I could not find a matching report. Try a different colour, place or date.';
  return { reply: last, listings, created };
}


// The same turn, streamed. onDelta gets each piece of text as it is written,
// onReset says the words so far were only the model thinking out loud before a tool
// call, so the client should clear the bubble and keep waiting.
async function answerStream(db, deps, user, body, onDelta, onReset) {
  const key = process.env.GEMINI_API_KEY;
  const message = clean(body && body.message, 500);
  const lang = clean(body && body.lang, 5);
  if (!key) return { reply: 'The assistant is not set up right now. Please try again later.', listings: [], created: null };
  if (!message) return { reply: 'Ask me about a lost or found item.', listings: [], created: null };
  const history = Array.isArray(body.history) ? body.history.slice(-6) : [];
  const contents = [];
  for (const m of history) {
    if (!m || typeof m.content !== 'string') continue;
    const role = m.role === 'assistant' ? 'model' : 'user';
    contents.push({ role, parts: [{ text: m.content.slice(0, 400) }] });
  }
  contents.push({ role: 'user', parts: [{ text: message }] });
  let listings = [];
  let created = null;
  for (let round = 0; round < MAX_ROUNDS; round++) {
    const out = await streamModel(key, contents, lang, onDelta);
    if (!out) break;
    if (!out.calls.length) {
      return { reply: out.text || 'I could not find an answer for that.', listings, created };
    }
    if (onReset) onReset();
    const ask = out.calls.find(c => c.name === 'ask_user');
    if (ask) {
      return { reply: clean(ask.args.question, 300) || 'Can you tell me the colour and the place?', listings, created };
    }
    contents.push({ role: 'model', parts: out.parts });
    const responses = [];
    for (const call of out.calls) {
      const result = await runTool(db, deps, user, call.name, call.args);
      if (result && result.listings) listings = result.listings;
      if (result && result.ok && result.listing && call.name === 'create_listing') {
        created = result.listing;
        if (result.matches) listings = result.matches;
      }
      responses.push({ functionResponse: { name: call.name, response: { result } } });
    }
    contents.push({ role: 'user', parts: responses });
  }
  const last = listings.length
    ? 'Here are the closest reports I could find.'
    : 'I could not find a matching report. Try a different colour, place or date.';
  return { reply: last, listings, created };
}

module.exports = { answer, answerStream, searchListings, createListing, getListing, TOOLS };
