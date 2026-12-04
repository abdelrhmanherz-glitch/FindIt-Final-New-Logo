const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, 'FindIt-Community-Edition');
function edit(file, pairs) {
  const p = path.join(root, file);
  let s = fs.readFileSync(p, 'utf8');
  for (const [a, b, label] of pairs) {
    if (s.split(a).length !== 2) { console.log('NOT FOUND or not unique: ' + label + ' in ' + file); process.exit(1); }
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(p, s);
}
edit('server/index.js', [[
  "return json(res,200,db.users.map(publicUser))}",
  "return json(res,200,db.users.map(u=>({...publicUser(u),studentNo:u.studentNo||'',kind:u.kind||''})))}",
  'admin users route']]);
edit('public/admin.html', [
  ['<h2>Registered users</h2>', '<div class="section-title"><h2>Registered users</h2><input id="userSearch" placeholder="Search by name, email or student number..."></div>', 'users title'],
  ['<th>Email</th><th>Role</th><th>History</th>', '<th>Email</th><th>Student no</th><th>Role</th><th>History</th>', 'users header']]);
const jp = path.join(root, 'public/js/admin.js');
let s = fs.readFileSync(jp, 'utf8');
const a = "$('#userRows').innerHTML=users.map(";
const endMark = "No users yet.</td></tr>';";
const i = s.indexOf(a), j = s.indexOf(endMark);
if (i < 0 || j < i || s.split(a).length !== 2) { console.log('NOT FOUND: user rows block'); process.exit(1); }
s = s.slice(0, i) + 'renderUsers();' + s.slice(j + endMark.length);
const fn = "function renderUsers(){const q=((document.getElementById('userSearch')||{}).value||'').trim().toLowerCase();const list=users.filter(u=>!q||[u.name,u.email,u.studentNo].join(' ').toLowerCase().includes(q));$('#userRows').innerHTML=list.map(u=>`<tr><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.studentNo||'-')}</td><td><span class=\"pill\">${esc(u.role)}</span></td><td>${u.role==='admin'?'':'<button class=\"secondary\" data-deluser=\"'+esc(u.id)+'\">Delete</button> '}<button class=\"secondary\" data-history=\"${esc(u.id)}\">View history</button></td></tr>`).join('')||'<tr><td colspan=\"5\">No users found.</td></tr>';return list}\n";
const rc = 'function renderCommunity(){';
if (s.split(rc).length !== 2) { console.log('NOT FOUND: renderCommunity'); process.exit(1); }
s = s.replace(rc, () => fn + rc);
const reps = [
  ['async function showHistory(id){', 'async function showHistory(id,quiet){', 'showHistory head'],
  ["location.hash='history'}catch(e){error(e)}}", "if(!quiet)location.hash='history'}catch(e){error(e)}}", 'showHistory hash'],
  ["${esc(d.user.email)} \u00b7 ${esc(d.user.role)}", "${esc(d.user.email)} \u00b7 ${esc((users.find(z=>z.id===d.user.id)||{}).studentNo||'no student no')} \u00b7 ${esc(d.user.role)}", 'history head'],
  ["$('#search').addEventListener('input',rows);", "$('#userSearch').addEventListener('input',()=>{const l=renderUsers();if(l.length===1)showHistory(l[0].id,true);else if(!l.length)$('#historyDetail').textContent='No customer matches.'});$('#search').addEventListener('input',rows);", 'listener']];
for (const [x, y, label] of reps) {
  if (s.split(x).length !== 2) { console.log('NOT FOUND: ' + label); process.exit(1); }
  s = s.replace(x, () => y);
}
fs.writeFileSync(jp, s);
console.log('Done. Now run: node --check FindIt-Community-Edition/public/js/admin.js');
