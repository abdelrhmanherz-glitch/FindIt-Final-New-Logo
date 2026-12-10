(function(){
if(window.__rolesUiLoaded)return;window.__rolesUiLoaded=true;
var TX={en:{type:'Login type',admin:'Admin',student:'Student',sno:'Student number',snoRule:'Student number must be 9 digits and start with 2',fail:'Request failed',forgot:'Forgot password?',send:'Send code',code:'Code from email',np:'New password (min 8)',save:'Change password',back:'Back',email:'Email address',done:'Password changed. You can sign in now.',vcode:'Verification code',verify:'Activate account'},tr:{type:'Giris turu',admin:'Admin',student:'Ogrenci',sno:'Ogrenci numarasi',snoRule:'Ogrenci numarasi 9 haneli olmali ve 2 ile baslamali',fail:'Istek basarisiz',forgot:'Sifremi unuttum',send:'Kod gonder',code:'E-postadaki kod',np:'Yeni sifre (en az 8)',save:'Sifreyi degistir',back:'Geri',email:'E-posta adresi',done:'Sifre degisti. Simdi giris yapabilirsiniz.',vcode:'Dogrulama kodu',verify:'Hesabi ac'}};
function L(){return localStorage.getItem('fi-lang')==='tr'?'tr':'en'}
function fieldHtml(label,name,type,extra){return '<div class="form-group fi-role-f" data-for="'+name+'"><label>'+label+'</label><input class="field" name="'+name+'" type="'+type+'" '+(extra||'')+'></div>'}
function upgrade(form){
if(form.querySelector('[name=kind]'))return;
var t=TX[L()],reg=form.dataset.mode==='register';
var wrap=document.createElement('div');wrap.className='form-group';
wrap.innerHTML='<label>'+t.type+'</label><select class="field" name="kind"><option value="student">'+t.student+'</option><option value="admin">'+t.admin+'</option></select>';
form.insertBefore(wrap,form.firstChild);
var btn=form.querySelector('button[type=submit]');
if(reg){
var h=document.createElement('div');h.innerHTML=fieldHtml(t.sno,'studentNo','text','inputmode="numeric" maxlength="9"');
while(h.firstChild)form.insertBefore(h.firstChild,btn)}
var err=document.createElement('p');err.className='fi-role-err';err.style.cssText='color:#ff8a8a;font-size:13px;margin:8px 0;min-height:0';form.insertBefore(err,btn);
if(!reg){var fl=document.createElement('a');fl.href='#';fl.textContent=t.forgot;fl.style.cssText='display:block;margin:10px 0;font-size:14px';fl.addEventListener('click',function(ev){ev.preventDefault();forgotView(form)});form.appendChild(fl)}
var sel=wrap.querySelector('select');
function sync(){var k=sel.value;form.querySelectorAll('.fi-role-f').forEach(function(f){var on=(f.dataset.for==='studentNo'&&k==='student');f.style.display=on?'':'none';var i=f.querySelector('input');if(i)i.required=on&&f.dataset.for!=='studentNo'})}
sel.addEventListener('change',sync);sync()}
function post(path,d){return fetch('/api/'+path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){if(!r.ok)throw j;return j})})}
function msg(j){return(L()==='tr'&&j.error_tr)?j.error_tr:(j.error||TX[L()].fail)}
function verifyView(form,email,notice){
var t=TX[L()];form.style.display='none';
var v=document.createElement('div');v.className='fi-verify';
v.innerHTML='<div class="form-group"><label>'+t.email+'</label><input class="field" id="fiVE" type="email" readonly></div><div class="form-group"><label>'+t.vcode+'</label><input class="field" id="fiVC" inputmode="numeric" maxlength="6"></div><p class="fi-vm" style="font-size:13px;margin:8px 0"></p><button type="button" class="btn" id="fiVB" style="width:100%">'+t.verify+'</button><a href="#" id="fiVX" style="display:block;margin:10px 0;font-size:14px">'+t.back+'</a>';
form.parentNode.insertBefore(v,form.nextSibling);
v.querySelector('#fiVE').value=email;
var m=v.querySelector('.fi-vm');if(notice)m.textContent=notice;
v.querySelector('#fiVX').addEventListener('click',function(e){e.preventDefault();v.remove();form.style.display=''});
v.querySelector('#fiVB').addEventListener('click',function(){m.textContent='';post('verify',{email:email,code:v.querySelector('#fiVC').value}).then(function(j){sessionStorage.setItem('fi-token',j.token);uploadPendingPhoto(j.token)}).catch(function(j){m.textContent=msg(j)})})}
function forgotView(form,email,startStep,notice){
var t=TX[L()];form.style.display='none';
var v=document.createElement('div');v.className='fi-forgot';
v.innerHTML='<div class="form-group"><label>'+t.email+'</label><input class="field" id="fiFE" type="email"></div><div class="fi-s2" style="display:none"><div class="form-group"><label>'+t.code+'</label><input class="field" id="fiFC" inputmode="numeric" maxlength="6"></div><div class="form-group"><label>'+t.np+'</label><input class="field" id="fiFP" type="password"></div></div><p class="fi-fm" style="font-size:13px;margin:8px 0"></p><button type="button" class="btn" id="fiFB" style="width:100%">'+t.send+'</button><a href="#" id="fiFX" style="display:block;margin:10px 0;font-size:14px">'+t.back+'</a>';
form.parentNode.insertBefore(v,form.nextSibling);
var m=v.querySelector('.fi-fm'),b=v.querySelector('#fiFB'),step=startStep||1;
if(notice)m.textContent=notice;
if(email)v.querySelector('#fiFE').value=email;
if(step===2){v.querySelector('.fi-s2').style.display='';b.textContent=t.save}
v.querySelector('#fiFX').addEventListener('click',function(e){e.preventDefault();v.remove();form.style.display=''});
b.addEventListener('click',function(){m.textContent='';var email=v.querySelector('#fiFE').value;
if(step===1){post('forgot',{email:email}).then(function(j){m.textContent=msg(j);v.querySelector('.fi-s2').style.display='';b.textContent=t.save;step=2}).catch(function(j){m.textContent=msg(j)})}
else{post('reset',{email:email,code:v.querySelector('#fiFC').value,password:v.querySelector('#fiFP').value}).then(function(){m.textContent=t.done;b.style.display='none'}).catch(function(j){m.textContent=msg(j)})}})}
function scan(){var f=document.getElementById('authForm');if(f)upgrade(f)}
new MutationObserver(scan).observe(document.body,{childList:true,subtree:true});
function uploadPendingPhoto(token){
var ph=null;try{ph=sessionStorage.getItem('fi-pending-photo')}catch(e){}
if(!ph){location.reload();return}
fetch('/api/me/photo',{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+token},body:JSON.stringify({photo:ph})}).catch(function(){}).then(function(){try{sessionStorage.removeItem('fi-pending-photo')}catch(e){};location.reload()})}
function send(form,mode,d,box,cardToken){
if(cardToken)d.cardToken=cardToken;
fetch('/api/'+mode,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(d)}).then(function(r){return r.json().then(function(j){return{ok:r.ok,j:j}})}).then(function(x){
if(x.ok&&x.j.needsVerification){verifyView(form,d.email||'',(L()==='tr'&&x.j.error_tr)?x.j.error_tr:x.j.error);return}
if(!x.ok){if(x.j.needsVerification){verifyView(form,d.email||'',(L()==='tr'&&x.j.error_tr)?x.j.error_tr:x.j.error);return}if(x.j.reset){forgotView(form,d.email||'',2,(L()==='tr'&&x.j.error_tr)?x.j.error_tr:x.j.error);return}box.textContent=(L()==='tr'&&x.j.error_tr)?x.j.error_tr:(x.j.error||TX[L()].fail);return}
sessionStorage.setItem('fi-token',x.j.token);uploadPendingPhoto(x.j.token)}).catch(function(){box.textContent=TX[L()].fail})}
window.addEventListener('submit',function(e){
var form=e.target;if(!form||form.id!=='authForm'||!form.querySelector('[name=kind]'))return;
e.preventDefault();e.stopImmediatePropagation();
var d={};new FormData(form).forEach(function(v,k){d[k]=v});
var mode=form.dataset.mode==='register'?'register':'login';
var box=form.querySelector('.fi-role-err');box.textContent='';
if(mode==='register'&&d.kind==='student'&&window.fiCardStep){window.fiCardStep(form,d,box,send);return}
if(mode==='register'&&d.kind==='student'&&!/^2[0-9]{8}$/.test(String(d.studentNo||'').trim())){box.textContent=TX[L()].snoRule;return}
send(form,mode,d,box,null)
},true);
})();
