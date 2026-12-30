// Capture the actual offline interface at every distinct user input. No DOM or readout is replaced.
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url'),{chromium}=require('playwright-core'),assert=require('assert/strict');
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
 const dir='qa/实操18',steps=[],problems=[];
 fs.mkdirSync(dir,{recursive:true});
 const p=await b.newPage({viewport:{width:1536,height:864},deviceScaleFactor:5/3,offline:true,reducedMotion:'reduce'});
 p.on('pageerror',e=>problems.push(e.message));p.on('request',r=>{if(/^https?:/.test(r.url()))problems.push(r.url())});p.setDefaultTimeout(48000);
 const url=pathToFileURL(path.resolve(process.argv[2]||'index.html')).href;
 async function at(t,sel,drag){
    let x=416,y=656,action='open';
    if(sel.startsWith('route ')){
      await p.goto('about:blank');await p.goto(url+'#'+sel.slice(6));await p.waitForSelector('dialog[open]');
      await p.evaluate(()=>document.fonts.ready);
      if(!(await p.isVisible('#ctrlBody')))await p.click('#ctrlPredict');
      if(await p.getAttribute('#wall13','aria-pressed')==='false')await p.click('#wall13');
      await p.click(sel==='route seam'?'[data-jump9="2"]':'#qLock');
      const r=await p.locator(sel==='route seam'?'#rsPad':'#qSlider').boundingBox();
      x=r.x+r.width*(sel==='route seam'?.03:.973);y=r.y+r.height*.5;await p.mouse.move(x,y);
    }else{
      const e=p.locator(sel).first(); await e.waitFor({state:'visible'});await e.scrollIntoViewIfNeeded();
      const r=await e.boundingBox();
      x=r.x+r.width*.5;y=r.y+r.height*.5;
      if(drag!==undefined){
        x=r.x+9+(r.width-18)*drag;action='drag';
        await p.mouse.move(x,y);
        if(drag===.98)await p.mouse.down();
        if(drag===.04)await p.mouse.up();
      }else{
        await p.mouse.move(x,y,{steps:6});await p.mouse.click(x,y);action='click'
      }
    }
    await p.waitForTimeout(action==='open'?320:action==='drag'?0:165);
    const name=String(steps.length).padStart(2,'0')+'.jpg';
    const read=await p.evaluate(()=>[...document.querySelectorAll('#qRead,#ctrlNote,#ctrlFeedback')].filter(a=>a.offsetWidth).map(a=>a.innerText).join(' '));
    assert(x>0&&y>0&&x<=1536&&y<=864);
    const state=await p.evaluate(()=>({gap:document.querySelector('#qSlider')?.value,pad:document.querySelector('#rsPad')?.value,phi:Number(document.querySelector('#rsPad')?.dataset.phase||0)}));
    t=+t.toFixed(7);
    steps.push({t,state,sel,action,x:x/1536,y:y/864,name,read});
    await p.screenshot({path:dir+'/'+name,quality:94,animations:'disabled'});
    console.log(name,t,sel,x,y,read.slice(0,120))
 }
 await at(98,'route quad');
 // The gap moves at 60 Hz. Stay on the five peaks through the last subtitle.
 for(let i=0;i<=540;i++){
   const u=i<372?i/372:(i-372)/168,vel=.11;
   // Preserve speed through the 107.50 s handoff. Zero speed on touch and release.
   const pos=(i<372?0:.5)+.5*u*u*(3-2*u)+vel*(i<372?-6.2*u*u*(1-u):2.8*u*(1-u)*(1-u));
   await at((6078+i)/60,'#qSlider',i===540?.04:.98-.94*pos)
 }
 assert(steps.filter(e=>e.action==='drag').length===541);
 await at(110.5,'[data-gap11="1"]');
 await at(211,'route seam');
 for(const [j,t] of [[0,213.3],[1,215.5],[2,218],[6,221.25]])await at(t,'[data-step10="'+j+'"]');
 await at(222.9,'#phase16');
 await at(224.9,'[data-step10="4"]');
 await at(226.3,'[data-step10="3"]');
 const atTime=t=>steps.findLast(e=>e.t<=t+.00001);
 assert.equal(atTime(99).state.gap,'9.84');assert.equal(atTime(111.7).state.gap,'3.28');
 assert.equal(atTime(107.5).state.gap,'6.57');assert.equal(atTime(223).state.pad,'8302');assert.equal(atTime(221).state.pad,'8266');assert.equal(atTime(226).state.pad,'8303');assert.equal(atTime(227).state.pad,'8304');
 assert.equal(atTime(222.8).state.phi,0);assert.equal(atTime(223.5).state.phi,45);assert.equal(atTime(226).state.phi,45);assert.equal(atTime(227).state.phi,45);assert.deepEqual(problems,[]);
 fs.writeFileSync(dir+'/inputs.json',JSON.stringify(steps,null,2));
 const report=await p.evaluate(()=>{const m=echoGates(),e=echoEvidence('phaseGrid'),q=studyPolicies().groups[5],w=studyWrap(510,[8192,8216,8233,8266,8304]);return [m.map(o=>[o.width,o.limit,o.hits.map(h=>[h.i,h.d,o.score[h.i]]),o.candidates[0]]),e.rows.map(v=>[v.double,v.pass,v.cells.find(a=>a.hits.length===2&&!a.ok)]),q.list.filter(a=>a.fpAt.length).map(z=>[z.fpAt,z.blankAt]),w.cases.map(a=>[a.test.peaks,a.wrap]),Object.keys(echoPolarity(-1)),echoEnergy(echoTheory(12,4.25))]});
 console.log(JSON.stringify(report))
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
