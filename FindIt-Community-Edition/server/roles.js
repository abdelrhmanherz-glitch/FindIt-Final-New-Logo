function sweep(m,now){if(m.size<500)return;for(const [k,v] of m)if(v.reset<now)m.delete(k)}
const hits=new Map(),fails=new Map(),failsByEmail=new Map(),codes=new Map(),asks=new Map(),vcodes=new Map();
async function sendMail(to,subject,text){const key=process.env.BREVO_API_KEY,from=process.env.MAIL_FROM;if(!key||!from)throw Error('mail not configured');const r=await fetch(process.env.BREVO_URL||'https://api.brevo.com/v3/smtp/email',{method:'POST',headers:{'api-key':key,'Content-Type':'application/json',accept:'application/json'},body:JSON.stringify({sender:{name:'FindIt',email:from},to:[{email:to}],subject,textContent:text})});if(!r.ok)throw Error('brevo '+r.status+' '+await r.text())}
const M={
notadmin:['You are not admin here','Burada yönetici değilsiniz'],
bad:['Incorrect email or password','E-posta veya şifre hatalı'],
wrongkind:['Wrong login type for this account','Bu hesap için yanlış giriş türü'],
fields:['Enter a name, a valid email and a password of at least 8 characters','Ad, geçerli e-posta ve en az 8 karakterli şifre girin'],
pw:['Password must be at least 8 characters and include a letter and a number','Şifre en az 8 karakter olmalı ve bir harf ile bir rakam içermeli'],
sno:['Student number must be 9 digits and start with 2 (e.g. 214210115)','Öğrenci numarası 9 haneli olmalı ve 2 ile başlamalı (örn. 214210115)'],
kind:['Choose Student or Admin','Öğrenci veya Yönetici seçin'],
cardrequired:['Your student card is required to register','Kayıt için öğrenci kartınız gerekli'],
email:['Email already registered','Bu e-posta zaten kayıtlı'],
snotaken:['This student number already has an account','Bu öğrenci numarası için zaten bir hesap var'],
mailfail:['Could not send the email. Try again later.','E-posta gönderilemedi. Daha sonra tekrar deneyin.'],
code:['Wrong or expired code','Kod hatalı veya süresi dolmuş'],
sent:['If this email is registered, a code was sent.','Bu e-posta kayıtlıysa bir kod gönderildi.'],
wait:['Too many attempts. Try again in a few minutes.','Çok fazla deneme. Birkaç dakika sonra tekrar deneyin.'],
vsent:['We sent a verification code to your email. Enter it to activate your account.','E-postana bir doğrulama kodu gönderdik. Hesabını açmak için kodu gir.'],
needverify:['Please verify your email first. We sent you a new code.','Önce e-postanı doğrulaman gerekiyor. Sana yeni bir kod gönderdik.'],
resetsent:['3 wrong attempts. We sent a reset code to your email.','3 hatalı deneme. E-postana bir şifre sıfırlama kodu gönderdik.']};
function err(json,res,code,k,extra){return json(res,code,Object.assign({error:M[k][0],error_tr:M[k][1]},extra||{}))}
function strong(pw){return pw.length>=8&&/[a-zA-Zğüşöçıİ\u0600-\u06FF]/.test(pw)&&/[0-9]/.test(pw)}
function canAsk(key,now){const a=(asks.get(key)||[]).filter(t=>t>now-600000);if(a.length>=3)return false;a.push(now);asks.set(key,a);return true}
function newCode(map,email,crypto,now){const code=String(crypto.randomInt(100000,1000000));map.set(email,{hash:crypto.createHash('sha256').update(code).digest('hex'),exp:now+900000,tries:0});return code}
function checkCode(map,email,code,crypto,now){const c=map.get(email);if(!c||c.exp<now||c.tries>=5)return false;c.tries++;return c.hash===crypto.createHash('sha256').update(code).digest('hex')}
module.exports=async function(route,req,res,db,h){
if(req.method!=='POST'||!['/api/register','/api/login','/api/forgot','/api/reset','/api/verify'].includes(route))return false;
const {json,body,publicUser,activity,save,crypto,auth}=h;
const b=await body(req);const kind=String(b.kind||'').toLowerCase();const email=String(b.email||'').trim().toLowerCase();const pw=String(b.password||'');
const ip=auth.clientIp(req);
const now=Date.now();let rec=fails.get(ip);if(!rec||rec.reset<now)rec={count:0,reset:now+600000};
if(rec.count>=20){err(json,res,429,'wait');return true}
if(route!=='/api/login'){if(hits.size>5000)hits.clear();const hh=hits.get(ip),nr=(!hh||hh.reset<now)?{c:0,reset:now+600000}:hh;nr.c++;hits.set(ip,nr);if(nr.c>30){err(json,res,429,'wait');return true}}
async function sendVerify(){if(!canAsk('v:'+email,now)){err(json,res,429,'wait');return false}
const code=newCode(vcodes,email,crypto,now);
try{await sendMail(email,'FindIt verification code','Your FindIt verification code is '+code+'. It works for 15 minutes. If you did not register, ignore this email.')}catch(e){console.error('Verify mail failed:',e.message);err(json,res,502,'mailfail');return false}
return true}
async function sendReset(){if(!canAsk(email,now))return'limit';
const code=newCode(codes,email,crypto,now);
try{await sendMail(email,'FindIt password reset code','Your FindIt reset code is '+code+'. It works for 15 minutes. If you did not ask for it, ignore this email.')}catch(e){console.error('Reset mail failed:',e.message);return'fail'}
return true}
if(route==='/api/forgot'){
const u=db.users.find(x=>x.email===email);
if(u){const r=await sendReset();if(r==='limit'){err(json,res,429,'wait');return true}if(r==='fail'){err(json,res,502,'mailfail');return true}}
json(res,200,{ok:true,error:M.sent[0],error_tr:M.sent[1]});return true}
if(route==='/api/reset'){
const code=String(b.code||'').trim();
if(!checkCode(codes,email,code,crypto,now)){err(json,res,400,'code');return true}
if(!strong(pw)){err(json,res,400,'pw');return true}
const u=db.users.find(x=>x.email===email);if(!u){err(json,res,400,'code');return true}
u.password=auth.hash(pw);u.sv=(u.sv||0)+1;codes.delete(email);for(const k of [...failsByEmail.keys()])if(k.endsWith('|'+email)||k==='*|'+email)failsByEmail.delete(k);activity(db,u,'Password','Password was reset');save(db);
json(res,200,{ok:true});return true}
if(route==='/api/verify'){
const u=db.users.find(x=>x.email===email);
if(!u||u.verified!==false){err(json,res,400,'code');return true}
if(!checkCode(vcodes,email,String(b.code||'').trim(),crypto,now)){err(json,res,400,'code');return true}
u.verified=true;vcodes.delete(email);activity(db,u,'Verified','Email verified');save(db);
json(res,200,{token:auth.issue(u),user:publicUser(u)});return true}
if(route==='/api/login'){
const u=db.users.find(x=>x.email===email);
if(kind==='admin'&&(!u||u.role!=='admin')){rec.count++;fails.set(ip,rec);err(json,res,403,'notadmin');return true}
const pk=email+'|'+ip;sweep(failsByEmail,now);sweep(fails,now);const lk=u&&failsByEmail.get(pk),gk=u&&failsByEmail.get('*|'+email);if((lk&&lk.reset>now&&lk.count>=6)||(gk&&gk.reset>now&&gk.count>=(u.role==='admin'?12:30))){err(json,res,429,'wait');return true}
if(!u||!auth.verify(pw,u.password)){rec.count++;fails.set(ip,rec);
if(u){let g=failsByEmail.get('*|'+email);if(!g||g.reset<now)g={count:0,reset:now+900000};g.count++;failsByEmail.set('*|'+email,g);let r=failsByEmail.get(pk);if(!r||r.reset<now)r={count:0,reset:now+900000};r.count++;failsByEmail.set(pk,r);
if(r.count===3){const s=await sendReset();if(s===true){err(json,res,429,'resetsent',{reset:true});return true}if(s==='fail'){err(json,res,502,'mailfail');return true}err(json,res,429,'wait');return true}}
err(json,res,401,'bad');return true}
if(u.verified===false){if(await sendVerify())err(json,res,403,'needverify',{needsVerification:true});return true}
if(u.role==='admin'&&kind!=='admin'){err(json,res,403,'wrongkind');return true}
if(u.role!=='admin'&&u.kind&&u.kind!==kind){err(json,res,403,'wrongkind');return true}
failsByEmail.delete(pk);
json(res,200,{token:auth.issue(u),user:publicUser(u)});return true}
if(kind==='admin'){err(json,res,403,'notadmin');return true}
if(kind!=='student'){err(json,res,400,'kind');return true}
const cardRec=b.cardToken?require('./card').peek(String(b.cardToken)):null;
if(kind==='student'&&!cardRec){err(json,res,400,'cardrequired');return true}
const typedName=String(b.name||'').trim();
const name=String((cardRec&&cardRec.name)||typedName).trim();
if(name.length<2||name.length>60||!/^\S+@\S+\.\S+$/.test(email)){err(json,res,400,'fields');return true}
if(!strong(pw)){err(json,res,400,'pw');return true}
const typedSno=String(b.studentNo||'').trim();
const sno=cardRec?String(cardRec.studentNo||''):typedSno;
if(!/^2[0-9]{8}$/.test(sno)){err(json,res,400,'sno');return true}
const cardFields=cardRec?{cardVerified:cardRec.status==='verified',nameLocked:cardRec.status==='verified',cardStatus:cardRec.status}:{cardVerified:false,nameLocked:false,cardStatus:'none'};
const existing=db.users.find(x=>x.email===email);
if(existing&&existing.verified!==false){err(json,res,409,'email');return true}
if(kind==='student'&&db.users.some(x=>x.studentNo===sno&&x.email!==email&&x.verified!==false)){err(json,res,409,'snotaken');return true}
if(kind==='student')db.users=db.users.filter(x=>!(x.studentNo===sno&&x.email!==email&&x.verified===false));
if(cardRec)require('./card').burn(String(b.cardToken));
if(existing){existing.createdAt=Date.now();existing.name=name;existing.password=auth.hash(pw);existing.kind=kind;existing.studentNo=sno||undefined;Object.assign(existing,cardFields);existing.typedName=typedName;existing.typedStudentNo=typedSno||undefined;
if(await sendVerify()){save(db);json(res,200,{ok:true,needsVerification:true,error:M.vsent[0],error_tr:M.vsent[1]})}
return true}
const u={id:crypto.randomUUID(),name,email,password:auth.hash(pw),role:'member',kind,studentNo:sno||undefined,verified:false,createdAt:Date.now(),...cardFields,typedName:typedName,typedStudentNo:typedSno||undefined};
db.users.push(u);activity(db,u,'Joined','Created an account');
if(cardRec&&cardRec.status==='review'){(db.cardReviews=db.cardReviews||[]).push({id:crypto.randomUUID(),userId:u.id,email,name:cardRec.name,studentNo:cardRec.studentNo,typedName:typedName,typedStudentNo:typedSno||'',confidence:cardRec.confidence,status:'pending',at:Date.now()})}
if(await sendVerify()){save(db);json(res,201,{ok:true,needsVerification:true,error:M.vsent[0],error_tr:M.vsent[1]})}
return true};
