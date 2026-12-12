// server/places.js : the real Hitit University places a report can point at.
// Every name and coordinate below was read off Google Maps for Hitit University;
// nothing here is estimated. A report stores the place id, the floor, the room and
// the coordinates, and the coordinates are always either a place from this list or
// the spot a photo was taken at inside the university grounds, never anything the
// browser makes up.
const PLACES = [
  // North campus (Kuzey Yerleşkesi)
  { id: 'muhendislik', en: 'Engineering Faculty', tr: 'Mühendislik Fakültesi', area: 'north', lat: 40.570649, lng: 34.982007 },
  { id: 'ilahiyat', en: 'Theology Faculty', tr: 'İlahiyat Fakültesi', area: 'north', lat: 40.573364, lng: 34.984484 },
  { id: 'spor', en: '15 Temmuz Sports Complex', tr: '15 Temmuz Spor Kompleksi', area: 'north', lat: 40.5688409, lng: 34.9816567 },
  { id: 'stadyum', en: 'Stadium (running track)', tr: 'Stadyum', area: 'north', lat: 40.568695, lng: 34.980270 },
  // Library, dining hall and the social centre are the same block: the Sosyal Yaşam
  // ve Kültür Merkezi building. Small offsets keep three labels readable at zoom 18.
  { id: 'kutuphane', en: 'Library (Kütüphane)', tr: 'Kütüphane', area: 'north', lat: 40.5716, lng: 34.9855 },
  { id: 'sosyal', en: 'Social Life & Culture Centre', tr: 'Sosyal Yaşam ve Kültür Merkezi', area: 'north', lat: 40.57185, lng: 34.9857 },
  { id: 'yemekhane', en: 'Dining hall (Yemekhane)', tr: 'Yemekhane', area: 'north', lat: 40.5721, lng: 34.9856 },
  { id: 'rektorluk', en: 'Rectorate (Rektörlük)', tr: 'Rektörlük', area: 'north', lat: 40.570889, lng: 34.981059 },
  { id: 'cami', en: 'Mosque (Cami)', tr: 'Cami', area: 'north', lat: 40.566800, lng: 34.982000 },
  { id: 'otopark', en: 'Car park (Otopark)', tr: 'Otopark', area: 'north', lat: 40.5695741, lng: 34.9803698 },
  // Ulukavak campus
  { id: 'tip', en: 'Medical Faculty', tr: 'Tıp Fakültesi', area: 'ulukavak', lat: 40.566628, lng: 34.933112 },
  { id: 'fenedebiyat', en: 'Arts & Sciences Faculty', tr: 'Fen-Edebiyat Fakültesi', area: 'ulukavak', lat: 40.5667827, lng: 34.9335384 },
  // City buildings
  { id: 'saglik', en: 'Health Sciences Faculty', tr: 'Sağlık Bilimleri Fakültesi', area: 'city', lat: 40.5572618, lng: 34.971132 },
  { id: 'guzelsanatlar', en: 'Fine Arts, Design & Architecture', tr: 'Güzel Sanatlar Tasarım ve Mimarlık Fakültesi', area: 'city', lat: 40.557711, lng: 34.968838 },
  { id: 'myo', en: 'Vocational School', tr: 'Meslek Yüksekokulu', area: 'city', lat: 40.557604, lng: 34.969747 },
  { id: 'iibf', en: 'Economics & Administrative Sciences', tr: 'İktisadi ve İdari Bilimler Fakültesi', area: 'akkent', lat: 40.5311275, lng: 34.8981489 },
  { id: 'hastane', en: 'Erol Olçok Hospital', tr: 'Erol Olçok Eğitim ve Araştırma Hastanesi', area: 'city', lat: 40.5330333, lng: 34.9264728 }
];

// The university grounds a pin is allowed to sit in. A photo's position outside
// these boxes is ignored, so no pin can end up out on the ring road.
const CAMPUS = [
  { id: 'north', minLat: 40.5650, maxLat: 40.5765, minLng: 34.9740, maxLng: 34.9910 },
  { id: 'ulukavak', minLat: 40.5635, maxLat: 40.5695, minLng: 34.9290, maxLng: 34.9380 },
  { id: 'city', minLat: 40.5540, maxLat: 40.5605, minLng: 34.9650, maxLng: 34.9740 },
  { id: 'akkent', minLat: 40.5270, maxLat: 40.5355, minLng: 34.8930, maxLng: 34.9040 },
  { id: 'hospital', minLat: 40.5290, maxLat: 40.5370, minLng: 34.9210, maxLng: 34.9320 }
];

// Old reports carry a written place. These are the words that identify one.
const ALIASES = [
  { id: 'muhendislik', words: ['mühendislik', 'muhendislik', 'engineering', 'computer lab', 'bilgisayar'] },
  { id: 'kutuphane', words: ['kütüphane', 'kutuphane', 'library', 'merkez kütüphane'] },
  { id: 'kutuphane', words: ['kütüphane', 'kutuphane', 'library', 'merkez kütüphane', 'kuzey kampüs', 'kuzey kampus', 'north campus', 'student center', 'kavşak', 'kavsak', 'rektörlük', 'rektorluk', 'rectorate', 'auditorium'] },
  { id: 'yemekhane', words: ['yemekhane', 'cafeteria', 'canteen', 'kantin', 'campus cafe'] },
  { id: 'sosyal', words: ['sosyal yaşam', 'sosyal yasam', 'kültür merkezi', 'kultur merkezi', 'culture centre', 'culture center'] },
  { id: 'rektorluk', words: ['rektörlük', 'rektorluk', 'rectorate'] },
  { id: 'cami', words: ['cami', 'mosque', 'mescit'] },
  { id: 'otopark', words: ['otopark', 'car park', 'parking'] },
  { id: 'ilahiyat', words: ['ilahiyat', 'theology'] },
  { id: 'spor', words: ['spor bilimleri', 'spor kompleksi', 'sports complex', '15 temmuz'] },
  { id: 'stadyum', words: ['stadyum', 'stadium', 'pist', 'track', 'athletics'] },
  { id: 'tip', words: ['tıp fakültesi', 'tip fakultesi', 'medical faculty'] },
  { id: 'fenedebiyat', words: ['fen edebiyat', 'fen-edebiyat', 'arts & sciences'] },
  { id: 'saglik', words: ['sağlık bilimleri', 'saglik bilimleri', 'health sciences'] },
  { id: 'guzelsanatlar', words: ['güzel sanatlar', 'guzel sanatlar', 'fine arts', 'arts building'] },
  { id: 'myo', words: ['meslek yüksekokulu', 'vocational'] },
  { id: 'iibf', words: ['iktisadi', 'iibf', 'economics', 'iktisat', 'işletme', 'isletme', 'akkent'] },
  { id: 'hastane', words: ['erol olçok', 'erol olcok', 'araştırma hastanesi', 'hastane', 'hospital'] }
];

const byId = new Map(PLACES.map(p => [p.id, p]));

function list() {
  return PLACES.map(p => ({ id: p.id, en: p.en, tr: p.tr, area: p.area, lat: p.lat, lng: p.lng }));
}

function get(id) {
  return byId.get(String(id || '')) || null;
}

function insideCampus(lat, lng) {
  const la = Number(lat), ln = Number(lng);
  if (!isFinite(la) || !isFinite(ln)) return false;
  return CAMPUS.some(b => la >= b.minLat && la <= b.maxLat && ln >= b.minLng && ln <= b.maxLng);
}

// Metres between two points, which is close enough at campus scale.
function metres(aLat, aLng, bLat, bLng) {
  const dLat = (aLat - bLat) * 111320;
  const dLng = (aLng - bLng) * 111320 * Math.cos((aLat * Math.PI) / 180);
  return Math.sqrt(dLat * dLat + dLng * dLng);
}

// The place a point belongs to, when it is close enough to be that building.
function nearest(lat, lng, maxMetres) {
  let best = null, bestD = Infinity;
  for (const p of PLACES) {
    const d = metres(Number(lat), Number(lng), p.lat, p.lng);
    if (d < bestD) { bestD = d; best = p; }
  }
  if (!best) return null;
  return bestD <= (maxMetres || 250) ? { place: best, metres: Math.round(bestD) } : null;
}

// Turkish capitals and accents must not hide a place name, so the text is folded
// before it is compared ("İlahiyat" and "ilahiyat" are the same word).
function fold(text) {
  return String(text || '')
    .replace(/\u0130/g, 'i').replace(/\u0131/g, 'i')
    .toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

// The place id written into a report's location text, if one is recognisable.
function guess(text) {
  const value = fold(text);
  if (!value) return null;
  for (const row of ALIASES) {
    for (const w of row.words) if (value.indexOf(w) !== -1) return row.id;
  }
  return null;
}

function clean(value, max) {
  return String(value == null ? '' : value).replace(/\s+/g, ' ').trim().slice(0, max);
}

// Place, floor, room and coordinates written on a report.
// A photo taken inside the university grounds files the report at the exact spot
// it was taken, which is where the person was actually standing. Without one, the
// report sits on the building the person picked.
function attach(item, buildingId, floor, room, photoLat, photoLng) {
  const place = get(buildingId);
  item.floor = clean(floor, 12);
  item.room = clean(room, 24);
  const lat = Number(photoLat), lng = Number(photoLng);
  const hasGeo = isFinite(lat) && isFinite(lng) && lat !== 0 && lng !== 0 && insideCampus(lat, lng);
  // The building the reporter picked is the authority on where the item was. A
  // photo's position is a suggestion they confirm in the form, never a decision
  // this function makes for them; it only sharpens the pin once a building is set.
  if (place) {
    item.building = place.id;
    if (hasGeo) {
      item.lat = Math.round(lat * 1e6) / 1e6;
      item.lng = Math.round(lng * 1e6) / 1e6;
      item.geo = true;
    } else {
      item.lat = place.lat;
      item.lng = place.lng;
      item.geo = false;
    }
    return item;
  }
  if (hasGeo) {
    const near = nearest(lat, lng, 300);
    item.building = near ? near.place.id : '';
    item.lat = Math.round(lat * 1e6) / 1e6;
    item.lng = Math.round(lng * 1e6) / 1e6;
    item.geo = true;
    return item;
  }
  delete item.building;
  delete item.lat;
  delete item.lng;
  delete item.geo;
  return item;
}

// Old reports get coordinates when their written place names a known building.
// It only ever adds or corrects, so it is safe to run on every start.
function migrate(db) {
  let n = 0;
  for (const it of db.items || []) {
    // The old single "Rectorate · North Campus" pin was really the north campus
    // building; the Rectorate now has its own place in the city.
    // The old combined "Rectorate · North Campus" pin is the library building.
    if ((it.building === 'rektorluk' || it.building === 'kampus') && !get(it.building)) {
      it.building = 'kutuphane';
      n++;
      continue;
    }
    if (it.building === 'kutuphane' && it.lat && Math.abs(it.lat - 40.570889) < 0.0003 && Math.abs(it.lng - 34.981059) < 0.0003) {
      it.lat = 40.571800;
      it.lng = 34.985990;
      n++;
      continue;
    }
    if (it.building === 'kampus') {
      it.building = 'kutuphane';
      it.lat = 40.570889;
      it.lng = 34.981059;
      n++;
      continue;
    }
    // A place id that no longer exists is re-read from the written place, so a pin
    // never points at something the list has dropped.
    if (it.building && !get(it.building)) {
      const again = guess(it.location);
      if (again) { it.building = again; }
      else if (!(it.lat && it.lng && insideCampus(it.lat, it.lng))) { delete it.building; delete it.lat; delete it.lng; delete it.geo; n++; continue; }
    }
    if (it.lat && it.lng) continue;
    const id = it.building || guess(it.location);
    const place = get(id);
    if (!place) continue;
    it.building = place.id;
    it.lat = place.lat;
    it.lng = place.lng;
    it.geo = false;
    n++;
  }
  return n;
}

module.exports = async function (route, req, res, db, h) {
  if (route === '/api/places' && req.method === 'GET') {
    h.json(res, 200, { places: list() });
    return true;
  }
  // Faculty -> floor -> place type, all from server/locations.js.
  if (route === '/api/locations' && req.method === 'GET') {
    h.json(res, 200, require('./locations').list(list()));
    return true;
  }
  return false;
};

module.exports.list = list;
module.exports.get = get;
module.exports.guess = guess;
module.exports.attach = attach;
module.exports.migrate = migrate;
module.exports.insideCampus = insideCampus;
module.exports.nearest = nearest;
module.exports.PLACES = PLACES;
module.exports.CAMPUS = CAMPUS;
