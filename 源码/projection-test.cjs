const {chromium}=require('playwright-core'),url=require('url'),fs=require('fs'),assert=require('assert/strict'),path=require('path');
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
 const p=await b.newPage({offline:true,reducedMotion:'reduce'}),errors=[];
 await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return /webgl/.test(type)?null:orig.call(this,type,...args)}});p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});p.setDefaultTimeout(6500);p.setDefaultNavigationTimeout(60000);
 const home=url.pathToFileURL(path.resolve(process.argv[2]||'index.html')).href;
 const out=process.argv[3]||'qa';fs.mkdirSync(out,{recursive:true});
 for(const [width,height] of [[1024,768],[1280,720],[1536,864],[1920,1080]]){
 await p.setViewportSize({width,height});
 for(const route of ['quad','seam','polarity']){
 await p.goto('about:blank');await p.goto(home+'#'+route);await p.click('#wall13');
 if(await p.isVisible('#ctrlPrompt'))await p.click('[data-answer="2"]');
 if(route==='quad')await p.click('#qLock');
 if(route==='seam'){await p.click('[data-jump9="2"]');await p.click('[data-step10="2"]')}
 await p.waitForTimeout(200);await p.mouse.move(4,4);
 const state=await p.evaluate(()=>{const d=$('dlg'),r=$('ctrlBody').getBoundingClientRect();return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,r.top,r.bottom,$('ctrlNote').innerText.slice(0,50)]});
 console.log(route,width,state);await p.screenshot({path:out+'/wall-'+route+width+'.jpg',quality:95});assert(state[0]<3);await p.click('#wall13');await p.click('#nav16');assert(await p.isVisible('#ctabs'));
 }
 }
 assert.deepEqual(errors,[]);console.log('projection OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
