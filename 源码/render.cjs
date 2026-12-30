/* Render against the actual offline dashboard in Chrome or Edge. WebCodecs emits H.264. */
const {chromium}=require('playwright-core'),fs=require('fs'),url=require('url'),path=require('path');
const timeline=require('./timeline.cjs');
const mode=process.argv[2]||'review',segments=process.argv[3]||'';
(async()=>{
 const b=await chromium.launch({channel:process.env.ECHO_BROWSER||(process.platform==='win32'?'msedge':'chrome'),headless:true});
 const p=await b.newPage({viewport:{width:2560,height:1440},deviceScaleFactor:1});
 await p.context().setOffline(true);
 const errors=[];p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,900));if(!m.text().includes('ReadPixels'))console.log(m.text().slice(0,450))});
 p.on('pageerror',e=>{errors.push(e.message);console.log('pageerror',e.message)});
 await p.addInitScript(()=>window.requestAnimationFrame=()=>0);
 await p.goto(url.pathToFileURL(path.resolve('index.html')).href+'#film');
 await p.addScriptTag({path:require.resolve('mp4-muxer')});
 await p.waitForFunction(()=>ocean.ready&&window.validation,null,{polling:100,timeout:40000});
 fs.mkdirSync('qa',{recursive:true});
 if(!['review','stills','chapter','final'].includes(mode))throw Error('选择 review / stills / chapter / final');
 const out='qa/'+(mode==='chapter'?'chapter-'+Number(segments):'master')+'.mp4';
 let fd=['final','chapter'].includes(mode)?fs.openSync(out,'w'):null;
 await p.exposeFunction('stream',(s,pos)=>{const data=Buffer.from(s,'base64');let n=0;while(n<data.length)n+=fs.writeSync(fd,data,n,data.length-n,pos+n)});
 await p.exposeFunction('saveImg',(name,data)=>fs.writeFileSync('qa/'+name,Buffer.from(data.split(',')[1],'base64')));
 await p.addScriptTag({path:path.resolve('lecture.js')});
 const footage=JSON.parse(fs.readFileSync('实操/inputs.json','utf8'));
 await p.exposeFunction('readTake',j=>'data:image/jpeg;base64,'+fs.readFileSync('实操/'+footage[j].name).toString('base64'));
 const reports=await p.evaluate(x=>produce(x),{...timeline,footage,previs:JSON.parse(fs.readFileSync('建模/LibTV下降轨迹.json','utf8')),flight:JSON.parse(fs.readFileSync("route.json","utf8")),track:JSON.parse(fs.readFileSync("建模/镜头轨迹.json","utf8")),mode,segments});
 if(fd!==null)fs.closeSync(fd);
 if(mode==='final'||mode==='chapter'){const hash=require('crypto').createHash('sha256');
 for(const name of ['lecture.js','timeline.cjs','建模/LibTV下降轨迹.json','route.json','建模/镜头轨迹.json','实操/inputs.json',...footage.map(o=>'实操/'+o.name)])hash.update(fs.readFileSync(name));
 reports.timelineAndInputSha256=hash.digest('hex');}
 await b.close();
 fs.writeFileSync('qa/film-'+mode+'.json',JSON.stringify(reports,null,2));
 if(errors.length||reports.error||reports.overflow.length||!reports.model||reports.sunVectorError>1e-6)throw Error(JSON.stringify({errors,reports}));
 if(mode==='chapter'&&(reports.count!==timeline.shots[Number(segments)-1].len||reports.error||reports.overflow.length))throw Error('incomplete chapter');
 if(mode==='final'){
    if(reports.count!==timeline.total||reports.error||reports.overflow.length)throw Error(JSON.stringify(reports));
    console.log('已生成无声画面 qa/master.mp4，接着运行 python soundstage.py 合成环境声');
    fs.writeFileSync('../深海回响-V17.0-中文字幕.srt','\uFEFF'+timeline.srt);
 }
 console.log('report',JSON.stringify(reports).slice(0,500));
})().catch(e=>{console.error(e);process.exit(1)})