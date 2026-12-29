// node lab15-test.cjs [offline HTML] [output directory]
const {chromium}=require('playwright-core'),fs=require('fs'),url=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V16.0-2K离线演示.html')).href;
 const dir=path.resolve(process.argv[3]||'qa');
 fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
   const p=await b.newPage({viewport:{width:1440,height:900},offline:true,reducedMotion:'reduce'}),errors=[];
   await p.addInitScript(()=>{const orig=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...r){return /webgl/.test(t)?null:orig.call(this,t,...r)}});
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(20000);
   const visit=async route=>{await p.goto('about:blank');await p.goto(file+'#'+route);await p.waitForSelector('#dlg[open]')};
   const shot=async name=>{await p.mouse.move(2,2);await p.waitForTimeout(90);await p.locator('#dlg').screenshot({path:path.join(dir,name+'.jpg'),quality:95})};
   const save=async (id,n)=>{
     if(await p.isHidden(id)&&await p.isVisible('#export16')){await p.click('#export16');id='[data-file16="'+id.slice(1)+'"]'}
     const [d]=await Promise.all([p.waitForEvent('download'),p.click(id)]);
     const name=d.suggestedFilename(),dest=path.join(dir,name);await d.saveAs(dest);
     assert.equal(fs.readFileSync(dest,'utf8').trim().split(/\r?\n/).length,n+1);
     console.log(name,n)
   };
   await visit('phase');
   for(let n=64;n<=68;n++){
     assert(await p.evaluate(n=>phase15(n/16),n));
     assert((await p.innerText('#thStats')).includes((n-64)*45+'°'));
     if(n===66)await shot('phase15')
   }
   assert(!(await p.evaluate(()=>phase15(4.01))));
   await visit('quad');if(await p.isVisible('#ctrlPrompt'))await p.click('[data-answer="2"]');
   await p.click('#wall13');await p.click('#qLock');await p.locator('#qSlider').fill('6.57');
   assert.match(await p.innerText('#qRead'),/误报 3/);await shot('qBands15');
   await p.click('[data-gap11="1"]');assert.match(await p.innerText('#qRead'),/23 → 5/);await shot('qFive15');
   await visit('seam');if(await p.isVisible('#ctrlPrompt'))await p.click('#ctrlPredict');
   await p.click('[data-jump9="2"]');
   await save('#residual15',113);
   await p.click('#wall13');
   for (const [id,expected] of [[2,/0\.23190/],[4,/＜10⁻¹⁰/],[3,/＜10⁻¹⁰/]]){
     await p.click('[data-step10="'+id+'"]');
     assert.match(await p.innerText('#rsMetrics'),expected);
     await shot('tail15-'+await p.inputValue('#rsPad'))
   }
   await visit('holdout');
   for (const [sig,mode,score] of [[.4,'auto',46],[.7,'auto',5],[.7,'fixed',45]]){
     assert(await p.evaluate(a=>holdout15(...a),[sig,mode]));
     assert.equal((await p.innerText('#pTable button[aria-pressed=true] b')).trim(),String(score));
   }
   await p.click('#score15');
   for (const [index,value] of [[0,/45 \/ 48.*25.*16 \/ 24/s],[1,/45 \/ 48.*25.*16 \/ 24/s],[2,/39 \/ 48.*31.*12 \/ 24/s]]){
     await p.click('[data-tol15="'+index+'"]');
     assert.match(await p.innerText('#count15'),value);
     await shot('score15-'+index)
   }
   await save('#saveScore15',72);
   for (const width of [390,320,1024]){
     await p.setViewportSize({width,height:768});
     assert(await p.evaluate(()=>$('dlg').scrollWidth<=$('dlg').clientWidth+2));
   }
   await p.click('#returnPolicy15');
   assert(await p.evaluate(()=>holdout15(.7,'blank')));
   assert.match(await p.innerText('#pResult11'),/Cargo41.*同位|Cargo41.*相同 25/);
   assert.deepEqual(errors,[]);console.log('PASS · playback state, gate controls, scoring and waveform residuals')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

