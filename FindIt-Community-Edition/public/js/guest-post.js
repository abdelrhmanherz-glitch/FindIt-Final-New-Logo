(() => {
  'use strict';
  const form = document.querySelector('#guestForm');
  const button = form.querySelector('button');
  const status = document.querySelector('#guestStatus');
  const preview = document.querySelector('#guestPreview');
  const pickers = [...form.querySelectorAll('input[type=file]')];
  let image = '', pending = false, ready = false, saving = false, generation = 0;
  const paint = () => { button.disabled = !ready || pending || saving; };
  async function api(path, options) {
    const response = await fetch(path, options);
    const data = await response.json();
    if (!response.ok) throw Error(data.error_tr || data.error || 'İşlem tamamlanamadı.');
    return data;
  }
  api('/api/guest/rooms').then(rooms => {
    for (const room of rooms) form.elements.contactRoom.add(new Option(room.tr, room.id));
    ready = true; paint();
  }).catch(() => { status.textContent = 'Bağlantı doğrulanamadı. QR kodunu yeniden okutun.'; });
  let redactReady = null;
  function loadRedact() {
    if (window.FiRedact) return Promise.resolve();
    if (!redactReady) redactReady = new Promise(done => {
      const script = document.createElement('script');
      script.src = '/js/redact.js';
      script.onload = () => done();
      script.onerror = () => done();
      document.head.appendChild(script);
    });
    return redactReady;
  }
  async function resize(file) {
    if (file.size > 20 * 1024 * 1024) throw Error('Fotoğraf en fazla 20 MB olabilir.');
    const url = URL.createObjectURL(file);
    try {
      const img = new Image(); img.src = url; await img.decode();
      const scale = Math.min(1, 800 / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      // A number printed on a card is covered here, before the photo is encoded,
      // exactly as on the main form. The script is loaded from here so the desk's
      // page needs no other change. It never blocks the post: any failure and the
      // photo goes up as it is.
      await loadRedact();
      if (window.FiRedact) await new Promise(done => window.FiRedact(canvas, done));
      for (let quality = .75; quality >= .29; quality -= .1) {
        const result = canvas.toDataURL('image/jpeg', quality);
        if (result.length < 600000) return result;
      }
      throw Error('Fotoğraf çok büyük.');
    } finally { URL.revokeObjectURL(url); }
  }
  for (const picker of pickers) picker.addEventListener('change', async () => {
    const file = picker.files[0]; if (!file) return;
    for (const other of pickers) if (other !== picker) other.value = '';
    const id = ++generation; image = ''; preview.hidden = true; pending = true; paint();
    status.textContent = 'Fotoğraf hazırlanıyor…';
    try {
      const result = await resize(file); if (id !== generation) return;
      image = result; preview.src = image; preview.hidden = false; status.textContent = 'Fotoğraf eklendi.';
    } catch { if (id === generation) status.textContent = 'Fotoğraf açılamadı. Başka bir fotoğraf seçin.'; }
    finally { if (id === generation) { pending = false; paint(); } }
  });
  form.addEventListener('submit', async event => {
    event.preventDefault(); if (button.disabled) return;
    if (!image) { status.textContent = 'İlan için bir fotoğraf seçin.'; return; }
    const data = Object.fromEntries(new FormData(form));
    const {title, contactRoom, description} = data;
    saving = true; paint(); status.textContent = 'İlan yayınlanıyor…';
    try {
      await api('/api/items', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({title, contactRoom, description, image})});
      form.reset(); image = ''; preview.hidden = true; preview.removeAttribute('src'); status.textContent = 'İlan yayınlandı.';
    } catch (error) { status.textContent = error.message; }
    finally { saving = false; paint(); }
  });
})();
