// In-place radix-2 transform. Time is in samples, frequency in Hz.
function fourier(x,imag,inverse=false){
 const N=x.length,y=imag||new Float64Array(N);
 for(let i=1,j=0;i<N;i++){
 let bit=N>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;
 if(i<j){[x[i],x[j]]=[x[j],x[i]];[y[i],y[j]]=[y[j],y[i]]}
 }
 for(let l=2;l<=N;l*=2){
 let a=(inverse?2:-2)*Math.PI/l,cs=Math.cos(a),sn=Math.sin(a);
 for(let i=0;i<N;i+=l){let r=1,s=0;
 for(let j=i;j<i+l/2;j++){
 let k=j+l/2,p=x[k]*r-y[k]*s,q=x[k]*s+y[k]*r;
 x[k]=x[j]-p;y[k]=y[j]-q;x[j]+=p;y[j]+=q;
 let u=r*cs-s*sn;s=r*sn+s*cs;r=u
 }}
 }
 if(inverse)for(let i=0;i<N;i++){x[i]/=N;y[i]/=N}
 return [x,y]
}
function spectrum(a,M=32768){
 let x=new Float64Array(M);x.set(a);let [,y]=fourier(x);
 return Float64Array.from(x.subarray(0,M/2),(v,i)=>Math.hypot(v,y[i]))
}
function applyBand(a,fc,bw){
 const M=32768,x=new Float64Array(M);x.set(a,5000);let [,y]=fourier(x);
 let response=new Float64Array(M/2);
 for(let i=0;i<M;i++){
 let d=Math.abs(Math.min(i,M-i)*F/M-fc);
 let h=d<bw*.4?1:d>=bw*.6?0:.5+.5*Math.cos(Math.PI*(d/bw-.4)*5);
 if(i<M/2)response[i]=h;x[i]*=h;y[i]*=h
 }
 fourier(x,y,true);return [x.slice(5000,5000+N),response]
}
// The workbench P listener yields to open dialogs. Scope this shortcut to
// the active course only and keep text entry and browser shortcuts intact.
document.addEventListener('keydown',e=>{
 if(e.repeat||e.altKey||e.ctrlKey||e.metaKey||e.isComposing||e.key.toLowerCase()!=='p')return;
 if(e.target.closest('input:not([type=range]),select,textarea,[contenteditable]'))return;
 const trigger=document.querySelector('#dlg.course[open] #wall13');
 if(!trigger||!trigger.getClientRects().length)return;
 e.preventDefault();trigger.click()
});
function course(tab=0,compare=false){
 const dlg=$('dlg'),cfg=config(),src=frame,L=src.tx.length;
 let paint=()=>{},loop=0,selected=0,playing=true,epoch=0;
 const C='#52e4d3',A='#ffbc71',B='#a8bbff';
 dlg.classList.add('course');
 modal('<h2>信号实验室<button id="wall13" aria-keyshortcuts="P" aria-pressed="false" title="切换投影（P）">投影</button><button id="controlMode" hidden></button></h2><div id="ctabs">'+['卷积演示','时频联动','带通滤波','距离分辨力','相位干涉','脉宽与筛峰','卷积定理'].map((t,i)=>'<button>'+t+'</button>').join('')+'</div><div id="labBody"></div>');
 window.placeLabNav?.();
 window.mountLabDirectory16?.();
 dlg.classList.remove('wall13');
 const wall=$('wall13');
 wall.onclick=()=>{
  const large=dlg.classList.toggle('wall13');
  wall.setAttribute('aria-pressed',large);wall.textContent=large?'退出投影':'投影';
  dlg.scrollTop=0;requestAnimationFrame(()=>{window.dispatchEvent(new Event('resize'));paint()})
 };
 const root=$('labBody'),tabs=[...$('ctabs').children];
 const graph=(id,name)=>'<div class="trace"><b>'+name+'</b><canvas id="'+id+'" aria-label="'+name+'"></canvas></div>';
 function chart(id,data,lo,hi,units,opts={}){
 const [c,w,h]=fit($(id)),l=46,r=w-16,top=11,bot=h-24,W=r-l,H=bot-top;
 c.clearRect(0,0,w,h);let Y=v=>bot-H*(v-(opts.min??-1))/((opts.max??1)-(opts.min??-1)),X=v=>l+W*(v-lo)/(hi-lo);
 const fs=w<540?11:w>1320?16:w>910?14:13,divs=w<560?2:w<800?4:opts.divs||6;
 c.font=fs+'px "Times New Roman",KaiTi,STKaiti,serif';
 for(let i=0;i<=divs;i++){
  let v=lo+(hi-lo)*i/divs,x=X(v);
  line(c,x,top,x,bot,'#254250');c.textAlign=i===0?'left':i===divs?'right':'center';
  c.fillStyle='#aac4d5';c.fillText(v.toFixed(opts.dec||0)+(i===divs?' '+units:''),x,h-5)
 }
 line(c,l,Y(0),r,Y(0),'#526478');
 c.textAlign='right';for(let val of [opts.max??1,opts.min??-1]){c.fillText(Math.abs(val)>10?val.toFixed(0):val.toFixed(2),l-7,Y(val)+4)}
 if((opts.min??-1)<0&&H>48)c.fillText('0',l-7,Y(0)+4);
 c.save();c.beginPath();c.rect(l,0,W,bot+1);c.clip();
 if(opts.band){
  let [start,end]=opts.band.map(X);
  c.fillStyle='#ffcd782a';c.fillRect(start,top,end-start,H);
  for(const x of [start,end])line(c,x,top,x,bot,'#ffcd78b0')
 }
 for(let [arr,color] of data){
 c.beginPath();c.strokeStyle=color;c.lineWidth=w>1320?1.85:1.45;
 for(let i=0;i<arr.length;i++){if(!Number.isFinite(arr[i]))continue;let x=l+i/(arr.length-(opts.inclusive?1:0))*W;i?c.lineTo(x,Y(arr[i])):c.moveTo(x,Y(arr[i]))}c.stroke()}
 c.lineWidth=1;if(opts.threshold){c.setLineDash([3,5]);line(c,l,Y(opts.threshold),r,Y(opts.threshold),'#e4f1ff99');c.setLineDash([])}for(let [x,a,col] of opts.spikes||[]){line(c,X(x),Y(0),X(x),Y(a),col);c.fillStyle=col;c.beginPath();c.arc(X(x),Y(a),4,0,Math.PI*2);c.fill()}
 if(opts.cursor!==undefined)line(c,X(opts.cursor),0,X(opts.cursor),bot,A);
 for(const [t,v,col] of opts.points||[]){
  c.beginPath();c.arc(X(t),Y(v),5.2,0,Math.PI*2);
  c.fillStyle=col;c.fill();c.lineWidth=1.8;c.strokeStyle='#051a28';c.stroke()
 }
 c.restore()
 }
 function choose(i,controlled=false){
 const toggle=$('controlMode');
 toggle.hidden=i<3;
 toggle.textContent=controlled?'返回单项实验':'对照实验　·　'+['容差与精度','固定距离反相','四组同步','补零不足'][i-3];
 toggle.setAttribute('aria-pressed',controlled);
 toggle.onclick=()=>choose(i,!controlled);
 cancelAnimationFrame(loop);tabs.forEach((t,j)=>{t.classList.toggle('chosen',i===j);t.setAttribute('aria-pressed',i===j)});playing=true;epoch=0;
 if(controlled&&i>=3){paint=setupControls(root,i);paint();return}
 if(i>=4){paint=setupTheory(root,i);paint();return}
 let buttons=targets.map((t,j)=>'<option value="'+j+'">目标 '+'ABC'[j]+'　'+t.d.toFixed(1)+' m</option>').join('');
 if(i===0){
 root.innerHTML='<div class="tools"><select id="obj">'+buttons+'</select><button id="playConv">暂停</button><button id="atPeak" title="定位所选路径的最大正向样值">定位波峰</button><input aria-label="卷积时刻" type="range" id="lag" min="0" max="1000" value="400"><output id="sum"></output></div>'+graph('slide','反转平移后的 x(t − τ)　·　竖线是 h(τ) 的冲激，白点是取样值')+graph('sumPlot','卷积输出 y(t)　·　橙点是各条路径加权求和的结果')+'<p id="calc"></p><p>拖动滑块改变时刻 t。每项等于该路径的衰减系数乘以脉冲取样值，颜色与上图冲激对应。切换目标可平移观察窗口。</p>';
 let paths=targets.map(t=>[Math.round(2*t.d*F/cfg.speed),.95/(1+t.d/520)]);
 const terms=paths.map(([,a],j)=>{
  const term=document.createElement('span');term.style.color=colors[j];
  term.title='路径 '+'ABC'[j]+' 的衰减系数 × 当前脉冲取样';
  term.textContent=a.toFixed(3)+' × ';const sample=document.createTextNode('');term.append(sample);
  $('calc').append(j?' + ':'y(t) ≈ ',term);
  return sample
 });
 const result=document.createTextNode('');$('calc').append(result);
 $('obj').value=selected;
 paint=()=>{
 let k=paths[selected][0],st=k-Math.round(.45*L),len=Math.round(2*L),now=st+Math.round(+$('lag').value*len/1000);
 let sampled=paths.map(([p])=>src.tx[now-p]||0);
 let vals=paths.map(([,a],j)=>a*sampled[j]),sum=vals.reduce((x,y)=>x+y,0);
 let output=Float64Array.from({length:len+1},(_,j)=>paths.reduce((v,[p,a])=>v+a*(src.tx[st+j-p]||0),0));
 let x=Float64Array.from(output,(_,j)=>src.tx[now-st-j]||0);
 const bound=Math.max(1,Math.ceil(10*Math.max(...output.map(Math.abs)))/10);
 chart('slide',[[x,C]],st/12,(st+len)/12,'ms',{dec:1,inclusive:true,spikes:paths.map(([p,a],j)=>[p/12,a,colors[j]]),points:paths.map(([p],j)=>[p/12,sampled[j],'#fff'])});
 chart('sumPlot',[[output.map((v,j)=>st+j<=now?v:NaN),B]],st/12,(st+len)/12,'ms',{dec:1,inclusive:true,min:-bound,max:bound,cursor:now/12,points:[[now/12,sum,A]]});
 $('sum').textContent=(now/12).toFixed(2)+' ms';
 terms.forEach((node,j)=>{node.data='('+sampled[j].toFixed(3)+')'});
 result.data=' ≈ '+sum.toFixed(3)
 };
 let progress=400;const step=t=>{if(playing){if(epoch){progress=(progress+Math.min(80,t-epoch)*.085)%1000;$('lag').value=progress}paint()}epoch=t;loop=requestAnimationFrame(step)};
 $('obj').onchange=e=>{selected=+e.target.value;paint()};
 $('playConv').onclick=()=>{$('playConv').textContent=(playing=!playing)?'暂停':'播放'};
 $('lag').oninput=()=>{progress=+$('lag').value;playing=false;$('playConv').textContent='播放';paint()};
 $('atPeak').onclick=()=>{
  const at=src.tx.indexOf(Math.max(...src.tx));
  $('lag').value=Math.round(1000*(at+Math.round(.45*L))/(2*L));$('lag').oninput()
 };
 loop=requestAnimationFrame(step)
 }else if(i===1){
 root.innerHTML='<div class="tools"><select id="obj">'+buttons+'</select><button id="sweep">自动扫描</button><input aria-label="分析窗中心" type="range" min="384" max="17616" id="win"><output id="peak"></output></div>'+graph('allRX','接收信号　·　点击波形选择 64 ms 时间窗')+graph('localRX','选中时段的时域波形')+graph('fftPlot','单边幅度谱　·　橙线标记最强分量')+'<p>浅色区域对应下方两幅图。移动分析窗，比较回波与纯噪声片段。选段乘汉宁窗，补零至 4096 点后做 FFT。补零只细化频率刻度。</p>';
 let peakScale=Math.max(.01,...src.rx.map(Math.abs));
 paint=()=>{let j=+$('win').value,a=src.rx.slice(j-384,j+384);
 let win=a.map((v,k)=>v*.5*(1-Math.cos(2*Math.PI*k/767))),m=spectrum(win,4096).map(v=>2*v/383.5);m[0]/=2;
 let max=Math.max(...m),pk=m.indexOf(max)*F/4096;
 $('peak').textContent=max?'峰值 '+pk.toFixed(1)+' Hz':'无频谱峰';
 chart('allRX',[[src.rx,C]],0,1500,'ms',{min:-peakScale,max:peakScale,band:[j/12-32,j/12+32]});
 chart('localRX',[[a,B]],j/12-32,j/12+32,'ms',{min:-peakScale,max:peakScale,dec:1});
 chart('fftPlot',[[m,C]],0,6000,'Hz',{min:0,max:max*1.11||1,cursor:max?pk:undefined,points:max?[[pk,max,A]]:[]})};
 $('obj').value=selected;$('obj').onchange=()=>{if($('sweep').textContent==='停止扫描')halt();selected=+$('obj').value;$('win').value=Math.round(2*targets[selected].d*F/cfg.speed+L/2);paint()};$('obj').onchange();
 let moving=false,stamp=0;
 function halt(){moving=false;cancelAnimationFrame(loop);$('sweep').textContent='自动扫描'}
 function sweep(t){
 if(!moving)return;
 if(t-stamp>32){let j=+$('win').value;let near=targets.some(t=>Math.abs(2*t.d*F/cfg.speed+L/2-j)<570);
 $('win').value=j+Math.round(Math.min(65,t-stamp)*(near?.49:3.2));paint();stamp=t}
 if(+$('win').value>=17616)halt();else loop=requestAnimationFrame(sweep)
 }
 $('sweep').onclick=()=>{if(moving){halt();return}moving=true;$('sweep').textContent='停止扫描';$('win').value=384;stamp=performance.now();loop=requestAnimationFrame(sweep)};
 $('win').oninput=()=>{halt();paint()};$('allRX').onpointermove=e=>{if(e.buttons===1)$('allRX').onpointerdown(e)};$('allRX').onpointerdown=e=>{halt();$('win').value=Math.round(N*(e.offsetX-46)/($('allRX').clientWidth-62));paint()};
 }else if(i===2){
 root.innerHTML='<div class="tools">中心频率 <input id="fc" aria-label="中心频率" type="range" min="300" max="5300" step="50" value="'+cfg.freq+'"><output id="fcval"></output>带宽 <input aria-label="带宽" id="bw" type="range" min="100" max="3500" step="10" value="150"><output id="bwval"></output>干扰幅度 <input aria-label="干扰幅度" id="strength" type="range" min="0" max="10" step=".1" value="1"><output id="av"></output></div>'+graph('resp','滤波器幅频响应　|H(f)|　·　通带增益 1')+graph('bands','归一化幅度谱　·　橙色为输入，青色为滤波后')+graph('cmp','相关输出　·　虚线为共同门限，红点为滤波后的误报')+'<div id="interference"><button data-amp="1">1 倍干扰</button><button data-amp="9">9 倍干扰</button><button id="inspect" aria-pressed="false">放大干扰段</button></div>'+'<p id="audit"></p><p>干扰从 137.5 ms 开始。试着放大这一段，再将干扰调到 9 倍。即使保留同一通带，滤波后的误报也可能增多。统计始终针对完整记录。</p>';
 let local=false;
 function stats(f){let m=f.truth.filter(x=>x.hit).length;return m+'/'+targets.length+' 匹配，误报 '+(f.hits.length-m)}
 paint=()=>{
 let amp=+$('strength').value;$('av').textContent=amp.toFixed(1);
 for(const b of root.querySelectorAll('[data-amp]'))b.setAttribute('aria-pressed',+b.dataset.amp===amp);
 let a=src.rx.slice(),tone=cfg.freq+Math.round(1800/cfg.widthMs),start=1650;
 for(let j=0;j<L;j++)a[start+j]+=amp*Math.sin(Math.PI*j/(L-1))**2*Math.cos(2*Math.PI*tone*j/F);
 let spec=spectrum(a),gain=Math.max(...spec),initial=simulate(cfg,seed,targets,a);
 let fc=+$('fc').value,bw=+$('bw').value; $('fcval').textContent=fc+' Hz';$('bwval').textContent=bw+' Hz';
 let [b,H]=applyBand(a,fc,bw),after=simulate(cfg,seed,targets,b),post=spectrum(b);
 chart('resp',[[H,C]],0,6000,'Hz',{min:0,max:1.1});
 chart('bands',[[spec.map(v=>v/gain),A],[post.map(v=>v/gain),C]],0,6000,'Hz',{min:0,max:1.04});
 let M=Math.max(1,...initial.score.map(Math.abs),...after.score.map(Math.abs));
 const startMs=local?100:0,endMs=local?190:1500;
 const before=initial.score.subarray(startMs*12,endMs*12),filtered=after.score.subarray(startMs*12,endMs*12);
 const points=after.hits.filter(h=>h.id===undefined&&h.i/12>=startMs&&h.i/12<endMs).map(h=>[h.i/12,after.score[h.i],'#ff877f']);
 if(local) M=1.15*Math.max(initial.threshold,...before.map(Math.abs),...filtered.map(Math.abs));
 chart('cmp',[[before,A],[filtered,C]],startMs,endMs,'ms',{min:-M,max:M,threshold:initial.threshold,points});
 $('audit').textContent='载波 '+cfg.freq+' Hz　干扰 '+tone+' Hz　｜　滤波前 '+stats(initial)+'　→　滤波后 '+stats(after)};
 $('strength').oninput=$('bw').oninput=$('fc').oninput=paint;
 for(const b of root.querySelectorAll('[data-amp]'))b.onclick=()=>{$('strength').value=b.dataset.amp;paint()};
 $('inspect').onclick=()=>{
  local=!local;$('inspect').setAttribute('aria-pressed',local);
  $('inspect').textContent=local?'全程波形':'放大干扰段';paint()
 };
 }else{
 // The grid runs the same detector as the live time trace. Retain just the
 // peaks and the matching outcome, never 108 copies of the sampled signals.
 const widths=[2,4,6,8,12,16,24,32,36],gaps=[1,2,3,4,5,6,8,10,12,16,20,25];
 root.innerHTML='<div class="tools">两目标斜距差 <input type="range" aria-label="目标间隔" min="1" max="25" step=".5" value="4" id="gap"><output id="gapval"></output>脉宽 <input id="dur" aria-label="脉冲宽度" type="range" min="2" max="36" value="12"><output id="durval"></output></div>'+
   '<div class="resolveHead"><button id="sweepPairs" aria-expanded="false" aria-controls="pairs">比较不同间距</button><span>零噪声　·　1500 Hz　·　1500 m/s</span><button hidden id="pairsCsv" disabled>导出 CSV</button></div>'+
   '<div id="resolveView"><div>'+graph('near','局部相关曲线　·　橙线为检测结果，青线为设定斜距')+'<div id="gridWidths"></div><p id="nearMsg"></p><p id="gapInfo" hidden></p></div>'+
   '<div id="pairs" hidden><div class="resolveKey">横轴为斜距差 (m)　纵轴为脉宽 (ms)</div><div id="pairGrid"></div><div class="resolveKey"><span>✓ 分开</span><span>− 未分开</span><span id="pairCount" role="status"></span></div></div></div>'+
   '<p id="pairNote">固定 A 在 500 m。先比较 12 ms 和 4 ms，再改变 B 的斜距。候选峰间距不超过脉宽的 82% 时只保留较强峰。</p>';
 const matrix=$('pairGrid'),table=$('pairs'),toggle=$('sweepPairs'),save=$('pairsCsv');
 const model=(gap,widthMs)=>simulate({speed:1500,widthMs,freq:1500,noise:0},56,[{d:500},{d:500+gap}]);
 const results=new Map(),cells=[];
 function measure(gap,width,r){
   const key=gap+'/'+width;
   if(!results.has(key)){
     const a=r||model(gap,width);
     const hits=a.hits.map(h=>h.d).sort((a,b)=>a-b);
     const matches=a.truth.filter(t=>t.hit).length;
     results.set(key,{gap,width,hits,matches,ok:hits.length===2&&matches===2})
   }
   return results.get(key)
 }
 let lastGap,done=0;
 paint=()=>{
   const gap=+$('gap').value,dur=+$('dur').value;
   $('gapval').textContent=gap+' m';$('durval').textContent=dur+' ms';
   const r=model(gap,dur),stat=measure(gap,dur,r);
   // A short pulse at a small separation uses the film's fixed 486–518 m window.
   const [left,right]=gap<=8&&dur<=12?[486,518]:[470,550],bins=2*F/1500;
   chart('near',[[r.score.subarray(left*bins,right*bins+1),B]],left,right,'m',{inclusive:true,divs:8,min:-1.25,max:1.25,
     spikes:[...r.truth.map(o=>[o.d,-1.1,C]),...r.hits.map(h=>[h.d,1.1,A])]});
   if(table.hidden&&lastGap!==gap)$('gridWidths').innerHTML=widths.map(n=>{
     const {ok}=measure(gap,n);
     return '<button data-ms="'+n+'" style="color:'+(ok?C:A)+'">'+n+' ms<br>'+(ok?'分开':'未分开')+'</button>'
   }).join('');
   if(table.hidden)lastGap=gap;
   for(const b of $('gridWidths').children)b.setAttribute('aria-pressed',+b.dataset.ms===dur);
   const delta=2*gap/1500*1000,limit=minPeakRatio*dur;
   $('nearMsg').textContent='往返时延差 '+delta.toFixed(2)+' ms　　最小峰距 '+limit.toFixed(2)+' ms　　检出 '+r.hits.length+' 个峰　'+stat.hits.map(h=>h.toFixed(2)+' m').join(' / ');
   $('gapInfo').hidden=table.hidden;
   const separation=stat.hits.length===2?((stat.hits[1]-stat.hits[0])*2000/1500).toFixed(2)+' ms':'—';
   $('gapInfo').textContent='检测峰间距 '+separation+'　研究对照 ±'+Math.max(2,dur*1500/4000).toFixed(2)+' m　匹配 '+stat.matches+' / 2';
   if(!table.hidden){
     const errors=r.truth.map(t=>t.hit?Math.abs(t.d-t.hit.d).toFixed(2)+' m':'未匹配');
     $('gapInfo').append(document.createElement('br'),'绝对误差　A  '+errors[0]+'　　 B  '+errors[1])
   }
   for(const cell of cells)cell.b.setAttribute('aria-pressed',cell.g===gap&&cell.w===dur)
 };
 $('gridWidths').onclick=e=>{let b=e.target.closest('button');if(b){$('dur').value=b.dataset.ms;paint()}};
 $('gap').oninput=$('dur').oninput=paint;
 function initGrid(){
   matrix.innerHTML='<span>↘</span>'+gaps.map(g=>'<span>'+g+'</span>').join('');
   for(const w of widths){
     const label=document.createElement('span');label.textContent=w;matrix.append(label);
     for(const g of gaps){
       const b=document.createElement('button');b.disabled=true;b.textContent='·';
       b.dataset.gap=g;b.dataset.width=w;b.onclick=()=>{$('gap').value=g;$('dur').value=w;paint()};
       cells.push({g,w,b});matrix.append(b)
     }
   }
 }
 function compute(){
   if(table.hidden||!table.isConnected||!dlg.open)return;
   const end=performance.now()+15;
   do{
     const {g,w,b}=cells[done++],z=measure(g,w);
     b.textContent=z.ok?'✓':'−';b.className=z.ok?'separate':'merged';
     b.title='斜距差 '+g+' m，脉宽 '+w+' ms，'+(z.ok?'分开':'未分开')+'，检出 '+z.hits.length+' 个峰';
     b.setAttribute('aria-label',b.title);b.disabled=false
   }while(done<cells.length&&performance.now()<end);
   $('pairCount').textContent=done<cells.length?'计算中 '+done+' / '+cells.length:'点击格子查看波形';
   if(done<cells.length)loop=requestAnimationFrame(compute);else save.disabled=false
 }
 toggle.onclick=()=>{
   table.hidden=!table.hidden;save.hidden=table.hidden;
   toggle.setAttribute('aria-expanded',String(!table.hidden));
   toggle.textContent=table.hidden?'比较不同间距':'返回单组实验';
   $('resolveView').classList.toggle('expanded',!table.hidden);
   $('pairNote').textContent=table.hidden?'固定 A 在 500 m。先比较 12 ms 和 4 ms，再改变 B 的斜距。候选峰间距不超过脉宽的 82% 时只保留较强峰。':
   '此页按脉宽调整容差，课堂固定 ±1 m。检出两峰且两目标均在容差内匹配，记为“分开”。试选 4 m、8 ms，对比设定时延差与检测峰间距。';
   cancelAnimationFrame(loop);
   if(!table.hidden){
      if(!cells.length)initGrid();
      if(done<cells.length)loop=requestAnimationFrame(compute)
   }
   paint()
 };
 save.onclick=()=>{
   const rows=['斜距差_m,脉宽_ms,往返时延差_ms,筛峰间隔_ms,峰数,匹配数,分开,检测斜距_m'];
   for(const gap of gaps)for(const width of widths){
     const z=measure(gap,width);
     rows.push([gap,width,2000*gap/1500,minPeakRatio*width,z.hits.length,z.matches,+z.ok,z.hits.join(' ')].join(','))
   }
   const a=document.createElement('a');
   a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.join('\r\n')],{type:'text/csv;charset=utf-8'}));
   a.download='距离分辨力.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
 };
 }
 paint()
 }
 tabs.forEach((b,i)=>b.onclick=()=>choose(i));choose(tab,compare);
 const resize=()=>{if(root.isConnected&&dlg.open)paint()};
 const finish=()=>{
   // A lesson can open immediately after closing the pre-test dialog.
   if(dlg.open&&root.isConnected)return;
   cancelAnimationFrame(loop);
   if(!dlg.open||!$('labBody'))dlg.classList.remove('course','wall13');
   window.removeEventListener('resize',resize);
   dlg.removeEventListener('close',finish)
 };
 window.addEventListener('resize',resize);
 dlg.addEventListener('close',finish);
}
