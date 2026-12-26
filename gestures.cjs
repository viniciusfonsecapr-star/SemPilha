const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const html=fs.readFileSync('assets/remote.html','utf8')
const script=html.split('<script>')[1].split('</script>')[0]
const nodes={},actions=[]
function el(id){
 return nodes[id]??={dataset:{act:id},classList:{toggle(_,t){this.touch=t},contains(){return this.touch}},
 setAttribute(){},addEventListener(){},setPointerCapture(){},firstElementChild:{},lastElementChild:{}}
}
const doc={getElementById:el,addEventListener(){},querySelectorAll(){return ['ring','touch','fav'].map(el)}}
const Brisa={send:s=>actions.push(s)}
vm.runInNewContext(script,{document:doc,location:{hash:''},window:{Brisa},Brisa,clearTimeout,setTimeout})
const pad=el('pad'),event=(x,y)=>({clientX:x,clientY:y,isPrimary:true,pointerId:1})
el('touch').onclick()
for(const [x,y] of [[0,-40],[-40,1],[4,4],[50,0],[0,60],[13,0]]){
 pad.onpointerdown(event(0,0));pad.onpointerup(event(x,y))
}
pad.onpointerdown(event(0,0));pad.onpointercancel();pad.onpointerup(event(90,0))
el('ring').onclick()
pad.onpointerdown(event(0,0));pad.onpointerup(event(90,0))
assert.deepEqual(actions,['touch','0','1','2','3','4','ring'])
console.log('Panel OK: modes, directions, tap, threshold, cancel')
