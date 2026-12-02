const fs=require('fs');
const db=JSON.parse(fs.readFileSync('data/db.json','utf8'));
const files=fs.readdirSync('public/assets/photos').filter(f=>/\.jpg$/i.test(f));
const seen={};let n=0;
db.items.forEach(x=>{
  const k=x.title.toLowerCase();
  seen[k]=(seen[k]||0)+1;
  const want=seen[k]===1?k:k+' ('+seen[k]+')';
  const f=files.find(p=>p.toLowerCase().replace(/\.jpg$/,'')===want);
  if(f){x.image='/assets/photos/'+f;n++}
});
fs.writeFileSync('data/db.json',JSON.stringify(db,null,2));
console.log('تم ربط '+n+' صورة من '+db.items.length+' إعلان');