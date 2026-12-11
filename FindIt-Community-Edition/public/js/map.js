// public/js/map.js : the campus map page.
// Every report that names one of the Hitit University places carries the place's
// coordinates, so the map shows where things were actually lost or found. The
// filters drive the map and the list together, and tapping a row moves the map to
// that report. Leaflet is served from this site (the CSP allows same-origin
// scripts only) and the tiles come from OpenStreetMap.
(function () {
  'use strict';
  var TXT = {
    en: {
      eyebrow: 'CAMPUS MAP', title: 'Where things were lost and found',
      lead: 'Real Hitit University places. Tap a report to see it on the map.',
      all: 'All', lost: 'Lost', found: 'Found', anyPlace: 'Every place', anyCategory: 'Every category',
      empty: 'No report with a place yet. Add one and it appears here.',
      count: function (n) { return n + (n === 1 ? ' report on the map' : ' reports on the map'); },
      floor: 'Floor', room: 'Room', open: 'Open'
    },
    tr: {
      eyebrow: 'KAMPÜS HARİTASI', title: 'Eşyaların kaybolduğu ve bulunduğu yerler',
      lead: 'Gerçek Hitit Üniversitesi yerleri. Bir ilana dokun, haritada gör.',
      all: 'Tümü', lost: 'Kayıp', found: 'Bulunan', anyPlace: 'Tüm yerler', anyCategory: 'Tüm kategoriler',
      empty: 'Henüz yeri olan ilan yok. Bir tane ekle, burada görünsün.',
      count: function (n) { return 'Haritada ' + n + ' ilan'; },
      floor: 'Kat', room: 'Oda', open: 'Aç'
    }
  };
  function lang() { return (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en'; }
  function t() { return TXT[lang()]; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var state = { type: 'all', place: '', category: '', items: [], places: [], map: null, markers: null, byId: {} };

  function placeName(id) {
    var p = state.places.filter(function (x) { return x.id === id; })[0];
    return p ? (lang() === 'tr' ? p.tr : p.en) : '';
  }

  function pageHtml() {
    var L = t();
    var places = ['<option value="">' + esc(L.anyPlace) + '</option>'].concat(state.places.map(function (p) {
      return '<option value="' + esc(p.id) + '">' + esc(lang() === 'tr' ? p.tr : p.en) + '</option>';
    })).join('');
    var cats = ['Electronics', 'Accessories', 'Keys', 'Bags', 'Documents', 'Other'];
    var catHtml = ['<option value="">' + esc(L.anyCategory) + '</option>'].concat(cats.map(function (c) {
      return '<option value="' + esc(c) + '">' + esc(c) + '</option>';
    })).join('');
    return '<div class="section-head"><div><div class="eyebrow">\u25ce ' + esc(L.eyebrow) + '</div><h2>' + esc(L.title) + '</h2><p>' + esc(L.lead) + '</p></div></div>' +
      '<div class="map-filters">' +
        '<div class="map-chips" role="group">' +
          '<button type="button" class="chip' + (state.type === 'all' ? ' active' : '') + '" data-mtype="all">' + esc(L.all) + '</button>' +
          '<button type="button" class="chip' + (state.type === 'lost' ? ' active' : '') + '" data-mtype="lost">' + esc(L.lost) + '</button>' +
          '<button type="button" class="chip' + (state.type === 'found' ? ' active' : '') + '" data-mtype="found">' + esc(L.found) + '</button>' +
        '</div>' +
        '<select id="mapPlace" class="map-select">' + places + '</select>' +
        '<select id="mapCat" class="map-select">' + catHtml + '</select>' +
      '</div>' +
      '<div class="map-wrap"><div id="campusMap"></div></div>' +
      '<p class="map-count" id="mapCount"></p>' +
      '<div class="map-list" id="mapList"></div>';
  }

  function filtered() {
    return state.items.filter(function (x) {
      if (!x.lat || !x.lng) return false;
      if (state.type !== 'all' && x.type !== state.type) return false;
      if (state.place && x.building !== state.place) return false;
      if (state.category && x.category !== state.category) return false;
      return true;
    });
  }

  function pinIcon(type) {
    var colour = type === 'found' ? '#34d399' : '#f87171';
    return window.L.divIcon({
      className: 'map-pin',
      html: '<span style="display:block;width:18px;height:18px;border-radius:50%;background:' + colour + ';border:2px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.45)"></span>',
      iconSize: [18, 18], iconAnchor: [9, 9], popupAnchor: [0, -10]
    });
  }

  // Frame the reports themselves, so the buildings are readable at a glance.
  // A single report keeps a close zoom; the whole city is one zoom-out away.
  function fitToPins() {
    if (!state.map || !window.L) return;
    var rows = filtered();
    if (!rows.length) return;
    if (rows.length === 1) { state.map.setView([rows[0].lat, rows[0].lng], 16); return; }
    var bounds = window.L.latLngBounds(rows.map(function (x) { return [x.lat, x.lng]; }));
    state.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }

  function draw() {
    var L = t();
    var rows = filtered();
    var count = document.getElementById('mapCount');
    if (count) count.textContent = L.count(rows.length);
    var list = document.getElementById('mapList');
    if (list) {
      list.innerHTML = rows.length ? rows.map(function (x) {
        var place = placeName(x.building) || x.location;
        var extra = [x.floor ? L.floor + ' ' + x.floor : '', x.room ? L.room + ' ' + x.room : ''].filter(Boolean).join(' \u00b7 ');
        return '<button type="button" class="map-row" data-map-item="' + esc(x.id) + '">' +
          '<span class="map-dot ' + esc(x.type) + '"></span>' +
          '<span class="map-row-text"><strong>' + esc(x.title) + '</strong>' +
          '<small>' + esc(place) + (extra ? ' \u00b7 ' + esc(extra) : '') + ' \u00b7 ' + esc(x.date || '') + '</small></span>' +
          '<span class="map-row-go">' + esc(L.open) + ' \u2192</span></button>';
      }).join('') : '<div class="empty">\u2727<p>' + esc(L.empty) + '</p></div>';
    }
    if (!state.map || !window.L) return;
    if (state.markers) state.markers.clearLayers();
    state.byId = {};
    state.markers = window.L.layerGroup().addTo(state.map);
    // Reports filed at the same building share one coordinate. Fan those out in a
    // small ring so every report keeps its own pin and its own popup.
    var groups = {};
    rows.forEach(function (x) {
      var k = x.lat + ',' + x.lng;
      (groups[k] = groups[k] || []).push(x);
    });
    var spots = {};
    Object.keys(groups).forEach(function (k) {
      var list = groups[k];
      if (list.length === 1) { spots[list[0].id] = [list[0].lat, list[0].lng]; return; }
      // Keep the ring wide enough that each pin keeps a visible edge to tap.
      var radius = 0.0009 * (1 + Math.floor(list.length / 12));
      list.forEach(function (x, i) {
        var a = (2 * Math.PI * i) / list.length;
        spots[x.id] = [x.lat + radius * Math.cos(a), x.lng + radius * Math.sin(a)];
      });
    });
    rows.forEach(function (x) {
      var place = placeName(x.building) || x.location || '';
      var extra = [x.floor ? L.floor + ' ' + x.floor : '', x.room ? L.room + ' ' + x.room : ''].filter(Boolean).join(' \u00b7 ');
      var at = spots[x.id] || [x.lat, x.lng];
      var m = window.L.marker(at, { icon: pinIcon(x.type), title: x.title }).addTo(state.markers);
      state.byId[x.id] = m;
      m.bindPopup('<strong>' + esc(x.title) + '</strong><br><small>' + esc(place) + (extra ? ' \u00b7 ' + esc(extra) : '') +
        '</small><br><button type="button" class="map-pop" data-open-listing="' + esc(x.id) + '">' + esc(L.open) + '</button>');
      m.on('click', function () { m.openPopup(); });
    });
  }

  function initMap() {
    var box = document.getElementById('campusMap');
    if (!box || !window.L) return;
    if (state.map) { state.map.remove(); state.map = null; }
    state.map = window.L.map(box, { scrollWheelZoom: false, zoomControl: true }).setView([40.5695, 34.9705], 13);
    window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(state.map);
    draw();
    fitToPins();
    setTimeout(function () { if (state.map) { state.map.invalidateSize(); fitToPins(); } }, 250);
  }

  function wire() {
    var chips = document.querySelectorAll('[data-mtype]');
    Array.prototype.forEach.call(chips, function (b) {
      b.addEventListener('click', function () {
        state.type = b.getAttribute('data-mtype');
        Array.prototype.forEach.call(chips, function (o) { o.classList.toggle('active', o === b); });
        draw();
      });
    });
    var place = document.getElementById('mapPlace');
    if (place) place.addEventListener('change', function () { state.place = place.value; draw(); fitToPins(); });
    var cat = document.getElementById('mapCat');
    if (cat) cat.addEventListener('change', function () { state.category = cat.value; draw(); });
    var list = document.getElementById('mapList');
    if (list) list.addEventListener('click', function (e) {
      var b = e.target.closest('[data-map-item]');
      if (!b) return;
      var id = b.getAttribute('data-map-item');
      var marker = state.byId[id];
      if (marker && state.map) {
        state.map.setView(marker.getLatLng(), 17);
        marker.openPopup();
        document.querySelector('.map-wrap').scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }

  window.mapPage = function () {
    var html = pageHtml();
    setTimeout(function () {
      Promise.all([
        fetch('/api/places').then(function (r) { return r.json(); }),
        fetch('/api/items').then(function (r) { return r.json(); })
      ]).then(function (out) {
        state.places = (out[0] && out[0].places) || [];
        state.items = Array.isArray(out[1]) ? out[1] : [];
        // the selects were built before the places arrived: rebuild them in place
        var place = document.getElementById('mapPlace');
        if (place) {
          place.innerHTML = ['<option value="">' + esc(t().anyPlace) + '</option>'].concat(state.places.map(function (p) {
            return '<option value="' + esc(p.id) + '">' + esc(lang() === 'tr' ? p.tr : p.en) + '</option>';
          })).join('');
        }
        initMap();
        wire();
      }).catch(function () {});
    }, 0);
    return html;
  };
})();
