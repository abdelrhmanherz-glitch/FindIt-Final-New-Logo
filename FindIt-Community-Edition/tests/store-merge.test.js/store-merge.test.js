const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const dbFile=path.join(__dirname,'..','data','db.json'),bak=dbFile+'.mergebak';
if(fs.existsSync(dbFile))fs.renameSync(dbFile,bak);
const store=require('../server/store');
test.after(()=>{try{if(fs.existsSync(dbFile))fs.unlinkSync(dbFile);if(fs.existsSync(bak))fs.renameSync(bak,dbFile)}catch(e){}});

test('background work merges into the current data instead of overwriting it',()=>{
  store.save({users:[{id:'u1'}],items:[{id:'a',title:'A'}],notifications:[],activity:[]});
  const base=store.load();               // the older copy a background job holds
  const saveBg=store.bgSaver(base);
  const fresh=store.load();              // a request that finishes while the job runs
  fresh.items.push({id:'b',title:'B'});
  fresh.notifications.push({id:'n-new',userId:'u1'});
  store.save(fresh);
  base.items[0].matches=[{itemId:'b',score:88}];
  base.notifications.push({id:'n-job',userId:'u1'});
  base.matchPairs={'a|b':{score:88}};
  base.activity=[{id:'act-job',action:'Match checked'}];
  saveBg(base);
  const after=store.load();
  assert.ok(after.items.some(i=>i.id==='b'),'a report written while the job ran must survive');
  assert.equal(after.notifications.length,2);
  assert.ok(after.notifications.some(n=>n.id==='n-new'));
  assert.ok(after.notifications.some(n=>n.id==='n-job'));
  assert.equal(after.items.find(i=>i.id==='a').matches[0].score,88);
  assert.equal(after.matchPairs['a|b'].score,88);
  assert.ok(after.activity.some(a=>a.id==='act-job'));
  saveBg(base);                          // merging the same snapshot twice adds nothing twice
  assert.equal(store.load().notifications.length,2);
});
