(function(){
var photo=null,images={},busy=false,waiting=[];
var origFetch=window.fetch.bind(window);
function release(){var q=waiting;waiting=[];q.forEach(function(f){try{f()}catch(e){}}) }
window.fetch=function(url,opts){
 opts=opts||{};
 var isItems=typeof url==='string'&&url==='/api/items'||typeof url==='string'&&url==='/api/items/';
 var isPost=typeof url==='string'&&url.indexOf('/api/items')===0&&(opts.method||'GET').toUpperCase()==='POST'&&url.replace(/\/$/,'')==='/api/items';
 // The photo is still being prepared (its numbers may be getting covered), so the
 // publish waits for it instead of going out without the picture.
 if(isPost&&!photo&&busy){
  return new Promise(function(resolve,reject){waiting.push(function(){send().then(resolve,reject)})});
 }
 return send();
 function send(){
  var o=opts;
  if(isPost&&photo){try{var b=JSON.parse(o.body);b.image=photo;o=Object.assign({},o,{body:JSON.stringify(b)})}catch(e){}}
  var p=origFetch(url,o);
  if(typeof url==='string'&&url.indexOf('/api/')===0){p.then(function(r){return r.clone().json()}).then(function(d){
   if(Array.isArray(d)){d.forEach(function(x){if(x&&x.id&&x.image)images[x.id]=x.image})}
   if(isPost){photo=null}
   decorate();
  }).catch(function(){})}
  return p;
 }
};
// --- the photo's own GPS position -------------------------------------------------
// A phone writes where it was standing into the photo's EXIF header. We read that
// from the original file, before the picture is resized for upload (resizing throws
// the header away), and put the coordinates on the report. No GPS in the photo, no
// guess: the place picker stays as the way to say where the item is.
function exifGps(buf){
 try{
  var dv=new DataView(buf);
  if(dv.byteLength<12||dv.getUint16(0)!==0xFFD8)return null;   // not a JPEG
  var off=2;
  while(off+4<dv.byteLength){
   if(dv.getUint8(off)!==0xFF){break}
   var marker=dv.getUint8(off+1);
   if(marker===0xD8||marker===0x01||(marker>=0xD0&&marker<=0xD7)){off+=2;continue}
   var len=dv.getUint16(off+2);
   if(marker!==0xE1){off+=2+len;continue}
   var exifStart=off+4;
   if(dv.getUint32(exifStart)!==0x45786966)return null;         // 'Exif'
   var tiff=exifStart+6;
   var little=dv.getUint16(tiff)===0x4949;
   var g16=function(o){return dv.getUint16(o,little)};
   var g32=function(o){return dv.getUint32(o,little)};
   if(g16(tiff+2)!==0x2A)return null;
   var ifd0=tiff+g32(tiff+4),n=g16(ifd0),gps=0;
   for(var i=0;i<n;i++){var e=ifd0+2+i*12;if(g16(e)===0x8825){gps=tiff+g32(e+8)}}
   if(!gps)return null;
   var cnt=g16(gps),out={};
   for(var j=0;j<cnt;j++){
    var e2=gps+2+j*12,tag=g16(e2),num=g32(e2+4),vo=g32(e2+8);
    if(tag===1||tag===3){var ch=String.fromCharCode(dv.getUint8(e2+8));if(tag===1)out.ref=ch;else out.lngRef=ch;continue}
    if(tag===2||tag===4){
     var base=num*8>4?tiff+vo:e2+8;
     var rat=function(o){var d=g32(o+4);return d?g32(o)/d:0};
     var dec=rat(base)+rat(base+8)/60+rat(base+16)/3600;
     if(tag===2)out.lat=dec;else out.lng=dec;
    }
   }
   if(out.lat==null||out.lng==null)return null;
   if(out.ref==='S')out.lat=-out.lat;
   if(out.lngRef==='W')out.lng=-out.lng;
   if(!isFinite(out.lat)||!isFinite(out.lng))return null;
   if(Math.abs(out.lat)>90||Math.abs(out.lng)>180)return null;
   return {lat:out.lat,lng:out.lng};
  }
 }catch(e){}
 return null;
}
var placesCache=null;
function loadPlaces(cb){
 if(placesCache){cb(placesCache);return}
 fetch('/api/places').then(function(r){return r.json()}).then(function(d){placesCache=(d&&d.places)||[];cb(placesCache)}).catch(function(){cb([])});
}
function metres(aLat,aLng,bLat,bLng){
 var dLat=(aLat-bLat)*111320,dLng=(aLng-bLng)*111320*Math.cos(aLat*Math.PI/180);
 return Math.sqrt(dLat*dLat+dLng*dLng);
}
function nearestPlace(lat,lng,places){
 var best=null,bestD=Infinity;
 places.forEach(function(p){var d=metres(lat,lng,p.lat,p.lng);if(d<bestD){bestD=d;best=p}});
 return best&&bestD<=600?best:null;
}

function compress(file,cb){
 var img=new Image(),fr=new FileReader();
 fr.onload=function(){img.onload=function(){
  var max=800,w=img.width,h=img.height,s=Math.min(1,max/Math.max(w,h));
  var c=document.createElement('canvas');c.width=Math.round(w*s);c.height=Math.round(h*s);
  c.getContext('2d').drawImage(img,0,0,c.width,c.height);
  function finish(){
   var q=0.75,out=c.toDataURL('image/jpeg',q);
   while(out.length>600000&&q>0.3){q-=0.1;out=c.toDataURL('image/jpeg',q)}
   cb(out.length>600000?null:out);
  }
  // A student number on the picture is painted over here, in this browser, before
  // the photo is encoded and sent. A normal photo comes back untouched.
  if(window.FiRedact){window.FiRedact(c,function(){finish()})}else{finish()}};
  img.onerror=function(){cb(null)};img.src=fr.result};
 fr.readAsDataURL(file);
}
function addInput(){
 var form=document.getElementById('reportForm');
 if(!form||form.querySelector('#photoBox'))return;
 var tip=form.querySelector('.form-tip');
 var lang=function(){return (localStorage.getItem('fi-lang')||'en')==='tr'?'tr':'en'};
 var TXT={
  en:{photo:'Photo (optional)',pick:'Choose from gallery',take:'Take a photo',clear:'Remove photo',tooBig:'Could not use this photo. Try a smaller one.',geo:'Check it, and change it above if it is wrong.',geoAt:'Suggested from your photo: '},
  tr:{photo:'Fotoğraf (isteğe bağlı)',pick:'Galeriden seç',take:'Fotoğraf çek',clear:'Fotoğrafı kaldır',tooBig:'Bu fotoğraf kullanılamadı. Daha küçük bir fotoğraf dene.',geo:'Yanlışsa yukarıdan değiştir.',geoAt:'Fotoğraftan öneri: '}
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
  '<img id="photoPreview" alt="" style="display:none;max-width:200px;max-height:150px;border-radius:10px;margin-top:8px">'+
  '<p id="photoGeo" class="photo-geo" style="display:none"></p>';
 form.insertBefore(box,tip||form.lastElementChild);
 var input=box.querySelector('#photoInput'),cam=box.querySelector('#photoCam'),pv=box.querySelector('#photoPreview'),clearBtn=box.querySelector('#photoClear');
 // No coordinates are sent with the form any more. The photo's position is only ever
 // a suggestion in the location field, where he can see it and change it; an exact pin
 // he never saw must not be published with the report.
 function use(e){
  var f=e.target.files&&e.target.files[0];
  if(!f){return}
  var geoNote=box.querySelector('#photoGeo');
  var form=document.getElementById('reportForm');
  // A place name when the photo was taken at one of ours, otherwise the bare
  // coordinates written out, so what he sees is exactly what the report would carry.
  function suggestion(place,lat,lng){
   if(place)return (localStorage.getItem('fi-lang')||'en')==='tr'?place.tr:place.en;
   return Number(lat).toFixed(5)+', '+Number(lng).toFixed(5);
  }
  function setGeo(lat,lng,place){
   if(!form)return;
   var loc=form.querySelector('[name=location]');
   var text=suggestion(place,lat,lng);
   var typed=loc?String(loc.value||'').trim():'';
   var ours=loc&&loc.getAttribute('data-fi-geo')==='photo';
   // Fill it only when he has not written a location himself. A suggestion we put
   // there before is replaced by a newer photo; anything he typed is left alone.
   if(loc&&(!typed||ours)){
    loc.value=text;
    loc.dispatchEvent(new Event('input',{bubbles:true}));
    loc.setAttribute('data-fi-geo','photo');
    if(geoNote){geoNote.textContent=TXT[lang()].geoAt+text+'. '+TXT[lang()].geo;geoNote.style.display='block'}
    return;
   }
   if(!geoNote)return;
   geoNote.textContent=(lang()==='tr'?'Fotoğraf şurada çekilmiş: ':'Your photo was taken at ')+text+'. '+
    (lang()==='tr'?'Yazdığın konum olduğu gibi kalıyor.':'Your location stays as you typed it.');
   if(loc){
    var use=document.createElement('button');
    use.type='button';use.className='btn ghost';
    use.style.cssText='margin-left:8px;padding:4px 10px;font-size:12px';
    use.textContent=lang()==='tr'?'Bunu kullan':'Use it';
    use.addEventListener('click',function(){
     loc.value=text;loc.setAttribute('data-fi-geo','photo');
     loc.dispatchEvent(new Event('input',{bubbles:true}));
     geoNote.textContent=TXT[lang()].geoAt+text+'. '+TXT[lang()].geo;geoNote.style.display='block';
    });
    geoNote.appendChild(use);
   }
   geoNote.style.display='block';
  }
  function clearGeo(){
   if(form){
    var loc=form.querySelector('[name=location]');
    // Only take the suggestion back out; a location he typed stays.
    if(loc&&loc.getAttribute('data-fi-geo')==='photo'){loc.value='';loc.removeAttribute('data-fi-geo')}
   }
   if(geoNote){geoNote.style.display='none';geoNote.textContent=''}
  }
  // Read the untouched file first: the camera writes the GPS into the original,
  // and compressing to a data URL would strip it.
  try{
   var rd=new FileReader();
   rd.onload=function(){
    var gps=exifGps(rd.result);
    if(!gps){clearGeo();return}
    loadPlaces(function(places){setGeo(Math.round(gps.lat*1e6)/1e6,Math.round(gps.lng*1e6)/1e6,nearestPlace(gps.lat,gps.lng,places))});
   };
   rd.readAsArrayBuffer(f);
  }catch(err){}
  busy=true;
  compress(f,function(d){
   busy=false;
   if(!d){photo=null;pv.style.display='none';clearBtn.style.display='none';e.target.value='';release();alert(TXT[lang()].tooBig);return}
   photo=d;pv.src=d;pv.style.display='block';clearBtn.style.display='inline-flex';release()});
  e.target.value='';
 }
 // Once he types in the location field it is his, and no photo may replace it.
 var locField=form.querySelector('[name=location]');
 if(locField&&!locField.getAttribute('data-fi-geo-watch')){
  locField.setAttribute('data-fi-geo-watch','1');
  locField.addEventListener('input',function(e){if(e.isTrusted)locField.removeAttribute('data-fi-geo')});
 }
 input.addEventListener('change',use);
 cam.addEventListener('change',use);
 box.querySelector('#photoPick').addEventListener('click',function(){input.click()});
 box.querySelector('#photoShoot').addEventListener('click',function(){cam.click()});
 clearBtn.addEventListener('click',function(){
  photo=null;pv.style.display='none';pv.src='';clearBtn.style.display='none';
  var fm=document.getElementById('reportForm'),nt=box.querySelector('#photoGeo');
  if(fm){var loc=fm.querySelector('[name=location]');if(loc&&loc.getAttribute('data-fi-geo')==='photo'){loc.value='';loc.removeAttribute('data-fi-geo')}}
  if(nt){nt.style.display='none';nt.textContent=''}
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

// The security-desk guest form: the same photo, from the camera or the gallery.
function guestPhotoField(){
 if(!document.body.classList.contains('guest-mode'))return;
 var f=document.getElementById('reportForm');
 if(!f||f.querySelector('#guestPhotoWrap'))return;
 var wrap=document.createElement('div');
 wrap.className='form-group span2'; wrap.id='guestPhotoWrap';
 wrap.innerHTML='<label>Fotoğraf / Photo</label><div style="display:flex;gap:8px;flex-wrap:wrap"><input id="guestPhotoCam" type="file" accept="image/*" capture="environment" style="display:none"><input id="guestPhotoGal" type="file" accept="image/*" style="display:none"><button type="button" class="btn secondary" id="guestPhotoCamBtn">Kamerayla çek</button><button type="button" class="btn secondary" id="guestPhotoGalBtn">Galeriden seç</button></div><div id="guestPhotoPrev" style="margin-top:8px;font-size:12px;color:var(--muted)"></div>';
 var anchor=f.querySelector('button[type=submit]')||f.lastElementChild;
 if(anchor&&anchor.parentNode)f.insertBefore(wrap,anchor);else f.appendChild(wrap);
 var prev=wrap.querySelector('#guestPhotoPrev');
 function take(file){
  if(!file)return; prev.textContent='Yükleniyor…';
  busy=true;
  compress(file,function(data){
   busy=false;
   if(!data){prev.textContent='Fotoğraf çok büyük, başka bir tane seçin.';release();return}
   photo=data; release(); prev.innerHTML='<img src="'+data+'" alt="" style="width:64px;height:64px;object-fit:cover;border-radius:8px;vertical-align:middle"> Fotoğraf eklendi ✓';
  });
 }
 var cam=wrap.querySelector('#guestPhotoCam'),gal=wrap.querySelector('#guestPhotoGal');
 wrap.querySelector('#guestPhotoCamBtn').addEventListener('click',function(){cam.click()});
 wrap.querySelector('#guestPhotoGalBtn').addEventListener('click',function(){gal.click()});
 cam.addEventListener('change',function(e){take(e.target.files&&e.target.files[0])});
 gal.addEventListener('change',function(e){take(e.target.files&&e.target.files[0])});
}
setInterval(guestPhotoField,1200); guestPhotoField();
})();
