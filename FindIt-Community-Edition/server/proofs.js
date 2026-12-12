// server/proofs.js : ownership proof comments for FOUND items
// A found item's contact details stay hidden from /api/items.
// A signed-in user who lost the item writes a proof comment.
// The finder (item owner, or admin) marks it correct or wrong.
// On correct: the claimer sees the finder's contact, the finder sees the claimer's account email.
module.exports = async function (route, req, res, db, h) {
  const { json, body, save, crypto, user, activity } = h;
  if (await require('./reports')(route, req, res, db, h)) return true;
  const hide = it => { const { matches, ...base } = it; if (user && (base.owner === user.id || user.role === 'admin')) return base; const { claimed, ...x } = hide0(base); return x; };
  const hide0 = it => {
    if (user && (it.owner === user.id || user.role === 'admin')) return it;
    if (user && it.type !== 'found') return it;
    const { contactEmail, contactPhone, ...rest } = it;
    return { ...rest, hasContact: Boolean(it.contactEmail || it.contactPhone) };
  };
  if (route === '/api/items' && req.method === 'GET') {
    let all = require('./points').decorate(db, db.items.slice().sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(hide));
    // A guest never sees anyone's contact details, not even the hint that one exists.
    if (user && user.role === 'guest') all = all.map(({ contactEmail, contactPhone, hasContact, ...rest }) => rest);
    const sp = new URL(req.url, 'http://localhost').searchParams, lim = parseInt(sp.get('limit'), 10);
    if (lim > 0) { const off = Math.max(0, parseInt(sp.get('offset'), 10) || 0); json(res, 200, all.slice(off, off + Math.min(lim, 200))); return true; }
    json(res, 200, all);
    return true;
  }
  const m = route.match(/^\/api\/items\/([^/]+)\/proofs$/);
  if (m) {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const item = db.items.find(x => x.id === m[1]);
    if (!item) { json(res, 404, { error: 'Item not found' }); return true; }
    db.proofs = db.proofs || [];
    const isOwner = item.owner === user.id || user.role === 'admin';
    if (req.method === 'GET') {
      if (module.exports.migrate(db, item)) save(db);
      const list = db.proofs
        .filter(p => p.itemId === item.id && (isOwner ? (p.status === 'pending' || p.status === 'accepted') : p.userId === user.id))
        .map(p => {
          const o = { id: p.id, text: p.text, status: p.status, userName: p.userName, date: p.date };
          if (p.status === 'accepted' && p.userId === user.id) { o.contactEmail = p.contactEmail || ''; o.contactPhone = p.contactPhone || ''; }
          if (p.status === 'accepted' && isOwner) { const c = db.users.find(u => u.id === p.userId); o.claimerEmail = c ? c.email : ''; }
          return o;
        });
      json(res, 200, { isOwner, proofs: list });
      return true;
    }
    if (req.method === 'POST') {
      if (item.owner === user.id) { json(res, 400, { error: 'This is your own post' }); return true; }
      if (item.demo || /^(sample|demo)-/.test(String(item.id)) || /^demo-/.test(String(item.owner))) { json(res, 400, { error: 'This is a sample ad and has no finder to review proofs. Try a real ad.', error_tr: 'Bu bir örnek ilan, kanıtı inceleyecek bir bulan kişi yok. Gerçek bir ilan dene.' }); return true; }
      if (item.type !== 'found') { json(res, 400, { error: 'Proofs are for found items only' }); return true; }
      if (item.status !== 'open') { json(res, 400, { error: 'This report is resolved and no longer accepts proofs', error_tr: 'Bu ilan çözüldü, artık kanıt kabul etmiyor.' }); return true; }
      if (db.proofs.some(q => q.itemId === item.id && q.status === 'accepted')) { json(res, 400, { error: 'A claim was already accepted for this report', error_tr: 'Bu ilan için zaten bir sahiplenme kabul edildi.' }); return true; }
      const b = await body(req), text = String(b.text || '').trim();
      if (text.length < 5 || text.length > 400) { json(res, 400, { error: 'Write 5 to 400 characters' }); return true; }
      const mine = db.proofs.filter(p => p.itemId === item.id && p.userId === user.id);
      if (mine.some(p => p.status === 'disputed')) { json(res, 400, { error: 'Your earlier claim on this item was disputed by an admin', error_tr: 'Bu ilandaki önceki sahiplenmeniz yönetici tarafından itiraz edildi.' }); return true; }
      if (mine.some(p => p.status === 'pending' || p.status === 'accepted')) { json(res, 400, { error: 'You already sent a proof' }); return true; }
      if (mine.filter(p => p.status === 'wrong').length >= 3) { json(res, 400, { error: 'Too many wrong proofs' }); return true; }
      const proof = { id: crypto.randomUUID(), itemId: item.id, userId: user.id, userName: user.name, text, status: 'pending', date: new Date().toISOString() };
      db.proofs.push(proof);
      save(db);
      require('./alerts').proofSubmitted(db, (h && h.bgSave) || save, crypto, activity, item, proof).catch(e => console.error('alerts', e && e.message));
      json(res, 201, { ok: true });
      return true;
    }
  }
  const d = route.match(/^\/api\/proofs\/([^/]+)\/(accept|reject)$/);
  if (d && req.method === 'POST') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const p = (db.proofs || []).find(x => x.id === d[1]);
    const item = p && db.items.find(x => x.id === p.itemId);
    if (!p || !item) { json(res, 404, { error: 'Not found' }); return true; }
    if (item.owner !== user.id && user.role !== 'admin') { json(res, 403, { error: 'Only the finder can decide' }); return true; }
    if (p.status !== 'pending') { json(res, 400, { error: 'Already decided' }); return true; }
    if (item.claimed) { json(res, 400, { error: 'This report already has an accepted claim', error_tr: 'Bu ilan için zaten kabul edilmiş bir sahiplenme var.' }); return true; }
    if (item.status !== 'open') { json(res, 400, { error: 'This report is resolved. Reopen it to decide proofs.', error_tr: 'Bu ilan çözüldü. Kanıtları değerlendirmek için ilanı yeniden aç.' }); return true; }
    if (d[2] === 'accept' && (db.proofs || []).some(q => q.itemId === item.id && q.id !== p.id && q.status === 'accepted')) { json(res, 409, { error: 'Another claim was already accepted for this item', error_tr: 'Bu ilan için zaten kabul edilmiş bir sahiplenme var.' }); return true; }
    const cEmail = String(item.contactEmail || '').trim(), cPhone = String(item.contactPhone || '').trim();
    const okEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cEmail), okPhone = /^\+?[\d\s().-]{7,20}$/.test(cPhone) && cPhone.replace(/\D/g, '').length >= 7 && cPhone.replace(/\D/g, '').length <= 15;
    if (d[2] === 'accept' && !okEmail && !okPhone) { json(res, 400, { error: 'Add a valid contact email or phone to this report before accepting a claim', error_tr: 'Bir sahiplenmeyi kabul etmeden önce ilana geçerli bir iletişim e-postası veya telefonu ekleyin.' }); return true; }
    p.status = d[2] === 'accept' ? 'accepted' : 'wrong';
    if (p.status === 'accepted') {
      p.contactEmail = okEmail ? cEmail : ''; p.contactPhone = okPhone ? cPhone : '';
      item.claimed = true; item.status = 'resolved'; item.updatedAt = new Date().toISOString();
      db.proofs.forEach(q => { if (q.itemId === item.id && q.id !== p.id && q.status === 'pending') q.status = 'wrong'; });
    }
    if (activity) activity(db, user, d[2] === 'accept' ? 'Accepted proof' : 'Rejected proof', item.title || '');
    // The item is going back to its owner: the finder earns one point for this report.
    if (p.status === 'accepted') require('./points').award(db, crypto, activity, item, p.userId);
    save(db);
    require('./alerts').proofDecided(db, (h && h.bgSave) || save, crypto, activity, item, p, d[2] === 'accept').catch(e => console.error('alerts', e && e.message));
    json(res, 200, { ok: true });
    return true;
  }
  return false;
};

module.exports.migrate = function (db, only) {
  let n = 0;
  const items = only ? [only] : (db.items || []);
  for (const item of items) (db.proofs || []).forEach(q => { if (q.itemId === item.id && q.status === 'accepted' && q.contactEmail === undefined && q.contactPhone === undefined) { q.contactEmail = String(item.contactEmail || '').trim(); q.contactPhone = String(item.contactPhone || '').trim(); q.contactMigrated = true; item.claimed = true; n++; } });
  return n;
};
