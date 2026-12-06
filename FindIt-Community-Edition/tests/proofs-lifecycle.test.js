const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
delete process.env.SUPABASE_URL;delete process.env.SUPABASE_KEY;delete process.env.ADMIN_EMAIL;delete process.env.ADMIN_PASSWORD;delete process.env.BREVO_API_KEY;
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.plbak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
const store=require('../server/store'),auth=require('../server/auth'),server=require('../server/index');
let base='';
const H=t=>Object.assign({'Content-Type':'application/json','connection':'close'},t?{Authorization:'Bearer '+t}:{});
const post=async(p,obj,t)=>{const r=await fetch(base+p,{method:'POST',headers:H(t),body:JSON.stringify(obj)});return{r,body:await r.json().catch(()=>({}))}};
const get=async(p,t)=>{const r=await fetch(base+p,{headers:H(t)});return{r,body:await r.json().catch(()=>({}))}};
const login=async(email,password,kind)=>{const{r,body}=await post('/api/login',{email,password,kind});assert.equal(r.status,200);return body.token};
let finderT,c1T,c2T,c3T,c4T,itemId;
test.before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
const db=store.load();
db.users.push({id:'p-finder',name:'Finder',email:'p-finder@example.com',password:auth.hash('finderpass1'),role:'member',verified:true});
db.users.push({id:'p-c1',name:'Claim One',email:'p-c1@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
db.users.push({id:'p-c2',name:'Claim Two',email:'p-c2@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
db.users.push({id:'p-c3',name:'Claim Three',email:'p-c3@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
db.users.push({id:'p-c4',name:'Claim Four',email:'p-c4@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
store.save(db);
finderT=await login('p-finder@example.com','finderpass1');c1T=await login('p-c1@example.com','claimpass1');c2T=await login('p-c2@example.com','claimpass1');c3T=await login('p-c3@example.com','claimpass1');c4T=await login('p-c4@example.com','claimpass1');
const c=await post('/api/items',{title:'Found blue phone test',description:'blue phone found near hall',location:'Hall',type:'found',category:'Electronics',contactEmail:'finder-real@example.com'},finderT);
assert.equal(c.r.status,201);itemId=c.body.id});
test.after(()=>{try{server.close()}catch(e){}try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});

test('only one claim can be accepted for a found item',async()=>{
const p1=await post('/api/items/'+itemId+'/proofs',{text:'it is my blue phone, scratch on the back'},c1T);assert.equal(p1.r.status,201);
const p2=await post('/api/items/'+itemId+'/proofs',{text:'mine, blue case with a sticker'},c2T);assert.equal(p2.r.status,201);
const list=await get('/api/items/'+itemId+'/proofs',finderT);assert.equal(list.body.proofs.length,2);
const a1=await post('/api/proofs/'+list.body.proofs[0].id+'/accept',{},finderT);assert.equal(a1.r.status,200);
const a2=await post('/api/proofs/'+list.body.proofs[1].id+'/accept',{},finderT);assert.equal(a2.r.status,400);
const it=(await get('/api/items',finderT)).body.find(x=>x.id===itemId);assert.equal(it.claimed,true);assert.equal(it.status,'resolved')});

test('an accepted claim keeps the contact details captured at acceptance',async()=>{
const before=await get('/api/items/'+itemId+'/proofs',c1T);assert.equal(before.body.proofs[0].contactEmail,'finder-real@example.com');
const ed=await post('/api/items/'+itemId+'/edit',{contactEmail:'finder-changed@example.com'},finderT);assert.equal(ed.r.status,200);
const after=await get('/api/items/'+itemId+'/proofs',c1T);assert.equal(after.body.proofs[0].contactEmail,'finder-real@example.com')});

test('a resolved report accepts no new proofs and no decisions until reopened',async()=>{
const c=await post('/api/items',{title:'Found green wallet test',description:'green wallet found',location:'Cafe',type:'found',category:'Accessories',contactEmail:'finder-real@example.com'},finderT);const id=c.body.id;
const p1=await post('/api/items/'+id+'/proofs',{text:'green wallet with a photo inside'},c1T);assert.equal(p1.r.status,201);
const rs=await post('/api/items/'+id+'/resolve',{},finderT);assert.equal(rs.r.status,200);
const p3=await post('/api/items/'+id+'/proofs',{text:'late claim, it is mine really'},c3T);assert.equal(p3.r.status,400);
const pending=(await get('/api/items/'+id+'/proofs',finderT)).body.proofs.find(p=>p.status==='pending');assert.ok(pending);
assert.equal((await post('/api/proofs/'+pending.id+'/reject',{},finderT)).r.status,400);
assert.equal((await post('/api/items/'+id+'/reopen',{},finderT)).r.status,200);
assert.equal((await post('/api/proofs/'+pending.id+'/reject',{},finderT)).r.status,200);
await post('/api/items/'+id+'/delete',{},finderT)});

test('a corrupt database file yields a safe 500, not a hanging request',async()=>{
const good=fs.readFileSync(dbFile,'utf8');fs.writeFileSync(dbFile,'corrupt{json');
const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),5000);
try{const r=await fetch(base+'/api/items',{headers:H(),signal:ac.signal});assert.equal(r.status,500)}finally{clearTimeout(tm)}
fs.writeFileSync(dbFile,good);
const ok=await get('/api/items');assert.equal(ok.r.status,200)});

test('an accepted claim closes new submissions and makes the report final',async()=>{
const r=await post('/api/items/'+itemId+'/proofs',{text:'late claim after accepted one'},c4T);
assert.equal(r.r.status,400);assert.match(r.body.error,/already accepted|resolved/)});

test('resolve and reopen cannot change a claimed report (owner and admin routes)',async()=>{
assert.equal((await post('/api/items/'+itemId+'/reopen',{},finderT)).r.status,400);
assert.equal((await post('/api/items/'+itemId+'/resolve',{},finderT)).r.status,400);
const db=store.load();db.users.push({id:'p-admin',name:'Adm',email:'p-admin@example.com',password:auth.hash('adminpass1'),role:'admin',verified:true});store.save(db);
const at=await login('p-admin@example.com','adminpass1','admin');
assert.equal((await post('/api/admin/items/'+itemId+'/reopen',{},at)).r.status,400);
const r=await post('/api/items/'+itemId+'/proofs',{text:'trying after reopen attempt'},c4T);assert.equal(r.r.status,400);
const it=(await get('/api/items',finderT)).body.find(x=>x.id===itemId);assert.equal(it.status,'resolved')});

test('a whitespace-only or invalid contact cannot be used to accept a claim',async()=>{
const c=await post('/api/items',{title:'Found grey scarf test',description:'scarf found near gate',location:'Gate',type:'found',category:'Accessories',contactEmail:'finder-real@example.com'},finderT);const id=c.body.id;
const db=store.load();const it=db.items.find(x=>x.id===id);it.contactEmail='   ';it.contactPhone='  ';store.save(db);
const pr=await post('/api/items/'+id+'/proofs',{text:'grey scarf with a red tag'},c4T);assert.equal(pr.r.status,201);
const pend=(await get('/api/items/'+id+'/proofs',finderT)).body.proofs.find(x=>x.status==='pending');
assert.equal((await post('/api/proofs/'+pend.id+'/accept',{},finderT)).r.status,400);
const db2=store.load();db2.items.find(x=>x.id===id).contactEmail='not-an-email';db2.items.find(x=>x.id===id).contactPhone='12';store.save(db2);
assert.equal((await post('/api/proofs/'+pend.id+'/accept',{},finderT)).r.status,400);
await post('/api/items/'+id+'/delete',{},finderT)});

test('accepting a claim rejects the other pending proofs of that report',async()=>{
const c=await post('/api/items',{title:'Found black bag test',description:'black bag found',location:'Hall',type:'found',category:'Bags',contactPhone:'+905551112244'},finderT);const id=c.body.id;
await post('/api/items/'+id+'/proofs',{text:'black bag with a zipper tag'},c1T);await post('/api/items/'+id+'/proofs',{text:'black bag, laptop inside it'},c2T);
const list=(await get('/api/items/'+id+'/proofs',finderT)).body.proofs;
assert.equal((await post('/api/proofs/'+list[0].id+'/accept',{},finderT)).r.status,200);
const after=(await get('/api/items/'+id+'/proofs',finderT)).body.proofs;
assert.equal(after.filter(x=>x.status==='pending').length,0);assert.equal(after.filter(x=>x.status==='accepted').length,1);
await post('/api/items/'+id+'/delete',{},finderT)});

test('a legacy accepted proof without a snapshot gets one on first read and keeps it',async()=>{
const c=await post('/api/items',{title:'Found silver key test',description:'silver key found',location:'Lab',type:'found',category:'Keys',contactEmail:'old-contact@example.com'},finderT);const id=c.body.id;
const db=store.load();db.proofs=db.proofs||[];db.proofs.push({id:'legacy-p1',itemId:id,userId:'p-c1',userName:'Claim One',text:'silver key with a ring',status:'accepted',date:new Date().toISOString()});store.save(db);
const first=await get('/api/items/'+id+'/proofs',c1T);assert.equal(first.body.proofs[0].contactEmail,'old-contact@example.com');
await post('/api/items/'+id+'/edit',{contactEmail:'new-contact@example.com'},finderT);
const second=await get('/api/items/'+id+'/proofs',c1T);assert.equal(second.body.proofs[0].contactEmail,'old-contact@example.com');
await post('/api/items/'+id+'/delete',{},finderT)});

test('a proof cannot be accepted while the report has no usable contact',async()=>{
const c=await post('/api/items',{title:'Found old badge test',description:'badge found near gate',location:'Gate',type:'found',category:'Other',contactEmail:'finder-real@example.com'},finderT);assert.equal(c.r.status,201);
const db=store.load();const it=db.items.find(x=>x.id===c.body.id);it.contactEmail='';it.contactPhone='';store.save(db); // legacy record with no contact
const pr=await post('/api/items/'+c.body.id+'/proofs',{text:'that badge is mine, name engraved'},c4T);assert.equal(pr.r.status,201);
const list=await get('/api/items/'+c.body.id+'/proofs',finderT);const pend=list.body.proofs.find(x=>x.status==='pending');assert.ok(pend);
const acc=await post('/api/proofs/'+pend.id+'/accept',{},finderT);assert.equal(acc.r.status,400);assert.match(acc.body.error,/contact/);
const fix=await post('/api/items/'+c.body.id+'/edit',{contactPhone:'+905551112233'},finderT);assert.equal(fix.r.status,200);
const acc2=await post('/api/proofs/'+pend.id+'/accept',{},finderT);assert.equal(acc2.r.status,200);
await post('/api/items/'+c.body.id+'/delete',{},finderT)});
