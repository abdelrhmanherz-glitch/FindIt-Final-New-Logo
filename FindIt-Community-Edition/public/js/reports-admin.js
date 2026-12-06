(()=>{'use strict';
const tr=()=>localStorage.getItem('fi-lang')==='tr';
const T={en:{title:'Abuse reports',empty:'No reports yet.',nav:'⚑ Abuse reports',reasons:{false_claim:'False claim',fake_ad:'Fake post',wrong_info:'Wrong information',other:'Other'},by:'Reported by',item:'Post',st:'Status',claimer:'Accepted claimer',dismiss:'Dismiss',reopen:'Reopen post',askReason:'Reason for reopening this post (saved in the activity log, 5 characters or more):',done:'Post reopened',dismissed:'Report dismissed',open:'open',dismissedS:'dismissed',actioned:'actioned',gone:'(post deleted)',confirmD:'Dismiss this report?'},
tr:{title:'Kötüye kullanım bildirimleri',empty:'Henüz bildirim yok.',nav:'⚑ Bildirimler (şikâyet)',reasons:{false_claim:'Yanlış sahiplenme',fake_ad:'Sahte ilan',wrong_info:'Yanlış bilgi',other:'Diğer'},by:'Bildiren',item:'İlan',st:'Durum',claimer:'Kabul edilen kişi',dismiss:'Reddet',reopen:'İlanı yeniden aç',askReason:'Bu ilanı yeniden açma nedeni (etkinlik kaydına yazılır, en az 5 karakter):',done:'İlan yeniden açıldı',dismissed:'Bildirim kapatıldı',open:'açık',dismissedS:'kapatıldı',actioned:'işlem yapıldı',gone:'(ilan silinmiş)',confirmD:'Bu bildirim kapatılsın mı?'}};
const L=()=>tr()?T.tr:T.en;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tok=()=>sessionStorage.getItem('fi-admin-token')||'';
const api=async(path,opt={})=>{const r=await fetch('/api'+path,{...opt,headers:{'Content-Type':'application/json',Authorization:'Bearer '+tok()}});const d=await r.json().catch(()=>({}));if(!r.ok)throw Error((tr()&&d.error_tr)||d.error||'Request failed');return d};
const say=t=>{const m=document.getElementById('message');if(m)m.textContent=t};
let list=[];
function ensure(){
  if(document.getElementById('abuse'))return true;
  const anchor=document.getElementById('reports');if(!anchor)return false;
  const sec=document.createElement('section');sec.className='panel';sec.id='abuse';sec.innerHTML='<h2></h2><div id="abuseRows"></div>';
  anchor.after(sec);
  const nav=document.querySelector('aside nav'),a=document.createElement('a');a.href='#abuse';a.id='abuseNav';
  const r=nav&&nav.querySelector('a[href="#reports"]');if(r)r.after(a);
  sec.addEventListener('click',onClick);
  return true;
}
function render(){
  const t=L(),sec=document.getElementById('abuse');if(!sec)return;
  sec.querySelector('h2').textContent=t.title;
  const nv=document.getElementById('abuseNav');if(nv)nv.textContent=t.nav;
  const rows=document.getElementById('abuseRows');
  if(!list.length){rows.innerHTML='<p>'+esc(t.empty)+'</p>';return}
  rows.innerHTML=list.map(r=>{
    const s=r.status==='open'?t.open:r.status==='dismissed'?t.dismissedS:t.actioned;
    let b='';
    if(r.status==='open'){
      b='<button class="secondary" data-abuse-dismiss="'+esc(r.id)+'">'+esc(t.dismiss)+'</button>';
      if(r.itemExists&&r.itemStatus==='resolved')b+=' <button data-abuse-reopen="'+esc(r.itemId)+'">'+esc(t.reopen)+'</button>';
    }
    return '<div class="activity"><div class="entry-title"><strong>'+esc(t.reasons[r.reason]||r.reason)+' · '+esc(r.itemTitle||'')+(r.itemExists?'':' '+esc(t.gone))+'</strong><span class="pill">'+esc(s)+'</span></div>'
      +(r.note?'<p>'+esc(r.note)+'</p>':'')
      +'<small>'+esc(t.by)+': '+esc(r.reporter||'')+' · '+esc(new Date(r.date).toLocaleString())+(r.itemExists?' · '+esc(t.st)+': '+esc(r.itemStatus):'')+(r.claimerEmail?' · '+esc(t.claimer)+': '+esc(r.claimerName||'')+' ('+esc(r.claimerEmail)+')':'')+'</small>'
      +(b?'<div style="margin-top:8px">'+b+'</div>':'')+'</div>';
  }).join('');
}
async function refresh(){
  if(!tok()||!ensure())return;
  try{list=await api('/admin/reports');render()}catch(e){say(e.message)}
}
async function reopen(itemId){
  const reason=prompt(L().askReason);if(reason===null)return false;
  if(reason.trim().length<5){say(L().askReason);return false}
  try{await api('/admin/items/'+encodeURIComponent(itemId)+'/force-reopen',{method:'POST',body:JSON.stringify({reason:reason.trim()})});return true}
  catch(e){say(e.message);return false}
}
async function onClick(e){
  const d=e.target.closest('[data-abuse-dismiss]'),o=e.target.closest('[data-abuse-reopen]');
  if(d){
    if(!confirm(L().confirmD))return;
    try{await api('/admin/reports/'+encodeURIComponent(d.dataset.abuseDismiss)+'/dismiss',{method:'POST'});say(L().dismissed);refresh()}catch(err){say(err.message)}
  }
  if(o&&await reopen(o.dataset.abuseReopen)){say(L().done);setTimeout(()=>location.reload(),600)}
}
// The existing Reopen button in the reports table now always needs a logged reason.
document.addEventListener('click',async e=>{
  const b=e.target.closest('#reportRows button[data-action="reopen"]');if(!b)return;
  e.preventDefault();e.stopImmediatePropagation();
  if(await reopen(b.dataset.id)){say(L().done);setTimeout(()=>location.reload(),600)}
},true);
const dash=document.getElementById('dashboard');
const tick=()=>{if(dash&&!dash.hidden){if(!document.getElementById('abuse'))refresh();else render()}};
if(dash)new MutationObserver(tick).observe(dash,{attributes:true,attributeFilter:['hidden']});
setTimeout(tick,300);
})();
