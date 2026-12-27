const {chromium}=require('playwright'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict')
;(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-networking','--disable-sync']})
 try{
 for(const [width,height,scale] of [[390,844,3],[320,640,1],[390,844,1]]){
 const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:scale,isMobile:true,hasTouch:true,offline:true})
 await page.goto(pathToFileURL('assets/remote.html').href)
 for(const mode of ['Anel','Toque']){
 await page.getByRole('button',{name:mode,exact:true}).tap()
 await page.waitForTimeout(250)
 console.log(mode,width,await page.evaluate(()=>[document.body.scrollWidth,document.body.scrollHeight]))
 assert(await page.evaluate(()=>document.body.scrollWidth<=innerWidth))
 if(width===390)await page.screenshot({path:(scale===1?'build/':'')+'Brisa-'+mode+'.png'})
 }
 await page.close()
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1})
