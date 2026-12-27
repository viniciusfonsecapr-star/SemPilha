const fs=require('node:fs'),assert=require('node:assert/strict'),vm=require('node:vm')
const html=fs.readFileSync('assets/remote.html','utf8')
const script=html.split('<script>')[1].split('</script>')[0]
const nodes={},actions=[]
function el(id){
 return nodes[id]??={style:{},dataset:{act:id},classList:{toggle(_,t){this.touch=t},contains(){return this.touch}},
 setAttribute(){},addEventListener(){},setPointerCapture(){},firstElementChild:{},lastElementChild:{}}
}
const doc={getElementById:el,addEventListener(){},querySelectorAll(){return ['ring','touch','fav','0','1','2','3','4','5','6','7','8','x3','x4'].map(el)}}
const Brisa={send:s=>actions.push(s)}
const timers=new Map(),win={Brisa}
function tick(){const next=[...timers.keys()][0];if(next){timers.delete(next);next()}}
vm.runInNewContext(script,{document:doc,location:{hash:''},window:win,Brisa,clearTimeout:f=>timers.delete(f),setTimeout:f=>{timers.set(f,true);return f}})
const pad=el('pad'),event=(x,y)=>({clientX:x,clientY:y,isPrimary:true,pointerId:1})
el('touch').onclick()
for(const [x,y] of [[0,-40],[-40,1],[4,4],[50,0],[0,60],[13,0]]){
 pad.onpointerdown(event(0,0));pad.onpointerup(event(x,y))
}
pad.onpointerdown(event(0,0));pad.onpointercancel(event(0,0));pad.onpointerup(event(90,0))
el('ring').onclick()
pad.onpointerdown(event(0,0));pad.onpointerup(event(90,0))
assert.deepEqual(actions,['touch','0','1','2','3','4','ring'])
console.log('Panel OK: modes, directions, tap, threshold, cancel')

const down={...event(1,1),button:0}
for(const k of ['0','1','3','4','5','7','8','x3','x4']){
 const button=el(k)
 actions.length=0;button.onpointerdown(down);tick();tick();button.onpointerup(down);button.onclick({detail:1});tick()
 assert.deepEqual(actions,[k,k])
 actions.length=0;button.onpointerdown(down);button.onpointerup(down);button.onclick({detail:1});tick()
 assert.deepEqual(actions,[k])
 actions.length=0;button.onpointerdown(down);win.onblur();tick()
 assert.deepEqual(actions,[])
}
el('touch').onclick();actions.length=0
pad.onpointerdown(down);pad.onpointermove(event(1,-60));tick();tick();pad.onpointerup(event(1,-60));tick()
assert.deepEqual(actions,['0','0'])
assert(!el('2').onpointerdown&&!el('6').onpointerdown)
console.log('Repeat OK: directions, back, volume, drag, release, blur, single tap')


