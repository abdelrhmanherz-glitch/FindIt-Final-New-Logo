(function(){
function build(){
 var sel=document.getElementById('categoryFilter');
 if(!sel||document.getElementById('catChips'))return;
 var wrap=document.createElement('div');
 wrap.id='catChips';wrap.className='cat-chips';
 Array.prototype.forEach.call(sel.options,function(o){
  var b=document.createElement('button');
  b.type='button';b.className='cat-chip'+(o.value===sel.value?' active':'');
  b.setAttribute('data-cat',o.value);b.textContent=o.textContent;
  wrap.appendChild(b);
 });
 sel.style.display='none';
 var bar=sel.parentNode;
 bar.parentNode.insertBefore(wrap,bar.nextSibling);
}
document.addEventListener('click',function(e){
 var b=e.target.closest&&e.target.closest('.cat-chip');
 if(!b)return;
 var sel=document.getElementById('categoryFilter');
 if(!sel)return;
 sel.value=b.getAttribute('data-cat');
 sel.dispatchEvent(new Event('change',{bubbles:true}));
});
new MutationObserver(build).observe(document.body,{childList:true,subtree:true});
build();
})();
