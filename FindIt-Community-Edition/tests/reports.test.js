const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
delete process.env.SUPABASE_URL;delete process.env.SUPABASE_KEY;delete process.env.ADMIN_EMAIL;delete process.env.ADMIN_PASSWORD;delete process.env.BREVO_API_KEY;
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.rpbak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
const store=require('../server/store'),auth=require('../server/auth'),server=require('../server/index');
let base='';
const H=t=>Object.assign({'Content-Type':'application/json','connection':'close'},t?{Authorization:'Bearer '+t}:{});
const post=async(p,obj,t)=>{const r=await fetch(base+p,{method:'POST',headers:H(t),body:JSON.stringify(obj||{})});return{r,body:await r.json().catch(()=>({}))}};
const get=async(p,t)=>{const r=await fetch(base+p,{headers:H(t)});return{r,body:await r.json().catch(()=>({}))}};
const login=async(email,password,kind)=>{const{r,body}=await post('/api/login',{email,password,kind});assert.equal(r.status,200);return body.token};
let fT,lT,xT,aT,itemId;
test.before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port;
const db=store.load();
const mk=(id,name,role)=>db.users.push({id,name,email:id+'@example.com',password:auth.hash('passw0rd1'),role:role||'member',verified:true});
mk('r-finder','Finder');mk('r-liar','Liar');mk('r-other','Other');mk('r-admin','Admin','admin');
store.save(db);
fT=await login('r-finder@example.com','passw0rd1');lT=await login('r-liar@example.com','passw0rd1');xT=await login('r-other@example.com','passw0rd1');aT=await login('r-admin@example.com','passw0rd1','admin');
const c=await post('/api/items',{title:'Found black phone rpt',description:'black phone',location:'Hall',type:'found',category:'Electronics',contactEmail:'finder-real@example.com'},fT);
assert.equal(c.r.status,201);itemId=c.body.id});
test.after(()=>{try{server.close()}catch(e){}try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});

test('report rules: sign in, not own post, valid reason, no duplicates',async()=>{
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'fake_ad'})).r.status,401);
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'fake_ad'},fT)).r.status,400);
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'nope'},xT)).r.status,400);
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'other',note:'x'},xT)).r.status,400);
assert.equal((await post('/api/items/nothing/report',{reason:'fake_ad'},xT)).r.status,404);
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'false_claim',note:'someone took it'},xT)).r.status,201);
assert.equal((await post('/api/items/'+itemId+'/report',{reason:'fake_ad'},xT)).r.status,400)});

test('only admin can read or handle reports',async()=>{
assert.equal((await get('/api/admin/reports',xT)).r.status,403);
assert.equal((await get('/api/admin/reports')).r.status,403);
const l=await get('/api/admin/reports',aT);assert.equal(l.r.status,200);assert.equal(l.body.length,1);assert.equal(l.body[0].reason,'false_claim');
assert.equal((await post('/api/admin/reports/'+l.body[0].id+'/dismiss',{},xT)).r.status,403)});

test('admin can dismiss a report once',async()=>{
const id=(await get('/api/admin/reports',aT)).body[0].id;
assert.equal((await post('/api/admin/reports/'+id+'/dismiss',{},aT)).r.status,200);
assert.equal((await post('/api/admin/reports/'+id+'/dismiss',{},aT)).r.status,400);
assert.equal((await get('/api/admin/reports',aT)).body[0].status,'dismissed')});

test('admin force-reopen needs a reason, is admin only, and disputes the accepted claim',async()=>{
const p=await post('/api/items/'+itemId+'/proofs',{text:'it is my black phone, cracked corner'},lT);assert.equal(p.r.status,201);
const pid=(await get('/api/items/'+itemId+'/proofs',fT)).body.proofs[0].id;
assert.equal((await post('/api/proofs/'+pid+'/accept',{},fT)).r.status,200);
await post('/api/items/'+itemId+'/report',{reason:'false_claim',note:'that was not hers'},xT);
assert.equal((await post('/api/items/'+itemId+'/reopen',{},fT)).r.status,400);
assert.equal((await post('/api/admin/items/'+itemId+'/reopen',{},aT)).r.status,400);
assert.equal((await post('/api/admin/items/'+itemId+'/force-reopen',{reason:'ok enough'},fT)).r.status,403);
assert.equal((await post('/api/admin/items/'+itemId+'/force-reopen',{},aT)).r.status,400);
const f=await post('/api/admin/items/'+itemId+'/force-reopen',{reason:'real owner says the claim was false'},aT);
assert.equal(f.r.status,200);assert.equal(f.body.disputedClaims,1);
const it=(await get('/api/items',fT)).body.find(x=>x.id===itemId);assert.equal(it.status,'open');assert.ok(!it.claimed);
const mine=(await get('/api/items/'+itemId+'/proofs',lT)).body.proofs;assert.equal(mine[0].status,'disputed');assert.ok(!mine[0].contactEmail);
const fin=(await get('/api/items/'+itemId+'/proofs',fT)).body.proofs;assert.equal(fin.length,0);
assert.equal((await get('/api/admin/reports',aT)).body.find(r=>r.note==='that was not hers').status,'actioned');
const act=(await get('/api/stats',aT)).body.activity;assert.ok(act.some(a=>/reopened/i.test(a.action)&&/real owner/.test(a.detail)));
assert.equal((await post('/api/admin/items/'+itemId+'/force-reopen',{reason:'again please'},aT)).r.status,400)});

test('a disputed claimer cannot claim again, but another user can and the finder can accept',async()=>{
const again=await post('/api/items/'+itemId+'/proofs',{text:'trying again with more detail'},lT);assert.equal(again.r.status,400);
const p=await post('/api/items/'+itemId+'/proofs',{text:'my phone has a blue case and a crack'},xT);assert.equal(p.r.status,201);
const pid=(await get('/api/items/'+itemId+'/proofs',fT)).body.proofs[0].id;
assert.equal((await post('/api/proofs/'+pid+'/accept',{},fT)).r.status,200);
const it=(await get('/api/items',fT)).body.find(x=>x.id===itemId);assert.equal(it.status,'resolved');assert.equal(it.claimed,true)});

test('admin force-reopen also works on a resolved report with no claim',async()=>{
const c=await post('/api/items',{title:'Found keys rpt',description:'keys',location:'Gate',type:'found',category:'Keys',contactEmail:'finder-real@example.com'},fT);
assert.equal((await post('/api/items/'+c.body.id+'/resolve',{},fT)).r.status,200);
const f=await post('/api/admin/items/'+c.body.id+'/force-reopen',{reason:'resolved by mistake'},aT);assert.equal(f.r.status,200);assert.equal(f.body.disputedClaims,0);
assert.equal((await get('/api/items',fT)).body.find(x=>x.id===c.body.id).status,'open')});
