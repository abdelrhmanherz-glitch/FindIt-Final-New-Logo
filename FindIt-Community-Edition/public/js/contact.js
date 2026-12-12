(()=>{'use strict';
const isTR=()=>(localStorage.getItem('fi-lang')||'en')==='tr';
const fdate=d=>{try{return new Date(d).toLocaleDateString(isTR()?'tr-TR':'en-US',{month:'short',day:'numeric',year:'numeric'})}catch(e){return d}};
const LT={ce:'İletişim e-postası',cp:'İletişim telefonu',need:'En az birini doldurun (e-posta veya telefon)',hint:'En az biri zorunlu',none:'Bu ilan için iletişim bilgisi yok.',contact:'İletişim',mail:'E-posta gönder',call:'Ara',wa:'WhatsApp',close:'Kapat',lost:'KAYIP',found:'BULUNDU',loc:'Konum',date:'Tarih',
proofTitle:'Sizin olduğunu kanıtlayın',proofHint:'Sadece gerçek sahibinin bileceği bir detay yazın (gizli bir detay, fiş, seri numarası...)',proofPh:'örn. kılıfın içi kırmızı, sol tarafta çizik var',send:'Kanıtı gönder',pending:'Bulan kişinin incelemesi bekleniyor',accepted:'Kanıt kabul edildi! İletişim:',wrong:'Yanlış kanıt',noneYet:'Henüz kanıt yok.',signinProof:'Bu eşyanın sizin olduğunu kanıtlamak için giriş yapın.',correct:'Kanıt doğru',wrongBtn:'Kanıt yanlış',proofs:'Kanıtlar',ownerContact:'Sahibinin e-postası:',tooMany:'Çok fazla yanlış kanıt.',failed:'İşlem başarısız',signinContact:'İletişim bilgisini görmek için giriş yapın.',rpBtn:'Bu ilanı bildir',rpTitle:'Şüpheli ilan veya sahiplenme',rpReason:'Neden',rpFalse:'Yanlış sahiplenme (eşya benim)',rpFake:'Sahte ilan',rpWrong:'Yanlış bilgi',rpOther:'Diğer',rpNote:'Kısa açıklama (isteğe bağlı)',rpSend:'Bildirimi gönder',rpDone:'Bildiriminiz yöneticiye iletildi.',rpSignin:'Bildirmek için giriş yapın.',disputed:'Önceki sahiplenmeniz yönetici tarafından itiraz edildi.'},LE={ce:'Contact email',cp:'Contact phone',need:'Please fill at least one: email or phone',hint:'At least one is required',none:'No contact details for this item.',contact:'Contact',mail:'Send email',call:'Call',wa:'WhatsApp',close:'Close',lost:'LOST',found:'FOUND',loc:'Location',date:'Date',
proofTitle:'Prove it is yours',proofHint:'Write a detail only the real owner would know (a hidden detail, a receipt, a serial number...)',proofPh:'e.g. the case is red inside, scratch on the left side',send:'Send proof',pending:'Waiting for the finder to review',accepted:'Proof accepted! Contact:',wrong:'Wrong proof',noneYet:'No proofs yet.',signinProof:'Sign in to prove this item is yours.',correct:'Proof correct',wrongBtn:'Proof wrong',proofs:'Proofs',ownerContact:'Owner email:',tooMany:'Too many wrong proofs.',failed:'Action failed',signinContact:'Sign in to see the contact details.',rpBtn:'Report this post',rpTitle:'Suspicious post or claim',rpReason:'Reason',rpFalse:'False claim (the item is mine)',rpFake:'Fake post',rpWrong:'Wrong information',rpOther:'Other',rpNote:'Short note (optional)',rpSend:'Send report',rpDone:'Your report was sent to the admin.',rpSignin:'Sign in to report.',disputed:'Your earlier claim was disputed by an admin.'};
const L=new Proxy({},{get:(_,k)=>(isTR()?LT:LE)[k]});
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const st=document.createElement('style');
st.textContent='.item-card{cursor:pointer}.ct-img{width:100%;max-height:260px;object-fit:cover;border-radius:14px;margin-bottom:12px;background:#0003}.ct-row{margin:8px 0}.ct-box{margin-top:14px;padding:14px;border-radius:14px;border:1px solid var(--border,#456)}.ct-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.ct-btns a,.ct-btns button{text-decoration:none;padding:9px 14px;border-radius:12px;border:1px solid var(--border,#456);color:inherit;font-weight:700;font-size:13px;background:transparent;cursor:pointer}.ct-err{color:#ff6b6b;font-weight:700;font-size:13px;margin:0 0 12px}.ct-ta{width:100%;box-sizing:border-box;border-radius:10px;padding:8px;border:1px solid var(--border,#456);background:transparent;color:inherit;font:inherit;margin-top:6px}.ct-ok{color:#7bd88f}.ct-bad{color:#ff6b6b}'+
/* magnifier lens frame around the ad popup */
'.lens-frame{position:relative;width:min(560px,100%);padding:11px;border-radius:32px;overflow:visible;'+
  'background:linear-gradient(150deg,rgba(255,255,255,.9),rgba(255,255,255,.22) 20%,rgba(255,255,255,0) 46%),'+
    'linear-gradient(140deg,#eef4f7,#a9bcc7 10%,#5f7480 26%,#e4eef3 42%,#6b8090 56%,#a3b7c3 72%,#42545f);'+
  'box-shadow:0 0 0 1.5px rgba(28,42,52,.85),0 0 0 3px rgba(255,255,255,.12),0 26px 52px rgba(3,16,26,.45),0 6px 14px rgba(3,16,26,.3)}'+
'.lens-frame .modal{width:100%;max-height:calc(90vh - 22px);border:0;border-radius:24px;padding:26px;'+
  'box-shadow:inset 0 0 0 1px rgba(255,255,255,.55),inset 0 3px 10px rgba(3,18,28,.24),inset 0 -1px 0 rgba(255,255,255,.3)}'+
'.lens-frame .lens-handle{position:absolute;right:-90.6px;bottom:-2.1px;width:100px;height:23px;'+
  'transform:rotate(45deg);transform-origin:0 50%;pointer-events:none}'+
'.lens-frame .lens-bar{position:absolute;inset:0;border-radius:0 11px 11px 0;'+
  'background:linear-gradient(180deg,#4b5157,#191d21 42%,#05070a);'+
  'box-shadow:inset 0 1px 0 rgba(255,255,255,.3),0 0 0 1px rgba(0,0,0,.65),0 6px 12px rgba(3,16,26,.35)}'+
'.lens-frame .lens-collar{position:absolute;left:0;top:-4px;width:13px;height:31px;border-radius:4px;'+
  'background:linear-gradient(180deg,#3a4147,#14181c 55%,#05070a);'+
  'box-shadow:inset 0 1px 0 rgba(255,255,255,.45),inset 0 0 0 1px rgba(255,255,255,.18),0 0 0 1px rgba(0,0,0,.7),0 4px 10px rgba(3,16,26,.4)}'+
'@media(max-width:700px){'+
  '.lens-frame{width:100%;padding:9px;border-radius:26px}'+
  '.lens-frame .modal{padding:18px;border-radius:19px;max-height:calc(90vh - 18px)}'+
  '.lens-frame .lens-handle{right:-46.4px;width:54px;height:17px;bottom:-.9px}'+
  '.lens-frame .lens-bar{border-radius:0 8px 8px 0}'+
  '.lens-frame .lens-collar{left:0;width:11px;height:25px;top:-4px}'+
  '#ctOverlay{padding:18px 40px 26px 14px}'+
'}';
document.head.appendChild(st);
function addFields(){
  const f=document.getElementById('reportForm');
  if(!f||f.querySelector('[name="contactEmail"]')||f.querySelector('[name="contactRoom"]'))return;
  const grid=f.querySelector('.form-grid');if(!grid)return;
  const mk=(label,name,type,ph)=>{const d=document.createElement('div');d.className='form-group span2';d.innerHTML='<label>'+label+' *</label><input class="field" name="'+name+'" type="'+type+'" maxlength="'+(type==='email'?120:30)+'" placeholder="'+ph+'">';return d};
  grid.appendChild(mk(L.ce,'contactEmail','email','name@example.com'));
  grid.appendChild(mk(L.cp,'contactPhone','tel','+90 5xx xxx xx xx'));
  const p=document.createElement('p');p.className='form-tip';p.textContent='* '+L.hint;grid.appendChild(p);
}
new MutationObserver(addFields).observe(document.body,{childList:true,subtree:true});addFields();
document.addEventListener('submit',e=>{
  const f=e.target;if(!f||f.id!=='reportForm')return;
  if(f.querySelector('[name="contactRoom"]'))return;
  const em=(f.querySelector('[name="contactEmail"]')||{}).value||'',ph=(f.querySelector('[name="contactPhone"]')||{}).value||'';
  if(!em.trim()&&!ph.trim()){
    e.preventDefault();e.stopImmediatePropagation();
    let m=f.querySelector('.ct-err');if(!m){m=document.createElement('p');m.className='ct-err';f.querySelector('button[type="submit"]').before(m)}
    m.textContent=L.need;
    const i=f.querySelector('[name="contactEmail"]');if(i)i.focus();
  }
},true);
const tk=()=>sessionStorage.getItem('fi-token')||'';
let cur=null;
async function loadProofs(){
  const box=document.getElementById('proofBox');if(!box||!cur)return;
  if(!tk()){box.innerHTML='<strong>'+L.proofTitle+'</strong><div class="ct-row muted">'+L.signinProof+'</div>';return}
  let d;
  try{
    const r=await fetch('/api/items/'+encodeURIComponent(cur.id)+'/proofs',{headers:{Authorization:'Bearer '+tk()}});
    if(r.status===401){box.innerHTML='<strong>'+L.proofTitle+'</strong><div class="ct-row muted">'+L.signinProof+'</div>';return}
    d=await r.json();
  }catch(_){return}
  if(d.isOwner){
    let h='<strong>'+L.proofs+'</strong>';
    if(!d.proofs||!d.proofs.length)h+='<div class="ct-row muted">'+L.noneYet+'</div>';
    (d.proofs||[]).forEach(p=>{
      h+='<div class="ct-row"><b>'+esc(p.userName||'')+':</b> '+esc(p.text)+' <small class="muted">'+esc(String(p.date||'').slice(0,10))+'</small>';
      if(p.status==='pending')h+='<div class="ct-btns"><button type="button" class="pf-dec" data-id="'+esc(p.id)+'" data-d="accept">'+L.correct+'</button><button type="button" class="pf-dec" data-id="'+esc(p.id)+'" data-d="reject">'+L.wrongBtn+'</button></div>';
      else if(p.status==='accepted')h+='<div class="ct-row ct-ok">✓ '+L.accepted+' '+L.ownerContact+' '+esc(p.claimerEmail||'')+'</div>';
      h+='</div>';
    });
    box.innerHTML=h;
    return;
  }
  const mine=d.proofs||[];
  const openP=mine.find(p=>p.status==='pending'),acc=mine.find(p=>p.status==='accepted'),dis=mine.find(p=>p.status==='disputed');
  let h='<strong>'+L.proofTitle+'</strong>';
  if(dis){
    h+='<div class="ct-row ct-bad">'+L.disputed+'</div>';
  }else if(acc){
    h+='<div class="ct-row ct-ok">✓ '+L.accepted+'</div>';
    const em=acc.contactEmail||'',ph=acc.contactPhone||'',dg=ph.replace(/\D/g,'');
    if(em)h+='<div class="ct-row">✉ '+esc(em)+'</div>';
    if(ph)h+='<div class="ct-row">☏ '+esc(ph)+'</div>';
    if(!em&&!ph)h+='<div class="ct-row muted">'+L.none+'</div>';
    h+='<div class="ct-btns">';
    if(em)h+='<a href="mailto:'+esc(em)+'">'+L.mail+'</a>';
    if(ph)h+='<a href="tel:'+esc((ph.startsWith('+')?'+':'')+dg)+'">'+L.call+'</a><a target="_blank" rel="noopener" href="https://wa.me/'+esc(dg)+'">'+L.wa+'</a>';
    h+='</div>';
  }else if(openP){
    h+='<div class="ct-row">'+esc(openP.text)+'</div><div class="ct-row muted">⏳ '+L.pending+'</div>';
  }else{
    const wrongs=mine.filter(p=>p.status==='wrong').length;
    if(wrongs>=3){h+='<div class="ct-row ct-bad">'+L.tooMany+'</div>'}
    else{
      h+='<div class="ct-row muted">'+L.proofHint+'</div><textarea id="proofText" class="ct-ta" maxlength="400" rows="3" placeholder="'+esc(L.proofPh)+'"></textarea><div class="ct-btns"><button type="button" id="proofSend">'+L.send+'</button></div>';
      if(wrongs)h+='<div class="ct-row ct-bad">'+L.wrong+' ×'+wrongs+'</div>';
    }
  }
  box.innerHTML=h;
}
document.addEventListener('click',async e=>{
  const dec=e.target.closest('.pf-dec'),send=e.target.closest('#proofSend');
  if((!dec&&!send)||!cur)return;
  if(!tk())return;
  try{
    if(dec){
      await fetch('/api/proofs/'+encodeURIComponent(dec.getAttribute('data-id'))+'/'+dec.getAttribute('data-d'),{method:'POST',headers:{Authorization:'Bearer '+tk()}});
    }else{
      const ta=document.getElementById('proofText'),text=ta?ta.value.trim():'';
      if(text.length<5){if(ta)ta.focus();return}
      await fetch('/api/items/'+encodeURIComponent(cur.id)+'/proofs',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk()},body:JSON.stringify({text})});
    }
  }catch(_){}
  loadProofs();
});
document.addEventListener('click',async e=>{
  const op=e.target.closest('#rpOpen'),sd=e.target.closest('#rpSend');
  if(!op&&!sd)return;
  const box=document.getElementById('rpBox'),it=window.__fiItem;if(!box||!it)return;
  if(op){
    if(!tk()){box.innerHTML='<div class="ct-row muted">'+L.rpSignin+'</div>';return}
    box.innerHTML='<strong>'+L.rpTitle+'</strong><div class="ct-row muted">'+L.rpReason+'</div><select id="rpReason" class="ct-ta"><option value="false_claim">'+L.rpFalse+'</option><option value="fake_ad">'+L.rpFake+'</option><option value="wrong_info">'+L.rpWrong+'</option><option value="other">'+L.rpOther+'</option></select><textarea id="rpNote" class="ct-ta" maxlength="300" rows="2" placeholder="'+esc(L.rpNote)+'"></textarea><p class="ct-err" id="rpErr" hidden></p><div class="ct-btns"><button type="button" id="rpSend">'+L.rpSend+'</button></div>';
    return;
  }
  const err=document.getElementById('rpErr');
  try{
    const r=await fetch('/api/items/'+encodeURIComponent(it.id)+'/report',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk()},body:JSON.stringify({reason:document.getElementById('rpReason').value,note:document.getElementById('rpNote').value})});
    const d=await r.json().catch(()=>({}));
    if(r.ok){box.innerHTML='<div class="ct-row ct-ok">✓ '+L.rpDone+'</div>';return}
    if(err){err.hidden=false;err.textContent=(isTR()&&d.error_tr)||d.error||L.failed}
  }catch(_){if(err){err.hidden=false;err.textContent=L.failed}}
});
const GUEST_ROOM_LABEL={ilahiyat:'Güvenlik masası · İlahiyat',muhendislik:'Güvenlik masası · Mühendislik',rekturluk:'Güvenlik masası · Rektörlük',yemekhane:'Güvenlik masası · Yemekhane',spor:'Güvenlik masası · Spor kompleksi',kutuphane:'Kütüphane güvenlik masası'};
function open(it){
  cur=it;
  const em=(it.contactEmail||'').trim(),ph=(it.contactPhone||'').trim(),dg=ph.replace(/\D/g,'');
  const img=it.image&&/^(data:image\/|\/|https?:\/\/)/.test(it.image)?it.image:'/assets/'+String(it.category||'other').toLowerCase()+'.svg';
  let c='';
  if(it.guest){c='<div class="ct-box"><div class="ct-row muted">'+(isTR()?'Yayınlayan: ':'Posted by: ')+'Güvenlik Masası</div><strong>'+(isTR()?'Teslim alınacak yer':'Collect it from')+'</strong><div class="ct-row">'+esc(GUEST_ROOM_LABEL[it.contactRoom]||it.location||'')+'</div><div class="ct-row muted">'+(isTR()?'Eşyanın size ait olduğunu güvenlik görevlisine yüz yüze doğrulayın.':'Confirm ownership with the guard in person.')+'</div></div>'}
  else if(it.type==='found'){
    c='<div class="ct-box" id="proofBox"><strong>'+L.proofTitle+'</strong><div class="ct-row muted">…</div></div>';
  }else if(em||ph){
    c='<div class="ct-box"><strong>'+L.contact+'</strong>';
    if(em)c+='<div class="ct-row">✉ '+esc(em)+'</div>';
    if(ph)c+='<div class="ct-row">☏ '+esc(ph)+'</div>';
    c+='<div class="ct-btns">';
    if(em)c+='<a href="mailto:'+esc(encodeURIComponent(em).replace(/%40/g,'@'))+'?subject='+encodeURIComponent('FindIt: '+(it.title||''))+'">'+L.mail+'</a>';
    if(ph)c+='<a href="tel:'+esc((ph.startsWith('+')?'+':'')+dg)+'">'+L.call+'</a><a target="_blank" rel="noopener" href="https://wa.me/'+esc(dg)+'">'+L.wa+'</a>';
    c+='</div></div>';
  }else if(it.hasContact)c='<div class="ct-box"><strong>'+L.contact+'</strong><div class="ct-row muted">'+L.signinContact+'</div></div>';
  else c='<div class="ct-box">'+L.none+'</div>';
  window.__fiItem=it;
  const rp='<div class="ct-box" id="rpBox"><button type="button" id="rpOpen" class="rp-open">⚑ '+L.rpBtn+'</button></div>';
  const root=document.getElementById('modalRoot');
  root.innerHTML='<div class="overlay" id="ctOverlay"><div class="lens-frame"><div class="modal fade"><div class="modal-head"><h2>'+esc(it.title)+'</h2><button data-close>✕</button></div><img class="ct-img" alt="" src="'+esc(img)+'"><div class="ct-row"><span class="tag '+(it.type==='lost'?'lost':'found')+'">'+(it.type==='lost'?L.lost:L.found)+'</span>'+(it.guest?'':' <small class="muted">'+esc(it.category)+'</small>')+'</div><p>'+esc(it.description||'')+'</p>'+(it.guest?'':'<div class="ct-row">⌖ '+L.loc+': '+esc(it.location)+'</div>')+'<div class="ct-row">'+L.date+': '+esc(fdate(it.date))+'</div>'+c+rp+'</div><span class="lens-handle" aria-hidden="true"><i class="lens-collar"></i><i class="lens-bar"></i></span></div></div>';
  root.querySelector('#ctOverlay').addEventListener('click',e=>{if(e.target.id==='ctOverlay')root.innerHTML=''});
  if(it.type==='found'&&!it.guest)loadProofs();
}
document.addEventListener('click',async e=>{
  if(e.target.closest('button,a,input,select,textarea'))return;
  const card=e.target.closest('.item-card');if(!card)return;
  const b=card.querySelector('[data-match]');if(!b)return;
  const id=b.getAttribute('data-match');
  try{const r=await fetch('/api/items',{headers:tk()?{Authorization:'Bearer '+tk()}:{}});const all=await r.json();const it=all.find(x=>x.id===id);if(it)open(it)}catch(_){}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('modalRoot').innerHTML=''});
// The map opens a report's own detail window through this hook.
window.__fiOpenItem=open;
})();
