// Local, offline checks for the linked layout and the course menus.
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');
const home=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
const out=process.argv[3]||'qa/reading';fs.mkdirSync(out,{recursive:true});
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
 const p=await b.newPage({offline:true,reducedMotion:'reduce',viewport:{width:1366,height:768}}),errors=[];
 p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
 p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(60000);
 const tap=s=>p.click(s),snap=async name=>{await p.mouse.move(1,1);await p.waitForTimeout(220);await p.screenshot({path:path.join(out,name+'.jpg'),quality:96})};
 await p.goto(home+'#desk');await p.waitForFunction(()=>!ocean||ocean.ready);
 await p.evaluate(()=>locateEcho(1));await tap('#more');
 assert.equal(await p.locator('#moreList button').count(),15);
 assert.equal(await p.locator('#moreList button:visible').count(),4);
 await snap('menu16');
 for (const [i,id] of ['#trial','#newSet','#feature'].entries()){
  await p.locator('#moreList summary').nth(i).click();
  assert(await p.isVisible(id));
  assert.equal(await p.locator('#moreList details[open]').count(),1)
 }
 await p.keyboard.press('Escape');assert(await p.isVisible('#moreList'));
 await p.keyboard.press('Escape');assert(!await p.isVisible('#moreList'));
 const down=p.waitForEvent('download');await tap('#saveRead');assert((await down).suggestedFilename().endsWith('.csv'));
 await tap('#timeTab');await tap('#joinTab');
 for(const [width,height] of [[920,980],[810,980],[768,1024],[538,728],[390,844],[320,700]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(260);await p.evaluate(()=>window.scrollTo(0,0));
   await p.waitForSelector('#joint16');await snap('linked'+width);
   const result=await p.evaluate(()=>['joint16','station','timePanel','params'].map(id=>{
     const b=$(id),r=b.getBoundingClientRect();return [id,Math.round(r.top),Math.round(r.bottom),b.scrollWidth-b.clientWidth]
   }));
   console.log(width,result);
   assert(result[2][2]<=height+1&&result.slice(0,3).every(r=>r[3]<3));
   assert((await p.textContent('#range16')).includes('720.00 m'));
 }
 await p.focus('#width16');await p.keyboard.press('ArrowLeft');
 assert.deepEqual(await p.evaluate(()=>[$('width16').value,$('widthMs').value,$('read16').textContent,frame.tx.length]),['11','11','11 ms',132]);
 await tap('#range16');assert(await p.evaluate(()=>clock===.96&&paused));
 await tap('#params16');await p.waitForFunction(()=>window.scrollY>140);await snap('linkedSettings');
 await tap('#params16');await p.waitForFunction(()=>window.scrollY===0);
 await p.setViewportSize({width:1536,height:864});await p.waitForTimeout(220);
 for(const [width,height] of [[1280,720],[1366,768],[1536,864]]){
   await p.setViewportSize({width,height}); await snap('one'+width);
   assert(await p.isVisible('#joint16')&&!await p.isVisible('#outcome'));
   assert(await p.evaluate(()=>!$('params').clientWidth&&$('timePanel').getBoundingClientRect().bottom<=innerHeight+1&&$('timePanel').clientHeight>$('station').clientHeight));
   await tap('#params16');assert(await p.isVisible('#outcome'));
   await tap('#params16');assert(!await p.isVisible('#params'));
 }
 await tap('#freqTab');await snap('jointSpectrum18');await tap('#timeTab');
 await tap('#guide');await tap('#nav16');
 assert.equal(await p.locator('#catalog16 button').count(),14);
 await snap('catalog16');await p.keyboard.press('Escape');assert(await p.isVisible('#nav16'));assert(!await p.isVisible('#catalog16'));
 await tap('#nav16');await tap('[data-path="seam"]');assert(!await p.isVisible('#catalog16'));
 await tap('#nav16');assert.equal(await p.locator('#labtrail [aria-current=page]').getAttribute('data-path'),'seam');await p.keyboard.press('Escape');
 await tap('[data-jump9="2"]');await tap('[data-step10="6"]');
 await snap('fold16');await tap('#export16');await snap('files16');
 const item='[data-file16="test16Csv"]';
 const [file]=await Promise.all([p.waitForEvent('download'),tap(item)]);assert(file.suggestedFilename().endsWith('.csv'));
 await p.keyboard.press('Escape');assert(!await p.isVisible('#dlg'));
 // Queue a stale close event and replace the old lesson before it fires.
 await p.setViewportSize({width:390,height:844});
 await p.evaluate(()=>{course(0);$('dlg').close();course(0)});
 await p.waitForTimeout(130);
 for(const key of ['mask','blank','rules','aliasing','sweep','ruler','seam']){
   await tap('#nav16');await tap('#labtrail [data-path="'+key+'"]');
   assert(!await p.isVisible('#catalog16'));assert.equal(await p.getAttribute('#ctrlBody','data-experiment'),key)
 }
 await tap('#ctrlPredict');await tap('[data-answer="1"]');
 await p.keyboard.press('Escape');await p.waitForFunction(()=>!$('dlg').classList.contains('course'));
 assert.deepEqual(errors,[]);console.log('Linked view, experiment directory and CSV export OK')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
