// server/complaints.js : complaints and suggestions form.
// Visitors write a complaint or a suggestion on /suggestions.html. The message is
// stored, emailed to the site owner through Brevo, and the sender gets a short
// confirmation email when they left an address.
const OWNER = process.env.FEEDBACK_TO || 'abdollrhmanherz@gmail.com';
const SITE = 'https://findit-vlhu.onrender.com';
const KINDS = ['complaint', 'suggestion'];
const hits = new Map();

async function sendMail(to, subject, text, replyTo) {
  const key = process.env.BREVO_API_KEY, from = process.env.MAIL_FROM;
  if (!key || !from) return { ok: false, reason: 'mail-not-configured' };
  if (!to) return { ok: false, reason: 'no-address' };
  try {
    const payload = { sender: { name: 'FindIt', email: from }, to: [{ email: to }], subject, textContent: text };
    if (replyTo) payload.replyTo = { email: replyTo };
    const r = await fetch(process.env.BREVO_URL || 'https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': key, 'Content-Type': 'application/json', accept: 'application/json' },
      body: JSON.stringify(payload)
    });
    if (!r.ok) return { ok: false, reason: 'brevo-' + r.status };
    return { ok: true };
  } catch (e) {
    return { ok: false, reason: 'network' };
  }
}

// Five messages per hour per address is plenty for one visitor.
function allowed(ip, now) {
  const list = (hits.get(ip) || []).filter(t => t > now - 3600000);
  if (list.length >= 5) return false;
  list.push(now);
  hits.set(ip, list);
  return true;
}

module.exports = async function (route, req, res, db, h) {
  const { json, body, save, crypto, user } = h;
  if (route === '/api/complaints' && req.method === 'POST') {
    const b = await body(req);
    const kind = String(b.kind || 'suggestion').toLowerCase();
    const name = String(b.name || '').trim().slice(0, 60);
    const email = String(b.email || '').trim().slice(0, 120).toLowerCase();
    const message = String(b.message || '').trim();
    const page = String(b.page || '').trim().slice(0, 200);
    if (!KINDS.includes(kind)) {
      json(res, 400, { error: 'Choose a complaint or a suggestion', error_tr: 'Şikayet veya öneri seçin' });
      return true;
    }
    if (message.length < 10) {
      json(res, 400, { error: 'Please write at least 10 characters', error_tr: 'Lütfen en az 10 karakter yazın' });
      return true;
    }
    if (message.length > 2000) {
      json(res, 400, { error: 'Please keep it under 2000 characters', error_tr: 'Lütfen 2000 karakterin altında tutun' });
      return true;
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      json(res, 400, { error: 'Enter a valid email address', error_tr: 'Geçerli bir e-posta adresi girin' });
      return true;
    }
    const ip = String((req.headers && (req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || (req.socket && req.socket.remoteAddress) || 'unknown');
    if (!allowed(ip, Date.now())) {
      json(res, 429, { error: 'Too many messages. Try again in an hour.', error_tr: 'Çok fazla mesaj. Bir saat sonra tekrar deneyin.' });
      return true;
    }
    db.complaints = db.complaints || [];
    const entry = {
      id: crypto.randomUUID(),
      kind: kind,
      name: name,
      email: email,
      message: message,
      page: page,
      userId: user ? user.id : null,
      date: new Date().toISOString(),
      status: 'new'
    };
    db.complaints.push(entry);
    save(db);

    const who = name || (user ? user.name : '') || 'a FindIt visitor';
    const label = kind === 'complaint' ? 'Complaint' : 'Suggestion';
    const ownerMail = await sendMail(
      OWNER,
      'FindIt ' + label.toLowerCase() + ' from ' + who,
      label + ' from ' + who + (email ? ' <' + email + '>' : '') + '\n\n' + message + '\n\nPage: ' + (page || SITE) + '\nSent: ' + entry.date + (user ? '\nAccount: ' + user.email : '\nNot signed in'),
      email || undefined
    );
    const confirmation = email
      ? await sendMail(email, 'We got your ' + kind + ' — FindIt',
          'Hi ' + (name || 'there') + ',\n\nThanks for telling us. Your ' + kind + ' reached the FindIt team and we will look at it.\n\nYour message:\n' + message + '\n\nFindIt · ' + SITE)
      : { ok: false, reason: 'no-address' };

    json(res, 200, { ok: true, delivered: ownerMail.ok, confirmation: confirmation.ok, id: entry.id });
    return true;
  }
  if (route === '/api/complaints' && req.method === 'GET') {
    if (!user || user.role !== 'admin') { json(res, 403, { error: 'Admin only' }); return true; }
    json(res, 200, db.complaints || []);
    return true;
  }
  return false;
};

module.exports.sendMail = sendMail;
module.exports.OWNER = OWNER;
