// server/locations.js : the campus location tree, in one editable file.
// A report says where it was found in three steps: building -> floor -> place.
// Everything the form offers comes from here, so adding a real room later is an
// edit to this file and nothing else. The map's building ids are the same ids used
// in server/places.js, so a report still lands on the right pin.
//
// Structure he gave: Engineering, Sports and Theology each have a ground floor and
// first/second/third floors with the cafeteria and the other rooms inside; the
// yemekhane block has a ground floor, a first and a second floor, and the third
// floor of that block is the library. The library is therefore a place on floor 3
// of the yemekhane block, not a separate building.

// Every place type a floor can offer. `library` exists so the yemekhane block's
// third floor can name it.
const PLACES = [
  { id: 'cafeteria', en: 'Cafeteria / canteen', tr: 'Kafeterya / kantin' },
  { id: 'classroom', en: 'Classroom', tr: 'Derslik' },
  { id: 'library', en: 'Library', tr: 'Kütüphane' },
  { id: 'study', en: 'Study area', tr: 'Çalışma alanı' },
  { id: 'lab', en: 'Laboratory', tr: 'Laboratuvar' },
  { id: 'office', en: 'Office', tr: 'Ofis' },
  { id: 'teachers', en: "Teachers' room", tr: 'Öğretmenler odası' },
  { id: 'stairs', en: 'Stairs', tr: 'Merdiven' },
  { id: 'entrance', en: 'Entrance', tr: 'Giriş' },
  { id: 'bathroom', en: 'Bathroom', tr: 'Tuvalet' },
  { id: 'corridor', en: 'Corridor', tr: 'Koridor' },
  { id: 'carpark', en: 'Car park', tr: 'Otopark' },
  { id: 'other', en: 'Other', tr: 'Diğer' }
];

const ALL = PLACES.map(p => p.id);
const FLOOR_PLACES = ['cafeteria', 'classroom', 'lab', 'office', 'teachers', 'stairs', 'entrance', 'bathroom', 'corridor', 'other'];

function floor(id, en, tr, places) {
  return { id: id, en: en, tr: tr, places: places || FLOOR_PLACES };
}

// Buildings with the floors and places known so far. A building not listed here
// falls back to the plain ground/1/2/3 list below, never to invented rooms.
const BUILDINGS = {
  muhendislik: [
    floor('ground', 'Ground floor', 'Zemin kat'),
    floor('1', 'Floor 1', '1. kat'),
    floor('2', 'Floor 2', '2. kat'),
    floor('3', 'Floor 3', '3. kat')
  ],
  spor: [
    floor('ground', 'Ground floor', 'Zemin kat'),
    floor('1', 'Floor 1', '1. kat'),
    floor('2', 'Floor 2', '2. kat'),
    floor('3', 'Floor 3', '3. kat')
  ],
  ilahiyat: [
    floor('ground', 'Ground floor', 'Zemin kat'),
    floor('1', 'Floor 1', '1. kat'),
    floor('2', 'Floor 2', '2. kat'),
    floor('3', 'Floor 3', '3. kat')
  ],
  // The yemekhane block: ground, 1 and 2 are the dining hall and its rooms; the
  // third floor is the library.
  yemekhane: [
    floor('ground', 'Ground floor', 'Zemin kat', ['cafeteria', 'entrance', 'bathroom', 'stairs', 'other']),
    floor('1', 'Floor 1', '1. kat', ['cafeteria', 'bathroom', 'stairs', 'corridor', 'other']),
    floor('2', 'Floor 2', '2. kat', ['study', 'bathroom', 'stairs', 'corridor', 'office', 'other']),
    floor('3', 'Floor 3', '3. kat', ['library', 'study', 'bathroom', 'stairs', 'corridor', 'other'])
  ]
};

// Used for a building whose real floors are not known yet.
const DEFAULT_FLOORS = [
  floor('ground', 'Ground floor', 'Zemin kat', ALL),
  floor('1', 'Floor 1', '1. kat', ALL),
  floor('2', 'Floor 2', '2. kat', ALL),
  floor('3', 'Floor 3', '3. kat', ALL)
];

function floorsFor(buildingId) {
  const rows = BUILDINGS[buildingId] || DEFAULT_FLOORS;
  return rows.map(f => ({ id: f.id, en: f.en, tr: f.tr, places: f.places.slice() }));
}

function placesFor(buildingId, floorId) {
  const f = floorsFor(buildingId).filter(x => x.id === floorId)[0];
  const ids = f ? f.places : ALL;
  return PLACES.filter(p => ids.indexOf(p.id) !== -1).map(p => ({ id: p.id, en: p.en, tr: p.tr }));
}

// A stored floor is an id from the list above; an old report may carry a number
// typed by hand, which is matched back to the same list.
function floorId(value) {
  const v = String(value == null ? '' : value).trim().toLowerCase();
  if (!v) return '';
  const all = DEFAULT_FLOORS.concat([].concat.apply([], Object.keys(BUILDINGS).map(k => BUILDINGS[k])));
  for (const f of all) {
    if (f.id === v || String(f.en).toLowerCase() === v || String(f.tr).toLowerCase() === v) return f.id;
  }
  if (/^\d+$/.test(v)) return v === '0' ? 'ground' : v;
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
    floors: floorsFor(p.id).map(f => ({ id: f.id, en: f.en, tr: f.tr, places: f.places.slice() }))
  }));
  return { places: PLACES, defaultFloors: DEFAULT_FLOORS.map(f => ({ id: f.id, en: f.en, tr: f.tr, places: f.places.slice() })), buildings: rows };
}

module.exports = { PLACES, DEFAULT_FLOORS, BUILDINGS, floorsFor, placesFor, floorId, placeId, label, list };
