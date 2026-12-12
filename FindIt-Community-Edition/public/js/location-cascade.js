// public/js/location-cascade.js : where was it found, asked in three steps.
// Building -> floor -> place, all of it from /api/locations (server/locations.js),
// plus one short optional details box for anything the list does not cover.
// Nothing here invents a place: every option comes from the server's tree.
(function () {
  var LOC = null, loading = null;
  var pick = { building: 'all', floor: 'all', place: 'all' };

  function lang() { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; }
  function tx(en, tr) { return lang() === 'tr' ? tr : en; }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }

  function load(cb) {
    if (LOC) return cb(LOC);
    if (loading) { loading.push(cb); return; }
    loading = [cb];
    fetch('/api/locations').then(function (r) { return r.json(); }).then(function (d) {
      LOC = d || { places: [], floors: [], buildings: [] };
      var q = loading; loading = null; q.forEach(function (f) { f(LOC); });
    }).catch(function () { var q = loading; loading = null; (q || []).forEach(function (f) { f(null); }); });
  }

  function buildingRow(id) { return (LOC.buildings || []).filter(function (b) { return b.id === id; })[0] || null; }
  function floorsFor(id) {
    var row = buildingRow(id);
    return row && row.floors ? row.floors : [];
  }
  function placesFor(buildingId, floorId) {
    var f = floorsFor(buildingId).filter(function (x) { return x.id === floorId; })[0];
    var ids = f ? f.places : (LOC.places || []).map(function (p) { return p.id; });
    return (LOC.places || []).filter(function (p) { return ids.indexOf(p.id) !== -1; });
  }
  function floorName(id) {
    var all = (LOC.floors || []).concat([].concat.apply([], (LOC.buildings || []).map(function (b) { return b.floors || []; })));
    var f = all.filter(function (x) { return x.id === id; })[0];
    return f ? (lang() === 'tr' ? f.tr : f.en) : '';
  }
  function placeName(id) {
    var p = (LOC.places || []).filter(function (x) { return x.id === id; })[0];
    return p ? (lang() === 'tr' ? p.tr : p.en) : '';
  }

  // --- the report form -----------------------------------------------------------
  function buildForm() {
    var form = document.getElementById('reportForm');
    if (!form || form.dataset.loc === '1' || !LOC) return;
    var building = form.querySelector('select[name=building]');
    var floorIn = form.querySelector('input[name=floor]');
    var roomIn = form.querySelector('input[name=room]');
    var locIn = form.querySelector('input[name=location]');
    if (!building || !locIn) return;
    form.dataset.loc = '1';

    // Nothing is chosen for the reporter: the form opens empty so no report can be
    // filed at whatever building happens to be first in the list.
    if (!building.querySelector('option[value=""]')) {
      var ph = document.createElement('option');
      ph.value = ''; ph.textContent = tx('Choose a building', 'Bina seç');
      building.insertBefore(ph, building.firstChild);
      building.value = '';
    }
    building.required = true;
    var bGroup = building.closest('.form-group');
    if (bGroup) { var bl = bGroup.querySelector('label'); if (bl) bl.textContent = tx('Building', 'Bina'); }

    // Step 2: the floor, where the old free-text floor box was.
    var floorSel = document.createElement('select');
    floorSel.name = 'floor';
    floorSel.className = 'field';
    floorSel.required = true;
    if (floorIn && floorIn.parentNode) floorIn.parentNode.replaceChild(floorSel, floorIn);
    else building.parentNode.appendChild(floorSel);

    // Step 3: the place on that floor.
    var placeGroup = document.createElement('div');
    placeGroup.className = 'form-group';
    placeGroup.innerHTML = '<label>' + esc(tx('Place on that floor', 'O kattaki yer')) + '</label>' +
      '<select class="field" name="place" required></select>';
    var placeSel = placeGroup.querySelector('select');
    if (floorSel.parentNode && floorSel.parentNode.classList.contains('form-group')) {
      floorSel.parentNode.parentNode.insertBefore(placeGroup, floorSel.parentNode.nextSibling);
      var flGroup = floorSel.parentNode;
      var flLab = flGroup.querySelector('label');
      if (flLab) flLab.textContent = tx('Floor', 'Kat');
    }

    // The room box is covered by the place list and the details box.
    if (roomIn) { var rg = roomIn.closest('.form-group'); if (rg) rg.style.display = 'none'; roomIn.disabled = true; }

    // The written location becomes the short optional details box.
    var locGroup = locIn.closest('.form-group');
    if (locGroup) {
      var lab = locGroup.querySelector('label');
      if (lab) lab.textContent = tx('Details (optional)', 'Ayrıntı (isteğe bağlı)');
    }
    locIn.required = false;
    locIn.maxLength = 80;
    locIn.placeholder = tx('Anything the list does not cover, e.g. blue sofa by the window', 'Listede olmayan bir şey, örn. pencerenin yanındaki mavi koltuk');

    // A building whose layout is not known yet offers no floor and no place at
    // all. The form then asks only for the details, and makes that box required,
    // because it is the only thing that says where the item was.
    function known(buildingId) { return floorsFor(buildingId).length > 0; }
    function fillFloors() {
      floorSel.innerHTML = '<option value="">' + esc(tx('Choose a floor', 'Kat seç')) + '</option>' +
        floorsFor(building.value).map(function (f) {
          return '<option value="' + esc(f.id) + '">' + esc(lang() === 'tr' ? f.tr : f.en) + '</option>';
        }).join('');
    }
    function fillPlaces() {
      var list = placesFor(building.value, floorSel.value);
      placeSel.innerHTML = '<option value="">' + esc(tx('Choose a place', 'Yer seç')) + '</option>' +
        list.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(lang() === 'tr' ? p.tr : p.en) + '</option>'; }).join('');
    }
    function toggle() {
      var has = known(building.value);
      var fg = floorSel.closest('.form-group'), pg = placeGroup;
      if (fg) fg.style.display = has ? '' : 'none';
      if (pg) pg.style.display = has ? '' : 'none';
      floorSel.disabled = !has;
      placeSel.disabled = !has;
      floorSel.required = has;
      placeSel.required = has;
      locIn.required = !has;
      if (lab) lab.textContent = has ? tx('Details (optional)', 'Ayrıntı (isteğe bağlı)')
                                     : tx('Where exactly', 'Tam olarak nerede');
    }
    fillFloors(); fillPlaces(); toggle();

    // Changing the building rebuilds both steps below it; changing the floor
    // rebuilds the places on it. A photo's position only suggests the building
    // (photo.js selects it and says so), so nothing here is decided silently.
    building.addEventListener('change', function () {
      fillFloors(); fillPlaces(); toggle();
      // The old form copied the building name into the written location. The
      // details box is the reporter's own words now, so that copy is undone.
      setTimeout(function () {
        var name = building.options[building.selectedIndex] ? building.options[building.selectedIndex].text : '';
        if (locIn.value.trim() === name.trim()) locIn.value = '';
      }, 0);
    });
    floorSel.addEventListener('change', function () { fillPlaces(); });

    // The stored location text is the place plus the details, so cards, search and
    // the map popups keep reading one plain sentence.
    form.addEventListener('submit', function () {
      var pName = placeSel.disabled ? '' : placeName(placeSel.value), details = String(locIn.value || '').trim();
      var line = pName || '';
      if (details) line = line ? line + ' \u00b7 ' + details : details;
      if (!line) line = (floorSel.disabled ? '' : floorName(floorSel.value)) || tx('Campus', 'Kampüs');
      locIn.value = line.slice(0, 100);
    }, true);
  }

  // --- the explore filters --------------------------------------------------------
  function buildFilters() {
    if (!LOC) return;
    var fs = document.getElementById('floorFilter');
    var ps = document.getElementById('placeFilter');
    if (fs && fs.options.length <= 1) {
      fs.innerHTML = '<option value="all">' + esc(tx('Every floor', 'Tüm katlar')) + '</option>' +
        (LOC.floors || []).map(function (f) {
          return '<option value="' + esc(f.id) + '">' + esc(lang() === 'tr' ? f.tr : f.en) + '</option>';
        }).join('');
    }
    if (ps && ps.options.length <= 1) {
      ps.innerHTML = '<option value="all">' + esc(tx('Every place', 'Tüm yerler')) + '</option>' +
        (LOC.places || []).map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(lang() === 'tr' ? p.tr : p.en) + '</option>'; }).join('');
    }
    // The page re-renders the filter row on every change, so the choice is put back.
    ['buildingFilter', 'floorFilter', 'placeFilter'].forEach(function (id) {
      var el = document.getElementById(id);
      var key = id.replace('Filter', '');
      if (el && pick[key] && el.value !== pick[key]) el.value = pick[key];
    });
  }

  document.addEventListener('change', function (e) {
    if (!e.target || !e.target.id) return;
    if (e.target.id === 'buildingFilter') pick.building = e.target.value;
    if (e.target.id === 'floorFilter') pick.floor = e.target.value;
    if (e.target.id === 'placeFilter') pick.place = e.target.value;
  }, true);

  function tick() { load(function () { buildForm(); buildFilters(); }); }
  new MutationObserver(tick).observe(document.body, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', tick);
  setTimeout(tick, 400);
})();
