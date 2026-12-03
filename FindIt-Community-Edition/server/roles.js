const fails=new Map(),codes=new Map(),asks=new Map();
async function sendMail(to,code){const key=process.env.BREVO_API_KEY,from=process.env.MAIL_FROM;if(!key||!from)throw Error('mail not configured');const r=await fetch(process.env.BREVO_URL||'https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({sender:{name:'FindIt',email:from},to:[{email:to}],subject:'FindIt password reset code',textContent:'Your FindIt reset code is '+code+'. It works for 15 minutes. If you did not ask for it, ignore this email.'})});if(!r.ok)throw Error('brevo '+r.status+' '+await r.text())}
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
mailfail:['Could not send the email. Try again later.','E-posta gonderilemedi. Daha sonra tekrar deneyin.'],
code:['Wrong or expired code','Kod hatali veya suresi dolmus'],
sent:['If this email is registered, a code was sent.','Bu e-posta kayitliysa bir kod gonderildi.'],
wait:['Too many attempts. Try again in a few minutes.','Cok fazla deneme. Birkac dakika sonra tekrar deneyin.']};
function err(json,res,code,k){return json(res,code,{error:M[k][0],error_tr:M[k][1]})}
module.exports=async function(route,req,res,db,h){
if(req.method!=='POST'||!['/api/register','/api/login','/api/forgot','/api/reset'].includes(route))return false;
const {json,body,publicUser,activity,save,crypto,auth}=h;
const b=await body(req);const kind=String(b.kind||'').toLowerCase();const email=String(b.email||'').trim().toLowerCase();const pw=String(b.password||'');
const ip=String(req.headers['x-forwarded-for']||req.socket.remoteAddress||'').split(',')[0].trim();
const now=Date.now();let rec=fails.get(ip);if(!rec||rec.reset<now)rec={count:0,reset:now+600000};
if(rec.count>=15){err(json,res,429,'wait');return true}
if(route==='/api/forgot'){
const a=asks.get(email)||[];const recent=a.filter(t=>t>now-600000);
if(recent.length>=3){err(json,res,429,'wait');return true}
const u=db.users.find(x=>x.email===email);
if(u){recent.push(now);asks.set(email,recent);const code=String(crypto.randomInt(100000,1000000));
try{await sendMail(email,code);codes.set(email,{hash:crypto.createHash('sha256').update(code).digest('hex'),exp:now+900000,tries:0})}catch(e){console.error('Reset mail failed:',e.message);err(json,res,502,'mailfail');return true}}
json(res,200,{ok:true,error:M.sent[0],error_tr:M.sent[1]});return true}
if(route==='/api/reset'){
const c=codes.get(email);const code=String(b.code||'').trim();
if(!c||c.exp<now||c.tries>=5){err(json,res,400,'code');return true}
c.tries++;
if(c.hash!==crypto.createHash('sha256').update(code).digest('hex')){err(json,res,400,'code');return true}
if(pw.length<8){err(json,res,400,'fields');return true}
const u=db.users.find(x=>x.email===email);if(!u){err(json,res,400,'code');return true}
u.password=auth.hash(pw);codes.delete(email);activity(db,u,'Password','Password was reset');save(db);
json(res,200,{ok:true});return true}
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
