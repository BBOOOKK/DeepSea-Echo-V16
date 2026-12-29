(()=>{
const D=window.SURVEY,unpack=(s,T)=>new T(Uint8Array.from(atob(s),a=>a.charCodeAt(0)).buffer),P=unpack(D.power,Int16Array),dr=D.speed*.00002;
const median=a=>{let s=Array.from(a).sort((a,b)=>a-b);return (s[Math.floor((s.length-1)/2)]+s[Math.floor(s.length/2)])/2};
const db=a=>10*Math.log10(a),dist=i=>(i+1)*dr,lo=Math.ceil(30/dr)-1,hi=Math.floor(300/dr)-1;
let profiles=D.times.map((t,j)=>{
 let power=Float64Array.from(P.subarray(j*10200,(j+1)*10200),v=>2**(v/256)),out=new Float64Array(power.length);
 const win=Float64Array.from({length:27},(_,i)=>Math.sin(Math.PI*i/26)**2);
 correlate(power,win,out.subarray(13),13);
 let curve=out.map(db),peak=lo,raw=lo;
 for(let i=lo;i<=hi;i++){if(out[i]>out[peak])peak=i;if(power[i]>power[raw])raw=i}
 return {curve,peak,raw,d:dist(peak),contrast:curve[peak]-median(curve.slice(lo,hi+1)),time:t.slice(11,23)}
});
let mid=median(profiles.map(p=>p.d)),delta=median(profiles.slice(1).map((p,i)=>Math.abs(p.d-profiles[i].d))),contrast=median(profiles.map(p=>p.contrast));
const shots=D.noise.map(s=>unpack(s,Float32Array)),obj=[{d:350},{d:720}],cfg={freq:1500,widthMs:12,speed:1500,noise:0},clean=simulate(cfg,56,obj).rx;
let trials=[0,.15,.4,.7].map(noise=>{
 let hit=0,fp=0,err=0;
 let rows=shots.map((a,i)=>{
 let r=simulate({...cfg,noise},56,obj,clean.map((x,j)=>x+noise*a[j])),ok=r.truth.filter(t=>t.hit);
 hit+=ok.length;fp+=r.hits.length-ok.length;for(let t of ok)err+=Math.abs(t.hit.d-t.d);
 return [noise,i<4?'passenger30':'tanker50',(i<4?i:i-4)*1.5,...r.truth.map(t=>t.hit?.d??''),ok.length,r.hits.length-ok.length]});
 return {noise,rows,hit,fp,mae:hit?err/hit:null}
});
// The 32 observations have no independent ground truth. Describe the sample,
 // using linear interpolation between adjacent sorted observations for Q1/Q3.
const ranked=profiles.map(p=>p.d).sort((a,b)=>a-b);
const percentile=q=>{const u=q*(ranked.length-1),k=Math.floor(u);return ranked[k]+(ranked[k+1]-ranked[k])*(u-k)};
const q1=percentile(.25),q3=percentile(.75);
for(const v of trials){
 const counts=g=>g.reduce((n,r)=>n+r[5],0);
 v.groups=[v.rows.filter(r=>r[3]!=='').length,v.rows.filter(r=>r[4]!=='').length,
  counts(v.rows.filter(r=>r[1]==='passenger30')),counts(v.rows.filter(r=>r[1]==='tanker50'))]
}
window.validation={profiles,mid,delta,contrast,trials,dist,lo,hi,q1,q3};

const sea='#65f5d8',gold='#ffbd76',dim='#a4c1d1',lit='#f0faff';
// Thermal by Kristen M. Thyng, matplotlib/cmocean. MIT license in CMOCEAN-LICENSE.txt.
const thermal=["#042333","#042435","#042537","#042539","#05263b","#05273d","#05273f","#052841","#052943","#062945","#062a47","#062b49","#072b4b","#072c4d","#072c50","#082d52","#082e54","#092e56","#092f59","#0a2f5b","#0b305d","#0c3060","#0c3062","#0d3165","#0e3167","#0f326a","#10326c","#12326f","#133372","#143374","#163377","#17337a","#19337c","#1a347f","#1c3482","#1e3484","#1f3487","#21348a","#23348c","#25348f","#273491","#2a3393","#2c3395","#2e3397","#303399","#33339b","#35339c","#37339d","#39339e","#3c339f","#3e349f","#40349f","#4234a0","#4435a0","#4635a0","#4736a0","#49369f","#4b379f","#4d379f","#4e389e","#50399e","#52399d","#533a9d","#553b9d","#563b9c","#583c9c","#593d9b","#5b3d9b","#5c3e9a","#5e3f9a","#5f3f99","#604099","#624198","#634198","#654297","#664397","#674396","#694496","#6a4595","#6c4595","#6d4694","#6e4794","#704794","#714893","#724893","#744992","#754a92","#764a92","#784b91","#794b91","#7a4c91","#7c4d90","#7d4d90","#7e4e90","#804e8f","#814f8f","#83508f","#84508e","#85518e","#87518e","#88528d","#89528d","#8b538d","#8c538c","#8e548c","#8f548c","#90558b","#92558b","#93568b","#95568a","#96578a","#97578a","#995889","#9a5889","#9c5989","#9d5988","#9f5a88","#a05a87","#a25b87","#a35b86","#a55c86","#a65c86","#a85d85","#a95d84","#ab5d84","#ac5e83","#ae5e83","#af5f82","#b15f82","#b26081","#b46080","#b56180","#b7617f","#b8627e","#ba627e","#bb627d","#bd637c","#be637b","#c0647b","#c1647a","#c36579","#c46578","#c66677","#c76676","#c96775","#ca6774","#cc6873","#cd6872","#ce6971","#d06970","#d16a6f","#d36a6e","#d46b6d","#d66c6c","#d76c6b","#d86d6a","#da6e69","#db6e68","#dc6f66","#de7065","#df7064","#e07163","#e17262","#e37260","#e4735f","#e5745e","#e6755d","#e7765b","#e8775a","#ea7859","#eb7958","#ec7956","#ed7a55","#ee7b54","#ee7d53","#ef7e52","#f07f50","#f1804f","#f2814e","#f3824d","#f3834c","#f4854b","#f5864a","#f58749","#f68848","#f68a47","#f78b46","#f78c45","#f88e44","#f88f43","#f99143","#f99242","#f99341","#fa9541","#fa9640","#fa983f","#fb993f","#fb9b3e","#fb9c3e","#fb9e3e","#fb9f3d","#fba13d","#fca33d","#fca43d","#fca63c","#fca73c","#fca93c","#fcaa3c","#fcac3c","#fcae3c","#fcaf3c","#fcb13c","#fbb23d","#fbb43d","#fbb63d","#fbb73d","#fbb93e","#fbbb3e","#fbbc3e","#fabe3f","#fabf3f","#fac140","#fac340","#f9c441","#f9c641","#f9c842","#f8c943","#f8cb43","#f8cd44","#f7ce45","#f7d045","#f7d246","#f6d347","#f6d547","#f5d748","#f5d849","#f4da4a","#f4dc4b","#f3dd4b","#f3df4c","#f2e14d","#f2e24e","#f1e44f","#f1e650","#f0e851","#efe951","#efeb52","#eeed53","#edee54","#edf055","#ecf256","#ebf457","#eaf558","#eaf759","#e9f95a","#e8fa5b"];
let map=document.createElement('canvas');map.width=32;map.height=702;
let mc=map.getContext('2d');
for(let j=0;j<32;j++)for(let y=0;y<map.height;y++){
 const k=lo+Math.floor(y*(hi-lo+1)/map.height),end=lo+Math.floor((y+1)*(hi-lo+1)/map.height);
 let mag=-Infinity;
 for(let i=k;i<end;i++)mag=Math.max(mag,profiles[j].curve[i]);
 const idx=Math.min(255,Math.max(0,Math.round((mag+119)*255/37)));
 mc.fillStyle=thermal[idx];mc.fillRect(j,y,1,1)
}
validation.thermal=thermal;validation.map=map;
function draw(c,index,mode,progress=1,movie=false){
 c.save();c.fillStyle='#061825';c.beginPath();c.roundRect(0,0,1560,530,22);c.fill();
 function type(str,x,y,size=23,color=dim,align='left'){
 c.fillStyle=color;c.textAlign=align;c.font=size+'px '+(movie?'Roman,Kai':'"Times New Roman",KaiTi,STKaiti,serif');c.fillText(str,x,y)}
 function line(x,y,u,v,col,w=1){c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 function point(x,y,color){c.fillStyle=color;c.beginPath();c.arc(x,y,6,0,7);c.fill()}
 function value(a,b,y,col=sea){type(a,1215,y,22);type(b,1215,y+54,43,col)}
 line(1180,38,1180,490,'#224251')
 if(!mode){
 let p=profiles[index],X=j=>94+18*j+9,Y=d=>101+(d-30)*1.3,dbx=v=>795+(v+145)*5;
 type('斜距 (m)',34,55,25,lit);
 const lut=c.createLinearGradient(278,0,571,0);
 for(let j=0;j<256;j+=5)lut.addColorStop(j/255,thermal[j]);
 c.fillStyle=lut;c.fillRect(278,40,293,13);
 type('−119',263,55,20,dim,'right');type('−82 dB',583,55,20,dim);
 type('PING  '+String(index+1).padStart(2,'0')+'   ·   '+p.time+' UTC',733,53,24,lit);
 c.save();c.imageSmoothingEnabled=false;c.beginPath();c.rect(94,101,576*progress,351);c.clip();c.drawImage(map,94,101,576,351);c.restore();
 for(let d of [30,75,120,165,210,255,300]){
 let y=Y(d);line(94,y,670,y,'#b6f8ff29');line(795,y,1145,y,'#a5deed24');type(d,79,y+7,20,dim,'right');type(d,778,y+7,20,dim,'right')}
 for(let j=0;j<32*progress;j++){if(j%5===0)type(j+1,X(j),486,19,dim,'center');point(X(j),Y(profiles[j].d),'#09223bae');c.beginPath();c.arc(X(j),Y(profiles[j].d),j===index?4.2:3.35,0,7);c.fillStyle=lit;c.fill()}
 let xx=X(index),yy=Y(p.d);c.fillStyle='#fff2';c.fillRect(xx-8,101,16,351);
 c.strokeStyle='#e0ffffa0';c.lineWidth=1;c.strokeRect(xx-9,101,18,351);
 c.setLineDash([6,4]);line(xx,yy,1145,yy,'#ffe2a7ca',1.6);c.setLineDash([]);
 c.beginPath();c.arc(xx,yy,9,0,7);c.strokeStyle='#e8ffff';c.lineWidth=2;c.stroke();
 c.beginPath();for(let i=lo;i<=hi;i+=2)c.lineTo(dbx(p.curve[i]),Y(dist(i)));c.strokeStyle=sea;c.lineWidth=1.7;c.stroke();point(dbx(p.curve[p.peak]),yy,gold);
 for(let v of [-140,-120,-100,-80])type(v,dbx(v),486,20,dim,'center');
 type('发射序号',332,516,18);type('窗内平均功率 (dB)',911,516,18)
 value('当前强峰斜距',p.d.toFixed(2)+' m',63,gold);value('当前往返时延',((p.peak+1)*.04).toFixed(2)+' ms',176);
 value('当前峰值与中位数之差',p.contrast.toFixed(2)+' dB',287);
 value('相邻强峰位移中位数',delta.toFixed(2)+' m',401,lit)
 }else{
 let t=trials[index];type('检出率  /  每档 20 次机会',44,57,28,lit);type('逐段匹配  /  目标 A 与 B',707,57,26,lit);
 for(let n=0;n<=4;n++){let y=405-72*n;type(n*25+'%',94,y+7,20,dim,'right');line(108,y,645,y,'#224454')}
 trials.forEach((a,j)=>{let x=143+137*j,h=a.hit*14.4*progress;c.fillStyle=j===index?gold:'#2daca6';c.fillRect(x,405-h,81,Math.max(h,3));type(Math.round(a.hit*5*progress)+'%',x+40,389-h,26,lit,'center');type(a.noise.toFixed(2),x+40,443,23,j===index?gold:dim,'center')});
 type('噪声标准差',313,498,21);type('350 m',829,126,22);type('720 m',982,126,22);
 t.rows.forEach((r,j)=>{let y=166+32*j;type((j<4?'客船 ':'油轮 ')+(j<4?j+1:j-3),705,y,21);for(let k=0;k<2;k++){let v=r[3+k];type(v===''?'漏检':v.toFixed(2),827+k*153,y,22,v===''?gold:sea)}})
 value('噪声标准差',t.noise.toFixed(2),63,gold);value('检出目标',t.hit+' / 20',176);value('误报次数',t.fp,287);value('命中样本平均绝对误差',t.mae===null?'—':t.mae.toFixed(3)+' m',401,lit)
 }
 c.restore()
}
validation.draw=draw;
const panel=document.createElement('dialog');panel.id='verify4';document.body.append(panel);
panel.innerHTML=`<div class="vrow"><b>实测数据验证</b><button id="vclose">关闭　×</button></div>
<div class="vrow"><div><button id="vsea">NOAA　实测回波</button> <button id="vmix">DeepShip　船噪实验</button> <button id="vtest">留出验证</button></div><button id="vcsv">↓　导出 CSV</button></div>
<div class="vrow" id="surveyRead"><p id="vmeta"></p><output id="surveyEquation"></output></div><div class="pan"><canvas id="vchart" width="2340" height="795"></canvas></div>
<div class="vrow"><button id="vplay">▶ 连播</button><input id="vslide" type="range" min="0" max="31" value="0" aria-label="发射序号或噪声档位"><strong id="vnum"></strong></div>
<div id="vstats" role="group" aria-label="分组统计" style="display:flex;flex-wrap:wrap;gap:4px 26px;align-items:center;line-height:1.65;margin:5px 0 7px;font-variant-numeric:tabular-nums"></div><p id="vnote"></p><details><summary>数据来源与计算方法</summary><p id="vmethod"></p></details>`;
let mode=0,index=0,timer=null,canvas=$('vchart'),ctx=canvas.getContext('2d');ctx.scale(1.5,1.5);
function show(){
 $('vsea').classList.toggle('on',!mode);$('vmix').classList.toggle('on',!!mode);
 $('vsea').setAttribute('aria-pressed',!mode);$('vmix').setAttribute('aria-pressed',!!mode);
 const profile=profiles[index],trial=trials[index];
 $('surveyEquation').textContent=mode?
  '检出率 = '+trial.hit+' / 20 = '+(5*trial.hit)+'%':
  'R = '+D.speed.toFixed(3)+' m/s × '+((profile.peak+1)*.00004).toFixed(5)+' s ÷ 2 ≈ '+profile.d.toFixed(2)+' m';
 $('surveyEquation').title=mode?'同一档噪声下，10 段录音各对应两次目标检测机会':'声速（米/秒）乘以往返时延（秒），再除以二';
 $('vslide').max=mode?3:31;$('vslide').value=index;$('vslide').style.setProperty('--pct',index/(mode?3:31)*100+'%');$('vnum').textContent=mode?'σ = '+trials[index].noise.toFixed(2):'PING '+(index+1)+' / 32';
 $('vmeta').textContent=mode?'DeepShip　/　客船 4 段 + 油轮 6 段　 ·　仿真目标 350 m 与 720 m　 ·　1500 Hz　 /　12 ms':'NOAA　/　Bell M. Shimada　 ·　SH2106　 ·　2021.07.10 UTC　 /　EK80　38 kHz　 ·　脉宽 1.024 ms';
 const pair=(u,v)=>'<span style="color:#b8d1de">'+u+'　<b style="color:#c2f9ef;font-size:1.05em;font-weight:500">'+v+'</b></span>';
 $('vstats').innerHTML=mode?
  ['目标 A','目标 B','客船','油轮'].map((label,i)=>pair(label,trial.groups[i]+' / '+[10,10,8,12][i])).join(''):
  pair('32 次强峰斜距','')+pair('下四分位',q1.toFixed(2)+' m')+pair('中位数',mid.toFixed(2)+' m')+pair('上四分位',q3.toFixed(2)+' m');
 $('vnote').textContent=mode?'左右键切换噪声档。按目标和船型分别统计同一批检测机会。每档复用 10 段船噪，匹配容差 4.5 m。误差只统计命中样本。':'白点标出各次最强峰，左右键切换剖面。颜色越亮表示接收功率越强。四分位数描述中间一半的强峰分布。强峰可以来自不同散射体，缺少独立真值时无法估计测距误差。';
 $('vmethod').innerHTML=mode?'<a href="https://github.com/irfankamboh/DeepShip" target="_blank" rel="noopener">DeepShip</a> 的 Passengership/30.wav、Tanker/50.wav 重采样至 12 kHz，每段 1.5 秒，去均值后调幅。调用主场景的 simulate 函数进行相关检测。零噪声为重复对照，误报指未匹配的峰。':'<a href="'+D.url+'" target="_blank" rel="noopener">NOAA 原始文件（约 105 MB）</a> 的前 32 次 ES38B 主动记录。RAW3 保存功率和角度，无载波相位。将功率索引转换为线性功率，以 27 点 Hann 窗滑动相关并按窗权重和归一，取 30–300 m 内的最大值。按窗中心计时，每点 40 μs，首点为一个采样间隔。斜距 = 文件环境声速 1479.952 m/s × 往返时延 ÷ 2。热图把每个距离区间内的最大窗功率映射到 cmocean thermal 色标（−119 至 −82 dB），越界值仅在显示时截断。峰值统计使用全部采样点。未校正系统延迟，无独立目标真值。';
 draw(ctx,index,mode);
 const extra=mode?'同一行按目标和船型两种方式计数，两组分母各为 20。':'四分位数在排序后用相邻值线性插值。峰值与背景中位数之差的中位数为 '+contrast.toFixed(2)+' dB。';
 $('vmethod').append(document.createTextNode(' '+extra));
 $('vchart').setAttribute('aria-label',mode?'船噪标准差 '+trials[index].noise+'，匹配 '+trials[index].hit+' 次，共 20 次':'第 '+(index+1)+' 次发射，最强峰斜距 '+profiles[index].d.toFixed(2)+' 米')
}
function stop(){clearInterval(timer);timer=null;$('vplay').textContent='▶ 连播'}
$('real').onclick=()=>{panel.showModal();show()};
$('vclose').onclick=()=>panel.close();panel.onclose=stop;
$('vsea').onclick=$('vmix').onclick=e=>{stop();mode=+(e.target.id==='vmix');index=mode?2:0;show()};
$('vslide').oninput=e=>{stop();index=+e.target.value;show()};
function selectAt(e){
 const x=e.offsetX/canvas.clientWidth*1560;
 if(!mode&&x>=94&&x<670||mode&&x>=115&&x<663){
  stop();const next=Math.floor(mode?(x-115)/137:(x-94)/18);
  if(index!==next){index=next;show()}
 }
}
canvas.onclick=selectAt;
canvas.onpointermove=e=>{if(e.buttons===1&&e.pointerType==='mouse')selectAt(e)};
panel.addEventListener('keydown',e=>{
 if(e.target===$('vslide')||e.altKey||e.metaKey||e.ctrlKey||!['ArrowLeft','ArrowRight'].includes(e.key))return;
 e.preventDefault();stop();index=Math.max(0,Math.min(mode?3:31,index+(e.key==='ArrowRight'?1:-1)));show()
});
$('vplay').onclick=()=>{if(timer)return stop();$('vplay').textContent='Ⅱ 暂停';timer=setInterval(()=>{index=(index+1)%(mode?4:32);show()},mode?1750:550)};
$('vcsv').onclick=()=>{let a=document.createElement('a'),rows=mode?[['噪声标准差','录音','起点_s','A_m','B_m','命中','误报'],...trials.flatMap(t=>t.rows)]:[['ping','UTC','往返_ms','强峰斜距_m','峰与中位数差_dB','相邻绝对位移_m'],...profiles.map((p,j)=>[j+1,D.times[j],(p.peak+1)*.04,p.d,p.contrast,j?Math.abs(p.d-profiles[j-1].d):''])];a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.join(',')).join('\r\n')],{type:'text/csv'}));a.download=mode?'DeepShip.csv':'SH2106.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};
})();