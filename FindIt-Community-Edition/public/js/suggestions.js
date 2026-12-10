// public/js/suggestions.js : the complaints and suggestions form.
(() => {
  'use strict';
  const T = {
    en: {
      title: 'Complaints and suggestions',
      lead: 'Tell us what went wrong or what would make FindIt better. It goes straight to the FindIt team.',
      kind: 'What is this?', suggestion: 'A suggestion', complaint: 'A complaint',
      name: 'Your name (optional)', email: 'Your email (for a reply)', message: 'Your message',
      send: 'Send ↗', sending: 'Sending…',
      note: 'We email a copy of your message to the address you leave here.',
      thanks: 'Thanks, we got it.', thanksMail: 'A copy is on its way to your email.',
      again: 'Send another message', back: 'Back to FindIt',
      short: 'Please write at least 10 characters.', bad: 'Could not send. Please try again in a minute.'
    },
    tr: {
      title: 'Şikayet ve öneriler',
      lead: 'Ne ters gittiğini veya FindIt\'i nasıl daha iyi yapabileceğimizi yazın. Doğrudan FindIt ekibine ulaşır.',
      kind: 'Bu nedir?', suggestion: 'Bir öneri', complaint: 'Bir şikayet',
      name: 'Adınız (isteğe bağlı)', email: 'E-postanız (yanıt için)', message: 'Mesajınız',
      send: 'Gönder ↗', sending: 'Gönderiliyor…',
      note: 'Bıraktığınız adrese mesajınızın bir kopyasını e-postayla gönderiyoruz.',
      thanks: 'Teşekkürler, mesajınız ulaştı.', thanksMail: 'E-postanıza bir kopya gönderiliyor.',
      again: 'Yeni bir mesaj gönder', back: 'FindIt\'e dön',
      short: 'Lütfen en az 10 karakter yazın.', bad: 'Gönderilemedi. Bir dakika sonra tekrar deneyin.'
    }
  };
  const lang = () => (localStorage.getItem('fi-lang') || 'en') === 'tr' ? 'tr' : 'en';
  const $ = s => document.querySelector(s);

  function paint() {
    const t = T[lang()];
    document.documentElement.lang = lang();
    $('#title').textContent = t.title;
    $('#lead').textContent = t.lead;
    $('#kindLabel').textContent = t.kind;
    $('#optSuggestion').textContent = t.suggestion;
    $('#optComplaint').textContent = t.complaint;
    $('#nameLabel').textContent = t.name;
    $('#emailLabel').textContent = t.email;
    $('#msgLabel').textContent = t.message;
    $('#send').textContent = t.send;
    $('#note').textContent = t.note;
  }

  async function send(e) {
    e.preventDefault();
    const t = T[lang()];
    const message = $('#message').value.trim();
    const msg = $('#msg');
    msg.className = 'msg';
    if (message.length < 10) { msg.textContent = t.short; msg.classList.add('bad'); return; }
    const btn = $('#send');
    btn.disabled = true;
    btn.textContent = t.sending;
    try {
      const r = await fetch('/api/complaints', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          kind: $('#kind').value,
          name: $('#name').value.trim(),
          email: $('#email').value.trim(),
          message: message,
          page: document.referrer || location.href
        })
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) throw Error(d.error || 'failed');
      const card = document.createElement('div');
      card.className = 'done';
      card.innerHTML = '<h2>' + t.thanks + '</h2><p>' + (d.confirmation ? t.thanksMail : '') + '</p>' +
        '<p><button class="pill" type="button" id="again">' + t.again + '</button> <a class="pill" href="/">' + t.back + '</a></p>';
      $('#form').replaceWith(card);
      card.querySelector('#again').addEventListener('click', () => location.reload());
    } catch (err) {
      msg.textContent = t.bad;
      msg.classList.add('bad');
      btn.disabled = false;
      btn.textContent = t.send;
    }
  }

  $('#langBtn').addEventListener('click', () => {
    localStorage.setItem('fi-lang', lang() === 'tr' ? 'en' : 'tr');
    paint();
  });
  $('#form').addEventListener('submit', send);
  paint();
})();
