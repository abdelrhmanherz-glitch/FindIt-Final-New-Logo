(()=>{'use strict';
const TR=(localStorage.getItem('fi-lang')||'en')==='tr';
const L=TR?{ce:'İletişim e-postası',cp:'İletişim telefonu',need:'En az birini doldurun (e-posta veya telefon)',hint:'En az biri zorunlu',none:'Bu ilan için iletişim bilgisi yok.',contact:'İletişim',mail:'E-posta gönder',call:'Ara',wa:'WhatsApp',close:'Kapat',lost:'KAYIP',found:'BULUNDU',loc:'Konum',date:'Tarih'}
:{ce:'Contact email',cp:'Contact phone',need:'Please fill at least one: email or phone',hint:'At least one is required',none:'No contact details for this item.',contact:'Contact',mail:'Send email',call:'Call',wa:'WhatsApp',close:'Close',lost:'LOST',found:'FOUND',loc:'Location',date:'Date'};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const st=document.createElement('style');
st.textContent='.item-card{cursor:pointer}.ct-img{width:100%;max-height:260px;object-fit:cover;border-radius:14px;margin-bottom:12px;background:#0003}.ct-row{margin:8px 0}.ct-box{margin-top:14px;padding:14px;border-radius:14px;border:1px solid var(--border,#456)}.ct-btns{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}.ct-btns a{text-decoration:none;padding:9px 14px;border-radius:12px;border:1px solid var(--border,#456);color:inherit;font-weight:700;font-size:13px}.ct-err{color:#ff6b6b;font-weight:700;font-size:13px;margin:0 0 12px}';
document.head.appendChild(st);
function addFields(){
  const f=document.getElementById('reportForm');
  if(!f||f.querySelector('[name="contactEmail"]'))return;
  const grid=f.querySelector('.form-grid');if(!grid)return;
  const mk=(label,name,type,ph)=>{const d=document.createElement('div');d.className='form-group span2';d.innerHTML='<label>'+label+' *</label><input class="field" name="'+name+'" type="'+type+'" maxlength="'+(type==='email'?120:30)+'" placeholder="'+ph+'">';return d};
  grid.appendChild(mk(L.ce,'contactEmail','email','name@example.com'));
  grid.appendChild(mk(L.cp,'contactPhone','tel','+90 5xx xxx xx xx'));
  const p=document.createElement('p');p.className='form-tip';p.textContent='* '+L.hint;grid.appendChild(p);
}
new MutationObserver(addFields).observe(document.body,{childList:true,subtree:true});addFields();
document.addEventListener('submit',e=>{
  const f=e.target;if(!f||f.id!=='reportForm')return;
  const em=(f.querySelector('[name="contactEmail"]')||{}).value||'',ph=(f.querySelector('[name="contactPhone"]')||{}).value||'';
  if(!em.trim()&&!ph.trim()){
    e.preventDefault();e.stopImmediatePropagation();
    let m=f.querySelector('.ct-err');if(!m){m=document.createElement('p');m.className='ct-err';f.querySelector('button[type="submit"]').before(m)}
    m.textContent=L.need;
    const i=f.querySelector('[name="contactEmail"]');if(i)i.focus();
  }
},true);
function open(it){
  const em=(it.contactEmail||'').trim(),ph=(it.contactPhone||'').trim(),dg=ph.replace(/\D/g,'');
  const img=it.image&&/^(data:image\/|\/|https?:\/\/)/.test(it.image)?it.image:'/assets/'+String(it.category||'other').toLowerCase()+'.svg';
  let c='';
  if(em||ph){
    c='<div class="ct-box"><strong>'+L.contact+'</strong>';
    if(em)c+='<div class="ct-row">✉ '+esc(em)+'</div>';
    if(ph)c+='<div class="ct-row">☏ '+esc(ph)+'</div>';
    c+='<div class="ct-btns">';
    if(em)c+='<a href="mailto:'+esc(encodeURIComponent(em).replace(/%40/g,'@'))+'?subject='+encodeURIComponent('FindIt: '+(it.title||''))+'">'+L.mail+'</a>';
    if(ph)c+='<a href="tel:'+esc((ph.startsWith('+')?'+':'')+dg)+'">'+L.call+'</a><a target="_blank" rel="noopener" href="https://wa.me/'+esc(dg)+'">'+L.wa+'</a>';
    c+='</div></div>';
  }else c='<div class="ct-box">'+L.none+'</div>';
  const root=document.getElementById('modalRoot');
  root.innerHTML='<div class="overlay" id="ctOverlay"><div class="modal fade"><div class="modal-head"><h2>'+esc(it.title)+'</h2><button data-close>✕</button></div><img class="ct-img" alt="" src="'+esc(img)+'"><div class="ct-row"><span class="tag '+(it.type==='lost'?'lost':'found')+'">'+(it.type==='lost'?L.lost:L.found)+'</span> <small class="muted">'+esc(it.category)+'</small></div><p>'+esc(it.description||'')+'</p><div class="ct-row">⌖ '+L.loc+': '+esc(it.location)+'</div><div class="ct-row">'+L.date+': '+esc(it.date)+'</div>'+c+'</div></div>';
  root.querySelector('#ctOverlay').addEventListener('click',e=>{if(e.target.id==='ctOverlay')root.innerHTML=''});
}
document.addEventListener('click',async e=>{
  if(e.target.closest('button,a,input,select,textarea'))return;
  const card=e.target.closest('.item-card');if(!card)return;
  const b=card.querySelector('[data-match]');if(!b)return;
  const id=b.getAttribute('data-match');
  try{const r=await fetch('/api/items');const all=await r.json();const it=all.find(x=>x.id===id);if(it)open(it)}catch(_){}
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.getElementById('modalRoot').innerHTML=''});
})();