// Run after player.cjs. Compare the movie's red 502 m marker against the
// live canvas. Keep input-to-paint separate from preparation latency.
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),assert=require('assert/strict'),{pathToFileURL}=require('url');
const source=path.resolve(process.argv[2]||'..'),out=path.resolve(process.argv[3]||'qa/handoff18');
const preview=process.argv.includes('--preview');
const file=pathToFileURL(path.join(source,'深海回响-V18.0-课堂播放.html')).href;
fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:1366,height:768},offline:true,reducedMotion:'no-preference'});
  const errors=[],timings=[],boundaries=[],report={preview,timings,boundaries};
  ctx.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const p=await ctx.newPage();
  p.setDefaultTimeout(35000);
  p.on('pageerror',e=>{errors.push(e.message);console.error(e.message)});
  await p.addInitScript(()=>{
    if(parent!==window)return;
    addEventListener('keydown',e=>{
     if(e.code!=='KeyE')return;
     window.run18={start:performance.now(),warm:!!spare17?.dataset.ready&&spare17.dataset.ticket===ticket17(frameNo())};
     const note=new MutationObserver(()=>{
       if(dock.hidden||dock.classList.contains('wait17'))return;
       note.disconnect();run18.ready=performance.now()
     });
     note.observe(dock,{attributes:true,attributeFilter:['class']})
    },true);
    addEventListener('animationend',e=>{if(e.animationName==='handover17')run18.end=performance.now()},true)
  });
  async function seek(f,warm=false){
    const start=performance.now();
    await p.goto(file+'#at-'+f);
    await p.waitForFunction(f=>!v.seeking&&v.readyState>=2&&v.paused&&!$('atPause').hidden&&frameNo()===f,f);
    if(warm)await p.waitForFunction(f=>spare17?.dataset.ready==='1'&&spare17.dataset.ticket===ticket17(f)&&document.activeElement!==spare17,f);
    return Math.round(performance.now()-start)
  }
  async function press(f){
    await p.keyboard.press('e');
    await p.waitForFunction(f=>!dock.hidden&&window.run18?.ready&&run18.end>run18.start&&frameNo()===f,f);
    const data=await p.evaluate(()=>({warm:run18.warm,readyMs:Math.round(run18.ready-run18.start),transitionEndMs:Math.round(run18.end-run18.start),read:$('info15').innerText,live:$('live15').innerText}));
    assert.equal(await p.locator('#dock iframe:not([hidden])').count(),1);
    const lab=p.frameLocator('#dock iframe:not([hidden])');
    return {data,lab}
  }
  async function back(f){
    await p.keyboard.press('r');
    await p.waitForFunction(f=>v.paused&&dock.hidden&&frameNo()===f&&document.activeElement.id==='screen',f)
  }
  async function peak(label){
    await p.mouse.move(6,8);
    const bytes=await p.screenshot({path:path.join(out,label+'.png')});
    const xy=await p.evaluate(async b=>{
      const img=new Image();img.src='data:image/png;base64,'+b;await img.decode();
      const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
      canvas.width=img.width;canvas.height=img.height;c.drawImage(img,0,0);
      const region=c.getImageData(665,181,82,103).data;
      let sx=0,sy=0,n=0;
      for(let j=0;j<region.length;j+=4)if(region[j]>145&&region[j]>region[j+1]+46&&region[j]>region[j+2]+34){
         sx+=665+(j/4)%82;sy+=181+Math.floor((j/4)/82);n++
      }
      return {x:+(sx/n).toFixed(2),y:+(sy/n).toFixed(2),pixels:n}
    },bytes.toString('base64'));
    assert(xy.pixels>=12,'未找到红色 502 m 峰 '+JSON.stringify(xy));
    return xy
  }
  for(const prepared of [false,true])for(const f of [6450,9522,13260]){
    const prepareMs=await seek(f,prepared);
    const before=prepared&&f===6450?await peak('筛峰暂停18'):null;
    const {lab,data}=await press(f);
    timings.push({frame:f,prepareMs,...data});
    console.log('Timing',timings.at(-1));
    if(prepared)assert(data.warm);
    const sel=f===6450?'#qSlider':f===9522?'#crossCursor':'#rsPad';
    assert.equal(await lab.locator(sel).inputValue(),f===6450?'6.57':f===9522?'8082':'8266');
    if(before){
      const after=await peak('筛峰接手18');
      const delta=+Math.hypot(before.x-after.x,before.y-after.y).toFixed(2);
      report.marker={before,after,delta};
      console.log('Marker',report.marker);
      if(!preview)assert(delta<=2.5,'峰标与成片相差超过 2.5 px');
      await p.click('#fit18');assert.equal(await p.locator('#dock.matched18').count(),0);
      await lab.locator('#qSlider').fill('3.99');
      await p.click('#fit18');assert.equal(await p.locator('#dock.matched18').count(),1);
      assert.equal(await lab.locator('#qSlider').inputValue(),'3.99')
    }
    await back(f)
  }
  // All neighboring frames, including ±60 at each boundary. Check both
  // the chapter key and the actual route, not just the click metadata.
  for(const [at,prev,next] of [[98,'gates:pulse','quad:gap'],[114,'quad:gap','quad:gap'],[211,'split:split','seam:pad'],[228,'seam:pad','holdout:auto']]){
    const checks=await p.evaluate(f=>Array.from({length:121},(_,i)=>{
       const n=f-60+i,u=new URL(ticket17(n),location.href);
       return [n,shots[find(n/fps)].k,u.hash.slice(1)+':'+u.searchParams.get('show'),take14(n)?.value,take14(n)?.phi]
    }),at*60);
    const keys=({98:[24,35],114:[35,27],211:[37,48],228:[48,41]})[at];
    for(const [f,key,route,n,phi] of checks){
      const pass=f>=at*60;assert.equal(key,keys[+pass],f+' key');assert.equal(route,pass?next:prev,f+' route');
      if(route==='seam:pad'){assert.equal(n,at===211?8192:8304);assert.equal(phi,at===211?0:45)}
      if(route==='quad:gap')assert.equal(n,at===98?9.84:3.28)
    }
    for(const d of [-1,0]){
      const f=at*60+d;await seek(f);
      const {data,lab}=await press(f);
      const name=d<0?prev:next;
      const actual=await p.evaluate(()=>{const u=new URL(dockFrame.dataset.ticket,location.href);return u.hash.slice(1)+':'+u.searchParams.get('show')});
      assert.equal(actual,name);
      const [sel,val]=({
        'gates:pulse':['#gateWidth','12'],'quad:gap':['#qSlider',at===98?'9.84':'3.28'],
        'split:split':['[data-case12="3"]',null],'seam:pad':['#rsPad',at===211?'8192':'8304'],
        'holdout:auto':['#pExplain',null]})[name];
      const ctl=lab.locator(sel);await ctl.waitFor({state:'visible'});
      if(val)assert.equal(await ctl.inputValue(),val);
      if(name==='split:split')assert.equal(await ctl.getAttribute('aria-pressed'),'true');
      if(name==='seam:pad')assert.equal(await ctl.getAttribute('data-phase'),at===211?'0':'45');
      boundaries.push({frame:f,route:name,...data});
      if(at>=211)await p.screenshot({path:path.join(out,'实操边界'+f+'.jpg'),quality:94});
      await back(f)
    }
    console.log('PASS',at,'s ±60 frames, E and R on both sides')
  }
  assert.deepEqual(errors,[]);assert.equal(ctx.pages().length,1);
  fs.writeFileSync(path.join(out,'handoff18.json'),JSON.stringify(report,null,2));
  console.log('PASS 484 boundary checks and 14 actual E/R interactions, offline')
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
