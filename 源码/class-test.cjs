const {chromium}=require('playwright-core'),url=require('url'),path=require('path'),assert=require('assert');
(async()=>{
 const entry=process.argv[2]||'../深海回响-V18.0-2K离线演示.html';
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true}),p=await b.newPage({viewport:{width:2560,height:1440}}),errors=[];
 p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(60000);p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,320))});
 await p.context().setOffline(true);await p.goto(url.pathToFileURL(path.resolve(entry)).href+'#desk');
 await p.waitForFunction(()=>ocean.ready);
 const snap=async(name,fullPage=false)=>{await p.waitForTimeout(160);await p.screenshot({path:'qa/'+name+'.jpg',quality:97,fullPage})},click=s=>p.click(s);
 await click('#arrivals button:nth-child(2)');await click('#timeTab');await click('#joinTab');await click('#detail');assert(await p.evaluate(()=>paused&&Math.abs(clock-.96)<.0001&&plotStart===910));
 await click('#freqTab');await p.waitForTimeout(140);await snap('linkedFFT');
 assert(await p.evaluate(()=>fftInfo.pk===505&&fftInfo.from===11520-384));await click('#trackPeak');
 await p.waitForTimeout(160);assert(await p.evaluate(()=>Math.abs(clock-350/750)<.0001&&fftInfo.pk===515&&fftInfo.from===5600-384));
 await p.evaluate(()=>{$('noise').value=0;refresh();locateEcho(1)});
 assert(await p.evaluate(()=>fftInfo.hz===1500));
 await click('#params16');assert(await p.isVisible('#reset'));
 await click('#reset');await click('#compare');
 for(let width of [12,4]){
  await click('#quickWidth [data-width="'+width+'"]');await p.evaluate(()=>{anim=3.1;rev++});await p.mouse.move(0,0);await snap('lesson'+width);
  assert(await p.evaluate(w=>paused&&plotStart===655&&plotSpan===30&&transmitSpan()===(w===12?16:6),width));
  assert((await p.innerText('#status')).includes('单峰 · 未分开')===(width===12));assert.deepEqual(await p.evaluate(()=>[frame.truth.filter(t=>t.hit).length,frame.hits.filter(h=>h.id===undefined).length]),width===12?[0,1]:[2,0]);
  let data=await p.evaluate(()=>frame.hits.map(v=>v.d).sort());assert.deepEqual(data,width===12?[502]:[500,504]);
 }
 await click('#reset');
 const dump=async name=>{
   const [d]=await Promise.all([p.waitForEvent('download'),click('#vcsv')]);
   assert.strictEqual(d.suggestedFilename(),name+'.csv');
   await d.saveAs('qa/'+name+'.csv')
 };
 await click('#real');await snap('survey');await dump('SH2106');
 assert((await p.innerText('#surveyEquation')).includes('67.31 m'));
 const summary=await p.innerText('#vstats');
 for(const x of ['56.25 m','66.86 m','82.63 m'])assert(summary.includes(x));
 await p.keyboard.press('ArrowRight');assert((await p.innerText('#surveyEquation')).includes('198.76 m'));
 await click('#vmix');await snap('ships');await dump('DeepShip');
 assert((await p.innerText('#surveyEquation')).includes('19 / 20'));
 const measured=await p.innerText('#vstats');for(const x of ['10 / 10','9 / 10','7 / 8','12 / 12'])assert(measured.includes(x));
 await click('#vclose');
 await click('#guide');await click('#atPeak');await snap('convolution');
 assert((await p.innerText('#calc')).includes('0.568'));
 await click('#nav16');await click('#ctabs button:nth-child(2)');assert((await p.innerText('#peak')).includes('1488.3'));
 await click('#nav16');await click('#ctabs button:nth-child(3)');
 assert(/误报 1.*误报 0/.test(await p.innerText('#audit')));
 await click('[data-amp="9"]');await click('#inspect');await snap('band');
 assert(/误报 1.*误报 4/.test(await p.innerText('#audit')));
 await click('#nav16');await click('#ctabs button:nth-child(4)');assert((await p.innerText('#nearMsg')).includes('502.00 m'));
 await click('#gridWidths [data-ms="4"]');assert((await p.innerText('#nearMsg')).includes('504.00 m'));await snap('resolution');
 await click('#sweepPairs');await p.waitForSelector('#pairsCsv:enabled');
 assert.strictEqual(await p.locator('#pairGrid button').count(),108);
 assert.strictEqual(await p.locator('#pairGrid .separate').count(),65);
 await click('#pairGrid [data-gap="4"][data-width="8"]');
 assert((await p.innerText('#nearMsg')).includes('500.50 m / 505.50 m'));
 assert((await p.innerText('#gapInfo')).includes('6.67 ms'));assert((await p.innerText('#gapInfo')).includes('1.50 m'));await p.mouse.move(1,1);
 await snap('matrix');
 const [sweep]=await Promise.all([p.waitForEvent('download'),click('#pairsCsv')]);
 assert.strictEqual(sweep.suggestedFilename(),'距离分辨力.csv');
 await sweep.saveAs('qa/距离分辨力.csv');
 for(const [width,height] of [[1280,720],[1024,768],[390,844],[320,768]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(140);
   const bounds=await p.evaluate(()=>[$('dlg').scrollWidth-$('dlg').clientWidth,$('dlg').scrollHeight-$('dlg').clientHeight]);
   console.log('grid',width,bounds);assert(bounds[0]<3);
   if(width===1280)await snap('matrix1280')
 }
 await p.setViewportSize({width:1440,height:900});await click('#sweepPairs');await click('#gridWidths [data-ms="12"]');
 assert((await p.innerText('#nearMsg')).includes('502.00 m'));
 await p.keyboard.press('Escape');await p.waitForTimeout(100);await click('#compare');await click('#quickWidth [data-width="4"]');
 for(let [width,height] of [[1440,900],[1280,720],[1024,768],[960,630],[810,980],[390,844],[320,768]]){
   await p.setViewportSize({width,height});await p.waitForTimeout(125);
   let result=await p.evaluate(()=>[document.body.scrollWidth, ...Array.from(document.querySelectorAll('section,.bar,.sceneBar,.hud,#settings,.actions,.read,#arrivals,#quickWidth')).filter(el=>el.scrollWidth>el.clientWidth+3||el.scrollHeight>el.clientHeight+3).map(e=>[e.id||e.className,e.scrollWidth-e.clientWidth,e.scrollHeight-e.clientHeight])]);
   console.log(width,result);assert(result[0]<=width&&result.length===1,JSON.stringify(result));
   if([1440,1280,390].includes(width)){await snap('pair'+width,true);await click('#freqTab');await snap('spec'+width,true);await click('#timeTab')}
 }
 await p.setViewportSize({width:1440,height:900});await click('#reset');await click('#seaTab');await click('#quality');await click('#skies button:nth-child(2)');await click('#quality');await p.waitForFunction(()=>lightMode===1&&document.querySelector('.weatherFade').hidden);
 assert(await p.evaluate(()=>lightMode===1&&document.querySelector('.weatherFade').hidden));assert.equal(errors.length,0,JSON.stringify(errors));
 console.log('time align, FFT, twin peaks & lighting OK');await b.close()
})().catch(e=>{console.error(e);process.exit(1)})