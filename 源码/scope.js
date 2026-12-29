// Frozen acquisition, replayed independently of the camera and scene clock.
function showScope(){
 const dlg=$('dlg'),acq=frame,objects=targets.map(t=>({...t})),cfg=config(),ids='ABC';
 const {truth,hits,rx}=acq, duration=N/F, match=truth.filter(t=>t.hit).length;
 const old=dlg.style.width;
 dlg.style.width='min(940px,96vw)';
 modal(`<style>
 #echoScope{clear:both;display:grid;align-items:center;grid-template-columns:minmax(0,1.35fr) minmax(0,1fr);gap:22px;padding-top:14px}
 #echoScope .dialBox{background:radial-gradient(ellipse at 50% 55%,#09353d,#030f1e 74%);border-radius:13px;border:1px solid #28435a;overflow:hidden}
 #echoScope canvas{width:100%;height:auto;aspect-ratio:1}
 #echoScope p{font-size:13px;color:#b0c7da;line-height:1.7}
 #echoScope .timeRow{display:flex;align-items:center;gap:14px;margin-bottom:14px}
 #echoScope .timeRow button{padding:7px 11px;float:none}
 #echoScope output{flex:1;font:bold 24px Consolas;font-variant-numeric:tabular-nums}
 #echoScope .acq{display:flex;justify-content:space-between;color:#cddeed;gap:8px;padding:10px 0;border-top:1px solid #284055;border-bottom:1px solid #284055}
 #echoScope .acq b{font:16px Consolas;color:#d9f4ff;display:block;margin-top:5px}
 #echoScope .lead{display:flex;align-items:center;justify-content:space-between;margin:20px 0 5px}
 #echoScope .lead span{color:#6de5dd;font:13px Consolas}
 #echoScope .note{margin:16px 0 0;padding:12px 14px;background:#0a1a2c;border-left:2px solid #4fcfcb;border-radius:3px}
 #echoScope td{font-size:14px}
 @media(max-width:765px){#echoScope{display:block}#echoScope .dialBox{width:min(100%,380px);margin:auto auto 14px}#echoScope .timeRow{gap:8px}}
 </style>
 <h2>声呐回波监视器</h2>
 <div id="echoScope">
 <div class="dialBox"><canvas id="scopeDial" aria-label="上方显示接收波形，下方显示设定的水下剖面和往返声波，外圈表示帧进度"></canvas></div>
 <div>
 <div class="timeRow"><output id="scopeTime"></output><button id="scopeStop">暂停</button><button id="scopeAgain">重播</button></div>
 <div class="acq"><small>声速<b>${cfg.speed} m/s</b></small><small>载波<b>${cfg.freq} Hz</b></small><small>脉宽<b>${cfg.widthMs} ms</b></small></div>
 <div class="lead"><b>整帧检测</b><span>${match} / ${objects.length} 匹配</span></div>
 <table><thead><tr><th>目标</th><th>接收 ms</th><th>估计 m</th><th>回波状态</th></tr></thead>
 <tbody>${truth.map(({id,hit})=>`<tr><td style="color:${colors[id]}">● ${ids[id]}</td><td>${hit?(hit.i*1000/F).toFixed(2):'—'}</td><td>${hit?hit.d.toFixed(2):'—'}</td><td id="echoState${id}"></td></tr>`).join('')}</tbody></table>
 <p>误报 ${hits.length-match} 个　漏检 ${objects.length-match} 个　慢放 0.2 倍速</p>
 <p class="note">外圈表示整帧进度。下半圆为水下剖面，每圈相隔 200 米。目标位置由场景设定，单站时延仅用于估计斜距。</p>
 </div></div>`);
 const dial=$('scopeDial'),ctx=dial.getContext('2d'),tau=2*Math.PI;
 dial.width=dial.height=1040;
 const bg=document.createElement('canvas');bg.width=bg.height=1040;
 const b=bg.getContext('2d');
 for(const c of [b,ctx]){c.setTransform(2,0,0,2,520,520);c.textAlign='center';c.textBaseline='middle';c.font='14px Consolas, Microsoft YaHei'}
 const arc=(c,x,y,r,start,end,color,width=1)=>{c.beginPath();c.arc(x,y,r,start,end);c.lineWidth=width;c.strokeStyle=color;c.stroke()};
 const textAt=(c,x,y,s,color='#bcdbea')=>{c.fillStyle=color;c.fillText(s,x,y)};
 const radial=(c,a,r,R,col)=>{let x=Math.cos(a),y=Math.sin(a);line(c,x*r,y*r,x*R,y*R,col)};
 const dist=0.208;
 b.lineWidth=1;
 for(let j=0;j<180;j++)radial(b,tau*j/180,j%5===0?224:230,235,j%5===0?'#8ab4bf':'#386072');
 arc(b,0,0,243,0,tau,'#233e50',4);
 arc(b,0,0,218,0,tau,'#457488');
 b.save();b.beginPath();b.arc(0,0,215,0,Math.PI);b.clip();
 for(let i=0;i<=30;i++)radial(b,i*Math.PI/30,0,218,i%5?'#2a717526':'#3899986a');
 for(let i=1;i<=5;i++)arc(b,0,0,dist*200*i,0,Math.PI,'#43979898');
 b.restore();
 line(b,-217,0,217,0,'#6fb6c8');
 for(let i=1;i<=5;i++){
  let x=-dist*200*i*.775,y=dist*200*i*.633;
  b.fillStyle='#06202c';b.fillRect(x-20,y-9,40,18);textAt(b,x,y,200*i,'#8cc4cf');
 }
 textAt(b,-167,-16,'斜距 / m','#86b5c2');textAt(b,0,-182,'接收回波','#d8eff5');
 const l=-146,r=146,y0=-91;
 for(let x=l;x<=r;x+=73)line(b,x,y0-46,x,y0+45,'#244958');
 for(let y=y0-45;y<=y0+45;y+=22.5)line(b,l,y,r,y,'#244958');
 let max=.01;for(let v of rx)max=Math.max(max,Math.abs(v));
 for(let i=0;i<292;i++){
  let high=0,low=0;
  for(let j=Math.floor(i*N/292);j<Math.floor((i+1)*N/292);j++){high=Math.max(high,rx[j]);low=Math.min(low,rx[j])}
  line(b,l+i,y0-43*high/max,l+i,y0-43*low/max+.65,'#4cd7cb');
 }
 textAt(b,l,-150,'0');textAt(b,0,-150,'750');textAt(b,r,-150,'1500 ms');
 for(let h of hits){
  const x=l+h.i/N*292,col=colors[h.id]||'#fa8779';
  line(b,x,-136,x,-46,col+'a0');textAt(b,x,-34,ids[h.id]||'?',col);
 }
 for(let t of objects){b.setLineDash([4,5]);radial(b,t.a,0,t.d*dist,'#69cddc80');b.setLineDash([])}
 let next=0,elapsed=0,last=performance.now(),lastPaint=-100,playing=true;
 function point(x,y,col,r){
  ctx.save();ctx.fillStyle=col;ctx.shadowColor=col;ctx.shadowBlur=20;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill();ctx.restore();
 }
 function render(){
  ctx.clearRect(-260,-260,520,520);ctx.drawImage(bg,-260,-260,520,520);
  const pct=elapsed/duration,d=elapsed*cfg.speed;
  $('scopeTime').textContent=(elapsed*1000).toFixed(0)+' ms';
  arc(ctx,0,0,243,-tau/4,pct*tau-tau/4,'#47dec8',4);
  point(Math.sin(pct*tau)*243,-Math.cos(pct*tau)*243,'#d0fff8',4);
  ctx.lineWidth=1.4;line(ctx,l+292*pct,-136,l+292*pct,-46,'#f1fafa');
  if(d<1040){
   let R=d*dist,g=ctx.createRadialGradient(0,0,0,0,0,Math.max(.001,R));g.addColorStop(0,'#01dee500');g.addColorStop(.8,'#01dee50a');g.addColorStop(1,'#01dee54d');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(0,0,R,0,Math.PI);ctx.fill();
   arc(ctx,0,0,R,0,Math.PI,'#54f1e4',1.8)
  }
  objects.forEach((t,i)=>{
   let x=Math.cos(t.a)*dist,y=Math.sin(t.a)*dist,col=colors[i],rxR=2*t.d-d;
   const active=d>=t.d&&rxR>0;
   if(active){
    for(let j=5;j>=0;j--){let R=Math.min(t.d,rxR+j*10);point(x*R,y*R,col+['ff','bf','8f','60','30','15'][j],4-j*.36)}
   }
   let state=$('echoState'+i),msg=d<t.d?'去程':active?'返回中':'已返回';
   if(!truth[i].hit&&rxR<=0)msg='未检出';
   if(msg!==state.textContent){state.textContent=msg;state.style.color=active?col:msg==='未检出'?'#fba593':'#b0c7da'}
   const X=x*t.d,Y=y*t.d;
   point(X,Y,col,4);arc(ctx,X,Y,9,0,tau,col,1.45);
   textAt(ctx,X+(X>190?-15:16),Y+(Y>170?-12:13),ids[i],col);
  });
  point(0,0,'#e2fffc',5)
 }
 function loop(now){
  if(!dlg.open||!dial.isConnected)return;
  if(playing){elapsed=(elapsed+Math.max(0,now-last)*.0002)%duration;if(now-lastPaint>32){render();lastPaint=now}}
  last=now;next=requestAnimationFrame(loop)
 }
 $('scopeStop').onclick=()=>{playing=!playing;$('scopeStop').textContent=playing?'暂停':'继续'};
 $('scopeAgain').onclick=()=>{elapsed=0;last=performance.now();playing=true;$('scopeStop').textContent='暂停';render()};
 dlg.addEventListener('close',()=>{cancelAnimationFrame(next);dlg.style.width=old},{once:true});
 render();next=requestAnimationFrame(loop);
}
