const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),http=require('node:http');
delete process.env.SUPABASE_URL;delete process.env.SUPABASE_KEY;delete process.env.ADMIN_EMAIL;delete process.env.ADMIN_PASSWORD;delete process.env.BREVO_API_KEY;
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.v8bak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
const proofs=require('../server/proofs'),server=require('../server/index');
let base='';
test.before(async()=>{await new Promise(r=>server.listen(0,'127.0.0.1',r));base='http://127.0.0.1:'+server.address().port});
test.after(()=>{server.close();server.closeAllConnections&&server.closeAllConnections();if(fs.existsSync(dbFile))fs.rmSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)});
const raw=p=>new Promise((res,rej)=>{http.get(base+p,{headers:{connection:'close'}},r=>{r.resume();r.on('end',()=>res(r.statusCode))}).on('error',rej)});
test('malformed percent-encoded path returns 400, server stays up',async()=>{assert.equal(await raw('/%E0%A4%A'),400);assert.equal(await raw('/'),200)});
test('public items list has no claimed key',async()=>{const store=require('../server/store'),d=store.load();d.items[0].claimed=true;store.save(d);const r=await fetch(base+'/api/items');const l=await r.json();assert.ok(l.length>0);assert.ok(l.every(x=>!('claimed' in x)))});
test('index has meta description',()=>{assert.match(fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8'),/<meta name="description" content="[^"]{20,}/)});
test('legacy migration fills accepted proofs once and flags them',()=>{
 const db={items:[{id:'i1',contactEmail:' a@b.co ',contactPhone:''},{id:'i2',contactEmail:'x@y.zz'}],proofs:[{itemId:'i1',status:'accepted'},{itemId:'i1',status:'pending'},{itemId:'i2',status:'accepted',contactEmail:'',contactPhone:'123'}]};
 assert.equal(proofs.migrate(db),1);assert.equal(db.proofs[0].contactEmail,'a@b.co');assert.equal(db.proofs[0].contactMigrated,true);assert.equal(db.items[0].claimed,true);
 assert.equal(db.proofs[1].contactEmail,undefined);assert.equal(db.proofs[2].contactEmail,'');assert.equal(db.items[1].claimed,undefined);
 assert.equal(proofs.migrate(db),0)});
test('lockout is per email+IP; other IPs unaffected; global cap still stops distributed guessing',async()=>{
 const L=(ip,pw,email)=>fetch(base+'/api/login',{method:'POST',headers:{'Content-Type':'application/json','connection':'close','x-forwarded-for':ip},body:JSON.stringify({email,password:pw,kind:'student'})}).then(r=>r.status);
 const store=require('../server/store'),auth=require('../server/auth'),db=store.load();
 db.users.push({id:'v8u',name:'V8',email:'v8@test.edu',password:auth.hash('Correct#123'),role:'student',kind:'student',verified:true});store.save(db);
 for(let i=0;i<6;i++)await L('10.0.0.1','bad'+i,'v8@test.edu');
 assert.equal(await L('10.0.0.1','Correct#123','v8@test.edu'),429);
 assert.equal(await L('10.0.0.2','Correct#123','v8@test.edu'),200);
 let last;for(let i=0;i<40;i++){last=await L('10.1.'+Math.floor(i/10)+'.'+i,'bad','v8@test.edu')}
 assert.equal(last,429)});
