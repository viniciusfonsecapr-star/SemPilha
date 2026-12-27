const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const b=await chromium.launch({channel:'chrome',headless:true})
 try{
 const p=await b.newPage({viewport:{width:320,height:640},hasTouch:true,isMobile:true,offline:true})
 await p.addInitScript(()=>{window.actions=[];window.Brisa={send:s=>window.actions.push(s)}})
 await p.goto(pathToFileURL('assets/remote.html').href)
 for(const id of ['rew','play','ff','mute','power'])await p.locator('#'+id).tap()
 assert.deepEqual(await p.evaluate(()=>actions),['x3','x2','x4','x0','x1'])
 await p.evaluate(()=>show('TCL','IR','Teste','',false,true,[true,true,false,false,false]))
 assert(await p.locator('#media').isHidden());assert(await p.locator('#mute').isVisible())
 await p.evaluate(()=>show('TV','Wi-Fi','Teste','',true,true,[true,true,true,true,true]))
 assert(await p.locator('#media').isVisible())
 await p.locator('#ff').hover();await p.mouse.down();await p.waitForTimeout(925);await p.mouse.up()
 const count=await p.evaluate(()=>actions.length);await p.waitForTimeout(500)
 assert(count>=7);assert.equal(await p.evaluate(()=>actions.length),count)
 console.log('OK media buttons, IR capability filter, hold and release')
 }finally{await b.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
