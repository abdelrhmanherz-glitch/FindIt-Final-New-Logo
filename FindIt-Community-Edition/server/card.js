// Student card check: one Gemini vision read, and the photo is never stored.
// The read is kept for 15 minutes in memory so /api/register can consume it,
// then it is gone. Only the name, student number, confidence and portrait box
// ever reach the database.
const pend = new Map();

function sweep(now) {
  for (const [k, v] of pend) if (v.exp < now) pend.delete(k);
}

const PROMPT = [
  'You read photos of student ID cards and reply with JSON only, no prose.',
  'Shape: {"isStudentCard":boolean,"university":string,"fullName":string,"studentNo":string,"confidence":number,"faceBox":{"x":number,"y":number,"w":number,"h":number}|null}',
  'Rules:',
  '- isStudentCard is true only when the photo shows the front of a physical student ID card with a portrait photo and a printed name.',
  '- fullName is the card holder name exactly as printed, in Latin letters.',
  '- university is the institution printed on the card, exactly as printed (for example "Hitit Üniversitesi" or "Hitit University"). Use an empty string when it is not visible.',
  '- studentNo is the printed student number, digits only, no spaces.',
  '- confidence is your certainty in fullName and studentNo together, from 0 to 1.',
  '- faceBox is the portrait photo rectangle as fractions of the image width and height; x and y are its top left corner. Use null when there is no portrait.',
  '- Use an empty string when a field is not visible. Never guess.'
].join('\n');

// The same idea for the paper students get when their card is lost: an official
// Öğrenci Belgesi / Uluslararası Öğrenci Belgesi. It has no portrait, so it can
// never prove who is holding it; it only proves the enrolment, and every one of
// these goes to a person for review.
const CERT_PROMPT = [
  'You read photos of Turkish university student certificates (Öğrenci Belgesi or Uluslararası Öğrenci Belgesi) and reply with JSON only, no prose.',
  'Shape: {"isCertificate":boolean,"university":string,"documentTitle":string,"fullName":string,"studentNo":string,"faculty":string,"department":string,"enrolment":string,"confidence":number}',
  'Rules:',
  '- isCertificate is true only when the photo is a university enrolment certificate: a headed document with a field table, not a card and not a student ID.',
  '- university is the institution in the header, exactly as printed (for example "T.C. HİTİT ÜNİVERSİTESİ"). Empty string when not visible.',
  '- documentTitle is the line next to Konu, for example "Öğrenci Belgesi" or "Uluslararası Öğrenci Belgesi".',
  '- fullName is Adı and Soyadı together, in Latin letters, in that order.',
  '- studentNo is the number next to Öğrenci Numarası, digits only.',
  '- faculty is the Fakülte value, department is the Bölüm/Program value.',
  '- enrolment is the Öğrencilik Durumu value, exactly as printed (for example "Aktif").',
  '- confidence is your certainty in fullName and studentNo together, from 0 to 1.',
  '- Use an empty string when a field is not visible. Never guess.'
].join('\n');

async function vision(image, key, prompt) {
  const primary = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const fallback = process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite';
  const plan = [primary, primary, fallback];
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt || PROMPT }, { inline_data: { mime_type: image.mime, data: image.data } }] }],
    generationConfig: { temperature: 0, maxOutputTokens: 400, responseMimeType: 'application/json' }
  });
  let last = '';
  for (let i = 0; i < plan.length; i++) {
    if (i) await new Promise((r) => setTimeout(r, 700));
    const ac = new AbortController();
    const tm = setTimeout(() => ac.abort(), 25000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + plan[i] + ':generateContent', {
        method: 'POST',
        signal: ac.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
        body: payload
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) {
        last = 'http ' + r.status;
        if ([400, 401, 403].includes(r.status)) break;
        continue;
      }
      const text = ((j.candidates || [])[0]?.content?.parts || []).map((p) => p.text || '').join('');
      return JSON.parse(text);
    } catch (e) {
      last = e.message;
    } finally {
      clearTimeout(tm);
    }
  }
  throw new Error(last || 'vision failed');
}

function clean(v) {
  return String(v || '').replace(/\s+/g, ' ').trim().slice(0, 80);
}

function box(v) {
  if (!v || typeof v !== 'object') return null;
  const n = ['x', 'y', 'w', 'h'].map((k) => Number(v[k]));
  if (n.some((x) => !isFinite(x))) return null;
  const clamp = (t) => Math.max(0, Math.min(1, t));
  let x = clamp(n[0]);
  let y = clamp(n[1]);
  let w = clamp(n[2]);
  let h = clamp(n[3]);
  if (w < 0.03 || h < 0.03) return null;
  if (x + w > 1) w = 1 - x;
  if (y + h > 1) h = 1 - y;
  return { x: x, y: y, w: w, h: h };
}

// Rules for a certificate: Hitit, an active enrolment, a readable name and a
// student number that has no account yet. It always lands in review, whatever the
// confidence, because a paper with no portrait cannot prove who uploaded it.
function certificate(read, ctx) {
  const { db, json, res, crypto, clean, now } = ctx;
  if (!read || read.isCertificate !== true) {
    return json(res, 422, { ok: false, reason: 'not_certificate', error: 'That does not look like a university student certificate. Photograph the whole page, including the header, and try again.', error_tr: 'Bu bir universite ogrenci belgesine benzemiyor. Baslik dahil tum sayfayi cekip tekrar deneyin.' }), true;
  }
  const uni = clean(read.university);
  const uniKey = uni.replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i').toLowerCase();
  if (!/hitit/.test(uniKey)) {
    return json(res, 422, { ok: false, reason: 'not_hitit', university: uni, error: 'That is not a Hitit University document. Use your Hitit Üniversitesi certificate.' + (uni ? ' We read: ' + uni + '.' : ''), error_tr: 'Bu bir Hitit Universitesi belgesi degil. Hitit Universitesi belgenizi kullanin.' + (uni ? ' Okunan: ' + uni + '.' : '') }), true;
  }
  const enrolment = clean(read.enrolment);
  const active = /aktif|active/i.test(enrolment) && !/pasif|passive|inactive|izinli|kayit sil/i.test(enrolment);
  if (!active) {
    return json(res, 422, { ok: false, reason: 'not_active', enrolment: enrolment, error: 'This certificate does not show an active enrolment.' + (enrolment ? ' We read: ' + enrolment + '.' : ''), error_tr: 'Bu belgede aktif ogrencilik gorunmuyor.' + (enrolment ? ' Okunan: ' + enrolment + '.' : '') }), true;
  }
  const name = clean(read.fullName);
  const sno = String(read.studentNo || '').replace(/[^0-9]/g, '');
  if (name.length < 3 || !sno) {
    return json(res, 422, { ok: false, reason: 'unreadable', error: 'We could not read the name and student number. Move closer and keep the page flat, then try again.', error_tr: 'Isim ve ogrenci numarasi okunamadi. Daha yakina gelin, sayfayi duz tutun ve tekrar deneyin.' }), true;
  }
  if (!/^2[0-9]{8}$/.test(sno)) {
    return json(res, 422, { ok: false, reason: 'bad_number', read: sno, error: 'The student number on the certificate must be 9 digits starting with 2. We read ' + sno + '.', error_tr: 'Belgedeki ogrenci numarasi 2 ile baslayan 9 haneli olmali. Okunan: ' + sno + '.' }), true;
  }
  if (db.users.some((u) => u.studentNo === sno && u.verified !== false)) {
    return json(res, 409, { ok: false, reason: 'duplicate', error: 'This student number already has an account', error_tr: 'Bu ogrenci numarasi icin zaten bir hesap var' }), true;
  }
  // Same bar as the card: a clear read is verified, a partly clear one goes to a
  // person. The document has no portrait, and nothing here asks for one.
  const conf = Math.max(0, Math.min(1, Number(read.confidence) || 0));
  const status = conf >= 0.85 ? 'verified' : conf >= 0.55 ? 'review' : '';
  if (!status) {
    return json(res, 422, { ok: false, reason: 'unreadable', error: 'We could not read the certificate clearly. Take another photo in better light.', error_tr: 'Belge net okunamadi. Daha iyi isikta yeni bir fotograf cekin.' }), true;
  }
  sweep(now);
  const token = crypto.randomBytes(18).toString('hex');
  const rec = {
    name: name,
    studentNo: sno,
    confidence: conf,
    status: status,
    faceBox: null,
    via: 'certificate',
    faculty: clean(read.faculty),
    department: clean(read.department),
    document: clean(read.documentTitle),
    exp: now + 900000
  };
  pend.set(token, rec);
  return json(res, 200, {
    ok: true, token: token, status: status, via: 'certificate',
    name: rec.name, studentNo: rec.studentNo, confidence: rec.confidence, faceBox: null,
    faculty: rec.faculty, department: rec.department, document: rec.document
  }), true;
}

const hits = new Map();
// One card read is one Gemini vision call, so the cap stays. It is counted per
// client and only when a real read is about to happen, so a wrong or oversized
// photo never burns a slot, and 40 leaves room for a class that shares one
// campus IP (the key is the public address the proxy sees).
const CARD_LIMIT = 40;
const CARD_WINDOW = 600000;

module.exports = async function (route, req, res, db, h) {
  const { json, body, save, crypto, auth, user } = h;

  if (route === '/api/card/verify' && req.method === 'POST') {
    const key = process.env.GEMINI_API_KEY;
    if (!key) return json(res, 503, { error: 'Card check is not set up yet', error_tr: 'Kart kontrolü henüz kurulmadı' }), true;
    let b;
    try { b = await body(req); } catch (e) { return json(res, 413, { error: 'That photo is too large', error_tr: 'Fotoğraf çok büyük' }), true; }
    const img = String(b.image || '');
    const m = img.match(/^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/);
    if (!m) return json(res, 400, { ok: false, reason: 'no_image', error: 'Send a photo of your card', error_tr: 'Kartının bir fotoğrafını gönder' }), true;
    if (m[2].length > 800000) return json(res, 413, { ok: false, reason: 'too_large', error: 'That photo is too large. Try again closer up.', error_tr: 'Fotoğraf çok büyük. Biraz daha yakından çekin.' }), true;

    // Count one slot per real AI read, per client.
    const ip = auth && auth.clientIp ? auth.clientIp(req) : 'x';
    const now = Date.now();
    if (hits.size > 3000) {
      for (const [k, v] of hits) if (v.r < now) hits.delete(k);
      if (hits.size > 3000) hits.clear();
    }
    const rec = hits.get(ip) || { c: 0, r: now + CARD_WINDOW };
    if (now > rec.r) { rec.c = 0; rec.r = now + CARD_WINDOW; }
    rec.c++;
    hits.set(ip, rec);
    if (rec.c > CARD_LIMIT) {
      const wait = Math.max(1, Math.ceil((rec.r - now) / 60000));
      return json(res, 429, {
        ok: false,
        reason: 'rate',
        error: 'Too many card checks. Try again in ' + wait + (wait === 1 ? ' minute.' : ' minutes.'),
        error_tr: 'Cok fazla kart denemesi. ' + wait + ' dakika sonra tekrar deneyin.'
      }), true;
    }

    const cert = String(b.kind || '') === 'certificate';
    let read;
    try {
      read = await vision({ mime: 'image/' + (m[1] === 'jpg' ? 'jpeg' : m[1]), data: m[2] }, key, cert ? CERT_PROMPT : PROMPT);
    } catch (e) {
      console.error('Card read failed:', e.message);
      return json(res, 502, { ok: false, reason: 'busy', error: 'The card check is busy. Try again in a minute.', error_tr: 'Kart kontrolü şu an yoğun. Bir dakika sonra tekrar deneyin.' }), true;
    }

    if (cert) return certificate(read, { db, json, res, crypto, clean, now });

    if (!read || read.isStudentCard !== true) {
      return json(res, 422, { ok: false, reason: 'not_card', error: 'That does not look like a student card. Hold the front of the card in the frame and try again.', error_tr: 'Bu bir öğrenci kartına benzemiyor. Kartın ön yüzünü çerçeveye alıp tekrar deneyin.' }), true;
    }
    const uni = clean(read.university);
    const uniKey = uni.replace(/İ/g, 'i').replace(/I/g, 'i').replace(/ı/g, 'i').toLowerCase();
    if (!/hitit/.test(uniKey)) {
      return json(res, 422, { ok: false, reason: 'not_hitit', university: uni, error: 'That is not a Hitit University student card. Use your Hitit Üniversitesi student card.' + (uni ? ' We read: ' + uni + '.' : ''), error_tr: 'Bu bir Hitit Üniversitesi öğrenci kartı değil. Hitit Üniversitesi öğrenci kartınızı kullanın.' + (uni ? ' Okunan: ' + uni + '.' : '') }), true;
    }
    const name = clean(read.fullName);
    const sno = String(read.studentNo || '').replace(/[^0-9]/g, '');
    const conf = Math.max(0, Math.min(1, Number(read.confidence) || 0));
    if (name.length < 3 || !sno) {
      return json(res, 422, { ok: false, reason: 'unreadable', error: 'We could not read the name and student number. Move closer, keep the card flat and try again.', error_tr: 'İsim ve öğrenci numarası okunamadı. Daha yakına gelin, kartı düz tutun ve tekrar deneyin.' }), true;
    }
    if (!/^2[0-9]{8}$/.test(sno)) {
      return json(res, 422, { ok: false, reason: 'bad_number', read: sno, error: 'The student number on the card must be 9 digits starting with 2. We read ' + sno + '. Retake the photo so the number is sharp.', error_tr: 'Karttaki öğrenci numarası 2 ile başlayan 9 haneli olmalı. Okunan: ' + sno + '. Numarayı net gösterecek şekilde tekrar çekin.' }), true;
    }
    if (db.users.some((u) => u.studentNo === sno && u.verified !== false)) {
      return json(res, 409, { ok: false, reason: 'duplicate', error: 'This student number already has an account', error_tr: 'Bu öğrenci numarası için zaten bir hesap var' }), true;
    }
    const status = conf >= 0.85 ? 'verified' : conf >= 0.55 ? 'review' : '';
    if (!status) {
      return json(res, 422, { ok: false, reason: 'unreadable', error: 'We could not read the card clearly. Take another photo in better light.', error_tr: 'Kart net okunamadı. Daha iyi ışıkta yeni bir fotoğraf çekin.' }), true;
    }
    sweep(now);
    const token = crypto.randomBytes(18).toString('hex');
    pend.set(token, { name: name, studentNo: sno, confidence: conf, status: status, faceBox: box(read.faceBox), exp: now + 900000 });
    return json(res, 200, { ok: true, token: token, status: status, name: name, studentNo: sno, confidence: conf, faceBox: box(read.faceBox) }), true;
  }

  if (route === '/api/admin/card-reviews') {
    if (!user || user.role !== 'admin') return json(res, 403, { error: 'Admin only' }), true;
    if (req.method === 'GET') {
      return json(res, 200, (db.cardReviews || []).filter((r) => r.status === 'pending')), true;
    }
    if (req.method === 'POST') {
      const b = await body(req);
      const list = db.cardReviews || [];
      const r = list.find((x) => x.id === String(b.id || ''));
      if (!r) return json(res, 404, { error: 'That card read is gone' }), true;
      if (String(b.action) === 'reject') {
        r.status = 'rejected';
        r.decidedAt = Date.now();
      } else {
        r.status = 'approved';
        r.decidedAt = Date.now();
        const u = db.users.find((x) => x.id === r.userId);
        if (u) {
          u.name = r.name;
          u.studentNo = r.studentNo;
          u.cardVerified = true;
          u.nameLocked = true;
          u.cardStatus = 'verified';
        }
      }
      save(db);
      return json(res, 200, { ok: true }), true;
    }
  }

  return false;
};

module.exports.peek = function (token) {
  sweep(Date.now());
  return pend.get(String(token || '')) || null;
};

module.exports.burn = function (token) {
  pend.delete(String(token || ''));
};

module.exports.take = function (token) {
  const key = String(token || '');
  sweep(Date.now());
  const rec = pend.get(key);
  if (!rec) return null;
  pend.delete(key);
  return rec;
};
