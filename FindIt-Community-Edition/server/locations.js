// server/locations.js : the campus location tree, in one editable file.
// A report says where it was found in three steps: building -> floor -> place.
// Every list below is the real layout of that building, as he described it; there
// is no shared template, because no two buildings are the same. A building with no
// entry here offers no floor and no place at all - only the optional details box -
// rather than an invented list. Adding a building later is a small edit to this file.
//
// Floor numbering follows his wording: "ground floor" and "first floor" are Floor 1,
// so Engineering Floor 1 is the entrance level with the cafeteria.

// Every place that can appear anywhere on campus.
const PLACES = [
  { id: 'cafeteria', en: 'Cafeteria / canteen', tr: 'Kafeterya / kantin' },
  { id: 'dininghall', en: 'Dining hall', tr: 'Yemekhane' },
  { id: 'games', en: 'Games area (chess etc.)', tr: 'Oyun alanı (satranç vb.)' },
  { id: 'amphitheatre', en: 'Lecture hall (amphitheatre)', tr: 'Amfi' },
  { id: 'classroom', en: 'Classroom', tr: 'Derslik' },
  { id: 'teachers', en: "Teachers' rooms", tr: 'Öğretim görevlileri odaları' },
  { id: 'admin', en: 'Administrative offices', tr: 'İdari ofisler' },
  { id: 'library', en: 'Library', tr: 'Kütüphane' },
  { id: 'study', en: 'Study area', tr: 'Çalışma alanı' },
  { id: 'lab', en: 'Laboratory', tr: 'Laboratuvar' },
  { id: 'stairs', en: 'Stairs', tr: 'Merdiven' },
  { id: 'entrance', en: 'Entrance', tr: 'Giriş' },
  { id: 'bathroom', en: 'Bathroom', tr: 'Tuvalet' },
  { id: 'corridor', en: 'Corridor', tr: 'Koridor' },
  { id: 'carpark', en: 'Car park', tr: 'Otopark' },
  { id: 'other', en: 'Other', tr: 'Diğer' }
];

// One entry per building on the map. `floors` is that building's real floors, each
// with only the places that actually exist on it.
const BUILDINGS = {
  muhendislik: [
    { id: '1', en: 'Floor 1 (ground)', tr: '1. kat (zemin)', places: ['cafeteria', 'teachers', 'admin'] },
    { id: '2', en: 'Floor 2', tr: '2. kat', places: ['amphitheatre', 'classroom'] },
    { id: '3', en: 'Floor 3', tr: '3. kat', places: ['amphitheatre', 'classroom'] },
    // The part of the building that is only teachers' rooms and administrative
    // offices. It is inside the same building on the map, so it is a block you
    // pick instead of a floor.
    { id: 'blok', en: 'Teachers / administrative block', tr: 'Hocalar ve idari blok', places: ['teachers', 'admin'] }
  ],
  ilahiyat: [
    { id: '1', en: 'Floor 1 (ground)', tr: '1. kat (zemin)', places: ['cafeteria'] },
    { id: '2', en: 'Floor 2', tr: '2. kat', places: ['amphitheatre', 'classroom'] },
    { id: '3', en: 'Floor 3', tr: '3. kat', places: ['amphitheatre', 'classroom'] }
  ],
  // The dining hall block: floor 1 is split in two, floor 2 is all dining hall,
  // and floor 3 is the library.
  yemekhane: [
    { id: '1', en: 'Floor 1 (ground)', tr: '1. kat (zemin)', places: ['dininghall', 'games'] },
    { id: '2', en: 'Floor 2', tr: '2. kat', places: ['dininghall'] },
    { id: '3', en: 'Floor 3', tr: '3. kat', places: ['library'] }
  ]
  // Rectorate, Sports, and the rest have no layout yet. They get no floor and no
  // place list until he gives one.
};

// A building the form has never heard of is offered exactly as it is: the building
// itself, then the details box.
const DEFAULT_FLOORS = [];

function floorsFor(buildingId) {
  return (BUILDINGS[buildingId] || DEFAULT_FLOORS).map(f => ({
    id: f.id, en: f.en, tr: f.tr, places: f.places.slice()
  }));
}

function placesFor(buildingId, floorId) {
  const f = floorsFor(buildingId).filter(x => x.id === floorId)[0];
  if (!f) return [];
  return PLACES.filter(p => f.places.indexOf(p.id) !== -1).map(p => ({ id: p.id, en: p.en, tr: p.tr }));
}

// Every floor and every place that some building actually has, for the filters.
function allFloors() {
  const seen = {}, out = [];
  Object.keys(BUILDINGS).forEach(k => BUILDINGS[k].forEach(f => {
    if (seen[f.id]) return;
    seen[f.id] = 1;
    out.push({ id: f.id, en: f.en, tr: f.tr });
  }));
  return out;
}
function allPlaces() {
  const seen = {};
  Object.keys(BUILDINGS).forEach(k => BUILDINGS[k].forEach(f => f.places.forEach(p => { seen[p] = 1; })));
  return PLACES.filter(p => seen[p.id]);
}

// A stored floor is an id from the list above; an old report may carry a number
// typed by hand, which is matched back to the same list.
function floorId(value) {
  const v = String(value == null ? '' : value).trim().toLowerCase();
  if (!v) return '';
  for (const f of allFloors()) {
    if (f.id === v || String(f.en).toLowerCase() === v || String(f.tr).toLowerCase() === v) return f.id;
  }
  if (/^\d+$/.test(v)) return v === '0' ? '1' : v;
  if (v.indexOf('blok') === 0 || v.indexOf('block') === 0) return 'blok';
  return v.slice(0, 12);
}

function placeId(value) {
  const v = String(value == null ? '' : value).trim().toLowerCase();
  return PLACES.some(p => p.id === v) ? v : (v ? 'other' : '');
}

function label(rows, id, lang) {
  const row = rows.filter(x => x.id === id)[0];
  return row ? (lang === 'tr' ? row.tr : row.en) : '';
}

function list(places) {
  const rows = (places || []).map(p => ({
    id: p.id, en: p.en, tr: p.tr,
    floors: floorsFor(p.id)
  }));
  return { places: allPlaces(), floors: allFloors(), buildings: rows };
}

module.exports = { PLACES, BUILDINGS, floorsFor, placesFor, allFloors, allPlaces, floorId, placeId, label, list };
