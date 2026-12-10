// server/alerts.js : match alerts and notifications.
// - After an ad is published or edited, every opposite-type open ad that scores
//   at or above the threshold (80 by default, editable in the admin panel) sends
//   an in-site notification and an email to both owners, with one short AI line
//   explaining why the two ads look alike.
// - The AI line is cached per pair so the same pair never asks Gemini twice.
// - Proof comments notify the finder, and the finder's decision notifies the claimant.
const { score } = require('./match');

const SITE = 'https://findit-vlhu.onrender.com';
const DEFAULT_THRESHOLD = 80;

function settings(db) {
  db.settings = db.settings || {};
  const n = Number(db.settings.matchThreshold);
  return { matchThreshold: Number.isFinite(n) && n >= 1 && n <= 100 ? Math.round(n) : DEFAULT_THRESHOLD, alertsEnabled: db.settings.alertsEnabled !== false };
}

function pairKey(a, b) {
  return [String(a.id), String(b.id)].sort().join('|');
}

function notifId(crypto) {
  return crypto.randomUUID();
}

// One notification for one user, in both site languages.
function push(db, crypto, note) {
  db.notifications = db.notifications || [];
  db.notifications.unshift(Object.assign({ id: notifId(crypto), date: new Date().toISOString(), read: false }, note));
  db.notifications = db.notifications.slice(0, 500);
}

async function sendMail(to, subject, text) {
  const key = process.env.BREVO_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return { ok: false, reason: 'mail-not-configured' };
  if (!to) return { ok: false, reason: 'no-address' };
  try {
    const r = await fetch(process.env.BREVO_URL || 'https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: 'FindIt', email: from }, to: [{ email: to }], subject, textContent: text })
    });
    if (!r.ok) return { ok: false, reason: 'brevo-' + r.status };
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network' };
  }
}

// Ask Gemini for one short line in English and Turkish explaining the match.
async function aiReason(a, b, parts) {
  const key = process.env.GEMINI_API_KEY;
  const fallback = { en: localReason(parts), tr: localReasonTr(parts) };
  if (!key) return fallback;
  const prompt = 'Two lost-and-found ads at a Turkish university look alike. Ad 1 (' + a.type + '): "' + a.title + '" — ' + (a.description || 'no description') + ' — place: ' + a.location + '. Ad 2 (' + b.type + '): "' + b.title + '" — ' + (b.description || 'no description') + ' — place: ' + b.location + '. They matched on: ' + parts.join(', ') + '. Write ONE short sentence in English and the same sentence in Turkish explaining why they are probably the same item. No names, no greetings, no quotes. Reply only as JSON: {"en":"...","tr":"..."}';
  const payload = JSON.stringify({ contents: [{ role: 'user', parts: [{ text: prompt }] }], generationConfig: { maxOutputTokens: 160, temperature: 0.2 } });
  const primary = process.env.GEMINI_MODEL || 'gemini-3.1-flash-lite';
  const plan = [primary, process.env.GEMINI_FALLBACK_MODEL || 'gemini-3.5-flash-lite'];
  for (let i = 0; i < plan.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models/' + plan[i] + ':generateContent', {
        method: 'POST', signal: controller.signal,
        headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' }, body: payload
      });
      const data = await r.json().catch(() => ({}));
      if (!r.ok) { if ([400, 401, 403].includes(r.status)) break; continue; }
      const text = (data.candidates?.[0]?.content?.parts || []).map(p => p.text || '').join(' ').trim();
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) continue;
      const parsed = JSON.parse(m[0]);
      if (parsed && parsed.en && parsed.tr) return { en: String(parsed.en).slice(0, 220), tr: String(parsed.tr).slice(0, 220) };
    } catch (e) { /* try the next model */ } finally { clearTimeout(timer); }
  }
  return fallback;
}

function localReason(parts) {
  const list = parts.map(p => ({ name: 'same item name', colour: 'same colour', place: 'same place', details: 'shared details' }[p] || p));
  return 'They agree on the ' + list.join(', ') + '.';
}
function localReasonTr(parts) {
  const list = parts.map(p => ({ name: 'aynı eşya adı', colour: 'aynı renk', place: 'aynı konum', details: 'ortak ayrıntı' }[p] || p));
  return 'Şunlarda örtüşüyorlar: ' + list.join(', ') + '.';
}

// Which parts of the score matched, for the explanation line.
function matchedParts(a, b) {
  const { explain } = require('./match');
  return explain ? explain(a, b) : ['name'];
}

function accountEmail(db, userId) {
  const u = (db.users || []).find(x => x.id === userId);
  return u && u.email ? u.email : '';
}

// Called after an ad is created or edited. Never throws: alerts must not break publishing.
async function afterItemSaved(db, save, crypto, activity, item) {
  try {
    const cfg = settings(db);
    if (!cfg.alertsEnabled) return;
    if (!item || item.status !== 'open') return;
    const others = (db.items || []).filter(x => x.id !== item.id && x.type !== item.type && x.status === 'open');
    for (const other of others) {
      const s = score(item, other);
      if (s < cfg.matchThreshold) continue;
      const key = pairKey(item, other);
      db.matchAlerts = db.matchAlerts || {};
      if (db.matchAlerts[key]) continue;
      const parts = matchedParts(item, other);
      db.matchReasons = db.matchReasons || {};
      const reason = db.matchReasons[key] || await aiReason(item, other, parts);
      db.matchReasons[key] = reason;
      db.matchAlerts[key] = { at: new Date().toISOString(), score: s, reason };
      const owners = [item.owner, other.owner].filter((v, i, arr) => v && arr.indexOf(v) === i && !String(v).startsWith('demo'));
      for (const ownerId of owners) {
        const mine = ownerId === item.owner ? item : other;
        const theirs = ownerId === item.owner ? other : item;
        push(db, crypto, {
          userId: ownerId, kind: 'match', itemId: mine.id, otherId: theirs.id, pairKey: key, score: s,
          en: { title: 'We found something similar to your item (' + s + '%)', body: 'Your "' + mine.title + '" looks like "' + theirs.title + '" at ' + theirs.location + '. ' + reason.en },
          tr: { title: 'Eşyanıza benzer bir şey bulduk (%' + s + ')', body: '"' + mine.title + '" ilanınız, ' + theirs.location + ' konumundaki "' + theirs.title + '" ilanına benziyor. ' + reason.tr }
        });
        const mail = await sendMail(accountEmail(db, ownerId), 'FindIt: possible match for "' + mine.title + '" (' + s + '%)',
          'We found something similar to your item (' + s + '%).\n\nYour ad: ' + mine.title + ' — ' + mine.location + '\nPossible match: ' + theirs.title + ' — ' + theirs.location + '\n\n' + reason.en + '\n' + reason.tr + '\n\nOpen FindIt: ' + SITE + '\n\nYou get this email because your ad matched another report at or above ' + cfg.matchThreshold + '%.');
        if (activity) activity(db, null, 'Match alert', mine.title + ' + ' + theirs.title + ' (' + s + '%) ' + (mail.ok ? 'email sent' : 'email ' + mail.reason));
      }
      save(db);
    }
  } catch (e) {
    console.error('match alerts failed', e && e.message);
  }
}

// A claimant sent a proof: tell the finder right away.
async function proofSubmitted(db, save, crypto, activity, item, proof) {
  try {
    push(db, crypto, {
      userId: item.owner, kind: 'proof', itemId: item.id, proofId: proof.id,
      en: { title: 'Someone says this is theirs', body: proof.userName + ' sent a proof for "' + item.title + '". Open the ad to accept or reject it.' },
      tr: { title: 'Biri bu eşyanın kendisinin olduğunu söylüyor', body: proof.userName + ', "' + item.title + '" için kanıt gönderdi. Kabul etmek veya reddetmek için ilanı açın.' }
    });
    const mail = await sendMail(accountEmail(db, item.owner), 'FindIt: a proof is waiting for "' + item.title + '"',
      proof.userName + ' sent a proof for your found ad "' + item.title + '".\n\nProof: ' + proof.text + '\n\nOpen the ad to accept or reject it: ' + SITE);
    if (activity) activity(db, null, 'Proof alert', item.title + ' ' + (mail.ok ? 'email sent' : 'email ' + mail.reason));
    save(db);
  } catch (e) { console.error('proof alert failed', e && e.message); }
}

// The finder accepted or rejected a proof: tell the claimant.
async function proofDecided(db, save, crypto, activity, item, proof, accepted) {
  try {
    push(db, crypto, {
      userId: proof.userId, kind: 'proof-decision', itemId: item.id, proofId: proof.id, accepted: Boolean(accepted),
      en: accepted
        ? { title: 'Your proof was accepted', body: 'The finder accepted your proof for "' + item.title + '". Open the ad to see their contact details.' }
        : { title: 'Your proof was not accepted', body: 'The finder rejected your proof for "' + item.title + '".' },
      tr: accepted
        ? { title: 'Kanıtınız kabul edildi', body: 'Bulan kişi "' + item.title + '" için kanıtınızı kabul etti. İletişim bilgilerini görmek için ilanı açın.' }
        : { title: 'Kanıtınız kabul edilmedi', body: 'Bulan kişi "' + item.title + '" için kanıtınızı reddetti.' }
    });
    const mail = await sendMail(accountEmail(db, proof.userId),
      accepted ? 'FindIt: your proof for "' + item.title + '" was accepted' : 'FindIt: your proof for "' + item.title + '" was rejected',
      accepted
        ? 'The finder accepted your proof for "' + item.title + '". Open the ad to see their contact details: ' + SITE
        : 'The finder rejected your proof for "' + item.title + '".');
    if (activity) activity(db, null, accepted ? 'Proof accepted' : 'Proof rejected', item.title + ' ' + (mail.ok ? 'email sent' : 'email ' + mail.reason));
    save(db);
  } catch (e) { console.error('proof decision alert failed', e && e.message); }
}

// Routes: notifications for the signed-in user, settings for the admin.
module.exports = async function (route, req, res, db, h) {
  const { json, save, user, body } = h;
  if (route === '/api/notifications' && req.method === 'GET') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const mine = (db.notifications || []).filter(n => n.userId === user.id).slice(0, 50);
    json(res, 200, { notifications: mine, unread: mine.filter(n => !n.read).length });
    return true;
  }
  if (route === '/api/notifications/read' && req.method === 'POST') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    let n = 0;
    (db.notifications || []).forEach(x => { if (x.userId === user.id && !x.read) { x.read = true; n++; } });
    if (n) save(db);
    json(res, 200, { ok: true, marked: n });
    return true;
  }
  if (route === '/api/admin/settings') {
    if (!user || user.role !== 'admin') { json(res, 403, { error: 'Admin only' }); return true; }
    if (req.method === 'GET') { json(res, 200, settings(db)); return true; }
    if (req.method === 'POST') {
      const b = await body(req), raw = Number(b.matchThreshold);
      if (!Number.isFinite(raw) || raw < 1 || raw > 100) { json(res, 400, { error: 'The threshold must be a number from 1 to 100', error_tr: 'Eşik 1 ile 100 arasında bir sayı olmalı' }); return true; }
      db.settings = db.settings || {};
      db.settings.matchThreshold = Math.round(raw);
      if (typeof b.alertsEnabled === 'boolean') db.settings.alertsEnabled = b.alertsEnabled;
      save(db);
      json(res, 200, settings(db));
      return true;
    }
  }
  return false;
};

module.exports.afterItemSaved = afterItemSaved;
module.exports.proofSubmitted = proofSubmitted;
module.exports.proofDecided = proofDecided;
module.exports.settings = settings;
module.exports.aiReason = aiReason;
module.exports.sendMail = sendMail;
