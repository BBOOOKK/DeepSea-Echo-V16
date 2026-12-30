// Entry from the player. The 1/16 m slider follows the 12 kHz sample grid.
window.phase15=gap=>{
 const el=$('phaseGap'),g=Number(gap);
 if(!el||!Number.isFinite(g)||g<4||g>4.5||!Number.isInteger(g*16))return false;
 el.value=g;el.dispatchEvent(new Event('input',{bubbles:true}));return true
};
// Three reproducible, noise-free experiments. Keep all sample indices absolute
// so the live scope, exported traces, and film use exactly the same time base.
function echoTheory(widthMs=12,gap=4,limitMs=widthMs*minPeakRatio){
 const targets=[{d:500},{d:500+gap}];
 const r=simulate({freq:1500,widthMs,noise:0,speed:1500},56,targets,null,limitMs/widthMs);
 const delays=targets.map(t=>Math.round(2*t.d*F/1500));
 const parts=targets.map((t,j)=>{
   const wave=new Float64Array(N),attenuation=.95/(1+t.d/520);
   wave.set(r.tx.map(v=>attenuation*v),delays[j]);
   return wave
 });
 const lag=delays[1]-delays[0];
 return Object.assign(r,{a:parts[0],b:parts[1],lag,phase:lag*360*1500/F%360})
}

function echoDual(widthMs=12,gap=4,productView=null,fftLength=0){
 const model=echoTheory(widthMs,gap),nx=model.tx.length,nh=8000+model.lag+1;
 const length=nx+nh-1,nfft=fftLength||2**Math.ceil(Math.log2(length));
 const transform=nfft===8208?echoTransform:fourier;
 // h[n] has exactly two nonzero taps. In the direct sum we can skip the zeros.
 const h=new Float64Array(nfft),x=new Float64Array(nfft),time=new Float64Array(length);
 x.set(model.tx);
 for(const t of model.truth){
   const k=Math.round(2*t.d*F/1500);
   h[k]=.95/(1+t.d/520);
   for(let j=0;j<nx;j++)time[k+j]+=h[k]*model.tx[j]
 }
 const [,xi]=transform(x),[,hi]=transform(h);
 for(let k=0;k<nfft;k++){
   const re=x[k]*h[k]-xi[k]*hi[k];
   xi[k]=x[k]*hi[k]+xi[k]*h[k];x[k]=re
 }
 if(productView)productView(x,xi);
 transform(x,xi,true);
 const freq=x.slice(0,length),error=freq.map((v,i)=>v-time[i]);
 const maxError=error.reduce((m,v)=>Math.max(m,Math.abs(v)),0);
 return {time,freq,error,maxError,nfft}
}

const phaseGaps=Array.from({length:9},(_,i)=>4+i/16);
const gateWidths=[12,4],gateLimits=[9.84,3.28,0];
const dualWidths=[4,8,12,16],dualGaps=[4,4.25,8];
function echoEnergy(r){
 let a=0,b=0,total=0;
 for(let i=0;i<N;i++){a+=r.a[i]**2;b+=r.b[i]**2;total+=r.rx[i]**2}
 return total/(a+b)
}

// Export every offered setting, independently of the current slider position.
function saveTheory(tab){
 const out=[];
 if(tab===4){
   out.push('斜距差_m,滞后点数,滞后角_deg,能量比,样本,回波A,回波B,叠加,相关输出,保留峰');
   for(const gap of phaseGaps){
     const q=echoTheory(12,gap),ratio=echoEnergy(q);
     for(let i=660*12;i<=686*12;i++)
       out.push([gap,q.lag,q.phase,ratio,i,q.a[i],q.b[i],q.rx[i],q.score[i],+q.hits.some(h=>h.i===i)].join(','))
   }
 }else if(tab===5){
   out.push('脉宽_ms,筛峰间隔_ms,候选样本,峰斜距_m,相关输出,保留峰');
   for(const w of gateWidths)for(const limit of gateLimits){
     const q=echoTheory(w,4,limit);
     for(const i of q.candidates)out.push([w,limit,i,i/16,q.score[i],+q.hits.some(h=>h.i===i)].join(','))
   }
 }else{
   out.push('脉宽_ms,斜距差_m,FFT点数,样本,时域卷积,频域还原,还原减时域');
   for(const w of dualWidths)for(const gap of dualGaps){
     const q=echoDual(w,gap);
     for(let i=0;i<q.time.length;i++)
       out.push([w,gap,q.nfft,i,q.time[i],q.freq[i],q.error[i]].join(','))
   }
 }
 const a=document.createElement('a');
 a.download=['相位干涉','脉宽与筛峰','卷积定理'][tab-4]+'.csv';
 a.href=URL.createObjectURL(new Blob(['\ufeff',out.join('\r\n')],{type:'text/csv;charset=utf-8'}));
 a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1500)
}

function setupTheory(root,tab){
 const mint='#67f1d6',amber='#ffbe72',blue='#9bbdff',muted='#aac4d3',white='#e7f8ff';
 const phase=tab===4,gate=tab===5;
 const select=(id,label,list,value,unit)=>'<label>'+label+'<select id="'+id+'">'+list.map(v=>
    '<option value="'+v+'" '+(v===value?'selected':'')+'>'+(v?v+' '+unit:'关闭')+'</option>').join('')+'</select></label>';
 const controls=phase?
   '<label>斜距差<input id="phaseGap" type="range" min="4" max="4.5" step="0.0625" value="4"><output id="phaseValue"></output></label>':
   gate?select('gateWidth','脉宽',gateWidths,12,'ms')+select('gateLimit','筛峰间隔',gateLimits,9.84,'ms'):
   select('dualWidth','脉宽',dualWidths,12,'ms')+select('dualGap','斜距差',dualGaps,4,'m');
 const choices=phase?['同相 4 m','反相 4.25 m','同相 4.5 m']:
   gate?['① 长脉冲','② 仅缩短脉冲','③ 再收窄筛峰间隔']:[];
 const title=phase?'两路回波相加，能量怎样变化？':gate?'只缩短脉冲，能分开两个峰吗？':'用两条路线算同一段回波';
 const fixed=phase?'A 在 500 m　·　12 ms':gate?'500 m 与 504 m':'A 在 500 m';
 const desc=phase?'相位与波形':gate?'筛选前后的相关峰':'卷积、频域还原及误差';
 root.innerHTML='<div class="theory"><div class="th-head"><b>'+title+'</b><span>'+fixed+'　·　1500 Hz　·　1500 m/s　·　零噪声</span></div>'+
   '<div class="th-controls">'+controls+choices.map((v,i)=>'<button data-choice="'+i+'">'+v+'</button>').join('')+
   '<button id="theoryCsv" title="导出本页所有参数组合">导出全部 CSV</button></div>'+
   '<div class="th-board"><canvas id="thScope" aria-label="'+desc+'"></canvas><div class="th-read" id="thStats" aria-live="polite"></div></div>'+
   '<p id="thNote"></p></div>';
 const buttons=Array.from(root.querySelectorAll('[data-choice]'));
 const settings=[[12,9.84],[4,9.84],[4,3.28]];
 buttons.forEach((b,i)=>b.onclick=()=>{
   if(phase)$('phaseGap').value=4+i/4;
   else{const [w,l]=settings[i];$('gateWidth').value=w;$('gateLimit').value=l}
   paint()
 });
 for(const el of root.querySelectorAll('select,input'))el.oninput=paint;
 $('theoryCsv').onclick=()=>saveTheory(tab);
 function read(label,val,color=white){
   return '<div><span>'+label+'</span><strong style="color:'+color+'">'+val+'</strong></div>'
 }
 function dial(angle){
   return '<svg class="th-dial" aria-label="B 相对 A 的载波滞后角" viewBox="-52 -52 104 104"><circle r="43" fill="none" stroke="#30586b" stroke-width="1.5"/>'+
    '<path d="M-47 0H47 M0 -47V47" stroke="#496b7a"/><path d="M0 0H42" stroke="'+mint+'" stroke-width="4"/><circle cx="42" r="5" fill="'+mint+'"/>'+
    '<g transform="rotate('+angle+')"><path d="M0 0H35" stroke="'+amber+'" stroke-width="2.5"/><path d="M36 0L26 5V-5Z" fill="'+amber+'"/></g><circle r="3" fill="white"/></svg>'
 }
 // The inset is computed from the complex product before the inverse FFT.
 function productPlot(re,im){
   const lo=Math.ceil(1000*re.length/F),hi=Math.floor(2000*re.length/F),values=[];
   for(let k=lo;k<=hi;k++)values.push(Math.hypot(re[k],im[k]));
   const peak=Math.max(...values)||1;
   const path=values.map((v,j)=>(j?'L':'M')+(240*j/(values.length-1)).toFixed(2)+' '+(52-50*v/peak).toFixed(2)).join('');
   return '<div class="th-product"><span>频谱乘积 |X · H| / 最大值</span>'+
     '<svg viewBox="0 0 240 54" aria-label="1 到 2 千赫兹内的归一化幅度"><path d="M120 0V52 M0 52H240" stroke="#476371" fill="none"/>'+
     '<path d="'+path+'V52H0Z" fill="#fcb67118" stroke="'+amber+'" stroke-width="1.6"/></svg>'+
     '<small>1 kHz<i>1.5</i>2 kHz</small></div>'
 }
 function paint(){
   let lanes=[],stats,note,start,end,unit='ms';
   const series=(data,color)=>({data,color});
   if(phase){
     const gap=+$('phaseGap').value,r=echoTheory(12,gap),ratio=echoEnergy(r);
     const angle=r.phase,delay=(r.lag/12).toFixed(3);
     $('phaseValue').textContent=gap+' m';
     buttons.forEach((b,i)=>b.setAttribute('aria-pressed',gap===4+i/4));
     start=660*12;end=686*12;
     const band=[8000+r.lag,8000+r.tx.length-1];
     lanes=[
      {labels:[['回波 A',mint],['回波 B',amber]],series:[series(r.a,mint),series(r.b,amber)],scale:.6,band},
      {labels:[['叠加  A + B',white]],series:[series(r.rx,blue)],scale:.6,band},
      {labels:[['相关输出',white],['● 保留峰',amber]],series:[series(r.score,mint)],scale:.8,kept:r.hits.map(h=>h.i)}
     ];
     stats='<div class="th-angle">'+dial(angle)+read('B 滞后 A',angle+'°',amber)+'</div>'+
       read('时延差 · '+r.lag+' 点',delay+' ms')+read('能量比　E(A+B) / [E(A)+E(B)]',ratio.toFixed(4),mint)+
       read('保留峰斜距 / m',r.hits.map(h=>h.d).sort((a,b)=>a-b).join(' / '),amber);
     note='Δφ = 360° × f₀ × Δτ，取一周内的角度。阴影为两段脉冲的重叠区。'+
       (angle===180?'反相时，两路波形互相抵消一部分。包络不同，叠加后仍有回波。':
        angle===0?'载波同相，重叠部分互相加强。再把 B 移远或移近 0.25 m，观察反相时的能量比。':
        '移动 B 同时改变载波相位和包络重叠程度。能量比大于 1 表示总能量高于两路能量之和。')
   }else if(gate){
     const width=+$('gateWidth').value,limit=+$('gateLimit').value,r=echoTheory(width,4,limit);
     buttons.forEach((b,i)=>b.setAttribute('aria-pressed',settings[i][0]===width&&settings[i][1]===limit));
     const kept=r.hits.map(h=>h.i),rejected=r.candidates.filter(i=>!kept.includes(i));
     start=494*16;end=510*16;unit='m';
     const lane={series:[series(r.score,blue)],scale:.8,threshold:r.threshold};
     lanes=[
      {...lane,labels:[['筛选前',white],['○ 候选峰',amber],['虚线为门限 0.12',muted]],candidate:r.candidates},
      {...lane,labels:[['筛选后',white],['● 保留',mint],['× 剔除',amber]],kept,rejected,
       band:limit?[kept[0]-limit*12,kept[0]+limit*12]:null}
     ];
     stats=read('两目标往返时延差','5.33 ms')+read('候选峰 → 保留峰',r.candidates.length+' → '+kept.length,mint)+
       read('被剔除的峰',rejected.length,amber)+read('保留峰斜距 / m',kept.length>5?'见图中实心点':kept.map(i=>i/16).sort((a,b)=>a-b).join(' / '),mint);
     note=limit?'从最高峰开始，去掉与它相距不超过 '+limit+' ms 的候选峰（阴影），再对剩余峰重复。两图用同一条相关曲线。':
       '已关闭最小峰距限制。超过门限的局部极大值全部保留。同一个目标也能产生多个候选峰。'
   }else{
     let inset;
     const width=+$('dualWidth').value,gap=+$('dualGap').value;
     const q=echoDual(width,gap,(re,im)=>{inset=productPlot(re,im)});
     start=664*12;end=Math.ceil(q.time.length/12)*12;
     lanes=[
       {labels:[['时域卷积    x ∗ h',mint]],series:[series(q.time,mint)],scale:.7},
       {labels:[['频域还原    IFFT(X · H)',amber]],series:[series(q.freq,amber)],scale:.7},
       {labels:[['差值    频域还原 − 时域卷积',blue],['单位 10⁻¹³',muted]],series:[series(q.error.map(v=>v*1e13),blue)],scale:2.5}
     ];
     stats=read('长度　'+width*12+' + '+(q.time.length-width*12+1)+' − 1',q.time.length+' 点',mint)+
       read('补零后 FFT 点数',q.nfft,amber)+inset+
       read('全段最大绝对误差',q.maxError.toExponential(2),blue);
     note='先把 x 和 h 补零至至少 Nₓ + Nₕ − 1 点，再将两个复频谱逐点相乘并逆变换。图中只放大回波附近，底图的微小差异来自浮点舍入。'
   }
   $('thStats').innerHTML=stats;$('thNote').textContent=note;
   draw(lanes,start,end,unit)
 }
 function draw(lanes,start,end,unit){
   const [c,w,h]=fit($('thScope')),fs=Math.min(21,Math.max(12,Math.round(w/56)));
   const left=fs*3.15,right=w-fs,top=5,base=h-fs*2.35,H=(base-top)/lanes.length;
   const X=i=>left+(i-start)/(end-start)*(right-left),point=(x,y,col,filled)=>{
     c.beginPath();c.arc(x,y,filled?fs*.31:fs*.23,0,Math.PI*2);
     c.fillStyle=filled?col:'#0a1d29';c.fill();c.lineWidth=1.6;c.strokeStyle=col;c.stroke()
   };
   function text(str,x,y,col,align='left'){
     c.fillStyle=col;c.textAlign=align;c.fillText(str,x,y)
   }
   c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';
   const bins=unit==='ms'?12:16,step=unit==='m'?(w>520?2:4):(w>620?4:8);
   for(let j=0;j<lanes.length;j++){
     const q=lanes[j],y=top+j*H,mid=y+H/2+fs*.68,amp=H/2-fs*1.25;
     const Y=v=>mid-v/q.scale*amp;
     let pos=left;
     for(const [label,col] of q.labels){
       if(pos+c.measureText(label).width<=w)text(label,pos,y+fs,col);
       pos+=c.measureText(label).width+fs*1.7
     }
     for(const val of [-q.scale,0,q.scale])text(val?val.toFixed(1):'0',left-7,Y(val)+fs*.32,muted,'right');
     c.lineWidth=1;
     for(let k=start/bins;k<=end/bins;k+=step){
       const x=X(k*bins);line(c,x,mid-amp,x,mid+amp,'#214050');
       const endLabel=c.measureText((end/bins)+' '+unit).width;
       if(j===lanes.length-1&&x+fs*1.5<right-endLabel)text(k,x,h-fs*.5,muted,'center')
     }
     line(c,left,mid,right,mid,'#426071');
     if(q.band){
       const a=Math.max(left,X(q.band[0])),b=Math.min(right,X(q.band[1]));
       c.fillStyle='rgba(255,190,114,.10)';c.fillRect(a,mid-amp,b-a,amp*2)
     }
     if(q.threshold){
       c.setLineDash([6,5]);line(c,left,Y(q.threshold),right,Y(q.threshold),'#c1d4e0a0');c.setLineDash([])
     }
     for(const s of q.series){
       c.beginPath();c.lineWidth=w>900?2:1.55;c.strokeStyle=s.color;
       for(let i=start;i<=end&&i<s.data.length;i++)c.lineTo(X(i),Y(s.data[i]));
       c.stroke()
     }
     const at=i=>Y(q.series[0].data[i]);
     for(const i of q.candidate||[])point(X(i),at(i),amber,false);
     for(const i of q.rejected||[]){
       const x=X(i),y=at(i),r=fs*.24;c.lineWidth=1.9;
       line(c,x-r,y-r,x+r,y+r,amber);line(c,x+r,y-r,x-r,y+r,amber)
     }
     for(const i of q.kept||[])point(X(i),at(i),gate?mint:amber,true)
   }
   text((end/bins)+' '+unit,right,h-fs*.5,muted,'right')
 }
 return paint
}

// Controlled comparisons. Only the peak exclusion window changes along a row.
function echoGates(){
 return [[12,9.84],[4,9.84],[4,3.28],[12,3.28]].map(([width,limit])=>
   Object.assign(echoTheory(width,4,limit),{width,limit}))
}

// Correlation is linear in the received waveform. Use the same template
// and normalization as the detector, including its Hann endpoints.
function echoContributions18(q,reverse=false){
 const e=q.tx.reduce((s,x)=>s+x*x,0);
 const sample=a=>Float64Array.from({length:257},(_,j)=>{
   let dot=0;
   for(let i=0;i<q.tx.length;i++)dot+=q.tx[i]*a[7904+j+i];
   return dot/e
 });
 const a=sample(q.a),b=sample(q.b);
 if(reverse)for(let j=0;j<b.length;j++)b[j]*=-1;
 return {a,b,total:a.map((x,j)=>x+b[j])}
}

function echoPolarity(sign=1){return echoPhasePair(sign,4)}
function echoPhasePair(sign,gap){
 const r=echoTheory(12,gap),b=r.b.map(v=>sign*v),rx=r.a.map((v,i)=>v+b[i]);
 const q=simulate({freq:1500,widthMs:12,noise:0,speed:1500},56,r.truth,rx);
 let ea=0,eb=0,total=0,crossEnergy=0;
 const cross=new Float64Array(N);
 for(let i=0;i<N;i++){
   ea+=r.a[i]**2/F;eb+=b[i]**2/F;total+=rx[i]**2/F;
   crossEnergy+=2*r.a[i]*b[i]/F;cross[i]=crossEnergy
 }
 return Object.assign(q,{sign,a:r.a,b,phase:(r.phase+(sign<0?180:0))%360,lag:r.lag,cross,crossEnergy,ea,eb,total,ratio:total/(ea+eb)})
}

// The guard operates on the SAME candidate indices and correlation heights.
// The 1 m tolerance is applied only after peak selection, never during ranking.
function frozenPeaks(model,guard){
 const sorted=model.candidates.slice().sort((a,b)=>model.score[b]-model.score[a]||a-b);
 return studyRanked(sorted,[500,504],12*guard,1)
}
function frozenTable(model){
 return ['锁定候选峰','筛峰间隔_ms,候选峰数,最强峰_m,保留峰_m,命中,误报,漏检',
  Array.from({length:701},(_,i)=>{
   const gap=(300+i)/100,t=frozenPeaks(model,gap);
   return [gap,t.candidates.length,t.candidates[0]/16,t.peaks.join(' '),t.hit,t.fp,t.miss]
  })]
}
function phaseComparison(){
 const rows=[echoPolarity(1),echoPolarity(-1),echoPhasePair(1,4.25)];
 return ['移距与反相','B位置_m,B极性,往返间隔点数,载波相位差_deg,A能量,B能量,交叉项,叠加能量,能量比,保留峰_m',
   rows.map(r=>[500+r.lag/16,r.sign,r.lag,r.phase,r.ea,r.eb,r.crossEnergy,r.total,r.ratio,r.hits.map(q=>q.d).sort((a,b)=>a-b).join(' ')])]
}

// Mixed radix for 8208 = 3 × 3 × 3 × 19 × 16. Decompose by residues
// n = radix*j + r; a power-of-two subproblem uses the existing radix-2 FFT.
function echoTransform(x,y=new Float64Array(x.length),inverse=false){
 const n=x.length;
 if((n&(n-1))===0)return fourier(x,y,inverse);
 const radix=n%3===0?3:19,m=n/radix;
 const branches=[];
 for(let r=0;r<radix;r++){
   const a=new Float64Array(m),b=new Float64Array(m);
   for(let i=0;i<m;i++){a[i]=x[i*radix+r];b[i]=y[i*radix+r]}
   branches.push(echoTransform(a,b,inverse))
 }
 for(let k=0;k<n;k++){
   let re=0,im=0;
   for(let r=0;r<radix;r++){
     const angle=(inverse?2:-2)*Math.PI*((k*r)%n)/n;
     const c=Math.cos(angle),s=Math.sin(angle),a=branches[r][0][k%m],b=branches[r][1][k%m];
     re+=c*a-s*b;im+=s*a+c*b
   }
   x[k]=inverse?re/radix:re;y[k]=inverse?im/radix:im
 }
 return [x,y]
}

function echoPadding(nfft=8192){
 if(![8192,8208,16384].includes(nfft))throw RangeError('请选择 8192、8208 或 16384 点');
 const q=echoDual(12,4,null,nfft);
 return Object.assign(q,{wrap:Math.max(0,q.time.length-nfft)})
}

// Score detections after peak picking, using strongest-first nearest matching.
// A changed tolerance cannot move a detected peak or create a new one.
function echoMatch(ordered,gap,tol){
 const targets=[500,500+gap],errors=[null,null];
 for(const peak of ordered){
   let nearest=-1;
   for(let j=0;j<2;j++)if(errors[j]===null&&(nearest<0||Math.abs(peak-targets[j])<Math.abs(peak-targets[nearest])))nearest=j;
   if(nearest<0)break;
   const e=Math.abs(peak-targets[nearest]);
   if(e<=tol)errors[nearest]=e
 }
 const matched=errors.filter(v=>v!==null).length;
 return {tol,matched,falsePos:ordered.length-matched,ok:matched===2&&ordered.length===2,errors}
}
function echoResolution(){
 const rows=[];
 for(const {gap,width} of evidenceSettings()){
   const r=simulate({freq:1500,widthMs:width,noise:0,speed:1500},56,[{d:500},{d:500+gap}]);
   const ordered=r.hits.map(h=>h.d),hits=ordered.slice().sort((a,b)=>a-b);
   const tests=[Math.max(2,width*1500/4000),2,1,.5].map(tol=>echoMatch(ordered,gap,tol));
   rows.push({gap,width,hits,tests})
 }
 return rows
}

function saveControl(name,header,rows){
 const file=new Blob(['\ufeff',header,'\r\n',rows.map(row=>row.join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const link=document.createElement('a');
 link.download=name+'.csv';link.href=URL.createObjectURL(file);link.click();
 setTimeout(()=>URL.revokeObjectURL(link.href),1600)
}

const evidenceKinds=['phaseGrid','phaseGrid','energy','padRange'];
function openEvidence(kind){
 const sub=evidenceKinds.indexOf(kind);
 if(sub<0)throw RangeError('未知对照实验');
 course(sub+3,true);
 $('evidenceMode').click()
}

function setupControls(root,tab){
 let draw;
 function activate(extended,study=null){
   const select=key=>{activate(extended,key);draw()};
   draw=setupComparison(root,tab,extended,()=>{activate(!extended);draw()},study,select)
 }
 activate(false);
 return ()=>draw()
}
function setupComparison(root,tab,extended,swap,study,select){
 const mint='#70ecd5',gold='#ffbf77',ice='#a1c7ff',white='#eff9ff',muted='#aac6d4';
 const sub=tab-3;
 const titles=['同一批峰，换个容差会怎样？','固定两个目标，只反转 B 的极性','四组同步　·　脉宽和筛峰各改一次','线性卷积的尾部去了哪里？'];
 const questions=[
   ['容差从动态改为 0.5 m，检测出来的峰会减少吗？',['峰数不变','峰数减少'],0],
   ['反转 B 的符号后，哪一项会变号？',['B 的能量','交叉项'],1],
   ['12 ms 脉冲配 3.28 ms 筛峰间隔，最后留下几个峰？',['1 个','2 个','5 个'],2],
   ['8208 点线性卷积只用 8192 点做变换，最后 16 点会怎样？',['直接消失','折回开头'],1]
 ];
 const kind=evidenceKinds[sub];
 const follow={
   energy:['船噪与门限','船噪相同，改变门限会怎样？','500 / 504 m　·　4 ms　·　σ = 0.40　·　1 m 容差',
     '保持低门限，短脉冲用原幅度发射，十段船噪里有几段能测准两个目标？',['0 段','5 段','10 段'],2,'这批片段中，等幅发射仅下调门限就能通过 10 段。'],
   phaseGrid:['两种相位','相位反转后，哪些双峰能通过？','108 组　·　零噪声　·　只取正峰　·　1 m 容差',
     '只反转 B，双峰组数增加。两次读数都达标的组数是否也增加？',['增加','相同','减少'],1,'逐格比较，增加的双峰组都没有通过 1 m 要求。'],
   padRange:['检验测距','开头多出的波形会触发误报吗？','500 / 504 m　·　12 ms　·　零噪声',
     '8192 点时，折回开头的波形会不会增加检测峰？',['会','不会'],1,'开头 16 点的最大正相关值低于门限，三个长度都只报 502 m。']
 }[kind];
 const research=Object.keys(studyList).filter(k=>studyList[k][0]===tab||(tab===3&&k==='rules'));
 const question=study?studyList[study].slice(3,6):extended?follow.slice(3,6):questions[sub];
 const buttons=(items,key)=>items.map((v,i)=>'<button data-'+key+'="'+i+'">'+v+'</button>').join('');
 const fixed=sub===0?'A 固定在 500 m':'500 m 与 504 m';
 const title=study?studyList[study][1]+'　·　'+studyList[study][2]:extended?follow[1]:titles[sub];
 const subtitle=study?{
   mask:'零噪声　·　1 m 容差　·　门限 0.12',
   blank:'4 ms　·　3.28 ms 峰距　·　σ = 0.40',
   rules:'500 / 504 m　·　12 ms　·　零噪声',
   sweep:'500 / 504 m　·　12 ms　·　零噪声',
   ruler:'500 / 504 m　·　12 ms　·　只取正峰',
   seam:'近端 0 < d < 9 m　·　门限 0.12',
   aliasing:'A 固定 500 m　·　12 ms　·　零噪声'
 }[study]:extended?follow[2]:fixed+'　·　1500 Hz　·　1500 m/s　·　零噪声';
 root.innerHTML='<div class="ctrl'+(extended?' extended':'')+'"><div class="ctrl-head"><b>'+title+'</b><span>'+subtitle+'</span></div>'+
   '<div class="ctrl-row'+(study?' research':'')+'"><div id="ctrlOptions"></div><button id="evidenceMode">'+(study?'返回对照':extended?'返回前一组':follow[0]+'　→')+'</button>'+
   research.filter(k=>k!==study).map(k=>'<button data-study="'+k+'">'+studyList[k][1]+'</button>').join('')+'<button id="ctrlPredict"  aria-pressed="false">先猜再看</button><button id="ctrlCsv">导出对照 CSV</button></div>'+
   '<div id="ctrlPrompt" hidden><b>'+question[0]+'</b><div>'+buttons(question[1],'answer')+'</div></div>'+
   '<div id="ctrlFeedback" role="status" hidden></div><div id="ctrlBody"></div><p id="ctrlNote"></p></div>';
 $('evidenceMode').onclick=study?()=>select(null):swap;
 for(const b of root.querySelectorAll('[data-study]'))b.onclick=()=>select(b.dataset.study);
 const body=$('ctrlBody'),opts=$('ctrlOptions'),note=$('ctrlNote'),prompt=$('ctrlPrompt'),quiz=$('ctrlPredict'),feedback=$('ctrlFeedback');
 const choices=(key,labels,select)=>{
   opts.innerHTML=buttons(labels,key);
   const all=Array.from(opts.querySelectorAll('button'));
   all.forEach((b,i)=>b.onclick=()=>{select(i);paint()});
   return selected=>all.forEach((b,i)=>b.setAttribute('aria-pressed',selected===i))
 };
 function ask(active){
   quiz.setAttribute('aria-pressed',active);
   quiz.textContent=active?'直接揭晓':'先猜再看';
   prompt.hidden=!active;body.hidden=active;note.hidden=active;opts.inert=active;
   $('ctrlCsv').disabled=active;if($('rsAudit'))$('rsAudit').disabled=active;feedback.hidden=true;
   if(!active){
     if(study){paint.reset();return}
     if(extended){
       if(kind==='energy')body.querySelector('[data-energy="1"]').click();
       else if(kind==='phaseGrid')opts.querySelector('[data-highlight="1"]').click();
       else opts.querySelector('[data-padCheck="0"]').click();
       return
     }
     const next=['[data-tol="3"]','[data-polarity="1"]',null,'[data-pad="0"]'][sub];
     if(next)opts.querySelector(next).click();else paint()
   }
 }
 quiz.onclick=()=>ask(prompt.hidden);
 for(const b of prompt.querySelectorAll('button'))b.onclick=()=>{
   ask(false);
   feedback.hidden=false;
   window.recordPrediction?.(study|| (extended?kind:['accuracy','polarity','quad','padding'][sub]),question[0],b.textContent,question[1][question[2]],+b.dataset.answer===question[2],($('ctrlBody').innerText+' '+$('ctrlNote').innerText).replace(/\s+/g,' ').trim());
   feedback.textContent=(+b.dataset.answer===question[2]?'答对了。':'再看一次。')+(study?studyList[study][6]:extended?follow[6]:[
    '检测先完成，容差只影响事后判分。','平方项不变，乘积项反号。','第四组留下 5 个峰，多出的 3 个是误报。','从样本 8192 开始，尾部按周期回到样本 0。'][sub])
 };
 const canvas=(id,label)=>'<canvas id="'+id+'" aria-label="'+label+'"></canvas>';
 const metric=(name,val,color=white)=>'<div><span>'+name+'</span><strong style="color:'+color+'">'+val+'</strong></div>';
 function board(){
   body.innerHTML='<div class="ctrl-board">'+canvas('controlPlot',titles[sub])+'<div id="controlStats"></div></div>';
   return $('controlPlot')
 }
 // A common plotting scale is used for every panel in each comparison.
 function graph(el,lanes,ticks,cursor=null,unit=''){
   const [c,w,h]=fit(el);
   if(!(w&&h))return;
   const font=Math.max(w>=320?13:11,Math.min(lanes.length===3?h/16:26,Math.round(w/48+3)));
   const fs=el.id==='rsLocal'?Math.max(10,Math.min(font,h/6)):font,left=fs*3.55,right=w-fs*1.1;
   const span=right-left,H=(h-2.05*fs)/lanes.length;
   const X=f=>left+f*span;
   c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';
   function txt(str,x,y,col,alignment='left'){
     c.fillStyle=col;c.textAlign=alignment;c.fillText(str,x,y)
   }
   for(const [j,l] of lanes.entries()){
     const top=j*H+(l.label?fs*1.65:fs*.55),bottom=(j+1)*H-fs*.68;
     const Y=v=>(top+bottom)/2-(bottom-top)*v/(2*l.scale);
     if(l.label)txt(l.label,left,j*H+fs,l.color||white);
     if(l.truth){
       for(const [d,color] of [[500,mint],[504,gold]]){
         const x=X((d-494)/16),dr=span/16;
         c.fillStyle=color+'20';c.fillRect(x-dr,top,2*dr,bottom-top);
         c.setLineDash([3,4]);line(c,x,top,x,bottom,color+'a8');c.setLineDash([]);
         line(c,x-dr,bottom,x+dr,bottom,color);
       }
       if(l.label&&w>550)txt('色带　±1 m',right,j*H+fs,mint,'right')
     }
     if(l.overlap){
       const lo=X(l.overlap[0]),hi=X(l.overlap[1]);
       c.fillStyle=mint+'24';c.fillRect(lo,top,hi-lo,bottom-top);
       line(c,lo,bottom,hi,bottom,mint)
     }
     c.lineWidth=1;
     ticks.forEach((v,k)=>{
       const x=X(k/(ticks.length-1));
       line(c,x,top,x,bottom,'#203b4a');
       if(j===lanes.length-1&&(w>=440||k%2===0||k===ticks.length-1)){
         const last=k===ticks.length-1;
         txt(v+(last?' '+unit:''),x,h-fs*.45,muted,last?'right':k===0?'left':'center')
       }
     });
     for(const v of bottom-top<fs*1.2?[l.scale]:bottom-top<fs*2.3?[l.scale,-l.scale]:[l.scale,0,-l.scale])txt(String(v),left-6,Y(v)+fs*.33,muted,'right');
     line(c,left,Y(0),right,Y(0),'#496575');
     if(l.threshold){c.setLineDash([4,4]);line(c,left,Y(l.threshold),right,Y(l.threshold),'#819aa6');c.setLineDash([])}
     if(l.products){
       // Each signed bar represents one sample of 2 a[n] b[n] up to the cursor.
       const {product,end}=l.products;
       for(let i=0;i<=end;i++){
         const z=product[i];
         c.fillStyle=z>=0?mint+'8f':gold+'a0';
         c.fillRect(X(i/(product.length-1)),Y(0),Math.max(1,span/product.length*.86),Y(z)-Y(0))
       }
     }
     for(const [a,col,dashed] of l.waves){
       c.strokeStyle=col;c.lineWidth=w>=680?2:1.55;
       c.beginPath();if(dashed)c.setLineDash([5,5]);
       for(let k=0;k<a.length;k++)c.lineTo(X(k/(a.length-1)),Y(a[k]));
       c.stroke();c.setLineDash([])
     }
     for(const [fraction,val,kept,missed] of l.marks||[]){
       const x=X(fraction),y=Y(val);
       c.beginPath();c.arc(x,y,fs*(kept?.31:.185),0,Math.PI*2);
       c.fillStyle=missed?'#ff9588':kept?mint:'#09202b';c.fill();
       c.strokeStyle=missed?'#ffcdc4':kept?'#d0fff4':gold;c.lineWidth=1.4;c.stroke();
       if(missed){
         const w=fs*.26;
         c.beginPath();c.moveTo(x-w,y-w);c.lineTo(x+w,y+w);c.moveTo(x+w,y-w);c.lineTo(x-w,y+w);
         c.strokeStyle='#54111a';c.lineWidth=2;c.stroke()
       }
     }
     if(cursor!==null){
       c.lineWidth=1.2;line(c,X(cursor),top,X(cursor),bottom,'#eaf5ff91');
       if(el.id==='trace18'){
         const x=X(cursor);
         for(const [a,col] of l.waves){
           const y=Y(a[Math.round(cursor*(a.length-1))]);
           c.beginPath();c.arc(x,y,fs*(col===mint?.34:col===gold?.2:.27),0,Math.PI*2);c.fillStyle=col;c.fill();
           c.strokeStyle='#002230';c.lineWidth=1;c.stroke()
         }
       }
     }
   }
   el._plot={left,span}
 }
 function radiusFromPointer(el,e){
   return Math.min(1,Math.max(0,(e.offsetX-el._plot.left)/el._plot.span))
 }
 let paint;
 if(study){
   paint=drawStudy(study,{opts,body,note,canvas,graph,mint,gold,ice,muted,white});
 }else if(extended){
   paint=drawEvidence(kind,{opts,body,note,choices,canvas,metric,graph,mint,gold,ice,white,muted})
 }else if(tab===5){
   const four=echoGates();
   opts.innerHTML='<button id="qLock" aria-pressed="false">锁定长脉冲</button><label>同步游标<input id="quadCursor" type="range" min="7904" max="8160" value="8032"><output id="quadLocation"></output></label>';
   body.innerHTML='<div id="quadPanel">'+[0,3,1,2].map(i=>{
     const q=four[i],h=q.hits.length;
     return '<div class="ctrl-cell"><div><b>'+['①','②','③','④'][i]+'　'+q.width+' ms 脉冲　·　间隔 '+q.limit+' ms</b><strong>'+q.candidates.length+' → '+h+' 峰</strong></div>'+
       canvas('quad'+i,'第 '+(i+1)+' 组相关曲线')+'<div><span>'+q.hits.map(h=>h.d).sort((a,b)=>a-b).join(' / ')+' m</span><output id="quadScore'+i+'"></output></div></div>'
   }).join('')+'</div>';
   body.insertAdjacentHTML('beforeend','<section id="frozen11" hidden><div class="rs-strip"><b>12 ms</b>'+
     buttons(['9.84 ms','3.28 ms'],'gap11')+'<label>筛峰间隔<input type="range" id="qSlider" min="3" max="10" step=".01" value="9.84"><output id="qValue"></output></label>'+
     '<button id="qTable">逐档 CSV</button></div>'+canvas('qChart','23 个候选峰的位置固定，实心圆标记命中，叉号标记误报')+'<div id="qRead"></div></section>');
   const slider=$('quadCursor'),lock=$('qLock'),range=$('qSlider');
   // Reuse exactly the same list for the challenge and for the table export.
   let trial=0,scan;
   const batch=()=>scan||(scan=frozenTable(four[0]));
   // Keep the scrubber width stable while revealing the counterexample.
   $('qRead').insertAdjacentHTML('afterend','<div id="compare17"><button id="challenge16" aria-expanded="false">核验 701 档</button><button id="solve16" hidden>改为 4 ms</button><button id="edge17" title="只移动 0.01 ms，比较保留峰和命中数">比较 3.99 与 4.00 ms</button></div>');
   const sum=document.createElement('button');
   sum.id='sum18';sum.textContent='拆开 502 m';sum.setAttribute('aria-pressed','false');lock.after(sum);
   body.insertAdjacentHTML('beforeend','<section id="parts18" hidden><div class="rs-strip">'+
     buttons(['12 ms 同相','4 ms 同相','12 ms 原位反相'],'echo18')+'</div>'+
     canvas('trace18','两路归一化相关值及其和，拖动游标查询')+
     '<div id="along18">'+buttons(['500 m','502 m','504 m'],'goto18')+'</div><output id="add18"></output></section>');
   const parts=$('parts18'),trace=$('trace18'),waves=[],axis=slider.parentElement;
   let edge=false,preset18=0;
   function change18(active){
     parts.hidden=!active;sum.setAttribute('aria-pressed',active);
     $('ctrlCsv').textContent=active?'四组筛峰 CSV':'导出对照 CSV';
     sum.textContent=active?'四组同步':'拆开 502 m';
     if(active){
       $('frozen11').hidden=$('quadPanel').hidden=true;
       lock.textContent='锁定长脉冲';lock.setAttribute('aria-pressed','false');
       lock.after(sum);$('along18').prepend(axis);slider.value=8032;preset18=0;
     }else{
       $('quadPanel').hidden=false;sum.after(axis)
     }
     feedback.hidden=true
   }
   sum.onclick=()=>{change18(parts.hidden);paint()};
   for(const b of parts.querySelectorAll('[data-echo18]'))b.onclick=()=>{preset18=+b.dataset.echo18;paint()};
   for(const b of parts.querySelectorAll('[data-goto18]'))b.onclick=()=>{slider.value=8000+32*b.dataset.goto18;paint()};
   trace.onpointerdown=e=>{trace.setPointerCapture(e.pointerId);trace.onpointermove(e)};
   trace.onpointermove=e=>{
     if(!e.buttons)return;
     slider.value=Math.round(7904+256*radiusFromPointer(trace,e));paint()
   };
   $('edge17').onclick=()=>{
     edge=true;trial=0;
     range.value=+range.value===3.99?4:3.99;
     paint()
   };
   const scan18=document.createElement('canvas');
   scan18.id='scan18';scan18.hidden=true;scan18.setAttribute('aria-label','701 档筛峰间隔。青条表示命中两个目标，但仍有误报。点击任一位置查看。');
   $('qChart').after(scan18);
   const scanAt=e=>{
     const u=Math.max(0,Math.min(1,e.offsetX/scan18.clientWidth));
     range.value=(300+Math.round(700*u))/100;range.dispatchEvent(new Event('input',{bubbles:true}))
   };
   scan18.onpointerdown=e=>{scan18.setPointerCapture(e.pointerId);scanAt(e)};
   scan18.onpointermove=e=>{if(e.buttons)scanAt(e)};
   $('challenge16').onclick=()=>{trial=trial?0:1;edge=false;paint()};
   $('solve16').onclick=()=>{trial=trial===1?2:1;paint()};
   lock.onclick=()=>{
     if(!parts.hidden)change18(false);
     const active=$('frozen11').hidden;trial=0;edge=false;
     if(active)$('compare17').append(sum);else lock.after(sum);
     if(active)slider.value=four[0].candidates.slice().sort((i,j)=>four[0].score[j]-four[0].score[i])[0];
     $('frozen11').hidden=!active;$('quadPanel').hidden=active;
     lock.textContent=active?'四组同步':'锁定长脉冲';lock.setAttribute('aria-pressed',active);
     $('ctrlFeedback').hidden=true;paint()
   };
   $('qTable').onclick=()=>saveControl(...batch());
   const presets=[9.84,3.28];
   const gaps=body.querySelectorAll('[data-gap11]');
   gaps.forEach((b,i)=>b.onclick=()=>{range.value=presets[i];edge=false;paint()});
   range.oninput=()=>{edge=edge&&[3.99,4].includes(+range.value);paint()};
   $('qChart').onpointermove=e=>{
     if(e.pointerType==='touch'&&!e.buttons)return;
     slider.value=Math.round(7904+256*radiusFromPointer($('qChart'),e));paint()
   };

   slider.oninput=()=>paint();
   four.forEach((q,i)=>{
     const el=$('quad'+i);
     el.onpointermove=e=>{
       if(e.pointerType==='touch'&&!e.buttons)return;
       slider.value=Math.round(7904+256*radiusFromPointer(el,e));paint()
     }
   });
   paint=()=>{
     const k=+slider.value;
     $('quadLocation').textContent=(k/16).toFixed(4).replace(/0{1,2}$/,'')+' m';
     if(!parts.hidden){
       const j=k-7904,mode=preset18;
       const r=waves[mode]??=echoContributions18(four[mode===1?1:0],mode===2);
       for(const b of parts.querySelectorAll('[data-echo18]'))b.setAttribute('aria-pressed',+b.dataset.echo18===mode);
       for(const b of parts.querySelectorAll('[data-goto18]'))b.setAttribute('aria-pressed',k===8000+32*b.dataset.goto18);
       const pair=[r.a,r.b,r.total],inks=[mint,gold,white];
       root.querySelector('.ctrl-head b').textContent='502 m 处没有目标，峰从哪里来？';
       graph(trace,[{truth:true,scale:.8,label:'归一化相关值　·　白线为和',waves:pair.map((a,i)=>[a,inks[i],i<2])}],
         [494,496,498,500,502,504,506,508,510],j/256,'m');
       const out=$('add18');
       out.innerHTML=pair.map((a,i)=>['',' + ',' = '][i]+'<b style="color:'+inks[i]+'">'+['A　','B　',''][i]+a[j].toFixed(6)+'</b>').join('');
       Object.assign(out.dataset,{a:r.a[j],b:r.b[j],sum:r.total[j],sample:k});
       note.classList.add('take11');
       note.textContent=['502 m 处两路同向相加，高于 500 m 和 504 m 处的和。用方向键逐点比较。','脉宽缩短后，502 m 处的和低于 0.12。能否保留双峰还取决于筛峰间隔。','只改变 B 的极性。502 m 处两路几乎抵消，两目标的斜距不变。'][mode];
       return
     }
     note.classList.add('take11');
     root.querySelector('.ctrl-head b').textContent=$('frozen11').hidden?titles[sub]:'固定 23 个候选峰，只改筛峰间隔';
     if(!$('frozen11').hidden){
       const q=four[trial===2?1:0],guard=+range.value,r=frozenPeaks(q,guard),top=r.candidates[0]/16;
       scan18.hidden=trial!==1;
       $('challenge16').setAttribute('aria-expanded',trial>0);
       $('challenge16').textContent=trial?'收起核验':'核验 701 档';
       $('solve16').hidden=!trial;$('solve16').textContent=trial===2?'恢复 12 ms':'改为 4 ms';
       $('frozen11').querySelector('b').textContent=q.width+' ms';
       $('qChart').setAttribute('aria-label',r.candidates.length+' 个候选峰。圆点标命中，叉号标误报。');
       root.querySelector('.ctrl-head b').textContent=trial===2?'换短脉冲后，间隔还重要吗？':'固定 23 个候选峰，只改筛峰间隔';
       gaps.forEach((b,i)=>b.setAttribute('aria-pressed',guard===presets[i]));
       $('qValue').textContent=guard.toFixed(2)+' ms';
       const marks=q.candidates.map(n=>[(n-7904)/256,q.score[n],r.groups.includes(n),r.fpAt.includes(n/16)]);
       graph($('qChart'),[{label:'○ 剔除　● 命中　× 误报　门限 0.12',truth:true,scale:.8,waves:[[q.score.subarray(7904,8161),'#70e1cd']],threshold:.12,marks}],
         [494,496,498,500,502,504,506,508,510],(k-7904)/256,'m');
       $('qRead').innerHTML='<b>'+r.candidates.length+' → '+r.peaks.length+' 峰</b><span>'+r.peaks.join(' / ')+' m</span><span>容差 ±1 m　命中 '+r.hit+' / 2　误报 '+r.fp+'</span>';
       $('edge17').hidden=trial===2;
       $('edge17').textContent=edge?(guard===3.99?'调至 4.00 ms':'回到 3.99 ms'):'比较 3.99 与 4.00 ms';
       if(edge)note.textContent='只保留峰距严格大于设定值的峰。相距 48 个采样间隔即 4 ms，'+(guard===3.99?'两侧峰刚好入选。再增 0.01 ms 试试。':'两侧峰被筛掉。新入选的峰都在容差带外。');
       else if(!trial)note.textContent='最强峰 '+top+' m 超出两条容差带。只调间隔，能双中且零误报吗？';
       else if(trial===1){
         const rows=batch()[2],ok=rows.filter(z=>z[4]===2);
         const [c,w,h]=fit(scan18);
         if(w&&h){
           c.clearRect(0,0,w,h);
           rows.forEach((row,i)=>{
             c.fillStyle=row[4]===2?mint:'#274750';
             c.fillRect(w*i/701,0,w/701+.35,h)
           });
           const x=w*(guard-3)/7;
           c.fillStyle=gold;c.fillRect(Math.min(w-3,Math.max(0,x-1.5)),0,3,h)
         }
         note.textContent='12 ms 的 '+rows.length+' 档中，双中 '+ok.length+' 档，双中且无误报 '+ok.filter(z=>!z[5]).length+' 档。共 '+new Set(rows.map(z=>z[3])).size+' 种峰位组合，均保留 502 m。点青条查双中。'
       }else note.textContent=(r.hit===2&&!r.fp?'达成双中且零误报。':'试试 3.28 ms。')+'保持这个间隔，切回 12 ms 对照。';
       return
     }
     four.forEach((q,i)=>{
       const scored=frozenPeaks(q,q.limit),marks=q.candidates.map(n=>[(n-7904)/256,q.score[n],scored.groups.includes(n),scored.fpAt.includes(n/16)]);
       graph($('quad'+i),[{truth:true,scale:.8,waves:[[q.score.subarray(7904,8161),'#70e1cd']],threshold:.12,marks}],[494,498,502,506,510],(k-7904)/256,'m');
       $('quadScore'+i).textContent='相关值 '+q.score[k].toFixed(3)
     });
     note.innerHTML='<em>○ 剔除</em>　<b>● 命中</b>　<span style="color:#ff9588">× 误报</span>　两条色带标出 500 m 和 504 m 的 ±1 m 范围。'
   };
   $('ctrlCsv').onclick=()=>saveControl('四组筛峰对照','组号,脉宽_ms,筛峰间隔_ms,样本,斜距_m,相关值,候选峰,保留峰',
     four.flatMap((q,i)=>Array.from({length:257},(_,j)=>{
       const k=7904+j;
       return [i+1,q.width,q.limit,k,k/16,q.score[k],+q.candidates.includes(k),+q.hits.some(h=>h.i===k)]
     })))
 }else if(tab===4){
   const both=[echoPolarity(1),echoPolarity(-1),echoPhasePair(1,4.25)];
   let sign=0,k=8104,animation=0,rolling=false;
   const choose=choices('polarity',['B 正向　+1','B 反向　−1','B 移远 25 cm'],i=>{stop();sign=i;k=Math.min(k,7999+144+both[i].lag)});
   const subTitle=root.querySelector('.ctrl-head span');
   const el=board();
   body.insertAdjacentHTML('beforeend','<div class="ctrl-motion"><button id="integrate">逐点积分</button><input id="crossCursor" aria-label="交叉项积分上限" type="range" min="8000" max="8207" value="8104"><output id="crossValue"></output></div>');
   body.insertAdjacentHTML('beforeend','<div id="energy11"><button id="den17" aria-pressed="false">看累计分母</button><button id="tail17" hidden>重叠末端</button>'+
     [2,1].map(i=>'<button data-route11="'+i+'">'+(i===2?'移远 25 cm':'原位反相')+'　<b>'+both[i].ratio.toFixed(4)+'</b></button>').join('')+
     '<button id="energyCsv11">三组 CSV</button></div>');
   const twins=body.querySelectorAll('[data-route11]');
   twins.forEach(b=>b.onclick=()=>opts.querySelector('[data-polarity="'+b.dataset.route11+'"]').click());
   $('energyCsv11').onclick=()=>saveControl(...phaseComparison());
   const bar=$('crossCursor'),play=$('integrate');
   $('den17').onclick=()=>{stop();rolling=!rolling;paint()};
   $('tail17').onclick=()=>{stop();k=k===8143?+bar.max:8143;paint()};
   function stop(){cancelAnimationFrame(animation);animation=0;play.textContent='逐点积分'}
   bar.oninput=()=>{stop();k=+bar.value;paint()};
   // The film indexes k relative to the first arrival at absolute sample 8000.
   window.cross16=n=>{
     if(!bar.isConnected||!Number.isInteger(n)||n<0||8000+n>+bar.max)return false;
     bar.value=8000+n;bar.oninput();return true
   };
   play.onclick=()=>{
     if(animation){stop();return}
     const started=performance.now();
     play.textContent='暂停';
     const step=now=>{
       if(!el.isConnected||!$('dlg').open||body.hidden||body.parentNode.classList.contains('open12')){stop();return}
       const n=Math.min(+bar.max,8000+Math.floor((now-started)/50));
       if(n!==k){k=n;bar.value=k;paint()}
       if(n>=+bar.max)stop();else animation=requestAnimationFrame(step)
     };
     animation=requestAnimationFrame(step)
   };
   paint=()=>{
     const q=both[sign],angle=-(k-8000)*45;
     choose(sign);
     const count=144+q.lag;
     bar.max=7999+count;bar.value=k;
     root.querySelector('.ctrl-head b').textContent=sign===2?'B 移远 25 cm，载波同样反相':titles[sub];
     subTitle.textContent=(sign===2?'500 m 与 504.25 m':'500 m 与 504 m')+'　·　1500 Hz　·　1500 m/s　·　零噪声';
     twins.forEach(b=>b.setAttribute('aria-pressed',sign===+b.dataset.route11));
     const wave=a=>a.subarray(8000,8001+count);
     const den=q.ea+q.eb,energy=wave(q.cross).map(v=>v/den);
     // C[n] is the same numerator in both views. The ratio uses a
     // growing D[n], while the film divides C[n] by the full-record energy.
     let partial=0;
     for(let j=8000;j<=k;j++)partial+=(q.a[j]**2+q.b[j]**2)/F;
     $('den17').setAttribute('aria-pressed',rolling);
     $('den17').textContent=rolling?'回到全程分母':'看累计分母';
     $('tail17').hidden=!rolling;
     $('tail17').textContent=k===8143?'全程末端':'重叠末端';
     const product=wave(q.a).map((a,i)=>2*a*q.b[i+8000]);
     const sums=new Float64Array(count+1);
     let running=0;
     for(let i=0;i<count;i++){
       running+=(q.a[8000+i]**2+q.b[8000+i]**2)/F;
       sums[i]=running?q.cross[8000+i]/running:NaN
     }
     sums[count]=sums[count-1];
     graph(el,[
       {label:'分量　a 青　bₛ 橙　·　重叠 '+(144-q.lag)+' 点',overlap:[q.lag/count,143/count],scale:.6,waves:[[wave(q.a),mint],[wave(q.b),gold]]},
       rolling?{label:'乘积 2abₛ　·　累加至游标',scale:.2,products:{product,end:k-8000},waves:[[product,ice]]}:
       {label:'接收信号　a + bₛ',scale:.6,waves:[[wave(q.rx),ice]]},
       rolling?{label:'C[n] / D[n]　·　虚线为全程分母',scale:.5,waves:[[energy,ice,true],[sums,gold]]}:
       {label:'累计交叉项 / (E₁ + E₂)　·　全程分母',scale:.3,waves:[[energy,sign?gold:mint]]}
     ],[0,count/4,count/2,count*.75,count],(k-8000)/count,'点');
     const phasor='<svg viewBox="-52 -52 104 104" role="img" aria-label="两路单位载波相量"><circle r="44" fill="none" stroke="#416070"/><path d="M-47 0H47 M0 -47V47" stroke="#335363"/>'+
       '<g transform="rotate('+angle+')"><path d="M0 0H44" stroke="'+mint+'" stroke-width="4"/><circle cx="44" r="4" fill="'+mint+'"/>'+
       '<path transform="rotate('+q.phase+')" d="M0 -1L24 -1L24 -5L36 0L24 5L24 1H0Z" fill="'+gold+'"/></g></svg>';
     $('controlStats').innerHTML='<div class="ctrl-vector">'+phasor+metric('载波相位差',q.phase+'°',gold)+'</div>'+
       metric('全程交叉项 / (E₁ + E₂)',(q.crossEnergy/den).toFixed(4),sign?gold:mint)+metric('叠加能量 / 两路能量之和',q.ratio.toFixed(4),mint)+
       metric('保留峰斜距 / m',q.hits.map(h=>h.d).sort((a,b)=>a-b).join(' / '),ice);
     if(rolling){
       $('controlStats').innerHTML=metric('交叉项 C[n] × 10³',(q.cross[k]*1000).toFixed(6),gold)+
         metric('分母 D[n] × 10³',(partial*1000).toFixed(6),mint)+
         metric('累计能量比 1 + C[n] / D[n]',partial?(1+q.cross[k]/partial).toFixed(6):'未定义',white);
     }
     $('crossValue').textContent='n = '+(k-8000)+'　C[n] / D全程　'+(q.cross[k]/den).toFixed(4);
     $('crossValue').dataset.normalized=String(q.cross[k]/den);
     $('crossValue').title='累计交叉项 × 10³ 为 '+(q.cross[k]*1000).toFixed(5);
     note.classList.add('take11');
     note.textContent=['两路能量之和再加交叉项 2∫ a bₛ dt，得到叠加能量。','原位反相只改变交叉项的符号。时延差仍为 64 点，两个包络重叠 80 点。','时延差增至 68 个采样间隔。反相不变，包络重叠少了 4 点，能量比主要随重叠量改变。'][sign];
     if(rolling)note.textContent=!partial?'两路累计能量之和为零，累计能量比未定义。':k<8143?'橙线分母随游标累加，虚线用全程分母。把游标拖到重叠末端。':'重叠结束后，交叉项 C[n] 保持不变。B 的尾段仍使 D[n] 增长，累计能量比向 1 靠近。';
     $('ctrlCsv').textContent='原位 CSV'
   };
   $('ctrlCsv').onclick=()=>saveControl('固定斜距相位对照','B极性,样本,A,B,叠加,交叉项累计,总能量,能量比,相关值,保留峰',
     both.slice(0,2).flatMap(q=>Array.from({length:313},(_,j)=>{
       const i=7920+j;
       return [q.sign,i,q.a[i],q.b[i],q.rx[i],q.cross[i],q.total,q.ratio,q.score[i],+q.hits.some(h=>h.i===i)]
     })))
 }else if(tab===6){
   const set=[8192,8208,16384].map(n=>echoPadding(n));
   let current=0;
   const choose=choices('pad',['8192 点','8208 点','16384 点'],i=>current=i);
   const el=board();
   paint=()=>{
     choose(current);
     const q=set[current],tail=q.time.slice(8192),head=q.freq.slice(0,16),zero=q.time.slice(0,16);
     const actualTail=q.freq.slice(8192,8208);
     graph(el,[
       {label:'线性卷积末段　n = 8192 … 8207',scale:.06,waves:[[tail,mint]]},
       {label:'逆变换开头　n = 0 … 15',scale:.06,waves:[[head,gold],[zero,ice,true]]},
       {label:q.wrap?'末段折回后的差值　开头 − 原末段':'保留下来的末段　n = 8192 … 8207',scale:.06,
         waves:[[q.wrap?head.map((v,i)=>v-tail[i]):actualTail,ice]]}
     ],[0,3,6,9,12,15],null,'点');
     $('controlStats').innerHTML=metric('线性卷积输出长度','8208 点')+
       metric('折回开头的尾部长度',q.wrap+' 点',q.wrap?gold:mint)+
       metric('逆变换首个样值',Math.abs(head[0])<1e-12?'≈ 0':head[0].toFixed(5),gold)+
       metric('共有区间最大绝对误差',q.wrap?q.maxError.toFixed(5):q.maxError.toExponential(2),ice);
     note.textContent='两序列长度 144 和 8065，线性卷积需 144 + 8065 − 1 = 8208 点。'+(q.wrap?
       '只用 8192 点，最后 16 点按周期叠到开头。中图虚线为原始开头。逆变换开头与原末段之差接近零。':
       '变换长度足够，尾部留在原位。两种计算的微小差异来自浮点舍入。中图虚线为原始开头。')
   };
   $('ctrlCsv').onclick=()=>saveControl('补零长度对照','FFT点数,样本,线性卷积,逆变换,逆变换减线性,理论折回量',
     set.flatMap(q=>Array.from(q.freq,(v,i)=>[q.nfft,i,q.time[i],v,q.error[i],q.time[i+q.nfft]||0])))
 }else{
   const rows=echoResolution(),gaps=[...new Set(rows.map(x=>x.gap))],widths=[...new Set(rows.map(x=>x.width))];
   let mode=2,active=rows.find(r=>r.gap===4&&r.width===8);
   const choose=choices('tol',['动态容差','固定 2 m','固定 1 m','固定 0.5 m'],i=>mode=i);
   body.innerHTML='<div id="accGrid"><div><div id="accCaption">纵轴 脉宽 / ms　·　横轴 斜距差 / m</div><div id="accCells"></div>'+
    '<div id="accKey"><b>✓ 双峰均匹配</b><em>× 双峰有偏差超限</em><span>− 单峰</span></div></div>'+
    '<div id="accResult"><div id="accSummary"></div>'+canvas('accuracyPlot','选中参数的相关输出和真实目标')+'<div id="accDetail"></div></div></div>';
   const target=$('accCells'),cells=[];
   const label=v=>{const el=document.createElement('span');el.textContent=v;target.append(el)};
   label('↘');gaps.forEach(label);
   for(const width of widths){
     label(width);
     for(const row of rows.filter(r=>r.width===width)){
       const b=document.createElement('button');b.dataset.gap=row.gap;b.dataset.width=width;
       b.onclick=()=>{active=row;paint()};cells.push([b,row]);target.append(b)
     }
   }
   let last;
   paint=()=>{
     choose(mode);
     for(const [b,r] of cells){
       const test=r.tests[mode];
       b.textContent=test.ok?'✓':r.hits.length===2?'×':'−';
       b.setAttribute('aria-pressed',r===active);
       b.className=test.ok?'both':r.hits.length===2?'outside':'single';
       b.title=r.gap+' m，'+r.width+' ms，'+r.hits.length+' 个峰，匹配 '+test.matched+' 个目标';
       b.setAttribute('aria-label',b.title)
     }
     const ok=rows.filter(r=>r.tests[mode].ok).length,fp=rows.reduce((n,r)=>n+r.tests[mode].falsePos,0);
     const double=rows.filter(r=>r.hits.length===2).length;
     $('accSummary').innerHTML=metric('检出两峰',double+' / 108')+metric('双峰均匹配',ok+' / 108',mint)+metric('未匹配峰',fp,gold);
     const {gap,width,hits}=active,test=active.tests[mode];
     if(last?.row!==active)last={row:active,data:echoTheory(width,gap)};
     const r=last.data;
     const close=gap<=8&&width<=12,start=close?492:468,end=close?512:548;
     const ticks=Array.from({length:5},(_,i)=>start+i*(end-start)/4);
     const marks=hits.map(d=>[(d-start)/(end-start),r.score[Math.round(d*16)],true]);
     graph($('accuracyPlot'),[{scale:1,waves:[[r.score.slice(start*16,end*16+1),ice]],marks,
      label:'斜距差 '+gap+' m　·　'+width+' ms 脉冲'}],ticks,null,'m');
     $('accDetail').innerHTML='设定斜距　500 / '+(500+gap)+' m<br>保留峰　'+hits.join(' / ')+' m　·　容差 '+test.tol+' m<br>绝对误差　'+test.errors.map(e=>e===null?'未匹配':e+' m').join(' / ')+
       '<br>匹配 '+test.matched+' / 2　·　误报 '+test.falsePos+'　·　漏检 '+(2-test.matched)
     note.textContent='检测只做一次，换容差仅重新匹配。动态容差取 2 m 与声速 × 脉宽 ÷ 4 的较大值。误报为所有组内未匹配的峰。点击方格查看该组读数。'
   };
   $('ctrlCsv').onclick=()=>saveControl('分辨力容差对照','斜距差_m,脉宽_ms,容差模式,容差_m,检测斜距_m,峰数,匹配数,误报,漏检,双峰且均匹配,A误差_m,B误差_m',
     rows.flatMap(r=>r.tests.map((t,i)=>[r.gap,r.width,i?'固定':'动态',t.tol,r.hits.join(' '),r.hits.length,t.matched,t.falsePos,2-t.matched,+t.ok,...t.errors])))
 }
 const extra12=study==='seam'?'split':!extended&&!study?(tab===5?'transfer':tab===4?'cross':null):null;
 if(extra12)mount12(body.parentNode,opts,extra12,()=>paint());
 if(extra12||(!extended&&!study&&tab===6)){
   const key=tab===5?'spacing':tab===4?'energy':'endpoint',go=document.createElement('button');
   go.className='shortcut14';go.textContent=case14[key].label;go.dataset.case14=key;
   go.onclick=()=>{
     if(!extra12){select('seam');document.querySelector('[data-case14="endpoint"]').click();return}
     $(extra12+'12').click();$(key+'14').click()
   };
   root.querySelector('.ctrl-head').append(go)
 }
 if(tab===5&&!extended&&!study&&location.hash.startsWith('#quad'))ask(true);
 return ()=>{if(prompt.hidden&&body.isConnected)paint()}
}

// All three follow-up experiments operate on fixed samples, never on desk state.
// Repeat the same positive-peak rule as simulate(), allowing a scaled template
// and a fixed threshold independent of transmission level.
function evidencePeaks(score,threshold,spacing,gap=4){
 const candidates=[],kept=[];
 for(let k=1;k<score.length-1;k++){
   const s=score[k];
   if(s>threshold&&s>score[k-1]&&s>=score[k+1])candidates.push(k)
 }
 // Symmetric side peaks may differ at machine precision. Resolve a tie
 // using the earlier sample. Only ranking is rounded, never exported scores.
 const rank=k=>Math.round(score[k]*1e11);
 for(const k of candidates.sort((a,b)=>rank(b)-rank(a)||a-b)){
   if(kept.every(i=>Math.abs(i-k)>spacing))kept.push(k)
 }
 const d=kept.map(k=>k/16),test=echoMatch(d,gap,1);
 return {hits:d.sort((a,b)=>a-b),ok:+test.ok,matched:test.matched,falsePos:test.falsePos}
}

function evidenceEnergy(){
 const ref=echoTheory(12,4),short=echoTheory(4,4);
 const sum2=x=>x.reduce((s,v)=>s+v*v,0);
 const gain=Math.sqrt(sum2(ref.tx)/sum2(short.tx)),sigma=.40;
 const threshold=x=>Math.max(.12,4.6*sigma/Math.sqrt(sum2(x)));
 const high=threshold(short.tx),low=threshold(ref.tx);
 const clips=window.SURVEY.noise.map(s=>new Float32Array(Uint8Array.from(atob(s),a=>a.charCodeAt(0)).buffer));
 const rows=[];
 for(const amplitude of [1,gain]){
   const tx=short.tx.map(v=>amplitude*v),energy=sum2(tx);
   const samples=clips.map(clip=>{
     const rx=short.rx.map((v,i)=>amplitude*v+sigma*clip[i]);
     const out=new Float64Array(N-tx.length+2);
     correlate(rx,tx,out,energy);
     return out
   });
   for(const gate of [high,low]){
     const trials=samples.map((score,i)=>({
       index:i,start:1.5*(i<4?i:i-4),a:score[8000],b:score[8064],
       trace:score.slice(7904,8161),...evidencePeaks(score,gate,tx.length*minPeakRatio)
     }));
     const sum=k=>trials.reduce((s,t)=>s+t[k],0);
     rows.push({gain:amplitude,threshold:gate,automatic:+(Math.abs(gate-threshold(tx))<1e-12),
       energy:energy/sum2(ref.tx),pass:sum('ok'),matched:sum('matched'),falsePos:sum('falsePos'),
       exact:trials.filter(t=>t.hits.length===2&&t.hits[0]===500&&t.hits[1]===504).length,trials})
   }
 }
 return {gain,sigma,high,low,rows}
}

function evidencePhaseGrid(){
 const rows=[1,-1].map(sign=>({sign,double:0,pass:0,cells:[]}));
 const pulses=new Map();
 for(const {gap,width} of evidenceSettings()){
   // Compute only windows that overlap a pulse. Before and after these windows
   // the record is identically zero. Keep full-record indices for detection.
   if(!pulses.has(width))pulses.set(width,echoTheory(width).tx);
   const tx=pulses.get(width),lag=gap*16,L=tx.length,start=8000-L+1;
   const aa=.95/(1+500/520),ab=.95/(1+(500+gap)/520);
   for(const row of rows){
     const score=new Float64Array(N),rx=new Float64Array(3*L-2+lag);
     for(let i=0;i<L;i++){
       rx[i+L-1]+=tx[i]*aa;
       rx[i+L-1+lag]+=row.sign*tx[i]*ab
     }
     correlate(rx,tx,score.subarray(start),tx.reduce((s,v)=>s+v*v,0));
     const result=evidencePeaks(score,.12,L*minPeakRatio,gap);
     row.double+=+(result.hits.length===2);row.pass+=result.ok;
     row.cells.push({gap,width,a:score[8000],b:score[8000+lag],...result})
   }
 }
 const change=fn=>rows[0].cells.reduce((n,cell,i)=>n+Number(fn(cell,rows[1].cells[i])),0);
 return {rows,added:change((a,b)=>a.hits.length!==2&&b.hits.length===2),
   lost:change((a,b)=>a.hits.length===2&&b.hits.length!==2),
   passed:change((a,b)=>!a.ok&&b.ok),failed:change((a,b)=>a.ok&&!b.ok)}
}

function evidenceSettings(){
 return [1,2,3,4,5,6,8,10,12,16,20,25].flatMap(gap=>[2,4,6,8,12,16,24,32,36].map(width=>({gap,width})))
}

function evidencePadRange(){
 const tx=echoTheory(12,4).tx;
 const energy=tx.reduce((s,v)=>s+v*v,0);
 return {rows:[8192,8208,16384].map(nfft=>{
   const model=echoPadding(nfft),rx=new Float64Array(N),out=new Float64Array(N);
   // Compare the returned samples in the same 1.5 s record. No tail is restored
   // to the 8192-point case before detection.
   rx.set(model.freq);correlate(rx,tx,out,energy);
   const score=out.slice(0,16),head=rx.slice(0,16);
   return {nfft,wrap:model.wrap,maxError:model.maxError,head,score,headMax:Math.max(0,...score),
     threshold:.12,trace:out.slice(7904,8161),...evidencePeaks(out,.12,tx.length*minPeakRatio)}
 })}
}

// Cache whole experiments after first use, so scrubbing the lecture or opening
// another tab never recomputes all 216 signals. Treat this numeric data as read-only.
const evidenceData=new Map();
function echoEvidence(kind){
 if(!evidenceData.has(kind)){
   const fn={energy:evidenceEnergy,phaseGrid:evidencePhaseGrid,padRange:evidencePadRange}[kind];
   if(typeof fn!=='function')throw RangeError('未知对照实验');
   evidenceData.set(kind,fn())
 }
 return evidenceData.get(kind)
}

function drawEvidence(kind,{opts,body,note,choices,canvas,metric,graph,mint,gold,ice,white,muted}){
 const data=echoEvidence(kind),rows=data.rows;
 const signalTicks=[494,498,502,506,510];
 const distances=a=>a.length?a.join(' / ')+' m':'无峰';
 body.dataset.experiment=kind;
 if(kind==='energy'){
   let clip=0,group=0;
   opts.innerHTML='<label>DeepShip 片段<select id="evidenceClip">'+rows[0].trials.map(t=>
     '<option value="'+t.index+'">'+(t.index<4?'客船':'油轮')+'　'+t.start.toFixed(1)+' – '+(t.start+1.5).toFixed(1)+' s</option>').join('')+'</select></label>';
   const cells=rows.map((r,i)=>'<button data-energy="'+i+'"><strong>'+r.pass+' / 10</strong><span>'+(r.automatic?'按公式':'固定门限')+'</span></button>');
   body.innerHTML='<div class="ev-board"><div class="ev-plot">'+canvas('evTrace','指定片段中两路目标的相关输出和检测门限')+
     '<div class="ev-caption" id="evReading"></div></div><div class="ev-table">'+
     '<b>两峰均匹配的片段数</b><div id="evMatrix"><span>门限</span><span>高　'+data.high.toFixed(4)+'</span><span>低　'+data.low.toFixed(4)+'</span>'+
     '<span>等幅<br>× 1</span>'+cells.slice(0,2).join('')+'<span>等能量<br>× '+data.gain.toFixed(3)+'</span>'+cells.slice(2).join('')+
     '</div><div id="evTotals"></div></div></div>';
   const buttons=body.querySelectorAll('[data-energy]');
   const paint=()=>{
     const r=rows[group],t=r.trials[clip],lane=$('evTrace');
     buttons.forEach((b,i)=>b.setAttribute('aria-pressed',group===i));
     const marks=t.hits.filter(d=>d>=494&&d<=510).map(d=>[(d-494)/16,t.trace[d*16-7904],true]);
     graph(lane,[{label:'归一化相关输出　·　虚线为门限 '+r.threshold.toFixed(4),scale:.8,
       threshold:r.threshold,waves:[[t.trace,ice]],marks} ],signalTicks,null,'m');
     $('evReading').innerHTML='<span>500 m　'+t.a.toFixed(4)+'</span><span>504 m　'+t.b.toFixed(4)+'</span><b>'+distances(t.hits)+'</b>';
     $('evTotals').innerHTML='相对 12 ms 脉冲能量　<b>'+(100*r.energy).toFixed(2)+'%</b><br>全部 10 段　命中 '+r.matched+' / 20　误报 '+r.falsePos+'<br>恰好读出 500 与 504 m　<b>'+r.exact+' / 10</b>';
     note.textContent=r.threshold===data.high?
       '点击表格切换条件。同步放大脉冲与模板，公式门限随能量提高而降低。保持原幅度，只把门限降到 '+data.low.toFixed(4)+'，这批片段也全部通过。':
       '低门限下两组均通过，读数仍有差异。选客船 4.5 – 6.0 s 的片段，比较同一列两格中第二个峰的位置。'
   };
   buttons.forEach((b,i)=>b.onclick=()=>{group=i;paint()});
   $('evidenceClip').onchange=e=>{clip=+e.target.value;paint()};
   $('ctrlCsv').onclick=()=>saveControl('近邻船噪门限对照','幅度倍数,相对能量,门限,公式门限,录音,起点_s,标准差,A处相关值,B处相关值,检测斜距_m,匹配数,误报,双峰均匹配',
     rows.flatMap(r=>r.trials.map(t=>[r.gain,r.energy,r.threshold,r.automatic,t.index<4?'passenger30':'tanker50',t.start,
       data.sigma,t.a,t.b,t.hits.join(' '),t.matched,t.falsePos,t.ok])));
   return paint
 }
 if(kind==='phaseGrid'){
   let selected=rows[0].cells.findIndex(c=>c.gap===4&&c.width===12),highlight=0;
   const choose=choices('highlight',['全部参数','突出新增双峰'],i=>highlight=i);
   const gaps=[...new Set(rows[0].cells.map(s=>s.gap))],widths=[...new Set(rows[0].cells.map(s=>s.width))];
   const isNew=i=>rows[0].cells[i].hits.length!==2&&rows[1].cells[i].hits.length===2;
   const panels=rows.map((row,j)=>{
     let content='<span>↘</span>'+gaps.map(g=>'<span>'+g+'</span>').join('');
     for(const width of widths){
       content+='<span>'+width+'</span>';
       for(const gap of gaps){
         const i=row.cells.findIndex(r=>r.gap===gap&&r.width===width),cell=row.cells[i];
         const label=width+' ms，'+gap+' m，保留 '+distances(cell.hits)+'，匹配 '+cell.matched+' 个';
         content+='<button data-cell="'+i+'" class="'+(cell.ok?'pass':cell.hits.length===2?'over':'single')+(isNew(i)?' gained':'')+
           '" aria-label="'+label+'" title="'+label+'">'+(cell.ok?'✓':cell.hits.length===2?'×':cell.hits.length?'−':'0')+'</button>'
       }
     }
     return '<div class="ev-grid-area"><div class="ev-caption"><b>'+(j?'反相　−B':'同相　+B')+'</b><span>双峰 '+row.double+' / 108</span><strong>合格 '+row.pass+'</strong></div>'+
       '<div class="ev-grid">'+content+'</div><div id="evCell'+j+'"></div></div>'
   });
   body.innerHTML='<div id="evPair">'+panels.join('')+'</div><div class="ev-key"><span>纵轴　脉宽 / ms　　横轴　斜距差 / m</span><b>✓ 双峰合格</b><em>× 双峰超差</em><span>− 单峰　0 无峰</span></div>';
   const cells=body.querySelectorAll('[data-cell]');
   const paint=()=>{
     choose(highlight);
     $('evPair').classList.toggle('highlight',!!highlight);
     cells.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.cell===selected));
     rows.forEach((r,j)=>{
       const c=r.cells[selected];
       $('evCell'+j).innerHTML='<span>'+c.width+' ms　斜距差 '+c.gap+' m</span>　<b>'+distances(c.hits)+'</b>　匹配 '+c.matched+' / 2'
     });
     note.textContent='反转 B 后，新增 '+data.added+' 组双峰，减少 '+data.lost+' 组。按 ±1 m 逐格核对，'+rows[0].cells.filter((c,i)=>c.ok&&rows[1].cells[i].ok).length+' 组始终合格，'+rows[0].cells.filter((c,i)=>!!c.ok!==!!rows[1].cells[i].ok).length+' 组改变判定。只取正峰。'
   };
   cells.forEach(b=>b.onclick=()=>{selected=+b.dataset.cell;paint()});
   $('ctrlCsv').onclick=()=>saveControl('同相反相分辨力对照','B极性,斜距差_m,脉宽_ms,A处相关值,B处相关值,检测斜距_m,峰数,匹配数,误报,双峰均匹配',
     rows.flatMap(row=>row.cells.map(t=>[row.sign,t.gap,t.width,t.a,t.b,t.hits.join(' '),t.hits.length,t.matched,t.falsePos,t.ok])));
   return paint
 }
 let current=0;
 const choose=choices('padCheck',rows.map(r=>r.nfft+' 点'),i=>current=i);
 body.innerHTML='<div class="ev-board" id="evPad"><div class="ev-plot"><div class="ev-combo">'+
    canvas('evHead','逆变换开头的 16 个样值')+canvas('evScore','开头 16 点的正负相关值')+'</div>'+
    canvas('evTrace','目标附近的相关值和门限')+'</div><div class="ev-table" id="evPadStats"></div></div>';
 const paint=()=>{
   choose(current);
   const r=rows[current],t=[0,5,10,15];
   graph($('evHead'),[{label:'逆变换开头',scale:.06,waves:[[r.head,gold]]}],t,null,'点');
   graph($('evScore'),[{label:'开头相关值　× 10⁵',scale:6,waves:[[r.score.map(v=>v*1e5),ice]]}],t,null,'点');
   const marks=r.hits.map(d=>[(d-494)/16,r.trace[d*16-7904],true]);
   graph($('evTrace'),[{label:'目标附近的相关值　·　虚线为门限',scale:.8,threshold:r.threshold,
     waves:[[r.trace,mint]],marks}],signalTicks,null,'m');
   const format=(v,n)=>v<1e-8?v.toExponential(2):v.toFixed(n);
   $('evPadStats').innerHTML=metric('波形最大绝对差',format(r.maxError,5),gold)+
     metric('开头 16 点最大正相关值',format(r.headMax,8),ice)+metric('相关检测门限',r.threshold)+
     metric('整段保留峰',distances(r.hits),mint);
   note.textContent='8192 点时，末尾波形折回到开头。开头的相关值低于 0.12，整段没有新增检测峰。三档都只读到 502 m，两个目标仍未分开。'
 };
 $('ctrlCsv').onclick=()=>saveControl('补零与测距对照','FFT点数,样本,逆变换,相关值,共有区间波形最大绝对差,开头最大正相关值,检测门限,检测斜距_m',
   rows.flatMap(r=>Array.from(r.head,(v,i)=>[r.nfft,i,v,r.score[i],r.maxError,r.headMax,r.threshold,r.hits.join(' ')])));
 return paint
}

// V13.0  The threshold, guard interval and scoring tolerance are independent.
// All four studies use the original 12 kHz sample grid. A delay sample is 1/16 m.
const studyList={
 sweep:[5,'峰距扫描','只看双峰数，能选好筛峰间隔吗？','7 ms 缩到 6 ms，恰好两峰的组数下降。两目标均命中且无误报的组数怎样变？',['下降','上升','不变'],1,'两峰组从 276 降至 183，合格组却从 95 增至 176。'],
 ruler:[4,'容差边界','只调相位，何时一定无法达标？','两目标的斜距差为 4 m，容差各 1 m。筛峰间隔 8 ms，两个读数能同时达标吗？',['不能','可以'],0,'两端最多相隔 6 m。筛峰要求严格超过 6 m，取到边界也不行。'],
 seam:[6,'首次误报','折回后第一个假峰在哪里？','从 504 m 起，每次将 B 移远一个采样格。近端刚出现误报时，样本 8 是否越过 0.12？',['越过','没有'],1,'样本 1 已越过门限，样本 8 只有 0.0874。'],
 mask:[5,'弱目标','第二个峰会在何时消失？','第二路缩至原幅度的 20%，门限 0.12，剩几个峰？',['零个','一个','两个'],1,'第二路峰值约 0.096，未越过门限。'],
 blank:[5,'空白船噪','没有目标时，船噪能骗过检测器吗？','门限由 0.3553 降至 0.30，十段无目标录音中有几段误报？',['0 段','4 段','10 段'],1,'有 4 段误报，合计 6 个假峰。'],
 rules:[4,'相位与判决','只换检测规则，哪些读数会变？','用 |C| 和 C² 检测，门限分别为 0.12 和 0.0144，峰位会改变吗？',['相同','不同'],0,'平方在非负区间单调递增。门限同步平方，过门限的位置与排序都不变。'],
 aliasing:[6,'折回误报','波形折回，为什么会在近处报出目标？','B 移至 510 m，做 8192 点变换，近端会出现误报吗？',['不会','会'],1,'112 点折回，样本 8 的相关值约 0.284，超过 0.12。']
};
function openResearch(key){
 if(!Object.hasOwn(studyList,key))throw RangeError('未知研究对照');
 if($('dlg')?.open&&$('labtrail')){$('labtrail').querySelector('[data-path='+key+']').click();return}
 course(studyList[key][0],true);
 document.querySelector('[data-study="'+key+'"]').click()
}
function studyPick(score,truth,threshold,spacing,mode=0,tolerance=1,includeZero=false){
 // Rank with 11-place ties. Match to truth only after all peak decisions.
 const y=mode?score.map(Math.abs):score;
 const rank=i=>Math.round(y[i]*1e11),candidates=[];
 // Only the endpoint counterexample enables this one-sided test.
 if(includeZero&&y[0]>threshold&&rank(0)>rank(1))candidates.push(0);
 for(let i=1;i<y.length-1;i++)if(y[i]>threshold&&rank(i)>rank(i-1)&&rank(i)>=rank(i+1))candidates.push(i);
 return studyRanked(candidates.sort((a,b)=>rank(b)-rank(a)||a-b),truth,spacing,tolerance)
}
function studyRanked(candidates,truth,spacing,tolerance){
 const peaks=[];
 for(const k of candidates)if(peaks.every(i=>Math.abs(i-k)>spacing))peaks.push(k);
 const errors=truth.map(()=>null),fpAt=[];
 for(const i of peaks){
   const d=i/16;
   let j=-1;
   for(let a=0;a<truth.length;a++)if(errors[a]===null&&(j<0||Math.abs(truth[a]-d)<Math.abs(truth[j]-d)))j=a;
   if(j>=0&&Math.abs(truth[j]-d)<=tolerance)errors[j]=Math.abs(truth[j]-d);else fpAt.push(d)
 }
 const hit=errors.filter(x=>x!==null).length;
 return {candidates,fpAt:fpAt.sort((a,b)=>a-b),groups:peaks.sort((a,b)=>a-b),peaks:peaks.map(i=>i/16),errors,hit,fp:peaks.length-hit,miss:truth.length-hit}
}
function studySignal(samples,gap,gain,angle,guard){
 const tx=new Float64Array(samples),rx=new Float64Array(N),score=new Float64Array(N);
 const a=.95/(1+500/520),b=gain*.95/(1+(500+gap)/520);
 const lag=gap*16,phase=(angle%360)*Math.PI/180;
 let energy=0,ea=0,eb=0,es=0,cross=0;
 for(let j=0;j<samples;j++){
   const window=Math.sin(Math.PI*j/(samples-1))**2;
   tx[j]=window*Math.cos(j*Math.PI/4);
   const A=tx[j]*a,B=b*window*Math.cos(j*Math.PI/4+phase);
   energy+=tx[j]**2;ea+=A*A;eb+=B*B;
   rx[8000+j]+=A;rx[8000+lag+j]+=B;
   if(j>=lag)cross+=2*A*rx[8000+j]-2*A*A
 }
 for(let j=8000;j<8000+samples+lag;j++)es+=rx[j]**2;
 const start=8000-samples+1;
 correlate(rx.subarray(start,8000+lag+2*samples-1),tx,score.subarray(start),energy);
 const truth=[500,500+gap],test=studyPick(score,truth,.12,12*guard);
 return {tx,rx,score,ratio:es/(ea+eb),cross:cross/F,test,truth,samples,gap,gain,guard,angle,scale:samples/16}
}
function studyPhase(deg){
 const r=studySignal(144,4,1,deg,9.84);
 const abs=studyPick(r.score,r.truth,.12,144*minPeakRatio,1);
 // Compare equivalent decision levels, not equal numerical labels in different units.
 const square=studyPick(r.score.map(v=>v*v),r.truth,.12**2,144*minPeakRatio);
 r.tests=[r.test,abs,square];
 return r
}
function studyBlank(){
 if(evidenceData.has('blank'))return evidenceData.get('blank');
 const pulse=studySignal(48,4,1,0,3.28).tx,energy=pulse.reduce((s,v)=>s+v*v,0);
 const clips=window.SURVEY.noise.map(s=>new Float32Array(Uint8Array.from(atob(s),a=>a.charCodeAt(0)).buffer));
 const groups=[[],[500],[500,504]].map(truth=>{
   const scores=clips.map((clip,i)=>{
     const rx=Float64Array.from(clip,v=>v*.4),out=new Float64Array(N);
     for(let d of truth)for(let j=0;j<pulse.length;j++)rx[d*16+j]+=.95/(1+d/520)*pulse[j];
     correlate(rx,pulse,out,energy);return out
   });
   return [.6198,.3553,.30,.25,.20].map(gate=>{
     const rows=scores.map((score,index)=>({index,score,...studyPick(score,truth,gate,3.28*12)}));
     const sum=k=>rows.reduce((s,t)=>s+t[k],0);
     return {gate,truth,rows,fp:sum('fp'),miss:sum('miss'),hit:sum('hit'),alarmed:rows.filter(t=>t.fp>0).length}
   })
 });
 evidenceData.set('blank',groups);return groups
}
// The two buffers are 144 samples and d*16+1 samples long. A chirp
// convolution supplies the exact DFT even for prime output lengths.
function studyExact(x,y=new Float64Array(x.length),inverse=false){
 const n=x.length;
 if(!(n&(n-1)))return fourier(x,y,inverse);
 const m=2**Math.ceil(Math.log2(2*n-1));
 const [a,b,c,d]=Array.from({length:4},()=>new Float64Array(m));
 for(let j=0;j<n;j++){
   const theta=(inverse?1:-1)*Math.PI*(j*j%(2*n))/n,cs=Math.cos(theta),sn=Math.sin(theta);
   a[j]=x[j]*cs-y[j]*sn;b[j]=x[j]*sn+y[j]*cs;
   c[j]=cs;d[j]=-sn;if(j){c[m-j]=cs;d[m-j]=-sn}
 }
 fourier(a,b);fourier(c,d);
 for(let j=0;j<m;j++){const r=a[j]*c[j]-b[j]*d[j];b[j]=a[j]*d[j]+b[j]*c[j];a[j]=r}
 fourier(a,b,true);
 for(let j=0;j<n;j++){
   const theta=(inverse?1:-1)*Math.PI*(j*j%(2*n))/n,cs=Math.cos(theta),sn=Math.sin(theta);
   x[j]=(a[j]*cs-b[j]*sn)/(inverse?n:1);y[j]=(a[j]*sn+b[j]*cs)/(inverse?n:1)
 }
 return [x,y]
}
function studyBounds(guard,tol=1){
 const required=guard*.75,maximum=4+2*tol;
 // On the 1/16 m grid, both acceptable endpoints are representable.
 return {required,maximum,possible:required<maximum,minSteps:Math.floor(guard*12)+1}
}
function studyGuards(){
 if(evidenceData.has('guards'))return evidenceData.get('guards');
 const all=[9.84,8,7,6,5.33,4,3.28].map(guard=>({guard,two:0,both:0,clean:0,rows:[]}));
 for(let angle=0;angle<360;angle++){
   const {score,truth}=studySignal(144,4,1,angle,9.84);
   for(const block of all){
     const t=studyPick(score,truth,.12,12*block.guard);
     block.two+=+(t.peaks.length===2);block.both+=+(t.hit===2);block.clean+=+(t.hit===2&&!t.fp);
     block.rows.push(t)
   }
 }
 evidenceData.set('guards',all);return all
}
// The near search excludes sample 0. Only interior local maxima can
// trigger the detector. Test the height independently of the gate.
function studyNear(score){
 const rank=i=>Math.round(1e11*score[i]);
 let earlyIndex=null,earlyValue=0;
 for(let i=1;i<144;i++){
   if(rank(i)>0&&rank(i)>rank(i-1)&&rank(i)>=rank(i+1)&&rank(i)>Math.round(1e11*earlyValue)){
     earlyIndex=i;earlyValue=score[i]
   }
 }
 return {earlyIndex,earlyValue}
}
function studySeams(){
 if(evidenceData.has('seams'))return evidenceData.get('seams');
 const all=Array.from({length:121},(_,i)=>{
   const d=504+i/16;
   const {fold,earlyIndex,earlyValue,ghost,p8,test}=studyWrap(d,[8192]).cases[0];
   return {d,fold,earlyIndex,earlyValue,p8,ghost,peaks:test.peaks}
 });
 evidenceData.set('seams',all);return all
}
function studySpectrum(tx,h,nfft){
 if(nfft<Math.max(h.length,tx.length))throw RangeError('变换长度不足以容纳输入');
 const x=new Float64Array(nfft),a=new Float64Array(nfft);x.set(tx);a.set(h);
 const [,y]=studyExact(x),[,b]=studyExact(a);
 for(let i=0;i<nfft;i++){
   const real=x[i]*a[i]-y[i]*b[i];y[i]=x[i]*b[i]+y[i]*a[i];x[i]=real
 }
 studyExact(x,y,true);return x
}
function studyWrap(d=510,lengths=[8192,16384],initialPhase=0){
 const t=studySignal(144,d-500,1,0,9.84),tx=t.tx,h=new Float64Array(d*16+1);
 h[8000]=.95/(1+500/520);h[d*16]=.95/(1+d/520);
 // Rotate the carrier of the emitted pulse and use that same pulse as the
 // template. Both paths keep their original impulse locations and weights.
 if(initialPhase){
   t.rx.fill(0);
   for(let j=0;j<tx.length;j++){
     tx[j]=Math.sin(Math.PI*j/(tx.length-1))**2*Math.cos(j*Math.PI/4+initialPhase*Math.PI/180);
     for(const k of [8000,d*16])t.rx[k+j]+=h[k]*tx[j]
   }
 }
 const width=tx.length+h.length-1;
 const cases=lengths.map(nfft=>{
   const rx=new Float64Array(N),score=new Float64Array(N);
   rx.set(studySpectrum(tx,h,nfft));
   correlate(rx,tx,score,tx.reduce((s,v)=>s+v*v,0));
   const fold=Math.max(0,width-nfft);
   const test=studyPick(score,t.truth,.12,144*minPeakRatio);
   // The complex inverse transform is already padded with zeros to N. Count
   // mathematical nonzero values separately from occupied support positions.
   let maxError=0,nonzero=0;
   for(let i=0;i<width;i++){
     maxError=Math.max(maxError,Math.abs(rx[i]-t.rx[i]));
     if(i>=nfft&&Math.abs(t.rx[i])>1e-12)nonzero++
   }
   return {nfft,width,rx,fold,maxError,nonzero,score,test,p8:score[8],...studyNear(score),ghost:test.peaks.some(d=>d<9)}
 });
 return {d,h,tx,linear:t.rx,cases}
}
function echo16Tail(){
 const ns=[8266,8301,8302,8303,8304];
 const rows=[0,45].flatMap(phi=>{
   const a=studyWrap(510,ns,phi);
   return a.cases.map(q=>[phi,q.nfft,q.fold,q.nonzero,a.linear[8302],a.linear[8303],q.maxError,q.test.peaks.join(' '),q.test.hit,q.test.fp])
 });
 return ['补零初相反例','发射初相_deg,变换点数,越界位置,幅度超1e-12的越界点,y8302,y8303,最大波形差,保留峰_m,命中,误报',rows]
}
const studyRules=['正峰','绝对值','平方'];
function studyTable(key,custom){
 const fields='检测斜距_m,峰数,匹配数,误报,漏检';
 const pack=t=>[t.peaks.join(' '),t.peaks.length,t.hit,t.fp,t.miss];
 if(key==='sweep'){
   return ['峰距与初相联合扫描','筛峰间隔_ms,B初相_deg,'+fields+',恰好两峰,两目标均命中,两目标均命中且无误报',
     studyGuards().flatMap(b=>b.rows.map((t,i)=>[b.guard,i,...pack(t),+(t.peaks.length===2),+(t.hit===2),+(t.hit===2&&!t.fp)]))]
 }
 if(key==='ruler'){
   return ['容差区间与严格峰距','筛峰间隔_ms,距离须严格超过_m,最少间隔点数,两区间最远距离_m,几何可行,恰好两峰组数,两目标均命中组数,均命中且无误报组数',
     studyGuards().map(b=>{
       const f=studyBounds(b.guard);
       return [b.guard,+f.required.toFixed(4),f.minSteps,f.maximum,+f.possible,b.two,b.both,b.clean]
     })]
 }
 if(key==='seam'){
   return ['近端假峰逐点定位','B斜距_m,线性卷积点数,折回点数,近端最高正峰样本,最高正峰相关值,样本8相关值,近端误报,整段检测斜距_m',
     studySeams().map(q=>[q.d,q.fold+8192,q.fold,q.earlyIndex,q.earlyValue,q.p8,+q.ghost,q.peaks.join(' ')])]
 }
 if(key==='mask'){
   const rows=[];
   const [L,g,,q]=custom||[48,4,.2,3.28];
   for(let i=0;i<=20;i++){
     const r=studySignal(L,g,i/20,0,q);
     rows.push([L,g,i/20,q,r.scale,r.score[8000+g*16],r.test.candidates.length,...pack(r.test)])
   }
   return ['弱目标幅比对照','脉冲采样点,斜距差_m,B幅度倍率,筛峰间隔_ms,距离尺度_m,B处相关值,候选峰数,'+fields,rows]
 }
 if(key==='blank'){
   const rows=[];
   for(const block of studyBlank())for(const g of block)for(const r of g.rows)
     rows.push([g.truth.length,g.gate,r.index<4?'passenger30':'tanker50',1.5*(r.index<4?r.index:r.index-4),...pack(r)]);
   return ['无目标船噪对照','目标数,门限,录音,起点_s,'+fields,rows]
 }
 if(key==='rules'){
   const rows=[];
   for(let i=0;i<=360;i++){
     const r=studyPhase(i);
     r.tests.forEach((p,j)=>rows.push([i,studyRules[j],j===2?.0144:.12,r.ratio,r.cross,...pack(p)]))
   }
   return ['连续相位判决对照','B初相_deg,判决规则,门限,叠加能量比,交叉项,'+fields,rows]
 }
 const rows=[];
 for(let i=0;i<=120;i++){
   const r=studyWrap(504+i/16);
   for(const c of r.cases)rows.push([r.d,r.h.length,c.width,c.nfft,c.fold,c.p8,...pack(c.test)])
 }
 return ['折回误报对照','B斜距_m,冲激响应点数,线性卷积点数,FFT点数,折回点数,样本8相关值,'+fields,rows]
}

// Paired comparisons reuse the identical ranked candidates at each initial
// phase. Truth is consulted only after the accepted list has been determined.
function studyPaired(guard,tol=1){
 const ref=studyGuards()[2],states=[0,0,0,0],rows=[];
 const clean=t=>+(t.hit===2&&!t.fp);
 let both=0,two=0;
 for(const before of ref.rows){
   const q=studyRanked(before.candidates,[500,504],guard*12,tol);
   const state=2*clean(before)+clean(q);
   states[state]++;rows.push(q);two+=+(q.peaks.length===2);both+=+(q.hit===2)
 }
 return {guard,tol,rows,states,two,both,clean:states[1]+states[3]}
}
function studySupplement(key,guard=6){
 if(key==='sweep'){
   const base=studyGuards()[2],pair=studyPaired(guard);
   return ['逐角配对复核','B初相_deg,原筛峰间隔_ms,新筛峰间隔_ms,原读数_m,新读数_m,原合格,新合格,变化',
     pair.rows.map((b,i)=>{
       const a=base.rows[i],p=+(a.hit===2&&!a.fp),q=+(b.hit===2&&!b.fp);
       return [i,7,guard,a.peaks.join(' '),b.peaks.join(' '),p,q,['均未通过','新增通过','失去通过','均通过'][p*2+q]]
     })]
 }
 if(key==='ruler'){
   const rows=[];
   for(const b of studyGuards())for(let n=8;n<=28;n++){
     const t=n/16,u=studyBounds(b.guard,t),p=studyPaired(b.guard,t);
     rows.push([b.guard,t,u.maximum,u.minSteps,+u.possible,p.two,p.both,p.clean])
   }
   return ['容差边界复核','筛峰间隔_ms,单侧容差_m,两读数最远间距_m,最少采样间隔,几何可行,恰好两峰组数,双中组数,合格组数',rows]
 }
 if(key!=='seam')throw Error('未知复核项目');
 if(evidenceData.has('pad510'))return evidenceData.get('pad510');
 const table=['逐点补零复核','B斜距_m,变换点数,折回点数,近端最高正峰样本,最高正峰相关值,近端误报,检测斜距_m,命中,误报,漏检',
   Array.from({length:113},(_,i)=>{
     const r=studyWrap(510,[8192+i]).cases[0],q=r.test;
     return [510,r.nfft,r.fold,r.earlyIndex,r.earlyValue.toFixed(10),+r.ghost,q.peaks.join(' '),q.hit,q.fp,q.miss]
   })];
 evidenceData.set('pad510',table);return table
}
function drawPairing(el,pair,angle){
 const [c,w,h]=fit(el);if(!(w&&h))return;
 c.clearRect(0,0,w,h);
 const ref=studyGuards()[2],axis=48,span=w-axis-8;
 const f=Math.min(16,Math.max(12,h/4.5));c.font=f+'px "Times New Roman",KaiTi,"Kaiti SC",serif';
 for(const [k,g] of [ref,pair].entries()){
   const y=k*h*.31;c.fillStyle='#cce4ef';c.textAlign='left';c.fillText(g.guard+' ms',0,y+h*.21);
   g.rows.forEach((t,i)=>{
     c.fillStyle=t.hit===2&&!t.fp?'#79ead4':t.peaks.length===2?'#c2723c':'#243f52';
     c.fillRect(axis+span*i/360,y+.5,span/360+1,h*.255)
   })
 }
 c.fillStyle='#fff';c.fillRect(axis+(angle+.5)*span/360-1,0,2,h*.61);
 for(let v of [0,90,180,270,359]){
   c.textAlign=v===0?'left':v===359?'right':'center';
   c.fillText(v+'°',axis+span*v/360,h-3)
 }
 el._origin=axis;el._span=span
}
function drawBounds(el,u,peaks){
 const tol=(u.maximum-4)/2,lo=500-tol,hi=504+tol;
 const [c,w,h]=fit(el);if(!(w&&h))return;
 const fs=Math.max(12,Math.min(20,Math.round(w/39))),x=d=>fs*1.4+(w-fs*2.8)*(d-497)/10;
 c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';c.textAlign='center';
 const label=(s,d,y,color)=>{c.fillStyle=color;c.fillText(s,x(d),y)};
 c.lineWidth=1.5;
 line(c,x(lo),h*.29,x(hi),h*.29,'#9fc5e2');
 label('两端最远相隔 '+u.maximum+' m',502,h*.29-fs*.46,'#d8edff');
 for(const [d,col] of [[500,'#75ead2'],[504,'#ffbe7a']]){
   c.fillStyle=col+'40';c.fillRect(x(d-tol),h*.29,x(d+tol)-x(d-tol),h*.24);
   for(const k of [d-tol,d+tol]){
     line(c,x(k),h*.23,x(k),h*.53,col);if(k===lo||k===hi)label(k,k,h*.53+fs,col)
   }
   label(d+' m',d,h*.41+fs*.31,col)
 }
 for(const p of peaks)if(p>=497&&p<=507){
   c.fillStyle='#f6faff';c.beginPath();c.arc(x(p),h*.53,.25*fs,0,Math.PI*2);c.fill()
 }
 const color=u.possible?'#75ead2':'#ffbe7a';
 c.lineWidth=2.5;line(c,x(lo),h*.77,x(lo+u.required),h*.77,color);
 for(const a of [lo,lo+u.required])line(c,x(a),h*.72,x(a),h*.82,color);
 label('两峰间距须 > '+Number(u.required.toFixed(4))+' m',502,h*.77+fs*1.22,color)
}
function drawFrontier(el,rows,frac){
 const [c,w,h]=fit(el);if(!(w&&h))return;
 const fs=Math.max(12,Math.min(20,Math.round(w/40))),x=a=>fs*2.5+(w-fs*3.6)*a;
 const y=v=>h-fs*1.6-(h-fs*3.4)*(v+.5);
 c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';
 c.lineWidth=1;
 for(const v of [-.5,0,.12,.5]){
   if(v===.12)c.setLineDash([5,3]);
   line(c,x(0),y(v),x(1),y(v),v===.12?'#c7dfe9':'#284658');c.setLineDash([]);
   c.textAlign='right';c.fillStyle='#c1d5e9';if(v!==0||h>fs*12)c.fillText(v,x(0)-5,y(v)+fs*.28)
 }
 for(let i=0;i<=5;i++){
   if(w<350&&![0,2,5].includes(i))continue;
   c.textAlign=i===0?'left':i===5?'right':'center';c.fillText(504+1.5*i+(i===5?' m':''),x(i/5),h-4)
 }
 for(const [key,col,label,offset] of [['earlyValue','#76ecd5','8192 点　最高正峰',0],['p8','#ffbf74','样本 8',10]]){
   c.textAlign='left';c.fillStyle=col;c.fillText(label,x(0)+fs*offset,fs);
   c.lineWidth=1.8;c.strokeStyle=col;c.beginPath();
   rows.forEach((r,i)=>c.lineTo(x(i/120),y(r[key])));c.stroke()
 }
 c.lineWidth=1.3;line(c,x(frac),y(-.5),x(frac),y(.5),'#f8faff')
}
function drawStudy(key,{opts,body,note,canvas,graph,mint,gold,ice,white,muted}){
 body.dataset.experiment=key;
 body.classList.add('study8');
 const pick=(id,labels)=>labels.map((s,i)=>'<button data-'+id+'="'+i+'">'+s+'</button>').join('');
 const slider=(id,label,min,max,step,value)=>'<label><span>'+label+'</span><input id="rs'+id+'" type="range" min="'+min+'" max="'+max+'" step="'+step+'" value="'+value+'"><output for="rs'+id+'" id="rs'+id+'Value"></output></label>';
 const plot=(id,label)=>canvas('rs'+id,label);
 const setup=(tools,scope,panel)=>{
   body.innerHTML='<div class="rs-tools">'+tools+'</div><div class="rs-work"><div class="rs-chart">'+scope+'</div><div class="rs-out">'+panel+'</div></div>';
 };
 const marks=(q,s,l,r,candidates=false)=>(candidates?q.candidates:q.groups).filter(i=>i>=16*l&&i<=16*r).map(i=>[(i/16-l)/(r-l),s[i],q.groups.includes(i)]);
 const metric=(label,value,col=white)=>'<div class="rs-num"><span>'+label+'</span><b style="color:'+col+'">'+value+'</b></div>';
 const distance=t=>t.peaks.length?t.peaks.join(' / ')+' m':'未检出';
 const tags=(name,i)=>rootNodes(name).forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
 const rootNodes=name=>body.parentNode.querySelectorAll('[data-'+name+']');
 const listen=(name,fn)=>rootNodes(name).forEach((b,i)=>b.onclick=()=>{fn(i);update()});
 const get=id=>+$('rs'+id).value;
 const set=(id,value)=>{$('rs'+id).value=value};
 const write=(id,v)=>$('rs'+id+'Value').textContent=v;
 const num=(x,p=3)=>+x.toFixed(p);
 const readouts=html=>$('rsMetrics').innerHTML=html;
 const caption=html=>$('rsLegend').innerHTML=html;
 const legend='<div id="rsLegend"></div>',panel='<div id="rsMetrics"></div>';
 let show,reset,custom;
 const update=()=>{ $('ctrlFeedback').hidden=true;show() };
 $('ctrlCsv').onclick=()=>saveControl(...studyTable(key,custom?.()));
 $('ctrlCsv').textContent='导出扫描 CSV';
 if(['sweep','ruler','seam'].includes(key)){
   const audit=document.createElement('button');audit.id='rsAudit';audit.textContent=({sweep:'逐角配对',ruler:'容差扫描',seam:'510 m 补零'})[key]+' CSV';
   $('ctrlCsv').after(audit);
   audit.onclick=()=>saveControl(...studySupplement(key,key==='sweep'?get('Spacing'):6))
 }
 if(key==='sweep'||key==='ruler'){
   const blocks=studyGuards(),ruler=key==='ruler';
   let selected=ruler?1:3;
   opts.innerHTML=pick('compare9',ruler?['卡在边界','放宽到 7 ms']:['7 ms','6 ms','3.28 ms']);
   const tools=slider('Angle','B 初相',0,359,1,120)+(ruler?slider('Tolerance','容差 ±',.5,1.75,.0625,1):slider('Spacing','筛峰间隔',3,10,.01,6))+'<label>'+(ruler?'筛峰间隔':'预设')+'<select id="rsWidth">'+blocks.map((r,i)=>'<option value="'+i+'">'+r.guard+' ms</option>').join('')+(ruler?'':'<option value="-1" disabled>自定</option>')+'</select></label>';
   const table='<div class="rs-grid"><div><span>间隔 / ms</span><span>两峰</span><span>双中</span><span>合格</span></div>'+
     blocks.map((b,i)=>'<button data-width9="'+i+'"><strong>'+b.guard+'</strong>'+[b.two,b.both,b.clean].map(v=>'<span style="--bar:'+100*v/360+'%">'+v+'</span>').join('')+'</button>').join('')+'</div>';
   setup(tools,(ruler?plot('Ruler','A 和 B 的容差带与两保留峰的最小间距'):plot('Pair','7 ms 和选定间隔逐度对照，点击定位初相'))+plot('Check','正相关、候选峰与检测峰')+legend,ruler?panel:table);
   const choose=i=>{selected=i;if(!ruler)set('Spacing',blocks[i].guard)};
   reset=()=>{choose(ruler?1:3);set('Angle',120);if(ruler)set('Tolerance',1)};
   listen('compare9',i=>{choose((ruler?[1,2]:[2,3,6])[i]);if(ruler)set('Tolerance',1)});
   listen('width9',choose);
   $('rsWidth').onchange=()=>{choose(get('Width'));update()};
   if(!ruler)$('rsPair').onclick=e=>{
     const el=e.currentTarget;
     set('Angle',Math.floor((e.offsetX-el._origin)*360/el._span));update()
   };
   show=()=>{
     const a=get('Angle'),tol=ruler?get('Tolerance'):1,guard=ruler?blocks[selected].guard:get('Spacing');
     selected=blocks.findIndex(b=>b.guard===guard);
     const b=studyPaired(guard,tol),u=studyBounds(guard,tol);
     const r=studySignal(144,4,1,a,guard),q=b.rows[a];
     if(ruler)write('Tolerance',tol+' m');else write('Spacing',guard+' ms');
     tags('compare9',(ruler?[1,2]:[2,3,6]).indexOf(selected));tags('width9',selected);
     set('Width',selected);write('Angle',a+'°');
     graph($('rsCheck'),[{label:'相关值　·　○ 候选峰　● 保留峰',scale:.8,threshold:.12,
        waves:[[r.score.slice(16*494,16*510+1),ice]],marks:marks(q,r.score,494,510,true)}],
        [494,498,502,506,510],null,'m');
     caption('读数　'+distance(q)+'　　 命中 '+q.hit+' / 2　误报 '+q.fp);
     if(ruler){
       drawBounds($('rsRuler'),u,q.peaks);
       readouts(metric('判为两峰须相距', '> '+num(u.required,4)+' m',gold)+
         metric('对应最少采样间隔',u.minSteps+' 点')+metric('两容差带的最远间距',u.maximum+' m',ice)+
         metric('几何条件',u.possible?'允许':'不允许',u.possible?mint:gold)+
         metric('实际双中组数',b.both+' / 360',b.both?mint:gold));
       note.textContent='容差只影响判分。两端最远 4 + 2 × '+tol+' = '+u.maximum+' m，筛峰要求严格大于 '+num(u.required,4)+' m。'+(!u.possible?'两读数无法同时落在容差内。':b.both?'检查保留峰是否落在色带内。':'几何条件允许，但 360 档初相仍无一双中。')
     }else{
       drawPairing($('rsPair'),b,a);
       const [neither,added,lost,kept]=b.states;
       note.textContent='与 7 ms 逐角配对　'+guard+' ms 合格 '+b.clean+' / 360　·　新增 '+added+'　减少 '+lost+'　均合格 '+kept+'　均未通过 '+neither+'。青色为两路命中且无误报，橙色为恰好两峰却超差。点击色带查初相。'
     }
   }
 }else if(key==='seam'){
   const rows=studySeams(),first=rows.findIndex(t=>t.ghost),g=rows.filter(t=>t.ghost).length;
   let mode=0,last,phi=0;
   opts.innerHTML=pick('jump9',['前一个采样格','首次误报','510 m']);
   setup(slider('Range','B 斜距',504,511.5,.0625,rows[first].d)+slider('Pad','变换点数',8192,8281,1,8192)+'<div class="rs-strip">'+pick('len9',['8192 点','恰好足长','16384 点'])+'</div>',
    plot('Scan','121 格中近端最高局部峰与样本 8 的相关值')+plot('Local','当前距离的近端相关与实际报警样本')+legend+
      '<div class="rs-strip" id="rsSteps" hidden><span>固定 B 在 510 m</span>'+pick('step10',['8216','8233','8266'])+'<button data-step10="5">8301</button><button data-step10="6">8302</button><button data-step10="4">8303</button><button data-step10="3">8304</button> 点<button id="phase16" aria-pressed="false" title="只改变发射脉冲的载波初相，比较倒数第二个样本。">初相 0°</button></div>',panel);
   reset=()=>{mode=0;phi=0;set('Range',rows[first].d)};
   listen('jump9',i=>{set('Range',[rows[first-1].d,rows[first].d,510][i]);mode=0});
   listen('len9',i=>mode=i);
   $('rsPad').addEventListener('input',()=>{mode=3});
   const download15=document.createElement('button');download15.id='residual15';download15.textContent='波形差 CSV';
   download15.onclick=()=>saveControl(...echo15Residual());$('rsAudit').after(download15);
   const test16=document.createElement('button');test16.id='test16Csv';test16.textContent='初相对照 CSV';
   test16.onclick=()=>saveControl(...echo16Tail());download15.after(test16);
   $('phase16').onclick=()=>{phi=phi?0:45;update()};
   const steps=[8216,8233,8266,8301,8302,8303,8304];
   listen('step10',i=>{mode=3;set('Pad',steps[i])});
   show=()=>{
     const d=get('Range'),width=d*16+144,pad=$('rsPad');
     pad.max=width;
     const n=mode===3?get('Pad'):[8192,width,16384][mode];
     if(mode!==3)set('Pad',Math.min(width,n));
     write('Pad',n);
     pad.setAttribute('aria-valuetext',mode===2?'已选 16384 点，拖动改为逐点补零':n+' 点');
     if(d!==510)phi=0;
     $('phase16').textContent='初相 '+phi+'°';
     $('phase16').setAttribute('aria-pressed',!!phi);
     if(!last||d!==last.d||n!==last.nfft||phi!==last.phi){
       const r=studyWrap(d,[n],phi);
       last={d,phi,linear:r.linear,...r.cases[0]};
     }
     const q=last,frac=(d-504)/7.5;
     Object.assign(pad.dataset,{actual:n,fold:q.fold,phase:phi});
     tags('jump9',[rows[first-1].d,rows[first].d,510].indexOf(d));tags('len9',mode);write('Range',d+' m');
     $('rsSteps').hidden=d!==510; tags('step10',steps.indexOf(n));
     const live=d===510;
     body.classList.toggle('foldLive',live);
     body.parentNode.querySelector('.ctrl-head b').textContent=live?(phi?'发射初相 45°　·　B 固定在 510 m':'B 固定在 510 m，逐点补零追踪折回位置'):'首次误报　·　折回后第一个假峰在哪里？';
     note.classList.toggle('take11',live);
     $('rsScan').setAttribute('aria-label',live?'线性卷积末段与实际折回到开头的样本':'121 格中近端最高局部峰与样本 8 的相关值');
     if(live)drawTail11($('rsScan'),q);else drawFrontier($('rsScan'),rows,frac);
     graph($('rsLocal'),[{label:n+' 点　·　近端相关值',threshold:.12,scale:.6,waves:[[q.score.slice(0,33),ice]],
       marks:marks(q.test,q.score,0,2)}],[0,8,16,24,32],null,'点');
     caption('读数　'+distance(q.test)+'　 近端误报 '+(q.ghost?'有':'无')+'　 命中 '+q.test.hit+' / 2　误报 '+q.test.fp);
     const residual=q.maxError<1e-10?'＜10⁻¹⁰':q.maxError<.001?q.maxError.toExponential(2):q.maxError.toFixed(5);
     const peak=q.earlyIndex?q.earlyValue.toFixed(6):'≈ 0';
     readouts(metric('线性卷积长度',width+' 点')+metric('尾部折回',q.fold+' 点',q.fold?gold:mint)+
       (live?metric('折回 |y| > 10⁻¹²',q.nonzero+' 点',q.nonzero?gold:mint)+metric('最大波形差',residual,q.maxError>1e-10?gold:mint):
       metric('近端最高正峰样本',q.earlyIndex??'无',ice))+
       metric('最高正峰值',peak,q.ghost?gold:mint)+
       (live?metric('B 读数',q.test.peaks.find(v=>v>505)?q.test.peaks.find(v=>v>505)+' m':'未检出',ice):
       metric('样本 8 相关值',Math.abs(q.p8)<1e-10?'≈ 0':q.p8.toFixed(6))+
       metric('8192 点时误报组数',g+' / '+rows.length,gold)));
     note.textContent=live?
       (q.ghost?'尾部折回，近端相关峰超过 0.12，报出 '+q.test.peaks.find(v=>v<9)+' m 的假目标。':
        q.test.hit<2?'近端假峰消失，第二个读数仍在 ±1 m 容差外。':
        !q.test.peaks.includes(510)?'两个读数都合格，第二个读数仍偏离 510 m。':
        n===8303?'仅末点 8303 越界，Hann 窗端点为零。波形差小于 10⁻¹⁰，再补 1 点才能完整容纳。':
        n===8302?(phi?'仍有 2 个位置越界。初相 45° 时，倒数第二点为 '+q.linear[8302].toExponential(4)+'，折回后波形已改变。':'仍有 2 个位置越界。末点落在窗端，倒数第二点恰逢载波过零，波形差小于 10⁻¹⁰。'):
        q.fold&&!q.nonzero?'仍有 '+q.fold+' 个位置越界。末点因 Hann 窗为零，波形已在数值精度内吻合。':q.fold?'两个目标都读准了，仍有 '+q.fold+' 个位置折回。':'两个目标都读准了，变换长度可容纳完整的线性卷积。'):
       '上图固定 8192 点，下图逐点重算。选 510 m，追踪卷积尾部怎样折回到近端。'
   }
 }else if(key==='mask'){
   const initial=[48,4,.2,3.28],ids=['Length','Gap','Gain','Guard'];
   opts.innerHTML=pick('mix',['等幅发射','弱回波','长脉冲']);
   setup(slider(ids[0],'脉宽',24,288,1,48)+slider(ids[1],'斜距差',1,12,.0625,4)+
     slider(ids[2],'B 幅度倍率',0,1,.05,.2)+slider(ids[3],'最小峰距',0,15,.01,3.28),
     plot('Main','接收序列、相关输出和保留峰')+legend,panel);
   custom=()=>ids.map(get);
   const preset=i=>ids.forEach((id,j)=>set(id,[[48,4,1,3.28],initial,[144,4,1,9.84]][i][j]));
   reset=()=>preset(1);
   listen('mix',preset);
   show=()=>{
     const [L,d,a,p]=custom(),r=studySignal(L,d,a,0,p),q=r.test;
     tags('mix',[[48,4,1,3.28],initial,[144,4,1,9.84]].findIndex(v=>v.join()===custom().join()));
     write('Length',num(L/12)+' ms');write('Gap',d+' m');write('Gain',Math.round(a*100)+'%');write('Guard',p+' ms');
     const near=L<=72&&d<=6,left=near?495:480,right=near?511:532,sub=v=>v.slice(16*left,16*right+1);
     graph($('rsMain'),[{label:'接收序列　·　B 路乘 '+a.toFixed(2),waves:[[sub(r.rx),mint]],scale:1},
       {label:'相关输出　·　虚线 0.12',waves:[[sub(r.score),ice]],scale:1,threshold:.12,marks:marks(q,r.score,left,right,true)}],
       near?[495,499,503,507,511]:[480,493,506,519,532],null,'m');
     caption('A　500 m　　 B　'+r.truth[1]+' m　　 ○ 候选峰　● 保留峰');
     readouts(metric('脉冲距离尺度　cT / 2',r.scale+' m',ice)+
       metric('B 处相关值',r.score[8000+16*d].toFixed(4),r.score[8000+16*d]>.12?mint:gold)+
       metric('候选 → 保留',q.candidates.length+' → '+q.peaks.length)+
       metric('匹配 / 误报 / 漏检',[q.hit,q.fp,q.miss].join(' / '),q.hit===2&&!q.fp?mint:gold)+
       '<span class="rs-peaks">'+distance(q)+'</span>');
     note.textContent='脉宽按一个采样点调节。cT / 2 只给出参考尺度。固定当前脉宽、斜距差和最小峰距，导出 B 幅度从 0 到 100% 的 21 组结果。'
   }
 }else if(key==='blank'){
   const blocks=studyBlank();
   let gate=2,target=0,clip=blocks[0][2].rows.findIndex(s=>s.fp>0);
   opts.innerHTML=pick('presence',['空白','只有 A','A 与 B']);
   setup('<div class="rs-strip"><span>检测门限</span>'+pick('noisegate',blocks[0].map(t=>t.gate.toFixed(4)))+'</div>'+
     '<label>片段<select id="rsClip">'+blocks[0][0].rows.map((t,i)=>'<option value="'+i+'">'+(i<4?'客船':'油轮')+' '+((i<4?i:i-4)*1.5).toFixed(1)+' s 起</option>').join('')+'</select></label>',
     plot('Main','选中船噪片段的全程相关曲线与报警位置')+legend,
     '<div class="rs-dots" id="rsDots"></div>'+panel);
   reset=()=>{gate=2;target=0;clip=blocks[0][2].rows.findIndex(r=>r.fp>0)};
   listen('presence',i=>target=i);listen('noisegate',i=>gate=i);
   $('rsClip').onchange=()=>{clip=get('Clip');update()};
   const dots=$('rsDots');
   dots.innerHTML='<b>十段船噪的误报数</b><div>'+pick('clip8',Array(10).fill('0'))+'</div><span>客船 4 段　/　油轮 6 段</span>';
   listen('clip8',i=>clip=i);
   show=()=>{
     tags('noisegate',gate);tags('presence',target);tags('clip8',clip);set('Clip',clip);
     const g=blocks[target][gate],r=g.rows[clip];
     rootNodes('clip8').forEach((b,i)=>{
       b.textContent=g.rows[i].fp;b.classList.toggle('alarm',!!g.rows[i].fp);
       b.setAttribute('aria-label','片段 '+(i+1)+'，误报 '+b.textContent+' 个')
     });
     graph($('rsMain'),[{label:'正相关峰　·　虚线为门限',waves:[[r.score.slice(0,17921),ice]],threshold:g.gate,scale:.8,
       marks:marks(r,r.score,0,1120)}],[0,280,560,840,1120],null,'m');
     caption('本段　保留 '+r.peaks.length+' 个峰　　匹配 '+r.hit+'　　误报 '+r.fp+'　　漏检 '+r.miss);
     readouts(metric('出现误报的片段',g.alarmed+' / 10',g.fp?gold:mint)+metric('误报峰总数',g.fp+' 个',g.fp?gold:mint)+
       metric('目标命中',target?g.hit+' / '+target*10:'无目标')+metric('漏检总数',g.miss+' 个'));
     note.textContent='复用十个不重叠片段。4 ms 发射脉冲保持原幅度，A 为 500 m，B 为 504 m，按 1 m 判分。全程搜索，点击右侧数字定位片段。'
   }
 }else if(key==='rules'){
   let mode=0;
   opts.innerHTML=pick('judge',studyRules);
   setup(slider('Angle','B 初相',0,360,1,180)+'<div class="rs-strip">'+pick('angle8',['0°','90°','180°','270°'])+'</div>',
     plot('Main','带符号的相关函数与实际判决量')+legend,
     '<div class="rs-decision" id="rsDecision"></div>'+panel);
   reset=()=>{mode=0;set('Angle',180)};
   listen('judge',i=>mode=i);listen('angle8',i=>set('Angle',i*90));
   show=()=>{
     const d=get('Angle'),r=studyPhase(d),s=r.score;
     tags('judge',mode);tags('angle8',d/90);write('Angle',d+'°');
     const vals=[s,s.map(Math.abs),s.map(v=>v*v)],names=['C','|C|','C²'],v=vals[mode],q=r.tests[mode],gate=[.12,.12,.0144][mode];
     const crop=x=>x.slice(16*492,16*512+1);
     graph($('rsMain'),[{label:'带符号的相关输出 C',scale:.8,waves:[[crop(s),ice]]},
       {label:names[mode]+'　·　判决门限 '+gate,waves:[[crop(v),mint]],threshold:gate,
        scale:mode===2?.64:.8,marks:marks(q,v,492,512)}],[492,497,502,507,512],null,'m');
     caption('检测 '+q.peaks.length+' 峰　　匹配 '+q.hit+' / 2　　误报 '+q.fp+'　　漏检 '+q.miss);
     $('rsDecision').innerHTML='<b>同一段回波的判决结果</b>'+r.tests.map((t,i)=>'<div class="'+(i===mode?'active':'')+'"><span>'+names[i]+'</span><b>'+distance(t)+'</b></div>').join('');
     readouts(metric('叠加能量 / 两路能量之和',r.ratio.toFixed(4),mint)+metric('交叉项　× 10³',(r.cross*1000).toFixed(5),gold));
     note.textContent='A 与 B 的包络、时延、幅度系数固定。只调 B 的载波初相。绝对值与平方按等效门限比较。正峰只计正向响应，可能错过反向峰。'
   }
 }else{
   opts.innerHTML=pick('fold8',['B 在 504 m','B 在 510 m']);
   let mode=0,last=null;
   setup(slider('Range','B 斜距',504,511.5,.0625,510)+'<div class="rs-strip">'+pick('fft8',['8192 点','16384 点'])+
     '<button id="rsTiming">算法计时</button></div>',
     plot('Fold','线性卷积的尾部与开头相加示意')+'<div class="rs-split">'+plot('Early','近端相关值')+plot('Late','目标位置附近的相关值')+'</div>'+legend,panel);
   listen('fold8',i=>set('Range',i?510:504));listen('fft8',i=>mode=i);
   reset=()=>{mode=0;set('Range',510)};
   $('rsTiming').onclick=()=>studyBench(body);
   show=()=>{
     const d=get('Range');
     if(last?.d!==d)last=studyWrap(d);
     const x=last.cases[mode],r=x.test,s=x.score;
     tags('fold8',d===504?0:d===510?1:-1);tags('fft8',mode);write('Range',d+' m');
     drawFold($('rsFold'),last,x);
     for(const [id,ticks,label] of [['Early',[0,2,4,6,8],'近端　·　0 至 8 m'],['Late',[492,498,504,510,516],'远端　·　目标附近']]){
       const l=ticks[0],h=ticks.at(-1);
       graph($('rs'+id),[{scale:.8,label,threshold:.12,waves:[[s.slice(l*16,h*16+1),ice]],marks:marks(r,s,l,h)}],ticks,null,'m')
     }
     caption('整段读数　'+distance(r)+'　　 误报 '+r.fp+'　漏检 '+r.miss);
     readouts(metric('冲激响应长度',last.h.length+' 点')+metric('144 + '+last.h.length+' − 1',x.width+' 点',ice)+metric('尾部折回',x.fold+' 点',x.fold?gold:mint)+
       metric('样本 8　·　门限 0.12',Math.abs(x.p8)<1e-10?'≈ 0':x.p8.toFixed(6),x.p8>.12?gold:mint)+metric('近端误报',x.ghost?'有':'无',x.ghost?gold:mint));
     note.textContent='两个输入都能完整放进 8192 点。检测从样本 1 开始，样本 0 不作候选峰。观察 510 m 时的折回，再补至 16384 点比较。'
   }
 }
 for(const el of body.querySelectorAll('input'))el.oninput=update;
 show.reset=()=>{reset();show()};
 return show
}

// Samples sharing the same residue are superposed by circular convolution.
// Draw the actual inverse transform beside the linear tail on equal scales.
function drawTail11(el,q){
 const [c,w,h]=fit(el);if(!w||!h)return;
 const fs=Math.max(11,Math.min(27,w/38,h/6.2)),l=fs*.25,r=w*.48,dx=w*.517;
 const y=h*.55,z=i=>l+(r-l)*i/112;
 const label=(x,y,t,col='#eaf6ff',a='left')=>{c.fillStyle=col;c.textAlign=a;c.fillText(t,x,y)};
 const tea='#70ead3',amber='#ffbf74',dim='#a7c8d7';
 c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';
 const boundary=112-q.fold;
 for(const [side,s,start,color] of [[0,q.linear,8192,amber],[dx,q.rx,0,tea]]){
   c.save();c.translate(side,0);
   const from=side?0:boundary,to=side?q.fold:112;
   if(q.fold){
     c.fillStyle=side?'#103d40':'#432f23';
     c.fillRect(z(from),fs*1.52,Math.max(1,z(to)-z(from)),h-fs*2.88)
   }
   label(l,fs*1.1,side?'开头  ·  逆变换':'尾部  ·  线性卷积',color);
   line(c,l,y,r,y,'#58808f');c.strokeStyle=color;c.lineWidth=Math.max(1.45,fs/9);c.beginPath();
   for(let i=0;i<112;i++)c.lineTo(z(i+.5),y-s[i+start]*h*.62);
   c.stroke();
   label(l,h-fs*.25,start,dim);label(r,h-fs*.25,start+111,dim,'right');
   if(q.fold){
     const xx=z(side?to:from);line(c,xx,fs*1.48,xx,h-fs*1.32,color);
     if(!side&&from>18&&from<92)label(xx,h-fs*.25,q.nfft,amber,'center')
   }
   c.restore()
 }
 label(w*.5,y+fs*.26,q.fold?'→':'',amber,'center');
 // At the last three lengths, the two samples would be invisible at full scale.
 if(q.nfft>=8301&&q.nfft<=8304&&w>=480){
   const index=q.fold?q.nfft:8303,v=q.linear[index];
   label(w*.99,fs*1.1,(q.fold?'折回 ':'保留 ')+index+'　'+(Math.abs(v)<1e-12?'≈ 0':v.toExponential(3)),q.fold?amber:tea,'right')
 }
}

// An unfolded strip and a modulo strip share the same sample scale at the seam.
function drawFold(el,r,x){
 const [c,w,h]=fit(el);if(!(w&&h))return;
 const fs=Math.max(12,Math.min(19,w/36)),mid=w*.48,left=fs*1.2,right=w-left;
 c.clearRect(0,0,w,h);c.font=fs+'px "Times New Roman",KaiTi,"Kaiti SC",STKaiti,serif';
 c.fillStyle='#bbd6e2';c.textAlign='left';c.fillText('线性卷积尾部',left,fs*1.28);
 c.fillStyle=x.fold?'#ffbe76':'#77e6d1';c.fillText(x.fold?'折回到样本 0':'末尾完整保留',mid+fs*2,fs*1.28);
 for(const [start,end,signal,offset,color] of [[left,mid,r.linear,8192,'#ffbe76'],[mid+fs*2,right,x.rx,0,'#77e6d1']]){
   const y0=h*.61;
   line(c,start,y0,end,y0,'#416071');c.strokeStyle=color;c.lineWidth=1.65;c.beginPath();
   for(let i=0;i<144;i++)c.lineTo(start+i*(end-start)/143,y0-signal[i+offset]*h*.65);
   c.stroke()
 }
 c.fillStyle='#ffbe76';c.fillText(x.fold?'→':'∅',mid+.3*fs,h*.61+fs*.28)
}

// Use the same two-tap response for all methods. Dense loops include every zero.
// The sparse loop scans h to find nonzero taps. FFT lengths forbid wrap-around.
async function studyBench(root){
 if($('rsBench'))return;
 const shell=document.createElement('div');shell.id='rsBench';
 shell.innerHTML='<div class="rs-strip"><b>本机卷积耗时　·　毫秒 / 次</b><button id="rsBack">返回波形</button></div>'+
   '<div class="rs-times"><span>输入点数</span><span>FFT 长度</span><span>直接求和</span><span>跳过零项</span><span>频域</span><span>最大误差</span></div>'+
   '<div id="rsClock" role="status"></div><div id="rsRule">同一双冲激输入，每种方法均包含输出数组分配和计算，频域计入两次正变换、逐点乘法、逆变换。每组预热后轮换顺序计时 5 批，每批至少 8 ms。表格显示每次耗时中位数，括号内为最小至最大值。浏览器负载会影响结果。</div>';
 const area=root.querySelector('.rs-work');
 root.append(shell);area.hidden=true;
 const tool=root.querySelector('.rs-tools');tool.hidden=true;
 const note=$('ctrlNote'),hint=note.textContent;note.textContent='直接求和遍历整个冲激响应。已知只有两次反射时，可以跳过大量零项。';
 const controls=[...root.parentNode.querySelectorAll('#ctrlOptions button,#ctrlPredict,#ctrlCsv')];
 controls.forEach(b=>b.disabled=true);
 const alive=()=>shell.isConnected&&$('dlg').open;
 $('rsBack').onclick=()=>{shell.remove();tool.hidden=false;area.hidden=false;note.textContent=hint;controls.forEach(b=>b.disabled=false);$('rsRange').dispatchEvent(new Event('input'))};
 const pause=()=>new Promise(ok=>setTimeout(ok,12));
 function direct(t,h,skip){
   const z=new Float64Array(t.length+h.length-1);
   for(let j=0;j<h.length;j++){
     if(skip&&h[j]===0)continue;
     for(let i=0;i<t.length;i++)z[j+i]+=t[i]*h[j]
   }
   return z
 }
 const table=shell.querySelector('.rs-times'),out=[];
 for(let [nl,nh] of [[48,1024],[144,8161],[432,16384]]){
   const nf=2**Math.ceil(Math.log2(nl+nh-1)),t=studySignal(nl,4,1,0,3.28).tx,h=new Float64Array(nh);
   h[nh-161]=.95/(1+(nh-161)/16/520);h[nh-1]=.95/(1+(nh-1)/16/520);
   const fn=[()=>direct(t,h,false),()=>direct(t,h,true),()=>studySpectrum(t,h,nf)];
   const [a,b,c]=fn.map(f=>f());
   const err=a.reduce((m,v,i)=>Math.max(m,Math.abs(v-b[i]),Math.abs(v-c[i])),0);
   const groups=[[],[],[]];let sum=0;
   for(let batch=0;batch<5;batch++){
     if(!alive())return;
     $('rsClock').textContent=nl+' × '+nh+'　计时中　'+(batch+1)+' / 5';
     for(let u=0;u<3;u++){
       await pause();if(!alive())return;
       const j=(batch+u)%3,start=performance.now();let n=0,elapsed=0;
       do{sum+=fn[j]()[nh-1];n++;elapsed=performance.now()-start}while(elapsed<8);
       groups[j].push(elapsed/n);out.push([nl,nh,nf,['直接求和','跳过零项','频域'][j],batch+1,n,elapsed,elapsed/n,err])
     }
   }
   const fmt=v=>v.toFixed(3);
   const times=groups.map(g=>{g.sort((a,b)=>a-b);return '<b>'+fmt(g[2])+'</b><small>('+fmt(g[0])+'–'+fmt(g.at(-1))+')</small>'});
   if(!Number.isFinite(sum)||err>=1e-9)throw Error('卷积结果不一致');
   table.insertAdjacentHTML('beforeend',[nl+' × '+nh,nf,...times,err.toExponential(1)].map(v=>'<span>'+v+'</span>').join(''))
 }
 $('rsClock').innerHTML='<button id="rsTimeCsv">导出本次计时 CSV</button>　直接求和、稀疏求和与频域结果已核对。';
 $('rsTimeCsv').onclick=()=>saveControl('本机卷积计时','脉冲点数,响应点数,变换点数,方法,批次,次数,总毫秒,每次毫秒,最大绝对差',out)
}

// V12 paired controls. A peak is scored only after suppression; a hit consumes
// one available truth label. All new comparisons share a ±1 m scoring tolerance.
const guards12=[9.84,8,7,6,5.33,4,3.28];
const conditions12=[[4,.12],[3,.12],[4,.3553],[3,.3553]];
function effect12(r){
 return [r.candidates.length,r.peaks.length,r.hit,r.fp,r.miss,+(r.hit===2&&!r.fp)]
}
function transfer12Data(noisy=false){
 const key=noisy?'ship12':'phase12';
 if(evidenceData.has(key))return evidenceData.get(key);
 const sets=conditions12.map(([gap,gate])=>({gap,gate,values:guards12.map(guard=>({guard,clean:0,both:0,two:0,fp:0,n:0}))}));
 const tx=studySignal(144,4,1,0,9.84).tx,e=tx.reduce((s,v)=>s+v*v,0);
 const backgrounds=noisy?window.TEST_SET.noise.map(s=>{
   const v=new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
   const scores=new Float64Array(N);correlate(v,tx,scores,e);return scores
 }):[];
 const rows=[];
 for(const gap of [4,3]){
   for(let a=0;a<(noisy?24:360);a++){
     const t=studySignal(144,gap,1,noisy?0:a,9.84);
     const score=noisy?t.score.map((v,k)=>v+.4*backgrounds[a][k]):t.score;
     for(const q of sets.filter(r=>r.gap===gap)){
       const candidates=studyPick(score,t.truth,q.gate,0).candidates;
       const blank=noisy?studyPick(backgrounds[a].map(v=>.4*v),[],q.gate,0).candidates:null;
       for(const block of q.values){
         const r=studyRanked(candidates,t.truth,12*block.guard,1),m=effect12(r);
         const tag=noisy?[window.TEST_SET.files[Math.floor(a/6)],1.5*(a%6)]:[a];
         block.n++;block.clean+=m[5];block.both+=+(r.hit===2);block.two+=+(r.peaks.length===2);block.fp+=r.fp;
         const tail=noisy?[studyRanked(blank,[],12*block.guard,1).fp]:[r.peaks.join(' ')];
         if(!a&&!noisy)block.zero=r;
         if(noisy)block.blank=(block.blank||0)+tail[0];
         rows.push([gap,q.gate,...tag,block.guard,...m,...tail])
       }
     }
   }
 }
 const table=[noisy?'近邻船噪迁移':'筛峰间隔迁移','斜距差_m,门限,'+(noisy?'录音,起点_s':'B初相_deg')+
   ',筛峰间隔_ms,候选数,保留数,命中,误报,漏检,双中且无误报,'+(noisy?'空白误报':'保留峰_m'),rows];
 const result={sets,table};evidenceData.set(key,result);return result
}

function cross12Data(){
 if(evidenceData.has('cross12'))return evidenceData.get('cross12');
 const tx=studySignal(144,4,1,0,9.84).tx,rows=[];
 const sets=[];
 for(const lag of [64,68])for(const weight of [504,504.25]){
   const a=new Float64Array(212),b=a.slice(),z=a.slice();
   let ea=0,eb=0,ex=0,total=0;
   const gain=.95/(1+weight/520);
   for(let i=0;i<144;i++){
     a[i]=tx[i]*.95/(1+500/520);
     const j=i+lag;
     // B's envelope is shifted independently. The carrier remains opposite
     // to A in global time at both delays, including both artificial cells.
     b[j]=-(Math.sin(Math.PI*i/143)**2)*Math.cos(Math.PI*j/4)*gain;
   }
   for(let j=0;j<a.length;j++){
     z[j]=a[j]+b[j];ea+=a[j]*a[j]/F;eb+=b[j]*b[j]/F;ex+=2*a[j]*b[j]/F;total+=z[j]**2/F
   }
   const ratio=total/(ea+eb);
   sets.push({lag,weight,a,b,z,ea,eb,ex,total,ratio,gain});
   rows.push([lag,weight,gain,180,ea,eb,ex,total,ratio])
 }
 const result={sets,table:['包络与权重','包络延迟差_点,权重参考斜距_m,B权重,载波相位差_deg,A能量,B能量,交叉项,叠加能量,能量比',rows]};
 evidenceData.set('cross12',result);return result
}

function split12Data(){
 if(evidenceData.has('split12'))return evidenceData.get('split12');
 const r=studyWrap(510,[8192]),e=r.tx.reduce((s,v)=>s+v*v,0),cut=r.linear.slice(),clone=r.linear.slice();
 cut.fill(0,8192);clone.set(r.linear.subarray(8192,8304),0);
 const names=['完整保留','只截尾','保留并复制','实际折回'];
 const rows=[],sets=[r.linear,cut,clone,r.cases[0].rx].map((rx,i)=>{
   const score=new Float64Array(N);
   correlate(rx,r.tx,score,e);
   const test=studyPick(score,[500,510],.12,9.84*12,0,1);
   const near=test.peaks.filter(d=>d<9),far=test.peaks.filter(d=>d>=490);
   const item={name:names[i],rx,score,test,near,far};
   rows.push([names[i],+(i%2===0),+(i>=2),score[8],score[8160],...effect12(test),test.peaks.join(' ')]);
   return item
 });
 const result={sets,table:['截尾与折回','条件,保留原尾,开头叠加尾段,样本8相关值,样本8160相关值,候选数,保留数,命中,误报,漏检,双中且无误报,保留峰_m',rows]};
 evidenceData.set('split12',result);return result
}

function mount12(ctrl,opts,key,restore){
 const config={
   split:['拆开折回','近端误报和远端漏检，各由哪一步造成？','500 / 510 m　·　门限 0.12　·　容差 ±1 m'],
   cross:['包络与权重','载波都反相，哪个条件改变了能量比？','12 ms　·　1500 Hz　·　相位差 180°'],
   transfer:['换条件复测','选好的筛峰间隔，换个条件还适用吗？','脉宽 12 ms　·　七档筛峰间隔　·　容差 ±1 m']
 }[key];
 const trigger=document.createElement('button');
 trigger.id=key+'12';trigger.className='extra12';trigger.textContent=config[0];opts.append(trigger);
 trigger.onclick=()=>{
   const view=document.createElement('div');
   view.id='proof12';view.dataset.test=key;
   ctrl.classList.add('open12');
   ctrl.append(view);
   view.innerHTML='<div id="head12"><b>'+config[1]+'</b><span>'+config[2]+'</span></div>'+
      '<div id="bar12"><button id="back12">返回对照</button><div id="choices12"></div><button id="save12">导出本组 CSV</button></div>'+
      '<div id="scope12"></div><div id="message12" aria-live="polite"></div>';
   $('back12').onclick=()=>{ctrl.classList.remove('open12');view.remove();restore();trigger.focus()};
   const next=document.createElement('button'),[id,label,fn]={
     transfer:['mix13','开关两路与船噪',mix13View],cross:['sum13','累计交叉项',sum13View],split:['gate13','改变门限',gate13View]
   }[key];
   next.className='extra12';next.id=id;next.textContent=label;
   $('choices12').after(next);
   const c={transfer:'spacing',cross:'energy',split:'endpoint'}[key],item=case14[c];
   const alt=document.createElement('button');
   alt.className='extra12';alt.id=c+'14';alt.textContent=item.label;next.after(alt);
   alt.onclick=()=>{
     view.classList.add('proof14');
     view.classList.remove('proof13');
     alt.hidden=true;next.hidden=true;
     $('choices12').replaceChildren();
     const opts=alt.options14||{};
     item.draw(opts);
     ask14(c,item,opts);
     $('dlg').scrollTop=0
   };
   function open(isNew){
     view.classList.toggle('proof13',isNew);
     next.textContent=isNew?'返回上组':label;
     $('choices12').replaceChildren();
     if(isNew)fn();
     else{
       $('head12').innerHTML='<b>'+config[1]+'</b><span>'+config[2]+'</span>';
       if(key==='split')renderSplit12();else if(key==='cross')renderCross12();else renderTransfer12()
     }
   }
   next.onclick=()=>open(!view.classList.contains('proof13'));open(false)
 }
}
function bind12(table){$('save12').onclick=()=>saveControl(...table)}
function keys12(labels,attr,fn){
 $('choices12').innerHTML=labels.map((v,i)=>'<button data-'+attr+'="'+i+'">'+v+'</button>').join('');
 const bs=Array.from($('choices12').children);
 const select=i=>{bs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));fn(i)};
 bs.forEach((b,i)=>b.onclick=()=>select(i));return select
}
function plot12(q,start,end){
 const x=i=>(i-start)*280/(end-start),y=v=>40-v*63;
 const path=Array.from(q.score.slice(start,end+1),(v,j)=>x(j+start).toFixed(2)+','+y(v).toFixed(2)).join(' ');
 const peaks=q.test.groups.filter(i=>i>=start&&i<=end);
 return '<svg viewBox="-3 0 286 80" preserveAspectRatio="none" aria-hidden="true"><path d="M0 40H280" stroke="#365661"/>'+
 '<path d="M0 '+y(.12)+'H280" stroke="#b1bfcd" stroke-dasharray="4 4"/>'+
 '<polyline points="'+path+'" fill="none" stroke="#9abbd4" stroke-width="1.75" vector-effect="non-scaling-stroke"/>'+
 peaks.map(i=>'<circle cx="'+x(i)+'" cy="'+y(q.score[i])+'" r="4.7" fill="'+(q.test.fpAt.includes(i/16)?'#ffab68':'#65f6cc')+'" stroke="#031925"/>').join('')+'</svg>'
}
function renderSplit12(){
 const {sets,table}=split12Data();bind12(table);
 $('scope12').innerHTML='<div class="seamKey12"><span>尾部 8192–8303　共 112 点</span><span>虚线为门限　<i>● 命中</i>　<em>● 误报</em></span></div>'+
   '<div class="seamHead12"><span>处理方式</span><span>近端　0–2 m</span><span>远端　496–514 m</span><span>保留读数 / m</span><span>候选 → 保留</span><span>命中 / 误报 / 漏检</span></div>'+
   sets.map((q,i)=>{
     const t=q.test;
     return '<button class="seamRow12" data-case12="'+i+'"><b>'+q.name+'</b><div>'+plot12(q,0,32)+'</div><div>'+plot12(q,7936,8224)+'</div>'+
       '<span>'+t.peaks.join(' / ')+'</span><span>'+t.candidates.length+' → '+t.peaks.length+'</span><span><i>'+t.hit+'</i> / <em>'+t.fp+'</em> / '+t.miss+'</span></button>'
   }).join('')+'<div id="values12"></div>';
 const choices=Array.from($('scope12').querySelectorAll('[data-case12]'));
 const legends=['完整记录中，两个目标都命中，近端没有误报。','只截去尾段，510 m 目标漏检。近端没有多出峰。','只把尾段复制到开头，0.5 m 出现误报，510 m 仍然命中。','8192 点变换把尾段折回开头。近端多报一个峰，远端漏掉 510 m。'];
 const choose=i=>{
   choices.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   const q=sets[i];
   $('values12').innerHTML='<b>'+q.name+'</b><span>0.5 m 相关值　'+(Math.abs(q.score[8])<1e-10?0:q.score[8]).toFixed(6)+'</span><span>510 m 相关值　'+q.score[8160].toFixed(6)+'</span>';
   $('message12').textContent=legends[i]
 };
 $('choices12').textContent='前 3 组直接用时域样本，末组做 8192 点频域卷积。';
 choices.forEach((b,i)=>b.onclick=()=>choose(i));choose(0)
}
function renderCross12(){
 const {sets,table}=cross12Data();bind12(table);
 $('choices12').textContent='同列比包络延迟，同行比 B 的权重。点任一格看波形。';
 $('scope12').innerHTML='<div id="crossCells12"><span>能量比</span><span>权重按 504 m 计算</span><span>权重按 504.25 m 计算</span>'+
 sets.map((q,i)=>(i%2?'':'<span>包络差 '+q.lag+' 点</span>')+'<button data-focus12="'+i+'">'+q.ratio.toFixed(8)+'</button>').join('')+
 '</div><div id="values12"></div><svg id="waves12" role="img" aria-label="两路全时域波形，横轴为从 A 到达起的采样间隔" viewBox="0 0 1100 152" preserveAspectRatio="none"></svg>'+
 '<div class="axis12"><span>0</span><span>53</span><span>106</span><span>159</span><span>212 点</span></div>';
 const bs=Array.from($('crossCells12').querySelectorAll('button'));
 function choose(i){
   bs.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
   const q=sets[i],colors=['#74ead4','#ffb879'];
   $('waves12').innerHTML='<path d="M0 76H1100" stroke="#466675"/>'+
      [q.a,q.b].map((v,j)=>'<polyline points="'+Array.from(v,(z,k)=>(1100*k/212).toFixed(2)+','+(76-147*z).toFixed(2)).join(' ')+'" stroke="'+colors[j]+'" fill="none" stroke-width="1.7" vector-effect="non-scaling-stroke"/>').join('');
   $('values12').innerHTML='<span><i>● A</i>　<em>● B</em></span><span>B 权重　'+q.gain.toFixed(8)+'</span><span>交叉项 × 10³　'+(1000*q.ex).toFixed(8)+'</span>';
   $('message12').textContent='同列延迟多 4 点，能量比增加 '+(sets[i%2+2].ratio-sets[i%2].ratio).toFixed(8)+'。同行只改权重，增加 '+(sets[i|1].ratio-sets[i&2].ratio).toFixed(8)+'。本例差异主要来自包络重叠减少。'
 }
 bs.forEach((b,i)=>b.onclick=()=>choose(i));choose(0)
}
function renderTransfer12(){
 const totals=transfer12Data(false);
 let index=0,kind=0,metric='clean';
 $('scope12').innerHTML='<div id="transferMode12"></div><div id="table12"></div><div id="values12"></div>';
 const headers=['双中且无误报','双中','恰好两峰','误报峰总数'];
 $('transferMode12').innerHTML=headers.map((s,j)=>'<button data-metric12="'+j+'">'+s+'</button>').join('')+'<span id="sample12"></span>';
 const ms=Array.from($('transferMode12').querySelectorAll('button'));
 const metrics=['clean','both','two','fp'];
 function paint(){
   const noisy=kind===1,info=noisy?transfer12Data(true):totals;
   bind12(info.table);
   ms.forEach((b,i)=>b.setAttribute('aria-pressed',metric===metrics[i]));
   $('sample12').textContent=noisy?'B 初相 0°　·　σ = 0.40　·　4 份录音各 6 段':'零噪声　·　B 初相 0° 至 359°，逐度计算';
   const max=Math.max(1,...info.sets.flatMap(q=>q.values.map(v=>v[metric])));
   $('table12').innerHTML='<span>斜距差</span><span>门限</span>'+guards12.map(v=>'<span>'+v+' ms</span>').join('')+
     info.sets.map((c,j)=>'<span>'+c.gap+' m</span><span>'+c.gate+'</span>'+c.values.map((r,k)=>
       '<button data-cell12="'+(7*j+k)+'" style="--shade:'+(.06+.52*r[metric]/max)+'">'+r[metric]+'</button>').join('')).join('');
   const cells=Array.from($('table12').querySelectorAll('button'));
   const select=i=>{
     index=i;cells.forEach((b,j)=>b.setAttribute('aria-pressed',index===j));
     const j=Math.floor(i/7),k=i%7,c=info.sets[j],r=c.values[k],z=totals.sets[j].values[k].zero;
     const winners=c.values.filter(v=>v.clean===Math.max(...c.values.map(b=>b.clean)));
     $('values12').innerHTML='<b>'+c.gap+' m　门限 '+c.gate+'　'+r.guard+' ms</b><span>双中 '+r.both+' / '+r.n+'</span><span>无误报双中 '+r.clean+' / '+r.n+'</span><span>误报 '+r.fp+' 个</span>';
     $('message12').textContent=noisy?'同为 0°，无噪声时命中 '+z.hit+' 个，误报 '+z.fp+' 个。对应的 24 段纯船噪合计误报 '+r.blank+' 个。':
       '这一行，'+winners.map(v=>v.guard).join('、')+' ms 的双中且无误报组数最多，共 '+winners[0].clean+' / 360 组。'
   };
   cells.forEach((b,i)=>b.onclick=()=>select(i));select(index)
 }
 ms.forEach((b,i)=>b.onclick=()=>{metric=metrics[i];paint()});
 index=3;keys12(['360 个初相','实录船噪'], 'source12',i=>{kind=i;paint()})(0)
}

// V13. For each combination the detector sees only the received signal.
// a, b and noise are mixed before correlation. Peak counts are never added.
function mix13Data(){
 if(evidenceData.has('mix13'))return evidenceData.get('mix13');
 const tx=studySignal(144,4,1,0,3.28).tx,S=tx.reduce((s,v)=>s+v*v,0);
 const noise=window.TEST_SET.noise.map(s=>new Float32Array(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer));
 const rows=[],sets=[];
 for(let state=0;state<4;state++){
   const target=[500,504].filter((d,i)=>state&(1<<i));
   const clean=new Float64Array(N);
   for(const d of target)for(let i=0;i<tx.length;i++)clean[d*16+i]+=.95/(1+d/520)*tx[i];
   const samples=[];
   for(let clip=-1;clip<noise.length;clip++){
     const rx=clip<0?clean:clean.map((v,i)=>v+.4*noise[clip][i]),score=new Float64Array(N);
     correlate(rx,tx,score,S);
     const test=studyPick(score,target,.3553,3.28*12,0,1);
     const peaks=test.peaks.join(' '),same=clip<0||peaks===samples[0].peaks;
     const file=clip<0?'无':window.TEST_SET.files[Math.floor(clip/6)],start=clip<0?'':clip%6*1.5;
     rows.push([state&1,state>>1,clip<0?0:.4,file,start,.3553,3.28,test.candidates.length,test.peaks.length,test.hit,test.fp,test.miss,peaks,test.fpAt.join(' '),clip<0?'':+same]);
     samples.push({peaks,same,test,file,start,score:score.slice(7936,8129)})
   }
   sets.push({samples,unchanged:samples.slice(1).filter(r=>r.same).length})
 }
 const data={sets,table:['双路与船噪开关','A开启,B开启,船噪标准差,录音,起点_s,门限,筛峰间隔_ms,候选数,保留数,命中,误报,漏检,保留峰_m,误报峰_m,与无噪声峰位全同',rows]};
 evidenceData.set('mix13',data);return data
}
function sum13Data(){
 if(evidenceData.has('sum13'))return evidenceData.get('sum13');
 const rows=[],ref=echoPolarity(1),sets=[1,-1].map(sign=>{
   let ea=0,eb=0,c=0,total=0;
   return Array.from({length:208},(_,n)=>{
     const a=ref.a[n+8000],b=ref.b[n+8000],v=sign*b,term=2*a*v/F;
     ea+=a*a/F;eb+=v*v/F;c+=term;total+=(a+v)**2/F;
     const ratio=ea+eb>0?total/(ea+eb):'';
     rows.push([sign,n,a,b,v,a+v,term,c,ea,eb,total,ratio]);
     return {a,b,v,term,c,ea,eb,total,ratio}
   })
 });
 const data={sets,table:['交叉项逐点累计','极性s,相对样本n,a,b,有符号分量bs,叠加,本点交叉项,累计交叉项,累计A能量,累计B能量,累计总能量,累计能量比',rows]};
 evidenceData.set('sum13',data);return data
}
function gate13Data(){
 if(evidenceData.has('gate13'))return evidenceData.get('gate13');
 const {tx,rx}=studySignal(144,10,1,0,9.84),S=tx.reduce((s,v)=>s+v*v,0);
 const rows=[],sets=[],gates=[.12,.117];
 // Exact time-domain folding for a fast continuous sweep. The active record
 // is calculated again from a spectrum product with the selected DFT length.
 for(let n=8192;n<=8304;n++){
   const r=rx.slice(),score=new Float64Array(N);
   for(let k=n;k<8304;k++){r[k-n]+=rx[k];r[k]=0}
   correlate(r.subarray(0,300),tx,score,S);
   correlate(r.subarray(7857,8450),tx,score.subarray(7857),S);
   const {earlyValue,earlyIndex}=studyNear(score);
   const tests=gates.map(gate=>{
     const test=studyPick(score,[500,510],gate,9.84*12,0,1);
     rows.push([n,8304-n,gate,earlyIndex??'',earlyValue,+test.peaks.some(d=>d<9),test.candidates.length,test.peaks.length,test.hit,test.fp,test.miss,test.peaks.join(' ')]);
     return test
   });
   const endpointTests=gates.map(g=>studyPick(score,[500,510],g,9.84*12,0,1,true));
   sets.push({n,earlyValue,earlyIndex,tests,endpointTests,front:score.slice(0,145)})
 }
 const first=gates.map((_,j)=>sets.find(s=>!s.tests[j].peaks.some(d=>d<9)).n);
 const data={sets,first,gates,table:['补零与双门限','变换点数,折回点数,门限,近端最高正峰样本,近端最高正峰相关值,近端误报,候选数,保留数,命中,误报,漏检,保留峰_m',rows]};
 evidenceData.set('gate13',data);return data
}

function proof13Head(title,params,table){
 $('head12').innerHTML='<b>'+title+'</b><span>'+params+'</span>';
 bind12(table)
}
function line13(points,color,width=2,extra=''){
 return '<polyline points="'+points.map(v=>v.map(n=>n.toFixed(3)).join(',')).join(' ')+'" fill="none" stroke="'+color+'" stroke-width="'+width+'" vector-effect="non-scaling-stroke" '+extra+'/>'
}
function dot13(x,y,color){
 return '<path class="dot13" d="M'+x+' '+y+'h.001" fill="none" vector-effect="non-scaling-stroke" stroke-linecap="round" stroke="'+color+'"/>'
}
function chart13(labels,caption){
 return '<div class="plot13"><svg id="plot13" role="img" aria-label="'+caption+'" viewBox="0 0 1100 220" preserveAspectRatio="none"></svg><div class="axis12">'+labels.map(t=>'<span>'+t+'</span>').join('')+'</div></div>'
}
function mix13View(){
 const {sets,table}=mix13Data();
 proof13Head('多出来的峰，一定来自船噪吗？','12 ms　·　筛峰 3.28 ms　·　门限 0.3553　·　容差 ±1 m',table);
 let state=3,clip=0;
 const toggles=['pathA13','pathB13','noise13'],labels=['A　500 m','B　504 m','船噪　σ = 0.40'];
 $('choices12').innerHTML=toggles.map(id=>'<button id="'+id+'"></button>').join('');
 $('scope12').innerHTML='<div class="strip13"><b id="mixTitle13"></b><span>相关值　┄ 门限　<i>● 命中</i>　<em>● 误报</em></span></div>'+
 chart13([496,498,500,502,504,506,'508 m'],'相关输出及保留峰，浅色阴影为目标匹配区间')+
 '<div id="values12"></div><div class="strip13" id="mixLegend13"></div><div id="clips13">'+
 Array.from({length:24},(_,i)=>'<button data-clip13="'+i+'">'+(i+1)+'</button>').join('')+'</div>';
 const clips=Array.from($('clips13').children);
 function draw(){
   const {samples,unchanged}=sets[state],q=samples[clip],r=q.test;
   toggles.forEach((id,i)=>{
     const on=i===2?clip>0:!!(state&(1<<i));
     $(id).textContent=labels[i]+'　'+(on?'开':'关');$(id).setAttribute('aria-pressed',on)
   });
   const x=d=>1100*(d-496)/12,y=v=>110-127*v;
   $('mixTitle13').textContent=clip?q.file+'　'+q.start+'–'+(q.start+1.5)+' s':'无噪声　·　阴影为匹配区间';
   $('plot13').innerHTML=[500,504].map((d,i)=>state&(1<<i)?'<rect x="'+x(d-1)+'" width="'+(1100/6)+'" height="220" fill="#0c3c40"/>':'').join('')+
      '<path d="M0 110H1100" stroke="#5c7788"/><path d="M0 '+y(.3553)+'H1100" stroke="#eff4fc" stroke-dasharray="7 6"/>'+
      line13(Array.from(q.score,(v,i)=>[i*1100/192,y(v)]),'#aecfe5')+
      r.peaks.map(d=>dot13(x(d),y(q.score[d*16-7936]),r.fpAt.includes(d)?'#ffb478':'#7af2d8')).join('');
   $('values12').innerHTML='<b>保留　'+(r.peaks.length?r.peaks.map(d=>'<'+(r.fpAt.includes(d)?'em':'i')+'>'+d+'</'+(r.fpAt.includes(d)?'em':'i')+'>').join('　')+' m':'无')+'</b>'+
      '<span>候选 '+r.candidates.length+' → 保留 '+r.peaks.length+'</span><span>命中 '+r.hit+'　误报 '+r.fp+'　漏检 '+r.miss+'</span>';
   $('mixLegend13').innerHTML='<span>点选录音片段　·　每段 1.5 s</span><span><i>峰位全同 '+unchanged+' / 24</i>　<em>有变化 '+(24-unchanged)+' / 24</em>　与无噪声比较</span>';
   clips.forEach((b,i)=>{
     const t=samples[i+1];b.classList.toggle('moved',!t.same);b.setAttribute('aria-pressed',clip===i+1);
     b.title=t.file+' '+t.start+' s　'+(t.same?'峰位相同':'峰位变化')+'　'+(t.peaks||'无保留峰')
   });
   $('message12').textContent=!state?'撤掉两个目标，24 段纯船噪都没有保留峰。':clip?
     '无噪声基准 '+samples[0].peaks.split(' ').join(' / ')+' m。这一段'+(q.same?'峰位不变。':'峰位有变化。')+(r.fp?'误报在 '+r.fpAt.join('、')+' m。':'没有误报。'):
     state===3?'关掉船噪仍有三个峰。502 m 与两目标各差 2 m，超出容差，计一次误报。':'只开一路时，无噪声下只留下 '+r.peaks[0]+' m。再打开另一路，检查多出来的读数。'
 }
 let last=1;
 toggles.forEach((id,i)=>$(id).onclick=()=>{if(i<2)state^=1<<i;else clip=clip?0:last;draw()});
 clips.forEach((b,i)=>b.onclick=()=>{last=clip=i+1;draw()});draw()
}
function sum13View(){
 const {sets,table}=sum13Data();
 proof13Head('只改 B 的极性，哪一项变号？','500 / 504 m　·　脉宽 12 ms　·　包络延迟差 64 点',table);
 let sign=0;
 $('scope12').innerHTML='<div class="strip13"><b id="sumFormula13"></b><span>交叉项累计值 × 10³　<i>正向</i>　<em>反向</em></span></div>'+
 chart13(['0','64','104','143','207 点'],'A 和 B 在第 64 至 143 点相交，比较正向与反向的累积交叉项')+
 '<div class="strip13"><label for="sample13">累计至</label><input id="sample13" aria-label="交叉项累计上限" type="range" min="0" max="207" value="104"><output id="sampleNo13"></output>'+
 [63,104,143,207].map(n=>'<button data-n13="'+n+'">'+n+'</button>').join('')+'</div>'+
 '<div id="read13" class="energy13"></div><div id="values12"></div>';
 const bar=$('sample13'),steps=Array.from($('scope12').querySelectorAll('[data-n13]'));
 const x=n=>n*1100/207,y=c=>110-c*371000,colors=['#7cf1d7','#ffb87f'];
 const axis=$('scope12').querySelectorAll('.axis12 span');
 [64,104,143].forEach((k,i)=>axis[i+1].style.left=(k/207*100)+'%');
 function draw(){
   const n=+bar.value,q=sets[sign][n],f=v=>(v*1000).toFixed(6),mark=sign?'−1':'+1';
   $('sampleNo13').textContent=n+' 点';
   steps.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.n13===n));
   $('sumFormula13').textContent='bₛ = s b　　s = '+mark+'　　y = a + bₛ';
   $('plot13').innerHTML='<rect x="'+x(64)+'" width="'+(x(143)-x(64))+'" height="220" fill="#103640"/>'+
     '<path d="M0 110H1100" stroke="#637b85"/>'+sets.map((set,i)=>line13(set.map((v,k)=>[x(k),y(v.c)]),colors[i],1.6,'opacity=".4" stroke-dasharray="4 4"')).join('')+
     line13(sets[sign].slice(0,n+1).map((v,k)=>[x(k),y(v.c)]),colors[sign],3)+
     '<path d="M'+x(n)+' 0V220" stroke="#bce1f0" stroke-dasharray="4 3"/>'+dot13(x(n),y(q.c),colors[sign]);
   const parts=[['E(a)',q.ea],['+　E(bₛ)',q.eb],['+　2 ∑ a bₛ / fₛ',q.c],['=　E(y)',q.total]];
   $('read13').innerHTML=parts.map(([s,v],i)=>'<div><span>'+s+'</span><b'+(i===2?' style="color:'+colors[sign]+'"':'')+'>'+f(v)+'</b></div>').join('');
   $('values12').innerHTML='<span>各项累计值 × 10³</span><span>本点交叉项 × 10³　'+f(q.term)+'</span><b>累计能量比　'+(q.ratio===''?'未定义':q.ratio.toFixed(6))+'</b>';
   $('message12').textContent=n<64?'B 还未到达，交叉项为零。阴影标出两路波包重叠的第 64–143 点。':
     n<143?'重叠区内，本点贡献 2 a[n] bₛ[n] / fₛ。把 B 反向，只让 bₛ 变号一次。':
     '两路已结束重叠，交叉项不再变化。到第 207 点，正向能量比 '+sets[0][207].ratio.toFixed(4)+'，反向 '+sets[1][207].ratio.toFixed(4)+'。'
 }
 bar.oninput=draw;steps.forEach(b=>b.onclick=()=>{bar.value=b.dataset.n13;draw()});
 keys12(['B 正向　+1','B 反向　−1'],'sign13',k=>{sign=k;draw()})(0)
}
function gate13View(){
 const {sets,table,gates,first}=gate13Data();
 proof13Head('没有近端误报，能说明卷积已完整吗？','500 / 510 m　·　筛峰 9.84 ms　·　容差 ±1 m',table);
 const steps=[8192,8216,8224,8233,8266,8304];
 $('scope12').innerHTML='<div class="strip13"><b id="peak13"></b><span>近端 0 &lt; R &lt; 9 m　·　<i>门限 0.120</i>　<em>门限 0.117</em></span></div>'+
 '<div class="strip13"><label for="fft13">变换长度</label><input id="fft13" type="range" min="8192" max="8304" value="8216"><output id="fftNo13"></output><span id="tail13"></span></div>'+
 '<div id="lengths13"></div><div class="gateRows13" id="read13"></div><div id="values12"></div>';
 const bar=$('fft13');
 function draw(){
   const n=+bar.value,q=studyWrap(510,[n]).cases[0],t=sets[n-8192],ev=q.earlyValue;
   const tests=gates.map(g=>studyPick(q.score,[500,510],g,9.84*12,0,1));
   const ghost=r=>r.peaks.find(d=>d<9);
   if(Math.abs(ev-t.earlyValue)>1e-9||tests.some((r,j)=>r.peaks.join(' ')!==t.tests[j].peaks.join(' ')))throw Error('近端折回与频谱乘法的读数不一致');
   $('peak13').textContent=q.earlyIndex?'样本 '+q.earlyIndex+'　·　最高正峰 '+ev.toFixed(8):'近端没有正峰';
   $('tail13').textContent=q.fold?'折回 '+q.fold+' 点':'线性卷积完整';
   $('fftNo13').textContent=n+' 点';
   $('choices12').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',n===steps[i]));
   $('lengths13').innerHTML=gates.map((g,j)=>'<div><b>'+g.toFixed(3)+'</b><div class="timeline13"><i style="width:'+((first[j]-8192)/112*100)+'%"></i><b style="left:'+((n-8192)/112*100)+'%"></b></div><span>从 '+first[j]+' 点起无近端误报</span></div>').join('');
   $('read13').innerHTML='<span>门限</span><span>近端误报</span><span>全部保留峰 / m</span><span>命中 / 误报 / 漏检</span>'+
    tests.map((r,j)=>'<b>'+gates[j].toFixed(3)+'</b><b>'+(ghost(r)?'<em>'+ghost(r)+' m</em>':'<i>无</i>')+'</b><b>'+r.peaks.join(' / ')+'</b><b>'+r.hit+' / '+r.fp+' / '+r.miss+'</b>').join('');
   $('values12').innerHTML='<span><em>橙色　有近端误报</em>　<i>青色　无近端误报</i></span><b>完整长度　144 + 8161 − 1 = 8304 点</b>';
   $('message12').textContent=!q.fold?'8304 点容纳完整卷积。两道门限都读出 500 m、510 m，尾部不再折回。':
    ghost(tests[0])?'两道门限下近端都误报。逐点增加变换长度，观察哪一行先消失。':
    ghost(tests[1])?'同一个峰低于 0.120，却高于 0.117。只改门限，近端误报就重新出现。':
    tests[0].hit<2?'两道门限下近端都不再误报。远端的第二个峰仍偏离 510 m 超过 1 m。':
    tests[0].peaks[1]!==510?'两个目标都在容差内，第二个读数仍偏离 510 m。卷积尾部尚有折回。':
    '两个读数都准确。按序列长度，末尾仍有 '+q.fold+' 个样本位置折回。'
 }
 bar.oninput=draw;keys12(steps,'length13',i=>{bar.value=steps[i];draw()})(1)
}

// V14. Each view can be restored by the local classroom player. Its CSV is the
// whole paired experiment, not a snapshot of whichever control was last used.
const case14={
 spacing:{tab:5,base:'transfer12',label:'一格之差',draw:spacing14View},
 energy:{tab:4,base:'cross12',label:'能量比极值',draw:energy14View},
 endpoint:{tab:6,base:'split12',label:'零时延判峰',draw:endpoint14View}
};
function openCase14(key,options={}){
 if(!Object.hasOwn(case14,key))throw RangeError('无此反例');
 const c=case14[key];
 course(c.tab,true);
 if(key==='endpoint')document.querySelector('[data-study="seam"]').click();
 $(c.base).click();
 const button=$(key+'14');
 button.options14=options;
 button.click()
}
function spacing14Data(){
 if(evidenceData.has('spacing14'))return evidenceData.get('spacing14');
 // Both bounds act on the same ranked candidate array, computed from the
 // complete 18,000 samples. Cropping affects the drawing only.
 const rows=[],ms=[3.33,3.34],clips=mix13Data().sets[3].samples.slice(1).map((q,i)=>{
   const tests=ms.map(g=>{
     const t=studyRanked(q.test.candidates,[500,504],12*g,1);
     rows.push([i+1,q.file,q.start,500,504,12,.4,.3553,1,g,12*g,Math.floor(12*g)+1,t.candidates.length,t.peaks.length,t.hit,t.fp,t.miss,t.peaks.join(' '),t.fpAt.join(' '),+(!t.miss&&!t.fp)]);
     return t
   });
   return {...q,tests}
 });
 const stats=ms.map((_,j)=>clips.reduce((a,c)=>{
   const t=c.tests[j];
   a.hit+=+(t.hit===2);a.three+=+(t.peaks.length===3);a.fp+=t.fp;a.clean+=+(!t.miss&&!t.fp);
   return a
 },{hit:0,three:0,fp:0,clean:0}));
 const data={ms,clips,stats,table:['峰距采样边界对照','片段,录音,起点_s,A_m,B_m,脉宽_ms,噪声系数,门限,容差_m,筛峰间隔_ms,排除半径_点,最小保留间隔_点,候选数,保留数,命中,误报,漏检,峰位_m,误报峰_m,双中无误报',rows]};
 evidenceData.set('spacing14',data);return data
}
function energy14Data(){
 if(evidenceData.has('energy14'))return evidenceData.get('energy14');
 const rows=[],sets=sum13Data().sets;
 const ext=sets.map((s,i)=>{
   const k=s.reduce((best,q,n)=>n>0&&((i?-1:1)*(q.ratio-s[best].ratio)>0)?n:best,1);
   s.forEach((q,n)=>{
     rows.push([1-2*i,n,q.c,q.ea+q.eb,q.total,q.ratio,n>1?q.ratio-s[n-1].ratio:'',+(n===k)])
   });
   return k
 });
 const data={sets,ext,table:['能量比分母对照','极性,相对样本n,累计交叉项C,分母D,累计总能量,累计能量比,相邻比值差,全程极值点',rows]};
 evidenceData.set('energy14',data);return data
}
function endpoint14Data(){
 if(evidenceData.has('endpoint14'))return evidenceData.get('endpoint14');
 const rows=[],{sets,gates}=gate13Data();
 const samples=sets.map(({n,front,tests,endpointTests})=>{
   const variants=gates.map((gate,j)=>[false,true].map(include=>{
     const t=include?endpointTests[j]:tests[j],ghost=t.peaks.find(d=>d<9);
     rows.push([n,8304-n,gate,+include,front[0],front[1],front[8],ghost??'',t.candidates.length,t.peaks.length,t.hit,t.fp,t.miss,t.peaks.join(' ')]);
     return {...t,ghost}
   }));
   return {n,front,variants}
 });
 const first=gates.map((g,j)=>[0,1].map(k=>samples.find(q=>q.variants[j][k].ghost==null).n));
 const data={samples,gates,first,table:['零时延端点对照','变换长度,折回点数,门限,纳入零时延,r0,r1,r8,近端误报_m,候选数,保留数,命中,误报,漏检,保留峰_m',rows]};
 evidenceData.set('endpoint14',data);return data
}

function spacing14View(options){
 const {ms,clips,stats,table}=spacing14Data();
 proof13Head('同样留下三个峰，两处都能测准吗？','500 / 504 m　·　12 ms　·　σ = 0.40　·　门限 0.3553　·　±1 m',table);
 let clip=Number.isInteger(options.clip)&&options.clip>0&&options.clip<=24?options.clip-1:0;
 $('scope12').innerHTML='<div class="strip13"><b id="clipTitle14"></b><span>阴影 ±1 m　┄ 门限　<i>● 命中</i>　<em>◆ 误报</em></span></div>'+
   chart13([496,498,500,502,504,506,'508 m'],'蓝线为归一化相关值，绿带为固定匹配区间，圆点命中、菱形误报')+
   '<div id="values12"></div><div class="strip13 row14"><b id="both14"></b><span id="clean14"></span></div>'+
   '<div id="clips13" aria-label="四份船噪各六段，选择一个片段">'+clips.map((_,i)=>'<button data-clip14="'+(i+1)+'">'+(i+1)+'</button>').join('')+'</div>';
 const buttons=[...$('clips13').children];
 const x=d=>1100*(d-496)/12,y=v=>110-134*v;
 let mode=0;
 function draw(){
   const q=clips[clip],t=q.tests[mode],s=stats[mode],g=ms[mode];
   $('clipTitle14').textContent=q.file+'　'+q.start+'–'+(q.start+1.5)+' s';
   $('plot13').innerHTML=[500,504].map(d=>'<rect x="'+x(d-1)+'" width="'+(1100/6)+'" height="220" fill="#0b3d42"/>').join('')+
    '<path d="M0 110H1100" stroke="#658292"/><path d="M0 '+y(.3553)+'H1100" stroke="#e9f5fc" stroke-dasharray="6 6"/>'+
    line13(Array.from(q.score,(v,i)=>[i*1100/192,y(v)]),'#b7d5ea')+
    t.peaks.map(d=>{
      const u=x(d),v=y(q.score[d*16-7936]);
      return t.fpAt.includes(d)?'<path d="M'+u+' '+(v-10)+'l8 10 -8 10 -8 -10 Z" fill="#ffb573"/>':dot13(u,v,'#80f4cd')
    }).join('');
   $('values12').innerHTML='<span>保留　'+t.peaks.map(d=>{const v=t.fpAt.includes(d)?'em':'i';return '<'+v+'>'+d+'</'+v+'>'}).join(' / ')+' m</span><b>命中 '+t.hit+'　误报 '+t.fp+'　漏检 '+t.miss+'</b>';
   $('both14').textContent='双命中 '+s.hit+' / 24 段　·　双命中且无误报 '+s.clean+' / 24 段';
   $('clean14').innerHTML='<i>两处命中</i>　<em>有漏检</em>　共 '+s.fp+' 个误报';
   buttons.forEach((b,i)=>{
     const r=clips[i],u=r.tests[mode];
     b.setAttribute('aria-pressed',clip===i);b.classList.toggle('moved',!!u.miss);
     b.title=r.file+' '+r.start+' s　'+u.peaks.join(' / ')+' m';b.setAttribute('aria-label','第 '+(i+1)+' 段，'+b.title+'，命中 '+u.hit+' 个')
   });
   const ix=12*g,min=Math.floor(ix)+1;
   $('message12').textContent=g+' ms × 12 点/ms = '+ix.toFixed(2)+' 点。间隔须严格大于此值，至少相隔 '+min+' 点（'+min/16+' m）。四份录音各取六段。'
 }
 buttons.forEach((b,i)=>b.onclick=()=>{clip=i;draw()});
 keys12(ms.map(g=>g.toFixed(2)+' ms'),'spacing14',i=>{mode=i;draw()})(options.ms===3.34?1:0)
}
function energy14View(options){
 const {sets,ext,table}=energy14Data();
 proof13Head('能量还在增加，比值为什么开始回落？','500 / 504 m　·　12 ms　·　重叠样本 64–143',table);
 const mark=Number.isInteger(options.n)?Math.max(0,Math.min(207,options.n)):ext[0];
 $('scope12').innerHTML='<div class="strip13"><b>累计能量比　ρ = 1 + C / D</b><span>交叉项 C = 2 ∑ a bₛ / fₛ　　分母 D = E(a) + E(bₛ)</span></div>'+
   '<div class="lanes14">'+[['分母 D × 10³','D14'],['交叉项 C × 10³','C14'],['能量比 ρ','R14']].map(([name,id])=>'<div><div>'+name+'<b id="'+id+'"></b></div><svg viewBox="0 0 1000 80" preserveAspectRatio="none" role="img" aria-label="'+name+'，横轴为相对样本" id="plot'+id+'"></svg></div>').join('')+'</div>'+
   '<div class="scale14"><span>相对样本 n</span><div>'+[0,64,123,143,207].map(n=>'<span style="left:'+n/207*100+'%">'+n+'</span>').join('')+'</div></div>'+
   '<div class="strip13 row14"><label for="energyN14">样本 n</label><input type="range" min="0" max="207" id="energyN14" value="'+mark+'"><output id="energyNo14"></output>'+
   [63,123,124,143,207].map(n=>'<button data-sample14="'+n+'">'+n+'</button>').join('')+'</div><div id="values12"></div>';
 const bar=$('energyN14'),steps=[...$('scope12').querySelectorAll('[data-sample14]')],x=n=>n*1000/207;
 let sign=0;
 function draw(){
   const n=+bar.value,set=sets[sign],s=set[n],k=ext[sign];
   $('head12').querySelector('b').textContent=sign?'交叉项为负，能量比何时最低？':'能量还在增加，比值为什么开始回落？';
   $('energyNo14').textContent=n;steps.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.sample14===n));
   const lanes=[['D14',r=>1000*(r.ea+r.eb),v=>75-64*v,'#aac9ff',75],['C14',r=>1000*r.c,v=>40-132*v,'#ffd09a',40],['R14',r=>r.ratio,v=>40-98*(v-1),'#80f5d5',40]];
   for(const [id,f,y,color,baseline] of lanes){
     const v=f(s),points=set.flatMap((r,j)=>f(r)===''?[]:[[x(j),y(f(r))]]);
     $(id).textContent=v===''?'未定义':v.toFixed(6);
     const start=id==='R14'?1:0;
     $('plot'+id).innerHTML='<rect x="'+x(64)+'" width="'+(x(143)-x(64))+'" height="80" fill="#103640"/>'+
       '<path d="M0 '+baseline+'H1000M'+x(n)+' 0V80" stroke="#95b7c4" stroke-dasharray="5 5"/>'+
       line13(points,color,1.35,'opacity=".52"')+line13(points.slice(0,n+1-start),color,2.5)+
       (v===''?'':dot13(x(n),y(v),color))
   }
   $('values12').innerHTML='<span>总能量 × 10³　'+(s.total*1000).toFixed(6)+'</span><b>全程最'+(sign?'小':'大')+'比值　'+set[k].ratio.toFixed(6)+'　·　n = '+k+'</b>';
   $('message12').textContent=!n?'起点的分母为零，能量比未定义。':n<64?'B 还没到，交叉项为零。阴影表示波包重叠区。':n<k?'正负交叉项分别抬高或压低比值。拖至全程极值，再向右一步。':n<143?'从 123 到 124，交叉项绝对值增大，分母增得更快，比例 |C| / D 反而变小。':'两路已结束重叠，交叉项不再改变。B 的尾段继续累积分母，能量比向 1 靠近。'
 }
 bar.oninput=draw;steps.forEach(b=>b.onclick=()=>{bar.value=b.dataset.sample14;draw()});
 for(const plot of $('scope12').querySelectorAll('.lanes14 svg')){
   const scan=e=>{
     const b=plot.getBoundingClientRect();
     bar.value=Math.round(207*(e.clientX-b.left)/b.width);draw()
   };
   plot.onpointerdown=e=>{plot.setPointerCapture(e.pointerId);scan(e)};
   plot.onpointermove=e=>{if(plot.hasPointerCapture(e.pointerId))scan(e)}
 }
 keys12(['B 正向　+1','B 反向　−1'],'energy14',i=>{sign=i;draw()})(options.sign===-1?1:0)
}
function endpoint14View(options){
 const {samples,gates,first,table}=endpoint14Data(),steps=[8192,8216,8224,8266,8304];
 const length=Number.isInteger(options.length)?Math.min(8304,Math.max(8192,options.length)):8216;
 proof13Head('半米假峰消失，零时延处还有峰吗？','500 / 510 m　·　12 ms　·　筛峰 9.84 ms　·　±1 m',table);
 $('scope12').innerHTML='<div class="strip13"><b id="zeroStatus14"></b><span>近端前 16 个间隔　┄ 门限　<em>◆ 保留的误报峰</em></span></div>'+
 chart13(['0','0.25','0.5','0.75','1 m'],'第 0 至第 16 点的相关值，点线图仅放大近端，判峰作用于完整回波')+
 '<div class="strip13 row14"><label for="length14">变换长度</label><input id="length14" type="range" min="8192" max="8304" value="'+length+'"><output id="fftNo14"></output>'+
 steps.map(n=>'<button data-length14="'+n+'">'+n+'</button>').join('')+'</div><div id="values12"></div>';
 const bar=$('length14'),marks=[...$('scope12').querySelectorAll('[data-length14]')];
 const x=i=>1100*i/16,y=v=>110-271*v;
 let gate=options.gate===.117?1:0,edge=options.zero?1:0;
 function draw(){
   const n=+bar.value,g=gates[gate],q=samples[n-8192],r=q.variants[gate][edge],near=r.ghost,score=q.front;
   marks.forEach(b=>b.setAttribute('aria-pressed',+b.dataset.length14===n));
   $('fftNo14').textContent=n+' 点';
   $('choices12').querySelectorAll('button').forEach((b,i)=>b.setAttribute('aria-pressed',i<2?i===gate:i-2===edge));
   $('zeroStatus14').textContent='r[0] = '+score[0].toFixed(6)+'　r[1] = '+score[1].toFixed(6)+'　r[8] = '+score[8].toFixed(6);
   $('plot13').innerHTML='<path d="M0 110H1100" stroke="#7599a7"/><path d="M0 '+y(g)+'H1100" stroke="#e5f2fd" stroke-dasharray="6 6"/>'+
     line13(Array.from(score.slice(0,17),(v,i)=>[x(i),y(v)]),'#99dce2')+
     Array.from(score.slice(0,17),(v,i)=>{
       const u=x(i),h=y(v);
       return near===i/16?'<path d="M'+u+' '+(h-12)+'l9 12 -9 12 -9 -12 Z" fill="#ffb573"/>':dot13(u,h,i||edge?'#89e8d4':'#758da2')
     }).join('');
   $('values12').innerHTML='<b>近端'+(near==null?'未报':'误报 '+near+' m')+'</b><span>保留 '+r.peaks.join(' / ')+' m</span><span>命中 '+r.hit+'　误报 '+r.fp+'　漏检 '+r.miss+'</span><span>折回 '+(8304-n)+' 点</span>';
   $('head12').querySelector('b').textContent=n===8304?'末尾不再折回，端点判据还有影响吗？':'半米假峰消失，零时延处还有峰吗？';
   $('message12').textContent=(edge?'纳入第 0 点，须高于门限且高于右邻。':'仅检查近端第 1–143 点。')+'本组从 '+first[gate][edge]+' 点起近端未报。'+(n===8304?'此时线性卷积完整。':'完整线性卷积需 8304 点。')
 }
 $('choices12').innerHTML=gates.map((v,i)=>'<button data-gate14="'+i+'">门限 '+v.toFixed(3)+'</button>').join('')+
 ['忽略零时延','纳入零时延'].map((s,i)=>'<button data-zero14="'+i+'">'+s+'</button>').join('');
 $('choices12').querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i<2)gate=i;else edge=i-2;draw()});
 bar.oninput=draw;marks.forEach(b=>b.onclick=()=>{bar.value=b.dataset.length14;draw()});draw()
}

// In prediction mode no numerical conclusion is visible. A choice restores
// the exact condition in the question. A direct reveal never counts as a trial.
function ask14(key,item,opts){
 const [prompt,choices,correct,reset,detail]={
   spacing:['同样的 24 段录音，峰距从 3.33 调到 3.34 ms，各段仍留三个峰。两处都命中的片段数会怎样？',
     ['增加','保持不变','减少'],2,{ms:3.34,clip:1},'至少间隔从 40 变为 41 点，双命中从 24 段减为 12 段。'],
   energy:['第 143 点后只剩 B，交叉项固定为正，分母仍在增加。正向累计能量比如何变化？',
     ['升高','回落','保持不变'],1,{sign:1,n:207},'交叉项为正且不再增长。分母继续累积，比值从 1.299696 回落到 1.245564。'],
   endpoint:['8216 点、门限 0.120。第 0 点相关值 0.1670，右邻 0.1134。若纳入零时延并与右邻比较，近端会报在哪里？',
     ['0 m','0.5 m','近端不报'],0,{length:8216,gate:.12,zero:true},'第 0 点高于门限和右邻，纳入端点后报告 0 m。']
 }[key];
 const b=document.createElement('button'),section=document.createElement('div');
 b.id='predict14';section.id='question14';section.hidden=true;b.setAttribute('aria-pressed','false');
 b.textContent='先猜再看';$('save12').before(b);$('scope12').before(section);
 section.innerHTML='<b>'+prompt+'</b><div>'+choices.map((v,i)=>'<button data-pick14="'+i+'">'+v+'</button>').join('')+'</div>';
 function show(blind){
   b.setAttribute('aria-pressed',blind);b.textContent=blind?'直接揭晓':'先猜再看';
   for(const id of ['choices12','scope12','message12','save12'])$(id).hidden=blind;
   section.hidden=!blind;
   if(blind)$('head12').querySelector('b').textContent='预测　·　'+item.label;
   else item.draw(reset);
 }
 b.onclick=()=>show(section.hidden);
 [...section.querySelectorAll('button')].forEach((button,k)=>button.onclick=()=>{
   if(section.hidden)return;
   show(false);
   const ok=k===correct;
   $('message12').textContent=(ok?'答对了。':'再看读数。')+detail;
   window.recordPrediction?.(key,prompt,choices[k],choices[correct],ok,$('scope12').innerText.replace(/\s+/g,' ').trim());
   b.focus()
 });
 if(opts.predict)show(true)
}
