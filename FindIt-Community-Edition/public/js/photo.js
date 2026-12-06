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
 var box=document.createElement('div');
 box.id='photoBox';box.className='form-group';box.style.margin='12px 0';
 box.innerHTML='<label>Photo (optional)</label><input type="file" id="photoInput" accept="image/*"><img id="photoPreview" style="display:none;max-width:200px;max-height:150px;border-radius:10px;margin-top:8px">';
 form.insertBefore(box,tip||form.lastElementChild);
 box.querySelector('#photoInput').addEventListener('change',function(e){
  var f=e.target.files[0],pv=box.querySelector('#photoPreview');
  if(!f){photo=null;pv.style.display='none';return}
  compress(f,function(d){
   if(!d){photo=null;pv.style.display='none';e.target.value='';alert((localStorage.getItem('fi-lang')||'en')==='tr'?'Bu fotoğraf kullanılamadı. Daha küçük bir fotoğraf dene.':'Could not use this photo. Try a smaller one.');return}
   photo=d;pv.src=d;pv.style.display='block'});
 });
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
