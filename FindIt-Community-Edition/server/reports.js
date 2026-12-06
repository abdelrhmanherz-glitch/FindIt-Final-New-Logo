// server/reports.js : abuse reports (any signed-in user) and admin dispute handling.
// - POST /api/items/:id/report            a signed-in user flags a suspicious ad or claim
// - GET  /api/admin/reports               admin: list of reports with context
// - POST /api/admin/reports/:id/dismiss   admin: close a report, no action
// - POST /api/admin/items/:id/force-reopen admin only: reopen a resolved ad with a logged reason.
//   An accepted claim is marked disputed (contact snapshot removed) and the item becomes open again.
const REASONS = ['false_claim', 'fake_ad', 'wrong_info', 'other'];
const MAX_OPEN_PER_USER = 10;
module.exports = async function (route, req, res, db, h) {
  const { json, body, save, crypto, user, activity } = h;
  const m = route.match(/^\/api\/items\/([^/]+)\/report$/);
  if (m && req.method === 'POST') {
    if (!user) { json(res, 401, { error: 'Please sign in to report', error_tr: 'Bildirmek için giriş yapın.' }); return true; }
    const item = db.items.find(x => x.id === m[1]);
    if (!item) { json(res, 404, { error: 'Item not found' }); return true; }
    if (item.owner === user.id) { json(res, 400, { error: 'You cannot report your own post', error_tr: 'Kendi ilanınızı bildiremezsiniz.' }); return true; }
    const b = await body(req);
    const reason = String(b.reason || ''), note = String(b.note || '').trim().slice(0, 300);
    if (!REASONS.includes(reason)) { json(res, 400, { error: 'Choose a reason', error_tr: 'Bir neden seçin.' }); return true; }
    if (reason === 'other' && note.length < 5) { json(res, 400, { error: 'Please describe the problem (5 characters or more)', error_tr: 'Lütfen sorunu açıklayın (en az 5 karakter).' }); return true; }
    db.reports = db.reports || [];
    if (db.reports.some(r => r.itemId === item.id && r.userId === user.id && r.status === 'open')) { json(res, 400, { error: 'You already reported this post', error_tr: 'Bu ilanı zaten bildirdiniz.' }); return true; }
    if (db.reports.filter(r => r.userId === user.id && r.status === 'open').length >= MAX_OPEN_PER_USER) { json(res, 429, { error: 'Too many open reports. Please wait for the admin to review them.', error_tr: 'Çok fazla açık bildiriminiz var. Yöneticinin incelemesini bekleyin.' }); return true; }
    db.reports.push({ id: crypto.randomUUID(), itemId: item.id, itemTitle: String(item.title || ''), userId: user.id, userName: user.name, reason, note, status: 'open', date: new Date().toISOString() });
    if (activity) activity(db, user, 'Reported post', item.title || '');
    save(db);
    json(res, 201, { ok: true });
    return true;
  }
  const isAdminRoute = /^\/api\/admin\/(reports|items\/[^/]+\/force-reopen)/.test(route);
  if (!isAdminRoute) return false;
  if (!user || user.role !== 'admin') { json(res, 403, { error: 'Admin only' }); return true; }
  db.reports = db.reports || [];
  if (route === '/api/admin/reports' && req.method === 'GET') {
    const list = db.reports.slice().sort((a, b) => String(b.date).localeCompare(String(a.date))).map(r => {
      const it = db.items.find(x => x.id === r.itemId);
      const acc = it && (db.proofs || []).find(p => p.itemId === it.id && p.status === 'accepted');
      const cl = acc && db.users.find(u => u.id === acc.userId);
      return { id: r.id, itemId: r.itemId, itemTitle: it ? it.title : r.itemTitle, itemExists: Boolean(it), itemType: it ? it.type : '', itemStatus: it ? it.status : '', itemClaimed: Boolean(it && (it.claimed || acc)), claimerName: acc ? (acc.userName || '') : '', claimerEmail: cl ? cl.email : '', reporter: r.userName, reason: r.reason, note: r.note, status: r.status, date: r.date, resolution: r.resolution || '' };
    });
    json(res, 200, list);
    return true;
  }
  const dm = route.match(/^\/api\/admin\/reports\/([^/]+)\/dismiss$/);
  if (dm && req.method === 'POST') {
    const r = db.reports.find(x => x.id === dm[1]);
    if (!r) { json(res, 404, { error: 'Report not found' }); return true; }
    if (r.status !== 'open') { json(res, 400, { error: 'Already handled' }); return true; }
    r.status = 'dismissed'; r.handledAt = new Date().toISOString(); r.handledBy = user.id;
    if (activity) activity(db, user, 'Dismissed report', r.itemTitle || '');
    save(db);
    json(res, 200, { ok: true });
    return true;
  }
  const fm = route.match(/^\/api\/admin\/items\/([^/]+)\/force-reopen$/);
  if (fm && req.method === 'POST') {
    const item = db.items.find(x => x.id === fm[1]);
    if (!item) { json(res, 404, { error: 'Item not found' }); return true; }
    const b = await body(req), reason = String(b.reason || '').trim().slice(0, 300);
    if (reason.length < 5) { json(res, 400, { error: 'A reason of 5 characters or more is required', error_tr: 'En az 5 karakterlik bir neden gerekli.' }); return true; }
    if (item.status !== 'resolved') { json(res, 400, { error: 'This post is already open', error_tr: 'Bu ilan zaten açık.' }); return true; }
    const now = new Date().toISOString();
    let disputed = 0;
    (db.proofs || []).forEach(p => {
      if (p.itemId === item.id && p.status === 'accepted') {
        p.status = 'disputed'; p.disputedAt = now; p.disputedBy = user.id; p.disputeReason = reason;
        p.contactEmail = ''; p.contactPhone = ''; disputed++;
      }
    });
    delete item.claimed;
    item.status = 'open'; item.updatedAt = now;
    item.reopenLog = (item.reopenLog || []).concat([{ at: now, by: user.id, reason, disputedClaims: disputed }]).slice(-20);
    db.reports.forEach(r => { if (r.itemId === item.id && r.status === 'open') { r.status = 'actioned'; r.handledAt = now; r.handledBy = user.id; r.resolution = 'reopened'; } });
    if (activity) activity(db, user, disputed ? 'Admin reopened (claim disputed)' : 'Admin reopened', (item.title || '') + ' | ' + reason);
    save(db);
    json(res, 200, { ok: true, disputedClaims: disputed });
    return true;
  }
  return false;
};
