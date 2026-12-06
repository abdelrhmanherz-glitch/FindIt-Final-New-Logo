(()=>{'use strict';
const isTR=()=>(localStorage.getItem('fi-lang')||'en')==='tr';
const T={en:{edit:'Edit',title:'Edit report',t:'Item name',loc:'Location',desc:'Description',cat:'Category',em:'Contact email',ph:'Contact phone',save:'Save changes',cancel:'Cancel',fail:'Could not save',need:'Add at least an email or a phone number'},tr:{edit:'Düzenle',title:'Bildirimi düzenle',t:'Eşya adı',loc:'Konum',desc:'Açıklama',cat:'Kategori',em:'İletişim e-postası',ph:'İletişim telefonu',save:'Değişiklikleri kaydet',cancel:'İptal',fail:'Kaydedilemedi',need:'En az bir e-posta veya telefon ekle'}};
const CT={Electronics:['Electronics','Elektronik'],Accessories:['Accessories','Aksesuarlar'],Keys:['Keys','Anahtarlar'],Bags:['Bags','Çantalar'],Documents:['Documents','Belgeler'],Other:['Other','Diğer']};
const tx=k=>T[isTR()?'tr':'en'][k];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tk=()=>sessionStorage.getItem('fi-token')||'';
function addBtns(){document.querySelectorAll('.card-actions [data-action="delete"]').forEach(d=>{const box=d.parentNode;if(!box||box.querySelector('.fi-edit'))return;const b=document.createElement('button');b.type='button';b.className='btn ghost fi-edit';b.setAttribute('data-eid',d.getAttribute('data-id'));b.textContent=tx('edit');box.insertBefore(b,d)})}
new MutationObserver(addBtns).observe(document.body,{childList:true,subtree:true});addBtns();
function openEdit(it){
  const root=document.getElementById('modalRoot');if(!root)return;
  const opts=Object.keys(CT).map(k=>'<option value="'+k+'"'+(it.category===k?' selected':'')+'>'+CT[k][isTR()?1:0]+'</option>').join('');
  const fld=(l,n,v,ty,ml)=>'<div class="form-group"><label>'+l+'</label><input class="field" name="'+n+'" type="'+ty+'" maxlength="'+ml+'" value="'+esc(v)+'"></div>';
  root.innerHTML='<div class="overlay" id="edOverlay"><div class="modal fade"><div class="modal-head"><h2>'+tx('title')+'</h2><button type="button" data-close>✕</button></div><form id="edForm" novalidate>'+fld(tx('t'),'title',it.title,'text',90)+'<div class="form-group"><label>'+tx('cat')+'</label><select class="field" name="category">'+opts+'</select></div>'+fld(tx('loc'),'location',it.location,'text',100)+'<div class="form-group"><label>'+tx('desc')+'</label><textarea class="field" name="description" maxlength="700" rows="3">'+esc(it.description||'')+'</textarea></div>'+fld(tx('em'),'contactEmail',it.contactEmail||'','email',120)+fld(tx('ph'),'contactPhone',it.contactPhone||'','tel',30)+'<p class="ct-err" id="edErr"></p><div class="ct-btns"><button type="submit" class="btn">'+tx('save')+'</button><button type="button" class="btn ghost" id="edCancel">'+tx('cancel')+'</button></div></form></div></div>';
  const close=()=>{root.innerHTML=''};
  root.querySelector('#edCancel').addEventListener('click',close);
  root.querySelector('#edOverlay').addEventListener('click',e=>{if(e.target.id==='edOverlay')close()});
  root.querySelector('#edForm').addEventListener('submit',async e=>{
    e.preventDefault();const f=e.target,err=root.querySelector('#edErr'),v=n=>f.querySelector('[name="'+n+'"]').value;err.textContent='';
    if(!v('contactEmail').trim()&&!v('contactPhone').trim()){err.textContent=tx('need');return}
    try{
      const r=await fetch('/api/items/'+encodeURIComponent(it.id)+'/edit',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+tk()},body:JSON.stringify({title:v('title'),category:v('category'),location:v('location'),description:v('description'),contactEmail:v('contactEmail'),contactPhone:v('contactPhone')})});
      const j=await r.json().catch(()=>({}));
      if(!r.ok){err.textContent=(isTR()&&j.error_tr)||j.error||tx('fail');return}
      sessionStorage.setItem('fi-after-edit','1');location.reload();
    }catch(_){err.textContent=tx('fail')}
  });
}
document.addEventListener('click',async e=>{
  const b=e.target.closest('.fi-edit');if(!b)return;
  try{const r=await fetch('/api/items',{headers:{Authorization:'Bearer '+tk()}});const all=await r.json();const it=all.find(x=>x.id===b.getAttribute('data-eid'));if(it)openEdit(it)}catch(_){}
});
if(sessionStorage.getItem('fi-after-edit')){sessionStorage.removeItem('fi-after-edit');setTimeout(()=>{const n=document.querySelectorAll('nav button')[4];if(n)n.click()},1500)}
})();

/* guards: block double-submit, friendly message for blocked/non-JSON replies */
;(()=>{
const tr=()=>(localStorage.getItem('fi-lang')||'en')==='tr';
const IDS=['reportForm','feedbackForm','supportForm','authForm'];
let lock=0;
document.addEventListener('submit',e=>{
  const f=e.target;if(!f||!IDS.includes(f.id))return;
  if(lock&&Date.now()-lock<6000){e.preventDefault();e.stopImmediatePropagation();return}
  lock=Date.now();
},true);
const BAD=/Unexpected token|not valid JSON|Failed to fetch|NetworkError/i;
const MSG=()=>tr()?'İstek tamamlanamadı. Girdiyi değiştirip tekrar dene.':'The request could not be completed. Please change the input and try again.';
function watch(){
  const t=document.getElementById('toast');if(!t)return setTimeout(watch,500);
  new MutationObserver(()=>{
    const s=t.textContent||'';
    if(BAD.test(s)){t.textContent=MSG();return}
    if(s&&!/^Sending/i.test(s))lock=0;
  }).observe(t,{childList:true,characterData:true,subtree:true});
}
watch();
})();
