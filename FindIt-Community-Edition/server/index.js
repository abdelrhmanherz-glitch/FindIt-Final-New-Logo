const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');const {load,save,bgSaver,health:storeHealth}=require('./store'),auth=require('./auth'),{score}=require('./match');const root=path.join(__dirname,'../public');const port=Number(process.env.PORT||3000);const types={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'application/javascript; charset=utf-8','.svg':'image/svg+xml','.png':'image/png','.jpg':'image/jpeg'};
function json(res,status,obj){res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"frame-ancestors 'self'"});res.end(JSON.stringify(obj))}
async function body(req){let s='';for await(const chunk of req){s+=chunk;if(s.length>900000)throw Error('Payload too large')}return JSON.parse(s||'{}')}
const GUEST_ROOMS=[
  {id:'ilahiyat',en:'Theology security room',tr:'\u0130lahiyat g\u00fcvenlik odas\u0131'},
  {id:'muhendislik',en:'Engineering security room',tr:'M\u00fchendislik g\u00fcvenlik odas\u0131'},
  {id:'rekturluk',en:'Rectorate security room',tr:'Rekt\u00f6rl\u00fck g\u00fcvenlik odas\u0131'},
  {id:'yemekhane',en:'Dining hall security room',tr:'Yemekhane g\u00fcvenlik odas\u0131'},
  {id:'spor',en:'Sports complex security room',tr:'Spor kompleksi g\u00fcvenlik odas\u0131'},
  {id:'kutuphane',en:'Library security desk',tr:'K\u00fct\u00fcphane g\u00fcvenlik masas\u0131'}
];
function guestKey(db){if(!db.guestKey){db.guestKey=crypto.randomBytes(18).toString('hex');save(db)}return db.guestKey}
function guestUser(db){let g=db.users.find(x=>x.role==='guest');if(!g){g={id:'guest-desk',name:'G\u00fcvenlik Masas\u0131',email:'guest@findit.local',password:'',role:'guest',createdAt:Date.now()};db.users.push(g);save(db)}return g}
function sameKey(a,b){if(typeof a!=='string'||typeof b!=='string'||a.length!==b.length)return false;try{return crypto.timingSafeEqual(Buffer.from(a),Buffer.from(b))}catch(_){return false}}
const LEGACY_GUEST_COOKIE='fi_guest_session', GUEST_COOKIE='fi_guest_session_v2', GUEST_SECONDS=2*60*60;
function setGuestCookie(token,age,name=GUEST_COOKIE){return name+'='+token+'; Path=/; HttpOnly; Secure; SameSite=Lax'+(age==null?'':'; Max-Age='+age)}
const GUEST_EXIT='<form action="/guest/exit" method="post"><button type="submit" style="font:inherit;font-weight:700;border:1px solid #22578f;border-radius:8px;padding:10px 14px;color:#22578f;background:#fff;cursor:pointer">Misafir oturumunu kapat ve siteye dön</button></form>';
function guestRestriction(res,message){
 res.writeHead(403,{...BASE,'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'});
 return res.end('<!doctype html><html lang="tr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Misafir oturumu · FindIt</title><body style="font:16px/1.5 system-ui;margin:24px;color:#1b2534;background:#f6f8fb"><main style="max-width:520px;margin:auto"><h1>Misafir oturumu</h1><p>'+message+'</p>'+GUEST_EXIT+'</main></body></html>');
}
function guestCookie(req){return (req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(GUEST_COOKIE+'='))?.slice(GUEST_COOKIE.length+1)||''}
function guestFromCookie(req,db){const token=guestCookie(req);if(!token)return null;const u=auth.current({headers:{authorization:'Bearer '+token}},db);return u?.role==='guest'?u:null}
function guestRoomLabel(room){return room?.tr||''}
function publicUser(u){return {id:u.id,name:u.name,email:u.email,role:u.role,studentNo:u.studentNo||'',photo:u.photo||'',joinedAt:u.createdAt||null,cardVerified:Boolean(u.cardVerified),nameLocked:Boolean(u.nameLocked),cardStatus:u.cardStatus||''}}
function hideFound(it){if(it.type!=='found')return it;const{contactEmail,contactPhone,...rest}=it;return{...rest,hasContact:Boolean(it.contactEmail||it.contactPhone)}}
function activity(db,user,action,detail){db.activity.unshift({id:crypto.randomUUID(),user:user?.name||'System',userId:user?.id||null,action,detail,date:new Date().toISOString()});db.activity=db.activity.slice(0,200)}
// What the public activity feed is allowed to show. Internal/admin bookkeeping
// rows (saved searches, dismissed reports, rejected proofs, alert bookkeeping)
// and rows whose author or item no longer exists never reach a visitor.
const HIDDEN_ACTIONS=/^(deleted user|admin |delete$|password$|dismissed report|rejected proof|saved search|match alert|proof alert|moderated feedback|deleted review|support updated|match checked)/i;
function visibleActivity(db,a){
 if(!a)return false;
 if(a.userId&&!db.users.some(function(u){return u.id===a.userId}))return false;
 if(HIDDEN_ACTIONS.test(String(a.action||'')))return false;
 if(/^(published|edited|resolve|reopen)$/i.test(a.action)&&a.detail&&!db.items.some(function(it){return it.title===a.detail}))return false;
 return true;
}
const chatLimits=new Map();let lastAiError=null;
let mutChain=Promise.resolve();function enqueue(fn){const r=mutChain.then(fn);mutChain=r.catch(()=>{});return r}
let aiActive=0,aiWin={n:0,r:0};
function aiGate(){const now=Date.now();if(now>aiWin.r)aiWin={n:0,r:now+600000};if(aiWin.n>=150||aiActive>=4)return false;aiWin.n++;return true}
async function realAIChat(req,res,db,user,bgSave){
  const ip=auth.clientIp(req),now=Date.now();
  const record=chatLimits.get(ip)||{count:0,reset:now+600000};
  if(now>record.reset){record.count=0;record.reset=now+600000}
  if(++record.count>12){chatLimits.set(ip,record);return json(res,429,{error:'Chat limit reached. Please try again in a few minutes.'})}
  chatLimits.set(ip,record);
  if(!process.env.GEMINI_API_KEY)return realAIChatInner(req,res,db,user,bgSave);
  if(!aiGate())return json(res,429,{error:'The AI is very busy right now. Please try again in a few minutes.'});
  aiActive++;try{return await realAIChatInner(req,res,db,user,bgSave)}finally{aiActive--}
}
// The same chat turn as realAIChat, but the answer is sent as it is written so the
// person reads the first words instead of waiting for the last one.
async function realAIChatStream(req,res,db,user,bgSave){
  const ip=auth.clientIp(req),now=Date.now();
  const record=chatLimits.get(ip)||{count:0,reset:now+600000};
  if(now>record.reset){record.count=0;record.reset=now+600000}
  if(++record.count>12){chatLimits.set(ip,record);return json(res,429,{error:'Chat limit reached. Please try again in a few minutes.'})}
  chatLimits.set(ip,record);
  if(!process.env.GEMINI_API_KEY)return json(res,503,{error:'AI is not configured. Set GEMINI_API_KEY in the server environment.'});
  if(!aiGate())return json(res,429,{error:'The AI is very busy right now. Please try again in a few minutes.'});
  const b=await body(req);
  const message=String(b.message||'').trim();
  if(!message||message.length>500)return json(res,400,{error:'Message must be 1\u2013500 characters.'});
  res.writeHead(200,{'Content-Type':'text/event-stream; charset=utf-8','Cache-Control':'no-cache, no-transform','Connection':'keep-alive','X-Accel-Buffering':'no','Content-Encoding':'identity'});
  const send=function(o){try{res.write('data: '+JSON.stringify(o)+'\n\n')}catch(e){}};
  let out=null;
  aiActive++;
  try{
    out=await require('./agent').answerStream(db,{crypto,save,activity,bgSave},user,{message,history:b.history,lang:b.lang},function(d){send({delta:d})},function(){send({reset:true})});
    lastAiError=null;
  }catch(e){lastAiError=String(e&&e.message||e)}
  finally{aiActive--}
  send({reply:(out&&out.reply)||'The assistant could not answer just now. Please try again.',listings:(out&&out.listings)||[],created:(out&&out.created)||null,done:true});
  try{res.end()}catch(e){}
}
// Speech to text without the browser's recognizer: the phone records with
// MediaRecorder and sends the audio here, so it works in an in-app browser too.
const trLimits=new Map();
async function transcribeAudio(req,res){
  const key=process.env.GEMINI_API_KEY;
  if(!key)return json(res,503,{error:'Transcription is not configured.'});
  const ip=auth.clientIp(req),now=Date.now();
  const rec=trLimits.get(ip)||{count:0,reset:now+600000};
  if(now>rec.reset){rec.count=0;rec.reset=now+600000}
  if(++rec.count>200){trLimits.set(ip,rec);return json(res,429,{error:'Too many recordings. Please wait a minute.'})}
  trLimits.set(ip,rec);
  const b=await body(req);
  const audio=String(b.audio||'');
  const mime=String(b.mime||'audio/webm').slice(0,60);
  const lang=String(b.lang||'en').slice(0,5);
  if(audio.length<200)return json(res,400,{error:'No audio received.'});
  if(audio.length>800000)return json(res,413,{error:'That recording is too long. Keep it under a minute.'});
  const langName={en:'English',tr:'Turkish',ar:'Arabic'}[lang]||'English';
  const prompt='Transcribe this recording exactly as it was spoken. It is a question or command for a campus lost-and-found website. The speaker is most likely speaking '+langName+', so write the transcript in that language and its own script. Reply with the transcript only, no quotes and no commentary. If the recording has no clear speech, is silence or noise, reply with exactly NONE and nothing else.';
  const payload={contents:[{role:'user',parts:[{text:prompt},{inline_data:{mime_type:mime,data:audio}}]}],generationConfig:{maxOutputTokens:256,temperature:0,thinkingConfig:{thinkingBudget:0}}};
  const models=[process.env.GEMINI_MODEL||'gemini-3.1-flash-lite',process.env.GEMINI_FALLBACK_MODEL||'gemini-3.5-flash-lite'];
  for(const m of models){
    const ac=new AbortController();const tm=setTimeout(()=>ac.abort(),9000);
    try{
      const r=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+m+':generateContent',{method:'POST',signal:ac.signal,headers:{'x-goog-api-key':key,'Content-Type':'application/json'},body:JSON.stringify(payload)});
      const d=await r.json().catch(()=>({}));
      if(!r.ok){if([400,401,403].includes(r.status))return json(res,502,{error:'Transcription failed.'});continue}
      const parts=(d.candidates&&d.candidates[0]&&d.candidates[0].content&&d.candidates[0].content.parts)||[];
      let text=parts.map(function(x){return x.text||''}).join(' ').trim();
      if(/^none$/i.test(text))text='';
      return json(res,200,{text:text});
    }catch(e){/* next model */}
    finally{clearTimeout(tm)}
  }
  return json(res,502,{error:'Transcription failed.'});
}
async function realAIChatInner(req,res,db,user,bgSave){
  const key=process.env.GEMINI_API_KEY;
  if(!key)return json(res,503,{error:'AI is not configured. Set GEMINI_API_KEY in the server environment.'});
  const b=await body(req);
  const message=String(b.message||'').trim();
  if(!message||message.length>500)return json(res,400,{error:'Message must be 1\u2013500 characters.'});
  const out=await require('./agent').answer(db,{crypto,save,activity,bgSave},user,{message,history:b.history,lang:b.lang});
  lastAiError=null;
  return json(res,200,{reply:out.reply,listings:out.listings||[],created:out.created||null});
}
async function api(req,res,url){const route=url.pathname;try{let db;try{db=load()}catch(le){const err=new Error('Database unavailable');err.cause=le;throw err}const guest=guestFromCookie(req,db);const user=guest||auth.current(req,db);const bgSave=bgSaver(db);
if(user?.role==='guest'){
  if(!guest)return json(res,403,{error:'Scan the security desk QR again.'});
  const rooms=route==='/api/guest/rooms'&&req.method==='GET';
  const publish=route==='/api/items'&&req.method==='POST'&&/^application\/json(?:;|$)/i.test(req.headers['content-type']||'')&&req.headers['sec-fetch-site']!=='cross-site';
  if(!rooms&&!publish)return json(res,403,{error:'This security-desk link can only publish a found item.'});
}else if(route==='/api/guest/rooms')return json(res,403,{error:'Scan the security desk QR.'});
const claimRoute=route.match(/^\/api\/items\/([^/]+)\/proofs$/);
if(claimRoute&&db.items.some(x=>x.id===claimRoute[1]&&x.guest===true))return json(res,403,{error:'This item must be claimed at the security desk.'});
if(await require('./proofs')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./points')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./places')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./alerts')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./complaints')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./savedSearches')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(await require('./voice')(route,req,res,db,{json,body,save,bgSave,crypto,user,activity}))return;
if(route==='/api/health'&&req.method==='GET'){const sh=storeHealth();return json(res,200,{ok:sh.ok!==false,storage:sh.mode,storageOk:sh.ok,time:new Date().toISOString()})}
if(route==='/api/ready'&&req.method==='GET'){const sh=storeHealth();return json(res,sh.ok!==false?200:503,{ready:sh.ok!==false,storage:sh.mode})}
if(route==='/api/ai/status'&&req.method==='GET')return json(res,200,{configured:Boolean(process.env.GEMINI_API_KEY),model:process.env.GEMINI_MODEL||'gemini-3.1-flash-lite',fallback:process.env.GEMINI_FALLBACK_MODEL||'gemini-3.5-flash-lite',lastError:lastAiError});
if(route==='/api/ai/translate'&&req.method==='POST'){const key=process.env.GEMINI_API_KEY;const b=await body(req),q=String(b.q||'').trim().slice(0,80);if(!key||q.length<2)return json(res,200,{terms:[]});const L=globalThis.__tqL||(globalThis.__tqL=new Map()),ip=auth.clientIp(req),now=Date.now(),rc=L.get(ip)||{c:0,r:now+600000};if(now>rc.r){rc.c=0;rc.r=now+600000}rc.c++;L.set(ip,rc);if(rc.c>30)return json(res,200,{terms:[]});if(!aiGate())return json(res,200,{terms:[]});const payload=JSON.stringify({contents:[{role:'user',parts:[{text:'Translate this lost-and-found item search into English, Turkish and Arabic. Reply ONLY with a JSON array of up to 3 short strings, one per language, skipping the language of the query. Search: '+JSON.stringify(q)}]}],generationConfig:{maxOutputTokens:400,responseMimeType:'application/json'}});const pm=process.env.GEMINI_MODEL||'gemini-3.1-flash-lite',fm=process.env.GEMINI_FALLBACK_MODEL||'gemini-3.5-flash-lite',plan=[pm,pm,fm];for(let i=0;i<plan.length;i++){if(i>0)await new Promise(r=>setTimeout(r,600));const ac=new AbortController(),tm=setTimeout(()=>ac.abort(),8000);try{const rs=await fetch('https://generativelanguage.googleapis.com/v1beta/models/'+plan[i]+':generateContent',{method:'POST',signal:ac.signal,headers:{'x-goog-api-key':key,'Content-Type':'application/json'},body:payload});const rj=await rs.json().catch(()=>({}));if(!rs.ok){if([400,401,403].includes(rs.status))break;continue};const tx=(rj.candidates?.[0]?.content?.parts||[]).map(p=>p.text||'').join('');const arr=JSON.parse(tx);if(Array.isArray(arr)){const terms=arr.filter(s=>typeof s==='string'&&s.trim()).map(s=>s.trim().slice(0,60)).slice(0,6);return json(res,200,{terms})}}catch(e){}finally{clearTimeout(tm)}}return json(res,200,{terms:[]})}if(route==='/api/ai/chat'&&req.method==='POST')return await realAIChat(req,res,db,user,bgSave);if(route==='/api/ai/chat/stream'&&req.method==='POST')return await realAIChatStream(req,res,db,user,bgSave);if(route==='/api/ai/transcribe'&&req.method==='POST')return await transcribeAudio(req,res);
if(route==='/api/items'&&req.method==='GET')return json(res,200,db.items.slice().sort((a,b)=>b.createdAt.localeCompare(a.createdAt)).map(({claimed,...r})=>(user&&user.role==='guest'?(()=>{const{contactEmail,contactPhone,hasContact,...rest}=r;return rest})():r)));
if(route==='/api/stats'&&req.method==='GET'){const shown=(db.activity||[]).filter(function(a){return visibleActivity(db,a)}),pts=require('./points');const row=function(a,name){return{id:a.id,user:name,action:a.action,detail:a.detail,date:a.date,points:a.userId?pts.pointsFor(db,a.userId):0,earned:/^returned an item$/i.test(String(a.action||''))?1:0}};return json(res,200,{total:db.items.length,lost:db.items.filter(x=>x.type==='lost').length,found:db.items.filter(x=>x.type==='found').length,resolved:db.items.filter(x=>x.status==='resolved').length,users:db.users.length,activity:(user&&user.role==='admin')?db.activity.slice(0,12).map(a=>row(a,a.user||'System')):shown.filter(a=>!/support|moderat|password|deleted/i.test(a.action)).slice(0,12).map(a=>row(a,'A member'))})}

if(route==='/api/feedback'&&req.method==='GET')return json(res,200,(db.feedback||[]).filter(x=>x.status==='published').map(x=>({id:x.id,name:x.name,rating:x.rating,message:x.message,date:x.date,demo:x.demo,mine:!!(user&&x.userId===user.id)})).sort((a,b)=>b.date.localeCompare(a.date)));

if(route==='/api/feedback/mine'&&req.method==='GET'){if(!user)return json(res,401,{error:'Sign in to view your feedback'});return json(res,200,(db.feedback||[]).filter(x=>x.userId===user.id).sort((a,b)=>b.date.localeCompare(a.date)))}
// The author of a review or a support ticket can change or remove their own entry.
// An admin keeps the powers it already had. Nothing here touches anyone else's.
const fbId=route.match(/^\/api\/feedback\/([^/]+)$/);
if(fbId&&(req.method==='PUT'||req.method==='PATCH')){
  if(!user)return json(res,401,{error:'Sign in to change your feedback'});
  db.feedback??=[];const e=db.feedback.find(x=>x.id===decodeURIComponent(fbId[1]));
  if(!e)return json(res,404,{error:'Feedback not found'});
  if(e.userId!==user.id&&user.role!=='admin')return json(res,403,{error:'You can only edit your own feedback'});
  const b=await body(req),rating=b.rating==null?e.rating:Number(b.rating),message=String(b.message==null?e.message:b.message||'').trim();
  if(!Number.isInteger(rating)||rating<1||rating>5||message.length<10||message.length>600)return json(res,400,{error:'Choose 1\u20135 stars and write 10\u2013600 characters'});
  e.rating=rating;e.message=message;e.editedAt=new Date().toISOString();save(db);activity(db,user,'Feedback','Edited a review');return json(res,200,e);
}
if(fbId&&req.method==='DELETE'){
  if(!user)return json(res,401,{error:'Sign in to delete your feedback'});
  db.feedback??=[];const i=db.feedback.findIndex(x=>x.id===decodeURIComponent(fbId[1]));
  if(i<0)return json(res,404,{error:'Feedback not found'});
  if(db.feedback[i].userId!==user.id&&user.role!=='admin')return json(res,403,{error:'You can only delete your own feedback'});
  const [gone]=db.feedback.splice(i,1);save(db);activity(db,user,'Feedback','Deleted a review');return json(res,200,{ok:true,id:gone.id});
}
const supId=route.match(/^\/api\/support\/([^/]+)$/);
if(supId&&(req.method==='PUT'||req.method==='PATCH')){
  if(!user)return json(res,401,{error:'Sign in to change your ticket'});
  db.tickets??=[];const e=db.tickets.find(x=>x.id===decodeURIComponent(supId[1]));
  if(!e)return json(res,404,{error:'Ticket not found'});
  if(e.userId!==user.id&&user.role!=='admin')return json(res,403,{error:'You can only edit your own ticket'});
  const b=await body(req),subject=String(b.subject==null?e.subject:b.subject||'').trim(),message=String(b.message==null?e.message:b.message||'').trim();
  if(subject.length<4||subject.length>100||message.length<10||message.length>1200)return json(res,400,{error:'Please enter a subject and message (10\u20131200 characters)'});
  e.subject=subject;e.message=message;e.updatedAt=new Date().toISOString();save(db);activity(db,user,'Support request','Edited a ticket');return json(res,200,e);
}
if(supId&&req.method==='DELETE'){
  if(!user)return json(res,401,{error:'Sign in to delete your ticket'});
  db.tickets??=[];const i=db.tickets.findIndex(x=>x.id===decodeURIComponent(supId[1]));
  if(i<0)return json(res,404,{error:'Ticket not found'});
  if(db.tickets[i].userId!==user.id&&user.role!=='admin')return json(res,403,{error:'You can only delete your own ticket'});
  const [gone]=db.tickets.splice(i,1);save(db);activity(db,user,'Support request','Deleted a ticket');return json(res,200,{ok:true,id:gone.id});
}
if(route==='/api/feedback'&&req.method==='POST'){if(!user)return json(res,401,{error:'Sign in to leave feedback'});const b=await body(req),rating=Number(b.rating),message=String(b.message||'').trim();if(!Number.isInteger(rating)||rating<1||rating>5||message.length<10||message.length>600)return json(res,400,{error:'Choose 1–5 stars and write 10–600 characters'});db.feedback??=[];const entry={id:crypto.randomUUID(),userId:user.id,name:user.name,rating,message,date:new Date().toISOString(),status:'published',demo:false};db.feedback.unshift(entry);activity(db,user,'Feedback','Submitted '+rating+' star review');save(db);return json(res,201,entry)}
if(route==='/api/support'&&req.method==='POST'){if(!user)return json(res,401,{error:'Sign in to contact support'});const b=await body(req),subject=String(b.subject||'').trim(),message=String(b.message||'').trim();if(subject.length<4||subject.length>100||message.length<10||message.length>1200)return json(res,400,{error:'Please enter a subject and message (10–1200 characters)'});db.tickets??=[];const entry={id:crypto.randomUUID(),userId:user.id,name:user.name,subject,message,status:'open',reply:'',date:new Date().toISOString(),updatedAt:new Date().toISOString(),demo:false};db.tickets.unshift(entry);activity(db,user,'Support request',subject);save(db);return json(res,201,entry)}
if(route==='/api/support/mine'&&req.method==='GET'){if(!user)return json(res,401,{error:'Sign in to view your tickets'});return json(res,200,(db.tickets||[]).filter(x=>x.userId===user.id).sort((a,b)=>b.date.localeCompare(a.date)))}
if(route==='/api/admin/feedback'&&req.method==='GET'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});return json(res,200,db.feedback||[])}
if(route==='/api/admin/tickets'&&req.method==='GET'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});return json(res,200,db.tickets||[])}
if(route==='/api/admin/feedback'&&req.method==='POST'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});const b=await body(req),f=(db.feedback||[]).find(x=>x.id===b.id);if(f&&b.status==='delete'){db.feedback=db.feedback.filter(x=>x.id!==f.id);activity(db,user,'Deleted review',f.name);save(db);return json(res,200,{ok:true})}if(!f||!['published','hidden'].includes(b.status))return json(res,400,{error:'Invalid feedback update'});f.status=b.status;activity(db,user,'Moderated feedback',f.name);save(db);return json(res,200,{ok:true})}
if(route==='/api/admin/tickets'&&req.method==='POST'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});const b=await body(req),ticket=(db.tickets||[]).find(x=>x.id===b.id),reply=String(b.reply||'').trim();if(!ticket||!['open','in_progress','resolved'].includes(b.status)||reply.length>1200)return json(res,400,{error:'Invalid ticket update'});const prevReply=ticket.reply||'';ticket.status=b.status;ticket.reply=reply;ticket.updatedAt=new Date().toISOString();activity(db,user,'Support updated',ticket.subject);save(db);if(reply&&reply!==prevReply)require('./alerts').ticketReplied(db,bgSave,crypto,activity,ticket).catch(e=>console.error('ticket alert',e&&e.message));return json(res,200,{ok:true})}
const delUser=route.match(/^\/api\/admin\/users\/([^/]+)\/delete$/);if(delUser&&req.method==='POST'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});const m=db.users.find(x=>x.id===delUser[1]);if(!m)return json(res,404,{error:'User not found'});if(m.role==='admin')return json(res,400,{error:'Cannot delete an admin'});db.users=db.users.filter(x=>x.id!==m.id);const gone=new Set(db.items.filter(x=>x.owner===m.id).map(x=>x.id));db.items=db.items.filter(x=>x.owner!==m.id);db.proofs=(db.proofs||[]).filter(q=>!gone.has(q.itemId)&&q.userId!==m.id);db.feedback=(db.feedback||[]).filter(x=>x.userId!==m.id);db.tickets=(db.tickets||[]).filter(x=>x.userId!==m.id);db.activity=(db.activity||[]).filter(x=>x.userId!==m.id);db.notifications=(db.notifications||[]).filter(x=>x.userId!==m.id);db.savedSearches=(db.savedSearches||[]).filter(x=>x.userId!==m.id);activity(db,user,'Deleted user',m.name);save(db);return json(res,200,{ok:true})}
const historyRoute=route.match(/^\/api\/admin\/users\/([^/]+)\/history$/);
if(historyRoute&&req.method==='GET'){if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});const member=db.users.find(x=>x.id===historyRoute[1]);if(!member)return json(res,404,{error:'User not found'});const items=db.items.filter(x=>x.owner===member.id),feedback=(db.feedback||[]).filter(x=>x.userId===member.id),tickets=(db.tickets||[]).filter(x=>x.userId===member.id);const pts=require('./points');const events=[...items.map(x=>({date:x.createdAt,action:'Reported '+x.type,detail:x.title})),...feedback.map(x=>({date:x.date,action:'Feedback '+x.rating+'★',detail:x.message})),...tickets.map(x=>({date:x.date,action:'Support ticket',detail:x.subject})),...db.activity.filter(x=>x.userId===member.id&&!['Published','Feedback','Support request'].includes(x.action)).map(x=>({date:x.date,action:x.action,detail:x.detail}))].sort((a,b)=>b.date.localeCompare(a.date));return json(res,200,{user:publicUser(member),items,feedback,tickets,events,points:pts.pointsFor(db,member.id),returns:pts.returnsFor(db,member.id)})}
if(await require('./roles')(route,req,res,db,{json,body,publicUser,activity,save,crypto,auth}))return;if(await require('./card')(route,req,res,db,{json,body,save,crypto,auth,user}))return;if(route==='/api/register'&&req.method==='POST'){const b=await body(req);const email=String(b.email||'').trim().toLowerCase(),name=String(b.name||'').trim();if(name.length<2||name.length>60||!/^\S+@\S+\.\S+$/.test(email)||String(b.password||'').length<8)return json(res,400,{error:'Enter a name, valid email and password of at least 8 characters'});if(db.users.some(u=>u.email===email))return json(res,409,{error:'Email already registered'});const u={id:crypto.randomUUID(),name,email,password:auth.hash(b.password),role:'member',createdAt:Date.now()};db.users.push(u);activity(db,u,'Joined','Created an account');save(db);return json(res,201,{token:auth.issue(u),user:publicUser(u)})}
if(route==='/api/login'&&req.method==='POST'){const b=await body(req),u=db.users.find(x=>x.email===String(b.email||'').trim().toLowerCase());if(!u||!auth.verify(String(b.password||''),u.password))return json(res,401,{error:'Incorrect email or password'});return json(res,200,{token:auth.issue(u),user:publicUser(u)})}
if(route==='/api/me'&&req.method==='GET')return user?json(res,200,Object.assign(publicUser(user),{points:require('./points').pointsFor(db,user.id),returns:require('./points').returnsFor(db,user.id).length})):json(res,401,{error:'Please sign in'})
if(route==='/api/me/photo'&&req.method==='POST'){if(!user)return json(res,401,{error:'Please sign in'});const b=await body(req);const photo=String(b.photo||'');if(photo&&(!/^data:image\/(png|jpeg|webp);base64,/.test(photo)||photo.length>400000))return json(res,400,{error:'That photo is too large. Please choose a smaller one.'});user.photo=photo||undefined;save(db);return json(res,200,publicUser(user))};
if(route==='/api/logout'&&req.method==='POST'){auth.revoke((req.headers.authorization||'').replace(/^Bearer /,''),db);save(db);return json(res,200,{ok:true})}
// ---- Guest desk -----------------------------------------------------------
// The gate security rooms share one identity, reached through a private link
// whose key the admin can replace. A guest can publish a found report and
// nothing else, and never sees anyone's contact details.
if(route==='/api/guest/rooms'&&req.method==='GET')return json(res,200,GUEST_ROOMS);
if(route==='/api/admin/guest/link'&&req.method==='GET'){
  if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});
  return json(res,200,{key:guestKey(db),url:'/guest.html?k='+guestKey(db),posts:db.items.filter(x=>x.guest===true).map(x=>({id:x.id,title:x.title,date:x.date,location:x.location,room:x.contactRoom})),rooms:GUEST_ROOMS});
}
if(route==='/api/admin/guest/regenerate'&&req.method==='POST'){
  if(!user||user.role!=='admin')return json(res,403,{error:'Admin only'});
  db.guestKey=crypto.randomBytes(18).toString('hex');const g=db.users.find(u=>u.role==='guest');if(g)g.sv=(g.sv||0)+1;activity(db,user,'Regenerated the guest link','Guest desk');save(db);
  return json(res,200,{key:db.guestKey,url:'/guest.html?k='+db.guestKey});
}

if(!user)return json(res,401,{error:'Please sign in'});
if(route==='/api/items'&&req.method==='POST'){const b=await body(req),isGuest=user.role==='guest',roomId=isGuest?String(b.contactRoom||'').trim():'',gr=isGuest?GUEST_ROOMS.find(r=>r.id===roomId):null;if(isGuest){if(!gr)return json(res,400,{error:'Choose the security room where the item is kept',error_tr:'Güvenlik odasını seçin.'});b.category='Other';if(typeof b.image!=='string'||b.image.length>=700000||!/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+={0,2}$/.test(b.image))return json(res,400,{error:'Choose a valid photo.',error_tr:'Geçerli bir fotoğraf seçin.'});b.type='found'}const title=String(b.title||'').trim(),description=String(b.description||'').trim(),location=isGuest?guestRoomLabel(gr):String(b.location||'').trim();if(title.length<3||title.length>90||description.length>700||!location||location.length>100||!['lost','found'].includes(b.type)||!['Electronics','Accessories','Keys','Bags','Documents','Other'].includes(b.category)){const why=title.length<3?'Title must be at least 3 characters':title.length>90?'Title is too long (max 90)':description.length>700?'Description is too long (max 700)':!location?'Please add a location':location.length>100?'Location is too long (max 100)':!['lost','found'].includes(b.type)?'Choose Lost or Found':'Choose a valid category';const tr={'Title must be at least 3 characters':'Başlık en az 3 karakter olmalı','Title is too long (max 90)':'Başlık çok uzun (en fazla 90)','Description is too long (max 700)':'Açıklama çok uzun (en fazla 700)','Please add a location':'Lütfen bir konum ekle','Location is too long (max 100)':'Konum çok uzun (en fazla 100)','Choose Lost or Found':'Kayıp veya Bulunan seç','Choose a valid category':'Geçerli bir kategori seç'};return json(res,400,{error:why,error_tr:tr[why]})}const em=isGuest?'':String(b.contactEmail||'').trim().slice(0,120),ph=isGuest?'':String(b.contactPhone||'').trim().slice(0,30);const phDigits=ph.replace(/\D/g,'');if(!isGuest&&!em&&!ph)return json(res,400,{error:'Please add a contact email or phone number'});if(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))return json(res,400,{error:'Invalid contact email'});if(ph&&(!/^[+0-9\s()-]+$/.test(ph)||phDigits.length<7||phDigits.length>15))return json(res,400,{error:'Invalid contact phone number'});const item={contactEmail:em,contactPhone:ph,id:crypto.randomUUID(),title,description,location,type:b.type,category:b.category,date:new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Istanbul'}),owner:user.id,image:(typeof b.image==='string'&&b.image.startsWith('data:image/')&&b.image.length<700000)?b.image:undefined,status:'open',createdAt:new Date().toISOString(),important:b.important===true};if(isGuest){item.contactRoom=roomId;item.guest=true;item.ownerName='Güvenlik Masası';}else{
item.place=require('./locations').placeId(b.place);item.floor=require('./locations').floorId(b.floor);require('./places').attach(item,b.building,b.floor,b.room,b.lat,b.lng);}
db.items.push(item);activity(db,user,'Published',title);save(db);require('./savedSearches').afterItemSaved(db,bgSave,crypto,activity,item).catch(e=>console.error('saved searches',e&&e.message));require('./visionmatch').afterItemSaved(db,bgSave,crypto,activity,item).catch(e=>console.error('vision match',e&&e.message)).then(function(){return require('./alerts').afterItemSaved(db,bgSave,crypto,activity,item)}).catch(e=>console.error('alerts',e&&e.message));return json(res,201,item)}
const ed=route.match(/^\/api\/items\/([^/]+)\/edit$/);
if(ed&&req.method==='POST'){const item=db.items.find(x=>x.id===ed[1]);if(!item)return json(res,404,{error:'Item not found'});if(item.owner!==user.id&&user.role!=='admin')return json(res,403,{error:'Not authorized'});
const b=await body(req);const title=String(b.title??item.title).trim(),description=String(b.description??item.description??'').trim(),location=String(b.location??item.location).trim(),category=b.category??item.category;const em=String(b.contactEmail??item.contactEmail??'').trim().slice(0,120),ph=String(b.contactPhone??item.contactPhone??'').trim().slice(0,30),phd=ph.replace(/\D/g,'');
const E={a:['Title must be at least 3 characters','Başlık en az 3 karakter olmalı'],b:['Title is too long (max 90)','Başlık çok uzun (en fazla 90)'],c:['Description is too long (max 700)','Açıklama çok uzun (en fazla 700)'],d:['Please add a location','Lütfen bir konum ekle'],e:['Location is too long (max 100)','Konum çok uzun (en fazla 100)'],f:['Choose a valid category','Geçerli bir kategori seç'],g:['Please add a contact email or phone number','Lütfen bir e-posta veya telefon ekle'],h:['Invalid contact email','Geçersiz iletişim e-postası'],i:['Invalid contact phone number','Geçersiz telefon numarası']};
const k=title.length<3?'a':title.length>90?'b':description.length>700?'c':!location?'d':location.length>100?'e':!['Electronics','Accessories','Keys','Bags','Documents','Other'].includes(category)?'f':(!em&&!ph)?'g':(em&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em))?'h':(ph&&(!/^[+0-9\s()-]+$/.test(ph)||phd.length<7||phd.length>15))?'i':'';
if(k)return json(res,400,{error:E[k][0],error_tr:E[k][1]});
item.title=title;item.description=description;item.location=location;item.category=category;item.contactEmail=em;item.contactPhone=ph;if(typeof b.important==='boolean')item.important=b.important;if(typeof b.image==='string'&&b.image.indexOf('data:image/')===0&&b.image.length<700000)item.image=b.image;if(b.placeType!=null)item.place=require('./locations').placeId(b.place);if(b.floor!=null)item.floor=require('./locations').floorId(b.floor);require('./places').attach(item,b.building,b.floor,b.room,b.lat,b.lng);item.updatedAt=new Date().toISOString();activity(db,user,'Edited',title);save(db);require('./visionmatch').afterItemSaved(db,bgSave,crypto,activity,item).catch(e=>console.error('vision match',e&&e.message));return json(res,200,{ok:true})}
const match=route.match(/^\/api\/items\/([^/]+)\/(resolve|reopen|delete|matches)$/);if(match){const item=db.items.find(x=>x.id===match[1]);if(!item)return json(res,404,{error:'Item not found'});if(match[2]==='matches'&&req.method==='GET')return json(res,200,require('./visionmatch').matchesFor(db,item).map(function(r){const {matches,...plain}=hideFound(r.item);return Object.assign({},plain,{matchScore:r.matchScore,matchKind:r.matchKind,matchReason:r.matchReason})}));if(req.method!=='POST')return json(res,405,{error:'Method not allowed'});if(item.owner!==user.id&&user.role!=='admin')return json(res,403,{error:'Not authorized'});if(match[2]!=='delete'&&(item.claimed||(db.proofs||[]).some(q=>q.itemId===item.id&&q.status==='accepted')))return json(res,400,{error:'A claim was accepted for this report, so its status is final',error_tr:'Bu ilan için bir sahiplenme kabul edildi, durumu kesinleşti.'});if(match[2]==='delete'){db.items=db.items.filter(x=>x.id!==item.id);db.proofs=(db.proofs||[]).filter(q=>q.itemId!==item.id)}else item.status=match[2]==='resolve'?'resolved':'open';activity(db,user,match[2],item.title);save(db);return json(res,200,{ok:true})}
if(route==='/api/admin/users'&&req.method==='GET'){if(user.role!=='admin')return json(res,403,{error:'Admin only'});return json(res,200,db.users.map(u=>({...publicUser(u),studentNo:u.studentNo||'',kind:u.kind||'',points:require('./points').pointsFor(db,u.id)})))}
if(route==='/api/admin/items'&&req.method==='GET'){if(user.role!=='admin')return json(res,403,{error:'Admin only'});return json(res,200,db.items)}
const adminAction=route.match(/^\/api\/admin\/items\/([^/]+)\/(resolve|reopen|delete)$/);
if(adminAction&&req.method==='POST'){if(user.role!=='admin')return json(res,403,{error:'Admin only'});const item=db.items.find(x=>x.id===adminAction[1]);if(!item)return json(res,404,{error:'Item not found'});if(adminAction[2]!=='delete'&&(item.claimed||(db.proofs||[]).some(q=>q.itemId===item.id&&q.status==='accepted')))return json(res,400,{error:'A claim was accepted for this report, so its status is final',error_tr:'Bu ilan için bir sahiplenme kabul edildi, durumu kesinleşti.'});if(adminAction[2]==='delete'){db.items=db.items.filter(x=>x.id!==item.id);db.proofs=(db.proofs||[]).filter(q=>q.itemId!==item.id)}else item.status=adminAction[2]==='resolve'?'resolved':'open';activity(db,user,'Admin '+adminAction[2],item.title);save(db);return json(res,200,{ok:true})}
if(route==='/api/admin/activity'&&req.method==='GET'){if(user.role!=='admin')return json(res,403,{error:'Admin only'});return json(res,200,db.activity)}
if(route==='/api/admin/activity/purge'&&req.method==='POST'){if(user.role!=='admin')return json(res,403,{error:'Admin only'});const before=db.activity.length;db.activity=db.activity.filter(function(a){return Boolean(a.userId)&&visibleActivity(db,a)});save(db);return json(res,200,{ok:true,removed:before-db.activity.length,left:db.activity.length})}
return json(res,404,{error:'Endpoint not found'});
}catch(e){if(e instanceof SyntaxError)return json(res,400,{error:'Invalid request'});if(e&&e.message==='Payload too large')return json(res,413,{error:'Payload too large'});console.error('API error',route,e&&e.message);return json(res,500,{error:'Something went wrong. Please try again.'})}}
const BASE={'X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN','Referrer-Policy':'strict-origin-when-cross-origin','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'self'",'Strict-Transport-Security':'max-age=15552000'};
const BUILD=((process.env.RENDER_GIT_COMMIT||'').trim().slice(0,8))||Date.now().toString(36);
const server=http.createServer((req,res)=>{const url=new URL(req.url,'http://localhost');
if(url.pathname==='/guest/exit'){
 if(req.method!=='POST'||req.headers['sec-fetch-site']==='cross-site')return json(res,405,{error:'Method not allowed'});
 res.writeHead(303,{...BASE,Location:'/?page=home','Cache-Control':'no-store','Set-Cookie':[setGuestCookie('',0),setGuestCookie('',0,LEGACY_GUEST_COOKIE)]});return res.end();
}
if(url.pathname==='/guest.html'&&req.method==='GET'){
 try{const db=load();const k=url.searchParams.get('k');
  if(k!==null){if(!sameKey(k,db.guestKey))return guestRestriction(res,'Bu QR bağlantısı artık geçerli değil.');
   const token=auth.issue(guestUser(db),GUEST_SECONDS*1000);
   res.writeHead(303,{...BASE,Location:'/guest.html','Cache-Control':'no-store','Referrer-Policy':'no-referrer','Set-Cookie':[setGuestCookie(token,null),setGuestCookie('',0,LEGACY_GUEST_COOKIE)]});return res.end()}
  if(!guestFromCookie(req,db)){res.setHeader('Set-Cookie',[setGuestCookie('',0),setGuestCookie('',0,LEGACY_GUEST_COOKIE)]);return guestRestriction(res,'Misafir oturumu yok veya süresi doldu. Yeni bir ilan için güvenlik masasındaki QR kodunu okutun.');}
 }catch(e){return json(res,503,{error:'Unable to open the security desk form.'})}
}
if(url.pathname.startsWith('/api/')){const safe=p=>p.catch(e=>{console.error('API fatal',url.pathname,e&&e.message);if(!res.headersSent){try{json(res,500,{error:'Something went wrong. Please try again.'})}catch(_){}}});if(req.method==='GET'||url.pathname==='/api/ai/chat'||url.pathname==='/api/ai/chat/stream'||url.pathname==='/api/ai/transcribe'||url.pathname==='/api/ai/translate')return safe(api(req,res,url));return safe(enqueue(()=>api(req,res,url)))}
if(req.method!=='GET')return json(res,405,{error:'Method not allowed'});let dp;try{dp=url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)}catch(_){return json(res,400,{error:'Bad request'})}
const guestAssets=new Set(['/assets/favicon.svg','/css/style.css','/css/palettes.css','/js/theme-boot.js','/js/guest-post.js']);
if(guestCookie(req)&&url.pathname!=='/guest.html'&&!guestAssets.has(dp)){
 try{if(guestFromCookie(req,load()))return guestRestriction(res,'Misafir oturumunda yalnızca bulunan eşya bildirilebilir. Normal siteye dönmek için misafir oturumunu kapatın.');}
 catch(e){return guestRestriction(res,'Misafir oturumu doğrulanamadı. Normal siteye dönmek için misafir oturumunu kapatın.');}
 res.setHeader('Set-Cookie',setGuestCookie('',0));
}
if(dp==='/guest-post.html')return json(res,403,{error:'Scan the security desk QR.'});
if(url.pathname==='/guest.html')dp='/guest-post.html';
const file=path.resolve(root,'.'+dp);if(!file.startsWith(root+path.sep))return json(res,403,{error:'Forbidden'});fs.readFile(file,(err,buf)=>{if(err){res.writeHead(404);return res.end('Not found')}const ext=path.extname(file);if(ext==='.html'){const source=buf.toString('utf8');const content=url.pathname==='/guest.html'?source.replace('</h1>','</h1><div style="margin-bottom:16px">'+GUEST_EXIT+'</div>'):source;const html=content.replace(/(src|href)="(\/[^"?]+\.(?:js|css|svg|png|jpg|jpeg|webp))"/g,'$1="$2?v='+BUILD+'"');res.writeHead(200,Object.assign({},BASE,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}));return res.end(html)}const asset=(ext==='.js'||ext==='.css');res.writeHead(200,Object.assign({},BASE,{'Content-Type':types[ext]||'application/octet-stream','Cache-Control':asset?'no-store':'public, max-age=3600'}));res.end(buf)})});
if(process.env.ADMIN_EMAIL&&process.env.ADMIN_PASSWORD){try{const e=process.env.ADMIN_EMAIL.trim().toLowerCase(),db=load();let u=db.users.find(x=>x.email===e);if(u){u.role='admin';u.password=auth.hash(process.env.ADMIN_PASSWORD)}else db.users.push({id:crypto.randomUUID(),name:'Administrator',email:e,password:auth.hash(process.env.ADMIN_PASSWORD),role:'admin'});save(db);console.log('Admin ready: '+e)}catch(err){console.error('Admin bootstrap failed',err.message)}}
if(require.main===module)server.listen(port,()=>console.log(`FindIt Ultimate running at http://localhost:${port}`));module.exports=server;
