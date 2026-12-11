// server/visionmatch.js : photo + text matching between two reports.
// When a report is published or edited, the newest open reports of the opposite
// type in the same category are compared with Gemini, which looks at both photos
// and both texts and returns a similarity score plus one short reason in English,
// Turkish and Arabic. The result is stored on both reports, so opening a page
// never calls the model again. The number of comparisons per save is capped.
//
// The stored reason is also the only thing the assistant is allowed to say about
// a match, so a reason written here is reused everywhere instead of being made up
// again by another model call.
const { score, explain } = require('./match');

const MAX_PER_SAVE = 5;   // model comparisons per publish/edit
const MAX_KEEP = 6;       // stored matches kept per report
const MIN_STORE = 30;     // do not store a pair below this score
const TIMEOUT_MS = 12000;

function base() { return process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta'; }
function models() {
  return [process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'];
}

function pairKey(a, b) { return [String(a.id), String(b.id)].sort().join('|'); }

function dataUrl(image) {
  const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(String(image || ''));
  if (!m) return null;
  return { mimeType: m[1].toLowerCase() === 'image/jpg' ? 'image/jpeg' : m[1].toLowerCase(), data: m[2] };
}

function describe(item) {
  return 'type: ' + item.type + '; category: ' + item.category + '; title: "' + String(item.title || '').slice(0, 90) +
    '"; place: ' + String(item.location || '').slice(0, 80) + '; description: ' + String(item.description || '').slice(0, 300);
}

function prompt(a, b) {
  return 'Two lost-and-found reports from a Turkish university campus. Decide how likely they describe the SAME physical item.\n' +
    'Report A — ' + describe(a) + '\n' +
    'Report B — ' + describe(b) + '\n' +
    (a.image || b.image ? 'Photos are attached when a report has one: A first, then B.\n' : 'Neither report has a photo, so judge from the text only.\n') +
    'Use the photos as the main evidence when they exist: same model, same colour, same marks, same accessories. Words can be in Arabic, Turkish or English.\n' +
    'Reply with JSON only, no other text: {"score": <0-100 integer>, "reason_en": "<one short sentence, max 20 words>", "reason_tr": "<the same in Turkish>", "reason_ar": "<the same in Arabic>"}\n' +
    'The reason must name what actually matches ("both are black over-ear headphones with a red cable"). Never say a match is confirmed and never name people.';
}

// One comparison. Returns { score, reason } or null when the model cannot answer.
async function comparePair(a, b) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const parts = [{ text: prompt(a, b) }];
  for (const item of [a, b]) {
    const img = dataUrl(item.image);
    if (img) parts.push({ inlineData: img });
  }
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts }],
    generationConfig: { maxOutputTokens: 400, temperature: 0.2, responseMimeType: 'application/json' }
  });
  const plan = models();
  for (let i = 0; i < plan.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(base() + '/models/' + plan[i] + ':generateContent', {
        method: 'POST', signal: controller.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: payload
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { if ([400, 401, 403, 404].includes(r.status)) break; continue; }
      const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(' ');
      const json = /\{[\s\S]*\}/.exec(text);
      if (!json) continue;
      const out = JSON.parse(json[0]);
      const n = Number(out.score);
      if (!Number.isFinite(n)) continue;
      const clean = v => String(v || '').replace(/\s+/g, ' ').trim().slice(0, 200);
      const reason = { en: clean(out.reason_en), tr: clean(out.reason_tr), ar: clean(out.reason_ar) };
      if (!reason.en) continue;
      return { score: Math.max(0, Math.min(100, Math.round(n))), reason };
    } catch (e) {
      /* try the next model */
    } finally { clearTimeout(timer); }
  }
  return null;
}

// The short line shown when two reports only agree on words.
const PART_WORDS = {
  en: { name: 'the same item name', colour: 'the same colour', place: 'the same place', details: 'shared details' },
  tr: { name: 'aynı eşya adı', colour: 'aynı renk', place: 'aynı konum', details: 'ortak ayrıntılar' },
  ar: { name: 'نفس اسم الغرض', colour: 'نفس اللون', place: 'نفس المكان', details: 'تفاصيل مشتركة' }
};

function textReason(a, b) {
  const parts = explain(a, b).map(p => PART_WORDS.en[p] || p);
  const partsTr = explain(a, b).map(p => PART_WORDS.tr[p] || p);
  const partsAr = explain(a, b).map(p => PART_WORDS.ar[p] || p);
  return {
    en: parts.length ? 'The reports agree on ' + parts.join(', ') + '.' : 'The reports share words.',
    tr: partsTr.length ? 'İlanlar şunlarda örtüşüyor: ' + partsTr.join(', ') + '.' : 'İlanlar ortak kelimeler içeriyor.',
    ar: partsAr.length ? 'الإعلانان يتفقان على ' + partsAr.join('، ') + '.' : 'الإعلانان يشتركان في كلمات.'
  };
}

function trim(item) {
  if (!Array.isArray(item.matches)) { item.matches = []; return; }
  item.matches = item.matches.filter(m => m && m.itemId).sort((a, b) => b.score - a.score).slice(0, MAX_KEEP);
}

function remember(a, b, entry) {
  const add = (target, other, value) => {
    if (!Array.isArray(target.matches)) target.matches = [];
    target.matches = target.matches.filter(m => m.itemId !== other.id);
    target.matches.push(Object.assign({ itemId: other.id }, value));
    trim(target);
  };
  add(a, b, entry);
  add(b, a, entry);
}

// Called after a report is created or edited. Never throws: publishing must work
// even when the model is down.
async function afterItemSaved(db, save, crypto, activity, item) {
  try {
    if (!process.env.GEMINI_API_KEY) return;
    if (!item || item.status !== 'open') return;
    const candidates = (db.items || [])
      .filter(x => x.id !== item.id && x.type !== item.type && x.status === 'open' && x.category === item.category)
      .sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')))
      .slice(0, MAX_PER_SAVE);
    if (!candidates.length) return;
    db.matchPairs = db.matchPairs || {};
    let compared = 0;
    for (const other of candidates) {
      const key = pairKey(item, other);
      if (db.matchPairs[key]) continue;
      const result = await comparePair(item, other);
      compared++;
      if (!result) continue;
      const entry = { score: result.score, reason: result.reason, at: new Date().toISOString(), kind: 'photo' };
      db.matchPairs[key] = entry;
      if (result.score >= MIN_STORE) {
        remember(item, other, entry);
        if (activity) activity(db, null, 'Match checked', item.title + ' + ' + other.title + ' (' + result.score + '%)');
      }
      save(db);
      // The notification carries this same score and reason, and a report flagged
      // important is told at once and marked urgent.
      require('./alerts').matchFound(db, save, crypto, activity, item, other, result.score, result.reason)
        .catch(e => console.error('match notify', e && e.message));
    }
    if (compared && activity) activity(db, null, 'Match checked', item.title + ' compared with ' + compared + ' report(s)');
    save(db);
  } catch (e) {
    console.error('vision match failed', e && e.message);
  }
}

// The five closest reports for one report, each with a percentage and a stored
// reason. Stored comparisons win over the word score.
function matchesFor(db, item, limit) {
  const max = limit || 5;
  const stored = new Map();
  (item.matches || []).forEach(m => { if (m && m.itemId) stored.set(m.itemId, m); });
  (db.items || []).forEach(x => {
    (x.matches || []).forEach(m => {
      if (m && m.itemId === item.id) stored.set(x.id, Object.assign({ itemId: x.id }, m));
    });
  });
  const rows = [];
  for (const other of db.items || []) {
    if (other.id === item.id) continue;
    if (other.type === item.type || other.status !== 'open') continue;
    const word = score(item, other);
    const vision = stored.get(other.id);
    let value = word;
    let kind = 'text';
    let reason = null;
    if (vision && Number.isFinite(vision.score)) {
      value = vision.score;
      kind = 'photo';
      reason = vision.reason || null;
    }
    if (value < 1) continue;
    rows.push({
      item: other,
      matchScore: Math.round(value),
      matchKind: kind,
      matchReason: reason || textReason(item, other)
    });
  }
  rows.sort((a, b) => b.matchScore - a.matchScore);
  return rows.slice(0, max);
}

module.exports = { afterItemSaved, matchesFor, comparePair, textReason, pairKey };
