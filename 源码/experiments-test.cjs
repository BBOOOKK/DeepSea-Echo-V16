/* From 源码: node experiments-test.cjs [output-directory] [HTML-entry] */
const {chromium}=require('playwright-core'),fs=require('fs'),path=require('path'),url=require('url'),assert=require('assert/strict');
(async()=>{
 const output=path.resolve(process.argv[2]||'qa/experiments');
 fs.mkdirSync(output,{recursive:true});
 const file=url.pathToFileURL(path.resolve(process.argv[3]||'index.html')).href+'#desk';
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
   const context=await b.newContext({viewport:{width:1366,height:768},offline:true,acceptDownloads:true});
   const p=await context.newPage();
   const errors=[];
   p.on('pageerror',e=>errors.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
   p.setDefaultTimeout(15000);p.setDefaultNavigationTimeout(60000);
   for(const [key,answer,read] of [['spacing',2,'12 / 24'],['energy',1,'1.245564'],['endpoint',0,'近端误报 0 m']]){
     await p.goto('about:blank');
     await p.goto(file.split('#')[0]+'?lesson=123&predict=1#'+key);
     await p.waitForSelector('#question14');
     assert(await p.isVisible('#resumeLecture')&&await p.isHidden('#scope12')&&await p.isHidden('#save12'));
     await p.screenshot({path:path.join(output,'lab14-'+key+'-predict.png'),animations:'disabled'});
     await p.click('[data-pick14="'+answer+'"]');
     assert((await p.innerText('#scope12')).includes(read));
     assert(await p.isVisible('#save12')&&await p.isVisible('#resumeLecture'));
     assert((await p.innerText('#message12')).includes('答对了'));
     console.log('Prediction and reveal',key,read)
   }
   if(process.argv.includes('--routes')){assert.deepEqual(errors,[]);return}
   await p.goto(file);
   await p.click('#guide');
   const catalog=async()=>{if(await p.isHidden('#ctabs'))await p.click('#nav16')};
   const tab=async i=>{await catalog();await p.locator('#ctabs button').nth(i).click()};
   const snap=async name=>{
     await p.mouse.move(0,0);
     await p.locator('#dlg').screenshot({path:path.join(output,name+'.png'),animations:'disabled'})
   };
   const save=async(button='#theoryCsv')=>{
     if(await p.isHidden(button)&&await p.isVisible('#export16')){await p.click('#export16');button='[data-file16="'+button.slice(1)+'"]'}
     const [download]=await Promise.all([p.waitForEvent('download'),p.click(button)]);
     const file=path.join(output,download.suggestedFilename());
     await download.saveAs(file);
     assert.equal(await download.failure(),null);
     console.log(path.basename(file),fs.statSync(file).size,'bytes')
   };
   const choice=i=>p.click('[data-choice="'+i+'"]');
   await tab(4);
   await snap('phase');
   for(let i=0;i<=8;i++){
     await p.locator('#phaseGap').fill(String(4+i/16));
     const q=await p.evaluate(()=>{
       const r=echoTheory(12,+$('phaseGap').value);
       return [r.lag,r.phase,r.rx.every((x,i)=>x===r.a[i]+r.b[i]),$('thStats').textContent]
     });
     assert.deepEqual(q.slice(0,3),[64+i,(i%8)*45,true]);assert(q[3].includes(q[1]+'°'))
   }
   await choice(1);assert.match(await p.innerText('#thStats'),/0\.7987/);await snap('opposite');await save();
   await tab(5);
   for(const [i,expected] of [[0,'23 → 1'],[1,'10 → 1'],[2,'10 → 2']]){
     await choice(i);assert((await p.innerText('#thStats')).includes(expected));await snap('gate'+i)
   }
   await p.selectOption('#gateLimit','0');assert.match(await p.innerText('#thStats'),/10 → 10/);
   await save();await tab(6);await snap('dual');
   for(const w of [4,8,12,16])for(const d of [4,4.25,8]){
     await p.selectOption('#dualWidth',String(w)); await p.selectOption('#dualGap',String(d));
     const q=await p.evaluate(([w,d])=>{
       const x=echoDual(w,d),r=echoTheory(w,d);
       return [x.time.length,x.nfft,x.maxError,x.time.every((v,i)=>v===r.rx[i]),$('thStats').textContent]
     },[w,d]);
     assert(q[0]===8000+16*d+12*w&&q[1]===2**Math.ceil(Math.log2(q[0]))&&q[2]<1e-11&&q[3]&&q[4].includes(String(q[1])))
   }
   await save();
   const control=async i=>{await tab(i);await p.click('#controlMode')};
   const value=id=>p.innerText('#'+id);
   // Test V14 against a real file:// context, including the download action.
   const state=async(key,o={})=>p.evaluate(([k,x])=>openCase14(k,x),[key,o]);
   for(const [tabNo,key] of [[5,'spacing'],[4,'energy'],[6,'endpoint']]){
     await control(tabNo);
     await p.click('[data-case14="'+key+'"]');
     assert(await p.isVisible('#proof12.proof14'));
     await snap('lab14-'+key);
     await save('#save12');
     if(tabNo===5){
       const results=await p.evaluate(()=>spacing14Data().stats);
       assert.deepEqual(results.map(t=>[t.hit,t.three,t.clean]),[[24,24,0],[12,24,0]]);
       assert((await value('both14')).includes('24 / 24'));
       await p.click('[data-spacing14="1"]');
       assert((await value('both14')).includes('12 / 24'));
       assert((await value('values12')).includes('498.5'));
       assert.equal(await p.locator('#clips13 .moved').count(),12);
       await snap('lab14-spacing-41');
       await p.click('[data-clip14="24"]');assert((await value('clipTitle14')).includes('Tug49'));
     }else if(tabNo===4){
       assert.deepEqual(await p.evaluate(()=>energy14Data().ext),[123,123]);
       assert.equal(await value('R14'),'1.349193');
       await p.click('[data-sample14="124"]');
       assert.equal(await value('R14'),'1.348993');
       await p.click('[data-energy14="1"]');await p.click('[data-sample14="207"]');
       assert.equal(await value('R14'),'0.754436');
       await snap('lab14-energy-invert');
       await p.locator('#energyN14').fill('0');assert.equal(await value('R14'),'未定义')
     }else{
       assert.deepEqual(await p.evaluate(()=>endpoint14Data().first),[[8216,8217],[8224,8225]]);
       assert((await value('values12')).includes('近端未报'));
       await p.click('[data-zero14="1"]');assert((await value('values12')).includes('近端误报 0 m'));
       await p.click('[data-gate14="1"]');await p.click('[data-length14="8224"]');
       assert((await value('values12')).includes('近端误报 0 m'));
       await snap('lab14-endpoint-on');
       await p.locator('#length14').fill('8225');assert((await value('values12')).includes('近端未报'));
       await p.click('[data-length14="8266"]');assert((await value('values12')).includes('折回 38 点'));
       await p.click('[data-length14="8304"]');assert((await value('values12')).includes('折回 0 点'));
       await p.evaluate(()=>{
         const {samples,gates}=endpoint14Data();
         for(const q of samples){
           const signal=studyWrap(510,[q.n]).cases[0].score;
           for(let j=0;j<2;j++)for(let i=0;i<2;i++){
             const t=studyPick(signal,[500,510],gates[j],9.84*12,0,1,!!i),r=q.variants[j][i];
             if(t.hit!==r.hit||t.peaks.join()!==r.peaks.join()||q.front.some((v,k)=>Math.abs(v-signal[k])>1e-9))throw Error('波形/读数差异 '+q.n)
           }
         }
       });
     }
     await p.click('#predict14');
     assert(await p.isHidden('#scope12')&&await p.isHidden('#save12')&&await p.isVisible('#question14'));
     await p.click('[data-pick14="'+({spacing:2,energy:1,endpoint:0}[key])+'"]');
     assert((await value('message12')).includes('答对了'));
     await p.click('#back12');
   }
   for(const [key,opt] of [['spacing',{ms:3.34,clip:1}],['energy',{n:123,sign:-1}],['endpoint',{length:8216,gate:.12,zero:true}]]){
     await p.keyboard.press('Escape');await state(key,opt);
     if(key==='spacing')assert((await value('both14')).includes('12 / 24'));
     if(key==='energy')assert.equal(await value('R14'),'0.650807');
     if(key==='endpoint')assert((await value('values12')).includes('近端误报 0 m'));
     for(const [width,height] of [[2560,1440],[1366,768],[1280,720],[1024,768],[390,844],[320,700]]){
       await p.setViewportSize({width,height});
       const check=async suffix=>{
         const overflow=await p.evaluate(()=>{const d=$('dlg');return[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]});
         if(overflow[0]>2||width>=1024&&overflow[1]>2)errors.push(key+suffix+' '+width+' '+overflow);
         if(width===390||width===2560&&suffix||width===1280&&!suffix)await snap('lab14-'+key+'-'+width+suffix);
       };
       await check('');
       if(width>=1024){await p.click('#wall13');await check('-wall');await p.click('#wall13')}
     }
   }
   await p.setViewportSize({width:1366,height:768});await p.keyboard.press('Escape');await p.click('#guide');
   for(const key of ['spacing','energy','endpoint']){
     await p.keyboard.press('Escape');await state(key,{predict:true});assert(await p.isVisible('#question14'));
     await p.click('#predict14');assert(await p.isVisible('#scope12'))
   }
   await p.keyboard.press('Escape');await p.click('#guide');
   if(process.argv.includes('--v14')){assert.deepEqual(errors,[]);console.log('Offline V14 counterexamples passed');return}
   await control(3);assert.equal(await p.locator('#accCells .both').count(),58);await snap('tolerance');
   for(const [i,ok] of [65,60,58,57].entries()){
     await p.click('[data-tol="'+i+'"]');
     assert.equal(await p.locator('#accCells .both').count(),ok);
     assert.equal(await p.locator('#accCells .outside').count(),65-ok);
     assert((await value('accSummary')).includes(ok+' / 108'))
   }
   await p.click('#accCells [data-width="8"][data-gap="4"]');
   assert((await value('accDetail')).includes('误报 1'));await snap('fixed');await save('#ctrlCsv');
   await control(4);assert((await value('controlStats')).includes('1.2456'));await snap('positive');
   await p.click('[data-polarity="1"]');assert((await value('controlStats')).includes('0.7544'));
   await p.locator('#crossCursor').fill('8207');assert((await value('crossValue')).includes('-0.2456'));
   await p.click('#integrate');await p.waitForTimeout(270);
   assert((await p.inputValue('#crossCursor'))<8050);
   await p.locator('#crossCursor').fill('8104');await snap('negative');await save('#ctrlCsv');
   await p.click('[data-route11="2"]');
   assert((await value('energy11')).includes('0.7544'));assert((await value('controlStats')).includes('0.7987'));
   assert((await value('ctrlNote')).includes('68 个'));await snap('move11');await save('#energyCsv11');
   await p.click('#cross12');
   assert.deepEqual(await p.locator('[data-focus12]').allTextContents(),['0.75443611','0.75443635','0.79872948','0.79872968']);
   await p.click('[data-focus12="3"]');await snap('cross12');await save('#save12');
   await p.click('#sum13');await p.locator('#sample13').fill('63');
   assert((await value('message12')).includes('还未到达'));
   await p.locator('#sample13').fill('104');assert((await value('read13')).includes('0.138078'));
   await p.click('[data-sign13="1"]');assert((await value('read13')).includes('-0.138078'));await snap('sum13');
   await p.locator('#sample13').fill('207');assert((await value('values12')).includes('0.754436'));await snap('sum13-end');
   assert(await p.evaluate(()=>{
     const [a,b]=sum13Data().sets;
     return a.length===208&&a.every((x,i)=>x.c===-b[i].c&&x.ea===b[i].ea&&x.eb===b[i].eb&&
       Math.abs(x.total-x.ea-x.eb-x.c)<1e-15&&Math.abs(b[i].total-b[i].ea-b[i].eb-b[i].c)<1e-15)
   }));
   await save('#save12');await p.click('#sum13');assert.equal(await p.locator('[data-focus12]').count(),4);
   await p.click('#back12');
   await control(5);
   const counts=await p.locator('.ctrl-cell strong').allTextContents();
   assert.deepEqual(counts,['23 → 1 峰','23 → 5 峰','10 → 1 峰','10 → 2 峰']);
   await p.locator('#quadCursor').fill('8000');await snap('quad');await save('#ctrlCsv');
   await p.click('#qLock');assert((await value('qRead')).includes('23 → 1 峰'));await snap('locked11');
   await p.click('[data-gap11="1"]');assert((await value('qRead')).includes('23 → 5 峰'));assert((await value('qRead')).includes('误报 3'));
   await snap('five11');await save('#qTable');await p.click('#qLock');
   await p.click('#transfer12');
   for(const [i,n] of [[3,176],[11,73],[19,180],[26,72]]){
     await p.click('[data-cell12="'+i+'"]');assert((await value('message12')).includes(n+' / 360'))
   }
   await snap('transfer12');await save('#save12');
   await p.click('[data-source12="1"]');await p.click('[data-cell12="18"]');
   assert((await value('values12')).includes('无误报双中 3 / 24'));await snap('near12');await save('#save12');
   await p.click('[data-metric12="3"]');assert.equal(await p.innerText('[data-cell12="18"]'),'46');
   await p.click('#mix13');await snap('mix13');
   assert((await value('values12')).includes('命中 2　误报 1'));
   assert((await value('mixLegend13')).includes('峰位全同 9 / 24'));
   await p.click('#pathA13');assert((await value('values12')).includes('命中 1　误报 0'));
   await p.click('#pathB13');assert((await value('values12')).includes('保留　无'));
   await p.click('#noise13');assert((await value('mixLegend13')).includes('峰位全同 24 / 24'));
   await p.click('#pathA13');await p.click('#pathB13');
   for(const i of [0,1,2,13,21,23]) {
     await p.click('[data-clip13="'+i+'"]');
     assert((await value('values12')).includes('命中 2　误报 1'));
   }
   await p.click('[data-clip13="2"]');assert((await value('message12')).includes('498.5 m'));await snap('mix13-noise');
   assert.deepEqual(await p.evaluate(()=>mix13Data().sets.map(g=>g.unchanged)),[24,15,14,9]);await save('#save12');
   await p.click('#back12');
   await control(6);await snap('wrap');
   for(const [i,n] of [8192,8208,16384].entries()){
     await p.click('[data-pad="'+i+'"]');
     const q=await p.evaluate(n=>{
       const r=echoPadding(n);
       return [r.wrap,r.freq[0],r.time[8192],r.maxError]
     },n);
     assert(q[0]===(i?0:16)&&Math.abs(q[1]-(i?0:q[2]))<1e-12);
     assert(i?q[3]<1e-12:Math.abs(q[3]-.05051951)<1e-8);
     if(i===1)await snap('exact')
   }
   await save('#ctrlCsv');
   for(const [i,answer] of [0,1,2,1].entries()){
     await control(i+3);await p.click('#ctrlPredict');
     assert(await p.isHidden('#ctrlBody'));await p.click('[data-answer="'+answer+'"]');
     assert((await value('ctrlFeedback')).startsWith('答对了'));
     await p.click('#controlMode');assert(await p.isHidden('#ctrlBody'))
   }
   const extensions=[[5,'energy','0.6198',2],[3,'phaseGrid','87 / 108',1],[6,'padRange','0.00005212',1]];
   const extend=async(i,key)=>{
     await control(i);await p.click('#evidenceMode');
     assert.equal(await p.locator('#ctrlBody').getAttribute('data-experiment'),key)
   };
   for(const [i,key,expected,answer] of extensions){
     await extend(i,key);
     assert((await value('ctrlBody')).includes(expected));await snap(key);
     await p.click('#ctrlPredict');assert(await p.isHidden('#ctrlBody'));
     await p.click('[data-answer="'+answer+'"]');assert((await value('ctrlFeedback')).startsWith('答对了'));
     await save('#ctrlCsv');
     if(key==='energy'){
       assert.deepEqual(await p.locator('#evMatrix strong').allTextContents(),['0 / 10','10 / 10','0 / 10','10 / 10']);
       await p.selectOption('#evidenceClip','9');
       for(const j of [0,1,2,3]){
         await p.click('[data-energy="'+j+'"]');
         assert((await value('evTotals')).includes('命中 '+(j%2?20:0)+' / 20'));
         assert((await value('evTotals')).includes([0,7,0,10][j]+' / 10'));
         if(j%2)assert((await value('evReading')).includes(j===1?'503.5 m':'504 m'))
       }
     }else if(key==='phaseGrid'){
       assert.equal(await p.locator('#evPair .pass').count(),116);
       assert.equal(await p.locator('#evPair .gained').count(),44);
       await p.click('[data-highlight="1"]');
       await p.locator('#evPair .gained').first().click();
       assert.equal(await p.locator('#evPair [aria-pressed=true]').count(),2)
     }else for(const j of [0,1,2]){
       await p.click('[data-padCheck="'+j+'"]');assert((await value('evPadStats')).includes('502 m'))
     }
     await snap(key+'-detail');
     await p.click('#evidenceMode');assert.equal(await p.locator('#ctrlBody').getAttribute('data-experiment'),null)
   }
   const studies=[['mask','0.0965',1],['blank','4 / 10',1],['rules','499.25',0],['aliasing','0.283932',1],['sweep','176',1],['ruler','不允许',0],['seam','0.167257',1]];
   const research=async key=>{
     await catalog();await p.click('#labtrail [data-path="'+key+'"]');
     assert.equal(await p.getAttribute('#ctrlBody','data-experiment'),key);
   };
   for(const [key,proof,a] of studies){
     await research(key);
     assert((await value('ctrlBody')).includes(proof));await snap(key);
     await p.click('#ctrlPredict');await p.click('[data-answer="'+a+'"]');
     assert((await value('ctrlFeedback')).startsWith('答对了'));await save('#ctrlCsv');
     if(['sweep','ruler','seam'].includes(key))await save('#rsAudit');
     if(key==='mask'){
       await p.locator('#rsGain').fill('0.25');
       assert((await value('ctrlBody')).includes('0.1206'));
       for(const [id,x] of [['Length',149],['Guard',3.3],['Gap',4.25]])await p.locator('#rs'+id).fill(String(x))
     }else if(key==='blank'){
       await p.click('[data-presence="2"]');
       assert((await value('ctrlBody')).includes('20 / 20'));
       await p.click('[data-noisegate="1"]');assert((await value('ctrlBody')).includes('0 / 10'))
     }else if(key==='rules'){
       await p.click('[data-judge="2"]');await p.locator('#rsAngle').fill('0');
       assert((await value('ctrlBody')).includes('1.2456'))
     }else if(key==='sweep'){
       const stats=await p.evaluate(()=>studyGuards().map(b=>[b.two,b.both,b.clean]));
       assert.deepEqual(stats,[[156,0,0],[264,0,0],[276,95,95],[183,176,176],[159,176,159],[115,180,115],[0,294,0]]);
       assert.deepEqual(await p.evaluate(()=>studyPaired(6).states),[184,81,0,95]);
       await p.locator('#rsSpacing').fill('6.52');assert.equal(await p.inputValue('#rsWidth'),'-1');
       await p.click('#rsPair');
       await p.click('[data-width9="2"]');assert.equal(await p.inputValue('#rsWidth'),'2');
       await p.locator('#rsAngle').fill('110');assert((await value('rsLegend')).includes('误报 1'));
       await p.locator('#rsSpacing').fill('6');await p.locator('#rsAngle').fill('93')
     }else if(key==='ruler'){
       await p.locator('#rsTolerance').fill('1.0625');
       assert((await value('ctrlNote')).includes('无一双中'));
       await p.locator('#rsTolerance').fill('1.25');
       assert((await value('rsMetrics')).includes('36 / 360'));
       await p.click('[data-compare9="1"]');assert((await value('rsMetrics')).includes('95 / 360'));
       assert((await value('rsLegend')).includes('命中 2 / 2'));
       await p.selectOption('#rsWidth','0');assert((await value('rsMetrics')).includes('7.38 m'));
       await p.selectOption('#rsWidth','1');await p.locator('#rsTolerance').fill('1.0625')
     }else if(key==='seam'){
       await p.click('#split12');
       assert.deepEqual(await p.evaluate(()=>split12Data().sets.map(q=>q.test.peaks)),[[500,510],[500],[.5,500,510],[.5,500]]);
       for(let i=0;i<4;i++){
         await p.click('[data-case12="'+i+'"]');assert.equal(await p.locator('[data-case12][aria-pressed=true]').count(),1)
       }
       await snap('split12');await save('#save12');await p.click('#gate13');
       await snap('gate13');assert((await value('peak13')).includes('0.11777620'));
       assert.deepEqual(await p.evaluate(()=>gate13Data().first),[8216,8224]);
       assert.equal(await p.locator('#read13 em').count(),1);
       await p.click('[data-length13="2"]');assert.equal(await p.locator('#read13 em').count(),0);
       await snap('gate13-8224');
       await p.locator('#fft13').fill('8304');assert((await value('tail13')).includes('完整'));
       await p.evaluate(()=>{
         for(let n=8192;n<=8304;n++){
           $('fft13').value=n;$('fft13').oninput();
           if($('read13').querySelectorAll('em').length!==+(n<8216) + +(n<8224))throw Error('近端误报边界不符 '+n)
         }
       });
       await save('#save12');await p.click('#back12');
       const stats=await p.evaluate(()=>{const q=studySeams();return [q.length,q.filter(t=>t.ghost).length,q.find(t=>t.ghost).d,q[73].earlyIndex]});
       assert.deepEqual(stats,[121,48,508.5625,1]);
       await p.click('[data-jump9="0"]');assert((await value('rsMetrics')).includes('0.117948'));
       await p.click('[data-jump9="2"]');
       for(const [n,d] of [[8216,'500 / 508 m'],[8233,'500 / 509 m'],[8304,'500 / 510 m']]){
         await p.locator('#rsPad').fill(String(n));assert((await value('rsLegend')).includes(d));
       }
       for(const [i,msg] of ['容差外','仍偏离','仍有 38','完整的线性卷积'].entries()){
         await p.click('[data-step10="'+i+'"]');assert((await value('ctrlNote')).includes(msg));
         await snap('pad-'+[8216,8233,8266,8304][i])
       }
       await p.click('[data-len9="1"]');
       assert((await value('rsLegend')).includes('500 / 510 m'));
       assert((await value('rsMetrics')).includes('8304'));
       const err=await p.evaluate(()=>[504,508.5625,510,511.5].map(d=>{
         const r=studyWrap(d,[d*16+144]);return r.cases[0].rx.reduce((m,v,i)=>Math.max(m,Math.abs(v-r.linear[i])),0)
       }));
       assert(err.every(v=>v<1e-10));
     }else{
       await p.click('[data-fft8="1"]');assert((await value('ctrlBody')).includes('500 / 510 m'));
       await p.click('#rsTiming');await p.waitForSelector('#rsTimeCsv');await snap('timing');await p.click('#rsBack')
     }
     await snap(key+'-detail')
   }
   const compare=await p.evaluate(()=>{
     const {rows,added,lost,passed,failed}=echoEvidence('phaseGrid');
     const old=echoResolution();
     return [added,lost,passed,failed,old.every((r,i)=>r.hits.join()===rows[0].cells[i].hits.join()&&+r.tests[2].ok===rows[0].cells[i].ok)]
   });
   assert.deepEqual(compare,[22,0,0,0,true]);
   for(const [width,height] of [[2560,1440],[1440,900],[1280,720],[1024,768],[810,980],[390,844],[320,700]]){
     await p.setViewportSize({width,height});
     const check12=async key=>{
       await p.click('#'+key);
       const dim=await p.evaluate(()=>{const d=$('dlg');return[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]});
       if(dim[0]>2||width>=1024&&dim[1]>2)errors.push(key+' '+[width,dim]);
       if(width===390||width===2560)await snap(key+'-'+width);
       const key13={transfer12:'mix13',cross12:'sum13',split12:'gate13'}[key];
       await p.click('#'+key13);
       const overflow=async label=>{
         const dim=await p.evaluate(()=>{const d=$('dlg');return[d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]});
         if(dim[0]>2||width>=1024&&dim[1]>2)errors.push(label+' '+[width,dim])
       };
       await overflow(key13);
       if(width===390||width===2560)await snap(key13+'-'+width);
       if(width>=1024){
         await p.click('#wall13');await overflow(key13+'投影');
         if(width===2560)await snap(key13+'-wall');
         await p.click('#wall13')
       }
       await p.click('#back12')
     };
     for(const i of [3,4,5,6]){
       await control(i);
       const dim=await p.evaluate(()=>{
         const d=$('dlg');
         return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,Array.from(document.querySelectorAll('#ctrlBody canvas:not([hidden] canvas)')).every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0))]
       });
       if(dim[0]>2||!dim[2]||width>=1024&&dim[1]>2)errors.push('control '+[width,i,dim]);
       if([2560,1280,390].includes(width))await snap('ctrl'+i+'-'+width);
       if(i===4)await check12('cross12');
       if(i===5){
         await check12('transfer12');
         await p.click('#qLock');
         const detail=await p.evaluate(()=>{const c=$('qChart'),d=$('dlg');return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,
           c.clientWidth>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)]});
         if(detail[0]>2||!detail[2]||width>=1024&&detail[1]>2)errors.push('锁定候选峰 '+[width,detail]);
         await p.click('#qLock')
       }
     }
     for(const [i,key] of extensions){
       await extend(i,key);
       const dim=await p.evaluate(()=>{
         const d=$('dlg');
         return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,Array.from(document.querySelectorAll('#ctrlBody canvas')).every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0))]
       });
       if(dim[0]>2||!dim[2]||width>=1024&&dim[1]>2)errors.push(key+' '+[width,dim]);
       if([2560,1280,390].includes(width))await snap(key+'-'+width)
     }
     for(const [key] of studies){
       await research(key);
       const dim=await p.evaluate(()=>{
         const d=$('dlg');
         return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,Array.from(document.querySelectorAll('#ctrlBody canvas')).every(c=>c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0))]
       });
       if(dim[0]>2||!dim[2]||width>=1024&&dim[1]>2)errors.push(key+' '+[width,dim]);
       if([2560,1280,390].includes(width))await snap(key+'-'+width);
       if(key==='seam'){
         await check12('split12');await p.click('[data-jump9="2"]');await p.click('[data-step10="0"]');
         const detail=await p.evaluate(()=>{const c=$('rsScan'),d=$('dlg');return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,
           c.clientWidth>0&&c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v=>v>0)]});
         if(detail[0]>2||!detail[2]||width>=1024&&detail[1]>2)errors.push('折回位置 '+[width,detail])
       }
     }
     for(const i of [4,5,6]){
       await tab(i);
       const dim=await p.evaluate(()=>{
         const d=$('dlg'),c=$('thScope');
         const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
         return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight,pixels.some(v=>v>0)]
       });
       assert(dim[0]<=2&&dim[2],JSON.stringify([width,i,dim]));
       if(width>=1024&&dim[1]>2)errors.push('vertical scroll '+[width,i,dim]);
       if([2560,1280,390].includes(width))await snap('lab'+i+'-'+width)
     }
   }
   await p.keyboard.press('Escape');
   for(const [,key,expected] of extensions){
     await p.evaluate(k=>openEvidence(k),key);
     assert((await value('ctrlBody')).includes(expected));
     await p.keyboard.press('Escape');
   }
   for(const [key,expected] of Object.entries({quad:'四组同步',polarity:'1.2456',padding:'0.05052',accuracy:'65 / 108'})){
     const tab=await p.context().newPage();
     await tab.goto(file.split('#')[0]+'#'+key);await tab.waitForSelector('#ctrlBody',{state:'attached'});
     if(key==='quad'){
       assert(await tab.isHidden('#ctrlBody')&&await tab.isHidden('#ctrlNote')&&await tab.isVisible('#ctrlPrompt'));
       assert(!(await tab.innerText('#dlg')).includes('23 → 5 峰'));
       await tab.locator('#dlg').screenshot({path:path.join(output,'quad-predict.png'),animations:'disabled'});
       await tab.click('[data-answer="2"]');assert(await tab.isVisible('#ctrlBody'))
     }
     assert((await tab.innerText('#dlg')).includes(expected));await tab.close()
   }
   assert.deepEqual(errors,[]);
   console.log('Offline theory labs, parameters, CSV downloads, resize checks passed')
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
