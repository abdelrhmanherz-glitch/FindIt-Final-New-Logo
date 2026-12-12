// public/js/map.js : the campus map page.
// Every report carries the coordinates of a real Hitit University place, or the
// exact spot a photo was taken at. Reports that share a spot are grouped into one
// pin with a count, and tapping it shows the item's photo, its title and its
// place. Leaflet is served from this site (the CSP allows same-origin scripts
// only) and the tiles come from OpenStreetMap, the sharpest free layer there is
// for these buildings.
(function () {
  'use strict';
  var TXT = {
    en: {
      eyebrow: 'CAMPUS MAP', title: 'Where things were lost and found',
      lead: 'Real Hitit University places. Tap a pin to see the item and its photo.',
      all: 'All', lost: 'Lost', found: 'Found', anyPlace: 'Every place', anyCategory: 'Every category',
      empty: 'No report with a place yet. Add one and it appears here.',
      count: function (n) { return n + (n === 1 ? ' report on the map' : ' reports on the map'); },
      floor: 'Floor', room: 'Room', open: 'Open', photoSpot: 'Taken at this spot', placeOnly: 'No reports here yet.',
      reports: function (n) { return n + ' reports here'; }, more: function (n) { return '+' + n + ' more'; },
      panelHint: 'Tap a building on the map to see what was found or lost there.',
      panelEmpty: 'Nothing reported at this place yet.', close: 'Close', items: function (n) { return n + (n === 1 ? ' report' : ' reports'); }
    },
    tr: {
      eyebrow: 'KAMPÜS HARİTASI', title: 'Eşyaların kaybolduğu ve bulunduğu yerler',
      lead: 'Gerçek Hitit Üniversitesi yerleri. Bir iğneye dokun, eşyayı ve fotoğrafını gör.',
      all: 'Tümü', lost: 'Kayıp', found: 'Bulunan', anyPlace: 'Tüm yerler', anyCategory: 'Tüm kategoriler',
      empty: 'Henüz yeri olan ilan yok. Bir tane ekle, burada görünsün.',
      count: function (n) { return 'Haritada ' + n + ' ilan'; },
      floor: 'Kat', room: 'Oda', open: 'Aç', photoSpot: 'Fotoğrafın çekildiği yer', placeOnly: 'Burada henüz ilan yok.',
      reports: function (n) { return 'Burada ' + n + ' ilan'; }, more: function (n) { return '+' + n + ' tane daha'; },
      panelHint: 'Bir binaya dokun, orada ne bulunduğunu ya da kaybolduğunu gör.',
      panelEmpty: 'Bu yerde henüz ilan yok.', close: 'Kapat', items: function (n) { return n + ' ilan'; }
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
      '<div class="map-wrap"><div id="campusMap"></div><div class="map-panel" id="mapPanel"></div></div>';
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

  // One pin per spot: a building holds every report filed there, and a report made
  // from a photo taken on campus sits at its own exact point.
  function spots() {
    var out = [], index = {};
    filtered().forEach(function (x) {
      var key = x.geo === true ? 'p:' + x.id : 'b:' + (x.building || x.lat + ',' + x.lng);
      if (!index[key]) {
        index[key] = { key: key, lat: Number(x.lat), lng: Number(x.lng), items: [], building: x.building || '', geo: x.geo === true };
        out.push(index[key]);
      }
      index[key].items.push(x);
    });
    return out;
  }

  function imageOf(x) {
    var v = x && x.image;
    if (typeof v !== 'string' || !v) return '';
    return (v.indexOf('data:image/') === 0 || v.indexOf('/assets/') === 0) ? v : '';
  }

  // Zoomed out the pin is a dot with a count. Close in, it is the item's own photo,
  // the way a phone map shows a place's picture, so a pin can be recognised without
  // opening it. The pin grows as the map comes closer.
  function pinIcon(spot, zoom, forced) {
    var n = spot.items.length;
    var anyLost = spot.items.some(function (x) { return x.type === 'lost'; });
    var anyFound = spot.items.some(function (x) { return x.type === 'found'; });
    var colour = anyLost && anyFound ? '#a78bfa' : anyFound ? '#34d399' : '#f87171';
    var withPhoto = spot.items.filter(function (x) { return imageOf(x); })[0];
    var photo = imageOf(withPhoto);
    var size = forced || (zoom >= 18 ? 50 : zoom >= 17 ? 42 : 0);
    if (size && photo) {
      return window.L.divIcon({
        className: 'map-pin map-pin-photo-wrap',
        html: '<span class="map-pin-photo" style="width:' + size + 'px;height:' + size + 'px;border-color:' + colour + '">' +
              '<img src="' + esc(photo) + '" alt=""></span>' +
              (n > 1 ? '<span class="map-pin-badge" style="background:' + colour + '">' + n + '</span>' : ''),
        iconSize: [size, size], iconAnchor: [size / 2, size / 2], popupAnchor: [0, -size / 2 - 4]
      });
    }
    var d = n > 1 ? 28 : 20;
    return window.L.divIcon({
      className: 'map-pin',
      html: '<span class="map-pin-dot" style="width:' + d + 'px;height:' + d + 'px;background:' + colour + '">' + (n > 1 ? n : '') + '</span>',
      iconSize: [d, d], iconAnchor: [d / 2, d / 2], popupAnchor: [0, -d / 2 - 2]
    });
  }

  // Spread nearby pins by a fixed distance on the ground, never in screen pixels:
  // the offset is in metres, so it shrinks and grows with the map and the pin stays
  // over the same ground. A pin that belongs alone to a point is not moved at all.
  function fanPoint(lat, lng, i, n) {
    if (!n || n < 2) return [lat, lng];
    var step = 7;                                   // metres between neighbouring pins
    var r = step * 0.5 + step * Math.sqrt(i);       // spiral, so pins never stack
    var ang = i * 2.399;
    var dLat = (r * Math.sin(ang)) / 111320;
    var dLng = (r * Math.cos(ang)) / (111320 * Math.cos(lat * Math.PI / 180));
    return [lat + dLat, lng + dLng];
  }

  function placeLine(x) {
    var L = t();
    var place = placeName(x.building) || x.location || '';
    var extra = [x.floor ? L.floor + ' ' + x.floor : '', x.room ? L.room + ' ' + x.room : ''].filter(Boolean).join(' \u00b7 ');
    return { place: place, extra: extra };
  }

  // The words a report is listed under. A report with no title still gets a
  // readable line instead of an empty row.
  function titleOf(x) {
    var t = String((x && x.title) || '').trim();
    if (t) return t;
    var c = String((x && x.category) || '').trim();
    return c || (t()[(x && x.type === 'lost') ? 'lostFilter' : 'foundFilter'] || 'Item');
  }

  // Open a report's own detail view, the window a click on its card opens.
  function openAd(x) {
    if (window.__fiOpenItem && x) { window.__fiOpenItem(x); return true; }
    return false;
  }

  function popupHtml(spot) {
    var L = t();
    var head = placeName(spot.building) || (spot.geo ? L.photoSpot : '');
    var shown = spot.items.slice(0, 3);
    var rest = spot.items.length - shown.length;
    var rows = shown.map(function (x) {
      var line = placeLine(x);
      // A report's photo can be an uploaded data URL or a bundled file under
      // /assets/photos. Both are real images; only a report with no photo at all
      // falls back to the category artwork, never to an empty grey box.
      var photoSrc = imageOf(x) || ('/assets/' + String(x.category || 'other').toLowerCase() + '.svg');
      var photo = '<img class="map-popup-photo" src="' + esc(photoSrc) + '" alt="">';
      var bits = [line.place, line.extra, x.date || ''].filter(Boolean).join(' \u00b7 ');
      return '<div class="map-popup-row">' + photo +
        '<div class="map-popup-text"><strong>' + esc(titleOf(x)) + '</strong><small>' + esc(bits) + '</small></div></div>';
    }).join('');
    return '<div class="map-popup">' +
      (head ? '<div class="map-popup-head">' + esc(head) + (spot.items.length > 1 ? '<span>' + esc(L.reports(spot.items.length)) + '</span>' : '') + '</div>' : '') +
      rows + (rest > 0 ? '<p class="map-popup-more">' + esc(L.more(rest)) + '</p>' : '') + '</div>';
  }

  function fitToPins() {
    if (!state.map || !window.L) return;
    var rows = filtered();
    if (!rows.length) return;
    if (rows.length === 1) { state.map.setView([rows[0].lat, rows[0].lng], 16); return; }
    var bounds = window.L.latLngBounds(rows.map(function (x) { return [x.lat, x.lng]; }));
    state.map.fitBounds(bounds, { padding: [36, 36], maxZoom: 16 });
  }

  // The page opens on the north campus, where the reports cluster, instead of on
  // the whole city. Akkent and the hospital stay reachable by the place filter and
  // by zooming out.
  function initialView() {
    if (!state.map || !window.L) return;
    var rows = filtered();
    if (!rows.length) return;
    var north = state.places.filter(function (p) { return p.area === 'north'; }).map(function (p) { return p.id; });
    var here = rows.filter(function (x) {
      if (north.indexOf(x.building) !== -1) return true;
      return x.geo === true && x.lat >= 40.5650 && x.lat <= 40.5765 && x.lng >= 34.9740 && x.lng <= 34.9910;
    });
    var use = here.length ? here : rows;
    if (use.length === 1) { state.map.setView([use[0].lat, use[0].lng], 16); return; }
    state.map.fitBounds(window.L.latLngBounds(use.map(function (x) { return [x.lat, x.lng]; })), { padding: [36, 36], maxZoom: 16 });
  }

  function refit() { if (state.place) fitToPins(); else initialView(); }

  // Every place on the list is on the map, whether or not a report sits there, so
  // nothing looks missing. These are quiet square labels under the report pins.
  // The names only appear once the map is close enough for them to fit, so a
  // block with several places never turns into a pile of overlapping labels.
  function toggleLabels() {
    if (!state.map) return;
    var box = state.map.getContainer();
    if (box) box.classList.toggle('labels-hidden', state.map.getZoom() < 16);
  }

  function drawPlaces() {
    if (!state.map || !window.L) return;
    if (state.placeLayer) state.placeLayer.clearLayers();
    state.placeLayer = window.L.layerGroup().addTo(state.map);
    state.places.forEach(function (p) {
      var name = lang() === 'tr' ? p.tr : p.en;
      var short = name.split(' \u00b7 ')[0];
      // Neighbouring places get their names nudged up or down so two labels never
      // sit on top of each other on a crowded block.
      // The library, the dining hall and the social centre share one building, so
      // their names are stacked in a fixed order instead of sitting on top of each other.
      var DY = { kutuphane: 22, sosyal: 0, yemekhane: -22,
                 spor: -14, stadyum: 14, tip: -21, fenedebiyat: 21,
                 guzelsanatlar: -24, myo: 0, saglik: 24,
                 rektorluk: -16, muhendislik: 16 };
      var dy = DY[p.id] || 0;
      var icon = window.L.divIcon({
        className: 'map-place-icon',
        html: '<span class="map-place-dot"></span><span class="map-place-name" style="top:' + (dy - 3) + 'px">' + esc(short) + '</span>',
        iconSize: [10, 10], iconAnchor: [5, 5]
      });
      var placeMarker = window.L.marker([p.lat, p.lng], { icon: icon, title: name, keyboard: false, zIndexOffset: -500, pane: (state.map && state.map.getPane('placeLabels')) ? 'placeLabels' : 'markerPane' })
        .addTo(state.placeLayer);
      placeMarker.on('click', function () {
        selectPlace(p.id);
        var rows = state.items.filter(function (x) { return x.building === p.id && x.lat && x.lng; });
        if (rows.length && state.map) {
          var b = window.L.latLngBounds(rows.map(function (x) { return [x.lat, x.lng]; }));
          state.map.fitBounds(b, { padding: [60, 60], maxZoom: 18 });
        } else if (state.map) {
          state.map.setView([p.lat, p.lng], Math.max(state.map.getZoom(), 17));
        }
      });
    });
  }

  // The map is the page. Tapping a building opens this panel with that place's
  // reports, instead of a list of every report sitting under the map.
  function renderPanel() {
    var box = document.getElementById('mapPanel');
    if (!box) return;
    var L = t();
    if (!state.selected) {
      box.className = 'map-panel map-panel-hint';
      box.innerHTML = '<p>' + esc(L.panelHint) + '</p>';
      return;
    }
    var p = state.places.filter(function (x) { return x.id === state.selected; })[0];
    var name = p ? (lang() === 'tr' ? p.tr : p.en) : state.selected;
    var rows = state.items.filter(function (x) { return x.building === state.selected && x.lat && x.lng; });
    if (state.type !== 'all') rows = rows.filter(function (x) { return x.type === state.type; });
    if (state.category) rows = rows.filter(function (x) { return x.category === state.category; });
    box.className = 'map-panel';
    box.innerHTML = '<div class="map-panel-head"><strong>' + esc(name) + '</strong>' +
      '<span>' + esc(L.items(rows.length)) + '</span>' +
      '<button type="button" class="map-panel-close" data-panel-close aria-label="' + esc(L.close) + '">\u00d7</button></div>' +
      '<div class="map-panel-body">' + (rows.length ? rows.map(function (x) {
        var thumb = imageOf(x) ? '<img class="map-row-thumb" src="' + esc(imageOf(x)) + '" alt="">' : '<span class="map-dot ' + esc(x.type) + '"></span>';
        return '<button type="button" class="map-row" data-map-item="' + esc(x.id) + '">' + thumb +
          '<span class="map-row-text"><strong>' + esc(titleOf(x)) + '</strong>' +
          '<small>' + esc(x.type === 'lost' ? L.lost : L.found) + (x.date ? ' \u00b7 ' + esc(x.date) : '') + '</small></span>' +
          '<span class="map-row-go">' + esc(L.open) + ' \u2192</span></button>';
      }).join('') : '<div class="empty">\u2727<p>' + esc(L.panelEmpty) + '</p></div>') + '</div>';
  }

  function selectPlace(id) {
    state.selected = id;
    renderPanel();
  }

  function draw() {
    var L = t();
    if (!state.map || !window.L) { renderPanel(); return; }
    if (state.markers) state.markers.clearLayers();
    state.byId = {};
    state.markers = window.L.layerGroup().addTo(state.map);
    var zoom = state.map.getZoom();
    var popupOpts = { maxWidth: 280, minWidth: 180, className: 'map-popup-wrap', autoPan: true, keepInView: true, autoPanPaddingTopLeft: [16, 44], autoPanPaddingBottomRight: [16, 16] };
    // Close in, every report gets its own pin carrying its photo. Reports filed at
    // the same building would land on the same point, so they are spread in a small
    // ring around it - the way a phone map fans out overlapping pins.
    if (zoom >= 17) {
      spots().forEach(function (spot) {
        var withPhoto = spot.items.filter(function (x) { return imageOf(x); });
        var rest = spot.items.filter(function (x) { return !imageOf(x); });
        var shown = withPhoto.slice(0, 12).sort(function (a, b) { return String(a.id) < String(b.id) ? -1 : 1; });
        var n = shown.length;
        var size = n > 6 ? 38 : n > 1 ? 44 : 50;
        shown.forEach(function (x, i) {
          // A pin keeps its own report's coordinate, always. Where reports share or
          // nearly share a point they are nudged apart by a fixed distance on the
          // ground (metres, not screen pixels), so a pin sits over the same patch of
          // ground at every zoom level instead of sliding as the map zooms.
          var ll = fanPoint(Number(x.lat), Number(x.lng), i, n);
          var one = { items: [x], building: x.building || '', geo: x.geo === true };
          var m = window.L.marker(ll, { icon: pinIcon(one, zoom, size), title: x.title }).addTo(state.markers);
          state.byId[x.id] = m;
          m.bindPopup(popupHtml(one), popupOpts);
          // A pin is one report: tapping it opens that ad's own detail view, the
          // same window a click on its card opens.
          m.on('click', function () { openAd(x) || m.openPopup(); });
        });
        // Reports without a photo, and any past the twelfth, ride on one quiet dot
        // at the building so the map stays readable.
        var hidden = rest.concat(withPhoto.slice(12));
        if (hidden.length) {
          var dotSpot = { items: hidden, building: spot.building, geo: spot.geo };
          var dm = window.L.marker([spot.lat, spot.lng], { icon: pinIcon(dotSpot, zoom), title: placeName(spot.building) || hidden[0].title, zIndexOffset: -100 }).addTo(state.markers);
          hidden.forEach(function (x) { state.byId[x.id] = dm; });
          dm.bindPopup(popupHtml(dotSpot), popupOpts);
          dm.on('click', function () { dm.openPopup(); });
        }
      });
      renderPanel();
      return;
    }
    spots().forEach(function (spot) {
      var m = window.L.marker([spot.lat, spot.lng], { icon: pinIcon(spot, zoom), title: placeName(spot.building) || spot.items[0].title }).addTo(state.markers);
      spot.items.forEach(function (x) { state.byId[x.id] = m; });
      m.bindPopup(popupHtml(spot), popupOpts);
      m.on('click', function () { m.openPopup(); });
    });
    renderPanel();
  }

  function initMap() {
    var box = document.getElementById('campusMap');
    if (!box || !window.L) return;
    if (state.map) { state.map.remove(); state.map = null; }
    state.map = window.L.map(box, { scrollWheelZoom: true, zoomControl: true, zoomSnap: 0.5, wheelPxPerZoomLevel: 90, maxZoom: 20 }).setView([40.5695, 34.9705], 13);
    // Satellite first, the way a phone map shows a campus: the buildings are
    // recognisable from above. The street map stays one tap away in the layer
    // control, and the labels ride on top of the imagery.
    // Place names live in their own pane above the pins, so a photo pin never
    // hides the name of the building it belongs to.
    state.map.createPane('placeLabels');
    var lp = state.map.getPane('placeLabels');
    lp.style.zIndex = 650;
    lp.style.pointerEvents = 'auto';
    var satellite = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 20, maxNativeZoom: 18,
      attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics'
    });
    var labels = window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
      maxZoom: 20, maxNativeZoom: 18, pane: 'overlayPane'
    });
    var streets = window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, maxNativeZoom: 19, detectRetina: true, crossOrigin: true,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    });
    satellite.addTo(state.map);
    labels.addTo(state.map);
    window.L.control.layers({ Satellite: satellite, 'Street map': streets }, {}, { position: 'bottomleft', collapsed: false }).addTo(state.map);
    draw();
    drawPlaces();
    initialView();
    state.map.on('zoomend', function () { toggleLabels(); draw(); });
    toggleLabels();
    setTimeout(function () { if (state.map) { state.map.invalidateSize(); initialView(); } }, 250);
  }

  function wire() {
    var chips = document.querySelectorAll('[data-mtype]');
    Array.prototype.forEach.call(chips, function (b) {
      b.addEventListener('click', function () {
        state.type = b.getAttribute('data-mtype');
        Array.prototype.forEach.call(chips, function (o) { o.classList.toggle('active', o === b); });
        draw(); refit();
      });
    });
    var place = document.getElementById('mapPlace');
    if (place) place.addEventListener('change', function () { state.place = place.value; state.selected = place.value || null; draw(); drawPlaces(); refit(); });
    var cat = document.getElementById('mapCat');
    if (cat) cat.addEventListener('change', function () { state.category = cat.value; draw(); });
    var panel = document.getElementById('mapPanel');
    if (panel) panel.addEventListener('click', function (e) {
      if (e.target.closest('[data-panel-close]')) { state.selected = null; renderPanel(); return; }
      var b = e.target.closest('[data-map-item]');
      if (!b) return;
      var marker = state.byId[b.getAttribute('data-map-item')];
      if (marker && state.map) {
        state.map.setView(marker.getLatLng(), Math.max(state.map.getZoom(), 18));
        marker.openPopup();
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
