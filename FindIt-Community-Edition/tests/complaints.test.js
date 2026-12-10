const test=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const complaints=require('../server/complaints');

process.env.BREVO_API_KEY='test-key';
process.env.MAIL_FROM='findit@example.com';

let mails=[];
const db={users:[],items:[],complaints:[]};
global.fetch=async (url,opt)=>{ mails.push(JSON.parse(opt.body)); return {ok:true,json:async()=>({})}; };

function handler(user){
  let payload=null;
  return {
    h:{json:(res,code,obj)=>{payload={code,obj};},body:async()=>handler.body||{},save:()=>{},crypto:crypto,user:user||null},
    get payload(){return payload;}
  };
}

test('a message goes to the site owner and the sender gets a confirmation',async ()=>{
  mails=[];
  const x=handler(null);
  x.h.body=async()=>({kind:'complaint',name:'Lina',email:'lina@example.com',message:'The photo upload failed twice today.'});
  const handled=await complaints('/api/complaints',{method:'POST',headers:{},socket:{}},{},db,x.h);
  assert.equal(handled,true);
  assert.equal(x.payload.code,200);
  assert.equal(x.payload.obj.ok,true);
  assert.equal(mails.length,2);
  assert.equal(mails[0].to[0].email,complaints.OWNER);
  assert.equal(mails[1].to[0].email,'lina@example.com');
  assert.match(mails[0].subject,/complaint/i);
  assert.match(mails[0].textContent,/photo upload/);
});

test('a message without an email still reaches the owner',async ()=>{
  mails=[];
  const x=handler(null);
  x.h.body=async()=>({kind:'suggestion',message:'Please add a dark map view.'});
  await complaints('/api/complaints',{method:'POST',headers:{},socket:{}},{},db,x.h);
  assert.equal(mails.length,1);
  assert.equal(x.payload.obj.confirmation,false);
});

test('short messages and bad emails are rejected',async ()=>{
  const x=handler(null);
  x.h.body=async()=>({kind:'complaint',message:'hi'});
  await complaints('/api/complaints',{method:'POST',headers:{},socket:{}},{},db,x.h);
  assert.equal(x.payload.code,400);
  x.h.body=async()=>({kind:'complaint',message:'A long enough message here',email:'not-an-email'});
  await complaints('/api/complaints',{method:'POST',headers:{},socket:{}},{},db,x.h);
  assert.equal(x.payload.code,400);
});

test('only an admin can list the messages',async ()=>{
  const member=handler({id:'u1',role:'member'});
  await complaints('/api/complaints',{method:'GET'},{},db,member.h);
  assert.equal(member.payload.code,403);
  const admin=handler({id:'u2',role:'admin'});
  await complaints('/api/complaints',{method:'GET'},{},db,admin.h);
  assert.equal(admin.payload.code,200);
});

test('other routes are left alone',async ()=>{
  const x=handler(null);
  const handled=await complaints('/api/items',{method:'GET'},{},db,x.h);
  assert.equal(handled,false);
});
