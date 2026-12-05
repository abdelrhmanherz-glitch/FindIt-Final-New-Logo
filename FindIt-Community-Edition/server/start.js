const store=require('./store');
function purge(){try{const db=store.load();const cut=Date.now()-86400000;const before=db.users.length;db.users=db.users.filter(u=>u.verified!==false||(u.createdAt&&u.createdAt>cut));if(db.users.length!==before)store.save(db)}catch(e){console.error('purge failed',e.message)}}
store.init().then(()=>{purge();setInterval(purge,600000);const server=require('./index');const port=Number(process.env.PORT||3000);server.listen(port,()=>console.log('FindIt running on port '+port))});
