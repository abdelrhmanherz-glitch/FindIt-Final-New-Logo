const test=require('node:test'),assert=require('node:assert/strict'),{score}=require('../server/match');
function item(extra){
  return Object.assign({id:'1',type:'lost',status:'open',title:'',description:'',location:'',category:'Other'},extra);
}
test('same item name, colour and place scores 90',()=>{
  const a=item({id:'1',type:'lost',title:'Red umbrella',description:'Foldable umbrella',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Red umbrella',description:'Umbrella with a wooden handle',location:'Main Library'});
  assert.equal(score(a,b),90);
});
test('a shared detail word takes 90 to 100',()=>{
  const a=item({id:'1',type:'lost',title:'Red umbrella',description:'Foldable red umbrella with a wooden handle',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Red umbrella',description:'Umbrella with a wooden handle, foldable',location:'Main Library'});
  assert.equal(score(a,b),100);
});
test('the same item noun alone scores 40',()=>{
  const a=item({id:'1',type:'lost',title:'Wallet',description:'Leather',location:'Central Library'});
  const b=item({id:'2',type:'found',title:'Wallet',description:'Canvas',location:'Computer Lab'});
  assert.equal(score(a,b),40);
});
test('no colour written: item name and place score 70',()=>{
  const a=item({id:'1',type:'lost',title:'Umbrella',description:'Folding umbrella',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Umbrella',description:'Umbrella in a sleeve',location:'main library'});
  assert.equal(score(a,b),70);
});
test('a colour word does not change the item name',()=>{
  const a=item({id:'1',type:'lost',title:'Black wireless headphones',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Headphones',location:'Computer Lab'});
  assert.equal(score(a,b),40);
});
test('different item nouns never match',()=>{
  const a=item({id:'1',type:'lost',title:'Blue backpack',description:'Blue bag',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Red notebook',description:'Blue bag',location:'Main Library'});
  assert.equal(score(a,b),0);
  const c=item({id:'3',type:'found',title:'Blue umbrella case',description:'Foldable case',location:'Main Library'});
  assert.equal(score(a,c),0);
});
test('colour words in Turkish and Arabic count',()=>{
  const a=item({id:'1',type:'lost',title:'Kırmızı cüzdan',location:'Kütüphane'});
  const b=item({id:'2',type:'found',title:'Kırmızı cüzdan',location:'Kantin'});
  assert.equal(score(a,b),60);
  const c=item({id:'3',type:'found',title:'محفظة سوداء',location:'المكتبة'});
  const d=item({id:'4',type:'lost',title:'محفظة سوداء',location:'المكتبة'});
  assert.equal(score(c,d),90);
});
test('different colours score the name, not the colour',()=>{
  const a=item({id:'1',type:'lost',title:'Red umbrella',description:'Umbrella',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Blue umbrella',description:'Umbrella',location:'Main Library'});
  assert.equal(score(a,b),70);
});
test('does not match two lost reports',()=>{
  assert.equal(score(item({id:'1',type:'lost'}),item({id:'2',type:'lost'})),0);
});
test('score never goes over 100',()=>{
  const a=item({id:'1',type:'lost',title:'Red umbrella',description:'Foldable red umbrella wooden handle',location:'Main Library'});
  const b=item({id:'2',type:'found',title:'Red umbrella',description:'Foldable umbrella wooden handle',location:'Main Library'});
  assert.ok(score(a,b)<=100);
});
