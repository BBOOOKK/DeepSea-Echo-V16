const fs=require('fs'),{chromium}=require('playwright-core'),url=require('url'),path=require('path'),assert=require('assert');
(async()=>{
 const tmp=process.env.ECHO_FIGURES_TEST_ROOT;
 const ziproot=tmp?path.resolve(tmp,'实验图集'):'../实验图集';
 const qa=tmp?path.resolve(tmp,'gallery'):'qa';
 const entry=process.env.ECHO_FIGURES_SOURCE||'../深海回响-V17.0-2K离线演示.html';
 fs.mkdirSync(qa,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true}),p=await b.newPage({viewport:{width:1600,height:900}}),errors=[];
 p.setDefaultTimeout(18000);p.on('pageerror',e=>errors.push(e.message));
 await p.context().setOffline(true);await p.goto(url.pathToFileURL(path.resolve(entry)).href+'#desk');
 await p.waitForSelector('#figures',{state:'attached'});await p.click('#more');await p.click('#figureButton');
 const total=await p.locator('#figTabs button').count();assert.strictEqual(total,25);
 await p.evaluate(()=>document.fonts.ready);
 const titles=await p.locator('#figTabs button').allTextContents();
 assert.deepStrictEqual(titles.slice(-10),['近邻船噪','相位分辨','补零测距','弱峰与船噪','判决规则','折回误报','留出验证','峰距扫描','容差边界','首次误报']);
 const content=await p.evaluate(()=>{
   const out=[];
   const text=i=>new DOMParser().parseFromString(window.paperFigures.make(i),'image/svg+xml').documentElement.textContent;
   const energy=echoEvidence('energy'),phase=echoEvidence('phaseGrid'),pad=echoEvidence('padRange');
   out.push(...[energy.high.toFixed(4),energy.low.toFixed(4),energy.gain.toFixed(3),...energy.rows.flatMap(q=>[q.pass+' / 10',q.exact+' / 10'])].map(v=>[15,v]));
   out.push(...[...phase.rows.flatMap(q=>['双峰  '+q.double+' / '+q.cells.length,'合格  '+q.pass+' 组']),'新增 '+phase.added+' 组双峰'].map(v=>[16,v]));
   out.push(...[pad.rows[0].headMax.toFixed(8),...pad.rows.flatMap(q=>[q.nfft+' 点',q.hits.join(' / ')+' m'])].map(v=>[17,v]));
   const blank=studyBlank()[0],signals=[.2,.25].map(g=>studySignal(48,4,g,0,3.28));
   const phaseTests=Array.from({length:25},(_,j)=>studyPhase(j*15).tests.map(t=>t.groups.join()));
   const folded=studyWrap(),hold=testFiles();
   out.push(...[...signals.map(s=>s.score[8064].toFixed(4)),...blank.map(q=>q.alarmed+' / '+q.fp)].map(v=>[18,v]));
   out.push([19,phaseTests.filter(t=>t[0]!==t[1]).length+' / 25'],[19,phaseTests.filter(t=>t[1]===t[2]).length+' / 25']);
   out.push(...[folded.cases[0].fold+' 点',folded.cases[0].p8.toFixed(5),...folded.cases.map(t=>t.test.peaks.join(' / ')+' m')].map(v=>[20,v]));
   out.push(...[hold.mid.toFixed(2)+' m',hold.delta.toFixed(2)+' m',...hold.tests.map(t=>t.hits+' / '+t.list.length*2)].map(v=>[21,v]));
   const guards=studyGuards(),first=studySeams().find(q=>q.ghost);
   out.push(...guards.flatMap(t=>[t.two,t.both,t.clean].map(v=>[22,String(v)])));
   out.push([23,studyBounds(8).minSteps+' 点'],[23,'0 / 360'],[24,'48 / 121'],[24,first.d+' m'],[24,first.p8.toFixed(6)],[24,first.earlyValue.toFixed(6)]);
   const values=[15,16,17,18,19,20,21,22,23,24].map(text);
   return out.filter(([i,v])=>!values[i-15].includes(v))
 });
 assert.deepStrictEqual(content,[]);
 for(let light=0;light<2;light++){
  if(light)await p.click('#paper');
  for(let i=0;i<total;i++){
    await p.click('[data-figure="'+i+'"]');const key=(light?'light':'deep')+i;
    const opt=await p.evaluate(()=>{
      const svg=document.querySelector('#figView svg'),elts=[...svg.querySelectorAll('text')],overlaps=[];
      if(/NaN|Infinity|undefined/.test(svg.outerHTML.replace(/href="data:[^"]*"/g,"")))overlaps.push('non-finite figure value');
      for(let i=0;i<elts.length;i++){
        let a=elts[i].getBBox();
        if(a.x<0||a.x+a.width>1600||a.y<0||a.y+a.height>900)overlaps.push(elts[i].textContent);
        for(let j=0;j<i;j++){
          let b=elts[j].getBBox();
          if(Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x)>4&&Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y)>5)overlaps.push([elts[i].textContent,elts[j].textContent])
        }
      }return overlaps
    });
    if(opt.length)errors.push('layout '+key+' '+JSON.stringify(opt));
    if(i===3&&light===0)await p.screenshot({path:qa+'/gallery.jpg',quality:96});
    await p.locator('#figView').screenshot({path:qa+'/'+key+'.jpg',quality:96});
    for(let id of ['figPng','figSvg']){
      const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);
      const dir=ziproot+'/'+(light?'浅色':'深色')+'/'+(id==='figPng'?'PNG':'SVG');
      fs.mkdirSync(dir,{recursive:true});
      const file=path.join(dir,String(i+1).padStart(2,'0')+'-'+d.suggestedFilename());
      await d.saveAs(file);
      const data=fs.readFileSync(file);
      if(id==='figPng')assert.deepStrictEqual([data.readUInt32BE(16),data.readUInt32BE(20)],[2560,1440]);
      else assert(data.toString('utf8').includes('图 '+String(i+1).padStart(2,'0')+' '));
    }
  }
 }
 await p.keyboard.press('ArrowRight');assert.strictEqual(await p.getAttribute('[data-figure="0"]','aria-pressed'),'true');
 await p.keyboard.press('ArrowLeft');assert.strictEqual(await p.getAttribute('[data-figure="'+(total-1)+'"]','aria-pressed'),'true');
 for(const [width,height] of [[1440,900],[1280,720],[1024,768],[844,660],[730,820],[390,844],[320,640]]){
   await p.setViewportSize({width,height});
   const overflow=await p.evaluate(()=>[...document.querySelectorAll('#figTabs button')].filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent));
   if(overflow.length)errors.push('tabs '+width+': '+overflow.join(', '));
   if(width<=730){
     assert(await p.evaluate(()=>$('figView').scrollWidth<=$('figView').clientWidth+1),'fit figure '+width);
     await p.click('#figZoom');
     assert(await p.evaluate(()=>$('figView').scrollWidth>$('figView').clientWidth+60),'zoom figure '+width);
     await p.click('#figZoom');
     assert.strictEqual(await p.getAttribute('#figZoom','aria-pressed'),'false')
   }
   if(tmp)await p.screenshot({path:qa+'/list-'+width+'.jpg',quality:93})
 }
 await p.keyboard.press('Escape');assert(!await p.isVisible('#figures'));
 assert(!errors.length,errors.join('\n'));await b.close();console.log(4*total+' files, browser export OK')
})().catch(e=>{console.error(e);process.exit(1)})