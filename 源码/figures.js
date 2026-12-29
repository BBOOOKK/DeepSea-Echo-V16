/* Standalone classroom figures. Axes, labels and computed curves are SVG.
   The echogram alone is a raster, at the original number of pings. */
function figureSet(){
 const keys=['时延测距','卷积叠加','频谱与滤波','距离分辨力','真实船噪','实测回波','强峰变化','当前仿真','相位干涉','筛峰对照','卷积定理'];
 const titles=['目标移远，回波向右移动','两条反射路径怎样叠加？','带通滤波能否去掉误报？','斜距相差 4 米的目标能分开吗？','真实船噪中的仿真目标','海上实测回波与单次功率剖面','最强峰的位置变化','当前仿真的回波与相关检测','目标移动 25 厘米，回波怎样叠加？','短脉冲为什么也可能只留下一个峰？','时域卷积和频域相乘给出相同的回波'];
 const names=['时延与测距','卷积与叠加','频谱与滤波','脉宽与分辨力','DeepShip船噪','NOAA实测回波','NOAA强峰变化','当前仿真','相位干涉','脉宽与筛峰','卷积定理'];
 keys.push('四组对照','极性反转','补零反例','精度复核');
 names.push('四组筛峰对照','固定斜距极性反转','补零与回绕','分辨与精度');
 titles.push('保持波形不变，筛峰条件怎样影响结果？','固定路径，只反转第二路的符号','补零不足时，回波的尾部绕回开头','峰数相同，测距误差可能不同');
 keys.push('近邻船噪','相位分辨','补零测距');
 names.push('近邻船噪门限对照','同相反相分辨力对照','补零与测距对照');
 titles.push('同一批船噪中，降低门限后有几段能测准两路？','反相后双峰增多，测准两路的组数也会增加吗？','补零不足带来的回绕，会多报一个目标吗？');
 keys.push('弱峰与船噪','判决规则','折回误报','留出验证');
 names.push('弱目标与空白船噪','相位与判决规则','补零不足产生假峰','船噪与测线留出验证');
 titles.push('能不能靠降低门限找回弱目标？','波形相同，换一种判决规则会移动检测峰吗？','沿用 8192 点变换，目标移到 510 m 后发生了什么？','换一批船噪，再看同一测线的下一段');
 keys.push('峰距扫描','容差边界','首次误报');
 names.push('峰距与初相联合扫描','容差区间与严格峰距','近端假峰逐点定位');
 titles.push('哪个筛峰间隔留下的双峰更多，哪个测得更准？','筛峰间隔 8 ms，为什么再调相位也无效？','只盯着样本 8，会漏掉第一次近端误报吗？');
 const preset={speed:1500,freq:1500,widthMs:12,noise:.06},objects=[{d:350},{d:720}];
 const example=simulate(preset,56,objects);
 function make(k,light=false){
  const [bg,fg,minor,grid,A,B,C,D,base]=light?
   ['#f9fbfc','#09293a','#405c70','#d5e1e9','#007e75','#a7520d','#275bc0','#b53846','#eaf1f5']:
   ['#071927','#ecf6fd','#adc5d6','#214154','#65ead4','#ffc37d','#94c5ff','#ff9088','#102c3b'];
  let g=[];
  const pos=x=>Number(x.toFixed(2));
  const text=(x,y,s,size=24,col=fg,align='start',weight=400)=>g.push('<text x="'+pos(x)+'" y="'+pos(y)+'" fill="'+col+'" font-size="'+size+'" text-anchor="'+align+'" font-weight="'+weight+'">'+s+'</text>');
  function line(x,y,u,v,col=grid,w=1.5,dash=''){g.push('<path d="M'+[pos(x),pos(y)].join(' ')+' L'+[pos(u),pos(v)].join(' ')+'" stroke="'+col+'" stroke-width="'+w+'" '+(dash?'stroke-dasharray="'+dash+'"':'')+'/>')}
  function point(x,y,c,r=7){g.push('<circle cx="'+pos(x)+'" cy="'+pos(y)+'" r="'+r+'" fill="'+c+'" stroke="'+bg+'" stroke-width="2.5"/>')}
  function rect(x,y,w,h,c,rx=0,a=1){g.push('<rect x="'+pos(x)+'" y="'+pos(y)+'" width="'+pos(w)+'" height="'+pos(h)+'" fill="'+c+'" rx="'+rx+'" opacity="'+a+'"/>')}
  function trace(a,x,y,w,h,col,max=1,weight=2.35){
   const stride=Math.max(1,Math.floor(a.length/(w*1.65)));
   let d=[];
   for(let j=0;j<a.length;j+=stride){
    let u=a[j],v=u;
    for(let m=j+1;m<Math.min(a.length,j+stride);m++){u=Math.max(u,a[m]);v=Math.min(v,a[m])}
    let X=pos(x+j*w/(a.length-1));d.push((j?'L':'M')+X+' '+pos(y-h*u/max));
    if(v!==u)d.push('V'+pos(y-h*v/max))
   }
   g.push('<path fill="none" d="'+d.join('')+'" stroke="'+col+'" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round"/>')
  }
  const x=128,w=990;
  function axis(lo,hi,n,y,h,unit,center=true,labels=true){
    for(let i=0;i<=n;i++){let X=x+w*i/n;line(X,y,X,y+h,grid);
      if(labels)text(X,y+h+32,+(lo+i*(hi-lo)/n).toFixed(2)+(i===n?' '+unit:''),21,minor,i===0?'start':i===n?'end':'middle')}
    line(x,y+(center?h*.5:h),x+w,y+(center?h*.5:h),minor,1.5)
  }
  function note(y,name,value,color,size=46){text(1205,y,name,24,minor);text(1205,y+59,value,size,color,'start',600)}
  function row(y,name,col){rect(78,y-21,6,24,col,2);text(98,y,name,26,col,'start',500)}
  function foot(formula,desc){line(76,742,1524,742);text(76,803,formula,32,fg,'start',600);text(76,852,desc,23,minor)}
  const number=String(k+1).padStart(2,'0');
  rect(0,0,1600,900,bg);
  rect(0,0,1600,6,A);
  text(76,66,'深海回响     /     信号与系统',24,A,'start',600);
  text(1525,66,'图 '+number+'     ·     '+keys[k],23,minor,'end');
  text(73,142,titles[k],48,fg,'start',700);
  line(76,179,1524,179);if(![11,15,16,18,21,22].includes(k))line(1163,215,1163,696);
  if(k===0){
    let prev=simulate({...preset,noise:0},56,objects),next=simulate({...preset,noise:0},56,[{d:450},{d:720}]);
    const at=ms=>x+w*ms/1200;
    for(let j=0;j<2;j++){
     const r=j?next:prev,y=344+253*j;
     row(y-97,j?'移远后     A 距船 450 m':'移远前     A 距船 350 m',j?A:C);
     axis(0,1200,6,y-76,152,'ms',true,!!j);
     trace(r.rx.subarray(0,14401),x,y,w,69,j?A:C,.6);
     for(let i=0;i<2;i++){
       const h=r.truth[i].hit,X=at(h.i/12),col=i?B:j?A:C;
       line(X,y-77,X,y+78,col,1.8,'5 5');
       text(X,y-100,'AB'[i]+'   '+(h.i/12).toFixed(2)+' ms',23,col,'middle',600)
     }
    }
    const a=at(350/.75),b=at(600);
    line(a,420,a,506,C,2,'5 5');line(b,425,b,504,A,2,'5 5');line(a,458,b,458,A,2.4);
    text(b+16,464,'+133.33 ms',24,A);
    note(268,'目标 A 移远','100 m',A);note(435,'回波 A 推迟','133.33 ms',A);note(602,'回波 B 保持','960 ms',B);
    foot('Δτ = 2 ΔR / c = 2 × 100 / 1500 s ≈ 133.33 ms','双目标无噪声仿真，声速 1500 m/s。横轴为往返时间。距离改变时，路径权重也随之变化。')
  }else if(k===1||k===3){
    const near=[{d:500},{d:504}],long=simulate({...preset,noise:0},56,near),short=simulate({...preset,noise:0,widthMs:4},56,near);
    if(k===1){
      const start=7908,end=8269;
      let paths=near.map(t=>simulate({...preset,noise:0},56,[t]));
      for(let j=0;j<3;j++){
        let y=303+158*j,col=[A,B,C][j];
        row(y-64,['路径 A     666.67 ms','路径 B     672.00 ms','两条回波相加'][j],col);
        axis(659,689,6,y-49,98,'ms',true,j===2);
        trace((j===2?long:paths[j]).rx.subarray(start,end),x,y,w,46,col,.62,2.58)
      }
      note(268,'发射脉宽','12 ms',C);note(435,'两次返回相差','5.33 ms',B);note(602,'两条路径','部分重叠',A,39);
      foot('y(t) = a₁ x(t − τ₁) + a₂ x(t − τ₂)','无噪声条件下，两条路径都保留原脉冲形状。横轴为接收时刻，三行共用相同的时间与幅度比例。')
    }else{
      for(let j=0;j<2;j++){
       const r=j?short:long,col=j?A:B,y=345+j*246;
       row(y-107,j?'4 ms 脉冲     ·     两个峰':'12 ms 脉冲     ·     一个峰',col);
       text(x+w,y-105,'筛峰间隔   '+(minPeakRatio*(j?4:12)).toFixed(2)+' ms',23,col,'end',600);
       axis(486,518,8,y-84,168,'m',true,j===1);
       const X=d=>x+w*(d-486)/32;
       for(let d of [500,504]){line(X(d),y-81,X(d),y+82,minor,1.6,'6 6');text(X(d),y-104,d+' m',23,minor,'middle')}
       trace(r.score.subarray(7776,8289),x,y,w,80,col,.9,2.45);
       for(let h of r.hits)point(X(h.d),y-80*r.score[h.i]/.9,fg,7.2)
      }
      note(268,'检测结果    12 ms',long.hits[0].d+' m',B);
      note(435,'检测结果    4 ms',short.hits.map(h=>h.d).sort().join(' / ')+' m',A,44);note(602,'设定斜距差','4 m',C);
      foot('Δτ = 2 × 4 / 1500 s ≈ 5.33 ms','虚线标出设定斜距，圆点是检测峰。两次均无噪声。回波会重叠，峰间距不超过脉宽的 82% 时只保留较强峰。')
    }
  }else if(k===2){
    const a=example.rx.slice();for(let j=0;j<144;j++)a[1650+j]+=Math.sin(Math.PI*j/143)**2*Math.cos(2*Math.PI*1650*j/F);
    const [b,r]=applyBand(a,1500,150),raw=simulate(preset,56,objects,a),filt=simulate(preset,56,objects,b);
    let i=Math.round(1100*32768/F),j=Math.round(2000*32768/F),pa=spectrum(a).subarray(i,j),pb=spectrum(b).subarray(i,j),M=Math.max(...pa);
    row(246,'幅度谱    ·    滤波前',B);rowLabel(485,246,'滤波后',A);rowLabel(820,246,'滤波器响应',C);
    function rowLabel(X,Y,name,col){line(X,Y-7,X+28,Y-7,col,4);text(X+40,Y,name,24,col)}
    axis(1100,2000,6,272,157,'Hz',false);
    trace(r.subarray(i,j),x,429,w,147,C,1,2.7);trace(pa,x,429,w,140,B,M,1.6);trace(pb,x,429,w,140,A,M,2.1);
    row(516,'相关输出',fg);axis(0,1500,6,540,130,'ms');
    trace(raw.score,x,605,w,60,B,.72,2);trace(filt.score,x,605,w,60,A,.72,1.8);
    for(let p of raw.hits)if(p.id===undefined){let X=x+w*p.i/N;point(X,605-60*raw.score[p.i]/.72,D);text(X+21,558,'滤波前误报',22,D)}
    note(268,'通带中心','1500 Hz',A);note(435,'干扰频率','1650 Hz',B);
    note(602,'误报次数    前 → 后',raw.hits.filter(h=>h.id===undefined).length+' → '+filt.hits.filter(h=>h.id===undefined).length,A);
    foot('Y(f) = X(f) H(f)','带宽 150 Hz。两条幅度谱共用归一化基准，滤波器响应单独归一化。该次干扰幅度为 1，滤波前后使用相同门限。')
  }
else if(k===4){
    const t=validation.trials,Y=n=>654-n*17.05;
    row(238,'检出率    /    每档 20 次检测机会',fg);
    for(let n=0;n<=20;n+=5){const y=Y(n);line(x+49,y,x+w,y);text(x+31,y+8,n*5+'%',22,minor,'end')}
    t.forEach((s,j)=>{
      let X=x+174+j*230,bar=Y(s.hit),col=j===2?B:A;
      rect(X-54,bar,108,Math.max(3,654-bar),col,3);
      text(X,bar-17,s.hit*5+'%',26,col,'middle',600);text(X,696,s.noise.toFixed(2),22,minor,'middle')
    });
    note(268,'噪声标准差','0.40',B);note(435,'正确匹配',t[2].hit+' / 20',A);note(602,'误报次数',t[2].fp+' 次',C);
    foot('10 段实测录音 × 2 个仿真目标 = 20 次检测机会','横轴为噪声标准差。每档复用 DeepShip 的客船 4 段、油轮 6 段。两个仿真目标的设定斜距为 350 m 和 720 m。')
  }else if(k===5){
    let p=validation.profiles[0],X=131,Y=286,W=589,H=372;
    row(239,'连续 32 次发射',fg);
    for(let i=0;i<256;i++)rect(429+i,228,1.1,12,validation.thermal[i]);
    text(420,242,'−119',18,minor,'end');text(693,242,'−82 dB',18,minor);
    text(810,241,'第 1 次发射  /  功率剖面',24,A);
    g.push('<image x="'+X+'" y="'+Y+'" width="'+W+'" height="'+H+'" preserveAspectRatio="none" style="image-rendering:pixelated" href="'+validation.map.toDataURL('image/png')+'"/>');
    const sy=d=>Y+H*(d-30)/270,dbx=db=>809+302*(db+145)/71;
    for(let t of [30,75,120,165,210,255,300]){
      const y=sy(t);text(X-13,y+7,t,21,minor,'end');line(810,y,1111,y);line(X,y,X+W,y,'#ffffff34',1)
    }
    for(let j=0;j<32;j++){
      const q=validation.profiles[j],u=X+(j+.5)*W/32;
      if(j%5===0)text(u,693,j+1,21,minor,'middle');
      g.push('<circle cx="'+pos(u)+'" cy="'+pos(sy(q.d))+'" r="4.7" stroke="#072337" stroke-width="2" fill="#ffffff"/>')
    }
    g.push('<rect x="'+X+'" y="'+Y+'" width="'+pos(W/32)+'" height="'+H+'" stroke="#ffffff" stroke-width="1.7" fill="none"/>');
    let coords=[];
    for(let i=validation.lo;i<=validation.hi;i+=2)coords.push((i===validation.lo?'M':'L')+pos(dbx(p.curve[i]))+' '+pos(sy(validation.dist(i))));
    g.push('<path d="'+coords.join('')+'" stroke="'+A+'" stroke-width="1.7" fill="none"/>');
    for(let v of [-140,-120,-100,-80])text(dbx(v),693,v,21,minor,'middle');
    line(X,sy(p.d),1110,sy(p.d),B,2,'5 6');point(dbx(p.curve[p.peak]),sy(p.d),B,7.6);
    note(268,'第一次强峰斜距',p.d.toFixed(2)+' m',B);
    note(435,'对应往返时延',((p.peak+1)*.04).toFixed(2)+' ms',A);
    note(602,'文件声速',SURVEY.speed.toFixed(2)+' m/s',C,39);
    foot('NOAA   /   SH2106       ·       Bell M. Shimada       ·       EK80    38 kHz','纵轴为斜距（m），左图横轴为发射序号，右图为窗内平均功率（dB）。白点表示强峰。色标为 cmocean thermal。')
  }else if(k===6){
    let a=validation.profiles,XX=j=>x+69+903*j/31,Y=d=>282+(d-30)*1.62;
    row(237,'最强峰斜距 (m)',fg);
    for(let d of [30,75,120,165,210,255]){line(x+39,Y(d),x+w,Y(d));text(x+20,Y(d)+7,d,22,minor,'end')}
    a.forEach((p,j)=>{let u=XX(j),v=Y(p.d);line(u,Y(validation.mid),u,v,minor,1.25,'5 6');point(u,v,j<2?B:C,7.5);if((j%5===0&&j<30)||j===31)text(u,694,j+1,21,minor,'middle')});
    line(x+46,Y(validation.mid),x+w,Y(validation.mid),A,2.25,'7 6');
    const first=Y(a[0].d),second=Y(a[1].d),tick=XX(1)+13;
    line(tick,first,tick,second,B,2);
    for(let yy of [first,second])line(tick-6,yy,tick+6,yy,B,2);
    rect(tick+10,(first+second)/2-22,272,40,bg,1,.96);
    text(tick+20,(first+second)/2+7,'第 1、2 次相差 '+Math.abs(a[0].d-a[1].d).toFixed(2)+' m',22,B);
    text(x+w,237,'32 次发射    /    中位数虚线',22,A,'end');
    note(268,'斜距中位数',validation.mid.toFixed(2)+' m',A);
    note(435,'相邻变化绝对值中位数',validation.delta.toFixed(2)+' m',B);
    note(602,'相邻差值数量','31 个',C);
    foot('相邻强峰可能来自不同散射体','横轴为发射序号。虚线为全部 32 次发射的强峰斜距中位数。没有独立目标真值，不能据此推断测距误差。')
  }else if(k===8){
    const p=echoTheory(12,4),q=echoTheory(12,4.25);
    for(const [j,o] of [p,q].entries()){
      const y=342+244*j,col=j?B:A;
      row(y-99,(j?'反相':'同相')+'叠加     ·     '+o.phase+'°',col);
      text(x+w,y-99,'目标 B     '+o.truth[1].d+' m',24,minor,'end');
      axis(665,683,6,y-79,158,'ms',true,j===1);
      const left=x+(8000+o.lag-7980)*w/216;
      rect(left,y-79,x+163*w/216-left,158,col,2,.10);
      trace(o.rx.subarray(7980,8197),x,y,w,74,col,.72,2.7);
    }
    note(259,'波长    c / f','1 m',C);
    note(428,'同相时的能量比',echoEnergy(p).toFixed(4),A);
    note(597,'反相时的能量比',echoEnergy(q).toFixed(4),B);
    foot('沿斜距方向移动 0.25 m，往返路程改变半个波长','固定 A 在 500 m。阴影为两段回波的重叠区。能量比为叠加后的总能量除以两路能量之和。移动 B 也会改变包络的重叠程度。')
  }else if(k===9){
    const X=d=>x+w*(d-494)/16;
    [[12,9.84],[4,9.84],[4,3.28]].forEach(([width,limit],j)=>{
      const o=echoTheory(width,4,limit),y=303+153*j,col=[B,C,A][j];
      row(y-63,'脉宽 '+width+' ms    ·    筛峰间隔 '+limit+' ms',col);
      text(x+w,y-63,'候选峰 '+o.candidates.length+' 个     保留 '+o.hits.length+' 个',22,minor,'end');
      axis(494,510,8,y-47,94,'m',true,j===2);
      const d=o.hits[0].d,lo=Math.max(x,X(d-limit*.75)),hi=Math.min(x+w,X(d+limit*.75));
      rect(lo,y-47,hi-lo,94,col,1,.09);
      line(x,y-7.2,x+w,y-7.2,minor,1,'6 4');
      trace(o.score.subarray(7904,8161),x,y,w,60,col,1,2.1);
      for(const n of o.candidates){
        const u=X(n/16),v=y-o.score[n]*60;
        if(o.hits.some(h=>h.i===n))point(u,v,fg,6.4);
        else{line(u-3,v-3,u+3,v+3,D,2);line(u-3,v+3,u+3,v-3,D,2)}
      }
      note(y-29,'检测读数  '+(j+1),o.hits.map(h=>h.d).sort().join(' / ')+' m',col,38)
    });
    foot('前两行固定筛峰间隔，后两行固定脉宽','设定斜距为 500 m 和 504 m。虚线为门限 0.12，点为保留峰，叉为剔除峰。阴影表示最强峰两侧的筛选范围。')
  }else if(k===10){
    const d=echoDual(12,4);
    for(const [j,data] of [d.time,d.freq,d.error].entries()){
       const y=296+j*158,col=[A,C,B][j];
       row(y-61,['时域卷积   x ∗ h','频域还原   IFFT(X · H)','两者之差   (频域还原 − 时域卷积) × 10¹³'][j],col);
       axis(665,683,6,y-46,92,'ms',true,j===2);
       trace(data.subarray(7980,8197),x,y,w,45,col,j===2?2e-13:.8,2.1)
    }
    note(260,'线性卷积长度',d.time.length+' 点',A);
    note(427,'补零后变换长度',d.nfft+' 点',C);
    note(594,'全段最大绝对误差',(d.maxError*1e13).toFixed(2)+' × 10⁻¹³',B,39);
    foot('y[n] = (x ∗ h)[n] = IFFT { X[k] H[k] }　（截取线性卷积长度）','发射脉宽 12 ms，斜距差 4 m。两序列补零至至少 Nₓ + Nₕ − 1 点。上两行共用纵轴比例，最后一行放大浮点舍入误差。')
  }else if(k===11){
    const m=echoGates();
    for(let i=0;i<4;i++){
      const q=m[i],col=[C,C,A,D][i],ox=97+749*[0,0,1,1][i],y=354+249*[0,1,1,0][i],z=651;
      const X=d=>ox+z*(d-494)/16;
      text(ox,y-102,['①','②','③','④'][i]+'   '+q.width+' ms 脉冲    /    筛峰间隔 '+q.limit+' ms',25,fg,'start',600);
      text(ox+z,y-102,q.hits.length+' 个峰',27,col,'end',600);
      line(ox,y,ox+z,y,grid,1.8);
      for(const d of [500,504])line(X(d),y-72,X(d),y+68,minor,1.3,'5 5');
      trace(q.score.subarray(7904,8161),ox,y,z,82,col,1,2.3);
      for(const h of q.hits)point(X(h.d),y-q.score[h.i]*82,fg,6.2);
      text(ox+z/2,y+96,q.hits.map(h=>h.d).sort((a,b)=>a-b).join(' / ')+' m',24,col,'middle',600)
    }
    line(803,209,803,714,grid);line(76,482,1524,482,grid);
    foot('① → ④　长脉冲下只缩小筛峰间隔，两个目标留下了五个峰','各图横轴为 494 至 510 m，纵轴为同一比例的相关输出。虚线标出 500 m 和 504 m，圆点为保留峰。各组均关闭噪声。')
  }else if(k===12){
    const polar=[echoPolarity(1),echoPolarity(-1)];
    for(let i=0;i<2;i++){
      const m=polar[i],y=351+i*242,col=[A,B][i];
      row(y-108,i?'反相    s = −1    bₛ = −b':'同相    s = +1    bₛ = b',col);
      axis(665,683,6,y-80,160,'ms',true,i===1);
      trace(m.rx.subarray(7980,8197),x,y,w,108,col,1,2.7);
      note(y-47,'叠加能量比',m.ratio.toFixed(4),col,56);
      text(1205,y+74,'交叉项  '+(i?'−':'+')+Math.abs(m.crossEnergy*1000).toFixed(5)+' ms',22,minor);
    }
    foot('bₛ = s b　　 E(a + bₛ) = E(a) + E(bₛ) + 2 ∫ a(t) bₛ(t) dt','固定斜距 500 m、504 m 及 12 ms 脉宽。极性只乘一次。两路独立能量不变，交叉项变号。幅度无量纲，交叉项以 ms 计。')
  }else if(k===13){
    const tests=[8192,8208,16384].map(echoPadding);
    tests.forEach((q,j)=>{
       const y=310+j*155,col=[D,A,C][j];
       row(y-64,'变换长度   '+q.nfft+' 点',col);
       axis(0,32,8,y-49,98,'点',true,j===2);
       trace(q.error.subarray(0,33),x,y,w,44,col,.055,2.7);
       note(y-29,'共有样点最大绝对差',q.maxError>.001?q.maxError.toFixed(5):'小于 10⁻¹²',col,39)
    });
    foot('144 + 8065 − 1 = 8208 点','横轴为样本编号，纵轴为频域还原减去时域卷积，三图等比例。8192 点让末尾 16 个样值绕回开头，补足长度后回绕消失。')
  }else if(k===14){
    const tests=echoResolution(),widths=[2,4,6,8,12,16,24,32,36],gaps=[1,2,3,4,5,6,8,10,12,16,20,25];
    row(242,'固定容差 1 m     /     斜距差（m）',fg);
    const X=i=>219+75*i,Y=i=>330+40*i;
    gaps.forEach((v,i)=>text(X(i)+34,291,v,23,minor,'middle'));
    widths.forEach((v,i)=>text(185,Y(i)+7,v+' ms',22,minor,'end'));
    tests.forEach(v=>{
      const col=v.tests[2].ok?A:v.hits.length===2?B:base;
      rect(X(gaps.indexOf(v.gap)),Y(widths.indexOf(v.width))-17,69,33,col,1);
    });
    const count=[0,1,2,3].map(i=>tests.filter(v=>v.tests[i].ok).length);
    text(1202,245,'容差与通过组数',26,fg);
    count.forEach((v,i)=>{
      const y=324+105*i,col=i===2?A:C;
      text(1202,y,['随脉宽','2 m','1 m','0.5 m'][i],24,minor);
      text(1514,y,v+' / 108',30,col,'end',600);
      rect(1202,y+21,310,9,base);rect(1202,y+21,310*v/108,9,col)
    });
    foot('恰好两个峰的 65 组中，有 58 组的两次距离误差都在 1 m 以内','绿色表示恰好两峰且均匹配，橙色表示恰好两峰但未通过固定容差，灰格表示峰数不等于二。每格代表一组无噪声参数，各档间距不等。')
  }else if(k===15){
    // Each mark represents the same 1.5 s excerpt across all four rows.
    const ev=echoEvidence('energy'),cols=ev.rows[0].trials.length;
    const mark=(u,v,ok,exact)=>{
      if(!ok){
        line(u-7,v-7,u+7,v+7,minor,3.6);line(u-7,v+7,u+7,v-7,minor,3.6)
      }else if(exact){
        point(u,v,A,12);
      }else{
        g.push('<circle cx="'+u+'" cy="'+v+'" r="10" fill="none" stroke="'+B+'" stroke-width="4"/>')
      }
    };
    row(237,'DeepShip 船噪    /    500 m 和 504 m 两个仿真目标',fg);
    text(1520,237,'4 ms 脉冲　 ·　 噪声标准差 '+ev.sigma.toFixed(2),25,minor,'end');
    const X=i=>435+i*70+(i>=4?22:0),Y=i=>374+77*i+(i>=2?10:0);
    text(91,311,'幅度倍数',24,minor);
    text(298,311,'门限',24,minor,'middle');
    for(const [i,j,label] of [[0,3,'客船 4 段'],[4,9,'油轮 6 段']]){
      const u=(X(i)+X(j))/2;
      line(X(i)-18,302,u-70,302,grid,2);line(u+70,302,X(j)+18,302,grid,2);
      text(u,311,label,24,minor,'middle')
    }
    text(1232,311,'两峰均匹配',24,minor,'middle');text(1440,311,'两峰零误差',24,minor,'middle');
    line(77,334,1523,334,grid,1.8);line(77,494,1523,494,grid,1.8);
    line(1129,277,1129,653,grid,1.8);line((X(3)+X(4))/2,338,(X(3)+X(4))/2,652,grid);
    ev.rows.forEach((r,i)=>{
      const y=Y(i),low=r.threshold===ev.low;
      if(low)rect(78,y-34,1444,68,A,4,.055);
      text(93,y+10,'× '+r.gain.toFixed(3),30,fg,'start',600);
      text(298,y+10,r.threshold.toFixed(4),30,low?A:minor,'middle',600);
      r.trials.forEach((t,j)=>mark(X(j),y,t.ok,t.hits.length===2&&t.hits[0]===500&&t.hits[1]===504));
      text(1232,y+11,r.pass+' / '+cols,34,r.pass?A:minor,'middle',600);
      text(1440,y+11,r.exact+' / '+cols,34,r.exact<r.pass?B:r.pass?A:minor,'middle',600)
    });
    [[100,1,1,'双峰均零误差'],[411,1,0,'两峰均匹配，至少一峰有偏差'],[940,0,0,'未通过双峰匹配']].forEach(([u,ok,exact,s])=>{
      mark(u,697,ok,exact);text(u+24,705,s,23,fg)
    });
    text(1522,705,'匹配容差  1 m',23,minor,'end');
    foot('只降低门限，原幅度下通过的片段就从 '+ev.rows[0].pass+' 段增至 '+ev.rows[1].pass+' 段',
      '每列复用同一段录音。低门限下，幅度提高到原来的 '+ev.gain.toFixed(3)+' 倍后，两个读数都无偏差的片段从 '+ev.rows[1].exact+' 段增至 '+ev.rows[3].exact+' 段。')
  }else if(k===16){
    const ev=echoEvidence('phaseGrid'),cells=ev.rows[0].cells;
    const gaps=[...new Set(cells.map(v=>v.gap))],widths=[...new Set(cells.map(v=>v.width))];
    // Reuse cell order rather than re-running a differently rounded detector.
    const symbol=(u,v,ok,two,added=false)=>{
       rect(u-22.5,v-15,45,30,ok?A:two?B:base,2);
       if(two&&!ok)line(u-8,v+8,u+8,v-8,bg,2.8);
       if(added){
         g.push('<rect x="'+(u-21)+'" y="'+(v-13.5)+'" width="42" height="27" rx="1" stroke="'+fg+'" fill="none" stroke-width="2.5"/>')
       }
    };
    ev.rows.forEach((r,j)=>{
      const left=77+755*j,X=i=>left+98+51*i,Y=i=>327+37*i;
      text(left,239,j?'反相   A − B':'同相   A + B',30,fg,'start',600);
      text(left+255,239,'双峰  '+r.double+' / '+cells.length,27,B,'start',600);
      text(left+680,239,'合格  '+r.pass+' 组',27,A,'end',600);
      text(left+51,287,'ms',22,minor,'end');
      for(let i=0;i<gaps.length;i++)text(X(i),287,gaps[i],22,minor,'middle');
      for(let i=0;i<widths.length;i++)text(left+51,Y(i)+8,widths[i],22,minor,'end');
      r.cells.forEach((v,i)=>{
        const u=X(gaps.indexOf(v.gap)),y=Y(widths.indexOf(v.width)),two=v.hits.length===2;
        symbol(u,y,v.ok,two,!!j&&two&&cells[i].hits.length!==2)
      })
    });
    line(799,213,799,646,grid);
    for(const [u,ok,two,added,label] of [[107,1,1,0,'两峰均匹配'],[410,0,1,0,'双峰超差'],[695,0,0,0,'峰数不等于二'],[1072,0,1,1,'反转后新增的双峰组']]){
       symbol(u,694,ok,two,added);text(u+42,703,label,23,fg)
    }
    foot('反转 B 后新增 '+ev.added+' 组双峰，合格的仍是同样的 '+ev.rows[1].pass+' 组',
      '横轴为斜距差（m），纵轴为脉宽（ms）。仅取正峰，容差为 1 m。固定 A 在 500 m，关闭噪声，每格对应一组参数。')
  }else if(k===17){
    const ev=echoEvidence('padRange'),r=ev.rows[0];
    const stem=(arr,left,zero,span,scale,col)=>{
      for(const j of [0,5,10,15]){
        const u=left+span*j/15;
        line(u,zero-89,u,zero+54,grid);
        text(u,zero+86,j,22,minor,'middle')
      }
      line(left-7,zero,left+span+7,zero,minor,1.55);
      arr.forEach((v,j)=>{
        const u=left+span*j/15,y=zero-v*scale;
        line(u,zero,u,y,col,2.65);point(u,y,col,5.85)
      })
    };
    row(232,'8192 点    /    逆变换开头 16 点',B);
    stem(r.head,120,353,431,1500,B);
    text(119,259,r.head[0].toFixed(5),21,B,'start',600);
    text(103,360,'0',21,minor,'end');
    line(598,210,598,444,grid);
    text(639,232,'同一段的相关输出    × 10⁵',25,C,'start',500);
    stem(r.score,664,353,427,1450000,C);
    text(663,259,(r.headMax*1e5).toFixed(3),21,C,'start',600);
    text(647,360,'0',21,minor,'end');
    row(508,'目标附近的相关输出    /    8192 点',fg);
    text(x+w,508,'虚线为门限  '+r.threshold.toFixed(2),23,D,'end');
    axis(494,510,8,527,144,'m',true);
    const X=d=>x+(d-494)*w/16,Y=s=>599-84*s;
    line(x,Y(r.threshold),x+w,Y(r.threshold),D,1.7,'7 5');
    trace(r.trace,x,599,w,84,A,1,2.35);
    for(const d of r.hits){
      const u=X(d),v=Y(r.trace[d*16-7904]);
      point(u,v,fg,7.5);line(u+6,v-7,u+34,501,minor,1.8);line(u+34,501,u+60,501,minor,1.8);
      text(u+73,508,d+' m',24,fg,'start',600)
    }
    text(1203,242,'变换长度',24,minor);text(1526,242,'全段读数',24,minor,'end');
    ev.rows.forEach((q,j)=>{
      const y=330+139*j,col=j===0?B:A;
      line(1203,y-54,1524,y-54,grid);
      text(1203,y,q.nfft+' 点',29,col,'start',600);
      text(1526,y,q.hits.join(' / ')+' m',34,fg,'end',600);
      text(1203,y+42,q.wrap?'回绕 '+q.wrap+' 点':'无回绕',23,minor)
    });
    foot('开头最大正相关值 '+r.headMax.toFixed(8)+' 低于门限 '+r.threshold.toFixed(2)+'，没有新增检测峰',
      '上图横轴为样本编号。脉宽 12 ms，设定斜距为 500 m 和 504 m。补足线性卷积长度能消除回绕，两路回波仍未分开。')
  }else if(k===18){
    // Left: keep the gate fixed. Right: keep the recordings fixed.
    const sweep=Array.from({length:11},(_,i)=>studySignal(48,4,i/20,0,3.28));
    const blank=studyBlank()[0],low=blank[2],a=sweep[4],b=sweep[5];
    row(233,'无噪双目标    /    只变 B 的幅度',C);
    text(78,280,'B 处相关值',22,minor);
    const X=q=>160+1100*q,Y=c=>565-1060*c;
    for(const q of [0,.05,.1,.15,.2,.25]){
      line(X(0),Y(q),X(.5),Y(q),grid);text(X(0)-18,Y(q)+7,q.toFixed(2),21,minor,'end')
    }
    for(let i=0;i<=5;i++){
      const u=X(i/10);line(u,Y(.25),u,Y(0),grid);
      text(u,600,i*10+'%',22,minor,'middle')
    }
    line(X(0),Y(.12),X(.5),Y(.12),D,2,'7 6');
    text(X(.5),Y(.12)-13,'判决门限  0.12',23,D,'end');
    sweep.forEach((r,i)=>{
      if(i)line(X(sweep[i-1].gain),Y(sweep[i-1].score[8064]),X(r.gain),Y(r.score[8064]),C,2.8);
      point(X(r.gain),Y(r.score[8064]),r.test.hit===2?A:B,8)
    });
    text(710,640,'B 的幅度倍率',22,minor,'end');
    [a,b].forEach((r,j)=>{
      const u=77+348*j,c=j?A:B;
      text(u,693,r.gain*100+'%  →  '+r.score[8064].toFixed(4)+'   ·   '+r.test.hit+' 个命中',25,c,'start',600)
    });
    line(788,212,788,706);
    text(834,233,'无目标船噪    /    只变门限',26,fg,'start',600);
    text(834,285,'门限',22,minor);
    text(1045,285,'客船 4 段',22,minor,'middle');
    text(1237,285,'油轮 6 段',22,minor,'middle');
    text(1522,285,'误报段 / 假峰',22,minor,'end');
    blank.forEach((r,j)=>{
       const v=331+63*j;
       if(r===low)rect(820,v-31,719,57,base,4);
       text(834,v+6,r.gate.toFixed(4),26,r===low?B:fg);
       r.rows.forEach((s,i)=>{
         const u=991+i*36+(i>=4?12:0);
         rect(u-15,v-18,30,31,s.fp?B:grid,3);
         text(u,v+5,s.fp,20,s.fp?bg:fg,'middle',600)
       });
       text(1520,v+6,r.alarmed+' / '+r.fp,27,r.fp?B:A,'end',600)
    });
    text(833,640,'每格对应一段录音，格内数字为假峰数。',22,minor);
    text(833,693,'门限 0.30 时，'+low.alarmed+' 段误报，共 '+low.fp+' 个假峰',26,B,'start',600);
    foot('弱回波可能低于门限。降低门限后，纯船噪也可能触发检测。',
      '两组脉宽均为 4 ms，筛峰间隔 3.28 ms。左图固定斜距 500 m 与 504 m。右图使用同一批 DeepShip 片段，噪声标准差为 0.40。')
  }else if(k===19){
    const phases=Array.from({length:25},(_,i)=>studyPhase(15*i));
    const agree=(m,n)=>phases.filter(r=>r.tests[m].groups.join()===r.tests[n].groups.join()).length;
    const X=q=>214+882*q/360;
    row(226,'检出峰斜距    /    m',fg);
    rect(526,206,30,20,A,1,.33);text(567,226,'设定斜距 ± 1 m',22,minor);
    point(818,218,A,6);text(837,226,'匹配',22,minor);
    point(952,218,B,6);text(971,226,'超差',22,minor);
    for(let j=0;j<3;j++){
      const v=322+151*j,Y=d=>v-9.3*(d-502);
      text(77,v-6,['C','|C|','C²'][j],30,fg,'start',600);
      text(77,v+30,j===2?'0.0144':'0.12',22,minor);
      for(let i=0;i<=6;i++){
        line(X(i*60),Y(509),X(i*60),Y(495));
        if(j===2)text(X(i*60),720,60*i+'°',21,minor,'middle')
      }
      for(const d of [500,504]){
        rect(X(0)-8,Y(d+1),898,18.6,A,0,.17);
        line(X(0)-8,Y(d),X(360)+8,Y(d),A,1.1,'4 5');
        text(192,Y(d)+7,d,20,minor,'end')
      }
      for(const r of phases)for(const d of r.tests[j].peaks){
        const ok=r.truth.some(t=>Math.abs(t-d)<=1);
        point(X(r.angle),Y(d),ok?A:B,6.6)
      }
    }
    note(262,'B 初相步长','15°',C);
    note(421,'C 与 |C| 峰位不同',(phases.length-agree(0,1))+' / '+phases.length,B);
    note(580,'|C| 与 C² 峰位相同',agree(1,2)+' / '+phases.length,A);
    foot('C² ＞ 0.0144   等价于   |C| ＞ 0.12。两者的候选峰排序也相同。',
      '横轴为 B 的初相，左侧标出三个判决量及各自门限。固定 500 m、504 m，脉宽 12 ms，筛峰间隔 9.84 ms。0° 和 360° 为同一相位。')
  }else if(k===20){
    const r=studyWrap(510),[bad,good]=r.cases;
    const X=i=>x+w*i/64,Y=a=>352-276*a;
    row(232,'近端相关输出    /    样本编号',fg);
    text(728,232,'8192 点',26,B,'end',600);line(746,224,797,224,B,3);
    text(1012,232,'16384 点',26,A,'end',600);line(1031,224,1084,224,A,3);
    axis(0,64,8,254,196,'');
    for(const d of [-.3,0,.3])text(x-15,Y(d)+7,d.toFixed(1),21,minor,'end');
    line(x,Y(.12),x+w,Y(.12),D,2,'7 6');
    text(x+w,Y(.12)-12,'门限 0.12',22,D,'end');
    trace(good.score.slice(0,65),x,Y(0),w,276,A,1,3);
    trace(bad.score.slice(0,65),x,Y(0),w,276,B,1,2.9);
    point(X(8),Y(bad.p8),B,8);
    line(X(8)+10,Y(bad.p8),X(8)+120,259,B,1.9);
    text(X(8)+134,265,'样本 8    ·    '+bad.p8.toFixed(5),23,B,'start',600);
    row(535,'全段筛峰记录    /    斜距',fg);
    text(617,535,'误报',23,D);text(815,535,'匹配',23,A);text(1030,535,'漏检',23,B);
    r.cases.forEach((c,j)=>{
      const v=599+78*j;
      line(78,v-38,1118,v-38);
      text(80,v,c.nfft+' 点',28,j?A:B,'start',600);
      text(278,v,c.test.peaks.join(' / ')+' m',31,fg,'start',600);
      [c.test.fp,c.test.hit,c.test.miss].forEach((n,i)=>text([640,838,1054][i],v,n,30,[D,A,B][i],'middle',600))
    });
    note(263,'线性卷积长度',bad.width+' 点',C,43);
    note(425,'8192 点时折回',bad.fold+' 点',B);
    note(587,'折回造成的假峰',bad.test.peaks[0]+' m',D);
    foot('补足零以后，近处的假峰消失，远处的 '+r.d+' m 目标重新出现。',
      '设定斜距 500 m 与 510 m，脉宽 12 ms。样本 0 是端点，不参与局部峰筛选。每个时延样本对应 0.0625 m。')
  }else if(k===21){
    const hold=testFiles(),d=hold.depths;
    row(231,'DeepShip    /    另取 4 个文件，每个文件切为 6 段',fg);
    text(1523,231,'格内为每段命中数，分母为 48 次检测机会',23,minor,'end');
    hold.tests.forEach((t,j)=>{
      const left=79+j*496;
      text(left,281,'σ = '+t.noise.toFixed(2),27,C,'start',600);
      text(left+424,281,t.hits+' / '+t.list.length*2,31,t.hits>=36?A:B,'end',600);
      TEST_SET.names.forEach((s,i)=>{
        const y=320+i*36;
        text(left,y+6,s,22,minor);
        t.list.slice(i*6,i*6+6).forEach((r,k)=>{
          const u=left+116+56*k;
          rect(u-26,y-17,52,30,r.ok===2?A:r.ok===1?B:grid,2);
          text(u,y+6,r.ok,21,r.ok?bg:fg,'middle',600)
        })
      });
      text(left,481,'误报 '+t.fp+' 次    ·    纯船噪假峰 '+t.bg+' 个',22,minor)
    });
    line(77,502,1524,502);
    row(541,'NOAA    /    后续 32 次发射的强峰斜距',fg);
    text(1522,541,'中位数  '+hold.mid.toFixed(2)+' m',25,A,'end',600);
    const hi=25*Math.ceil(Math.max(...d)/25),X=i=>169+1332*i/(d.length-1),Y=z=>685-124*z/hi;
    for(const h of [0,100,200]){
      line(153,Y(h),1518,Y(h));text(132,Y(h)+6,h+' m',20,minor,'end')
    }
    d.forEach((m,i)=>{
      const u=X(i),v=Y(m);
      line(u,Y(0),u,v,C,3);
      point(u,v,C,5.6);
      if(i===0||(i+33)%4===0)text(u,718,i+33,20,minor,'middle')
    });
    line(153,Y(hold.mid),1518,Y(hold.mid),A,2,'6 5');
    foot('同一测线中，相邻两次强峰斜距之差的绝对值中位数为 '+hold.delta.toFixed(2)+' m。',
      '上图叠加 350 m 与 720 m 仿真目标，容差 ± 4.5 m，同源片段按行分组。下图横轴为发射序号，38 kHz 实测强峰无同步位置真值。')
  }else if(k===22){
    const blocks=studyGuards(),best=blocks[3],extra=blocks[6];
    row(235,'每个筛峰间隔各扫 360 个初相     /     组数',fg);
    text(1523,235,'B 初相 0° 至 359°　·　步长 1°',23,minor,'end');
    const heads=['恰好保留两个峰','两个目标均命中','均命中且无误报'];
    text(78,296,'间隔 / ms',24,minor);
    heads.forEach((s,i)=>{
      const u=285+i*423,col=[C,B,A][i];
      text(u,296,s,25,col,'start',600);
      text(u+284,296,'360',21,minor,'end');
      line(u+284,315,u+284,705,grid,1.7,'5 5')
    });
    blocks.forEach((r,j)=>{
      const v=349+j*56;
      if(r===best)rect(72,v-28,1456,50,base,4);
      text(188,v+7,r.guard.toFixed(2),29,r===best?A:fg,'end',600);
      [r.two,r.both,r.clean].forEach((n,i)=>{
         const u=285+i*423,col=[C,B,A][i];
         rect(u,v-15,284,23,grid,1);
         if(n)rect(u,v-15,284*n/360,23,col,1);
         text(u+358,v+6,n,29,col,'end',600)
      })
    });
    foot('筛峰间隔从 7 ms 缩到 6 ms，双峰组数减少，合格组却从 '+blocks[2].clean+' 增到 '+best.clean+'。','固定斜距 500 m、504 m，脉宽 12 ms，门限 0.12，容差 ±1 m。间隔 3.28 ms 时，'+extra.both+' 组命中两个目标，每组都多报了峰。')
  }else if(k===23){
    const v=studyGuards()[1],g=studyBounds(v.guard),a=studyBounds(9.84);
    const X=d=>x+99*(d-498),lo=499,hi=505;
    row(235,'设定斜距及可接受的读数范围    /    m',fg);
    const span=(left,right,y,col,label)=>{
      line(X(left),y,X(right),y,col,3);
      for(const d of [left,right])line(X(d),y-13,X(d),y+13,col,3);
      text((X(left)+X(right))/2,y-19,label,25,col,'middle',600)
    };
    span(lo,hi,321,C,'最远间距    505 − 499 = '+g.maximum+' m');
    for(const [d,name,col] of [[500,'A',A],[504,'B',B]]){
      rect(X(d-1),343,198,79,col,4,.16);
      for(const end of [d-1,d+1]){
        line(X(end),343,X(end),422,col,2.5);text(X(end),455,end,24,col,'middle')
      }
      text(X(d),392,name+'   '+d+' m',30,col,'middle',600)
    }
    for(const d of [lo,hi])line(X(d),473,X(d),690,C,1.6,'5 6');
    span(lo,lo+g.required,540,D,'8 ms     /     必须严格超过 6 m');
    span(lo,lo+a.required,633,B,'9.84 ms     /     必须严格超过 7.38 m');
    text(x,702,'采样率 12 kHz，每个采样间隔对应 0.0625 m。',23,minor);
    note(261,'可接受的最大间隔','96 点',C);
    note(424,'8 ms 至少需要',g.minSteps+' 点',D);
    note(587,'命中两个目标',v.both+' / 360',A);
    foot('两峰间距必须严格大于 cΔt / 2。间隔为 8 ms 时，边界相等也会被筛掉。','固定斜距 500 m 和 504 m，容差各为 1 m，声速 1500 m/s。即使连续改变 B 的初相，两处合格读数也无法同时保留。')
  }else if(k===24){
    const levels=studySeams(),idx=levels.findIndex(q=>q.ghost),q=levels[idx];
    const X=i=>x+w*i/120,Y=v=>439-v*384;
    row(234,'相关值',fg);
    for(const [u,col,label] of [[316,A,'近端最高正峰'],[621,B,'样本 8'],[854,D,'门限 0.12']]){
      line(u,226,u+57,226,col,3,col===D?'7 5':'');text(u+73,234,label,23,col)
    }
    for(let i=0;i<=5;i++){
      line(X(24*i),256,X(24*i),633);
      text(X(24*i),667,504+1.5*i+(i===5?' m':''),23,minor,i===0?'start':i===5?'end':'middle')
    }
    for(const a of [-.4,-.2,0,.2,.4]){
      line(x,Y(a),x+w,Y(a),a===0?minor:grid);text(x-13,Y(a)+7,a,21,minor,'end')
    }
    line(x,Y(.12),x+w,Y(.12),D,2,'6 5');
    trace(levels.map(z=>z.p8),x,Y(0),w,384,B,1,2.6);
    trace(levels.map(z=>z.earlyValue),x,Y(0),w,384,A,1,3.5);
    line(X(idx),263,X(idx),631,minor,1.6,'5 4');
    point(X(idx),Y(q.earlyValue),A,8);point(X(idx),Y(q.p8),B,8);
    text(X(idx)-20,301,'首次误报   B = '+q.d+' m',26,A,'end',600);
    line(X(idx)-20,311,X(idx)-6,Y(q.earlyValue)-11,A,2);
    text(1118,712,'B 的设定斜距',23,minor,'end');
    note(268,'近端误报组数',levels.filter(t=>t.ghost).length+' / '+levels.length,D);
    note(431,'首次误报时，样本 1',q.earlyValue.toFixed(6),A);
    note(594,'同一组，样本 8',q.p8.toFixed(6),B);
    foot('样本 8 仍低于门限时，样本 1 已触发误报，对应斜距 0.0625 m。','固定 A 在 500 m，脉宽 12 ms，变换长度 8192 点。B 每次移远 0.0625 m。近端取样本 1 至 143，只检查正向局部极大值。')
  }else{
    const cfg=config(),s=frame;
    [s.rx,s.score].forEach((a,j)=>{
      const y=342+249*j,m=Math.max(.001,...a.map(Math.abs),j?s.threshold:0);
      row(y-104,j?'相关输出':'接收回波',j?B:A);axis(0,1500,6,y-82,164,'ms',true,!!j);
      trace(a,x,y,w,75,j?B:A,m,1.7);
      if(j){
        line(x,y-75*s.threshold/m,x+w,y-75*s.threshold/m,D,1.4,'6 5');
        text(x+w,y-104,'检测门限  '+s.threshold.toFixed(3),22,D,'end')
      }
    });
    for(let h of s.hits){
       const X=x+w*h.i/N;
       line(X,253,X,672,h.id===undefined?D:[A,B,C][h.id],1.8,'4 6');
    }
    note(268,'发射脉宽',cfg.widthMs+' ms',C);note(435,'正确匹配',s.truth.filter(t=>t.hit).length+' / '+s.truth.length,A);
    note(602,'误报次数',s.hits.filter(h=>h.id===undefined).length+' 次',B);
    foot('载频 '+cfg.freq+' Hz     ·     声速 '+cfg.speed+' m/s     ·     噪声标准差 '+cfg.noise,'横轴为时间。波形分行缩放，水平虚线为门限，竖虚线表示检测峰。目标设定斜距为 '+s.truth.map(t=>t.d.toFixed(1)+' m').join('、')+'。')
  }
  return '<svg xmlns="http://www.w3.org/2000/svg" width="2560" height="1440" viewBox="0 0 1600 900" role="img" aria-label="'+titles[k]+'" font-family="Times New Roman,KaiTi,Kaiti SC,STKaiti,Microsoft YaHei,serif">'+g.join('')+'</svg>'
 }
 return {keys,names,make}
}
function mountFigures(){
 const panel=document.createElement('dialog');
 panel.id='figures';panel.setAttribute('aria-label','实验图集');document.body.appendChild(panel);
 const set=figureSet();
 window.paperFigures=set;
 panel.innerHTML='<div class="figureBar"><h2>实验图集</h2><button id="figZoom" aria-controls="figView" aria-pressed="false">放大读图</button><button id="figClose">关闭　×</button></div><div id="figTabs">'+set.keys.map((name,k)=>'<button data-figure="'+k+'">'+name+'</button>').join('')+'</div><div id="figView"></div><div class="figureBar"><p id="figInfo"></p><div class="figureButtons"><button id="paper">切换浅色</button><button id="figSvg">导出 SVG</button><button id="figPng">导出 PNG</button></div></div>';
 // The figure number is part of the reading order in both print sets.
 const style=document.createElement('style');
 style.textContent=`
  #figures #figTabs{display:grid;grid-template-columns:repeat(8,minmax(0,1fr));gap:3px 5px}
  #figures #figTabs button{display:flex;gap:.47em;align-items:center;padding:5px 3px;justify-content:center;white-space:nowrap}
  #figures #figTabs button:before{content:attr(data-number);font:600 1em 'Times New Roman',serif;color:#88a8bc}
  #figures #figTabs button.selected:before{color:inherit}
  @media(min-width:1150px) and (min-height:825px){#figures #figTabs{grid-template-columns:repeat(9,minmax(0,1fr))}#figures #figTabs button{font-size:clamp(12px,min(1.44vh,1.09vw),14px)}}
  @media(max-width:940px),(max-height:690px){#figures #figTabs{grid-template-columns:repeat(6,minmax(0,1fr))}}
  #figures #figZoom{display:none}
  #figures .figureBar h2,#figures #figInfo{margin:0}
  @media(max-height:760px) and (min-width:731px){
    #figures{width:min(94vw,125vh);padding:9px 13px 10px}
    #figures #figTabs{grid-template-columns:repeat(8,minmax(0,1fr));margin:5px 0 6px}
    #figures #figTabs button{font-size:12px;padding:3px 2px}
    #figures #figInfo{font-size:12px}
    #figures .figureBar button{font-size:12px;padding:6px 9px}
  }
  @media(max-width:730px){
    #figures #figZoom{display:block;margin-left:auto}
    #figures #figView svg{min-width:0;cursor:zoom-in}
    #figures #figView.enlarged{overflow:auto;max-height:49dvh}
    #figures #figView.enlarged svg{min-width:990px;cursor:zoom-out}
    #figures #figInfo{font-size:12px;line-height:1.5}
    #figures #figTabs{grid-template-columns:repeat(4,minmax(0,1fr))}
    #figures #figTabs button{padding:5px 1px;font-size:12px;gap:.34em}
    #figures .figureButtons{width:100%;gap:5px}
  }
  @media(max-width:446px){#figures #figTabs{grid-template-columns:repeat(3,minmax(0,1fr))}}
  @media(max-width:354px){#figures #figTabs button{font-size:11px}}
 `;
 panel.appendChild(style);
 Array.from($('figTabs').children).forEach((b,i)=>{b.dataset.number=String(i+1).padStart(2,'0')});
 let index=0,light=false,source='';
 function update(){
   source=set.make(index,light);
   $('figView').innerHTML=source;
   $('figView').scrollTo(0,0);
   $('paper').textContent=light?'切换深色':'切换浅色';
   Array.from($('figTabs').children).forEach((b,i)=>{b.classList.toggle('selected',index===i);b.setAttribute('aria-pressed',index===i)});
   $('figInfo').textContent=(index===7?'读取当前控制台参数。':index===15?'采用 DeepShip 录音及近邻仿真目标。':index===21?'使用留出的 DeepShip 文件和 NOAA 后续测线。':index>=16?'复用对照实验的固定参数。':index<4||index>=8?'按视频中的固定参数重算。':index===4?'采用 DeepShip 录音及仿真目标。':'使用 NOAA SH2106 实测记录。')+' PNG 为 2560 × 1440。'
 }
 function enlarge(active){
   $('figView').classList.toggle('enlarged',active);
   $('figZoom').setAttribute('aria-pressed',String(active));
   $('figZoom').textContent=active?'返回全图':'放大读图';
   if(!active)$('figView').scrollTo(0,0)
 }
 $('figZoom').onclick=()=>enlarge(!$('figView').classList.contains('enlarged'));
 $('figView').onclick=()=>{if(matchMedia('(max-width: 730px)').matches)$('figZoom').click()};
 $('figureButton').onclick=()=>{panel.showModal();enlarge(false);update()};
 $('figTabs').onclick=e=>{if(e.target.dataset.figure!==undefined){index=+e.target.dataset.figure;update()}};
 $('figClose').onclick=()=>panel.close();$('paper').onclick=()=>{light=!light;update()};
 panel.onkeydown=e=>{if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();index=(index+set.keys.length+(e.key==='ArrowRight'?1:-1))%set.keys.length;update()}};
 async function download(asPng){
    let name=set.names[index]+'-'+(light?'浅色':'深色');
    let blob=new Blob([source],{type:'image/svg+xml;charset=utf-8'});
    if(asPng){
     const tmp=URL.createObjectURL(blob);
     try{
       const im=new Image();im.src=tmp;await im.decode();
       let c=document.createElement('canvas');c.width=2560;c.height=1440;c.getContext('2d').drawImage(im,0,0);
       blob=await new Promise(r=>c.toBlob(r,'image/png'));
     }finally{URL.revokeObjectURL(tmp)}
    }
    const a=document.createElement('a');a.href=URL.createObjectURL(blob);
    a.download=name+(asPng?'.png':'.svg');a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)
 }
 $('figSvg').onclick=()=>download(false);$('figPng').onclick=()=>download(true);
}