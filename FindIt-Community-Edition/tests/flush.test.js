const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.flushbak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
let calls=0,store;
const fake=http.createServer((req,res)=>{let s='';req.on('data',c=>s+=c);req.on('end',()=>{calls++;res.writeHead(calls<3?500:200,{'Content-Type':'application/json'});res.end('{}')})});
test.before(async()=>{await new Promise(r=>fake.listen(0,'127.0.0.1',r));process.env.SUPABASE_URL='http://127.0.0.1:'+fake.address().port;process.env.SUPABASE_KEY='test-key';store=require('../server/store')});
test.after(()=>{try{fake.close()}catch(e){}try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});
test('flush waits for scheduled retries and keeps retrying failed saves',async()=>{
  store.save({users:[],items:[{id:'x',title:'flush test'}],activity:[]});
  await store.flush();
  assert.ok(calls>=3,'expected the failed pushes to be retried during flush, got '+calls);
  assert.equal(store.health().ok,true);
  assert.equal(store.health().pendingWrites,false);
});
