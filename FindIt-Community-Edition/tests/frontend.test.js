const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
test('roles-ui.js is included exactly once',()=>{
const html=fs.readFileSync(path.join(__dirname,'..','public','index.html'),'utf8');
const n=html.split('/js/roles-ui.js').length-1;
assert.equal(n,1,'expected roles-ui.js once, found '+n)});
test('roles-ui.js has a double-init guard',()=>{
const js=fs.readFileSync(path.join(__dirname,'..','public','js','roles-ui.js'),'utf8');
assert.ok(js.includes('__rolesUiLoaded'))});
