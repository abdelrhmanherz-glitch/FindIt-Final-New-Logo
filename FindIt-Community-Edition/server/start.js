const store=require('./store');
store.init().then(()=>{const server=require('./index');const port=Number(process.env.PORT||3000);server.listen(port,()=>console.log('FindIt running on port '+port))});
