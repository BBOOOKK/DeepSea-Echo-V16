// Shared time selector for the main graph, FFT, event rail and range table.
let plotSpan=1500,echoIndex=0,frequencyMode=false,fftStamp=-1,fftInfo=null,fftCenter=-1;
let fixedGate=false,screenedPeak=null;
// Explain a missing return only if its predicted sample was a real candidate,
// then recover the stronger retained neighbour responsible for exclusion.
function rejectedArrival(){
 if($('preset').selectedIndex!==2||frame.truth.length!==2||unresolvedTie())return null;
 const t=frame.truth.find(t=>!t.hit);
 if(!t)return null;
 const cfg=config(),i=Math.round(t.d*2*F/cfg.speed),limit=frame.tx.length*gateRatio(cfg);
 if(!frame.candidates.includes(i)||frame.hits.some(h=>h.i===i))return null;
 const winner=frame.hits.find(h=>Math.abs(h.i-i)<=limit&&frame.score[h.i]>=frame.score[i]);
 if(!winner)return null;
 return {i,id:t.id,d:i*cfg.speed/(2*F),gap:Math.abs(i-winner.i)/12,limit:limit/12}
}
function updateDetectionNotes(){
 screenedPeak=rejectedArrival();
 const desc=$('gateWhy'),r=screenedPeak;
 desc.hidden=!r;
 desc.textContent=r?'峰距 '+r.gap.toFixed(2)+' ms '+(r.gap<r.limit?'<':'=')+' '+r.limit.toFixed(2)+' ms，保留较强峰。':'';
 const rail=$('listenRail');rail.replaceChildren();
 for(const t of visibleReturns()){
  const m=t.hit;if(!m)continue;
  const b=document.createElement('button');
  b.innerHTML='<em>'+(unresolvedTie()?'单峰':'ABC'[t.id])+'</em><b>'+(m.i/12).toFixed(2)+' ms</b><span>'+m.d.toFixed(2)+' m</span>';
  b.style.setProperty('--signal',colors[t.id]);b.onclick=()=>locateEcho(t.id);rail.append(b)
 }
}
function gateRatio(cfg,hold=fixedGate){return hold?12*.82/cfg.widthMs:minPeakRatio}
function traceLayout(w,h){
 const narrow=w<568, pad=narrow?10:w>1500?27:18;
 const txL=pad,txR=narrow?w-pad:Math.round(w*.24);
 const txT=narrow?6:30,txB=narrow?Math.floor(h*.29):h-28;
 const l=narrow?pad+53:txR+Math.round(Math.max(108,w*.096));
 const sy=narrow?txB+19:6,b=w-pad-5,H=(h-25-sy)/2;
 return {narrow,pad,txL:narrow?l:txL,txR,txT,txB,sy,l,b,W:b-l,H}
}
function transmitSpan(){
 const duration=Math.max(frame.tx.length,reference?.tx.length||0)/12;
 return zoomed?Math.ceil(duration*1.2/2)*2:Math.max(40,duration)
}
function plotTraces(c,w,h,start,pair){
 const linked=$('researchDesk').classList.contains('joined');
 const {narrow,pad,txL,txR,txT,txB,sy,l,b,W,H}=traceLayout(w,h);
 const txSpan=transmitSpan(),fs=narrow?13:(w>1540?22:w>1160?18:w<700?15:16)+(isPresenting()?2:0);
 const scoreScale=Math.max(.001,...frame.score.map(Math.abs),frame.threshold,reference?.scoreScale||0);
 const rxScale=Math.max(.001,...frame.rx.map(Math.abs),reference?.rxScale||0);
 const label=(text,x,y,col,align='left',size=fs,weight=500)=>{
  c.textAlign=align;c.fillStyle=col;c.font=weight+' '+size+'px "Times New Roman","KaiTi","STKaiti",serif';c.fillText(text,x,y)
 };
 const tx=(linked?'#93c2ff':'#244e8c'),rx=(linked?'#6de1cd':'#006e68'),score=(linked?'#ffbd79':'#9a4510'),tick=(linked?'#a1c9d3':'#39576a'),grid=(linked?'#284553':'#ccdcdf');
 const draw=(k,left,right,y,m,scale,col,offset)=>{
  const a=[frame.tx,frame.rx,frame.score][k],width=right-left;
  line(c,left,y,right,y,(linked?'#476577':'#819eaa'));
  if(reference)drawReference(c,k,left,y,width,m,scale,offset);
  c.beginPath();c.strokeStyle=col;c.lineWidth=w>1500?2.1:1.5;
  if(!k||m<=width*6){
   for(let j=0;j<m;j++){let dx=left+width*j/m,dy=y-(a[j+offset]||0)*scale;j?c.lineTo(dx,dy):c.moveTo(dx,dy)}
  }else for(let x=0;x<width;x++){
   let lo=Infinity,hi=-Infinity;
   for(let j=Math.floor(x*m/width);j<Math.floor((x+1)*m/width);j++){
    let v=a[j+offset]||0;lo=Math.min(v,lo);hi=Math.max(v,hi)
   }
   c.moveTo(left+x,y-lo*scale);c.lineTo(left+x,y-hi*scale-.65)
  }
  c.stroke();c.lineWidth=1
 };
 if(narrow){
  label('发射',pad,txB*.5+1,tx);label($('widthMs').value+' ms',pad,txB*.5+15,tx);
  line(c,pad,sy-2,txR,sy-2,grid)
 }else{
  label('发射脉冲',txL,19,tx);
  label((reference&&txR-txL>178?'实线 ':'')+$('widthMs').value+' ms',txR,19,tx,'right',fs,600);
  line(c,txR+pad,5,txR+pad,h-16,grid)
 }
 const n=txR-txL<165?1:2;
 for(let i=0;i<=n;i++){
  const x=txL+(txR-txL)*i/n;
  line(c,x,txT,x,txB,grid);label(i*txSpan/n+(i===n?' ms':''),x,txB+(narrow?12:19),tick,i===0?'left':i===n?'right':'center',narrow?12:fs-1)
 }
 draw(0,txL,txR,(txT+txB)/2,txSpan*12,(txB-txT)*.44,tx,0);
 const nt=W<390?3:6,top=sy+H*.5,bot=sy+H*1.5,mag=.36*H;
 for(let j=0;j<=nt;j++){
  let x=l+W*j/nt;
  line(c,x,sy+4,x,h-24,grid);
  label(String(start+j*plotSpan/nt),x,h-7,tick,j===0?'left':j===nt?'right':'center')
 }
 const left=narrow?pad:txR+pad*1.8;
 label('ms',left,h-7,tick);
 label(narrow?'回波':'接收回波',left,top+4,rx);
 label(narrow?'相关':'相关输出',left,bot+4,score);
 draw(1,l,b,top,plotSpan*12,mag/rxScale,rx,start*12);
 draw(2,l,b,bot,plotSpan*12,mag/scoreScale,score,start*12);
 c.setLineDash([4,4]);line(c,l,bot-frame.threshold*mag/scoreScale,b,bot-frame.threshold*mag/scoreScale,(linked?'#ff9b7699':'#bd653e99'));c.setLineDash([]);
 const marks=frame.hits.filter(h=>h.i>=start*12&&h.i<=(start+plotSpan)*12).sort((a,b)=>a.i-b.i);
 const at=m=>l+(m.i-start*12)*W/(plotSpan*12);
 if(screenedPeak&&detail&&at(screenedPeak)>=l&&at(screenedPeak)<=b){
  const point=screenedPeak,x=at(point),y=bot-mag*frame.score[point.i]/scoreScale;
  const rust=(linked?'#ff927f':'#a43721'),right=x>b-115;
  c.save();c.setLineDash([5,5]);line(c,x,sy+3,x,h-25,(linked?'#ff927f88':'#a4372188'));c.setLineDash([]);
  c.beginPath();c.arc(x,y,fs*.39,0,7);c.fillStyle=(linked?'#082330':'#f5fafb');c.fill();
  c.strokeStyle=rust;c.lineWidth=2.6;c.stroke();
  const side=right?-1:1,xx=x+side*fs*1.15;
  c.lineWidth=1.5;line(c,x+side*fs*.4,y,xx,y,rust);
  label((narrow?'':(+point.d.toFixed(2))+' m · ')+'筛除',xx+side*4,y+fs*.28,rust,right?'right':'left',fs-1,600);
  c.restore()
 }
 const good=marks.filter(m=>m.id!==undefined);
 if(good.length===2&&frame.truth.length===2){
  const x=at(good[0]),x2=at(good[1]),mid=(x+x2)*.5,y=sy+H;
  const dt=((good[1].i-good[0].i)/12).toFixed(2)+' ms';
  const span=Math.max(45,fs*4.3),room=x2-x;
  if(room>6){
   line(c,x,y,x2,y,(linked?'#96c6d4':'#204951'));
   for(const xx of [x,x2])line(c,xx,y-4,xx,y+4,(linked?'#96c6d4':'#204951'));
   const pos=room>span+10?mid:x2+span+9<b?x2+span/2+5:x-span/2-5;
   c.fillStyle=(linked?'#082330':'#f5fafb');c.fillRect(pos-span/2,y-fs*.63,span,fs*1.25);
   label(dt,pos,y+fs*.34,(linked?'#e0f3f6':'#132f42'),'center',fs-1,600)
  }
 }
 for(const [i,m] of marks.entries()){
  const x=at(m),y=bot-mag*frame.score[m.i]/scoreScale,col=[(linked?'#6de1cd':'#006b66'),(linked?'#ffbd79':'#ac4818'),(linked?'#d2b5ff':'#5c3fa7')][m.id]||(linked?'#ff9989':'#a22c20');
  c.setLineDash([3,4]);line(c,x,sy+3,x,h-25,col+'99');c.setLineDash([]);
  c.fillStyle=col;c.strokeStyle=(linked?'#082330':'#f5fafb');c.lineWidth=1.3;c.beginPath();c.arc(x,y,w>1300?5:3.7,0,7);c.fill();c.stroke();c.lineWidth=1;
  if(marks.length>5&&m.id===undefined)continue;
  const name=unresolvedTie()?'峰':'ABC'[m.id]||'?';
  const long=detail&&pair&&W>330&&marks.length<=2;
  const right=x>b-(long?86:25)||(x>l+(long?90:25)&&i===0&&(marks.length===2||screenedPeak?.i>m.i));
  const tag=long?(unresolvedTie()?'':name+' ')+(+m.d.toFixed(2))+' m':name;
  label(tag,x+(right?-8:8),h-29,col,right?'right':'left',fs-1,600)
 }
}
function axisTime(e){
 const w=$('wave').clientWidth,h=$('wave').clientHeight;
 const {txL,txR,txT,txB,sy,l,b,H}=traceLayout(w,h);
 const tx=e.offsetX>=txL&&e.offsetX<=txR&&e.offsetY>=txT&&e.offsetY<=txB;
 if(!tx&&(e.offsetX<l||e.offsetX>b||e.offsetY<sy||e.offsetY>h-22))return null;
 const k=tx?0:e.offsetY<sy+H?1:2,left=tx?txL:l,W=(tx?txR:b)-left;
 const span=tx?transmitSpan():plotSpan,start=tx?0:plotStart;
 let ms=start+span*(e.offsetX-left)/W,peak=null,err=7*span/W;
 if(!tx)for(let v of frame.hits)if(Math.abs(ms-v.i/12)<err){err=Math.abs(ms-v.i/12);peak=v}
 if(peak)ms=peak.i/12;
 const j=Math.min(N-1,Math.round(ms*12)),z=[frame.tx,frame.rx,frame.score][k][j]||0;
 return {ms,k,z,peak,x:left+(ms-start)*W/span,top:tx?txT:sy,bottom:tx?h-txB:23}
}
function traceCaption(pair){
 const hint=$('waveHint'), speed=+$('speed').value;
 if(pair){
  const dt=2000*Math.abs(targets[1].d-targets[0].d)/speed;
  const cutoff=gateRatio(config())*+$('widthMs').value;
  hint.innerHTML=screenedPeak?'峰距 <b>'+screenedPeak.gap.toFixed(2)+'</b> ms '+(screenedPeak.gap<screenedPeak.limit?'&lt;':'=')+' <b>'+cutoff.toFixed(2)+'</b> ms，弱峰被筛除':
   isPresenting()?(unresolvedTie()?'单峰位于中点　<b>'+(+frame.hits[0].d.toFixed(2))+'</b> m':'斜距差 <b>'+Math.abs(targets[1].d-targets[0].d).toFixed(1)+'</b> m'):'时延差 <b>'+dt.toFixed(2)+'</b> ms　·　最小峰距 <b>'+cutoff.toFixed(2)+'</b> ms';
  hint.title='两条路径往返时延之差 = 2 × 斜距差 ÷ 声速。间距不超过所设最小峰距 时只保留较强峰，波形重叠也会影响结果。';
 }else{
  hint.textContent='点击波形或测距结果定位回波';hint.removeAttribute('title')
 }
}
function unresolvedTie(){
 const {hits,truth}=frame;
 return truth.length===2&&hits.length===1&&
  Math.abs(truth[0].d+truth[1].d-2*hits[0].d)<1e-8
}
function visibleReturns(){
 if(unresolvedTie())return [{id:0,hit:frame.hits[0]}];
 return frame.truth.filter(t=>t.hit).sort((a,b)=>a.hit.i-b.hit.i)
}
function observeFrame(){
 updateDetectionNotes();
 const matched=visibleReturns();
 const rail=$('arrivals');rail.replaceChildren();
 let last=-2;
 for(const t of matched){
  const item=document.createElement('button'),q=t.hit.i/N;
  item.style.setProperty('--where',(100*q).toFixed(4)+'%');
  item.style.setProperty('--echo',colors[t.id]);item.dataset.id=t.id;
  item.textContent=unresolvedTie()?'峰':'ABC'[t.id];item.title=(unresolvedTie()?'单峰，与两条设定斜距等距 · ':'定位 '+item.textContent+' 的回波 · ')+(t.hit.i/12).toFixed(2)+' ms';
  item.setAttribute('aria-label',item.title);
  item.onclick=()=>locateEcho(t.id);
  if(q-last<.055)item.className='offset';
  last=q;rail.appendChild(item)
 }
 $('trackPeak').disabled=!matched.length;
 let pair=$('preset').selectedIndex===2;
 $('quickWidth').hidden=!pair;
 if(pair){
   $('quickWidth').querySelector('span').textContent='斜距差 '+Math.abs(targets[1].d-targets[0].d).toFixed(1).replace(/\.0$/,'')+' m';
   $('quickWidth').querySelectorAll('button').forEach(b=>{const on=fixedGate?b.id==='holdGate':b.dataset.width===$('widthMs').value;b.classList.toggle('picked',on);b.setAttribute('aria-pressed',on)})
 }
 
 hoverSample=hoverBin=lockedBin=null;$('probe').hidden=true;fftCenter=-1;
}
function locateEcho(id){
 let item=unresolvedTie()?visibleReturns()[0]:frame.truth[id];if(!item?.hit)return;lockedBin=null;
 echoIndex=id;window.updateTrace?.();
 seek(item.hit.i/F);
 $('results').querySelectorAll('tr[data-ms]').forEach(tr=>tr.classList.toggle('echo-active',Math.abs(Number(tr.dataset.ms)-clock*1000)<.01));
 $('arrivals').querySelectorAll('button').forEach(b=>b.classList.toggle('active',Number(b.dataset.id)===id));
 plots()
}
function setDomain(f){
 frequencyMode=f;hoverSample=hoverBin=lockedBin=null;
 $('probe').hidden=true;$('waveHint').removeAttribute('title');
 for(const [i,q] of ['timeTab','freqTab'].entries()){
   $(q).classList.toggle('picked',i===+f);$(q).setAttribute('aria-pressed',String(i===+f))
 }
 $('syncLine').hidden=f;$('detail').hidden=$('zoom').hidden=f;$('trackPeak').hidden=!f;
 $('timePanel').classList.toggle('fftMode',f);
 $('waveHint').textContent=f?'64 ms 滑动窗':'点击波形或结果行定位回波';
 if(frame)plots()
}
function computeSlice(sample,signal=frame.rx){
 const from=Math.max(0,Math.min(N-768,sample-384)),a=signal.subarray(from,from+768);
 const mag=spectrum(Float64Array.from(a,(v,i)=>v*(.5-.5*Math.cos(2*Math.PI*i/767))),4096);
 let pk=0;
 for(let i=1;i<mag.length;i++)if(mag[i]>mag[pk])pk=i;
 return {a,from,mag,pk,hz:pk*F/4096,amp:mag[pk]*(pk?4:2)/767};
}
function plotFrequency(force,stamp=performance.now()){
 const linked=$('researchDesk').classList.contains('joined');
 if(!frame||!frequencyMode)return;
 let sample=Math.round(clock*F);
 if(!force&&((!paused&&stamp-fftStamp<39)||fftCenter===sample))return;
 let [c,w,h]=fit($('wave'));if(!w||!h)return;
 fftCenter=sample;fftStamp=stamp;
 const m=fftInfo=computeSlice(sample),{mag,a,from,pk,hz,amp}=m;
 const ref=reference?computeSlice(sample,reference.rx):null;
 const pad=w<540?13:w>1440?32:21,fs=w<540?12:w>1350?21:w>800?17:14,L=pad,R=w-pad,split=w*.414,t=36,bt=h-27,ht=bt-t;
 const label=(txt,x,y,col=(linked?'#c4dae4':'#2d4960'),align='left',s=fs)=>{c.fillStyle=col;c.font=s+'px "Times New Roman","KaiTi","STKaiti",serif';c.textAlign=align;c.fillText(txt,x,y)};
 c.clearRect(0,0,w,h);
 function ticks(x0,x1,count,f,mid){
   for(let i=0;i<=count;i++){
    let x=x0+(x1-x0)*i/count;
    line(c,x,t,x,bt,(linked?'#284553':'#bbced5'));label(f(i),x,h-9,(linked?'#aacad4':'#2c4d61'),i===count?'right':i?'center':'left')
   }
   for(let i=0;i<=4;i++)line(c,x0,t+i*ht/4,x1,t+i*ht/4,i===2&&mid?(linked?'#547685':'#6b8999'):(linked?'#305461aa':'#bbced588'))
 }
 const A=split-pad*.5,B=split+pad*1.48,na=w<580?1:w<950?2:4,nb=w<650?3:6;
 ticks(L,A,na,i=>((from/12)+64*i/na).toFixed(1)+(i===na?' ms':''),true);
 ticks(B,R,nb,i=>(6*i/nb)+(i===nb?' kHz':''),false);
 label(w<570?'回波 · 64 ms':'接收回波   ·   64 ms 分析窗',L,22,(linked?'#6de1cd':'#006e68'));
 label(w<735?'幅度谱':'单边幅度谱   ·   Hann 窗',B,22,(linked?'#93c2ff':'#244e8c'));
 label(amp<1e-7?'无信号':(w<540?'峰 ':'窗内谱峰  ')+hz.toFixed(w<540?0:1)+' Hz',R,22,(linked?'#ffc389':'#9c450f'),'right',fs+1);
 line(c,split+pad*.45,t-18,split+pad*.45,h-11,(linked?'#476577':'#92aeba'));
 c.lineJoin='round';
 function series(seq,xs,xe,ys,max,scale,col,fill){
   c.beginPath();for(let i=0;i<seq.length;i++){let x=xs+(xe-xs)*i/seq.length,y=ys-scale*seq[i]/max;i?c.lineTo(x,y):c.moveTo(x,y)}
   c.lineWidth=1.32;c.strokeStyle=col;c.stroke();
   if(fill){c.lineTo(xe,ys);c.lineTo(xs,ys);c.closePath();const g=c.createLinearGradient(0,t,0,bt);g.addColorStop(0,(linked?'#72b3ff70':'#426fac70'));g.addColorStop(1,(linked?'#86c7ff08':'#426fac0b'));c.fillStyle=g;c.fill()}c.lineWidth=1
 }
 const rawScale=Math.max(.18,...a.map(Math.abs),...(ref?ref.a.map(Math.abs):[]));
 const spectrumScale=Math.max(3,mag[pk],ref?ref.mag[ref.pk]:0);
 if(ref){
  c.save();c.setLineDash([6,4]);c.globalAlpha=.85;
  series(ref.a,L,A,(t+bt)*.5,rawScale,ht*.43,(linked?'#d7baff':'#7d50a9'),false);
  series(ref.mag,B,R,bt,spectrumScale,ht*.86,(linked?'#d7baff':'#7d50a9'),false);
  c.restore()
 }
 series(a,L,A,(t+bt)*.5,rawScale,ht*.43,(linked?'#6de1cd':'#00746b'),false);
 series(mag,B,R,bt,spectrumScale,ht*.86,(linked?'#93c2ff':'#244e8c'),true);
 if(lockedBin!==null){
  const x=B+(R-B)*lockedBin/2048;
  line(c,x,t,x,bt,(linked?'#dcf5f8':'#0d3642'));c.fillStyle=(linked?'#dcf5f8':'#0d3642');c.beginPath();c.arc(x,bt-ht*.86*mag[lockedBin]/spectrumScale,4,0,7);c.fill()
 }
 const X=B+(R-B)*hz/6000,Y=bt-ht*.86*mag[pk]/spectrumScale;
 if(amp>1e-7){
   c.setLineDash([3,3]);line(c,X,t,X,bt,(linked?'#ffbd79a0':'#b76408a0'));c.setLineDash([]);
   c.fillStyle=(linked?'#ffbd79':'#b76408');c.beginPath();c.arc(X,Y,3.7,0,7);c.fill()
 }
 let ux=L+(A-L)*(sample-from)/768;
 line(c,ux,t,ux,bt,(linked?'#daecefb0':'#12384eb0'));
 if(force||hoverSample!==null)updateReadout(true);
 $('waveHint').textContent='设定载频 '+$('freq').value+' Hz　·　窗起点 '+(from/12).toFixed(1)+' ms';
}
function mountAnalysis(){

 $('timeTab').onclick=()=>setDomain(false);$('freqTab').onclick=()=>setDomain(true);
 $('trackPeak').onclick=()=>{let first=visibleReturns()[0];if(first)locateEcho(first.id)};
 $('quickWidth').querySelectorAll('button').forEach(b=>b.onclick=()=>{
  fixedGate=b.id==='holdGate';$('widthMs').value=b.dataset.width||4;refresh();
  let hit=visibleReturns()[0];if(hit)locateEcho(hit.id)
 });
 let W=$('wave'),probe=$('probe');
 W.onpointerleave=clearProbe;
 W.onpointermove=e=>{
  const m=frequencyMode?fftPointer(e):axisTime(e);
  if(!m)return clearProbe();
  hoverSample=frequencyMode?(m.sample??null):Math.min(N-1,Math.round(m.ms*12));
  hoverBin=m.bin??null;
  if(!frequencyMode&&m.k===0){
   $('cursorValue').textContent='发射 '+(hoverSample/12).toFixed(2)+' ms　振幅 '+m.z.toFixed(3)+'　载频 '+$('freq').value+' Hz';
   $('cursorValue').title='独立发射时间轴'
  }else updateReadout(true);
  probe.style.setProperty('--probeTop',(m.top??3)+'px');
  probe.style.setProperty('--probeBottom',(m.bottom??24)+'px');
  probe.hidden=false;
  probe.style.left=m.x+'px';probe.classList.toggle('mirror',m.x>W.clientWidth-180);
  probe.querySelector('strong').textContent=frequencyMode?
   (m.bin!==undefined?(m.bin*F/4096).toFixed(1)+' Hz':(m.sample/12).toFixed(2)+' ms'):
   (m.peak?('ABC'[m.peak.id]||'峰')+'  ':'')+m.ms.toFixed(2)+' ms  ·  '+m.z.toFixed(3);
 };
 W.onclick=e=>{
   const m=frequencyMode?fftPointer(e):axisTime(e);if(!m)return;
   clearProbe();
   if(frequencyMode){
    lockedBin=m.bin??null;seek(m.sample===undefined?clock:m.sample/F);plots();
    return
   }
   if(m.peak?.id!==undefined)locateEcho(m.peak.id);else seek(Math.round(m.ms*12)/F)
 };
 $('results').onclick=e=>{const row=e.target.closest('tr[data-ms]');if(row)locateEcho(row.rowIndex-1)};
 $('results').onkeydown=e=>{if(['Enter',' '].includes(e.key)&&e.target.closest('tr[data-ms]')){e.preventDefault();locateEcho(e.target.closest('tr').rowIndex-1)}};
 document.addEventListener('keydown',e=>{
   if(e.repeat||e.altKey||e.metaKey||e.ctrlKey||film>=0||document.querySelector('dialog[open]')||e.target.closest('input,select,textarea,[contenteditable]'))return;
   let q=e.key.toLowerCase();
   if('abc'.includes(q)&&q.length===1)locateEcho('abc'.indexOf(q));
   if(e.code==='Space'&&!e.target.closest('button')){e.preventDefault();run(paused)}
 });
}// Only deterministic acquisition inputs are persisted. References are reconstructed on demand.
let reference=null;
const captureKey='echo80.snapshots.v1';
function captureSettings(){
 return {preset:$('preset').selectedIndex,cfg:config(),seed,targets:targets.map(t=>({...t})),
  cursor:clock,fixedGate,index:echoIndex,detail,zoomed,domain:frequencyMode}
}
function isCapture(q){
 return q&&Number.isInteger(q.preset)&&q.preset>=0&&q.preset<5&&Number.isSafeInteger(q.seed)&&
  Array.isArray(q.targets)&&q.targets.length===[2,1,2,2,3][q.preset]&&
  q.targets.every(t=>Number.isFinite(t?.d)&&t.d>0&&t.d<=1000&&Number.isFinite(t.a))&&
  Number.isInteger(q.index)&&q.index>=0&&q.index<q.targets.length&&Number.isFinite(q.cursor)&&q.cursor>=0&&q.cursor<=1.5&&
  controls.every(([key,,lo,hi,step])=>Number.isFinite(q.cfg?.[key])&&q.cfg[key]>=lo&&q.cfg[key]<=hi&&
   Math.abs(Math.round((q.cfg[key]-lo)/step)-(q.cfg[key]-lo)/step)<1e-7)
}
function restoreCapture(q){
 setReference(null);fixedGate=!!q.fixedGate;
 $('preset').selectedIndex=q.preset;targets=q.targets.map(t=>({...t}));seed=q.seed;echoIndex=q.index;
 controls.forEach(([key])=>$(key).value=q.cfg[key]);
 detail=!!q.detail;zoomed=!!q.zoomed;
 $('detail').textContent=detail?'全程波形':'放大回波';$('zoom').textContent=zoomed?'恢复发射':'放大发射';
 refresh();setDomain(!!q.domain);seek(q.cursor);
 const hit=frame.truth[echoIndex]?.hit;
 if(hit&&Math.abs(hit.i/F-clock)<1e-7)locateEcho(echoIndex);
 else plots()
}
function setReference(q,index){
 const label=$('overlayLabel');
 if(q){
  const data=simulate(q.cfg,q.seed,q.targets,null,gateRatio(q.cfg,q.fixedGate===true));
  reference={index,tx:data.tx,rx:data.rx,score:data.score,rxScale:Math.max(...data.rx.map(Math.abs)),
   scoreScale:Math.max(...data.score.map(Math.abs))};
  label.textContent='虚线 '+(index+1)+' · '+q.cfg.widthMs+' ms　×'
 }else reference=null;
 label.hidden=!reference;
 if(frame)plots()
}
function mountSnapshots(){
 const panel=$('snapshots'),slots=[null,null,null];
 const records=()=>slots.map((q,i)=>({q,i})).filter(r=>r.q);
 const stop=$('endSequence');
 let next;
 function finish(){clearTimeout(next);stop.hidden=true}
 for(const type of ['pointerdown','keydown','input'])document.addEventListener(type,e=>{if(!stop.hidden&&e.target!==stop)finish()},true);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)finish()});
 stop.onclick=finish;
 $('sequencePlay').onclick=()=>{
  const list=records();
  if(!list.length)return;
  panel.close();let n=0;
  const step=()=>{
   if(n===list.length){finish();return}
   const {q,i}=list[n++];
   restoreCapture(q);
   stop.textContent='快照 0'+(i+1)+'　停止';stop.hidden=false;
   next=setTimeout(step,3500)
  };
  step()
 };
 $('reportExport').onclick=()=>exportSequence(records());
 let permanent=false;
 try{
  const saved=JSON.parse(localStorage.getItem(captureKey)||'[]');
  if(Array.isArray(saved))slots.forEach((v,i)=>{if(isCapture(saved[i]))slots[i]=saved[i]});
  permanent=true
 }catch{}
 function show(message=''){
  $('sequencePlay').disabled=records().length<2;$('reportExport').disabled=!records().length;
  const rows=$('snapshotRows');rows.replaceChildren();
  slots.forEach((q,i)=>{
   const line=document.createElement('div'),info=document.createElement('div'),controls=document.createElement('div');
   const title=document.createElement('b'),sub=document.createElement('small');
   title.textContent='0'+(i+1)+'　'+(q?$('preset').options[q.preset].text+' · '+q.cfg.widthMs+' ms':'空快照');
   sub.textContent=q?q.targets.map(t=>t.d).join(' / ')+' m　'+q.cfg.freq+' Hz　σ '+q.cfg.noise.toFixed(2)+'　'+q.cfg.speed+' m/s　峰距 '+(q.cfg.widthMs*gateRatio(q.cfg,!!q.fixedGate)).toFixed(2)+' ms':'可存入一次实验';
   info.append(title,sub);line.append(info,controls);rows.append(line);
   function button(action,text,fn,disabled=false){
    const b=document.createElement('button');b.dataset.action=action;b.dataset.slot=i+1;b.textContent=text;
    b.disabled=disabled;b.onclick=fn;controls.append(b);return b
   }
   button('save',q?'更新':'存入',()=>{
    slots[i]=captureSettings();
    try{localStorage.setItem(captureKey,JSON.stringify(slots));permanent=true}catch{permanent=false}
    if(reference?.index===i)setReference(slots[i],i);
    show('已存入快照 '+(i+1)+'。')
   });
   button('load','恢复',()=>{restoreCapture(q);panel.close()},!q);
   const active=reference?.index===i;
   button('overlay',active?'取消叠加':'叠加',()=>{setReference(active?null:q,i);panel.close()},!q).setAttribute('aria-pressed',active)
  });
  $('snapshotNotice').textContent=message+(permanent?'快照保存在此浏览器。恢复后暂停在记录时刻。':'当前浏览器仅支持本次页面内保存。')
 }
 $('snapshot').onclick=()=>{show();panel.showModal()};
 $('closeSnapshots').onclick=()=>panel.close();
 $('overlayLabel').onclick=()=>setReference(null)
}
function drawReference(c,k,left,y,width,count,scale,start){
 const a=[reference.tx,reference.rx,reference.score][k];
 c.save();c.beginPath();c.strokeStyle='#7d50a9';c.lineWidth=1.7;c.globalAlpha=.86;
 // Keep both extrema in compressed traces. Dashes use a screen-space cadence.
 if(!k||count<=width*5){
  c.setLineDash([6,4]);
  for(let i=0;i<count;i++){
   const x=left+width*i/count,v=y-(a[start+i]||0)*scale;
   i?c.lineTo(x,v):c.moveTo(x,v)
  }
 }else{
  for(let x=0;x<width;x++){
   let hi=0,lo=0;
   for(let j=Math.floor(x*count/width);j<Math.floor((x+1)*count/width);j++){
    const v=a[start+j]||0;hi=Math.max(hi,v);lo=Math.min(lo,v)
   }
   if(x%7<4||hi-lo>.3){c.moveTo(left+x,y-lo*scale);c.lineTo(left+x,y-hi*scale-.7)}
  }
 }
 c.stroke();c.restore()
}

// One absolute sample index drives the probe, the 64 ms FFT and the range table.
let lastReadout=-1,hoverSample=null,hoverBin=null,lockedBin=null;
function updateReadout(force){
 if(!frame||(!force&&hoverSample!==null))return;
 const sample=hoverSample??Math.max(0,Math.min(N-1,frequencyMode&&fftCenter>=0?fftCenter:Math.round(clock*F)));
 if(!force&&sample===lastReadout)return;
 lastReadout=sample;
 const slice=frequencyMode&&fftInfo?fftInfo:computeSlice(sample);
 const bin=frequencyMode?(hoverBin??lockedBin):null;
 const binAmp=bin===null?0:slice.mag[bin]*(bin?4:2)/767;
 const peak=slice.amp<1e-7?'—':slice.hz.toFixed(1)+' Hz';
 const text=(sample/12).toFixed(2)+' ms　回波 '+frame.rx[sample].toFixed(3)+
  (bin===null?'　相关 '+frame.score[sample].toFixed(3)+'　窗内峰 '+peak:
   '　频率 '+(bin*F/4096).toFixed(1)+' Hz　幅度 '+binAmp.toFixed(4));
 $('cursorValue').textContent=text;
 $('cursorValue').title='记录中第 '+(sample+1)+' 个采样点。频谱窗从 '+(slice.from/12).toFixed(2)+' ms 开始，宽 64 ms。'
}
function fftPointer(e){
 const w=$('wave').clientWidth,pad=w<540?13:w>1440?32:21,split=w*.414;
 const left=pad,end=split-pad*.5,start=split+pad*1.48,right=w-pad;
 if(!fftInfo||e.offsetY<28||e.offsetY>$('wave').clientHeight-20)return null;
 if(e.offsetX>=left&&e.offsetX<=end){
  const i=Math.min(767,Math.round((e.offsetX-left)/(end-left)*768));
  return {sample:fftInfo.from+i,x:left+i*(end-left)/768}
 }
 if(e.offsetX>=start&&e.offsetX<=right){
  const bin=Math.min(2047,Math.round((e.offsetX-start)/(right-start)*2048));
  return {bin,x:start+bin*(right-start)/2048}
 }
 return null
}
function clearProbe(){
 hoverSample=hoverBin=null;$('probe').hidden=true;updateReadout(true)
}
// Self-contained, printable HTML. Generate from saved inputs without changing the live desk.
function exportSequence(records){
 let html='<!doctype html><html lang="zh-CN"><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>深海回响 · 实验记录</title><style>body{max-width:960px;margin:3% auto;padding:0 22px;color:#132f43;font:15px/1.65 "Times New Roman","KaiTi","STKaiti",serif}h1{font-size:26px}h2{margin-top:24px;font-size:19px;font-weight:600}article{break-inside:avoid;border-top:1px solid #9fb3bd;margin:22px 0}p{margin:7px 0}small{color:#415f70}b{color:#00695c}svg{width:100%;height:auto;display:block}table{border-collapse:collapse;width:100%;text-align:left}th,td{padding:4px 8px;border-bottom:1px solid #cedde5;font-variant-numeric:tabular-nums}@media print{body{font-size:11pt}h2{margin-top:10px}}</style><body><h1>深海回响　信号时延与卷积实验</h1><p>仿真记录　·　V18.0　·　采样率 12 kHz　·　时长 1.5 s</p><p>斜距 R = cτ / 2。相关输出的局部极大值超过门限后，按强度从大到小保留候选峰，剔除与已保留峰间距不超过设定峰距的候选峰。下图以各次实验的最大绝对值归一化。</p>';
 for(const {q,i} of records){
  const cfg=q.cfg,ratio=gateRatio(cfg,q.fixedGate===true),data=simulate(cfg,q.seed,q.targets,null,ratio,1);
  const {truth,hits,score,candidates,threshold}=data;
  const order=hits.slice().sort((a,b)=>a.i-b.i);
  const gap=truth.length===2?2000*Math.abs(truth[0].d-truth[1].d)/cfg.speed:null;
  const peakScale=Math.max(.001,...score.map(Math.abs),threshold);
  const from=Math.max(0,Math.floor(Math.min(...truth.map(t=>2000*t.d/cfg.speed))-Math.max(15,cfg.widthMs)));
  const to=Math.min(1500,Math.ceil(Math.max(...truth.map(t=>2000*t.d/cfg.speed))+Math.max(15,cfg.widthMs)));
  const at=k=>36+854*(k/12-from)/(to-from);
  let path='';
  for(let j=12*from;j<12*to;j++)path+=(j===12*from?'M':'L')+at(j).toFixed(1)+' '+(69-50*score[j]/peakScale).toFixed(1);
  html+='<article><h2>0'+(i+1)+'　'+$('preset').options[q.preset].text+'　·　'+cfg.widthMs+' ms</h2>'+
   '<p>课堂容差 ±1 m　命中 '+hits.filter(h=>h.id!==undefined).length+' / '+truth.length+'　设定斜距 '+truth.map(t=>t.d).join(' / ')+' m　声速 '+cfg.speed+' m/s　载频 '+cfg.freq+' Hz　噪声标准差 '+cfg.noise+'　种子 '+q.seed+'</p>'+
   '<p>'+(gap===null?'':'两目标理论时延差 '+gap.toFixed(2)+' ms　')+'最小峰距 '+(ratio*cfg.widthMs).toFixed(2)+' ms　门限 '+threshold.toFixed(3)+'　<b>候选 '+candidates.length+'　保留 '+hits.length+'</b></p>'+
   '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 940 159"><path d="M36 69H890" stroke="#9db6c2"/><path d="M36 '+(69-50*threshold/peakScale)+'H890" stroke="#b66a12" stroke-dasharray="4 4"/><path d="'+path+'" fill="none" stroke="#185986" stroke-width="1.25"/>'+
   order.filter(m=>at(m.i)>=36&&at(m.i)<=890).map(m=>'<circle cx="'+at(m.i)+'" cy="'+(69-50*score[m.i]/peakScale)+'" r="3.6" fill="#007d69"/>').join('')+
   '<g font-size="14" fill="#335167"><text x="36" y="148">'+from+' ms</text><text x="463" y="148" text-anchor="middle">局部相关输出　·　虚线为门限，圆点为保留峰</text><text x="890" y="148" text-anchor="end">'+to+' ms</text></g></svg>'+
   '<table><tr><th>保留峰</th><th>往返时延 / ms</th><th>估计斜距 / m</th><th>相关值</th></tr>'+
   order.map((t,j)=>'<tr><td>'+(j+1)+'</td><td>'+(t.i/12).toFixed(3)+'</td><td>'+t.d.toFixed(2)+'</td><td>'+score[t.i].toFixed(4)+'</td></tr>').join('')+'</table>'+
   (order.length?'':'<p>本次未检出峰。</p>')+'</article>'
 }
 html+='<small>合成回波，恒定声速与静止目标。峰数受波形、噪声和筛峰规则共同影响。</small></body></html>';
 const a=document.createElement('a'),href=URL.createObjectURL(new Blob([html],{type:'text/html;charset=utf-8'}));
 a.href=href;a.download='深海回响-实验快照.html';a.click();setTimeout(()=>URL.revokeObjectURL(href),5000)
}
