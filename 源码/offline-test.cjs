const {chromium}=require('playwright-core'),url=require('url'),path=require('path'),assert=require('assert');
(async()=>{
 const out=path.resolve(process.argv[3]||'qa');require('fs').mkdirSync(out,{recursive:true});
 let file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V18.0-2K离线演示.html')).href;
 let b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 for(const fallback of [false,true]){
   let p=await b.newPage({viewport:{width:1366,height:768}}),errors=[];
   p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(18000);p.setDefaultNavigationTimeout(60000);
   await p.context().setOffline(true);
   if(fallback)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(x,...a){if(/webgl/.test(x))return null;return get.call(this,x,...a)}});
   await p.goto(file+(fallback?'':'#desk'));
   await p.waitForSelector('#gl',{state:'attached'});
   if(fallback){
      await p.click('#depart');assert(await p.evaluate(()=>cameraView===2&&ocean===null));
      await p.click('#freqTab');await p.click('#trackPeak');await p.click('#real');await p.click('#vclose');
      await p.click('#more');await p.click('#figureButton');await p.click('#figClose');await p.click('#guide');await p.keyboard.press('Escape');
      await p.screenshot({path:out+'/oldpc.jpg',quality:93});
   }else{
      await p.evaluate(()=>{locateEcho(0);light(0)});
      for(let [width,height] of [[2560,1440],[1920,1080],[1440,900],[1366,768],[1280,720],[1079,780],[1010,755],[940,720],[920,980],[810,980],[740,800],[538,728],[390,844],[320,700]]){
        await p.setViewportSize({width,height});await p.mouse.move(2,2);await p.waitForTimeout(180);
        if([1440,920,390].includes(width))await p.screenshot({path:out+'/'+(width===1440?'workbench':'sea'+width)+'.jpg',quality:95,fullPage:true});
        assert(await p.evaluate(()=>$('station').clientWidth>0&&!$('wave').clientWidth&&$('results').clientWidth>0&&!$('freq').clientWidth&&!$('speed').clientWidth));
        if([1440,920,390].includes(width)){
          const check=async sel=>{let r=await p.locator(sel).boundingBox();assert(r&&r.x>=-1&&r.x+r.width<=width+1,sel+' at '+width+' '+JSON.stringify(r))};
          await p.click('#quality');await check('#tuner');await p.click('#quality');
          await p.click('#more');await check('#moreList');await p.keyboard.press('Escape');
          await p.click('#extraInputs');await check('#freq');await check('#speed');await p.click('#extraInputs');
          await p.click('#timeTab');await p.click('#arrivals button:nth-child(2)');
          await p.waitForFunction(()=>$('timer').textContent.startsWith('960')&&$('progress').value==='960'&&$('wave').clientWidth>0&&!$('station').clientWidth);
          await p.screenshot({path:out+'/wave'+width+'.jpg',quality:96,fullPage:true});
          await p.click('#joinTab');await p.waitForFunction(()=>$('station').clientWidth>0&&$('wave').clientWidth>0&&paused&&clock===.96);
          await p.waitForTimeout(230);await p.screenshot({path:out+'/joint'+width+'.jpg',quality:96,fullPage:true});
          await p.click('#joinTab');await p.click('#freqTab');await p.click('#arrivals button:nth-child(1)');
          await p.waitForFunction(()=>fftInfo.from===5216&&$('timer').textContent.startsWith('467'));await p.click('#seaTab')
        }
        let dim=await p.evaluate(()=>[document.body.scrollWidth,...[...document.querySelectorAll('nav,header,.read,.sceneBar,.actions')].map(el=>el.scrollWidth-el.clientWidth)]);
        assert(dim[0]<=width&&dim.slice(1).every(n=>n<=2),'overflow '+width+' '+dim);
      }
   }
   if(!fallback){
      await p.evaluate(()=>$('gl').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
      await p.waitForFunction(()=>ocean===null&&cameraView===2);
   }
   assert(await p.evaluate(()=>$('quality').disabled&&$('feature').disabled&&$('home').disabled&&$('basin').disabled));
   await p.click('#compare');await p.click('#quickWidth [data-width="4"]');
   assert.deepStrictEqual(await p.evaluate(()=>frame.hits.map(h=>h.d).sort()),[500,504]);
   await p.click('#guide');await p.click('#nav16');await p.click('#ctabs button:nth-child(4)');await p.click('#sweepPairs');
   await p.waitForSelector('#pairsCsv:enabled');
   assert.strictEqual(await p.locator('#pairGrid .separate').count(),65);
   await p.keyboard.press('Escape');
   console.log('no WebGL',fallback,errors);assert(!errors.length);await p.close()
 }
 await b.close()
})().catch(e=>{console.error(e);process.exit(1)})