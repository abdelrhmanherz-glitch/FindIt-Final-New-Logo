(function(){
var photo=null,images={};
var origFetch=window.fetch.bind(window);
window.fetch=function(url,opts){
 opts=opts||{};
 var isItems=typeof url==='string'&&url==='/api/items'||typeof url==='string'&&url==='/api/items/';
 var isPost=typeof url==='string'&&url.indexOf('/api/items')===0&&(opts.method||'GET').toUpperCase()==='POST'&&url.replace(/\/$/,'')==='/api/items';
 if(isPost&&photo){try{var b=JSON.parse(opts.body);b.image=photo;opts=Object.assign({},opts,{body:JSON.stringify(b)})}catch(e){}}
 var p=origFetch(url,opts);
 if(typeof url==='string'&&url.indexOf('/api/')===0){p.then(function(r){return r.clone().json()}).then(function(d){
  if(Array.isArray(d)){d.forEach(function(x){if(x&&x.id&&x.image)images[x.id]=x.image})}
  if(isPost){photo=null}
  decorate();
 }).catch(function(){})}
 return p;
};
function compress(file,cb){
 var img=new Image(),fr=new FileReader();
 fr.onload=function(){img.onload=function(){
  var max=800,w=img.width,h=img.height,s=Math.min(1,max/Math.max(w,h));
  var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  var q=0.75,out=c.toDataURL('image/jpeg',q);
  while(out.length>600000&&q>0.3){q-=0.1;out=c.toDataURL('image/jpeg',q)}
  cb(out.length>600000?null:out)};
  img.onerror=function(){cb(null)};img.src=fr.result};
 fr.readAsDataURL(file);
}
function addInput(){
 var form=document.getElementById('reportForm');
 if(!form||form.querySelector('#photoBox'))return;
 var tip=form.querySelector('.form-tip');
 var lang=function(){return (localStorage.getItem('fi-lang')||'en')==='tr'?'tr':'en'};
 var TXT={
  en:{photo:'Photo (optional)',pick:'Choose from gallery',take:'Take a photo',clear:'Remove photo',tooBig:'Could not use this photo. Try a smaller one.'},
  tr:{photo:'Fotoğraf (isteğe bağlı)',pick:'Galeriden seç',take:'Fotoğraf çek',clear:'Fotoğrafı kaldır',tooBig:'Bu fotoğraf kullanılamadı. Daha küçük bir fotoğraf dene.'}
 };
 var box=document.createElement('div');
 box.id='photoBox';box.className='form-group';box.style.margin='12px 0';
 // Two ways in: the gallery, and the camera on the spot. `capture` makes a phone
 // open the camera straight away (Android Chrome and iOS Safari both honour it)
 // and is ignored on a computer, where it just opens the file picker.
 box.innerHTML='<label>'+TXT[lang()].photo+'</label>'+
  '<div class="photo-pick">'+
   '<button type="button" class="btn ghost" id="photoPick">\ud83d\uddbc '+TXT[lang()].pick+'</button>'+
   '<button type="button" class="btn ghost" id="photoShoot">\ud83d\udcf7 '+TXT[lang()].take+'</button>'+
   '<button type="button" class="btn ghost" id="photoClear" style="display:none">\u2715 '+TXT[lang()].clear+'</button>'+
  '</div>'+
  '<input type="file" id="photoInput" accept="image/*" hidden>'+
  '<input type="file" id="photoCam" accept="image/*" capture="environment" hidden>'+
  '<img id="photoPreview" alt="" style="display:none;max-width:200px;max-height:150px;border-radius:10px;margin-top:8px">';
 form.insertBefore(box,tip||form.lastElementChild);
 var input=box.querySelector('#photoInput'),cam=box.querySelector('#photoCam'),pv=box.querySelector('#photoPreview'),clearBtn=box.querySelector('#photoClear');
 function use(e){
  var f=e.target.files&&e.target.files[0];
  if(!f){return}
  compress(f,function(d){
   if(!d){photo=null;pv.style.display='none';clearBtn.style.display='none';e.target.value='';alert(TXT[lang()].tooBig);return}
   photo=d;pv.src=d;pv.style.display='block';clearBtn.style.display='inline-flex'});
  e.target.value='';
 }
 input.addEventListener('change',use);
 cam.addEventListener('change',use);
 box.querySelector('#photoPick').addEventListener('click',function(){input.click()});
 box.querySelector('#photoShoot').addEventListener('click',function(){cam.click()});
 clearBtn.addEventListener('click',function(){photo=null;pv.style.display='none';pv.src='';clearBtn.style.display='none'});
}
function decorate(){
 document.querySelectorAll('article.item-card').forEach(function(a){
  if(a.dataset.ph)return;
  var b=a.querySelector('[data-match]');if(!b)return;
  var src=images[b.getAttribute('data-match')];
  var im=a.querySelector('.item-art img');
  if(src&&im){im.src=src;a.dataset.ph='1'}
 });
}
new MutationObserver(function(){addInput();decorate()}).observe(document.body,{childList:true,subtree:true});
})();
