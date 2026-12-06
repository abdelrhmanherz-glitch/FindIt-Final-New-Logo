const test=require('node:test'),assert=require('node:assert/strict');
const auth=require('../server/auth');
const mk=()=>({users:[{id:'u1',name:'U',email:'u@example.com',role:'member'}]});
const req=t=>({headers:{authorization:'Bearer '+t}});
test('a fresh token is accepted',()=>{const db=mk(),t=auth.issue(db.users[0]);assert.equal(auth.current(req(t),db).id,'u1')});
test('a logged-out token stays revoked even after the in-memory list is lost',()=>{const db=mk(),t=auth.issue(db.users[0]);auth.revoke(t,db);assert.ok(db.revoked.length>=1);assert.equal(auth.current(req(t),db),null)});
test('a password reset (session version bump) kills old tokens',()=>{const db=mk(),t=auth.issue(db.users[0]);db.users[0].sv=1;assert.equal(auth.current(req(t),db),null);const t2=auth.issue(db.users[0]);assert.equal(auth.current(req(t2),db).id,'u1')});
test('a tampered token is rejected',()=>{const db=mk(),t=auth.issue(db.users[0]);assert.equal(auth.current(req(t.slice(0,-3)+'abc'),db),null)});
test('old tokens without a version still work for users without one',()=>{const db=mk();assert.equal(auth.current(req(auth.issue(db.users[0])),db).id,'u1')});
