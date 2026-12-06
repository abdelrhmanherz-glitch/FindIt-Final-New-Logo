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
let finderT,c1T,c2T,c3T,itemId;
test.before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
const db=store.load();
db.users.push({id:'p-finder',name:'Finder',email:'p-finder@example.com',password:auth.hash('finderpass1'),role:'member',verified:true});
db.users.push({id:'p-c1',name:'Claim One',email:'p-c1@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
db.users.push({id:'p-c2',name:'Claim Two',email:'p-c2@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
db.users.push({id:'p-c3',name:'Claim Three',email:'p-c3@example.com',password:auth.hash('claimpass1'),role:'member',verified:true});
store.save(db);
finderT=await login('p-finder@example.com','finderpass1');c1T=await login('p-c1@example.com','claimpass1');c2T=await login('p-c2@example.com','claimpass1');c3T=await login('p-c3@example.com','claimpass1');
const c=await post('/api/items',{title:'Found blue phone test',description:'blue phone found near hall',location:'Hall',type:'found',category:'Electronics',contactEmail:'finder-real@example.com'},finderT);
assert.equal(c.r.status,201);itemId=c.body.id});
test.after(()=>{try{server.close()}catch(e){}try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});

test('only one claim can be accepted for a found item',async()=>{
const p1=await post('/api/items/'+itemId+'/proofs',{text:'it is my blue phone, scratch on the back'},c1T);assert.equal(p1.r.status,201);
const p2=await post('/api/items/'+itemId+'/proofs',{text:'mine, blue case with a sticker'},c2T);assert.equal(p2.r.status,201);
const list=await get('/api/items/'+itemId+'/proofs',finderT);assert.equal(list.body.proofs.length,2);
const a1=await post('/api/proofs/'+list.body.proofs[0].id+'/accept',{},finderT);assert.equal(a1.r.status,200);
const a2=await post('/api/proofs/'+list.body.proofs[1].id+'/accept',{},finderT);assert.equal(a2.r.status,409)});

test('an accepted claim keeps the contact details captured at acceptance',async()=>{
const before=await get('/api/items/'+itemId+'/proofs',c1T);assert.equal(before.body.proofs[0].contactEmail,'finder-real@example.com');
const ed=await post('/api/items/'+itemId+'/edit',{contactEmail:'finder-changed@example.com'},finderT);assert.equal(ed.r.status,200);
const after=await get('/api/items/'+itemId+'/proofs',c1T);assert.equal(after.body.proofs[0].contactEmail,'finder-real@example.com')});

test('a resolved report accepts no new proofs and no decisions until reopened',async()=>{
const rs=await post('/api/items/'+itemId+'/resolve',{},finderT);assert.equal(rs.r.status,200);
const p3=await post('/api/items/'+itemId+'/proofs',{text:'late claim, it is mine really'},c3T);assert.equal(p3.r.status,400);
const mine=await get('/api/items/'+itemId+'/proofs',finderT);const pending=mine.body.proofs.find(p=>p.status==='pending');assert.ok(pending);
const dec=await post('/api/proofs/'+pending.id+'/reject',{},finderT);assert.equal(dec.r.status,400);
const ro=await post('/api/items/'+itemId+'/reopen',{},finderT);assert.equal(ro.r.status,200);
const dec2=await post('/api/proofs/'+pending.id+'/reject',{},finderT);assert.equal(dec2.r.status,200);
const p3b=await post('/api/items/'+itemId+'/proofs',{text:'late claim, it is mine really'},c3T);assert.equal(p3b.r.status,201)});

test('a corrupt database file yields a safe 500, not a hanging request',async()=>{
const good=fs.readFileSync(dbFile,'utf8');fs.writeFileSync(dbFile,'corrupt{json');
const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),5000);
try{const r=await fetch(base+'/api/items',{headers:H(),signal:ac.signal});assert.equal(r.status,500)}finally{clearTimeout(tm)}
fs.writeFileSync(dbFile,good);
const ok=await get('/api/items');assert.equal(ok.r.status,200)});
