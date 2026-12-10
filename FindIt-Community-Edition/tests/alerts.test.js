const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const alerts=require('../server/alerts');

process.env.BREVO_API_KEY='test-key';
process.env.MAIL_FROM='findit@example.com';
process.env.GEMINI_API_KEY='test-key';

// Fake network: Gemini answers one reason, Brevo accepts the email.
let geminiCalls=0, mails=[];
global.fetch=async (url,opt)=>{
  if(String(url).includes('generativelanguage')){
    geminiCalls++;
    return {ok:true,json:async()=>({candidates:[{content:{parts:[{text:'{"en":"Same item, same colour, same place.","tr":"Ayni esya, ayni renk, ayni konum."}'}]}}]})};
  }
  mails.push(JSON.parse(opt.body));
  return {ok:true,json:async()=>({})};
};

function makeDb(){
  return {
    users:[{id:'u1',name:'Lina',email:'lina@example.com'},{id:'u2',name:'Omar',email:'omar@example.com'}],
    items:[
      {id:'a',type:'lost',status:'open',title:'Red umbrella',description:'Foldable umbrella',location:'Main Library',owner:'u1'},
      {id:'b',type:'found',status:'open',title:'Red umbrella',description:'Umbrella with a wooden handle',location:'Main Library',owner:'u2'}
    ],
    notifications:[],matchAlerts:{},matchReasons:{},settings:{}
  };
}

test('a match at or above the threshold notifies both owners once',async ()=>{
  const db=makeDb(), save=()=>{}, activity=()=>{};
  await alerts.afterItemSaved(db,save,crypto,activity,db.items[0]);
  assert.equal(db.notifications.length,2);
  assert.equal(db.notifications[0].score,90);
  assert.ok(db.matchReasons['a|b'].en);
  assert.equal(mails.length,2);
  await alerts.afterItemSaved(db,save,crypto,activity,db.items[0]);
  assert.equal(db.notifications.length,2,'the same pair is never alerted twice');
  assert.equal(geminiCalls,1,'the reason is cached');
});

test('a score below the threshold sends nothing',async ()=>{
  const db=makeDb();
  db.items[1].location='Campus Cafe';
  db.items[1].title='Blue umbrella';
  const before=db.notifications.length;
  await alerts.afterItemSaved(db,()=>{},crypto,()=>{},db.items[0]);
  assert.equal(db.notifications.length,before);
});

test('the threshold comes from settings and can be raised',async ()=>{
  const db=makeDb();
  db.settings={matchThreshold:95};
  await alerts.afterItemSaved(db,()=>{},crypto,()=>{},db.items[0]);
  assert.equal(db.notifications.length,0);
  assert.deepEqual(alerts.settings(db),{matchThreshold:95,alertsEnabled:true});
  assert.equal(alerts.settings({}).matchThreshold,80);
});

test('the reason falls back to a local sentence when the AI is off',async ()=>{
  delete process.env.GEMINI_API_KEY;
  const r=await alerts.aiReason({title:'Red umbrella',type:'lost',description:'',location:'Main Library'},{title:'Red umbrella',type:'found',description:'',location:'Main Library'},['name','colour','place']);
  assert.match(r.en,/same item name/);
  assert.match(r.tr,/aynı renk/);
  process.env.GEMINI_API_KEY='test-key';
});

test('notifications route returns only the signed-in user rows',async ()=>{
  const db=makeDb();
  db.notifications=[{id:'1',userId:'u1',read:false,en:{},tr:{}},{id:'2',userId:'u2',read:false,en:{},tr:{}}];
  let payload=null;
  const h={json:(res,code,obj)=>{payload={code,obj};},save:()=>{},user:{id:'u1',role:'student'},body:async()=>({})};
  const handled=await alerts('/api/notifications',{method:'GET'},{},db,h);
  assert.equal(handled,true);
  assert.equal(payload.obj.notifications.length,1);
  assert.equal(payload.obj.unread,1);
});

test('only an admin can read or change the threshold',async ()=>{
  const db=makeDb();
  let payload=null;
  const h={json:(res,code,obj)=>{payload={code,obj};},save:()=>{},user:{id:'u1',role:'student'},body:async()=>({matchThreshold:90})};
  await alerts('/api/admin/settings',{method:'POST'},{},db,h);
  assert.equal(payload.code,403);
  const admin={json:(res,code,obj)=>{payload={code,obj};},save:()=>{},user:{id:'u1',role:'admin'},body:async()=>({matchThreshold:90})};
  await alerts('/api/admin/settings',{method:'POST'},{},db,admin);
  assert.equal(payload.obj.matchThreshold,90);
});
