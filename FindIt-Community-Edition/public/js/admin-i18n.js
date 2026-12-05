(()=>{'use strict';
const KEY='fi-lang';
const lang=()=>localStorage.getItem(KEY)==='tr'?'tr':'en';
const D={
'FindIt — back to main page':'FindIt, ana sayfaya dön','ADMIN CONSOLE':'YÖNETİM KONSOLU','↗ Main website':'↗ Ana site','◈ Overview':'◈ Genel bakış','▤ Reports':'▤ Bildirimler','♙ Users':'♙ Kullanıcılar','★ Feedback':'★ Geri bildirim','☏ Support tickets':'☏ Destek talepleri','◷ Customer history':'◷ Müşteri geçmişi','◷ Activity':'◷ Etkinlik','ADMINISTRATOR ACCESS ONLY':'SADECE YÖNETİCİ ERİŞİMİ',
'COMMAND CENTER / 2026':'KOMUTA MERKEZİ / 2026','Control Center':'Kontrol Merkezi','Moderate community reports and monitor platform activity.':'Topluluk bildirimlerini denetle ve platform etkinliğini izle.','Sign out':'Çıkış yap','Admin sign in':'Yönetici girişi','Sign in with an administrator account.':'Yönetici hesabıyla giriş yap.','Access dashboard ↗':'Panele gir ↗',
'Platform overview':'Platform özeti','Report moderation':'Bildirim yönetimi','Registered users':'Kayıtlı kullanıcılar','Feedback moderation':'Geri bildirim yönetimi','Customer service · Tickets':'Müşteri hizmetleri · Talepler','Activity timeline':'Etkinlik akışı','Customer history':'Müşteri geçmişi',
'Select “View history” next to a customer to see their reports, reviews, support requests and timeline.':'Bir müşterinin bildirimlerini, yorumlarını, destek taleplerini ve geçmişini görmek için yanındaki “Geçmişi gör” düğmesine bas.','Select a customer above.':'Yukarıdan bir müşteri seç.',
'Report':'Bildirim','Type':'Tür','Location':'Konum','Status':'Durum','Actions':'İşlemler','Name':'Ad','Email':'E-posta','Student no':'Öğrenci no','Role':'Rol','History':'Geçmiş',
'All reports':'Tüm bildirimler','Lost items':'Kayıp eşyalar','Found items':'Bulunan eşyalar','Members':'Üyeler','Reviews':'Yorumlar','Support tickets':'Destek talepleri','Live platform data':'Canlı platform verisi',
'Resolve':'Çözüldü','Reopen':'Yeniden aç','Delete':'Sil','View history':'Geçmişi gör','No reports found.':'Bildirim bulunamadı.','No users found.':'Kullanıcı bulunamadı.','No reviews.':'Yorum yok.','No tickets.':'Talep yok.','No recent activity':'Yakın zamanda etkinlik yok','No history yet.':'Henüz geçmiş yok.','No customer matches.':'Eşleşen müşteri yok.',
'Hide review':'Yorumu gizle','Publish review':'Yorumu yayınla','Delete review':'Yorumu sil','SAMPLE':'ÖRNEK','REAL':'GERÇEK','published':'yayında','hidden':'gizli','open':'açık','resolved':'çözüldü','in progress':'işlemde','lost':'kayıp','found':'bulundu','member':'üye','admin':'yönetici','Reply':'Yanıt','Save response':'Yanıtı kaydet','Customer timeline':'Müşteri geçmişi akışı',
'Electronics':'Elektronik','Accessories':'Aksesuarlar','Keys':'Anahtarlar','Bags':'Çantalar','Documents':'Belgeler','Other':'Diğer',
'User deleted':'Kullanıcı silindi','Saved':'Kaydedildi','Request failed':'İstek başarısız','Please sign in':'Lütfen giriş yap','Incorrect email or password':'E-posta veya şifre hatalı','You are not admin here':'Burada yönetici değilsiniz','This account does not have admin access':'Bu hesabın yönetici erişimi yok','Admin account required':'Yönetici hesabı gerekli'
};
const P={'Admin email':'Yönetici e-postası','Password':'Şifre','Search reports...':'Bildirimlerde ara...','Search by name, email or student number...':'Ad, e-posta veya öğrenci numarasına göre ara...','Write a response...':'Bir yanıt yaz...'};
const rx=[
[/^(\d+) reports$/,'$1 bildirim'],[/^(\d+) reviews$/,'$1 yorum'],[/^(\d+) support tickets$/,'$1 destek talebi'],
[/^(Electronics|Accessories|Keys|Bags|Documents|Other) · (\d+)$/,(m,a,b)=>D[a]+' · '+b],
[/^(.*) · (Joined|Published|Verified|Feedback|Support request|Password|Accepted proof|Rejected proof|delete)$/,null]
];
const act={'Joined':'Katıldı','Published':'Yayınladı','Verified':'Doğruladı','Feedback':'Geri bildirim','Support request':'Destek talebi','Password':'Şifre','Accepted proof':'Kanıtı kabul etti','Rejected proof':'Kanıtı reddetti','delete':'Sildi','Created an account':'Hesap oluşturdu','Email verified':'E-posta doğrulandı'};
const orig=new WeakMap(),origAttr=new WeakMap();
function tr(s){const t=s.trim();if(!t)return s;let r=D[t];if(r===undefined){for(const [re,f] of rx){if(f===null)continue;if(re.test(t)){r=t.replace(re,f);break}}}
if(r===undefined){const m=t.match(/^(.*) · (Joined|Published|Verified|Feedback|Support request|Password|Accepted proof|Rejected proof|delete)$/);if(m)r=m[1]+' · '+act[m[2]]}
if(r===undefined&&act[t])r=act[t];
if(r===undefined)return s;return s.replace(t,r)}
let busy=false;
function walk(root){const en=lang()==='en';const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];while(w.nextNode())nodes.push(w.currentNode);
for(const n of nodes){const p=n.parentElement;if(!p||/SCRIPT|STYLE|TEXTAREA/.test(p.tagName))continue;const cur=n.nodeValue;
if(en){if(orig.has(n)&&n.nodeValue!==orig.get(n)){n.nodeValue=orig.get(n)}continue}
if(!orig.has(n)||!(tr(orig.get(n))===cur))orig.set(n,cur);const o=orig.get(n);const r=tr(o);if(r!==cur)n.nodeValue=r}
root.querySelectorAll('[placeholder]').forEach(e=>{if(!origAttr.has(e))origAttr.set(e,e.getAttribute('placeholder'));const o=origAttr.get(e);const v=en?o:(P[o]||o);if(e.getAttribute('placeholder')!==v)e.setAttribute('placeholder',v)});
document.documentElement.lang=lang();
if(lang()==='tr'){document.title='FindIt | Yönetim Merkezi'}else{document.title='FindIt | Admin Control Center'}}
function run(){if(busy)return;busy=true;try{walk(document.body)}finally{busy=false}}
function toggle(){const h=document.querySelector('main header');if(!h||document.getElementById('fiLangBtn'))return;const b=document.createElement('button');b.id='fiLangBtn';b.type='button';b.textContent='EN / TR';b.style.cssText='margin-right:8px';b.addEventListener('click',()=>{localStorage.setItem(KEY,lang()==='tr'?'en':'tr');run()});const lo=document.getElementById('logout');lo.parentNode.insertBefore(b,lo)}
const oc=window.confirm;window.confirm=function(m){const M={'Delete this user and all their reports, reviews and tickets?':'Bu kullanıcı ve tüm bildirimleri, yorumları ve talepleri silinsin mi?','Delete this review permanently?':'Bu yorum kalıcı olarak silinsin mi?','Permanently delete this report?':'Bu bildirim kalıcı olarak silinsin mi?'};return oc.call(window,lang()==='tr'&&M[m]?M[m]:m)};
new MutationObserver(()=>{if(!busy&&lang()==='tr')setTimeout(run,0)}).observe(document.body,{childList:true,subtree:true,characterData:true});
toggle();run();
})();
