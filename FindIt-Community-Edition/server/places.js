// server/places.js : the real Hitit University places a report can point at.
// Coordinates come from the university's own addresses on the map, so the campus
// map shows where an item was actually lost or found. A report stores the place
// id, the floor, the room and the coordinates; the coordinates are always taken
// from this list, never from the browser.
const PLACES = [
  { id: 'muhendislik', en: 'Engineering Faculty', tr: 'Mühendislik Fakültesi', area: 'north', lat: 40.570267, lng: 34.982263 },
  { id: 'rektorluk', en: 'Rectorate · North Campus', tr: 'Rektörlük · Kuzey Kampüs', area: 'north', lat: 40.570898, lng: 34.981061 },
  { id: 'ilahiyat', en: 'Theology Faculty', tr: 'İlahiyat Fakültesi', area: 'north', lat: 40.573158, lng: 34.984589 },
  { id: 'spor', en: 'Sports Sciences Faculty', tr: 'Spor Bilimleri Fakültesi', area: 'north', lat: 40.568841, lng: 34.981657 },
  { id: 'tip', en: 'Medical Faculty', tr: 'Tıp Fakültesi', area: 'city', lat: 40.566785, lng: 34.933109 },
  { id: 'fenedebiyat', en: 'Arts & Sciences Faculty', tr: 'Fen-Edebiyat Fakültesi', area: 'city', lat: 40.566783, lng: 34.933538 },
  { id: 'saglik', en: 'Health Sciences Faculty', tr: 'Sağlık Bilimleri Fakültesi', area: 'city', lat: 40.557262, lng: 34.971132 },
  { id: 'guzelsanatlar', en: 'Fine Arts Faculty', tr: 'Güzel Sanatlar Fakültesi', area: 'city', lat: 40.557676, lng: 34.96875 },
  { id: 'myo', en: 'Vocational School', tr: 'Meslek Yüksekokulu', area: 'city', lat: 40.557687, lng: 34.9697 },
  { id: 'iibf', en: 'Economics & Administrative Sciences', tr: 'İktisadi ve İdari Bilimler Fakültesi', area: 'city', lat: 40.531128, lng: 34.898149 },
  { id: 'hastane', en: 'Erol Olçok Hospital', tr: 'Erol Olçok Eğitim ve Araştırma Hastanesi', area: 'city', lat: 40.533033, lng: 34.926473 }
];

// Old reports carry a written place. These are the words that identify one.
const ALIASES = [
  { id: 'muhendislik', words: ['mühendislik', 'muhendislik', 'engineering', 'computer lab', 'bilgisayar'] },
  { id: 'rektorluk', words: ['rektörlük', 'rektorluk', 'kuzey kampüs', 'kuzey kampus', 'north campus', 'main library', 'merkez kütüphane', 'kütüphane', 'kutuphane', 'student center', 'campus cafe', 'yemekhane', 'bus stop'] },
  { id: 'ilahiyat', words: ['ilahiyat'] },
  { id: 'spor', words: ['spor bilimleri', 'spor'] },
  { id: 'tip', words: ['tıp fakültesi', 'tip fakultesi', 'medical faculty', 'hastane'] },
  { id: 'fenedebiyat', words: ['fen edebiyat', 'fen-edebiyat', 'arts & sciences'] },
  { id: 'saglik', words: ['sağlık bilimleri', 'saglik bilimleri'] },
  { id: 'guzelsanatlar', words: ['güzel sanatlar', 'guzel sanatlar'] },
  { id: 'myo', words: ['meslek yüksekokulu', 'vocational'] },
  { id: 'iibf', words: ['iktisadi', 'iibf', 'economics'] },
  { id: 'hastane', words: ['erol olçok', 'erol olcok', 'araştırma hastanesi'] }
];

const byId = new Map(PLACES.map(p => [p.id, p]));

function list() {
  return PLACES.map(p => ({ id: p.id, en: p.en, tr: p.tr, area: p.area, lat: p.lat, lng: p.lng }));
}

function get(id) {
  return byId.get(String(id || '')) || null;
}

// The place id written into a report's location text, if one is recognisable.
function guess(text) {
  const value = String(text || '').toLowerCase();
  if (!value) return null;
  for (const row of ALIASES) {
    for (const w of row.words) if (value.indexOf(w) !== -1) return row.id;
  }
  return null;
}

function clean(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

// Place, floor and room written on a report, with the coordinates of the place.
function attach(item, buildingId, floor, room) {
  const place = get(buildingId);
  item.floor = clean(floor, 12);
  item.room = clean(room, 24);
  if (place) {
    item.building = place.id;
    item.lat = place.lat;
    item.lng = place.lng;
  } else {
    delete item.building;
    delete item.lat;
    delete item.lng;
  }
  return item;
}

// Old reports get coordinates when their written place names a known building.
// It only ever adds, so it is safe to run on every start.
function migrate(db) {
  let n = 0;
  for (const it of db.items || []) {
    if (it.lat && it.lng) continue;
    const id = it.building || guess(it.location);
    const place = get(id);
    if (!place) continue;
    it.building = place.id;
    it.lat = place.lat;
    it.lng = place.lng;
    n++;
  }
  return n;
}

module.exports = async function (route, req, res, db, h) {
  if (route === '/api/places' && req.method === 'GET') {
    h.json(res, 200, { places: list() });
    return true;
  }
  return false;
};

module.exports.list = list;
module.exports.get = get;
module.exports.guess = guess;
module.exports.attach = attach;
module.exports.migrate = migrate;
module.exports.PLACES = PLACES;
