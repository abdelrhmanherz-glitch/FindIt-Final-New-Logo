(function(){
var TX={en:{type:'Login type',admin:'Admin',student:'Student',guest:'Guest',sno:'Student number',phone:'Phone number',fail:'Request failed'},tr:{type:'Giris turu',admin:'Admin',student:'Ogrenci',guest:'Misafir',sno:'Ogrenci numarasi',phone:'Telefon numarasi',fail:'Istek basarisiz'}};
function L(){return localStorage.getItem('fi-lang')==='tr'?'tr':'en'}
function fieldHtml(label,name,type,extra){return '<div class="form-group fi-role-f" data-for="'+name+'"><label>'+label+'</label><input class="field" name="'+name+'" type="'+type+'" '+(extra||'')+'></div>'}
function upgrade(form){
if(form.querySelector('[name=kind]'))return;
var t=TX[L()],reg=form.dataset.mode==='register';
var wrap=document.createElement('div');wrap.className='form-group';
wrap.innerHTML='<label>'+t.type+'</label><select class="field" name="kind"><option value="student">'+t.student+'</option><option value="guest">'+t.guest+'</option><option value="admin">'+t.admin+'</option></select>';
form.insertBefore(wrap,form.firstChild);
var btn=form.querySelector('button[type=submit]');
if(reg){
var h=document.createElement('div');h.innerHTML=fieldHtml(t.sno,'studentNo','text','inputmode="numeric" maxlength="15"')+fieldHtml(t.phone,'phone','tel','maxlength="20"');
while(h.firstChild)form.insertBefore(h.firstChild,btn)}
var err=document.createElement('p');err.className='fi-role-err';err.style.cssText='color:#ff8a8a;font-size:13px;margin:8px 0;min-height:0';form.insertBefore(err,btn);
var sel=wrap.querySelector('select');
function sync(){var k=sel.value;form.querySelectorAll('.fi-role-f').forEach(function(f){var on=(f.dataset.for==='studentNo'&&k==='student')||(f.dataset.for==='phone'&&k==='guest');f.style.display=on?'':'none';var i=f.querySelector('input');if(i)i.required=on})}
sel.addEventListener('change',sync);sync()}
function scan(){var f=document.getElementById('authForm');if(f)upgrade(f)}
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
window.addEventListener('submit',function(e){
var form=e.target;if(!form||form.id!=='authForm'||!form.querySelector('[name=kind]'))return;
e.preventDefault();e.stopImmediatePropagation();
var d={};new FormData(form).forEach(function(v,k){d[k]=v});
var mode=form.dataset.mode==='register'?'register':'login';
var box=form.querySelector('.fi-role-err');box.textContent='';
fetch('/api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){
if(!x.ok){box.textContent=(L()==='tr'&&x.j.error_tr)?x.j.error_tr:(x.j.error||TX[L()].fail);return}
sessionStorage.setItem('fi-token',x.j.token);location.reload()}).catch(function(){box.textContent=TX[L()].fail})
},true);
})();
