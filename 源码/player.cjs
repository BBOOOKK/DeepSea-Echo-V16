// node player.cjs                 Build the offline classroom player.
// node player.cjs --preview DIR   Use source index.html and a test video under DIR.
const fs=require('fs'),path=require('path'),{pathToFileURL}=require('url');
const {shots,sections,fps,total,motion,warp}=require('./timeline.cjs');
const preview=process.argv[2]==='--preview';
if(preview&&!process.argv[3])throw Error('请提供临时预览目录');
const dir=preview?path.resolve(process.argv[3]):path.resolve(__dirname,'..');
if(preview&&dir===path.resolve(__dirname,'..'))throw Error('临时预览请使用独立目录');
const desk=preview?pathToFileURL(path.resolve(__dirname,'index.html')).href:'./深海回响-V18.0-2K离线演示.html';
// Independent previews never reuse a production poster from an older build.
const previewPoster=path.join(dir,'poster.jpg');
const cover=preview?(fs.existsSync(previewPoster)?previewPoster:path.resolve(__dirname,'封面/flight23.jpg')):path.resolve(__dirname,'封面/flight23.jpg');
const poster=fs.readFileSync(cover).toString('base64');
const seen=new Set();
let frames=0;
for(const s of shots){
 if(s.start!==frames||s.len<=0||seen.has(s.k)||!s.route)throw Error('章节时间轴或实验入口错误 '+s.k);
 frames+=s.len;seen.add(s.k)
}
if(!preview)for(const film of ['五分钟宣传片']){
 const filename='深海回响-V18.0-'+film+'-2K60.mp4';
 if(![filename,"-V18.0-.-2K60.mp4"].some(n=>fs.existsSync(path.join(dir,n))))throw Error('缺少课堂视频 '+filename)
}
if(frames!==total)throw Error('主片时长与章节总长度不一致');
// Store values, never CSS pixel coordinates. The display takes the most recent
// captured frame, including the hold following a real mouse release.
const inputs=JSON.parse(fs.readFileSync(path.join(__dirname,'实操/inputs.json'),'utf8'));
let wall=0,view='',live='';
const takes=inputs.map(({sel,t,state})=>{
 if(sel.startsWith('route ')){live=sel.slice(6);view=live==='quad'?'gap':'pad';wall=1}
 if(sel==='#wall13')wall=1;
 if(sel.includes('data-answer'))view='four';
 if(sel==='#qLock')view='gap';
 if(sel.includes('data-jump9'))view='pad';
 const frame=Math.ceil(t*fps-1e-4),value=Number(view==='gap'?state?.gap:view==='pad'?state?.pad:0);
 if(!preview&&(!Number.isFinite(value)||!shots.some(s=>s.route===live&&s.start<=frame&&frame<s.start+s.len)))throw Error('实操读数或章节错位 '+t+' '+sel);
 const phase=view==='pad'?Number(state?.phi??0):0;
 if(![0,45].includes(phase))throw Error('实操初相无效 '+t);
 return [frame,view,value,wall,phase]
});
if(!preview&&![3.28,9.84,8216,8233,8266,8302,8303,8304].every(n=>takes.some(a=>a[2]===n)))throw Error('缺少实操读数');
if(!preview)for(const [frame,length,phase] of [[13260,8266,0],[13275,8302,0],[13373,8302,0],[13374,8302,45],[13494,8303,45],[13578,8304,45],[13679,8304,45]]){
 const snap=takes.findLast(x=>x[0]<=frame);
 if(snap?.[2]!==length||snap?.[4]!==phase)throw Error('补零接手的点数或初相与录制事件不一致 '+frame)
}
const page=fs.readFileSync(path.join(__dirname,'player.html'),'utf8')
 .replaceAll('PLACEHOLDER_DESK',desk)
 .replace('PLACEHOLDER_POSTER','data:image/jpeg;base64,'+poster)
 .replace('PLACEHOLDER_DURATION',String(total/fps))
 .replace('PLACEHOLDER_TIMELINE',JSON.stringify({shots,sections,fps,total,takes,motion,warp}));
if(/PLACEHOLDER_/.test(page))throw Error('播放器模板中仍有未填项');
fs.mkdirSync(dir,{recursive:true});
fs.writeFileSync(path.join(dir,'深海回响-V18.0-课堂播放.html'),page);
console.log('课堂播放',shots.length,'段',total/fps,'秒',new Set(shots.map(s=>s.route)).size,'种实验入口');
