const {chromium}=require('playwright-core'),url=require('node:url'),path=require('node:path'),assert=require('node:assert/strict');
(async()=>{
 const output=process.argv[3]||"qa";require("fs").mkdirSync(output,{recursive:true});
 const file=url.pathToFileURL(path.resolve(process.argv[2]||'../深海回响-V17.0-2K离线演示.html')).href;
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  for(const fallback of [false,true]){
   const p=await b.newPage({viewport:{width:1920,height:1080},offline:true}),errs=[];
   p.setDefaultTimeout(12000);p.setDefaultNavigationTimeout(60000);
   p.on('pageerror',e=>errs.push(e.message));
   p.on('request',r=>{if(/^https?:/.test(r.url()))errs.push(r.url())});
   if(fallback)await p.addInitScript(()=>{const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(x,...args){return /webgl/.test(x)?null:get.call(this,x,...args)}});
   await p.goto(file+'#campus');
   if(fallback){
    await p.waitForFunction(()=>cameraView===2&&!ocean&&$('coastViews').hidden);
    await p.click('#guide');await p.waitForSelector('dialog[open]');await p.keyboard.press('Escape');
   }else{
    await p.waitForFunction(()=>ocean?.ready&&document.body.classList.contains('onCampus')&&document.body.classList.contains('focus'));
    const lab=await p.evaluate(async()=>{
      await OUCFlags.ready();
      const T=THREE,summary=[];
      for(let side of [-1,0,1,2]){
        const ship=side===2,width=ship?4.8:side?2.4:2.88,height=width/1.5,n=ship?32:36,m=16;
        const g=new T.PlaneGeometry(width,height,n,m),pos=g.attributes.position;
        const update=OUCFlags.cloth(g,{width,height,side:ship?0:side,ship});
        let physical=1,interpolated=1,shortest=1,longest=1,lock=0,minimum=Infinity,maximum=-Infinity,first,loop=0;
        for(let frame=0;frame<=360;frame++){
          update(frame/60);
          if(!frame)first=pos.array.slice();
          if(frame===360)first.forEach((x,k)=>loop=Math.max(loop,Math.abs(pos.array[k]-x)));
          for(let j=0;j<=m;j++){
            const start=(n+1)*j;
            lock=Math.max(lock,Math.abs(pos.getX(start)),Math.abs(pos.getZ(start)),Math.abs(pos.getY(start)-(ship?height:0)+height*j/m));
            let row=0;
            for(let i=start+1;i<=start+n;i++)row+=Math.hypot(pos.getX(i)-pos.getX(i-1),pos.getY(i)-pos.getY(i-1),pos.getZ(i)-pos.getZ(i-1));
            if(frame%2===0&&j%2===0)physical=Math.min(physical,row/width);
            else interpolated=Math.min(interpolated,row/width);
            shortest=Math.min(shortest,row/width);longest=Math.max(longest,row/width);
          }
          minimum=Math.min(minimum,pos.getX(n));maximum=Math.max(maximum,pos.getX(n));
        }
        summary.push({ship,side,physical,interpolated,shortest,longest,lock,loop,minimum,maximum});g.dispose()
      }
      const cv=document.createElement('canvas');cv.width=600;cv.height=400;
      const ctx=cv.getContext('2d',{willReadFrequently:true});
      OUCFlags.draw(ctx,600,400,true);
      const blue=[...ctx.getImageData(1,1,1,1).data];
      OUCFlags.draw(ctx,600,400,false);
      const px=ctx.getImageData(0,0,600,400).data;
      let stars=0,stray=0;
      for(let i=0;i<px.length;i+=4)if(px[i]>183&&px[i+1]>145&&px[i+2]<124){
         stars++;if((i/4)%600>300||i/4>=600*200)stray++
      }
      return {summary,blue,stars,stray}
    });
    assert.deepEqual(lab.blue,[0,64,152,255]);assert(lab.stars>2000&&lab.stray===0);
    for(const f of lab.summary){
      assert(f.physical>.98&&f.interpolated>.94&&f.shortest>.94&&f.longest<1.002&&f.lock<1e-6&&f.loop===0);
      assert(f.ship?f.maximum<0:f.minimum>0)
    }
    console.log('旗帜六秒循环、系边、展向弧长、校旗底色、国旗星区与相对风向通过',JSON.stringify(lab));
    // Reproject the live 3D mesh vertices using exactly the path and focal lengths
    // of the film. Negative gaps indicate overlapping screen bounds.
    const flight=JSON.parse(require('fs').readFileSync(path.join(__dirname,'route.json'),'utf8'));
    assert.equal(flight.length,1921);
    for(const [from,to,range,rate] of [[630,859,19,11],[1047,1130,1,1.3]]){
      const degrees=flight.slice(from,to+1).map(row=>360/Math.PI*Math.atan(.5/row[5]));
      const peak=60*Math.max(...degrees.slice(1).map((x,i)=>Math.abs(x-degrees[i])));
      assert(Math.max(...degrees)-Math.min(...degrees)<range&&peak<rate);
      console.log('水平视场范围与逐帧最大变化率',from,to,Math.min(...degrees),Math.max(...degrees),peak)
    }
    const test=await p.evaluate((flight)=>{
      const T=THREE,cam=new T.PerspectiveCamera(44,16/9,1,16000);
      const land=westCoastCampus(T,new T.Scene());
      const hall=southHall(T,land.root);
      const folds=hall.children.filter(o=>o.material.userData.motion);
      if(folds.length!==5)throw Error('窗帘或讲义缺失');
      function folded(time){
        land.animate(time,1);
        return folds.map(o=>o.geometry.attributes.position.array.slice())
      }
      const start=folded(0),mid=folded(2.78),end=folded(6);
      let motionMin=Infinity,loopMax=0;
      for(let [i,initial] of start.entries()){
        let delta=0;
        for(let j=0;j<initial.length;j++){
           delta=Math.max(delta,Math.abs(mid[i][j]-initial[j]));
           loopMax=Math.max(loopMax,Math.abs(end[i][j]-initial[j]));
        }
        motionMin=Math.min(motionMin,delta)
      }
      if(!(motionMin>.003&&loopMax<1e-5))throw Error('室内风动失配 '+[motionMin,loopMax]);
      land.root.updateMatrixWorld(true);
      const cloth=land.root.children.filter(o=>/^(国旗|校旗)/.test(o.name));
      const ribs=land.root.children.filter(o=>o.geometry?.type==='ExtrudeGeometry'&&o.name==='白色肋架与门厅');
      if(cloth.length!==3||ribs.length!==18)throw Error('旗面或白肋数量不符');
      const point=new T.Vector3();
      function bounds(o){
        let min=1e5,max=-1e5,margin=1e5;
        const pos=o.geometry.attributes.position;
        for(let i=0;i<pos.count;i++){
          point.fromBufferAttribute(pos,i).applyMatrix4(o.matrixWorld).project(cam);
          if(Math.abs(point.z)>1)throw Error('超出裁剪面');
          const px=(1+point.x)*1280,py=(1+point.y)*720;
          min=Math.min(min,px);max=Math.max(max,px);margin=Math.min(margin,px,2560-px,py,1440-py)
        }
        return {min,max,margin}
      }
      const measures={motionMin,loopMax,flags:0,gate:0,flagWidth:1e5,flagInset:1e5,gateInset:1e5,gap:1e5};
      for(const [first,last,objects] of [[630,780,cloth],[1032,1154,ribs]]){
        for(let i=first;i<=last;i++){
          const [x,y,z,yaw,tilt,f,roll]=flight[i];
          cam.position.set(x,y,z);cam.lookAt(x+Math.cos(yaw),y+Math.tan(tilt),z+Math.sin(yaw));
          cam.rotateZ(roll);cam.fov=360/Math.PI*Math.atan(9/(32*f));
          cam.updateProjectionMatrix();cam.updateMatrixWorld(true);land.animate(i/60,1);
          const cells=objects.map(bounds).sort((a,b)=>a.min-b.min),edge=Math.min(...cells.map(c=>c.margin));
          if(objects===cloth){
            measures.flags++;measures.flagWidth=Math.min(measures.flagWidth,...cells.map(c=>c.max-c.min));measures.flagInset=Math.min(measures.flagInset,edge);
            measures.gap=Math.min(measures.gap,cells[1].min-cells[0].max,cells[2].min-cells[1].max)
          }else{
            measures.gate++;measures.gateInset=Math.min(measures.gateInset,edge)
          }
        }
      }
      return measures
    },flight);
    console.log('旗阵和南北两侧门厅投影，画面 2560 × 1440，单位 px',JSON.stringify(test));
    assert(test.flagInset>0&&test.gap>0&&test.gateInset>0&&test.flagWidth>90);
    const shot=name=>p.screenshot({path:path.join(output,name)+'.jpg',quality:97});
    await p.waitForTimeout(750);
    await shot('校园东门');
    await p.mouse.move(913,548);await p.click('#coastShip');await p.waitForTimeout(3600);
    assert.equal(await p.getAttribute('#coastShip','aria-pressed'),'true');
    await shot('校园与科考船');
    await p.mouse.move(540,540);await p.mouse.down();await p.mouse.move(604,568,{steps:6});await p.mouse.up();await p.mouse.wheel(0,-44);
    await p.click('#campusOpen');await p.waitForTimeout(3520);await shot('校园海军路');
    await p.mouse.move(621,300);await p.click('#coastExit');
    assert(await p.evaluate(()=>cameraView===3&&!document.body.classList.contains('onCampus')&&$('gl').getContext('webgl2').getError()===0));
    await p.keyboard.press('Escape');
    await p.evaluate(()=>{view(0);light(2)});
    await p.click('#campusOpen');await p.click('#coastExit');
    assert(await p.evaluate(()=>lightMode===2&&cameraView===3));
   }
   assert.deepEqual(errs,[]);console.log(fallback?'2D fallback OK':'campus entry, both cameras, drag, zoom, exit and light restore OK');await p.close();
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})
