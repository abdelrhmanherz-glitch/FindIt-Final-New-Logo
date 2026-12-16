// server/redact.js : find the student number on a photo before it is published.
//
// The browser sends a small copy of the photo it is about to upload. Gemini looks
// at it and answers with the box around every printed long number, or says the
// picture is not a card at all. The browser then paints those boxes black on the
// real image, so the file that reaches this server already has the number covered.
// Nothing is stored here and the photo itself is never saved: this route only
// answers with boxes.
//
// A photo of a laptop, a bag or a key never matches: no card, no numbers, no box.
// When the picture is a card but no number could be read, the answer is the card's
// number strip, so a blurry card is covered rather than left open.
const WINDOW = 600000;   // per-client window
const LIMIT = 60;        // detections per client per window
const TIMEOUT_MS = 8000;
const MAX_BOXES = 6;

function base() { return process.env.GEMINI_BASE || 'https://generativelanguage.googleapis.com/v1beta'; }
function models() {
  return [process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite', process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'];
}

const PROMPT =
  'One photo taken on a Turkish university campus, about to be published on a lost-and-found board. Two jobs.\n' +
  '1) Say whether the photo shows an identity document: a student card, ID card, driving licence, residence permit, passport data page or any similar card carrying printed personal details.\n' +
  '2) Find every printed long number on the photo: a student number, a Turkish national ID number (11 digits), a document or serial number, or any run of 5 or more digits. A label next to the digits does not matter; the digits themselves do.\n' +
  'Reply with JSON only, no other text: {"isCard": true or false, "boxes": [{"x": 0.0, "y": 0.0, "w": 0.0, "h": 0.0}]}\n' +
  'Each box must tightly cover one number, with a small margin around the digits. x, y, w and h are fractions of the image width and height from 0 to 1, with the origin at the top left. Give at most 6 boxes.\n' +
  'An ordinary photo of a laptop, a phone, a bag, keys, a bottle, clothing or a room has no numbers: answer {"isCard": false, "boxes": []} and nothing else. Never box text that is not a number.\n' +
  'If it is a card but you cannot make out any number, answer isCard true with an empty boxes list.';

const hits = new Map();

function clampBox(b) {
  if (!b || typeof b !== 'object') return null;
  const x = Number(b.x), y = Number(b.y), w = Number(b.w), h = Number(b.h);
  if (![x, y, w, h].every(Number.isFinite)) return null;
  if (w <= 0.002 || h <= 0.002) return null;
  const nx = Math.max(0, Math.min(1, x)), ny = Math.max(0, Math.min(1, y));
  const nw = Math.min(1 - nx, Math.max(0, w)), nh = Math.min(1 - ny, Math.max(0, h));
  if (nw <= 0.002 || nh <= 0.002) return null;
  return { x: round(nx), y: round(ny), w: round(nw), h: round(nh) };
}
function round(n) { return Math.round(n * 10000) / 10000; }

async function read(image, key) {
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: PROMPT }, { inlineData: image }] }],
    generationConfig: { maxOutputTokens: 300, temperature: 0, responseMimeType: 'application/json' }
  });
  const plan = models();
  for (let i = 0; i < plan.length; i++) {
    if (i > 0) await new Promise((r) => setTimeout(r, 400));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
    try {
      const r = await fetch(base() + '/models/' + plan[i] + ':generateContent', {
        method: 'POST', signal: controller.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: payload
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { if ([400, 401, 403, 404].includes(r.status)) break; continue; }
      const text = (data.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join(' ');
      const json = /\{[\s\S]*\}/.exec(text);
      if (!json) continue;
      const out = JSON.parse(json[0]);
      const isCard = out.isCard === true;
      const boxes = (Array.isArray(out.boxes) ? out.boxes : []).map(clampBox).filter(Boolean).slice(0, MAX_BOXES);
      return { isCard, boxes };
    } catch (e) {
      /* try the next model */
    } finally { clearTimeout(timer); }
  }
  return null;
}

module.exports = async function (route, req, res, db, h) {
  const { json, body, auth } = h;

  if (route === '/api/redact/detect' && req.method === 'POST') {
    const key = process.env.GEMINI_API_KEY;
    // No key, no model: the browser publishes the photo as it is. Hiding the number
    // must never be the reason a report cannot be posted.
    if (!key) return json(res, 200, { ok: false, reason: 'not_configured', boxes: [] }), true;

    let b;
    try { b = await body(req); } catch (e) { return json(res, 200, { ok: false, reason: 'too_large', boxes: [] }), true; }
    const m = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.image || ''));
    if (!m) return json(res, 400, { ok: false, reason: 'no_image', boxes: [] }), true;
    if (m[2].length > 500000) return json(res, 413, { ok: false, reason: 'too_large', boxes: [] }), true;

    const ip = auth && auth.clientIp ? auth.clientIp(req) : 'x';
    const now = Date.now();
    if (hits.size > 3000) {
      for (const [k, v] of hits) if (v.r < now) hits.delete(k);
      if (hits.size > 3000) hits.clear();
    }
    const rec = hits.get(ip) || { c: 0, r: now + WINDOW };
    if (now > rec.r) { rec.c = 0; rec.r = now + WINDOW; }
    rec.c++;
    hits.set(ip, rec);
    if (rec.c > LIMIT) return json(res, 200, { ok: false, reason: 'rate', boxes: [] }), true;

    let out;
    try {
      out = await read({ mimeType: m[1] === 'jpg' ? 'image/jpeg' : 'image/' + m[1], data: m[2] }, key);
    } catch (e) {
      console.error('redact read failed', e && e.message);
      out = null;
    }
    if (!out) return json(res, 200, { ok: false, reason: 'busy', boxes: [] }), true;

    // A card we could not read a number off still gets its number strip covered.
    if (out.isCard && !out.boxes.length) {
      return json(res, 200, { ok: true, isCard: true, fallback: true, boxes: [{ x: 0.03, y: 0.58, w: 0.94, h: 0.26 }] }), true;
    }
    return json(res, 200, { ok: true, isCard: out.isCard, fallback: false, boxes: out.boxes }), true;
  }
  return false;
};
