// 从教学网页直接取得影片机位的三维画面，禁用文字与转场图层。
const {chromium}=require('playwright-core'),fs=require('node:fs'),path=require('node:path'),url=require('node:url'),assert=require('node:assert/strict');
const src=path.dirname(__dirname),dest=path.resolve(process.argv[2]||path.join(src,'qa','片头机位'));
const flight=JSON.parse(fs.readFileSync(path.join(src,'route.json'),'utf8'));
const views=[[0,'黑板发问'],[180,'教室后排'],[318,'飞向窗口'],[402,'飞出教室'],[726,'越过旗阵'],[980,'校名石'],[1086,'回望东门'],[1389,'飞向科考船'],[1728,'前甲板'],[1919,'走近驾驶台']];
(async()=>{
 fs.mkdirSync(dest,{recursive:true});
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 try{
  const p=await b.newPage({viewport:{width:2560,height:1440},deviceScaleFactor:1,offline:true});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,650))});
  await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
  await p.goto(url.pathToFileURL(path.join(src,'index.html')).href+'#film');
  await p.waitForFunction(()=>ocean.ready&&window.validation,null,{polling:100,timeout:45000});
  await p.evaluate(async()=>{
    await OUCFlags.ready();await document.fonts.ready;
    setup(2);window.recording=true;ocean.quality(3);document.body.classList.add('film');
    fit($('sea'));window.cleanFeed=true;window.keelTime=null;
    cameraView=3;film=-1;lightMode=1;ocean.campus(0);
  });
  for(const [f,name] of views){
    const shot=await p.evaluate(({f,at})=>{
      const sec=f/60;
      window.answerBoard14?.(-Math.max(0,1-Math.min(1,sec/.97)));
      window.flightTime=window.outbound=sec;window.departTime=sec-32;window.departFraction=0;window.diveSun=1;
      window.movieCamera=(cam,sy,r)=>{
        const [x,y,z,yaw,tilt,lens,bank]=at;
        cam.position.set(x,y,z);cam.lookAt(x+Math.cos(yaw),y+Math.tan(tilt),z+Math.sin(yaw));
        cam.rotateZ(bank);cam.fov=2*Math.atan(1/(2*r*lens))*180/Math.PI
      };
      ocean.paint(fit($('sea'))[0],2560,1440,sec,false,true);
      const canvas=$('gl'),gpu=canvas.getContext('webgl2');
      return {data:canvas.toDataURL('image/jpeg',.977).split(',')[1],w:canvas.width,h:canvas.height,err:gpu.getError(),asset:ocean.model.details.blenderAsset.revision};
    },{f,at:flight[f]});
    assert.deepEqual(errors,[]);
    assert.deepEqual([shot.w,shot.h,shot.err,shot.asset],[2560,1440,0,'18.0']);
    console.log(f,name,shot.w,shot.h,shot.asset);
    fs.writeFileSync(path.join(dest,name+'.jpg'),Buffer.from(shot.data,'base64'));
  }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
