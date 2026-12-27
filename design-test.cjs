const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking']})
 try{
 for(const [width,height] of [[390,844],[320,640]]){
 const p=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,offline:true})
 p.setDefaultTimeout(3000)
 const errors=[]
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(()=>{window.actions=[];window.Hub={act:s=>actions.push(s)};window.Brisa={send:s=>actions.push(s),write:s=>actions.push(s)}})
 const snap=async name=>{
  await p.waitForTimeout(220)
  assert(await p.evaluate(()=>document.body.scrollWidth<=innerWidth),name)
  console.log(width,name,await p.evaluate(()=>document.body.scrollHeight))
  await p.screenshot({path:'build/'+name+width+'.png',fullPage:true})
 }
 await p.goto(pathToFileURL('assets/hub.html').href)
 for(const view of ['home','tv','projector','settings']){
  await p.evaluate(v=>render(v,[['TV da sala','Android TV · Wi-Fi',false],['Cinema','Infravermelho NEC',true]],{repeat:true,restoreIR:true,updates:true}),view)
  await snap(view)
  if(view==='settings')await p.locator('[data-id="repeat"]').tap()
 }
 assert.deepEqual(await p.evaluate(()=>actions),['repeat:false'])
 await p.evaluate(()=>render('home',[['<img onerror=alert(1)>','test',false]]))
 assert.equal(await p.locator('img').count(),0)
 await p.goto(pathToFileURL('assets/remote.html').href)
 await p.evaluate(()=>show('TV da sala','Wi-Fi','Conectado','',false,true,Array(5).fill(true)))
 for(const mode of ['Anel','Toque','Teclado']){
  await p.getByRole('button',{name:mode,exact:true}).tap()
  if(mode==='Teclado')await p.locator('#query').fill('Planeta Terra')
  await snap(mode)
 }
 assert(!(await p.evaluate(()=>actions.includes('Planeta Terra'))))
 await p.locator('#sendText').tap()
 assert.equal(await p.evaluate(()=>actions.at(-1)),'Planeta Terra')
 await p.evaluate(()=>sent(false,'Offline'))
 assert.equal(await p.locator('#query').inputValue(),'Planeta Terra')
 await p.locator('#sendText').tap()
 await p.evaluate(()=>sent(true,'Enviado'))
 assert.equal(await p.locator('#query').inputValue(),'')
 await p.locator('#ring').tap()
 assert(await p.locator('#editor').isHidden())
 await p.evaluate(()=>show('TV','IR','Teste','',false))
 assert(await p.locator('#keyboard').isHidden())
 assert.deepEqual(errors,[])
 await p.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
