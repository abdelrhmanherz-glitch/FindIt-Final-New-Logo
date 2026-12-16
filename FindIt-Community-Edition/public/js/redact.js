// FindIt: hide the student number before a photo is published.
//
// A small copy of the photo goes to the server, Gemini answers with the box around
// the numbers on it (if any), and the box is painted black on the real image here,
// in the browser. The covered image is what gets uploaded, so the original never
// leaves the phone. Nothing happens to an ordinary photo of a laptop or a bag: no
// card, no numbers, no box, no change.
(function () {
  var MAX = 640;      // the copy that goes to the model
  var TIMEOUT = 7000; // one attempt; a second one follows before giving up
  var RETRY = 5000;

  function small(canvas) {
    var w = canvas.width, h = canvas.height;
    var s = Math.min(1, MAX / Math.max(w, h));
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(w * s));
    c.height = Math.max(1, Math.round(h * s));
    c.getContext('2d').drawImage(canvas, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', 0.7);
  }

  function paint(canvas, boxes) {
    var g = canvas.getContext('2d');
    var W = canvas.width, H = canvas.height;
    var pad = Math.max(2, Math.round(0.004 * Math.max(W, H)));
    g.save();
    g.fillStyle = '#000';
    boxes.forEach(function (b) {
      if (!b) return;
      var x = Math.max(0, Math.round(b.x * W) - pad);
      var y = Math.max(0, Math.round(b.y * H) - pad);
      var w = Math.min(W - x, Math.round(b.w * W) + pad * 2);
      var h = Math.min(H - y, Math.round(b.h * H) + pad * 2);
      if (w < 2 || h < 2) return;
      g.fillRect(x, y, w, h);
    });
    g.restore();
  }

  function ask(image, ms) {
    return new Promise(function (resolve) {
      var ctrl = ('AbortController' in window) ? new AbortController() : null;
      var timer = setTimeout(function () { if (ctrl) ctrl.abort(); resolve(null); }, ms);
      fetch('/api/redact/detect', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: image }),
        signal: ctrl ? ctrl.signal : undefined
      })
        .then(function (r) { return r.json(); })
        .then(function (d) { clearTimeout(timer); resolve(d && d.ok && Array.isArray(d.boxes) ? d.boxes : null); })
        .catch(function () { clearTimeout(timer); resolve(null); });
    });
  }

  // canvas: the picture about to be uploaded. cb(true) when it was covered.
  // Any failure here leaves the photo untouched and lets the upload continue:
  // posting a report must never depend on the model answering.
  window.FiRedact = function (canvas, cb) {
    var done = false;
    function fin(v) { if (done) return; done = true; cb(v); }
    if (!canvas || !canvas.width || !canvas.height || !window.fetch) return fin(false);
    var copy;
    try { copy = small(canvas); } catch (e) { return fin(false); }
    ask(copy, TIMEOUT).then(function (boxes) {
      if (boxes && boxes.length) return boxes;
      return ask(copy, RETRY);
    }).then(function (boxes) {
      if (!boxes || !boxes.length) return fin(false);
      try { paint(canvas, boxes); } catch (e) { return fin(false); }
      fin(true);
    }).catch(function () { fin(false); });
  };
})();
