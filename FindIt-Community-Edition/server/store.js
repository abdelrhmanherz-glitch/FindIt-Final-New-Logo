const fs=require('node:fs');const path=require('node:path');const file=path.join(__dirname,'../data/db.json');
const seed={users:[],items:[{id:'sample-1',title:'Black wireless headphones',category:'Electronics',type:'lost',location:'Engineering Building',description:'Black over-ear headphones in a soft case',date:'2026-11-02',owner:'demo',status:'open',createdAt:'2026-11-02T10:00:00Z'},{id:'sample-2',title:'Blue water bottle',category:'Accessories',type:'found',location:'Main Library',description:'Reusable blue bottle left by study desks',date:'2026-11-03',owner:'demo',status:'open',createdAt:'2026-11-03T10:00:00Z'},{id:'sample-3',title:'Silver house keys',category:'Keys',type:'found',location:'Campus Cafe',description:'Small ring with two keys',date:'2026-11-04',owner:'demo',status:'open',createdAt:'2026-11-04T10:00:00Z'}],activity:[]};
const SU=(process.env.SUPABASE_URL||'').replace(/\/+$/,''),SK=process.env.SUPABASE_KEY||'';
const remote=!!(SU&&SK);
const H={apikey:SK,Authorization:'Bearer '+SK,'Content-Type':'application/json'};
function load(){if(!fs.existsSync(file)){fs.mkdirSync(path.dirname(file),{recursive:true});const sf=path.join(__dirname,'../seed.json');fs.writeFileSync(file,fs.existsSync(sf)?fs.readFileSync(sf,'utf8'):JSON.stringify(seed,null,2))}return JSON.parse(fs.readFileSync(file,'utf8'))}
let timer=null,pending=null,busy=false,storageOk=null,fails=0;
let ver=0,acked=0;
function requeue(){if(rb&&!pending&&rb.v>acked)pending=rb;rb=null}
// Read the row back after a save: an accepted POST that did not actually store the
// reports would otherwise look exactly like a successful one.
async function verify(snap){
  try{
    const r=await fetch(SU+'/rest/v1/findit_store?id=eq.main&select=data',{headers:H});
    if(!r.ok)return false;
    const rows=await r.json();
    const back=rows&&rows[0]&&rows[0].data;
    if(!back)return false;
    return ((back.items||[]).length===((snap.body&&snap.body.items)||[]).length)&&newestStamp(back)>=newestStamp(snap.body);
  }catch(e){return false}
}
async function push(){if(busy||!pending)return false;busy=true;const snap=pending;pending=null;let ok=false;try{const r=await fetch(SU+'/rest/v1/findit_store',{method:'POST',headers:Object.assign({},H,{Prefer:'resolution=merge-duplicates'}),body:JSON.stringify({id:'main',data:snap.body})});if(!r.ok){storageOk=false;console.error('Supabase save failed',r.status,await r.text());retry(snap)}else{ok=await verify(snap);if(ok){storageOk=true;fails=0;if(snap.v>acked)acked=snap.v}else{console.error('Supabase accepted the save but reading it back did not match');retry(snap)}}}catch(e){storageOk=false;console.error('Supabase save error',e.message);retry(snap)}busy=false;if(pending)push();return ok}
let rt=null,rb=null;
function retry(snap){if(snap.v<=acked)return;fails++;rb=snap;clearTimeout(rt);rt=setTimeout(()=>{rt=null;requeue();push()},Math.min(30000,2000*fails))}
async function flush(){clearTimeout(timer);for(let k=0;k<3;k++){if(rt){clearTimeout(rt);rt=null;requeue()}if(remote&&pending)await push();for(let i=0;i<100&&busy;i++)await new Promise(r=>setTimeout(r,50));if(!rt&&!pending)break}}
function save(db){const tmp=file+'.tmp';fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,file);if(!remote)return;pending={v:++ver,body:db};clearTimeout(rt);rt=null;rb=null;clearTimeout(timer);timer=setTimeout(push,700)}
// Which copy of the data is newer: the newest thing written to it decides, and the
// number of reports breaks a tie. A remote row that has been failing to receive
// writes must never be allowed to replace a fuller local file on boot.
function newestStamp(db){let t=0;const look=(list)=>{for(const row of (list||[])){const v=Date.parse((row&&(row.date||row.createdAt))||'');if(Number.isFinite(v)&&v>t)t=v}};look(db&&db.activity);look(db&&db.items);look(db&&db.notifications);return t}
function richer(a,b){
  const na=newestStamp(a),nb=newestStamp(b);
  if(na!==nb)return na>nb?a:b;
  const ca=((a&&a.items)||[]).length,cb=((b&&b.items)||[]).length;
  return ca>=cb?a:b;
}
async function init(){if(!remote){console.log('Supabase not set: using local file only');return}
try{const r=await fetch(SU+'/rest/v1/findit_store?id=eq.main&select=data',{headers:H});if(!r.ok){storageOk=false;console.error('Supabase read failed',r.status,await r.text());return}
const rows=await r.json();const remoteData=rows.length&&rows[0].data?rows[0].data:null;
let localData=null;try{if(fs.existsSync(file))localData=JSON.parse(fs.readFileSync(file,'utf8'))}catch(e){localData=null}
if(remoteData&&localData){
  const keep=richer(localData,remoteData);
  if(keep===localData){
    fs.writeFileSync(file,JSON.stringify(localData,null,2));
    console.log('Local data is newer than Supabase: keeping it and sending it up');
    pending={v:++ver,body:localData};
    const ok=await push();
    if(!ok)console.error('Could not send the newer local data to Supabase yet; it will retry in the background');
    return;
  }
  fs.mkdirSync(path.dirname(file),{recursive:true});
  fs.writeFileSync(file,JSON.stringify(remoteData,null,2));
  storageOk=true;console.log('Loaded data from Supabase');
  return;
}
if(remoteData){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(remoteData,null,2));storageOk=true;console.log('Loaded data from Supabase');return}
pending={v:++ver,body:load()};const ok=await push();if(ok)console.log('Supabase was empty: uploaded starting data');else console.error('Supabase was empty but the starting-data upload failed; it will retry in the background')}catch(e){storageOk=false;console.error('Supabase init error',e.message)}}
function health(){return {mode:remote?'supabase':'local-file',ok:remote?storageOk===true:true,pendingWrites:remote?Boolean(pending||rt||busy):false}}
// Work that finishes after its request ended (AI comparisons, alert emails) holds
// an older copy of the data. Saving that copy would erase everything written in
// between, so those saves merge instead: rows that only ever get added are
// appended to the current data, and the stored matches on a report are copied
// onto the current copy of that report. bgSaver(db) returns such a save.
const GROW_LISTS = ['notifications', 'activity'];
const GROW_MAPS = ['matchPairs', 'matchAlerts', 'matchReasons', 'savedHits'];

function bgSaver(base) {
  const seenIds = {}, seenKeys = {}, seenMatches = {};
  for (const k of GROW_LISTS) seenIds[k] = new Set(((base && base[k]) || []).map(r => r && r.id).filter(Boolean));
  for (const k of GROW_MAPS) seenKeys[k] = new Set(Object.keys((base && base[k]) || {}));
  for (const it of (base && base.items) || []) seenMatches[it.id] = JSON.stringify(it.matches || []);
  return function saveBg(db) {
    let fresh;
    try { fresh = load(); } catch (e) { return save(db); }
    for (const k of GROW_LISTS) {
      const present = new Set(((fresh[k]) || []).map(r => r && r.id).filter(Boolean));
      const add = ((db && db[k]) || []).filter(r => r && r.id && !seenIds[k].has(r.id) && !present.has(r.id));
      if (!add.length) continue;
      add.forEach(r => seenIds[k].add(r.id));
      fresh[k] = add.concat(fresh[k] || []);
      if (k === 'notifications') fresh[k] = fresh[k].slice(0, 500);
    }
    for (const k of GROW_MAPS) {
      const src = (db && db[k]) || {};
      for (const key of Object.keys(src)) {
        if (seenKeys[k].has(key)) continue;
        if (fresh[k] && Object.prototype.hasOwnProperty.call(fresh[k], key)) { seenKeys[k].add(key); continue; }
        seenKeys[k].add(key);
        fresh[k] = fresh[k] || {};
        fresh[k][key] = src[key];
      }
    }
    for (const it of (db && db.items) || []) {
      const now = JSON.stringify(it.matches || []);
      if (seenMatches[it.id] === now) continue;
      seenMatches[it.id] = now;
      const target = (fresh.items || []).find(x => x.id === it.id);
      if (target) target.matches = it.matches;
    }
    save(fresh);
  };
}

module.exports={load,save,init,health,flush,bgSaver};
