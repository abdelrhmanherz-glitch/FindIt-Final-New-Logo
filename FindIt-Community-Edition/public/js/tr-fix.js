/* FindIt: translates leftover English UI text to Turkish when the language is TR. */
(function () {
  'use strict';
  var CATFIX={'Elektronik':'Electronics','Aksesuarlar':'Accessories','Anahtarlar':'Keys','Çantalar':'Bags','Belgeler':'Documents','Diğer':'Other'};
  function fixOpts(){document.querySelectorAll('option:not([value])').forEach(function(o){var t=o.textContent.trim();o.setAttribute('value',Object.prototype.hasOwnProperty.call(CATFIX,t)?CATFIX[t]:t);});}
  new MutationObserver(fixOpts).observe(document.documentElement,{childList:true,subtree:true});
  fixOpts();
  var P = [
    // [english, turkish, optional older turkish text to also fix]
    ['COMMUNITY FEEDBACK', 'TOPLULUK GERİ BİLDİRİMİ'],
    ['What our community says', 'Topluluğumuz ne diyor'],
    ['Reviews from the FindIt campus community.', 'FindIt kampüs topluluğundan yorumlar.'],
    ['See all reviews & leave feedback', 'Tüm yorumları gör ve geri bildirim bırak'],
    ['Share feedback', 'Geri bildirim paylaş'],
    ['Community review', 'Topluluk yorumu'],
    ['MY WORKSPACE', 'ÇALIŞMA ALANIM'],
    ['Manage your reports and discover potential matches.', 'Bildirimlerini yönet ve olası eşleşmeleri keşfet.'],
    ['New report', 'Yeni bildirim'],
    ['My reports', 'Bildirimlerim'],
    ['Published reports', 'Yayınlanan bildirimler'],
    ['Open reports', 'Açık bildirimler'],
    ['Still looking for a match', 'Hâlâ eşleşme aranıyor'],
    ['Recent activity', 'Son etkinlikler'],
    ['e.g. Black backpack', 'örn. Siyah sırt çantası'],
    ['e.g. Main Library', 'örn. Ana Kütüphane'],
    ['Color, brand, identifying details...', 'Renk, marka, ayırt edici detaylar...'],
    ['Photo (optional)', 'Fotoğraf (isteğe bağlı)'],
    ['Could not use this photo. Try a smaller one.', 'Bu fotoğraf kullanılamadı. Daha küçük bir tane dene.'],
    ['SMART DISCOVERY LAB', 'AKILLI KEŞİF LABORATUVARI'],
    ['AI Studio', 'Yapay Zekâ Stüdyosu'],
    ['Explore intelligent matching suggestions and ask the FindIt assistant.', 'Akıllı eşleştirme önerilerini keşfet ve FindIt asistanına sor.'],
    ['Open assistant', 'Asistanı aç'],
    ['Explore reports', 'Bildirimleri keşfet'],
    ['Explainable rule-based scoring, not a trained AI model or verified identification.', 'Açıklanabilir kural tabanlı puanlama; eğitilmiş bir yapay zekâ modeli veya doğrulanmış kimlik tespiti değildir.'],
    ['Potential reunions', 'Olası kavuşmalar'],
    ['Ranked using category, shared description words and location.', 'Kategori, ortak açıklama kelimeleri ve konuma göre sıralanır.'],
    ['similarity score', 'benzerlik puanı'],
    ['LOST', 'KAYIP'],
    ['FOUND', 'BULUNDU'],
    ['Same category', 'Aynı kategori'],
    ['Same location', 'Aynı konum'],
    ['View related matches', 'İlgili eşleşmeleri gör'],
    ['No potential matches yet. Add a lost and a found report to see suggestions.', 'Henüz olası eşleşme yok. Önerileri görmek için bir kayıp ve bir bulunan bildirimi ekle.'],
    ['FindIt Assistant', 'FindIt Asistanı'],
    ['Get help with reporting, searching, accounts and matching.', 'Bildirim, arama, hesap ve eşleştirme konularında yardım al.'],
    ['Start a conversation', 'Sohbet başlat'],
    ['COMMUNITY VOICES', 'TOPLULUK SESLERİ'],
    ['Customer feedback', 'Müşteri geri bildirimi'],
    ['Reviews from our campus community.', 'Kampüs topluluğumuzdan yorumlar.'],
    ['Share your experience', 'Deneyimini paylaş'],
    ['Rating', 'Puan'],
    ['Your feedback', 'Geri bildirimin'],
    ['Excellent', 'Harika'],
    ['Good', 'İyi'],
    ['Average', 'Orta'],
    ['Needs improvement', 'Geliştirilmeli'],
    ['Poor', 'Kötü'],
    ['Tell us what worked and what we can improve...', 'Neyin iyi çalıştığını ve neyi geliştirebileceğimizi anlat...'],
    ['Submit feedback', 'Geri bildirimi gönder'],
    ['Sign in to leave a review.', 'Yorum bırakmak için giriş yap.'],
    ['Sign in', 'Giriş yap'],
    ['LIVE ANALYTICS', 'CANLI ANALİZ'],
    ['Sending...', 'Gönderiliyor...'],
    ['Thanks for your feedback!', 'Geri bildirimin için teşekkürler!'],
    ['Support ticket created!', 'Destek talebi oluşturuldu!'],
    ['Report published!', 'Bildirim yayınlandı!'],
    ['Updated successfully', 'Başarıyla güncellendi'],
    ['Delete this report?', 'Bu bildirim silinsin mi?'],
    ['Request failed', 'İstek başarısız', 'Istek basarisiz'],
    ['Electronics', 'Elektronik'],
    ['Accessories', 'Aksesuarlar'],
    ['Keys', 'Anahtarlar'],
    ['Bags', 'Çantalar'],
    ['Documents', 'Belgeler'],
    ['Other', 'Diğer'],
    ['Contact email', 'İletişim e-postası'],
    ['Contact phone', 'İletişim telefonu'],
    ['Please fill at least one: email or phone', 'En az birini doldur (e-posta veya telefon)', 'En az birini doldurun (e-posta veya telefon)'],
    ['At least one is required', 'En az biri zorunlu'],
    ['No contact details for this item.', 'Bu ilan için iletişim bilgisi yok.'],
    ['Contact', 'İletişim'],
    ['Send email', 'E-posta gönder'],
    ['Call', 'Ara'],
    ['Close', 'Kapat'],
    ['Prove it is yours', 'Senin olduğunu kanıtla', 'Sizin olduğunu kanıtlayın'],
    ['Write a detail only the real owner would know (a hidden detail, a receipt, a serial number...)', 'Sadece gerçek sahibinin bileceği bir detay yaz (gizli bir detay, fiş, seri numarası...)', 'Sadece gerçek sahibinin bileceği bir detay yazın (gizli bir detay, fiş, seri numarası...)'],
    ['e.g. the case is red inside, scratch on the left side', 'örn. kılıfın içi kırmızı, sol tarafta çizik var'],
    ['Send proof', 'Kanıtı gönder'],
    ['Waiting for the finder to review', 'Bulan kişinin incelemesi bekleniyor'],
    ['Proof accepted! Contact:', 'Kanıt kabul edildi! İletişim:'],
    ['No proofs yet.', 'Henüz kanıt yok.'],
    ['Sign in to prove this item is yours.', 'Bu eşyanın senin olduğunu kanıtlamak için giriş yap.', 'Bu eşyanın sizin olduğunu kanıtlamak için giriş yapın.'],
    ['Proof correct', 'Kanıt doğru'],
    ['Proof wrong', 'Kanıt yanlış'],
    ['Proofs', 'Kanıtlar'],
    ['Too many wrong proofs.', 'Çok fazla yanlış kanıt.'],
    ['Action failed', 'İşlem başarısız', 'İşlem başarısız'],
    ['Login type', 'Giriş türü', 'Giris turu'],
    ['Student', 'Öğrenci', 'Ogrenci'],
    ['Guest', 'Misafir'],
    ['Student number', 'Öğrenci numarası', 'Ogrenci numarasi'],
    ['Phone number', 'Telefon numarası', 'Telefon numarasi'],
    ['Forgot password?', 'Şifremi unuttum', 'Sifremi unuttum'],
    ['Send code', 'Kod gönder', 'Kod gonder'],
    ['Code from email', 'E-postadaki kod'],
    ['New password (min 8)', 'Yeni şifre (en az 8)', 'Yeni sifre (en az 8)'],
    ['Change password', 'Şifreyi değiştir', 'Sifreyi degistir'],
    ['Back', 'Geri'],
    ['Email address', 'E-posta adresi'],
    ['Password changed. You can sign in now.', 'Şifre değişti. Şimdi giriş yapabilirsin.', 'Sifre degisti. Simdi giris yapabilirsiniz.'],
    ['Verification code', 'Doğrulama kodu', 'Dogrulama kodu'],
    ['Activate account', 'Hesabı etkinleştir', 'Hesabi ac'],
    ['Admin Control Center', 'Yönetim Merkezi'],
    ['University Edition', 'Üniversite Sürümü'],
    ['Student project', 'Öğrenci projesi'],
    ['No lost item on campus should go unclaimed.', 'Kampüste kaybolan hiçbir eşya sahipsiz kalmasın.'],
    ['Follow and contact us', 'Bizi takip edin ve bize ulaşın', 'Bizi takip edin ve ulasin'],
    ['AI-powered campus guide', 'Yapay zekâ destekli kampüs rehberi'],
    ['Open FindIt assistant', 'FindIt asistanını aç'],
    ['Close assistant', 'Asistanı kapat'],
    ['Toggle theme', 'Temayı değiştir'],
    ['Go to main page', 'Ana sayfaya git'],
    ['Ask anything...', 'Her şeyi sor...'],
    ['Connection error', 'Bağlantı hatası'],
    ['Error', 'Hata'],
    ['System', 'Sistem'],
    ['Feedback', 'Geri bildirim'],
    ['Support request', 'Destek talebi'],
    ['Deleted review', 'Yorum silindi'],
    ['Moderated feedback', 'Geri bildirim denetlendi'],
    ['Support updated', 'Destek güncellendi'],
    ['Deleted user', 'Kullanıcı silindi'],
    ['Joined', 'Katıldı'],
    ['Published', 'Yayınladı'],
    ['Accepted proof', 'Kanıtı kabul etti'],
    ['Rejected proof', 'Kanıtı reddetti'],
    ['Password was reset', 'Şifre sıfırlandı'],
    ['Password', 'Şifre'],
    ['Verified', 'Doğrulandı'],
    ['Email verified', 'E-posta doğrulandı'],
    ['A member', 'Bir üye'],
    ['Created an account', 'Hesap oluşturdu'],
    ['resolve', 'Çözüldü olarak işaretledi'],
    ['reopen', 'Yeniden açtı'],
    ['delete', 'Sildi'],
    ['open', 'açık'],
    ['in progress', 'işlemde'],
    ['closed', 'kapalı'],
    ['resolved', 'çözüldü'],
    ['answered', 'yanıtlandı'],
    ['pending', 'beklemede'],
    ['Please sign in', 'Lütfen giriş yap'],
    ['Incorrect email or password', 'E-posta veya şifre hatalı'],
    ['Email already registered', 'Bu e-posta zaten kayıtlı'],
    ['Enter a name, valid email and password of at least 8 characters', 'Bir ad, geçerli bir e-posta ve en az 8 karakterlik şifre gir'],
    ['Please add a contact email or phone number', 'Lütfen bir iletişim e-postası veya telefon numarası ekle'],
    ['Invalid contact email', 'Geçersiz iletişim e-postası'],
    ['Invalid contact phone number', 'Geçersiz iletişim telefon numarası'],
    ['Please complete valid item details', 'Lütfen eşya bilgilerini doğru şekilde doldur'],
    ['Choose 1–5 stars and write 10–600 characters', '1–5 yıldız seç ve 10–600 karakter yaz'],
    ['Please enter a subject and message (10–1200 characters)', 'Lütfen bir konu ve mesaj yaz (10–1200 karakter)'],
    ['Sign in to contact support', 'Destekle iletişime geçmek için giriş yap'],
    ['Sign in to leave feedback', 'Geri bildirim bırakmak için giriş yap'],
    ['Sign in to view your tickets', 'Taleplerini görmek için giriş yap'],
    ['Message must be 1–500 characters.', 'Mesaj 1–500 karakter olmalı.'],
    ['Chat limit reached. Please try again in a few minutes.', 'Sohbet sınırına ulaşıldı. Lütfen birkaç dakika sonra tekrar dene.'],
    ['Item not found', 'Eşya bulunamadı'],
    ['Not found', 'Bulunamadı'],
    ['Not authorized', 'Yetkin yok'],
    ['Forbidden', 'Erişim reddedildi'],
    ['Admin only', 'Sadece yönetici'],
    ['Only the finder can decide', 'Sadece bulan kişi karar verebilir'],
    ['Proofs are for found items only', 'Kanıt sadece bulunan eşyalar için gönderilir'],
    ['This is your own post', 'Bu senin kendi ilanın'],
    ['Too many wrong proofs', 'Çok fazla yanlış kanıt'],
    ['Write 5 to 400 characters', '5 ile 400 karakter arasında yaz'],
    ['You already sent a proof', 'Zaten bir kanıt gönderdin'],
    ['Already decided', 'Zaten karara bağlandı'],
    ['Method not allowed', 'Bu işleme izin verilmiyor'],
    ['Endpoint not found', 'Sayfa bulunamadı'],
    ['The dashboard makes it easy to track my items.', 'Panel, eşyalarımı takip etmeyi çok kolaylaştırıyor.'],
    ['Customer support explained the next steps clearly.', 'Müşteri hizmetleri sonraki adımları net bir şekilde anlattı.'],
    ['The matching suggestions gave me a useful place to start.', 'Eşleştirme önerileri bana başlamak için faydalı bir yol gösterdi.'],
    ['Clean interface and quick updates on my report.', 'Temiz bir arayüz ve bildirimimle ilgili hızlı güncellemeler.'],
    ['I found my bag after checking the found items page.', 'Bulunan eşyalar sayfasına baktıktan sonra çantamı buldum.'],
    ['Easy to report my missing headphones. The search filters were very helpful.', 'Kayıp kulaklığımı bildirmek çok kolaydı. Arama filtreleri çok işime yaradı.'],
    ['The site works well on my phone.', 'Site telefonumda gayet iyi çalışıyor.'],
    ['Helpful notifications and a simple reporting process.', 'Yararlı uyarılar ve basit bir bildirim süreci.'],
    ['The category filters helped me locate the right listing.', 'Kategori filtreleri doğru ilanı bulmama yardımcı oldu.'],
    ['I submitted a report in less than two minutes.', 'İki dakikadan kısa sürede bir bildirim oluşturdum.'],
    ['Very useful for our university community.', 'Üniversite topluluğumuz için çok faydalı.'],
    ['I like being able to see lost and found reports together.', 'Kayıp ve bulunan bildirimlerini bir arada görebilmeyi seviyorum.'],
    ['I found  my bag !!', 'Çantamı buldum!!']
  ];
  var RX = [
    [/^Welcome back, (.+) \u2726$/, 'Tekrar hoş geldin, $1 \u2726'],
    [/^Welcome, (.+)$/, 'Hoş geldin, $1'],
    [/^Server connection failed: (.*)$/, 'Sunucu bağlantısı başarısız: $1'],
    [/^(\d+) reviews? \u00b7 \u2605 (.+)$/, '$1 yorum \u00b7 \u2605 $2'],
    [/^(\d+) suggestions?$/, '$1 öneri'],
    [/^(\d+) shared description terms?$/, '$1 ortak açıklama kelimesi'],
    [/^Submitted (\d) star review$/, '$1 yıldızlı yorum gönderdi'],
    [/^\u2316 Location: (.*)$/, '\u2316 Konum: $1'],
    [/^Date: (.*)$/, 'Tarih: $1'],
    [/^Wrong proof \u00d7(\d+)$/, 'Yanlış kanıt \u00d7$1'],
    [/^\u2713 Proof accepted! Contact: Owner email: (.*)$/, '\u2713 Kanıt kabul edildi! İletişim: Sahibinin e-postası: $1'],
    [/^Owner email:$/, 'Sahibinin e-postası:']
  ];
  var M = {}, REV = {};
  P.forEach(function (p) {
    M[p[0]] = p[1]; REV[p[1]] = p[0];
    if (p[2]) { M[p[2]] = p[1]; REV[p[2]] = p[0]; }
  });
  function lang() { return localStorage.getItem('fi-lang') === 'tr' ? 'tr' : 'en'; }
  function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  function conv(s, toTR) {
    var D = toTR ? M : REV;
    if (has(D, s)) return D[s];
    if (toTR) for (var i = 0; i < RX.length; i++) if (RX[i][0].test(s)) return s.replace(RX[i][0], RX[i][1]);
    return null;
  }
  function xlate(str, toTR) {
    var m = str.match(/^(\s*)([\s\S]*?)(\s*)$/);
    var core = m[2];
    if (!core) return str;
    var r = conv(core, toTR);
    if (r !== null) return m[1] + r + m[3];
    if (core.indexOf(' \u00b7 ') > 0) {
      var ch = false, parts = core.split(' \u00b7 ').map(function (p) { var q = xlate(p, toTR); if (q !== p) ch = true; return q; });
      if (ch) return m[1] + parts.join(' \u00b7 ') + m[3];
    }
    var mm = core.match(/^([^\p{L}\p{N}]*)([\s\S]*?)((?:\s*[\u2192\u2197*])*)$/u);
    if (mm && mm[2] && (mm[1] || mm[3])) {
      var r2 = conv(mm[2], toTR);
      if (r2 !== null) return m[1] + mm[1] + r2 + mm[3] + m[3];
    }
    return str;
  }
  var SKIP = 'script,style,textarea,title,.item-card h3,.item-card p,.mini-match strong,.ticket-card > strong,.ticket-card > p,.support-reply';
  var ATTRS = ['placeholder', 'aria-label', 'title'];
  function run() {
    var toTR = lang() === 'tr';
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null), n, list = [];
    while ((n = w.nextNode())) list.push(n);
    list.forEach(function (n) {
      var p = n.parentNode;
      if (!p || (p.closest && p.closest(SKIP))) return;
      var v = n.nodeValue, r = xlate(v, toTR);
      if (r !== v) n.nodeValue = r;
    });
    document.querySelectorAll('[placeholder],[aria-label],[title]').forEach(function (el) {
      ATTRS.forEach(function (a) {
        var v = el.getAttribute(a);
        if (v) { var r = xlate(v, toTR); if (r !== v) el.setAttribute(a, r); }
      });
    });
    var t = toTR ? 'FindIt Ultimate \u2014 Her eşyanın eve dönen bir yolu var.' : 'FindIt Ultimate \u2014 Every item has a way home.';
    if (document.title !== t) document.title = t;
  }
  var pending = false;
  function schedule() { if (pending) return; pending = true; setTimeout(function () { pending = false; run(); }, 0); }
  new MutationObserver(schedule).observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  var oa = window.alert, oc = window.confirm;
  window.alert = function (m) { return oa.call(window, lang() === 'tr' ? xlate(String(m), true) : m); };
  window.confirm = function (m) { return oc.call(window, lang() === 'tr' ? xlate(String(m), true) : m); };
  var of = window.fetch;
  window.fetch = function (u, o) {
    try {
      if (lang() === 'tr' && u === '/api/ai/chat' && o && o.body) {
        var b = JSON.parse(o.body);
        if (typeof b.message === 'string' && b.message.length <= 440) {
          b.message += '\n(Lütfen Türkçe yanıtla.)';
          o = Object.assign({}, o, { body: JSON.stringify(b) });
        }
      }
    } catch (e) {}
    return of.call(window, u, o);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
})();

/* FindIt: draggable assistant launcher (mouse + touch). Position is remembered and kept on screen. */
(function () {
  'use strict';
  var dock = document.getElementById('assistantDock');
  var btn = document.getElementById('chatLauncher');
  var win = document.getElementById('chatWindow');
  if (!dock || !btn) return;
  var M = 8, KEY = 'fi-chat-pos';
  function clamp(x, y) {
    var r = dock.getBoundingClientRect();
    return [Math.max(M, Math.min(x, window.innerWidth - r.width - M)),
            Math.max(M, Math.min(y, window.innerHeight - r.height - M))];
  }
  function place(x, y) {
    var p = clamp(x, y);
    dock.style.left = p[0] + 'px'; dock.style.top = p[1] + 'px';
    dock.style.right = 'auto'; dock.style.bottom = 'auto';
  }
  function fit() {
    if (!win || win.hidden) return;
    win.style.top = ''; win.style.bottom = ''; win.style.right = ''; win.style.left = ''; win.style.height = '';
    var r = dock.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
    var wh = Math.min(550, vh - 110), ww = Math.min(390, vw - 24);
    if (r.top < wh + 40 && vh - r.bottom > r.top) { win.style.top = '64px'; win.style.bottom = 'auto'; }
    var left = r.right - ww;
    if (left < 12) win.style.right = (left - 12) + 'px';
    var wr = win.getBoundingClientRect();
    if (wr.top < 8) win.style.height = Math.max(180, wr.bottom - 8) + 'px';
    else if (wr.bottom > vh - 8) win.style.height = Math.max(180, vh - 8 - wr.top) + 'px';
  }
  try {
    var s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && isFinite(s.x) && isFinite(s.y)) place(s.x, s.y);
  } catch (e) {}
  window.addEventListener('resize', function () {
    if (dock.style.left) { var r = dock.getBoundingClientRect(); place(r.left, r.top); }
    fit();
  });
  if (win) new MutationObserver(fit).observe(win, { attributes: true, attributeFilter: ['hidden'] });
  var sx, sy, ox, oy, pid = null, moved = false;
  btn.style.touchAction = 'none';
  btn.addEventListener('pointerdown', function (e) {
    pid = e.pointerId; sx = e.clientX; sy = e.clientY; moved = false;
    var r = dock.getBoundingClientRect(); ox = r.left; oy = r.top;
    try { btn.setPointerCapture(pid); } catch (err) {}
  });
  btn.addEventListener('pointermove', function (e) {
    if (pid === null || e.pointerId !== pid) return;
    var dx = e.clientX - sx, dy = e.clientY - sy;
    if (!moved && Math.abs(dx) + Math.abs(dy) < 7) return;
    moved = true;
    place(ox + dx, oy + dy); fit();
  });
  function up(e) {
    if (pid === null || e.pointerId !== pid) return;
    pid = null;
    if (moved) {
      var r = dock.getBoundingClientRect();
      try { localStorage.setItem(KEY, JSON.stringify({ x: r.left, y: r.top })); } catch (err) {}
    }
  }
  btn.addEventListener('pointerup', up);
  btn.addEventListener('pointercancel', up);
  document.addEventListener('click', function (e) {
    if (moved && (e.target === btn || btn.contains(e.target))) {
      moved = false; e.preventDefault(); e.stopPropagation();
    }
  }, true);
})();
