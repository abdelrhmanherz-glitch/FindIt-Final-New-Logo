// server/identitymatch.js : read the owner's identity off a new report's photo and
// tell the student the item belongs to.
//
// When a report that has a photo is published, the photo is read once by Gemini:
//  - a Hitit student card gives a student number, matched exactly against members
//  - a printed or engraved name gives a name, matched fuzzily against member names
//    (a card prints "A. Ashraf Fawzi Herz" while a keychain carries the full name,
//    so initials are dropped and Turkish/Arabic letters are normalised)
// Only the single best match is told, and only from 0.7 up: 0.9 and above says
// "this is probably yours", 0.7 to 0.9 says "this might be yours". Below that, and
// when the photo carries no identity, nothing happens at all.
//
// The photo is not kept here and nothing about the read is stored beyond the match
// itself, so publishing works exactly as it did before.
const SITE = 'https://findit-vlhu.onrender.com';
const TIMEOUT_MS = 12000;
const PROBABLY = 0.9;
const MIGHT = 0.7;

function base() { return process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta'; }
function models() {
  return [process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'];
}

function dataUrl(image) {
  const m = /^data:(image\/(?:png|jpeg|jpg|webp));base64,(.+)$/i.exec(String(image || ''));
  if (!m) return null;
  const type = m[1].toLowerCase();
  return { mimeType: type === 'image/jpg' ? 'image/jpeg' : type, data: m[2] };
}

const PROMPT = 'Look at this photo of a lost or found item on a Turkish university campus. Decide whether it shows the owner\'s identity, and reply with JSON only.\n' +
  'Identity means one of these two things:\n' +
  '1. A university student card (ogrenci karti) or a university student certificate (ogrenci belgesi / uluslararasi ogrenci belgesi) is visible: read the student number and the name printed on it.\n' +
  '2. A person\'s name is printed, written or engraved on the item itself, on a keychain, tag, label, bracelet, notebook cover or card holder.\n' +
  'Ignore brand names, shop names, model numbers, phone numbers, dates, "FindIt", the campus name, and any name that belongs to a company or a product. Ignore the faces of any people. Do not describe anything else in the photo.\n' +
  'Reply only as JSON: {"hasIdentity": true or false, "source": "card" or "printed_name" or "", "studentNo": "<digits only, empty when there is none>", "nameAsPrinted": "<the name exactly as printed, empty when there is none>", "nameLatin": "<the same name written in Latin letters the way a Turkish record would spell it, empty when the name is already Latin or there is no name>", "confidence": <0 to 1>}\n' +
  'Set hasIdentity to false when you are not sure, when the name is only a first name, or when the card number is not a 9-digit number.';

// One photo read. Returns { source, studentNo, names: [...] } or null.
async function readIdentity(image) {
  const key = process.env.GEMINI_API_KEY;
  const img = dataUrl(image);
  if (!key || !img) return null;
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: PROMPT }, { inlineData: img }] }],
    generationConfig: { maxOutputTokens: 300, temperature: 0.1, responseMimeType: 'application/json' }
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
      if (out.hasIdentity !== true) return null;
      const clean = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, 120);
      const studentNo = clean(out.studentNo).replace(/\D/g, '');
      const names = [clean(out.nameAsPrinted), clean(out.nameLatin)].filter((v, i, a) => v && a.indexOf(v) === i);
      const source = clean(out.source);
      if (source === 'card' && /^\d{6,12}$/.test(studentNo)) return { source: 'card', studentNo, names };
      if (names.length) return { source: 'printed_name', studentNo: '', names };
      if (/^\d{6,12}$/.test(studentNo)) return { source: 'card', studentNo, names: [] };
      return null;
    } catch (e) {
      /* try the next model */
    } finally { clearTimeout(timer); }
  }
  return null;
}

// Letters that Turkish and Arabic names change when they are written down.
const TR = { 'ç': 'c', 'ğ': 'g', 'ı': 'i', 'İ': 'i', 'ö': 'o', 'ş': 's', 'ü': 'u', 'â': 'a', 'î': 'i', 'û': 'u' };
const AR = { 'أ': 'ا', 'إ': 'ا', 'آ': 'ا', 'ٱ': 'ا', 'ة': 'ه', 'ى': 'ي', 'ئ': 'ي', 'ؤ': 'و' };

function words(value) {
  let t = String(value || '');
  try { t = t.normalize('NFKD').replace(/[\u0300-\u036f]/g, ''); } catch (e) { /* older node */ }
  t = t.replace(/[çğıİöşüâîû]/g, c => TR[c] || c).replace(/[أإآٱةىئؤ]/g, c => AR[c] || c);
  t = t.replace(/[^\p{L}\s]/gu, ' ').toLowerCase();
  // Single letters are the initials a card prints instead of the full first name.
  return t.split(/\s+/).filter(w => w.length > 1);
}

function distance(a, b) {
  const m = a.length, n = b.length;
  if (!m || !n) return Math.max(m, n);
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const row = [i];
    for (let j = 1; j <= n; j++) {
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = row;
  }
  return prev[n];
}

function bigrams(s) {
  const t = s.replace(/\s+/g, '');
  const out = [];
  for (let i = 0; i < t.length - 1; i++) out.push(t.slice(i, i + 2));
  return out;
}

function dice(a, b) {
  const A = bigrams(a), B = bigrams(b);
  if (!A.length || !B.length) return 0;
  const seen = new Map();
  A.forEach(x => seen.set(x, (seen.get(x) || 0) + 1));
  let hit = 0;
  for (const x of B) {
    const c = seen.get(x) || 0;
    if (c) { hit++; seen.set(x, c - 1); }
  }
  return (2 * hit) / (A.length + B.length);
}

// How much two written names look like the same person. 1 means every word of the
// shorter name is in the longer one, after initials and accents are removed.
function nameScore(a, b) {
  const A = words(a), B = words(b);
  if (!A.length || !B.length) return 0;
  const left = B.slice();
  let matched = 0;
  for (const w of A) {
    const i = left.findIndex(x => x === w || (x.length >= 4 && w.length >= 4 && distance(x, w) <= 1));
    if (i > -1) { matched++; left.splice(i, 1); }
  }
  const tokenScore = matched / Math.min(A.length, B.length);
  const charScore = dice(A.slice().sort().join(' '), B.slice().sort().join(' '));
  let s = Math.max(tokenScore, charScore);
  // One shared word (a first name, a surname) is not an identification.
  if (matched < 2) s = Math.min(s, 0.6);
  return s;
}

// The one member this read points at, or null when nobody is close enough or two
// people are equally close.
function bestMember(db, read, ownerId) {
  if (read.source === 'card' && read.studentNo) {
    const hit = (db.users || []).find(u => u && u.role === 'member' && u.verified !== false && String(u.studentNo || '') === read.studentNo);
    if (hit && hit.id !== ownerId) return { user: hit, score: 1, kind: 'card' };
    return null;
  }
  const rows = [];
  for (const u of db.users || []) {
    if (!u || u.role !== 'member' || u.verified === false || u.id === ownerId) continue;
    let s = 0;
    for (const name of read.names) s = Math.max(s, nameScore(name, u.name));
    if (s > 0) rows.push({ user: u, score: s, kind: 'name' });
  }
  rows.sort((a, b) => b.score - a.score);
  if (!rows.length) return null;
  const top = rows[0];
  if (top.score < MIGHT) return null;
  // Two members this close means the photo does not settle who it is.
  if (rows[1] && rows[1].user.id !== top.user.id && top.score - rows[1].score < 0.02) return null;
  return top;
}

function why(read, name, label) {
  if (read.source === 'card') {
    return {
      en: 'The photo shows your student card.',
      tr: 'Fotoğrafta öğrenci kartınız görünüyor.',
      ar: 'الصورة تُظهر بطاقة الطالب الخاصة بك.'
    };
  }
  const shown = name || '';
  return {
    en: 'The photo shows your name' + (shown ? ' (' + shown + ')' : '') + ' printed on it.',
    tr: 'Fotoğrafta adınız' + (shown ? ' (' + shown + ')' : '') + ' yazıyor.',
    ar: 'الصورة تُظهر اسمك' + (shown ? ' (' + shown + ')' : '') + ' مكتوباً عليها.'
  };
}

function push(db, crypto, note) {
  db.notifications = db.notifications || [];
  db.notifications.unshift(Object.assign({ id: crypto.randomUUID(), date: new Date().toISOString(), read: false, urgent: false }, note));
  db.notifications = db.notifications.slice(0, 500);
}

function accountEmail(db, userId) {
  const u = (db.users || []).find(x => x.id === userId);
  return u && u.email ? u.email : '';
}

// Called after a report is published. Never throws: posting must work when the
// model or the mail service is down.
async function afterItemSaved(db, save, crypto, activity, item) {
  try {
    if (!process.env.GEMINI_API_KEY) return;
    if (!item || !item.id || item.status !== 'open') return;
    if (!item.image || !/^data:image\//.test(String(item.image))) return;
    db.idReads = db.idReads || {};
    if (db.idReads[item.id]) return; // one read per report, edits do not re-read
    const read = await readIdentity(item.image);
    if (!read) {
      db.idReads[item.id] = { at: new Date().toISOString(), found: false };
      save(db);
      if (activity) activity(db, null, 'Identity read', (item.title || '') + ' - nothing readable');
      return;
    }
    const hit = bestMember(db, read, item.owner);
    if (!hit) {
      db.idReads[item.id] = { at: new Date().toISOString(), found: false, source: read.source };
      save(db);
      if (activity) activity(db, null, 'Identity read', (item.title || '') + ' - no match');
      return;
    }
    const pct = Math.round(hit.score * 100);
    const label = hit.score >= PROBABLY ? 'probably' : 'might';
    const name = (read.names && read.names[0]) || hit.user.name || '';
    const text = why(read, name, label);
    db.idReads[item.id] = { at: new Date().toISOString(), found: true, userId: hit.user.id, score: hit.score, kind: hit.kind, label };
    push(db, crypto, {
      userId: hit.user.id, kind: 'identity', itemId: item.id, score: pct, urgent: false, link: { page: 'item', id: item.id },
      en: {
        title: (label === 'probably' ? 'This is probably yours' : 'This might be yours') + ' (' + pct + '%)',
        body: 'Someone posted a "' + item.title + '" at ' + item.location + '. ' + text.en + ' Open it to check and claim it.'
      },
      tr: {
        title: (label === 'probably' ? 'Bu muhtemelen sizin' : 'Bu sizin olabilir') + ' (%' + pct + ')',
        body: '"' + item.title + '" için ' + item.location + ' konumunda bir ilan var. ' + text.tr + ' Kontrol edip sahiplenmek için açın.'
      },
      ar: {
        title: (label === 'probably' ? 'هذا على الأرجح لك' : 'هذا قد يكون لك') + ' (' + pct + '%)',
        body: 'نُشر إعلان "' + item.title + '" في ' + item.location + '. ' + text.ar + ' افتحه للتأكد والمطالبة به.'
      }
    });
    const mail = await require('./alerts').sendMail(
      accountEmail(db, hit.user.id),
      'FindIt: ' + (label === 'probably' ? 'this is probably yours' : 'this might be yours') + ' - "' + item.title + '"',
      (label === 'probably' ? 'This is probably yours' : 'This might be yours') + ' (' + pct + '%).\n\n' +
      'A "' + item.title + '" was posted at ' + item.location + '.\n' + text.en + '\n\n' +
      'Open FindIt to check it and claim it: ' + SITE + '\n\n' +
      'You get this email because your name or student number appears in the photo of a report on FindIt.'
    );
    if (activity) activity(db, null, 'Identity match', (item.title || '') + ' - ' + (hit.user.name || '') + ' (' + pct + '%) ' + (mail.ok ? 'email sent' : 'email ' + mail.reason));
    save(db);
  } catch (e) {
    console.error('identity match failed', e && e.message);
  }
}

module.exports = { afterItemSaved, readIdentity, bestMember, nameScore, words };
