const fs=require('node:fs');const path=require('node:path');const file=path.join(__dirname,'../data/db.json');
const seed={users:[],items:[{id:'sample-1',title:'Black wireless headphones',category:'Electronics',type:'lost',location:'Engineering Building',description:'Black over-ear headphones in a soft case',date:'2026-11-02',owner:'demo',status:'open',createdAt:'2026-11-02T10:00:00Z'},{id:'sample-2',title:'Blue water bottle',category:'Accessories',type:'found',location:'Main Library',description:'Reusable blue bottle left by study desks',date:'2026-11-03',owner:'demo',status:'open',createdAt:'2026-11-03T10:00:00Z'},{id:'sample-3',title:'Silver house keys',category:'Keys',type:'found',location:'Campus Cafe',description:'Small ring with two keys',date:'2026-11-04',owner:'demo',status:'open',createdAt:'2026-11-04T10:00:00Z'}],activity:[]};
const SU=(process.env.SUPABASE_URL||'').replace(/\/+$/,''),SK=process.env.SUPABASE_KEY||'';
const remote=!!(SU&&SK);
const H={apikey:SK,Authorization:'Bearer '+SK,'Content-Type':'application/json'};
function load(){if(!fs.existsSync(file)){fs.mkdirSync(path.dirname(file),{recursive:true});const sf=path.join(__dirname,'../seed.json');fs.writeFileSync(file,fs.existsSync(sf)?fs.readFileSync(sf,'utf8'):JSON.stringify(seed,null,2))}return JSON.parse(fs.readFileSync(file,'utf8'))}
let timer=null,pending=null,busy=false,storageOk=null,fails=0;
async function push(){if(busy||!pending)return;busy=true;const body=pending;pending=null;try{const r=await fetch(SU+'/rest/v1/findit_store',{method:'POST',headers:Object.assign({},H,{Prefer:'resolution=merge-duplicates'}),body:JSON.stringify({id:'main',data:body})});if(!r.ok){storageOk=false;console.error('Supabase save failed',r.status,await r.text());retry(body)}else{storageOk=true;fails=0}}catch(e){storageOk=false;console.error('Supabase save error',e.message);retry(body)}busy=false;if(pending)push()}
function retry(body){if(++fails>5)return;setTimeout(()=>{if(!pending)pending=body;push()},2000*fails)}
async function flush(){clearTimeout(timer);if(remote&&pending)await push();for(let i=0;i<100&&busy;i++)await new Promise(r=>setTimeout(r,50))}
function save(db){const tmp=file+'.tmp';fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(tmp,JSON.stringify(db,null,2));fs.renameSync(tmp,file);if(!remote)return;pending=db;clearTimeout(timer);timer=setTimeout(push,700)}
async function init(){if(!remote){console.log('Supabase not set: using local file only');return}
try{const r=await fetch(SU+'/rest/v1/findit_store?id=eq.main&select=data',{headers:H});if(!r.ok){storageOk=false;console.error('Supabase read failed',r.status,await r.text());return}
const rows=await r.json();if(rows.length&&rows[0].data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(rows[0].data,null,2));storageOk=true;console.log('Loaded data from Supabase')}else{pending=load();await push();console.log('Supabase was empty: uploaded starting data')}}catch(e){storageOk=false;console.error('Supabase init error',e.message)}}
function health(){return {mode:remote?'supabase':'local-file',ok:remote?storageOk===true:true}}
module.exports={load,save,init,health,flush};
