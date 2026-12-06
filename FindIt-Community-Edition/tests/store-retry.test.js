const test=require('node:test'),assert=require('node:assert/strict'),http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.retrybak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
const received=[];let store;
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const fake=http.createServer((req,res)=>{let s='';req.on('data',c=>s+=c);req.on('end',()=>{received.push(s);const first=received.length===1;
setTimeout(()=>{res.writeHead(first?500:200,{'Content-Type':'application/json'});res.end('{}')},first?400:10)})});
test.before(async()=>{await new Promise(r=>fake.listen(0,'127.0.0.1',r));process.env.SUPABASE_URL='http://127.0.0.1:'+fake.address().port;process.env.SUPABASE_KEY='test-key';store=require('../server/store')});
test.after(()=>{try{fake.close()}catch(e){}try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});
test('a failed older save never overwrites a newer one that already persisted',async()=>{
const A={users:[],items:[{id:'stale-a',title:'older snapshot'}],activity:[]};
const B={users:[],items:[{id:'fresh-b',title:'newer snapshot'}],activity:[]};
store.save(A);
while(received.length<1)await sleep(50); // first push (A) is in flight and will fail after 400ms
store.save(B); // newer snapshot becomes pending while A is still in flight
await sleep(4000); // A fails and schedules a retry (2s); B succeeds in the meantime
const bodies=received.map(s=>JSON.parse(s).data);
const aSends=bodies.filter(d=>d.items&&d.items[0]&&d.items[0].id==='stale-a').length;
assert.equal(aSends,1,'stale snapshot A must never be re-sent after B persisted, got '+aSends+' sends');
const last=bodies[bodies.length-1];
assert.equal(last.items[0].id,'fresh-b','the last persisted snapshot must be the newest one');
assert.equal(store.health().ok,true)});
