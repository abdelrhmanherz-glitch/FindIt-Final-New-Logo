// server/savedSearches.js : saved searches with alerts.
// A student saves a search (item name, colour, place, category). When a new ad
// is published that matches it, the owner gets an in-site notification and one
// email, using the same notification list and Brevo sender as the match alerts.
const { sendMail } = require('./alerts');

const SITE = 'https://findit-vlhu.onrender.com';
const MAX_PER_USER = 10;
const CATEGORIES = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];
// A hit needs 50 points. The item name alone is enough; without it, colour,
// place and category together are enough.
const HIT_THRESHOLD = 50;

// Lowercase, fold Turkish letters, keep letters and digits only.
function norm(value) {
  return String(value || '')
    .toLocaleLowerCase('tr')
    .replace(/ı/g, 'i').replace(/ş/g, 's').replace(/ğ/g, 'g')
    .replace(/ü/g, 'u').replace(/ö/g, 'o').replace(/ç/g, 'c')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

// How well one saved search fits one ad, and which parts matched.
function scoreSearch(search, item) {
  const text = norm((item.title || '') + ' ' + (item.description || ''));
  const name = norm(search.name);
  const colour = norm(search.colour);
  const place = norm(search.place);
  const parts = [];
  let score = 0;
  if (name) {
    if (text.includes(name)) {
      score += 50;
      parts.push('name');
    } else {
      const words = name.split(' ').filter(Boolean);
      if (words.length > 1 && words.every(w => text.includes(w))) {
        score += 30;
        parts.push('name');
      }
    }
  }
  if (colour && text.includes(colour)) {
    score += 20;
    parts.push('colour');
  }
  if (place && norm(item.location).includes(place)) {
    score += 20;
    parts.push('place');
  }
  if (search.category && search.category === item.category) {
    score += 10;
    parts.push('category');
  }
  return { score, parts };
}

function describe(search) {
  return [search.name, search.colour, search.place, search.category].filter(Boolean).join(' · ');
}

function accountEmail(db, userId) {
  const u = (db.users || []).find(x => x.id === userId);
  return u && u.email ? u.email : '';
}

// One notification for one user, in both site languages.
function push(db, crypto, note) {
  db.notifications = db.notifications || [];
  db.notifications.unshift(Object.assign({ id: crypto.randomUUID(), date: new Date().toISOString(), read: false }, note));
  db.notifications = db.notifications.slice(0, 500);
}

// Called after an ad is created. Never throws: a saved search must not break publishing.
async function afterItemSaved(db, save, crypto, activity, item) {
  try {
    if (!item || item.status !== 'open') return;
    const searches = (db.savedSearches || []).filter(s => s.userId !== item.owner);
    if (!searches.length) return;
    db.savedHits = db.savedHits || {};
    for (const search of searches) {
      const key = search.id + '|' + item.id;
      if (db.savedHits[key]) continue;
      const { score } = scoreSearch(search, item);
      if (score < HIT_THRESHOLD) continue;
      db.savedHits[key] = new Date().toISOString();
      const label = describe(search);
      push(db, crypto, {
        userId: search.userId,
        kind: 'saved-search',
        itemId: item.id,
        searchId: search.id,
        en: {
          title: 'A new ad matches your saved search',
          body: '"' + item.title + '" at ' + item.location + ' matches ' + label + '.'
        },
        tr: {
          title: 'Kayıtlı aramanıza uyan yeni bir ilan var',
          body: '"' + item.title + '" (' + item.location + ') ilanı, ' + label + ' aramanıza uyuyor.'
        }
      });
      const mail = await sendMail(
        accountEmail(db, search.userId),
        'FindIt: new ad for your saved search "' + (search.name || label) + '"',
        'A new ad matches your saved search.\n\nAd: ' + item.title + ' — ' + item.location + ' (' + item.category + ', ' + item.type + ')\nSaved search: ' + label + '\n\nOpen FindIt: ' + SITE + '\n\nYou get this email because you saved this search on FindIt. Delete the saved search in the app to stop these emails.'
      );
      if (activity) activity(db, null, 'Saved search alert', item.title + ' → ' + label + ' ' + (mail.ok ? 'email sent' : 'email ' + mail.reason));
      save(db);
    }
  } catch (e) {
    console.error('saved search alerts failed', e && e.message);
  }
}

function clean(value, max) {
  return String(value || '').trim().replace(/\s+/g, ' ').slice(0, max);
}

// Routes: list, create and delete the signed-in user's saved searches.
module.exports = async function (route, req, res, db, h) {
  const { json, save, user, body, crypto, activity } = h;

  if (route === '/api/saved-searches' && req.method === 'GET') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const mine = (db.savedSearches || []).filter(s => s.userId === user.id);
    json(res, 200, { searches: mine, max: MAX_PER_USER });
    return true;
  }

  if (route === '/api/saved-searches' && req.method === 'POST') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const b = await body(req);
    const name = clean(b.name, 60);
    const colour = clean(b.colour, 30);
    const place = clean(b.place, 60);
    const category = CATEGORIES.includes(b.category) ? b.category : '';
    if (!name && !colour && !place && !category) {
      json(res, 400, { error: 'Add an item name, a colour, a place or a category', error_tr: 'Bir eşya adı, renk, konum veya kategori ekleyin' });
      return true;
    }
    db.savedSearches = db.savedSearches || [];
    const mine = db.savedSearches.filter(s => s.userId === user.id);
    if (mine.length >= MAX_PER_USER) {
      json(res, 400, { error: 'You can save up to ' + MAX_PER_USER + ' searches. Delete one first.', error_tr: 'En fazla ' + MAX_PER_USER + ' arama kaydedebilirsiniz. Önce birini silin.' });
      return true;
    }
    const duplicate = mine.find(s => norm(s.name) === norm(name) && norm(s.colour) === norm(colour) && norm(s.place) === norm(place) && (s.category || '') === category);
    if (duplicate) {
      json(res, 400, { error: 'You already saved this search', error_tr: 'Bu aramayı zaten kaydettiniz' });
      return true;
    }
    const search = {
      id: crypto.randomUUID(),
      userId: user.id,
      name, colour, place, category,
      createdAt: new Date().toISOString()
    };
    db.savedSearches.push(search);
    if (activity) activity(db, user, 'Saved search', describe(search) || 'New saved search');
    save(db);
    json(res, 201, search);
    return true;
  }

  const del = route.match(/^\/api\/saved-searches\/([^/]+)$/);
  if (del && req.method === 'DELETE') {
    if (!user) { json(res, 401, { error: 'Please sign in' }); return true; }
    const found = (db.savedSearches || []).find(s => s.id === del[1]);
    if (!found) { json(res, 404, { error: 'Saved search not found' }); return true; }
    if (found.userId !== user.id && user.role !== 'admin') { json(res, 403, { error: 'Not authorized' }); return true; }
    db.savedSearches = db.savedSearches.filter(s => s.id !== found.id);
    if (activity) activity(db, user, 'Deleted saved search', describe(found));
    save(db);
    json(res, 200, { ok: true });
    return true;
  }

  return false;
};

module.exports.afterItemSaved = afterItemSaved;
module.exports.scoreSearch = scoreSearch;
module.exports.MAX_PER_USER = MAX_PER_USER;
