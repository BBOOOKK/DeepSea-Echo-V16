// node desk-test.cjs [index.html] [output directory]
const {chromium}=require('playwright-core'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),url=require('node:url');
const file=path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html');
const out=path.resolve(process.argv[3]||'qa/desk');
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  for(const fallback of [false,true]){
   const p=await browser.newPage({viewport:{width:1440,height:900},offline:true});
   p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(60000);
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   if(fallback)await p.addInitScript(()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(name,...args){return /webgl/.test(name)?null:get.call(this,name,...args)}
   });
   const click=s=>p.click(s),slot=(action,i)=>click('#snapshotRows [data-action="'+action+'"][data-slot="'+i+'"]');
   const snap=async name=>{
    await p.mouse.move(0,0);await p.waitForTimeout(135);
    await p.screenshot({path:path.join(out,(fallback?'section-':'')+name+'.jpg'),quality:95,fullPage:true})
   };
   await p.goto(url.pathToFileURL(file).href+'#desk');
   await p.waitForFunction(skip=>skip?cameraView===2&&ocean===null:ocean?.ready&&ocean.level===2,fallback);
   if(!fallback){
    await click('#quality');await click('#levels button:nth-child(4)');
    assert.equal(await p.evaluate(()=>ocean.level),3);
    await snap('cinematic');
    await click('#levels button:nth-child(3)');await click('#quality')
   }
   await click('#compare');assert.deepEqual(await p.evaluate(()=>[frame.hits[0].d,frame.truth.filter(t=>t.hit).length,unresolvedTie(),$('results').textContent.includes('4.5 m　1/2')]),[502,0,true,true]);await snap('criteria13');await click('#snapshot');await slot('save',1);await click('#closeSnapshots');
   await click('#quickWidth [data-width="4"]');await click('#snapshot');await slot('save',2);await slot('overlay',1);
   assert(await p.evaluate(()=>reference.tx.length===144&&frame.tx.length===48&&frame.hits.length===2&&transmitSpan()===16&&plotSpan===30));
   await snap('overlay4');
   await click('#freqTab');await snap('overlayFFT');
   const box=await p.locator('#wave').boundingBox();
   await p.mouse.click(box.x+.70*box.width,box.y+.6*box.height);await p.mouse.move(1,1);
   assert(await p.evaluate(()=>Number.isInteger(lockedBin)&&$('cursorValue').textContent.includes('幅度')));
   await p.mouse.click(box.x+.18*box.width,box.y+.53*box.height);await p.mouse.move(1,1);
   const sample=await p.evaluate(()=>Math.round(clock*F));
   assert(await p.evaluate(s=>s===fftCenter&&s-384===fftInfo.from&&lockedBin===null,sample));
   await click('#timeTab');
   assert(await p.evaluate(s=>s===Math.round(clock*F)&&$('cursorValue').textContent.includes((s/12).toFixed(2)),sample));
   await click('#snapshot');await slot('save',3);await snap('snapshots');await slot('load',1);
   assert(await p.evaluate(()=>!reference&&paused&&frame.hits.length===1&&frame.hits[0].d===502));
   await p.reload();await click('#snapshot');await slot('load',3);
   assert(await p.evaluate(s=>paused&&s===Math.round(clock*F)&&frame.hits.length===2,sample));
   await click('#snapshot');await slot('load',2);await click('#present');
   assert(await p.evaluate(()=>isPresenting()&&$('lessonValue').textContent==='保留 2 个峰'&&$('lessonEquation').textContent.includes('5.33 ms')&&$('lessonSummary').textContent.includes('3.28')));
   for(const [width,height] of [[2560,1440],[1440,900],[1280,720],[1024,768],[960,630],[810,980],[390,844],[320,768]]){
    await p.setViewportSize({width,height});await p.waitForTimeout(135);
    const metrics=await p.evaluate(()=>{
     return {w:document.body.scrollWidth,h:Math.round(document.querySelector('article').getBoundingClientRect().bottom),wave:$('wave').clientWidth,
      hint:$('waveHint').clientWidth,extra:[...document.querySelectorAll('section,.bar,.sceneBar,.hud,#settings,.actions,.read,#arrivals,#quickWidth,header,nav,#experiments button,#readoutBar')].filter(e=>e.scrollWidth>e.clientWidth+3||e.scrollHeight>e.clientHeight+3).map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])}
    });
    assert(metrics.w<=width&&metrics.hint>0&&metrics.wave>0&&metrics.extra.length===0,JSON.stringify(metrics));
    if(width>=1024)assert(metrics.h<=height,JSON.stringify(metrics));
    if([1440,1024].includes(width))await snap('class'+width)
   }
   await p.setViewportSize({width:1440,height:900});
   await p.keyboard.press('p');await click('#reset');
   for(let i=5;i<=7;i++){
    await click('#guide');await click('#nav16');await click('#ctabs button:nth-child('+i+')');await p.waitForSelector('#dlg[open] .theory');
    assert(await p.evaluate(i=>$('ctabs').children[i-1].classList.contains('chosen'),i));
    await p.keyboard.press('Escape')
   }
   await click('#compare');
   await click('#present');
   for(const [i,button,count,gate] of [[1,'[data-width="12"]',1,9.84],[2,'#holdGate',1,9.84],[3,'[data-width="4"]',2,3.28]]){
    await click('#quickWidth '+button);
    assert.deepEqual(await p.evaluate(()=>[frame.hits.length,gateRatio(config())*config().widthMs]),[count,gate]);
    assert(await p.evaluate(([n,i])=>$('lessonValue').textContent==='保留 '+n+' 个峰'&&(i===2?screenedPeak?.i===8064&&$('gateWhy').textContent.includes('5.33 ms < 9.84 ms'):screenedPeak===null),[count,i]));
    await snap('step'+i);
    await click('#more');await click('#bookLog');await slot('save',i);await click('#closeSnapshots')
   }
   await click('#more');await click('#bookLog');
   const [report]=await Promise.all([p.waitForEvent('download'),click('#reportExport')]);
   const saved=path.join(out,(fallback?'section-':'')+'report.html');
   await report.saveAs(saved);
   const html=fs.readFileSync(saved,'utf8');
   assert.equal((html.match(/<article>/g)||[]).length,3);
   assert.equal((html.match(/保留 1</g)||[]).length,2);
   assert(!html.includes('<script'));
   await click('#sequencePlay');
   await p.waitForFunction(()=>!$('endSequence').hidden&&config().widthMs===12);
   await p.waitForFunction(()=>fixedGate&&frame.hits.length===1);
   await snap('replay');
   await p.waitForFunction(()=>!fixedGate&&frame.hits.length===2);
   // Verify natural completion and manual stop independently. On a busy
   // projector the third slot can finish while a screenshot is saved.
   await p.waitForFunction(()=>$('endSequence').hidden&&paused&&frame.hits.length===2);
   await click('#more');await click('#bookLog');await click('#sequencePlay');
   await p.waitForFunction(()=>!$('endSequence').hidden&&config().widthMs===12);
   await click('#endSequence');
   assert(await p.evaluate(()=>$('endSequence').hidden&&paused));
   await click('#sampleInfo');await p.waitForSelector('#quadPanel');await snap('step4');await p.keyboard.press('Escape');
   await click('#research');await click('#reset');await click('#sampleInfo');
   await click('#results tr:nth-child(3)');
   assert(await p.evaluate(()=>isPresenting()&&$('lessonValue').textContent==='720.00 m'&&$('lessonEquation').textContent.includes('0.960')));
   await snap('formula');
   await click('#research');await click('#seaTab');await click('#focus');
   assert(await p.evaluate(()=>document.body.classList.contains('focus')));
   await snap('immersiveRail');
   await p.keyboard.press('Escape');
   assert(await p.evaluate(()=>!document.body.classList.contains('focus')));
   await snap('research');
   await p.goto(url.pathToFileURL(saved).href);
   assert.equal(await p.locator('article svg').count(),3);
   assert.equal(await p.locator('article:nth-of-type(3) svg circle').count(),2);
   await snap('report');
   assert.deepEqual(errors,[]);await p.close();
   console.log(fallback?'2D':'WebGL','snapshot replay & HTML report, 1–1–2 peaks, linked formula, aligned overlay, spectrum cursor, 8 classroom sizes and 3 extra lab routes passed')
  }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
