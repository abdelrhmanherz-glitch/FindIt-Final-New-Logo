// FindIt: the student card step that runs before registration is sent.
// The card photo goes to /api/card/verify, comes back as a name, a student
// number, a confidence and a portrait box, and the photo itself is dropped.
(function () {
  'use strict';

  // Keep the floating assistant off the signup modal: while the auth form is
  // open the dock parks at the bottom centre, clear of the corner buttons, so
  // it can never cover a button on the card step.
  var FIT = 'body:has(#authForm) .overlay{padding-bottom:84px}' +
    'body:has(#authForm) .modal{max-height:calc(100dvh - 128px)}' +
    'body:has(#authForm) .assistant-dock{inset:auto auto 14px 50%!important;transform:translateX(-50%)!important}';
  (function fitAssistant() {
    if (document.getElementById('fi-auth-fit')) return;
    var s = document.createElement('style');
    s.id = 'fi-auth-fit';
    s.textContent = FIT;
    (document.head || document.documentElement).appendChild(s);
  })();

  var TX = {
    en: {
      title: 'Student card',
      note: 'We read your card once with Google Gemini, an AI service, to check your name and student number. The card photo is not kept on our server. Only the small portrait becomes your profile photo.',
      take: 'Take photo',
      pick: 'Choose from gallery',
      opening: 'Opening the camera...',
      ready: 'Hold the front of your card in the frame, then tap Take photo.',
      noCam: 'No camera here. Choose a photo from your gallery instead.',
      reading: 'Reading your card...',
      got: 'Card read:',
      review: 'sent for review',
      cont: 'Continue',
      fail: 'Could not check the card. Try again.',
      badImage: 'That file is not an image.',
      certLink: 'I do not have my card - use my student certificate',
      certTitle: 'Student certificate',
      certNote: 'Photograph the whole page of your Öğrenci Belgesi / Uluslararası Öğrenci Belgesi, header included. We read it once with Google Gemini to check your name, number and that your enrolment is active. The photo is not kept. It has no photo of you, and none is needed: your name and student number are what count.',
      certReady: 'Fill the page in the frame, header included, then take the photo.',
      certReading: 'Reading your certificate...',
      certGot: 'Certificate read:',
      certReview: 'sent for review'
    },
    tr: {
      title: 'Ogrenci karti',
      note: 'Adinizi ve ogrenci numaranizi kontrol etmek icin kartinizi Google Gemini (bir yapay zeka hizmeti) ile bir kez okuyoruz. Kartin fotografi sunucumuzda saklanmaz. Sadece kucuk portre profil fotografiniz olur.',
      take: 'Fotograf cek',
      pick: 'Galeriden sec',
      opening: 'Kamera aciliyor...',
      ready: 'Kartinizin on yuzunu cerceveye alin ve Fotograf cek dugmesine dokunun.',
      noCam: 'Kamera yok. Galeriden bir fotograf secin.',
      reading: 'Kart okunuyor...',
      got: 'Kart okundu:',
      review: 'incelemeye gonderildi',
      cont: 'Devam',
      fail: 'Kart kontrol edilemedi. Tekrar deneyin.',
      badImage: 'Bu dosya bir resim degil.',
      certLink: 'Kartim yok - ogrenci belgem ile devam et',
      certTitle: 'Ogrenci belgesi',
      certNote: 'Ogrenci Belgesi / Uluslararasi Ogrenci Belgesi belgenizin tamamini, basligiyla birlikte fotograflayin. Adinizi, numaranizi ve ogrenciliginizin aktif oldugunu kontrol etmek icin Google Gemini ile bir kez okuyoruz. Fotograf saklanmaz. Belgede fotografiniz yok ve gerekmiyor: onemli olan adiniz ve ogrenci numaraniz.',
      certReady: 'Sayfanin tamamini, basligiyla birlikte cerceveye alin ve fotografi cekin.',
      certReading: 'Belge okunuyor...',
      certGot: 'Belge okundu:',
      certReview: 'incelemeye gonderildi'
    }
  };

  function lang() {
    return localStorage.getItem('fi-lang') === 'tr' ? 'tr' : 'en';
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  // Cut the portrait out of the card with the box the server sent back.
  // No box means no portrait: the avatar stays empty rather than a guess.
  function faceCrop(src, box) {
    if (!box || !box.w || !box.h) return '';
    var w = src.width, h = src.height;
    var bx = box.x * w, by = box.y * h, bw = box.w * w, bh = box.h * h;
    var side = Math.max(bw, bh) * 1.08;
    var cx = bx + bw / 2, cy = by + bh / 2;
    var sx = Math.max(0, cx - side / 2), sy = Math.max(0, cy - side / 2);
    var sw = Math.min(side, w - sx), sh = Math.min(side, h - sy);
    if (sw < 8 || sh < 8) return '';
    var c = document.createElement('canvas');
    c.width = 256;
    c.height = 256;
    c.getContext('2d').drawImage(src, sx, sy, sw, sh, 0, 0, 256, 256);
    return c.toDataURL('image/jpeg', 0.82);
  }

  // form: the auth form, d: the values already typed, box: the error line,
  // send: the register function from roles-ui.js (form, mode, values, box, token)
  window.fiCardStep = function (form, d, box, send) {
    var t = TX[lang()];
    box.textContent = '';
    form.style.display = 'none';

    var panel = document.createElement('div');
    panel.className = 'fi-card-step';
    panel.innerHTML =
      '<h3 style="margin:0 0 6px">' + t.title + '</h3>' +
      '<p style="font-size:13px;opacity:.75;margin:0 0 10px">' + t.note + '</p>' +
      '<video id="fiCam" playsinline muted style="width:100%;max-height:260px;border-radius:14px;background:#000;display:none"></video>' +
      '<p class="fi-cmsg" style="font-size:13px;min-height:18px;margin:8px 0"></p>' +
      '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
      '<button type="button" class="btn" id="fiTake">' + t.take + '</button>' +
      '<label class="btn ghost" style="cursor:pointer;margin:0;display:inline-block">' + t.pick +
      '<input type="file" id="fiFile" accept="image/*" style="display:none"></label>' +
      '</div>' +
      '<button type="button" class="fi-cert-link" id="fiCert" style="margin-top:12px;background:none;border:0;padding:0;color:#7aa7ff;font:inherit;font-size:13px;text-decoration:underline;cursor:pointer">' + t.certLink + '</button>';
    form.parentNode.insertBefore(panel, form);

    var msg = panel.querySelector('.fi-cmsg');
    var kind = 'card';
    var titleEl = panel.querySelector('h3');
    var noteEl = panel.querySelector('p');
    // The same step, reading the paper a student gets when the card is lost.
    panel.querySelector('#fiCert').addEventListener('click', function () {
      kind = 'certificate';
      titleEl.textContent = t.certTitle;
      noteEl.textContent = t.certNote;
      panel.querySelector('#fiCert').style.display = 'none';
      msg.textContent = video && video.videoWidth ? t.certReady : t.noCam;
    });
    var video = panel.querySelector('#fiCam');
    var stream = null;
    var taken = false;

    function stop() {
      if (stream) {
        stream.getTracks().forEach(function (tr) { tr.stop(); });
        stream = null;
      }
      video.style.display = 'none';
    }

    function close() {
      stop();
      panel.remove();
      form.style.display = '';
    }

    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      msg.textContent = t.opening;
      navigator.mediaDevices
        .getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1600 } }, audio: false })
        .catch(function () { return navigator.mediaDevices.getUserMedia({ video: true, audio: false }); })
        .then(function (s) {
          stream = s;
          video.srcObject = s;
          video.style.display = '';
          msg.textContent = t.ready;
          return video.play().catch(function () {});
        })
        .catch(function () { msg.textContent = t.noCam; });
    } else {
      msg.textContent = t.noCam;
    }

    panel.querySelector('#fiTake').addEventListener('click', function () {
      if (taken) return;
      if (!video.videoWidth) { msg.textContent = t.noCam; return; }
      shoot(video);
    });

    panel.querySelector('#fiFile').addEventListener('change', function (e) {
      var f = e.target.files && e.target.files[0];
      if (!f) return;
      var im = new Image();
      im.onload = function () { shoot(im); };
      im.onerror = function () { msg.textContent = t.badImage; };
      im.src = URL.createObjectURL(f);
      e.target.value = '';
    });

    function shoot(src) {
      var w = src.videoWidth || src.naturalWidth || src.width;
      var h = src.videoHeight || src.naturalHeight || src.height;
      if (!w || !h) { msg.textContent = t.badImage; return; }
      var sc = Math.min(1, 1200 / Math.max(w, h));
      var c = document.createElement('canvas');
      c.width = Math.round(w * sc);
      c.height = Math.round(h * sc);
      c.getContext('2d').drawImage(src, 0, 0, c.width, c.height);
      var data = c.toDataURL('image/jpeg', 0.75);
      msg.textContent = kind === 'certificate' ? t.certReading : t.reading;
      fetch('/api/card/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image: data, kind: kind })
      })
        .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
        .then(function (x) {
          if (!x.ok) {
            msg.textContent = (lang() === 'tr' && x.j.error_tr) ? x.j.error_tr : (x.j.error || t.fail);
            return;
          }
          taken = true;
          stop();
          // A certificate has no portrait, so nothing is cropped out of it.
          if (kind !== 'certificate') {
            var ph = faceCrop(c, x.j.faceBox);
            if (ph) { try { sessionStorage.setItem('fi-pending-photo', ph); } catch (e) {} }
          }
          msg.innerHTML = '<b>' + (kind === 'certificate' ? t.certGot : t.got) + '</b> ' + esc(x.j.name) + ' &middot; ' + esc(x.j.studentNo) +
            ((x.j.status === 'review') ? ' (' + (kind === 'certificate' ? t.certReview : t.review) + ')' : '');
          panel.querySelector('#fiTake').disabled = true;
          var go = document.createElement('button');
          go.type = 'button';
          go.className = 'btn';
          go.textContent = t.cont;
          go.addEventListener('click', function () {
            close();
            send(form, 'register', d, box, x.j.token);
          });
          panel.appendChild(go);
        })
        .catch(function () { msg.textContent = t.fail; });
    }
  };
})();
