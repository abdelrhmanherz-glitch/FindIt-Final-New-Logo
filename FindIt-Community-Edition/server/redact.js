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
  '2) Locate every printed long number on the photo: a student number, a Turkish national ID number, a document or serial number, or any run of 5 or more digits. Small print counts too: look beside labels such as OGRENCI NO, OGRENCI NUMARASI, No, TCKN, ID NO, SERI NO, and along the bottom or back of the card.\n' +
  'Never write the digits themselves anywhere in your answer. Only give their boxes.\n' +
  'Reply with JSON only, no other text, in exactly this shape: {"isCard": true, "boxes": [{"x": 0.1, "y": 0.6, "w": 0.2, "h": 0.05}], "numbersArea": {"x": 0.05, "y": 0.55, "w": 0.9, "h": 0.2}}\n' +
  'Give the boxes as whole numbers on a 0 to 1000 grid of the image width and height, origin at the top left corner, so a number in the middle is around x 500, y 500. Each box tightly covers one number, with a small margin around the digits. At most 6 boxes.\n' +
  'The photo may be rotated: a card can lie sideways or upside down. Answer in the image\'s own coordinates exactly as you see it, never in the coordinates it would have if it were upright.\n' +
  'A number printed along a card may run vertically, and a long number may be split across a line break. Cover the entire run of digits with one box, not only the part you read first.\n' +
  'Also give one box around the whole block where the numbers sit, all of them together, as "numbersArea", and say how far the card is rotated from upright as "rotation", one of 0, 90, 180 or 270 degrees clockwise.\n' +
  'An ordinary photo of a laptop, a phone, a bag, keys, a bottle, clothing or a room has no numbers: answer {"isCard": false, "boxes": []}. Never box text that is not a number.\n' +
  'If it is a card but you truly cannot find any number on it, answer {"isCard": true, "boxes": []}.';

// A second, narrower look that only hunts for digits. It runs beside the first
// one, so a photo costs the same wall time, and its boxes are merged in: two
// independent readings are far harder to fool than one, and a card whose number
// the first pass missed still gets covered.
const DIGIT_PROMPT =
  'One photo taken on a Turkish university campus, about to be published on a lost-and-found board. Your only job: find every printed run of 5 or more digits anywhere in the picture.\n' +
  'Look at a card, a document, a licence, a residence permit or a student card if one is visible, and at labels such as OGRENCI NO, No, TCKN, ID NO, SERI NO, and at the small print along the edges and the back of a card. The number may be printed vertically, sideways or upside down, and it may be split across a line break.\n' +
  'Never write the digits themselves. Reply with JSON only: {"isCard": true or false, "boxes": [{"x": 0.1, "y": 0.6, "w": 0.2, "h": 0.05}]}\n' +
  'Give the boxes as whole numbers on a 0 to 1000 grid of the image width and height, origin at the top left, exactly as the image is shown to you. One box per run of digits, tightly around the digits with a small margin. At most 6 boxes.\n' +
  'A photo of a laptop, a phone, a bag, keys, a bottle, clothing or a room has no such numbers: answer {"isCard": false, "boxes": []}.';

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

// The photo's own size, read from the JPEG header, so a box the model gives in
// pixels can be turned into fractions.
function jpegSize(buf) {
  try {
    if (buf.length < 4 || buf[0] !== 0xFF || buf[1] !== 0xD8) return null;
    let i = 2;
    while (i + 9 < buf.length) {
      if (buf[i] !== 0xFF) { i++; continue; }
      const marker = buf[i + 1];
      if (marker === 0xD8 || marker === 0x01 || (marker >= 0xD0 && marker <= 0xD7)) { i += 2; continue; }
      const len = buf.readUInt16BE(i + 2);
      const isSof = marker >= 0xC0 && marker <= 0xCF && marker !== 0xC4 && marker !== 0xC8 && marker !== 0xCC;
      if (isSof) {
        const h = buf.readUInt16BE(i + 5), w = buf.readUInt16BE(i + 7);
        if (w > 0 && h > 0) return { w, h };
        return null;
      }
      i += 2 + len;
    }
  } catch (e) { /* not a jpeg we can measure */ }
  return null;
}

function readBoxes(out, dims) {
  // The model is asked for {x,y,w,h} in 0..1, but the same family of models also
  // answers with pixel-ish 0..1000 corners or with [ymin, xmin, ymax, xmax], so
  // every shape it is known to use is accepted here instead of losing the box.
  const list = [];
  const push = (x1, y1, x2, y2) => {
    const b = clampBox({ x: Math.min(x1, x2), y: Math.min(y1, y2), w: Math.abs(x2 - x1), h: Math.abs(y2 - y1) });
    if (!b) return;
    // A box drawn exactly on the digits can leave the top of a digit showing, so
    // every box is grown a little: 6% sideways, 35% up and down.
    const mx = Math.max(0.006, b.w * 0.06), my = Math.max(0.012, b.h * 0.35);
    list.push(clampBox({ x: b.x - mx, y: b.y - my, w: b.w + 2 * mx, h: b.h + 2 * my }) || b);
  };
  const arr = Array.isArray(out.boxes) ? out.boxes
    : Array.isArray(out.box_2d) ? [out.box_2d]
    : Array.isArray(out.box) ? out.box : [];
  // Fractions (0..1), pixels of this photo, or the 0..1000 grid some models use:
  // decide once from the largest number in the answer.
  const biggest = (v) => Math.max.apply(null, v.map((n) => Math.abs(n)));
  const scaleFor = (v) => {
    const m = biggest(v);
    if (m <= 1.001) return 1;      // already fractions
    if (m <= 1000.5) return 1000;  // the 0..1000 grid the prompt asks for
    return 0;                      // raw pixels of this photo
  };
  const fix = (v) => {
    const s = scaleFor(v);
    if (s === 0) return v.map((n, i) => n / (i % 2 === 0 ? dims.w : dims.h));
    return v.map((n) => n / s);
  };
  arr.forEach((b) => {
    if (Array.isArray(b) && b.length === 4) {
      const v = b.map(Number);
      if (v.some((n) => !Number.isFinite(n))) return;
      const f = fix(v);
      push(f[1], f[0], f[3], f[2]);
      return;
    }
    if (!b || typeof b !== 'object') return;
    if (b.w != null && b.h != null) {
      const f = fix([Number(b.x), Number(b.y), Number(b.x) + Number(b.w), Number(b.y) + Number(b.h)]);
      push(f[0], f[1], f[2], f[3]);
      return;
    }
    if (b.x1 != null) { const f = fix([Number(b.x1), Number(b.y1), Number(b.x2), Number(b.y2)]); push(f[0], f[1], f[2], f[3]); return; }
    if (b.xmin != null) { const f = fix([Number(b.xmin), Number(b.ymin), Number(b.xmax), Number(b.ymax)]); push(f[0], f[1], f[2], f[3]); }
  });
  return list.slice(0, MAX_BOXES);
}

async function read(image, key, dims, prompt) {
  const payload = JSON.stringify({
    contents: [{ role: 'user', parts: [{ text: prompt || PROMPT }, { inlineData: image }] }],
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
      const rotation = Number(out.rotation);
      // The block that holds every number, used when a single box cannot be trusted
      // (a sideways card, a number running along the edge) so that no digits are
      // ever left showing.
      const area = out.numbersArea ? (readBoxes({ boxes: [out.numbersArea] }, dims)[0] || null) : null;
      return { isCard, boxes: readBoxes(out, dims), area, rotation: [0, 90, 180, 270].includes(rotation) ? rotation : 0 };
    } catch (e) {
      /* try the next model */
    } finally { clearTimeout(timer); }
  }
  return null;
}

// Two readings of the same photo, combined. A card found by either counts as a
// card, and every box from either is kept, so a number one pass missed is still
// covered by the other.
function merge(a, b) {
  if (!a) return b;
  if (!b) return a;
  const boxes = [];
  const add = (list) => (list || []).forEach((box) => {
    if (!box) return;
    const dup = boxes.some((x) => Math.abs(x.x - box.x) < 0.02 && Math.abs(x.y - box.y) < 0.02 && Math.abs(x.w - box.w) < 0.03);
    if (!dup) boxes.push(box);
  });
  add(a.boxes);
  add(b.boxes);
  const area = a.area && b.area
    ? (a.area.w * a.area.h >= b.area.w * b.area.h ? a.area : b.area)
    : (a.area || b.area);
  return {
    isCard: a.isCard || b.isCard,
    boxes: boxes.slice(0, MAX_BOXES),
    area,
    rotation: a.rotation || b.rotation || 0
  };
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

    const dims = m[1] === 'png' ? null : jpegSize(Buffer.from(m[2], 'base64'));
    const inline = { mimeType: m[1] === 'jpg' ? 'image/jpeg' : 'image/' + m[1], data: m[2] };
    let out;
    try {
      const both = await Promise.all([
        read(inline, key, dims).catch(() => null),
        read(inline, key, dims, DIGIT_PROMPT).catch(() => null)
      ]);
      out = merge(both[0], both[1]);
    } catch (e) {
      console.error('redact read failed', e && e.message);
      out = null;
    }
    if (!out) return json(res, 200, { ok: false, reason: 'busy', boxes: [] }), true;

    // The number block the model marked, when it is a believable size for a card.
    const area = out.area && out.area.w * out.area.h <= 0.45 ? out.area : null;
    const inside = (small, big) => big && small &&
      small.x >= big.x - 0.02 && small.y >= big.y - 0.02 &&
      small.x + small.w <= big.x + big.w + 0.02 && small.y + small.h <= big.y + big.h + 0.02;

    // A card we could not read a single number off still gets its number strip
    // covered: the model's own block when it gave one, otherwise the strip in the
    // card's own direction, so a sideways card is covered sideways.
    if (out.isCard && !out.boxes.length) {
      const strip = area || (out.rotation === 90 || out.rotation === 270
        ? { x: 0.58, y: 0.03, w: 0.26, h: 0.94 }
        : { x: 0.03, y: 0.58, w: 0.94, h: 0.26 });
      return json(res, 200, { ok: true, isCard: true, fallback: true, boxes: [strip] }), true;
    }

    // Boxes that sit inside the block the model marked are widened to the block
    // itself: one box on a card whose numbers run in a column is exactly how the
    // digits below it stayed readable.
    let boxes = out.boxes;
    if (out.isCard && area && boxes.length && boxes.every((b) => inside(b, area))) {
      boxes = boxes.concat([area]);
    }
    return json(res, 200, { ok: true, isCard: out.isCard, fallback: false, boxes }), true;
  }
  return false;
};
