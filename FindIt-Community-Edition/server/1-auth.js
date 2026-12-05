const crypto=require('node:crypto');const revoked=new Map();
const secret=process.env.SESSION_SECRET||crypto.createHash('sha256').update('findit-session|'+(process.env.ADMIN_PASSWORD||'')+'|'+(process.env.SUPABASE_KEY||'')+'|'+(process.env.ADMIN_EMAIL||'')).digest('hex')+(process.env.ADMIN_PASSWORD||process.env.SUPABASE_KEY?'':crypto.randomBytes(16).toString('hex'));
function sign(p){return crypto.createHmac('sha256',secret).update(p).digest('base64url')}
function hash(password,salt=crypto.randomBytes(16).toString('hex')){return salt+':'+crypto.scryptSync(password,salt,64).toString('hex')}
function verify(password,stored){if(!stored||!stored.includes(':'))return false;const [salt,hex]=stored.split(':');const a=Buffer.from(hex,'hex'),b=crypto.scryptSync(password,salt,64);return a.length===b.length&&crypto.timingSafeEqual(a,b)}
function issue(user){const p=Buffer.from(JSON.stringify({id:user.id,exp:Date.now()+86400000,n:crypto.randomBytes(6).toString('hex')})).toString('base64url');return p+'.'+sign(p)}
function parse(token){const i=String(token).indexOf('.');if(i<1)return null;const p=token.slice(0,i),s=token.slice(i+1);const e=sign(p);if(s.length!==e.length||!crypto.timingSafeEqual(Buffer.from(s),Buffer.from(e)))return null;try{const d=JSON.parse(Buffer.from(p,'base64url').toString());return d&&d.id&&d.exp>Date.now()?d:null}catch(x){return null}}
function current(req,db){const token=(req.headers.authorization||'').replace(/^Bearer /,'');if(!token||revoked.has(token))return null;const d=parse(token);if(!d)return null;return db.users.find(u=>u.id===d.id)||null}
function clientIp(req){const h=req.headers,c=String(h['cf-connecting-ip']||'').trim();if(c)return c;const x=String(h['x-forwarded-for']||'').split(',')[0].trim();return x||String(req.socket.remoteAddress||'local')}
function revoke(token){const now=Date.now();for(const [k,v] of revoked)if(v<now)revoked.delete(k);revoked.set(token,now+86400000)}module.exports={hash,verify,issue,current,revoke,clientIp};
