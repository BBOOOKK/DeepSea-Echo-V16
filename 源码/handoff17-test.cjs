// Exercise real offline iframes. Separate startup from the cost of taking
// control after the film has already prepared a cue.
const {chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const path=require('path'),fs=require('fs'),assert=require('assert/strict');
(async()=>{
 const root=path.resolve(process.argv[2]||'..'),dir=path.resolve(process.argv[3]||'qa/handoff17');
 fs.mkdirSync(dir,{recursive:true});
 const entry=pathToFileURL(path.join(root,'深海回响-V18.0-课堂播放.html')).href;
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const ctx=await b.newContext({viewport:{width:1366,height:768},offline:true}),errors=[];
  ctx.on('request',r=>{if(/^https?:/i.test(r.url()))errors.push(r.url())});
  const p=await ctx.newPage();p.setDefaultTimeout(28000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  const capture=async name=>{
    await p.waitForTimeout(310);
    await p.screenshot({path:path.join(dir,name+'.jpg'),quality:94})
  };
  async function seek(f,warm=true){
    await p.goto(entry+'#at-'+f);
    await p.waitForFunction(f=>!v.seeking&&v.readyState>=2&&v.paused&&!$('atPause').hidden&&frameNo()===f,f);
    if(warm)await p.waitForFunction(f=>spare17?.dataset.ready==='1'&&spare17.dataset.ticket===ticket17(f)&&!document.activeElement.matches('iframe'),f)
  }
  async function enter(){
    const start=performance.now();await p.keyboard.press('e');
    await p.waitForFunction(()=>!$('dock').hidden&&!$('dock').classList.contains('wait17')&&$('live15').textContent!=='正在重算…');
    const elapsed=Math.round(performance.now()-start);
    const lab=p.frameLocator('#dock iframe:not([hidden])');
    assert.equal(await p.locator('#dock iframe:not([hidden])').count(),1);
    return {lab,elapsed}
  }
  async function back(f){
    await p.keyboard.press('r');await p.waitForSelector('#dock',{state:'hidden'});
    assert(await p.evaluate(f=>frameNo()===f&&v.paused&&document.activeElement.id==='screen',f))
  }
  const ms=[];
  for(let round=0;round<3;round++)for(const f of [6450,9522,13260]){
    const st=performance.now();await seek(f);const startup=Math.round(performance.now()-st);
    const {lab,elapsed}=await enter();ms.push(elapsed);
    if(f===6450){
      assert.equal(await lab.locator('#qSlider').inputValue(),'6.57');
      assert(await lab.locator('#challenge16').isVisible());
      if(!round){
        const slide=lab.locator('#qSlider');
        await slide.fill('3.99');assert.match(await lab.locator('#qRead').innerText(),/命中 2 \/ 2/);
        await slide.press('ArrowRight');assert.equal(await slide.inputValue(),'4');assert.match(await lab.locator('#qRead').innerText(),/命中 0 \/ 2/);
        await capture('间隔边界17')
      }
    }else if(f===9522){
      assert.equal(await lab.locator('#crossCursor').inputValue(),'8082');
      assert.match(await p.innerText('#live15'),/-0.0165/);
      if(!round)await capture('积分游标17')
    }else{
      assert.equal(await lab.locator('#rsPad').inputValue(),'8266');
      assert(await lab.locator('#phase16').isVisible());
      if(!round)await capture('补零投影17')
    }
    await back(f);console.log('PASS',f,'准备含定位',startup,'ms，按 E 至页面读数就绪',elapsed,'ms')
  }
  console.log('1366 × 768，Chrome 断网，预载后 E 至读数状态更新，中位',ms.sort((a,b)=>a-b)[4],'ms，范围',ms[0],ms[8]);
  for(const [f,w,g] of [[7439,12,4],[7440,12,9.84],[7560,12,9.84],[7589,12,9.84],[7590,4,9.84],[7871,4,9.84],[7872,4,3.28],[17400,12,9.84],[17592,4,9.84],[17736,4,3.28]]){
    const a=await p.evaluate(f=>take14(f),f);
    assert.equal(a.text.startsWith(w+' ms · 间隔 '+g.toFixed(2)+' ms'),true,JSON.stringify([a,f]))
  }
  for(const [f,sel,val] of [[7260,'#qSlider','3.99'],[7290,'#qSlider','4'],[7560,'#gateWidth','12'],[7590,'#gateWidth','4'],[7872,'#gateLimit','3.28'],[13373,'#phase16','false'],[13374,'#phase16','true'],[13494,'#rsPad','8303'],[13578,'#rsPad','8304']]){
    await seek(f,false);const {lab}=await enter(),target=lab.locator(sel);
    const value=sel==='#challenge16'?await target.getAttribute('aria-expanded'):sel==='#phase16'?await target.getAttribute('aria-pressed'):await target.inputValue();
    assert.equal(value,val,'frame '+f);if(f===13374)await capture('初相接手17');
    if(f===7560||f===7590||f===7872){assert.equal(await lab.locator('#gateLimit').inputValue(),f===7872?'3.28':'9.84');await capture('控制变量'+f)}
    await back(f);console.log('PASS',f,sel,val)
  }
  await seek(14478);let {lab}=await enter();
  assert.equal(await lab.locator('[data-echo=paired]').count(),2);
  assert.match(await lab.locator('#paired17').innerText(),/120\.25 m/);
  await capture('同位峰接手17');await back(14478);
  await seek(16140);({lab}=await enter());
  assert.equal(await lab.locator('#figView circle[data-ping]').count(),2);
  await capture('中位数溯源17');
  for(const ping of [8,9]){
    await lab.locator('#figInfo [data-ping="'+ping+'"]').click();
    assert.equal(await lab.locator('#vslide').inputValue(),String(ping-1));
    await lab.locator('#vclose').click()
  }
  await back(16140);
  assert.equal(ctx.pages().length,1);assert.deepEqual(errors,[]);
  console.log('PASS Cargo41 120.25 m，NOAA 第 8、9 次发射，零外部请求')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
