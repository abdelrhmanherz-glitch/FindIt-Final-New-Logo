const fails=new Map();
const M={
notadmin:['You are not admin here','Burada admin degilsiniz'],
bad:['Incorrect email or password','E-posta veya sifre hatali'],
wrongkind:['Wrong login type for this account','Bu hesap icin yanlis giris turu'],
fields:['Enter a name, a valid email and a password of at least 8 characters','Ad, gecerli e-posta ve en az 8 karakterli sifre girin'],
sno:['Enter a valid student number (digits only)','Gecerli bir ogrenci numarasi girin (sadece rakam)'],
phone:['Enter a valid phone number','Gecerli bir telefon numarasi girin'],
kind:['Choose Student or Guest','Ogrenci veya Misafir secin'],
email:['Email already registered','Bu e-posta zaten kayitli'],
snotaken:['This student number already has an account','Bu ogrenci numarasi icin zaten bir hesap var'],
wait:['Too many attempts. Try again in a few minutes.','Cok fazla deneme. Birkac dakika sonra tekrar deneyin.']};
function err(json,res,code,k){return json(res,code,{error:M[k][0],error_tr:M[k][1]})}
module.exports=async function(route,req,res,db,h){
if(req.method!=='POST'||(route!=='/api/register'&&route!=='/api/login'))return false;
const {json,body,publicUser,activity,save,crypto,auth}=h;
const b=await body(req);const kind=String(b.kind||'').toLowerCase();const email=String(b.email||'').trim().toLowerCase();const pw=String(b.password||'');
const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
const now=Date.now();let rec=fails.get(ip);if(!rec||rec.reset<now)rec={count:0,reset:now+600000};
if(rec.count>=15){err(json,res,429,'wait');return true}
if(route==='/api/login'){
const u=db.users.find(x=>x.email===email);
if(kind==='admin'&&(!u||u.role!=='admin')){rec.count++;fails.set(ip,rec);err(json,res,403,'notadmin');return true}
if(!u||!auth.verify(pw,u.password)){rec.count++;fails.set(ip,rec);err(json,res,401,'bad');return true}
if(u.role==='admin'&&kind!=='admin'){err(json,res,403,'wrongkind');return true}
if(u.role!=='admin'&&u.kind&&u.kind!==kind){err(json,res,403,'wrongkind');return true}
json(res,200,{token:auth.issue(u),user:publicUser(u)});return true}
if(kind==='admin'){err(json,res,403,'notadmin');return true}
if(kind!=='student'&&kind!=='guest'){err(json,res,400,'kind');return true}
const name=String(b.name||'').trim();
if(name.length<2||name.length>60||!/^\S+@\S+\.\S+$/.test(email)||pw.length<8){err(json,res,400,'fields');return true}
let sno='',phone='';
if(kind==='student'){sno=String(b.studentNo||'').trim();if(!/^[0-9]{4,15}$/.test(sno)){err(json,res,400,'sno');return true}}
else{phone=String(b.phone||'').trim();if(!/^[0-9+ ()-]{7,20}$/.test(phone)){err(json,res,400,'phone');return true}}
if(db.users.some(x=>x.email===email)){err(json,res,409,'email');return true}
if(kind==='student'&&db.users.some(x=>x.studentNo===sno)){err(json,res,409,'snotaken');return true}
const u={id:crypto.randomUUID(),name,email,password:auth.hash(pw),role:'member',kind,studentNo:sno||undefined,phone:phone||undefined};
db.users.push(u);activity(db,u,'Joined','Created an account');save(db);
json(res,201,{token:auth.issue(u),user:publicUser(u)});return true};
