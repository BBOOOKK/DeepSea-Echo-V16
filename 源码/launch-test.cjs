const fs=require('fs'),path=require('path'),url=require('url'),assert=require('assert/strict'),{chromium}=require('playwright-core');
(async()=>{
const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
try{
 const [entry='../深海回响-V17.0-2K离线演示.html',out='qa',mode='full']=process.argv.slice(2);
 const src=url.pathToFileURL(path.resolve(entry)).href;
 fs.mkdirSync(out,{recursive:true});
 for(const [width,height] of [[1920,1080],[390,844],[320,700],[1366,768],[1024,768],[768,1024]]){
  let p=await b.newPage({viewport:{width,height},offline:true,reducedMotion:'reduce'}),errors=[];
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,300))});p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  p.setDefaultTimeout(14500);p.setDefaultNavigationTimeout(60000);
  await p.goto(src);await p.waitForSelector('#launch[open]');await p.waitForFunction(()=>Array.from(document.querySelectorAll('#launch img')).every(s=>s.naturalWidth>0));
  const shot=async label=>p.screenshot({path:path.join(out,label+width+'.jpg'),quality:96});
  const check=async()=>assert(await p.evaluate(()=>$('launch').scrollWidth<=$('launch').clientWidth+1));
  await check();await shot('welcome');
  if(width===1920){
    await p.click('#openingQuestion');await p.waitForSelector('#ctrlPrompt');await p.keyboard.press('Escape');
    await p.click('.brand');await p.click('#labIndex');
    for(const [i,key] of ['transfer','cross','split'].entries()){
      await p.locator('.testEntry').nth(i).focus();
      await p.locator('#labSpecimen').focus();await p.keyboard.press('End');
      const end=await p.locator('#measure12').textContent();await p.keyboard.press('ArrowLeft');
      assert.notEqual(await p.locator('#measure12').textContent(),end);
      assert.equal(await p.getAttribute('#labSpecimen','data-test'),String(i));await p.click('#direct12');await p.waitForSelector('#proof12[data-test="'+key+'"]');
      await shot('evidence-'+key);await p.keyboard.press('Escape');
      await p.click('.brand');await p.click('#labIndex')
    }
    await p.click('#backCover')
  }
  assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('.routes button')).map(b=>b.id)),['playJourney','labIndex','depart']);
  assert(decodeURI(await p.getAttribute('#lectureLink','href')).endsWith('深海回响-V17.0-课堂播放.html'));
  assert(await p.evaluate(()=>document.querySelector('#launch').scrollHeight<=innerHeight+1),'vertical overflow '+width);
  await p.click('.trip button:nth-child(1)');
  if(width===1920||width===390)await shot('classroom');
  await p.click('.trip button:nth-child(2)');
  if(width===1920||width===390)await shot('gate');
  if(width===1920&&mode!=='--no-media'){
    await p.click('#lectureLink');
    const stage=p.frameLocator('#launch iframe');
    await stage.locator('#drawer').waitFor({state:'visible'});
    await stage.locator('#hide').click();
    await stage.locator('#full').click();
    await p.waitForFunction(()=>document.fullscreenElement?.classList.contains('screening'));
    await stage.locator('#full').click();await p.waitForFunction(()=>!document.fullscreenElement);
    await stage.locator('#backTrip').click();await p.waitForSelector('#playJourney');
    await p.click('#playJourney');
    const film=p.frameLocator('#launch iframe');
    await film.locator('#film').waitFor({state:'visible'});
    await p.waitForTimeout(400);
    if(await film.locator('#cover').isVisible())await film.locator('#cover').click();
    await p.frames().find(f=>f.url().endsWith('#show')).waitForFunction(()=>v.currentTime>.2,null,{timeout:45000});
    const meta=await film.locator('#film').evaluate(v=>[v.videoWidth,v.videoHeight,!v.muted,v.volume>0,['深海回响-V17.0-五分钟宣传片-2K60.mp4','-V17.0-.-2K60.mp4'].some(name=>decodeURI(v.src).endsWith('/'+name)),v.duration]);
    assert.deepEqual(meta,[2560,1440,true,true,true,300]);console.log('Media',meta);
    await p.mouse.move(0,0);await p.waitForTimeout(2050);await shot('movie');
    await film.locator('#film').click();await film.locator('#backTrip').click();await p.waitForFunction(()=>!document.fullscreenElement&&!document.querySelector('#launch iframe').parentElement.offsetWidth)
  }
  await p.click('#labIndex');await check();await shot('hub');
  if(width===1920){
    for(const [i,at] of [5280,8160,10620].entries()){
      const item=p.locator('.testEntry').nth(i);await item.focus();
      assert.equal(await p.locator('#labSpecimen .curve').count(),i===1?2:1);
      const link=await p.locator('.labClip').nth(i).getAttribute('href');assert(link.endsWith('#at-'+at),link);
      if(mode==='full'){
        const [q]=await Promise.all([p.waitForEvent('framenavigated',{predicate:f=>f.url().endsWith('#at-'+at)}),p.locator('.labClip').nth(i).click()]);
        assert.equal(p.context().pages().length,1);await q.waitForLoadState();
        await q.waitForFunction(n=>!v.seeking&&v.readyState>=2&&v.paused&&frameNo()===n&&v.duration===300,at);
        assert.equal(await q.evaluate(()=>shots[selected].route),['gates','phase','dual'][i]);
        await q.click('#backTrip');await p.waitForSelector('.labClip');
      }
      if(i===1)await shot('previewPhase');
      if(i===2)await shot('previewTail')
    }
  }
  await p.click('.testEntry');await p.waitForSelector('#ctrlPrompt');assert(!await p.isVisible('#ctrlBody'));await p.keyboard.press('Escape');
  await p.click('#more');await p.click('#backStart');await p.click('#depart');
  await p.click('#timeTab');await p.evaluate(()=>locateEcho(0));await p.click('#pinTime');await p.evaluate(()=>locateEcho(1));
  assert.match(await p.textContent('#drValue'),/493.33 ms.+370.000 m/);
  if(width===1920||width===390)await shot('rulerDesk');
  await p.click('#freqTab');assert(!await p.isVisible('#rulerLine'));assert.deepEqual(errors,[]);console.log(width,'PASS');await p.close()
 }
}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
