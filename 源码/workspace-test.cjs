const {chromium}=require('playwright-core'),fs=require('fs'),url=require('url'),path=require('path'),assert=require('node:assert/strict');
(async()=>{
 const file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 const out=path.resolve(process.argv[3]||'qa');fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
   for(const [width,height] of [[1920,1080],[1366,768],[390,844],[320,705]]){
     const p=await b.newPage({viewport:{width,height},offline:true}),errors=[];
     p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
     p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(14000);p.setDefaultNavigationTimeout(60000);
     const tap=x=>p.click('#'+x),esc=()=>p.keyboard.press('Escape');
     const menuItem=async id=>{
       await tap('more');
       if(!await p.isVisible('#'+id)) await p.locator('#moreList details:has(#'+id+') summary').click();
       await tap(id);
     };
     const checked=async()=>{assert(await p.evaluate(()=>$('dlg').clientWidth+2>=$('dlg').scrollWidth));assert.deepEqual(errors,[])};
     const shot=async name=>{if(width===1920||width===390)await p.locator('#dlg').screenshot({path:path.join(out,name+width+'.png')})};
     const down=async id=>{const [d]=await Promise.all([p.waitForEvent('download'),tap(id)]);return d};
     await p.goto(file+'#desk');
     await p.evaluate(()=>locateEcho(1));assert.match(await p.innerText('#traceBadge'),/720.00/);
     if(width===1920)await p.screenshot({path:path.join(out,'station.jpg'),quality:96});
     await menuItem('newSet');
     assert.match(await p.innerText('#testStats'),/46 \/ 48/);assert.equal(await p.locator('#testcells button').count(),24);
     await checked();await shot('holdout');
     for(const [i,n] of [48,46,5].entries()){
       await p.locator('#sigmas button').nth(i).click();
       assert((await p.innerText('#testStats')).includes(n+' / 48'));
     }
     await p.locator('#pingBars button').last().click();assert.match(await p.innerText('#onePing'),/64/);
     if(width===1920)for(const id of ['dlNoise','dlRaw']){
       const d=await down(id),name=d.suggestedFilename();assert(['留出船噪.csv','留出测线.csv'].includes(name));
       await d.saveAs(path.join(out,name));assert(fs.readFileSync(path.join(out,name)).equals(fs.readFileSync('../实验记录/'+name)))
     }
     await tap('seePolicy');await checked();await p.locator('#pTable button').nth(1).click();await shot('policies');
     assert.equal(await p.locator('#pTable button').count(),6);
     assert.match(await p.innerText('#pExplain'),/5 → 45/);
     assert.match(await p.innerText('#pExplain'),/0 → 25/);
     if(width===1920){
       const d=await down('csvPolicy'),name=d.suggestedFilename();await d.saveAs(path.join(out,name));
       assert(fs.readFileSync(path.join(out,name)).equals(fs.readFileSync('../实验记录/'+name)))
     }
     await tap('at11');await checked();
     assert.equal(await p.locator('.rail11 .with11').count(),25);assert.equal(await p.locator('.rail11 .without11').count(),25);
     assert.match(await p.innerText('#pResult11'),/峰位相同 25/);await shot('paired');
     if(width===1920){
       const d=await down('pCsv11'),name=d.suggestedFilename();await d.saveAs(path.join(out,name));
       assert(fs.readFileSync(path.join(out,name)).equals(fs.readFileSync('../实验记录/'+name)))
     }
     await tap('pAuto');assert.equal(await p.locator('.rail11 i').count(),0);
     await tap('pReturn');
     await p.click('[data-level="1"]');await p.locator('#pTable button').nth(2).click();
     assert.match(await p.innerText('#pExplain'),/4 → 40/);await tap('toSamples');
     await tap('vback');await tap('vtest');await checked();await esc();
     const fill=async after=>{
       await menuItem('trial');await checked();if(!after)await p.selectOption('#task15','chart');
       for(let j=0;j<9;j++)await p.check('#pilotQuiz input[name=q'+j+'][value="'+(after||j===0?0:1)+'"]');
       if(after)await p.check('#pilotQuiz input[name=rating][value="4"]');
       await p.click('#pilotQuiz button[type=submit]')
     };
     await menuItem('trial');await shot('pilot');await esc();
     await fill(false);await p.click('#pilotForm summary');await tap('lessonStart');await p.waitForSelector('#labtrail',{state:'attached'});
     for(const key of ['mask','blank','rules','aliasing','sweep','ruler','seam']){
       if(await p.isHidden('#labtrail'))await p.click('#nav16');await p.click('#labtrail [data-path='+key+']');assert.equal(await p.getAttribute('#ctrlBody','data-experiment'),key);
     }
     await tap('ctrlPredict');await p.click('[data-answer="1"]');
     await esc();await fill(true);await checked();
     const d=await down('savePilot'),txt=fs.readFileSync(await d.path(),'utf8').split('\r\n');
     assert.equal(txt.length,3);assert.notEqual(txt[1].split(',')[1],txt[2].split(',')[1]);
     assert.equal(txt[1].split(',')[20],'1');assert.equal(txt[2].split(',')[20],'9');assert.equal(txt[2].split(',')[22],'4');await d.delete();
     const choices=await down('saveTrials');
     const trials=fs.readFileSync(await choices.path(),'utf8').split('\r\n');
     assert.equal(trials.length,2);assert.match(trials[1],/seam,/);assert.match(trials[1],/,1$/);await choices.delete();
     await p.click('#apply12 summary');
     for(let i=0;i<3;i++)await p.check('#applyForm12 input[name=a'+i+'][value="'+(i===2?1:0)+'"]');
     await p.click('#applyForm12 button[type=submit]');
     const exam=await down('saveApply12'),rows=fs.readFileSync(await exam.path(),'utf8').split('\r\n');
     assert.equal(rows.length,4);assert.deepEqual(rows.slice(1).map(r=>r.split(',')[3]),['1','1','0']);await exam.delete();
     p.once('dialog',e=>e.accept());await tap('clearPilot');await p.waitForSelector('#pilotQuiz');assert.equal(await p.locator('#pilotQuiz input:checked').count(),0);
     await checked();await p.close();console.log('PASS',width)
   }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
