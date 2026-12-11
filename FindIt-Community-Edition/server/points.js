// server/points.js : one point for every item that gets back to its owner.
// A point is earned only when a claim on a found report is accepted and the
// report is closed as returned. It is recorded against the report, so the same
// report can never earn a second point, and it belongs to the finder who
// posted it. Totals are shown next to the person's name on their reports, on
// their profile and in the activity feed.
function list(db) {
  return Array.isArray(db.points) ? db.points : [];
}

function pointsFor(db, userId) {
  return list(db).reduce((n, p) => (p && p.userId === userId ? n + (Number(p.amount) || 1) : n), 0);
}

function returnsFor(db, userId) {
  return list(db).filter(p => p && p.userId === userId).map(p => ({ id: p.id, itemId: p.itemId, itemTitle: p.itemTitle || '', at: p.at }));
}

function nameOf(db, userId) {
  const u = (db.users || []).find(x => x.id === userId);
  return u ? u.name : '';
}

// One point, once per report. `claimerId` records who got the item back.
function award(db, crypto, activity, item, claimerId) {
  if (!item || item.type !== 'found') return null;
  db.points = list(db);
  if (db.points.some(p => p && p.itemId === item.id)) return null;
  const entry = {
    id: crypto.randomUUID(),
    userId: item.owner,
    itemId: item.id,
    itemTitle: String(item.title || ''),
    amount: 1,
    claimerId: claimerId || null,
    at: new Date().toISOString()
  };
  db.points.push(entry);
  if (activity) {
    const who = (db.users || []).find(x => x.id === item.owner) || null;
    activity(db, who, 'Returned an item', '"' + entry.itemTitle + '" · ' + pointsFor(db, item.owner) + ' ' + (pointsFor(db, item.owner) === 1 ? 'point' : 'points'));
  }
  return entry;
}

// Adds the owner's point total to each report so the site can show it next to
// the poster's name without a second request. The poster's name itself stays out
// of the public list, which has never carried it.
function decorate(db, items) {
  const totals = {};
  list(db).forEach(p => { if (p && p.userId) totals[p.userId] = (totals[p.userId] || 0) + (Number(p.amount) || 1); });
  return items.map(it => Object.assign({}, it, { ownerPoints: totals[it.owner] || 0 }));
}

module.exports = async function (route, req, res, db, h) {
  const { json, user } = h;
  if (route === '/api/points/me' && req.method === 'GET') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    json(res, 200, { points: pointsFor(db, user.id), returns: returnsFor(db, user.id).sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, 20) });
    return true;
  }
  const m = route.match(/^\/api\/points\/([^/]+)$/);
  if (m && req.method === 'GET') {
    const target = (db.users || []).find(u => u.id === m[1]);
    if (!target) { json(res, 404, { error: 'User not found' }); return true; }
    json(res, 200, { userId: target.id, name: target.name, points: pointsFor(db, target.id), returns: returnsFor(db, target.id).length });
    return true;
  }
  return false;
};

module.exports.award = award;
module.exports.decorate = decorate;
module.exports.pointsFor = pointsFor;
module.exports.returnsFor = returnsFor;
