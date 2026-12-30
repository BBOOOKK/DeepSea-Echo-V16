// Video companion to the offline app. All chart samples originate in the same DSP functions.
async function produce({mode,footage,previs,flight,brief,shots,sections,total,fps,motion,cues,segments,track,VERSION,warp}){
 const ctxName=[['Kai','KaiTi',400],['Roman','Times New Roman',400],['Roman','Times New Roman Bold',700]];
 for(let [name,face,weight] of ctxName){let f=new FontFace(name,'local("'+face+'")',{weight:String(weight)});document.fonts.add(await f.load())}
 await document.fonts.ready;
 const W=1920,H=1080,width=2560,height=1440,ratio=width/W;
 function surface(){const cv=document.createElement('canvas');cv.width=width;cv.height=height;return cv}
 const output=surface(),c=output.getContext('2d',{alpha:false}),report={width,height,total,fps,remotion:VERSION,count:0,error:0,overflow:[],checks:{}};
 c.setTransform(ratio,0,0,ratio,0,0);
 const ice='#9acbff',mint='#68f4d1',amber='#ffc27c',rose='#ff9588',white='#f5f9fc',muted='#c1d7df',grid='#86b3c33e',dim='#a4c1d0',deep='#031321';
 const clamp=a=>Math.max(0,Math.min(1,a)),lerp=(a,b,x)=>a+(b-a)*x;
 function ease(t,name='hold'){let v=clamp(t),a=motion[name],j=v*(a.length-1);return lerp(a[Math.floor(j)],a[Math.ceil(j)],j%1)}
 const E=(s,a,b,name='hold')=>ease((s-a)/(b-a),name);
 function alpha(v,fn){if(v<=0)return;c.save();c.globalAlpha*=clamp(v);fn();c.restore()}
 function txt(x,y,v,size=30,color=white,align='left',weight=400,max=0){
   const str=String(v);c.font=weight+' '+size+'px Roman,Kai,"Cambria Math",serif';c.fillStyle=color;c.textAlign=align;
   const w=c.measureText(str).width;
   if(max&&w>max)c.font=weight+' '+size*max/w+'px Roman,Kai,"Cambria Math",serif';
   if(max&&w>max*1.225&&!report.overflow.includes(str))report.overflow.push(str);
   c.fillText(str,x,y)
 }
 function rule(x,y,x1,y1,col=grid,w=1.2,dash=[]){c.strokeStyle=col;c.lineWidth=w;c.setLineDash(dash);c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke();c.setLineDash([])}
 function box(x,y,w,h,r,color,edge=null){
   c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill();
   if(edge){c.strokeStyle=edge;c.lineWidth=1.5;c.stroke()}
 }
 function point(x,y,r,color,fill=true){c.beginPath();c.arc(x,y,r,0,Math.PI*2);if(fill){c.fillStyle=color;c.fill()}else{c.lineWidth=2;c.strokeStyle=color;c.stroke()}}
 function focus(x,y,col,r=7){
   point(x,y,r+10,col+'1c');point(x,y,r+4,deep);point(x,y,r,col);point(x,y,r*.4,white)
 }
 function arrow(x,y,x2,y2,col,width=3,len=10){
   const a=Math.atan2(y2-y,x2-x);
   rule(x,y,x2,y2,col,width);c.beginPath();c.moveTo(x2,y2);
   for(const t of [a-.53,a+.53])c.lineTo(x2-len*Math.cos(t),y2-len*Math.sin(t));
   c.closePath();c.fillStyle=col;c.fill()
 }
 function tag(x,y,str,col=mint,size=28){
   rule(x,y-9,x+28,y-9,col,4);txt(x+41,y,str,size,col)
 }
 const cfg={freq:1500,speed:1500,widthMs:12,noise:.06},both=[{d:350},{d:720}],near=[{d:500},{d:504}];
 const src=simulate(cfg,56,both),tx=src.tx,score=src.score;
 const twins=Object.fromEntries([4,12].map(widthMs=>[widthMs,simulate({...cfg,noise:0,widthMs},56,near)]));
 const energy=a=>a.reduce((k,v)=>k+v*v,0);
 function filterExample(amp){
    let a=src.rx.slice();for(let i=0;i<144;i++)a[1650+i]+=amp*Math.sin(Math.PI*i/143)**2*Math.cos(2*Math.PI*1650*i/F);
    let [b,r]=applyBand(a,1500,150),before=simulate(cfg,56,both,a),after=simulate(cfg,56,both,b);
    const first=Math.round(1100*32768/F),last=Math.round(2000*32768/F),spec=spectrum(a).slice(first,last),out=spectrum(b).slice(first,last);
    const fp=r=>r.hits.filter(h=>h.id===undefined);
    return {before,after,raw:fp(before),filtered:fp(after),spec,out,pass:r.slice(first,last),max:Math.max(...spec)}
 }
 const mild=filterExample(1),strong=filterExample(9);
 const noise=[0,.15,.4,.7,1,1.5].map(s=>{let n=0;for(let j=0;j<12;j++)n+=simulate({...cfg,noise:s},700+j,both).truth.filter(t=>t.hit).length;return [s,n]});
 report.checks={noise,filter:[mild.raw.length,mild.filtered.length,strong.raw.length,strong.filtered.length],twins:[twins[12],twins[4]].map(o=>o.hits.map(h=>h.d)),energy:energy(twins[4].tx)/energy(tx),delta:validation.delta,range:validation.profiles[0].d,hits:validation.trials[2].hit};
 report.fonts=ctxName.map(a=>a[1]);report.gpu=$('gpu').title;
 if(mild.raw.length!==1||mild.filtered.length!==0||strong.raw.length!==1||strong.filtered.length!==4||validation.trials[2].hit!==19||noise[2][1]!==21||noise[3][1]!==3||report.checks.twins[0][0]!==502||report.checks.twins[1].slice().sort().join()!=='500,504'||validation.profiles[0].d.toFixed(2)!=='67.31'||validation.delta.toFixed(2)!=='21.04')throw Error('实验结果与脚本不符');
 const pads=[8192,8208,16384].map(echoPadding);
 const polar=[1,-1].map(echoPolarity),matrix=echoGates(),tests=echoResolution();
 const pass=tests[0].tests.map((_,i)=>tests.filter(v=>v.tests[i].ok).length);
 const off=tests.find(o=>o.gap===16&&o.width===36);
 const gridCounts=matrix.map(m=>m.hits.length);
 Object.assign(report.checks,{fft:pads.map(o=>[o.nfft,o.wrap,o.maxError]),ratios:polar.map(o=>o.ratio),gridCounts,pass,example:off.hits});
 if(pass.join()!=='65,60,58,57'||gridCounts.join()!=='1,1,2,5'||off.hits.join()!=='503.5,526'||pads[0].wrap!==16||Math.abs(pads[0].maxError-.05051951)>1e-7||pads[1].maxError>1e-10||polar[1].ratio.toFixed(4)!=='0.7544')throw Error('对照校验失败');
 const odds16=frozenTable(matrix[0])[2];
 const nPure16=odds16.filter(d=>d[4]===2&&!d[5]).length;
 if(odds16.length!==701||nPure16||odds16.some(d=>d[2]!==502))throw Error('701 档筛峰对照失败');
 report.checks.guardSweep={total:odds16.length,clean:nPure16};
 const newTests=testFiles(),blank=studyBlank(),fold8=studyWrap(510),rev8=studyPhase(180);
 const foldA=fold8.cases[0],foldB=fold8.cases[1];
 if(!foldA.ghost||foldA.test.peaks.join()!=='0.5,500'||foldB.test.peaks.join()!=='500,510'||blank[0][2].fp!==6||rev8.tests[1].peaks.join()!==rev8.tests[2].peaks.join()||newTests.tests[1].hits!==46)throw Error('补充实验不一致');
 report.checks.holdout=newTests.tests.map(q=>q.hits);report.checks.blanks=blank[0].map(t=>t.fp);report.checks.ghost=foldA.test.peaks;report.checks.alternate=rev8.tests.map(t=>t.peaks);
 const opening=shots.find(q=>q.k===0).start/fps,ending=shots.at(-1).start/fps-opening+12,ascent=ending-6,breach=ending-.21;
 setup(2);window.recording=true;ocean.quality(3);report.quality=ocean.level; document.body.classList.add('film');
 let oceanArgs=fit($('sea'));
 const skyGradient=c.createLinearGradient(0,0,0,H);
 skyGradient.addColorStop(0,'#01112131');skyGradient.addColorStop(.36,'#020d1a00');skyGradient.addColorStop(.635,'#020e1c00');skyGradient.addColorStop(.865,'#010c18b4');skyGradient.addColorStop(1,'#010913ed');
 const panelVeil=c.createLinearGradient(0,0,W,H);panelVeil.addColorStop(0,'#051924fb');panelVeil.addColorStop(.56,'#041321db');panelVeil.addColorStop(1,'#0317228d');
 const shade=c.createLinearGradient(0,694,0,H);shade.addColorStop(0,'#01071300');shade.addColorStop(.5,'#020e19b8');shade.addColorStop(1,'#020c16dc');
 // Frame-by-frame Blender camera, in vessel coordinates until the target handover.
 if(track.length!==2221 || track[1020][0]!==17)throw Error('缺少完整的跟船镜头');
 report.camera={source:'跟船入水.blend',samples:track.length,rate:60};
 const dolly=t=>{const i=t*fps,a=Math.floor(i);return track[a].map((v,j)=>lerp(v,track[a+1][j],i-a))};
 // Composite two aligned, fully rendered viewpoints on opposite sides of a moving waterline.
 function immersionShot(t){
    // The incoming crest covers the dry projection before the nodal point
    // reaches mean water level. This avoids a second, inverted dry horizon.
    const z=clamp((t-16.18)/.82);
    window.splitLens=true;
    window.keelTime=-1;
    if(z<1){ocean.paint(...oceanArgs,realClock14,false,true);c.drawImage($('gl'),0,0,W,H)}
    const crest=(x,t)=>.097*sin(5.4*x+t*3.2)+.028*sin(19*x-t*7)+.009*cos(68*x-13*t)+.003*sin(133*x+t*7);
    const edgeY=Float32Array.from({length:483},(_,n)=>z===1?-220:H*(lerp(1.15,-.17,z)+ocean.waterline(Math.min(n/480,1))*(1-E(z,.85,1))+sin(PI*z)*crest(n/480,t)));
    window.keelTime=Math.max(0,t-17);
    ocean.paint(...oceanArgs,realClock14,true,false);
    function edge(){
      c.beginPath();for(let i=0;i<edgeY.length;i++)c.lineTo(4*i,edgeY[i])
    }
    c.save();edge();c.lineTo(W,H);c.lineTo(0,H);c.closePath();c.clip();
    c.drawImage($('gl'),0,0,W,H);
    // Wet glass bends only the part in contact with the instantaneous wave.
    for(let i=0;i<480;i++){
       const x=i*4,y=edgeY[i],slope=(edgeY[i+2]-y)/8;
       if(y>H+5||y<-118)continue;
       for(let j=0;j<6;j++){
         const fall=(6-j)/6,offset=fall*(6*sin(t*6+x*.019)+12*slope),k=y+j*17;
         c.drawImage($('gl'),ratio*Math.min(W-6,Math.max(0,x+offset)),ratio*(k+fall*16),ratio*5,ratio*21,x,k,5,18);
       }
       const a=clamp(.11+.58*abs(slope))*(.58+.42*cos(.046*x-3*t));
       alpha(a,()=>rule(x,y,x+4,edgeY[i+1],'#ccfff2',1.5+7*a));
    }
    // Reflections follow the displaced crest; no planar colour wipe.
    for(let i=0;i<480;i++){
       const y=edgeY[i],x=i*4,dy=edgeY[i+1]-y;
       if(y<=-115||y>=H)continue;
       const a=(.24+.17*cos(19*x/W+9*t))*sin(PI*z);
       alpha(a,()=>{rule(x,y,x+4,y+dy,'#cbfff8',5);rule(x,y+5,x+4,y+dy+5,'#034258',4)})
    }
    const foam=E(t,16.32,16.94)*(1-E(t,17.11,17.6));
    if(foam>0)alpha(foam,()=>{
      const g=c.createLinearGradient(0,0,W*.12,H*.86);
      g.addColorStop(0,'#246375ef');g.addColorStop(.55,'#104964a6');g.addColorStop(1,'#09303c00');wash(g);
      for(let i=0;i<19;i++){
        const xx=rand(i+17)*W,yy=(.4*rand(i+62)+.53*(16.98-t))*H;
        mist(xx,yy,170+rand(i)*350,'#8cdacd',.12)
      }
      // The meniscus passes the lens first. Larger pockets follow the
      // local flow and carry a separate bright rim and a refracted core.
      for(let j=0;j<414;j++){
        const layer=j%3,p=rand(305+j),r=(.85+layer*.75)*(1.1+10*rand(63+j)**5);
        const t1=t-16.8,xx=rand(25+j)*W+42*sin(t1*(3+layer)+p*5)+t1*(135*p-64);
        const yy=H*(p-(.25+layer*.13+r*.014)*t1);
        if(yy < -30||yy>H+30)continue;
        if(r<3.3){point(xx,yy,r,'#d4fff44c');continue}
        c.save();c.translate(xx,yy);c.rotate(.21*sin(t*6+j)+.5*j);c.scale(1,.78+.18*cos(5*t+8*p));
        const core=c.createRadialGradient(-r*.19,-r*.22,r*.075,0,0,r);
        core.addColorStop(0,'#98e6ed39');core.addColorStop(.64,'#05253845');core.addColorStop(.91,'#85c9d985');core.addColorStop(1,'#d5ffff27');
        point(0,0,r,core);point(-r*.38,-r*.56,r*.14,'#efffffd0');point(.27*r,.59*r,.105*r,'#bee6ec95');c.restore()
      }
    });
    c.globalAlpha*=1-E(z,.67,.973);
    for(let i=0;i<257;i++){
       const parent=Math.floor(i/16),u=W*rand(parent+520)+rand(i+34)*129+32*sin(i+z*3),v=edgeY[Math.floor(clamp(u/W)*480)]+(36+rand(i)*310)*(1.19-z);
       const size=1+5*rand(i+77)**3;
       c.beginPath();c.ellipse(u,v,size*.72,size*.44,1.2*rand(i+1),.2,3.9);c.lineWidth=.7+size*.18;c.strokeStyle='#dffffa9e';c.stroke()
    }
    c.restore();
    // A curved, turbulent sheet rather than a flat underwater seam.
    const submerge=E(t,16.78,17.06)*(1-E(t,17.23,17.94));
    alpha(submerge,()=>{const g=c.createLinearGradient(0,0,W*.13,H);
      g.addColorStop(0,'#36778aa8');g.addColorStop(.45,'#09445ade');g.addColorStop(1,'#052d4570');wash(g);
      for(let k=0;k<36;k++){
        const u=rand(711+k),a=frac(rand(229+k)-.34*(t-17)*(1+u));
        mist(u*W,a*H,88+u*245,'#91e4d7',.08);
      }
    });
    window.splitLens=false
 }
 function background(t,dark){
   const end=t>=ascent;
   lightMode=end?2:1;

   const dive=end?lerp(22,11.35,clamp((t-ascent)/(breach-ascent))):t;
   film=t<35?(t<=17?t*11.35/17:11.35+(t-17)*10.65/18):end?(t<=breach?dive:Math.max(.73,11.35+(breach-t)*1.42)):22;
   let close=film<11.35;
   window.returnElapsed=t>=breach?t-breach:null;
   window.keelTime=t>=17&&t<26?t-17:null;
   clock=clamp((t-25.35)/9.52)*1.44;
   window.cleanFeed=t<25.83||t>=35||end;
   window.movieCamera=null;
   if(t<=37){
     window.movieCamera=(cam,sy,aspect,u,v)=>{
       const [,ax,ay,az,lx,ly,lz,f]=dolly(t);
       const follow=1,m=E(t,24.2,28.55),release=1-E(t,28.6,34.6);
       const a=targets[0],x0=a.d*Math.cos(a.a),y0=-a.d*Math.sin(a.a)*sy;
       const offX=(x0-209)*m*release,offY=(y0+169)*m*release;
       const surf=E(t,30.5,35);
       const eye=ay; // Same camera centre on both sides of the moving surface.
       cam.position.set(ax+u*follow+offX,eye+offY-242*(sy-1)*surf,az);
       cam.lookAt(lx+u*follow+offX,ly+offY-211*(sy-1)*surf,lz+v*follow);
       const [side,along,roll]=drift16((realClock14-32)/9);
       cam.position.z+=v*follow+along*1.12;
       cam.position.x+=side*.83;
       cam.lookAt(lx+u*follow+offX,ly+offY-211*(sy-1)*surf,lz+v*follow);
       
       cam.rotateZ(.047*roll);cam.fov=2*Math.atan(1/(2*aspect*f))*180/Math.PI
     }
   }
   if(end&&dive>=11.35){
     window.movieCamera=(cam,sy,aspect)=>{
       const u=E(dive,11.35,22),bump=Math.sin(u*Math.PI);
       cam.position.set(150+290*u-79*bump,-3+(-242*sy+3)*u,218+1282*u);
       cam.lookAt(118+322*u,3+(-211*sy-3)*u,22*(1-u));
       cam.fov=2*Math.atan(1/(2*aspect*1.08))*180/Math.PI
     }
   }
   if(end&&close){
     const z=clamp((t-breach)/(total/fps-opening+12-breach));
     window.movieCamera=(cam,sy,aspect,u,v)=>{
       const ang=.47-.712*z,dist=219+207*E(z,0,.56,'soft')+49*z;
       const height=3.7+55*E(z,0,.58,'soft')+30*z;
       cam.position.set(u+Math.sin(ang)*dist,height,v+Math.cos(ang)*dist);
       cam.lookAt(u+58*(1-E(z,0,.68,'soft'))-17*z,4+18*E(z,.04,.53),v);
       cam.fov=2*Math.atan(1/(2*aspect*1.1))*180/Math.PI
     }
   }
   if(t>=16.18&&t<17.94){
     immersionShot(t);
     // Carry the same letter contrast through the moving waterline.
     c.fillStyle=skyGradient;c.fillRect(0,0,W,H);
     return
   }
   ocean.paint(...oceanArgs,realClock14,!close,close);
   c.drawImage($('gl'),0,0,W,H);
   if(!window.cleanFeed)alpha(E(t,25.83,27.88)*(1-E(t,32.47,33.2)),()=>c.drawImage($('sea'),0,0,W,H));
   if(t>=18.6&&t<23.9)alpha(E(t,18.6,19.48)*(1-E(t,22.77,23.9)),()=>{
     const [a,b]=ocean.keelPoint(),X=a*W,Y=b*H;
     c.shadowColor='#000';c.shadowBlur=10;
     point(X,Y,15,mint,false);rule(X-15,Y,X-191,Y-153,mint,2);
     rule(X-191,Y-153,X-464,Y-153,mint,2);
     txt(X-210,Y-175,'船底换能器',42,white,'right');
     alpha(E(t,20.48,21.26),()=>txt(X-210,Y-108,'发射短脉冲',32,mint,'right'))
   });
   if(t>=23.6&&t<=30.9)alpha(E(t,23.6,24.68)*(1-E(t,29.48,30.84)),()=>{
      // Project the outgoing path from the keel onto the live target. Distances
      // here are screen cues only. Delay and all downstream plots use the model.
      const tgt=targets[0],a=t<24.2?ocean.keelPoint():ocean.projectWorld(0,-11.9,0),
       b=ocean.projectWorld(tgt.d*Math.cos(tgt.a),-tgt.d*Math.sin(tgt.a)*(oceanArgs[2]*.61/(500*oceanArgs[1]/1280)),0);
      const u=E(t,23.74,27.65),xx=lerp(a[0],b[0],u)*W,yy=lerp(a[1],b[1],u)*H;
      rule(a[0]*W,a[1]*H,xx,yy,'#8dfff4a6',2,[8,8]);
      for(let j=0;j<3;j++){
        const rad=56+((t*88+j*61)%183);
        alpha(.63*(1-(rad-56)/183),()=>point(xx,yy,rad,mint,false))
      }
      focus(xx,yy,white,6);
   });
   if(t>=28.8&&t<=35)alpha(E(t,28.8,29.8)*(1-E(t,33.58,35)),()=>{
      c.shadowColor='#040a13';c.shadowBlur=12;
      txt(100,151,'两条路径',39,white,'left',600);
      tag(105,218,'A    500 m',mint,31);tag(105,274,'B    504 m',amber,31)
   });
   alpha(E(t,0,1.15),()=>{c.fillStyle=skyGradient;c.fillRect(0,0,W,H)});
   alpha(dark,()=>{c.fillStyle=panelVeil;c.fillRect(0,0,W,H);c.fillStyle=shade;c.fillRect(0,0,W,H)});
 }
 report.flight={file:'从课堂到甲板.blend',frames:flight.length,window:402,deck:1920};
 function take(f){
   const sec=realClock14<32 ? f/60 : realClock14-286.0;if(realClock14<32)window.answerBoard14?.(-Math.max(0,1-Math.min(1,f/60/.97)));
   window.cleanFeed=true;window.keelTime=null;window.flightTime=sec;
   window.departTime=sec-32;window.departFraction=0;window.diveSun=realClock14<32?1:0;window.outbound=sec;
   cameraView=3;film=-1;lightMode=realClock14<32?1:2;ocean.campus(0);
   window.movieCamera=(cam,sy,r)=>{
     const [x,y,z,yaw,tilt,lens,bank]=flight[Math.floor(f)].map((e,i)=>lerp(e,flight[Math.ceil(f)][i],f%1));
     cam.position.set(x,y,z);cam.lookAt(x+Math.cos(yaw),y+Math.tan(tilt),z+Math.sin(yaw));
     cam.rotateZ(bank);cam.fov=2*Math.atan(1/(2*r*lens))*180/Math.PI;
   };
   ocean.paint(oceanArgs[0],width,height,sec,false,true);
   c.drawImage($('gl'),0,0,W,H)
 }
 // The film runs on one clock. Camera, field and lettering ignore chapter cuts.
 const {sin,cos,PI,abs,exp}=Math,T=2*PI,glass='#b6e7ee',gold='#ffd49b';
 const dual=echoDual(12,4),slices=Array.from({length:5},(_,i)=>echoTheory(12,4+i/16)),invert=echoEvidence('phaseGrid');
 const quiet=simulate({...cfg,noise:0},56,both),ds=window.TEST_SET;
 const records=ds.noise.map(v=>new Float32Array(Uint8Array.from(atob(v),x=>x.charCodeAt(0)).buffer));
 const first=validation.profiles,dr=window.SURVEY.speed*.00002;
 const haze=c.createLinearGradient(0,745,0,H);
 haze.addColorStop(0,'#010c1c00');haze.addColorStop(1,'#000b17de');
 const vignette=c.createRadialGradient(915,460,370,915,460,1140);
 vignette.addColorStop(0,'#00051400');vignette.addColorStop(1,'#00071472');
 const wash=col=>{c.fillStyle=col;c.fillRect(0,0,W,H)};
 const frac=x=>x-Math.floor(x),rand=i=>frac(sin(i*731.32+.42)*99731.129);
 function mist(x,y,r,col,intensity=1){
  alpha(intensity,()=>{const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(.27,col+'56');g.addColorStop(1,col+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r)})
 }
 function spark(x,y,col,r=5){
   mist(x,y,8*r,col,.52);point(x,y,r*1.3,col);point(x,y,r*.7,white)
 }
 function callout(x,y,label,size=46,col=white,align='center'){
   c.save();c.shadowColor='#010812';c.shadowBlur=16;txt(x,y,label,size,col,align);c.restore()
 }
 function spell(t,a,x,y,str,size=74,col=white,align='left'){
   const p=E(t,a,a+1.6,'soft');
   alpha(p,()=>callout(x,y+34*(1-p),str,size,col,align))
 }
 function draw(n,pos,col,w=2){
   c.beginPath();for(let i=0;i<=n;i++){const [x,y]=pos(i/n,i);if(!i)c.moveTo(x,y);else c.lineTo(x,y)}
   c.lineWidth=w;c.strokeStyle=col;c.stroke()
 }
 function stroke(n,pos,col,w=3){
   alpha(.12,()=>draw(n,pos,col,w*5));alpha(.2,()=>draw(n,pos,col,w*2.2));draw(n,pos,col,w)
 }
 function emit(a,l,r,x,y,w,h,col,part=1,skew=0,thick=3.5){
   if(part<=0)return;
   const n=Math.floor(Math.min(r-l,2400)*part);if(!n)return;
   const at=u=>[x+w*u*part,y+skew*(u*part-.5)-h*(a[Math.round(l+u*part*(r-l))]||0)];
   stroke(n,at,col,thick);if(part<1)spark(...at(1),col)
 }
 const seaPath=[
 [55,440,-212.57,1500,440,-185,0,1.08],[61,481,-223,513,413,-233,0,1.06],[68,365,-247,156,406,-252,0,1.07],
 [77,268,-183,302,375,-211,0,1.18],[87,160,-105,460,440,-187,0,1.25],[98,243,-88,172,485,-103,0,1],
 [108,465,-91,128,495,-103,0,1.08],[118,597,-106,219,497,-112,0,1.13],[132,723,-126,450,452,-182,0,1.15],
 [147,467,-230,268,410,-247,0,1.05],[160,322,-255,149,406,-255,0,1.04],[182,114,-138,382,442,-198,0,1],
 [195,316,-91,269,504,-107,0,1],[216,600,-116,198,494,-110,0,1],[229,521,-161,417,442,-181,0,1],[241,430,-168,1237,446,-212,0,1.08]];
 function fly(t){
   const j=seaPath.findIndex(k=>k[0]>=t),l=Math.max(0,j-1),a=seaPath[l],b=seaPath[j];
   if(!l&&t===55)return seaPath[0];
   const pre=seaPath[Math.max(0,l-1)],next=seaPath[Math.min(j+1,seaPath.length-1)],dt=b[0]-a[0],v=(t-a[0])/dt;
   return a.map((x,i)=>lerp(x,b[i],v*v*(3-2*v))+v*(1-v)*dt*((1-v)*(b[i]-pre[i])/(b[0]-pre[0])-v*(next[i]-x)/(next[0]-a[0])))
 }
 // Continuous homeward pass in world space. Interpolate the eye itself,
 // not two renders. The last metres retrace the measured opening clearance.
 const homeRail=[
   [264, 308,31,189,-2.13,-.065,1,0],
   [269, 288,45,213,-2.21,-.097,.91,-.006],
   [272, 115,65,229,-.99,-.232,.86,-.015],
   [275, -31,74,174,-.274,-.183,.91,-.021],
   [278, -148,72,26,.168,-.142,1.06,-.009],
   [281, -187,81,-144,.47,-.155,1.18,.008],
   [283.5, -190,86,-306,.67,-.215,1.04,.009],
   [285.1, -181,60,-416,1.01,-.163,.71,.004],
   [286.3, -175,36.7,-473,1.364,-.053,.54,-.007],
   [287.0,...flight[429]], [287.45,...flight[402]],[287.9,...flight[375]]
 ];
 function railPose(sec){
   if(sec>=287){
     const d=sec-287;
     // 7.15 -> 6.7 (window plane) -> 3.15 -> 0.42. Continuous
     // velocity where the rapid pullback settles into the final push.
     const time=d<=4?7.15-d:3.15-(2.73*(1-(1-(d-4)/9)**3.2967));
     const k=time*60;
     return flight[Math.floor(k)].map((v,i)=>lerp(v,flight[Math.ceil(k)][i],k%1));
   }
   const a=homeRail,i=Math.max(1,a.findIndex(p=>p[0]>=sec)-1),x=a[i],z=a[i+1],dt=z[0]-x[0],u=clamp((sec-x[0])/dt);
   return x.slice(1).map((v,k)=>{
      const j=k+1;
      const m=n=>(a[n+1][j]-a[n-1][j])/(a[n+1][0]-a[n-1][0]);
      const base=lerp(v,z[j],u*u*(3-2*u))+dt*u*(1-u)*((1-u)*m(i)-u*m(i+1));
      if(z[0]!==287)return base;
      // Across the last 42 frames match pose, velocity and acceleration of
      // the reverse path. Use the four measured samples nearest the join.
      const h=60*(sec-287),p0=flight[429][k],p1=flight[428][k],p2=flight[427][k],p3=flight[426][k];
      const target=p0+h*(p1-p0)+h*(h-1)/2*(p2-2*p1+p0)+h*(h-1)*(h-2)/6*(p3-3*p2+3*p1-p0);
      const w=clamp(u*1.28);
      return lerp(base,target,w*w*w*(10-15*w+6*w*w))
   })
 }
 const optic18=[286+58/60,286+59/60,287,287+1/60,287+2/60,287.45].map(t=>[t,...railPose(t)]);
 report.camera.roomJoin=optic18;
 function lens(t,deck){
   window.opticalDive=false;window.departFraction=0;window.diveSun=0;
   window.flightTime=window.keelTime=window.returnElapsed=window.outbound=null;
   window.cleanFeed=true;cameraView=3;ocean.campus(deck?0:null);film=deck?6:22;lightMode=deck?2:1;
   if(deck){
     window.answerBoard14?.(clamp((realClock14-290)/10));
     window.flightTime=32*(1-E(realClock14,282,286));
     window.outbound=1;
   }
   window.departTime=deck?realClock14-256:null;
   window.movieCamera=(cam,sy,r,u,v)=>{
     let lens;
     if(deck){
       const p=clamp((t-239)/61),q=E(t,269,300),a=1.88-2.12*p,rad=153+148*p+154*q;
       const [dx,dz]=drift16((t-241)/41);
       cam.position.set(u+rad*sin(a)+3.3*dx,9+24*p+77*q,v+rad*cos(a)+5.2*dz);cam.lookAt(u-28*sin(6*p),14+22*q,v);lens=lerp(lens27,1.16,drop14((t-241)/41))-.09*q;
       if(realClock14>=269){
         const w=E(realClock14,269,272.5);
         const [x,y,z,yaw,pitch,ratio,roll]=railPose(realClock14);
         const before=cam.quaternion.clone();
         cam.position.set(lerp(cam.position.x,x,w),lerp(cam.position.y,y,w),lerp(cam.position.z,z,w));
         cam.lookAt(cam.position.x+cos(yaw),cam.position.y+Math.tan(pitch),cam.position.z+sin(yaw));cam.rotateZ(roll);
         cam.quaternion.slerp(before,1-w);lens=lerp(lens,ratio,w)
       }
     }else{
       const [,x,y,z,tx,ty,tz,f]=fly(t);cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);lens=f
     }
     cam.fov=2*Math.atan(1/(2*r*lens))*180/PI
   };
   ocean.paint(...oceanArgs,realClock14,!deck,deck);c.drawImage($('gl'),0,0,W,H)
 }
 const split18=echoContributions18(matrix[0]);
 const mid18=[96,128,160].map(i=>[i/16+494,split18.a[i],split18.b[i],split18.total[i]]);
 if(!split18.total.every((v,i)=>abs(v-matrix[0].score[7904+i])<1e-10)||abs(mid18[1][3]-.6930758161)>1e-8)throw Error('分路相关复核失败');
 report.checks.sum18=mid18;
 const compare=studyPolicies().groups,swath=document.createElement('canvas');
 if(compare[5].hits!==45||compare[5].bg!==25||compare[5].fp!==25)throw Error('门限对照未通过');
 report.checks.threshold=compare.slice(3,6).map(a=>[a.hits,a.fp,a.bg]);
 swath.width=32;swath.height=540;
 const gx=swath.getContext('2d'),img=gx.createImageData(32,540);
 for(let j=0;j<32;j++)for(let y=0;y<540;y++){
   let pk=-190;
   for(let k=0;k<16;k++)pk=Math.max(pk,first[j].curve[Math.round((30+y/2)/dr)-1+k]);
   const z=clamp((pk+135)/61);
   img.data.set([12+239*z**3,26+210*z,53+151*sin(PI*z*.82),255],4*(32*y+j))
 }
 gx.putImageData(img,0,0);
 // Decode the captured state for this master frame.
 const recorded=footage;
 async function loadInput(t){
   
   const j=Math.max(0,recorded.findLastIndex(d=>t+1e-6>=d.t));
   const needed=[j];
   for(const [k,e] of recorded.entries())if(e.frame&&!needed.includes(k)){e.frame.close();delete e.frame}
   for(const i of needed)if(!recorded[i].frame){
     const image=new Image();image.src=await readTake(i);await image.decode();
     if(image.naturalWidth!==width||image.naturalHeight!==height)throw Error('实操画幅错误');
     recorded[i].frame=await createImageBitmap(image)
   }
 }
 report.inputs=recorded.map(({t,sel,action})=>[t,sel,action]);
 const studyShort=studyWrap(504,[8192]).cases[0];
 const mid=studyWrap(510,[8192,8216,8233,8266,8304]).cases;
 let spectrumY,s16;
 echoDual(12,4,(re,im)=>{s16=[re.slice(),im.slice()];spectrumY=re.map((v,k)=>Math.hypot(v,im[k]))});
 // Re-synthesise actual conjugate pairs near the passband. The final
 // residual includes every other bin of the full inverse transform.
 const bands16=[0,2,5,12,24,48,96,176,292,512];
 const synth16=bands16.map(()=>new Float64Array(291));
 const N16=dual.nfft;
 for(let k=2045-512;k<=2045+512;k++){
   const b=bands16.findIndex(h=>abs(k-2045)<=h);
   for(let i=0;i<=290;i++){
     const a=T*k*(7960+i)/N16;
     synth16[b][i]+=2*(s16[0][k]*cos(a)-s16[1][k]*sin(a))/N16
   }
 }
 for(let j=1;j<synth16.length;j++)for(let i=0;i<=290;i++)synth16[j][i]+=synth16[j-1][i];
 report.checks.partialInverse=synth16.map(y=>Math.max(...y));
 synth16.push(dual.freq.slice(7960,8251));
 const yMax=Math.max(...spectrumY),decomposed=split12Data().sets;
 report.checks.decomposed=decomposed.map(o=>o.test.peaks);
 if(JSON.stringify(report.checks.decomposed)!=='[[500,510],[500],[0.5,500,510],[0.5,500]]')throw Error('尾段对照不符');
 function dftBin(k){
   const z=-T*k/dual.nfft;
   let a=0,b=0,h=0,j=0;
   tx.forEach((v,n)=>{a+=v*cos(z*n);b+=v*sin(z*n)});
   for(const d of [500,504]){const amp=.95/(1+d/520);h+=amp*cos(z*d*16);j+=amp*sin(z*d*16)}
   const p=a*h-b*j,q=a*j+b*h;
   if(Number.isInteger(k)&&abs(Math.hypot(p,q)-spectrumY[k])>1e-7)throw Error('频域乘积不符');
   return [[a,b],[h,j],[p,q]]
 }
 report.checks.at1500=dftBin(2048);report.checks.bin2045=dftBin(2045);
 const fp=compare[5].list.flatMap((r,k)=>r.fpAt.map(d=>[k,d]));
 if(fp.length!==25||fp.some(([k,d])=>!compare[5].list[k].blankAt.includes(d))||mid[3].test.peaks.join()!=='500,510')throw Error('误报或补零对照异常');
 report.checks.falsePositions=fp;report.checks.paddedPeaks=mid.map(v=>v.test.peaks);report.checks.moved=echoEnergy(slices[4]);
 // Signal beside the 120.25 m marker is the actual matched-filter
 // response of Cargo41, not the raw audio waveform.
 const cargo=fp[0][0], bg18=new Float64Array(N);
 correlate(records[cargo],tx,bg18,energy(tx));
 const shots18=compare.map(r=>bg18.map((x,i)=>r.sigma*x+quiet.score[i]));
 const dry18=bg18.map(x=>x*.70),ship18=compare[5].list.slice(cargo,cargo+6);
 const nHit18=ship18.reduce((a,b)=>a+b.hit,0),nFp18=ship18.reduce((a,b)=>a+b.fp,0);
 report.checks.cargo18=[cargo,fp[0][1],shots18[5][1924],dry18[1924],nHit18,nFp18];
 if(nHit18!==12||nFp18!==25||fp[0][1]!==120.25||dry18[1924]<.3553)throw Error('留出信号不符');
 function field(t,a){
   // Scatter in camera coordinates in a moving column of water. Three
   // depth ranges drift at different speeds; leave room around the signal.
   const clock=realClock14;
   const chart=E(t,58,66)*(1-E(t,239,241.5));
   alpha(a,()=>{
     wash('#001823c6');
     const gx=lerp(1580,392,.5+.5*sin(clock*.126)),gy=200+96*cos(clock*.23);
     mist(gx,gy-150,1080,'#136e7e',.62);
     mist(215+310*cos(clock*.2),936,984,'#06746e',.2);
   });
   alpha(chart,()=>{
     const side=cos(.084*clock);
     const sx=960+1150*side,sy=-450;
     c.save();c.globalCompositeOperation='lighter';
     for(let j=0;j<24;j++){
       const x=sx-1180*side+(j/23-.5)*1960+240*sin(j*23.05+clock*.15),d=24+114*rand(j+570);
       const g=c.createLinearGradient(0,0,0,H);
       g.addColorStop(0,'#3cdadf');g.addColorStop(.55,'#23758955');g.addColorStop(1,'#19668000');
       alpha((.009+.016*rand(j+811))*(.67+.33*cos(clock*.54+j)),()=>{
          c.fillStyle=g;c.beginPath();c.moveTo(sx+18*j,sy);c.lineTo(x-d,H);c.lineTo(x+d,H);c.closePath();c.fill()
       })
     }
     c.restore();
     for(let j=0;j<336;j++){
       const u=frac(rand(j)+.016*clock),p=1/(1.12-u);
       const x=960+(rand(502+j)-.5)*1140*p+61*sin(clock*.14+j);
       const y=526+(rand(999+j)-.53)*780*p+48*cos(clock*.23+j);
       if(x<-15||x>1935||y<-15||y>1095)continue;
       c.fillStyle=j%6?'#aee9ff29':'#baffed4a';c.fillRect(x,y,.76*p,.66*p)
     }
   })
 }
 // A narrow beam turns into the same sampled wave. Recede the background
 // when two plots align, and return to the objects between measurements.
 function acoustic16(arr,left,right,x,y,wide,amp,phase,col){
    const samples=right-left;
    const xy=i=>[x+wide*i/samples,y-amp*arr[left+i]];
    for(let j=12;j>=1;j--){
     const u=j/12,dx=-122*u*cos(phase),dy=99*u;
     alpha(.085*(1-u*.85),()=>draw(samples,(_,i)=>{
       const [px,py]=xy(i);return [px+dx+(.5-i/samples)*112*u,py+dy+(y-py)*u*.58]
     },col,1.7));
    }
    for(let i=0;i<samples;i+=4){
      const [px,py]=xy(i);
      rule(px,py,px-122*cos(phase)+(.5-i/samples)*112,py+99+(y-py)*.58,col+'24',1.26)
    }
 }
 // Hermite interpolation of the 27 positions sampled in LibTV. Values
 // refer to a blocking stage, so only their shape is used in the model.
 const board=previs.samples;
 if(board.length!==27||previs.lensMM!==27)throw Error('预演采样不全');
 function path16(u,col){
    const x=board.at(-1)[0]*clamp(u);
    const j=Math.max(1,board.findIndex(p=>p[0]>=x));
    const at=i=>board[Math.max(0,Math.min(i,board.length-1))];
    const m=i=>(at(i+1)[col]-at(i-1)[col])/(at(i+1)[0]-at(i-1)[0]);
    const a=at(j-1),b=at(j),dt=b[0]-a[0],v=(x-a[0])/dt;
    return lerp(a[col],b[col],v*v*(3-2*v))+dt*v*(1-v)*((1-v)*m(j-1)-v*m(j))
 }
 const drop14=u=>clamp((board[0][2]-path16(u,2))/(board[0][2]-board.at(-1)[2]));
 function drift16(u){
   const p=clamp(u),edge=sin(PI*p)**2;
   return [edge*path16(p,1),edge*(path16(p,3)-lerp(-2.08,2.801,p)),edge*(path16(p,6)-lerp(-180,0,p))*PI/180]
 }
 function onboard14(sec){
   // Integral of a smooth velocity ramp. At 9 s and 17 s the camera
   // hits Blender's waterline (sample 1020) and first target exactly.
   const a=sec-32;
   if(a<=9){
     const d=2,u=Math.min(1,a/d),bump=a<d?d*u*u*u*(1-.5*u):a-d*.5;
     const p=a/9;
     return a+bump+.86*(drop14(p)-p)*sin(PI*p)**2
   }
   const b=a-9;
   return 17+2*b+2*E(b,0,8)
 }
 report.camera.reference=board;
 report.camera.libTV16={...previs,uses:['下降速度','横移与纵深','返航弧线与焦距','跟船横滚','Cargo41 定位推近','NOAA 第八、九次发射追踪']};
 // Use a 27 mm horizontal reference in the return orbit. Blend out to
 // a longer lens as the deck fills the centre of the frame.
 const lens27=report.camera.libTV16.lensMM/36;
 let realClock14=0;
 // Real cursor sample at each input event, held until the next event.
 // Continuous crop and a matched cursor wipe, never two pages superimposed.
 async function operate14(sec){
   const second=sec>=211,st=second?211:98,dt=sec-st;
   await loadInput(sec);
   const j=Math.max(0,recorded.findLastIndex(d=>sec+1e-6>=d.t)),a=recorded[j],b=recorded[j+1]||a;
   const q=clamp(1-(b.t-sec)/Math.max(.04,Math.min(b.t-a.t,.98)));
   const u=b.action==='open'?0:a.action==='drag'&&b.action==='drag'?q:q*q*(3-2*q);
   const px=lerp(a.x,b.x,u),py=lerp(a.y,b.y,u)-.048*sin(PI*u)*Math.min(1,abs(a.y-b.y)*3);
   const push=second?E(dt,.16,2.5):E(dt,.3,3.1);
   const easing=sin(PI*dt/(second?17:16))**2;
   const zoom=1+easing*(second?.021:.019)*(.82+.18*push)*Math.min(1,Math.abs(sec-(second?221:107.5))**2);
   const x=W*(1-zoom)*(second?.546:.51),y=H*(1-zoom)*(second?.42:.45);
   c.save();c.translate(x,y);c.scale(zoom,zoom);c.drawImage(a.frame,0,0,W,H);
   const xp=px*W,yp=py*H,age=sec-a.t;
   if(a.action==='click'&&age<.74)alpha((1-age/.74)**1.65,()=>point(xp,yp,13+84*age,mint,false));
   mist(xp,yp,67,mint,.34);
   c.save();c.translate(xp,yp);c.beginPath();c.moveTo(0,0);
   for(let [dx,dy] of [[3,32],[10,25],[17,38],[23,35],[16,21],[27,21]])c.lineTo(dx,dy);
   c.closePath();c.strokeStyle='#001327';c.lineWidth=3;c.stroke();c.fillStyle=white;c.fill();c.restore();c.restore();
   alpha(.71,()=>wash(haze));
 }
 // Preserve a single wavefront while passing into the actual interactive chart.
 // The aperture opens around the quantity being measured. At no time are two
 // independent plots blended, including on frame 5880, 6840, 12660 or 13680.
 function iris15(p,centre,tilt){
   c.beginPath();
   for(let j=0;j<=1;j++)for(let k=0;k<=120;k++){
      const x=(j?120-k:k)*16,offset=x/W-.52;
      const y=centre+(j?1:-1)*801*p+sin(PI*p)*(tilt*offset+14*sin(12*offset));
      c.lineTo(x,y)
   }
   c.closePath();c.clip()
 }

 async function scene(f){
   const sec=f/fps;realClock14=sec;
   const i=warp.findIndex(k=>k[1]>=f/fps),[s0,t0]=warp[Math.max(0,i-1)],[s1,t1]=warp[Math.max(1,i)];
   const f1=E(sec,98-1/fps,98.63)*(1-E(sec,113.46,114)),f2=E(sec,211-1/fps,211.62)*(1-E(sec,227.51,228)),mix=Math.max(f1,f2);
   const t=sec>=275?282+(sec-275)*.72:s0+(s1-s0)*(sec-t0)/(t1-t0),B=(a,b,d=1.16)=>E(t,a,a+d)*(1-E(t,b-d,b)),L=(a,b,fn,d)=>alpha(B(a,b,d),fn);
   const U=(a,b)=>E(t,a,b),soft=(a,b)=>E(t,a,b,'soft');
   const label=(a,x,y,v,s=48,col=white,align='center')=>spell(t,a,x,y,v,s,col,align);
   const pulse=(x,y,col,u,size=250)=>{
      for(let k=0;k<3;k++){
        const p=frac(u+k/3);alpha((1-p)**2*.9,()=>point(x,y,size*p+5,col,false))
      }spark(x,y,col,6)
   };
   if(mix>=1){ /* actual instrument fills the lens */ }else if(t<32){
     take(f);wash(vignette);
     // Exposure recovery as the jamb leaves the field of view.
     const exit=B(6.16,7.98,.87);
     alpha(.136*exit,()=>wash('#fff8df'));mist(1350-194*exit,258,865,'#ffe5ac',exit*.21);
     function place(a,b,text,sub){
       L(a,b,()=>{const x=126+9*(t-a), y=a>21?241:168;c.shadowColor='#000a18';c.shadowBlur=14;callout(x,y,text,51,white,'left');callout(x+1,y+54,sub,30,white,'left')},.92)
     }
     L(3.8,6.39,()=>callout(143,827,'西海岸校区    综合体南楼 · 示意',37,glass,'left'),.68);
     place(16.45,20.50,'中国海洋大学    东门','青岛     海军路');
     place(21.88,24.84,'东方红3','深远海科考实习船     船位示意')
   }else if(t<55){
     const v=onboard14(sec);
     window.opticalDive=true;window.flightTime=null;window.departTime=v<26?lerp(sec-32,-35.25/12.34,E(v,18,24.2)):null;window.diveSun=1;window.departFraction=0;
     window.outbound=v<17.6?v:null;ocean.campus(window.outbound==null?null:1);background(v,0);wash(vignette);
     // The crest breaks into rising bubbles as the eye dives. Keep the
     // underwater glow alive while the lens adapts below the keel.
     if(sec>40.7&&sec<44.1){
       const u=E(sec,40.7,41.07)*(1-E(sec,41.19,43.74)),a=sec-41;
       mist(1220-223*a,27,1540,'#79d5cf',.34*u);
       alpha(E(sec,40.94,41.17)*(1-E(sec,42.55,44.1)),()=>{
         const [x,y]=ocean.keelPoint(),align=E(sec,41.9,43.5);
         for(let i=0;i<134;i++){
           const depth=rand(i+78),q=frac(rand(18+i)-a*(.18+.38*depth));
           const r=1+7*depth**3,px=lerp(1117+843*(rand(i+620)-.5)+318*(q-.5),clamp(x)*W,.49*align)+37*sin(i+2.5*a),py=q*1290-98;
           alpha(4*q*(1-q),()=>{point(px,py,r,'#bbfbff62',false);point(px-r*.36,py-r*.32,.3*r,'#ffffffa4')})
         }
       })
     }
     L(36.33,41.83,()=>{
       const x=135-27*U(34,42);
       [...'深海回响'].forEach((a,i)=>label(36.33+i*.11,x+i*(139+2.45*(t-34)),779,a,130,white,'left'));
       label(37.08,x+3,853,'基于信号时延与卷积的水下目标探测仿真系统',38,glass,'left')
     })
   }else{
     const depth=Math.max(B(58,69,3)*.68,B(77,88,2)*.8,B(68,92,5),B(103,126,4),B(144,179,5),B(177,222,5),B(229,250,3),B(250,254,1.1));
     // Lift through the sonar trace. Maintain the horizon from NOAA to dusk.
     const orbit=t>=241&&t<255?241+41*(t-241)/13:t;
     lens(orbit,t>=241);
     if(t>=239.9&&t<=242.1){
       const up=B(239.9,242.1,1.1);
       alpha(up,()=>wash('#0a3043'));
       for(let k=0;k<17;k++){
         const d=(t-239.9)*.8+.15*k,b=frac(d),xx=rand(k+500)*W;
         alpha(up*4*b*(1-b),()=>mist(xx,(1-b)*H,21+86*rand(k),'#9fe2df',.18))
       }
     }
     wash(t<240?'#00132034':'#03152230');
     const detail16=.74*Math.max(B(67,80,3),B(102,126,2.4),B(141,165,2),B(171,193,3),B(196,221,3),B(228,240,2));
     field(t,Math.max(.095*B(59,242,6),depth*(t<239?.51:.52),detail16*.925));wash(vignette);
     // Measure slant range. The two bearings differ. Never depict two targets 4 m apart.
     L(54.2,59.56,()=>{
       const p=U(55.88,58.24),fold=U(57.86,58.72);
       const lift=U(55.18,57.62),sy=oceanArgs[2]*.61/(500*oceanArgs[1]/1280);
       const src=[258+54*lift,554],ends=targets.slice(0,2).map(({d,a},j)=>{
         const [u,v]=ocean.projectWorld(d*cos(a),-d*sin(a)*sy,0);
         const x=W*clamp(u),y=H*clamp(v),col=j?gold:mint;
         alpha(1-U(56.73,58.8),()=>{
           pulse(x,y,col,t*.53,89);
           rule(x,y,lerp(x,j?1482:1398,lift),lerp(y,j?731:305,lift),col+'ad',2,[6,9])
         });
         return [lerp(x,j?1482:1398,lift),lerp(y,j?731:305,lift)]
       });
       pulse(...src,white,t*.46,353);
       label(55.17,312,465,'12 ms',62);
       for(let j=0;j<2;j++){
         const col=j?gold:mint,delay=j?504:500,n=ends[j];
         const at=v=>[lerp(src[0],n[0],v),lerp(src[1],n[1],v)+sin(PI*v)*38*(j?1:-1)];
         const path=v=>{const [a,b]=at(v);return [lerp(a,260+(j?829:614)*v,fold),lerp(b,620,fold)]};
         stroke(135,v=>path(v*p),col,3.2);
         spark(...path(p),col);alpha(U(56.89,58.35),()=>{const [x,y]=path(1);callout(x,y-(j?lerp(-78,104,fold):56),delay+' m',54,col)});
       }
       alpha(U(58.57,58.89),()=>{
         rule(874,684,1089,684,white,2.6);for(let a of [874,1089])rule(a,668,a,700,white,2);
         callout(981,764,'5.33 ms',57,gold)
       })
     });
     // Correlation is linear. Draw each term at its own measured height.
     // Stack B on A, aligned by integer lag. The two coloured stems meet
     // the white curve precisely at k=8032, without smoothing the peaks.
     L(58.87,65.46,()=>{
       const x=960+24*sin(sec*.68),join=E(sec,54.52,56.89),finish=E(sec,56.85,57.84);
       const pitch=7.62+1.28*finish,base=523+42*join,amp=234+105*join;
       const X=i=>x+(i-128)*pitch;
       const shade=E(sec,53.2,54.26)*(1-E(sec,59.1,60));
       alpha(.55*shade,()=>wash('#011627'));
       const A=split18.a,B=split18.b,R=split18.total,lo=128;
       const Y=base-198*(1-join),Z=base+186*(1-join);
       const cursor=E(sec,53.38,54.35);
       const lead=[E(sec,53.13,54.29),E(sec,53.38,54.56)];
       rule(x,238,x,782,glass+'9a',2,[6,8]);
       for(const [j,a,y,col] of [[0,A,Y,mint],[1,B,Z,gold]]){
         const n=Math.floor(lead[j]*256);
         rule(0,y,W,y,grid,1.8);
         if(n)alpha(1-.88*finish,()=>draw(n,(_,i)=>[X(i),y-amp*(a[i]+(j?join*A[i]:0))],col,3));
         const y1=y-(j?amp*join*A[128]:0),y2=y1-amp*a[128];
         alpha(cursor,()=>{rule(x,y1,x,y2,col,8);spark(x,y2,col,7)});
         alpha((1-join)*lead[j],()=>callout(180,y-105,j?'B    504 m':'A    500 m',42,col,'left'));
       }
       alpha(finish,()=>{
          emit(R,0,256,X(0),base,pitch*256,amp,white,1,0,3.3);
          for(const i of [96,128,160]){
            const yy=base-amp*R[i],col=i===128?rose:glass;
            if(i!==128)rule(X(i),yy+5,X(i),base+144,col+'9b',1.6,[6,5]);
            spark(X(i),yy,col,6);callout(X(i),yy-47,R[i].toFixed(4),i===128?55:41,col);
            callout(X(i),854,494+i/16+' m',i===128?67:45,col);
          }
          point(x,base-amp*R[128],23+9*sin(sec*3),rose,false)
       });
       const l=lerp(622,479,join),r=lerp(1298,922,join);
       alpha(cursor,()=>{
         callout(l,145,'0.347216',65,mint);callout(r,145,'0.345860',65,gold);
         callout((l+r)/2,145,'+',54,white);
         alpha(E(join,.77,1),()=>{callout(1142,145,'=',57);callout(1389,145,'0.693076',68,rose)});
         alpha(1-E(join,.7,.97),()=>callout(x,871,'502 m     ·     k = 8032',50,white))
       })
     },.49);
     // A moving pair of acoustic paths turns into delayed copies and a scanned correlation.
     L(65.05,90.08,()=>{
       const split=U(67.4,72.5),join=U(74,79.72),seek=433/1624*U(81,83.7)+762/1624*U(84.23,87.5)+0,dx=42*sin(.31*t);
       const y=561+17*cos(t*.47),x0=317+dx,X=[x0+255*split,x0+1017*split];
       const span=286-74*join,top=y-135*(1-join)-76*join;
       rule(0,top,W,top,grid,2);rule(0,y+135*(1-join)-76*join,W,y+135*(1-join)-76*join,grid,2);
       [[mint,350,.95/(1+350/520)],[gold,720,.95/(1+720/520)]].forEach(([col,d,gain],j)=>{
         const x=X[j],yc=y+(2*j-1)*135*(1-join)-76*join;
         emit(tx,0,143,x-span/2,yc,span,131*lerp(1,gain,split),col,soft(65.5,67.32));
         alpha(U(69.72+j,72.6+j),()=>{
           rule(x,334,x,788,col+'66',1.6,[6,9]);spark(x,yc,col,5);
           callout(x,834,j?'960 ms':'466.67 ms',40,col);callout(x,311,d+' m',44,col)
         });
         alpha(B(67.3,79.6,2.2),()=>{
           const lead=E(t,68.6+j,71.8+j);
           const xa=188+dx,ya=508;
           const beam=u=>[xa+(x-xa)*u,ya+(yc-ya)*u+(j?1:-1)*110*sin(PI*u)];
           draw(72,u=>beam(u*lead),col+'82',2.4);
           // The emitted pulse itself travels along each path. The envelope
           // contracts by that path's attenuation as it becomes a delayed copy.
           const [bx,by]=beam(lead);
           alpha(sin(PI*lead),()=>{
             const ds=beam(clamp(lead+.004));
             c.save();c.translate(bx,by);c.rotate(Math.atan2(ds[1]-by,ds[0]-bx));
             emit(tx,0,143,-94,0,188,85*lerp(1,gain,lead),col,1,0,2.2);c.restore()
           });
           spark(bx,by,col,6);
           if(j===0)pulse(xa,ya,white,t*.58,74)
         });
         const scan=139+1624*seek+dx;
         alpha(U(81,81.5),()=>{
           const q=clamp(.5+(scan-x)*143/(256*span));
           emit(quiet.score,16*d-128,16*d+128,x-170,690,340,210,col,q);
           if(q>.5)pulse(x,690-210*gain,col,t*.55,135)
         })
       });
       alpha(1-U(78.37,80.87),()=>{
         const q=U(73.48,75.54);
         const first=U(65.19,67.41);
         alpha(soft(70.3,72.26),()=>callout(430,177,'y(t)  =  x(t) ∗ h(t)',58));
         alpha(1-U(72.05,73.04),()=>{
           label(67,811,177,'h(t) =',45,glass);
           for(let j=0;j<2;j++){
             const d=j?gold:mint,v=j?'₂':'₁',at=1090+429*j;
             label(67.17+j*.56,at,177,(j?'+  ':'')+'a'+v+' δ(t − τ'+v+')',56,d);
             const xp=X[j],yc=y+(2*j-1)*135;
             alpha(first*(1-U(70.2,72.3)),()=>arrow(xp,yc,xp,yc-110*split,d,3,14))
           }
         });
         alpha(q,()=>{
           for(let j=0;j<2;j++){
             const x=lerp(X[j],1015+479*j,q),v=j?'₂':'₁';
             callout(x,lerp(240,177,q),(j?'+':'=')+'  a'+v+' x(t − τ'+v+')',62,j?gold:mint)
           }
         });
         for(let j=0;j<2;j++)alpha(split*(1-U(72.51,73.44)),()=>{
           const x=X[j],c0=j?gold:mint;
           stroke(46,u=>[lerp(j?1512:1064,x,u),218+109*u+143*sin(PI*u)],c0+'83',1.7)
         })
       });
       alpha(U(79.9,81.3)*(1-U(89,89.88)),()=>{
         const x=139+1624*seek+dx;
         emit(tx,0,143,x-span/2,top,span,130,white,1,0,2.1);
         rule(x,344,x,751,white,1.9);spark(x,top,white);
         // The tinted stems are the actual template products at the current integer lag.
         for(let j=0;j<2;j++){
           const n0=j?11520:5600,dn=Math.round((x-X[j])*143/span);
           if(abs(dn)>143)continue;
           let dot=0;
           for(let i=0;i<144;i++){
             const u=x+(i/143-.5)*span,v=tx[i]*quiet.rx[n0+dn+i];dot+=v;
             rule(u,593,u,593-v*112,v<0?rose:mint,1.35)
           }
           alpha(1-E(abs(dn),75,141),()=>callout(959,852,'r['+(n0+dn)+']    '+(dot/energy(tx)).toFixed(3),42,white))
         }
         label(80.22,964,171,'r[k]  =  Σ y[n + k] x[n]  /  Σ x²[n]',60);
         label(81.1,178,425,'回波',34,glass);label(82.46,178,696,'相关',34,glass)
       })
     });
     L(89.46,100.53,()=>{
       const x=247+22*sin(.29*t),y=566+60*cos(.4*t),w=1394;
       const a=U(90,92.8),b=U(92.8,95.16),fold=U(95.2,97.46);
       const path=u=>[x+w*u,y-116*sin(PI*u)],back=u=>[x+w*(1-u),y+116*sin(PI*u)*(1-2*fold)];
       stroke(98,u=>path(u*a),gold,4);stroke(98,u=>back(u*b),mint,3);
       pulse(...(t<92.8?path(a):back(b)),white,t*.55,180);
       alpha(U(90.1,91.55),()=>{
          const s=fold,arcPath=u=>[x+w*u,y-116*sin(PI*u)];
          for(let i=0;i<98;i+=2){
             const v=i/98;
             if(v>a)continue;
             const [px,py]=arcPath(v);
             rule(px,py,px,py+38*sin(PI*v)*(1-s),gold+'54',1.3)
          }
          // Packet labels travel with the two calibrated legs and meet at the fold.
          alpha(U(91.51,92.61)*(1-U(96.21,97.24)),()=>{
             const d=path(.5);callout(d[0],d[1]-48,'720 m',39,gold);
             const ret=back(.5);
             alpha(U(94.36,94.88)*(1-U(95.38,96.01)),()=>callout(ret[0],ret[1]+63,'720 m',39,mint))
          });
          const r=clamp(1-abs(t-92.8)*.95);
          mist(x+w,y,72+116*r,gold,.49*r)
       });
       label(90,x,y+95,'船',40);label(91,x+w,y+95,'B',51,gold);
       // Never join seconds and metres on the same equality chain.
       const a1=U(92.13,93.55),a2=U(95.14,96.76);
       const q=U(89.63,90.63),xp=lerp(1390,1008,a1),yp=204+132*sin(PI*a1);
       alpha(1-E(a1,0,.4),()=>{
         callout(lerp(960,625,q),lerp(840,204,q),'11520',76,gold);
         alpha(q,()=>{
           callout(417,204,'τ   =',62);
           callout(1004,204,'/    (12000 Hz)    =',61)
         })
       });
       alpha(U(90.75,91.6)*(1-E(a2,0,.40)),()=>callout(xp,yp,'0.96 s',72,gold));
       alpha(E(a1,.45,.97)*(1-E(a2,0,.40)),()=>{
         callout(lerp(420,555,a1),204,'2R   =   1500 m/s   ×',59);
         callout(1198,204,'=',62);
         callout(lerp(x+w,x,b),y+212,'返程',41,mint)
       });
       const ax=lerp(1396,1093,a2),ay=204+62*sin(PI*a2);
       alpha(U(93.5,94.26),()=>callout(ax,ay,'1440 m',71,gold));
       alpha(E(a2,.55,.99),()=>{
         callout(661,204,'R   =   c τ / 2   =',63);
         callout(1306,204,'/ 2',62);
         const q=U(96.53,97.9),mid=x+w/2;
         rule(x,y+148,lerp(x,x+w,q),y+148,gold,2.6);
         for(let i of [x,x+w])rule(i,y+132,i,y+165,gold,2.4);
         alpha(q,()=>callout(mid,y+249,'720 m',91,gold))
       })
     });
     // One axis stays in view for all four detector settings. Re-rank the exact same candidates.
     L(99.3,140.38,()=>{
       const match=E(sec,97.05,98.78)*(1-E(sec,113.41,114.88));
       const zoom=lerp(4.12+1.58*U(100,106)-1.13*U(114,120)+2.27*U(128,138),6.10,match);
       const x=lerp(960+86*sin(.36*t)*(1-U(100,104)),1000,match),y=lerp(491+15*cos(t*.39),470,match),X=i=>x+zoom*(i-8032);
       // Absolute master time is shared by the return URL and the film.
       const short=sec>=126.50,guard=sec>=131.20?3.28:sec>=124?9.84:sec>=121.5?4:sec>=119?3.99:sec>=110.5?3.28:9.84;
       const m=matrix[short?1:0],r=frozenPeaks(m,guard),h0=r.candidates[0],w=12*guard*zoom;
       const amp=lerp(short?370:283,221,match);
       const near=i=>!r.fpAt.includes(i/16);
       c.save();const roll=.036*sin(.28*t)*(1-U(109,115))*(1-match);c.translate(x,y);c.rotate(roll);c.translate(-x,-y);
       for(let j=-15;j<16;j++){
         const xp=X(8032+j*16);
         rule(xp,y+200,xp,y+(j%2?211:224),glass+'83',1.7);
         if(!(j%2)&&xp>60&&xp<W-60)callout(xp,y+262,502+j,33,[2,-2].includes(j)?white:dim);
         if(abs(j)===2)rule(xp,265,xp,y+190,glass+'96',1.6,[7,8])
       }
       const reveal=Math.max(match,U(119.35,121.46));
       for(const n of [8000,8064])alpha(reveal,()=>{
         c.fillStyle='#68f4d117';c.fillRect(X(n-16),258,32*zoom,y-60);
         for(const i of [n-16,n+16])rule(X(i),257,X(i),y+195,mint+'70',1.5,[4,6])
       });
       rule(0,y,W,y,grid,1.5);
       const show=U(106.53,110.8)*(1-E(sec,96.8,98.32)),rad=w*show;
       alpha(.93*show,()=>{
         c.fillStyle='#ffb97923';c.fillRect(X(h0)-rad,263,rad*2,y-70);
         for(const sign of [-1,1])rule(X(h0)+sign*rad,263,X(h0)+sign*rad,y+193,gold,2);
         rule(X(h0),263,X(h0)+rad,263,gold,2.6)
       });
       alpha((1-match)*B(99.42,107.3,1.4),()=>acoustic16(m.score,7904,8160,X(7904),y,256*zoom,amp,t*.49,mint));
       emit(m.score,7780,8284,X(7780),y,504*zoom,amp,mint,soft(99.45,102.2));
       const check=U(119.3,122.2);
       for(let i of m.candidates)alpha(U(101.7,104.2),()=>{
          const keep=r.peaks.includes(i/16),u=keep?1:1-U(106,108)*.56;
          const a=X(i),b=y-amp*m.score[i];
          const col=keep?(!check?white:near(i)?mint:rose):gold;
          alpha(u,()=>point(a,b,6,col,false));
          if(keep)alpha(U(103.6,106),()=>{
             spark(a,b,col,7);
             if(!check||short||i===h0)pulse(a,b,col,t*.52,61);
             if(check)alpha(check,()=>{rule(a,b-10,a,255,col+'72',1.7);callout(a,241,i/16+' m',34,col)})
          })
       });
       c.restore();
       label(99.43,136,139,'脉宽    '+m.width+' ms',47,white,'left');
       label(102.64,1780,139,'筛峰间隔    '+guard.toFixed(2)+' ms',47,gold,'right');
       alpha((1-check)*(1-U(106.8,108.14)),()=>label(102.3,960,852,m.candidates.length+' 个候选峰',47,glass));
       alpha(B(107.32,114.04,.72),()=>{
         const alternate=studyRanked(r.candidates,[500,504],12*guard,4.5);
         const px=X(8032);
         for(const [sign,delta,col] of [[-1,1,mint],[1,4.5,gold]]){
           const x0=px+sign*395;
           rule(x0-16*zoom*delta*.77,776,x0+16*zoom*delta*.77,776,col,4);
           callout(x0,854,(delta===1?'课堂':'研究')+'  ±'+delta+' m     命中 '+(delta===1?r.hit:alternate.hit)+'/2',46,col)
         }
         callout(px,238,'502 m',54,white)
       });
       alpha(check,()=>{
          const sweep=E(sec,115.2,116.1)*(1-E(sec,118.46,119));
          const edge=sec>=119&&sec<124;
          if(edge){
            for(const sign of [-1,1]){
              const a=X(8032),b=X(8032+48*sign),col=sec<121.50?mint:rose;
              rule(a,y+152,b,y+152,col,2.7);
              for(const xp of [a,b])rule(xp,y+137,xp,y+166,col,3);
              if(sec>=121.5){rule(b-9,y+141,b+9,y+162,rose,3);rule(b+9,y+141,b-9,y+162,rose,3)}
            }
            callout(960,858,'48 / 12000 s   =   4 ms     '+(sec<121.5?'>   3.99 ms':'=   4.00 ms')+'       命中  '+r.hit+' / 2',49,sec<121.5?mint:rose)
          }
          alpha(edge?0:1-sweep,()=>callout(960,862,r.peaks.length+' 峰       命中 '+r.hit+'       误报 '+r.fp,48,white));
          alpha(sweep,()=>{
            const u=E(sec,115.7,117.65),n=Math.round(700*u);
            for(let j=0;j<=n;j++){
               const x1=332+j*1.8,hit=odds16[j][4];
               rule(x1,808,x1,808-odds16[j][5]*10,hit?gold+'b5':rose+'ab',2.5)
            }
            spark(332+n*1.8,808,white,4.5);
            callout(960,879,'3 至 10 ms    ·    '+(n+1)+' 档     双中且无误报   '+nPure16,46,white)
          });
          callout(960,139,'容差   ±1 m',40,mint);
          if(!short&&!edge&&sweep===0&&sec<115.3)alpha(B(122.14,127.40),()=>{
             const px=X(8032),py=y-amp*m.score[8032];
             point(px,py,16+6*cos(t*4),rose,false);
             for(const sign of [-1,1])arrow(px,687,px+sign*32*zoom,687,rose,2.3,12);
             const x1=px+452;
             rule(px+32*zoom,687,x1-112,641,rose,1.8);
             callout(x1,647,'各差 2 m',36,white)
          })
       });
       alpha(.4*B(129.1,129.9,.4),()=>mist(X(8000),443,783,glass,.8))
     });
     // Propagation delay and a polarity reversal are two distinct physical operations.
     L(139.16,168.69,()=>{
       const yaw=U(139,144),travel=U(142,148.72),reset=U(152,155.72);
       const j=Math.round(travel*(1-reset)*4),flip=t>=158.12;
       const q=flip?polar[1]:slices[j],energyRatio=flip?polar[1].ratio:echoEnergy(q);
       const focus=U(141,148)*(1-U(150.2,155.11)),w=1656+4840*focus;
       const ox=960-w*.5+62*sin(.43*t),Y=456+37*sin(.36*t),height=162+48*focus;
       const X=i=>ox+w*(i-7972)/264,span=181-105*U(143,148)+69*reset;
       const blend=U(145.7,149.7)*(1-reset);
       const arc=PI*(flip?1:j/4);
       const radius=106+14*sin(t*.26),cx=1596+32*sin(.55*t);
       alpha(1-U(153,154.8),()=>{
         label(139.72,146,162,'B     '+(504+j/16).toFixed(4).replace(/0+$/,'').replace(/\.$/,'')+' m',59,gold,'left');
         label(141.2,145,232,'1500 Hz      λ  =  1 m',39,glass,'left');
         alpha(U(140,143),()=>{
           point(cx,195,radius,glass+'94',false);
           arrow(cx,195,cx+radius,195,mint,3.2,15);
           arrow(cx,195,cx+radius*cos(arc),195+radius*sin(arc),gold,5,17);
           callout(cx,346,'滞后   '+j*45+'°',38,gold)
         })
       });
       for(let [v,col,k] of [[q.a,mint,-1],[q.b,gold,1]]){
         const y=Y+k*span*.5;
         if(k===1)alpha(.75*U(142.21,146.63)*(1-U(151.75,155.4)),()=>{
           const x0=X(8112),x1=X(8112+j);
           c.save();c.setLineDash([7,10]);draw(264,(u,i)=>[X(i+7972),y-height*slices[0].b[i+7972]],glass+'b0',2);c.restore();
           rule(x0,272,x0,y+73,glass+'88',2,[5,8]);rule(x1,272,x1,y+73,gold+'ba',2);
           arrow(x0,286,x1,286,gold,3,11);
           callout(x0,248,'Δn = '+j,38,gold)
         });
         rule(0,y,W,y,grid);
         emit(v,7972,8236,ox,y,w,height,col,soft(139.24,141.25),0,3.5);
         const idx=k===1?8064+j:8000;
         alpha(1-focus,()=>{rule(X(idx),y-77,X(idx),y+67,col+'82',2);spark(X(idx),y,col)})
       }
       const y=758+28*cos(t*.33);
       rule(0,y,W,y,grid);
       emit(q.rx,7972,8236,ox,y,w,height,white,soft(141.12,143.9),0,3.8);
       alpha(B(148.1,153.86),()=>callout(960,169,'能量比   '+energyRatio.toFixed(4),53));
       alpha(U(154.38,156.21),()=>{
          const u=U(157.24,158.94);
          label(154.45,623,167,'E   =   E₁  +  E₂  +',56);
          label(154.96,1184,167,'2 ∫ a(t) bₛ(t) dt',57,gold);
          const signCol=flip?rose:mint;
          label(155.19,950,243,'bₛ = s · b          s = '+(flip?'−1':'+1'),51,signCol);
          alpha(sin(PI*u),()=>mist(1136,214,220,gold,.58));
          alpha(1-U(159.3,160.34),()=>callout(960,887,'E / (E₁ + E₂)     '+energyRatio.toFixed(4),49,white));
          const reveal=U(159.45,161.15),k=8064+Math.floor(79*U(160.15,165.92));
          alpha(reveal,()=>{
             const val=polar[1],xx=X(k);
             let den=0;for(let h=8000;h<=k;h++)den+=(val.a[h]**2+val.b[h]**2)/F;
             for(let h=8064;h<k;h++){
               const up=val.a[h]*val.b[h];
               c.fillStyle=up<0?'#ff948622':'#68f4d11a';
               c.fillRect(X(h),Y-69,X(h+1)-X(h),138)
             }
             for(let i=8064;i<=k;i++){
               const v=2*val.a[i]*val.b[i];
               rule(X(i),Y,X(i),Y-480*v,v<0?rose:mint,4.35)
             }
             rule(xx,Y-198,xx,y+93,rose,1.9,[6,6]);
             spark(xx,Y-960*val.a[k]*val.b[k],rose,5.4);
             const z=val.cross[k]/(val.ea+val.eb);
             alpha(1-U(164.54,165.84),()=>{
              const line=Y+101;
              c.beginPath();c.moveTo(X(8064),line);
              for(let k1=8064;k1<=k;k1++)c.lineTo(X(k1),line+438*val.cross[k1]/(val.ea+val.eb));
              c.lineTo(xx,line);c.closePath();c.fillStyle='#fa92732a';c.fill();
              draw(Math.max(1,k-8064),(_,i)=>[X(8064+i),line+438*val.cross[8064+i]/(val.ea+val.eb)],rose,2.4)
             });
             alpha(1-U(164.7,165.97),()=>{
               callout(960,888,'n = '+(k-8000)+'       C[n] / D[207]   =   '+z.toFixed(4),47,'#ffc8ab');
               const r=den/(val.ea+val.eb);
               rule(190,677,526,677,grid,7);rule(190,677,190+336*r,677,mint,7);
               callout(186,642,'D[n] / D[207]    '+r.toFixed(3),33,glass,'left')
             });
             alpha(U(165.95,166.45),()=>{
              callout(609,871,'极性反转    1 − '+abs(z).toFixed(4)+' = '+energyRatio.toFixed(4),51,rose);
              callout(1456,871,'移远 0.25 m    '+echoEnergy(slices[4]).toFixed(4),51,gold)
             })
          })
       })
     });
     // The wrong pair shrinks to its own cell; other widths unfold around it.
     L(167.78,180.73,()=>{
       const zoom=U(173.06,175.14),measure=U(176.31,177.32);
       const widths=[2,4,6,8,12,16,24,32,36],gaps=[1,2,3,4,5,6,8,10,12,16,20,25];
       const xx=1218+12*sin(.45*t),yy=502;
       const X=n=>xx+(n-5.5)*77,Y=n=>yy+(n-4)*61;
       const fail=invert.rows[1].cells.find(d=>d.width===12&&d.gap===4);
       alpha(1-U(174.52,175.22),()=>{
          c.save();c.translate(lerp(960,X(3),zoom),lerp(520,Y(4),zoom));c.scale(1-.945*zoom,1-.945*zoom);c.translate(-960,-520);
          const val=t>=169.55?polar[1].score:polar[0].score;
          const px=d=>960+(d-502)*97;
          emit(val,7904,8160,px(494),573,1552,435,mint,1);
          for(const d of [500,504]){rule(px(d),225,px(d),698,glass,1.7,[6,7]);callout(px(d),757,d+' m',42,glass)}
          for(const d of t>=169.55?fail.hits:[502]){const y=573-435*val[d*16];spark(px(d),y,d===497?rose:mint,7);callout(px(d),y-49,d+' m',57,d===497?rose:mint)}
          alpha(U(169.83,170.48),()=>{arrow(px(500),639,px(497),639,rose,3.4,18);callout(px(498.5),700,'3 m',51,rose)});
          callout(960,166,'12 ms    ·    '+(t>=169.55?'反相':'同相')+'    ·    ΔR = 4 m',44,white);c.restore();
       });
       alpha(U(174.11,175.18),()=>{
          const a=invert.rows[0],b=invert.rows[1];
          // Keep one counterexample attached to the same condition. Reveal
          // the 108 outcomes as a single spreading arc, not a second table.
          const selected=b.cells.indexOf(fail);
          if(!b.cells.every((d,i)=>d.ok===a.cells[i].ok))throw Error('双中集合发生变化');
          const z=U(176.38,177.61),angle=-PI/2;
          for(let j=0;j<108;j++){
            const i=(selected+j)%108,d=b.cells[i],isPair=d.hits.length===2;
            const added=isPair&&a.cells[i].hits.length!==2;
            const u=j/108,theta=angle+T*u,spin=U(173.98+u*.9,175.9+u*.9);
            const x=960+791*sin(theta+PI/2),y=512+325*sin(theta);
            const cx=lerp(X(3),x,spin),cy=lerp(Y(4),y,spin);
            alpha(spin*(d.ok?1:lerp(isPair?1:.16,.16,z)),()=>{
              const color=d.ok?mint:added?gold:glass;
              point(cx,cy,d.ok?8:added?8:5,color);
              if(!j)point(cx,cy,18+sin(t*5)*3,rose,false)
            })
          }
          const pair=b.double,hit=b.pass;
          alpha(1-z,()=>{callout(960,464,'恰好两峰    /    108 组',48,glass);
            callout(960,601,a.double+'   →   '+pair,115,gold)});
          alpha(z,()=>{callout(960,464,'两峰都在容差内    /    108 组',47,glass);
            callout(960,601,a.pass+'   →   '+hit,115,mint)})
       })
     });

     // Complex multiplication at a single bin, in the context of the full spectral sweep.
     L(179.32,195.96,()=>{
       const turn=U(180.17,182.88),back=U(188.14,192.8),flight=turn*(1-back);
       const x=960+51*sin(t*.39),y=545+18*sin(.44*t);
       const width=1474+297*flight;
       alpha(1-E(turn,.08,.7),()=>{
          emit(dual.time,7960,8250,x-width*.5,y-150*flight,width,225,mint,soft(179.46,181.65));
       });
       const mixBack=U(187.95,191.64);
       alpha(U(187.42,188.83),()=>{
          const q=mixBack*10,start=x-width*.5;
          for(let j=0;j<synth16.length;j++){
            const u=E(q-j,-.7,.1),z=clamp((q-j)/5);
            if(!u||z===1)continue;
            const yy=y-210*(1-mixBack)+106*z;
            const scale=1-z*.14,span=width*scale;
            alpha((1-z)**2*u,()=>emit(synth16[j],0,290,x-span*.5,yy,span,228*scale,j===10?gold:mint,1,-11*z,3))
          }
          alpha(U(188.26,189.11)*(1-U(190.8,191.4)),()=>{
            const g=U(188.5,190.9),r=64-34*g,ax=348*(1-g);
            for(const dir of [-1,1]){
              const ang=dir*(t-188.3)*3.05;
              const xx=x+dir*ax,yy=726-102*g;
              point(xx,yy,r,glass+'83',false);arrow(xx,yy,xx+r*cos(ang),yy-r*sin(ang),dir>0?gold:mint,4,14);
              alpha(1-g,()=>callout(xx,858,(dir<0?'−':'+')+'1497.8 Hz',41,dir>0?gold:mint));
            }
            callout(x,208,'共轭频点成对相加',46,glass);
          });
          alpha(U(191.97,192.85),()=>emit(dual.time,7960,8250,start,y,width,225,mint,1,0,1.7))
       });
       alpha(flight*(1-U(188.35,190)),()=>{
         const idx=2045;
         const X=k=>x+(k-2048)*1.92,YY=y+247;
         for(let j=0;j<7;j++){
           const z=j/7;
           alpha((j?.16:.94)*(1-z),()=>draw(840,(u,i)=>[X(1628+i)+123*z,YY-spectrumY[1628+i]*151/yMax-91*z],j?ice:white,j?1.2:2.8))
         }
         // One frequency, one scale for X and Y. A moving tip follows the phase,
         // then the magnitude, then rejoins the same bin on the spectrum.
         const val=dftBin(idx),ph=val.map(([re,im])=>Math.atan2(im,re)),mags=val.map(v=>Math.hypot(...v));
         const rot=U(182.5,185.33),gain=U(185.35,187.2),toBin=U(187.2,188.65);
         const py=YY-mags[2]*151/yMax;
         const pull=U(180.62,182.68);
         const cx=lerp(X(idx),lerp(x-264,x-83,toBin),pull),cy=lerp(py,y-160,pull),r=205*(.01+.99*pull);
         const angle=ph[0]+ph[1]*rot,rr=r/36*lerp(mags[0],mags[2],gain);
         const xx=cx+rr*cos(angle),yy=cy-rr*sin(angle);
         rule(X(idx),YY,X(idx),py,gold,2.3);spark(X(idx),py,gold,6);
         callout(X(idx),YY+76,(idx*F/dual.nfft).toFixed(1)+' Hz',45,gold);
         callout(x-790,YY-70,'|Y|',37,glass);
         alpha((1-toBin)*E(flight,.52,.92),()=>{
            point(cx,cy,r,glass+'76',false);
            rule(cx-r-44,cy,cx+r+44,cy,glass+'6e',1.4);
            rule(cx,cy-r-29,cx,cy+r+29,glass+'6e',1.4);
            const [wx,wy]=[cx+r*val[0][0]/36,cy-r*val[0][1]/36];
            rule(cx,cy,wx,wy,mint+'81',2,[8,6]);
            callout(wx+16,wy-26,'X',42,mint);
            draw(110,q=>[cx+138*pull*cos(ph[0]+ph[1]*q*rot),cy-138*pull*sin(ph[0]+ph[1]*q*rot)],gold,3);
            arrow(cx,cy,xx,yy,gain>.5?white:gold,6,21);
            callout(1330,257,'Y(f)   =   X(f) H(f)',63,white);
            alpha(1-U(185.1,185.55),()=>{
              callout(1326,395,'∠Y   =   ∠X + ∠H',48,glass);
              callout(1326,495,'∠H   ≈   '+(ph[1]*180/PI).toFixed(1)+'°',52,gold)
            });
            alpha(U(185.55,185.95),()=>{
              callout(1326,395,'|Y|   =   |X| |H|',52,glass);
              callout(1326,495,mags[0].toFixed(2)+' × '+mags[1].toFixed(3)+'  ≈  '+mags[2].toFixed(2),46,gold)
            })
         });
         spark(lerp(xx,X(idx),toBin),lerp(yy,py,toBin),white,7)
       });
       alpha(1-E(turn,0,.55),()=>label(179.5,x,188,'y  =  x ∗ h',78));
       alpha(back*U(190.5,191.3),()=>{
         callout(x,174,'IFFT (X · H)  =  x ∗ h',64);
         
         label(192.13,x,805,'16384 点     最大绝对差   '+dual.maxError.toExponential(2),42,glass)
       })
     });
     // Fold just the actual overrun. For clarity the curved path is a guide, not a time axis.
     L(194.61,213.12,()=>{
       const far=t>=205,cut=far?mid[0]:studyShort,vals=far?fold8.linear:dual.time;
       const n=cut.fold,end=cut.width,fold=U(far?205.42:196,far?210:200.5);
       const seek=U(208.88,211.70),x0=1326+58*sin(.34*t),x1=234-29*sin(.46*t);
       const y=485+20*cos(.31*t)-87*seek,amp=216,scale=3.08;
       const spread=E(t,203.95,205.67);
       const X=k=>x0+(k-8192)*scale,D=i=>x1+i*scale;
       // An unwrapped index is straight; the transform joins its two ends.
       const curl=sin(fold*PI)**1.5;
       const path=(v,i=0)=>[lerp(lerp(x0,x1,v),.5*(x0+x1)+.5*(x0-x1)*cos(v*PI),curl)+i*scale,y-204*sin(v*PI)-curl*54*sin(v*PI)];
       alpha(curl,()=>{
         const midx=(x0+x1)/2;
         for(let l=0;l<9;l++){
           const d=6*l;
           alpha(1-l/9,()=>draw(192,v=>[midx+(x0-x1)/2*cos(T*v),y-258*sin(T*v)+d],l===0?glass+'97':mint+'20',1.65))
         }
         for(let j=1;j<=64;j++){
           const a=T*j/64,x=midx+(x0-x1)/2*cos(a),iy=y-258*sin(a);
           rule(x,iy,x,iy+(j%4?11:25),glass+'9e',j%4?1.2:2.2)
         }
         callout(midx,y+21,'8192',66,white)
       });
       const fade=t<205?1-U(204.45,205):U(205,205.42);
       rule(0,y,W,y,grid,2);
       label(194.65,144,142,'B     '+(far?510:504)+' m',52,white,'left');
       label(194.88,1774,143,end+' − 8192   =   '+n+' 点',54,rose,'right');
       alpha(fade,()=>{
         rule(x0,322,x0,y+170,glass,2,[5,6]);rule(x1,y-113,x1,y+119,glass,2);
         emit(vals,8000,8191,X(8000),y,191*scale,amp,gold);
         callout(x0,y+177,'8192',41);callout(x1,y-127,'0',41);
         const z=path(fold);
         alpha(.25,()=>draw(80,pathU=>path(pathU),glass,2));
         alpha(1-.75*fold,()=>emit(vals,8192,end-1,x0,y,(n-1)*scale,amp,rose));
         emit(vals,8192,end-1,z[0],z[1],(n-1)*scale,amp,rose);
         spark(...z,rose,6);
         if(!far){
           label(199.55,960,840,'16 点折回     近端无误报',48,glass);
           label(195.14,887,153,'Nₓ + Nₕ − 1   =   8208',45)
         }else{
           alpha(seek,()=>{
             const a=x1-35,b=10,yy=670;
             emit(cut.score,0,78,a,yy,78*b,320,rose,seek);
             const k=8,px=a+k*b,py=yy-cut.score[k]*320;
             pulse(px,py,white,t*.4,112);
             callout(404,845,'8 × 0.0625 m   =   0.5 m',54,rose);
             callout(1358,845,'保留峰     '+cut.test.peaks.join('   /   ')+' m',46,white)
           })
         }
       })
     });
     // One common split axis. No data interpolation between discrete tests.
     L(212.16,220.19,()=>{
       const j=t<214?0:t<216?1:t<218?2:3,row=decomposed[j];
       const d=U(212.15,214.25),z=[212.15,214,216,218][j],q=U(z,z+.67),y=592+24*cos(.62*t);
       const a=183-32*d,b=803-35*d;
       const X=k=>k<80?a+6.74*k:b+3.5*(k-7936);
       const labels=['保留完整尾段','只截掉尾段','只复制到开头','8192 点循环卷积'];
       const from=decomposed[Math.max(0,j-1)];
       label(212.19,151,157,'B    510 m',48,white,'left');
       rule(a,y,b-87,y,glass+'65',2);rule(b,y,X(8223),y,glass+'65',2);
       for(let k=0;k<2;k++)rule(b-69+k*22,y+22,b-55+k*22,y-22,glass,3);
       for(const m of [0,3,500,505,510]){rule(X(m*16),y+132,X(m*16),y+151,muted);callout(X(m*16),y+211,m+' m',38,glass)}
       const plot=(series,reveal)=>{
          for(const [k,n] of [[0,78],[7936,288]])emit(series.score,k,k+n,X(k),y,X(k+n)-X(k),293,k?mint:rose,reveal,0,3.6)
       };
       c.save();c.beginPath();c.rect(0,0,W*q,H);c.clip();plot(row,1);c.restore();
       c.save();c.beginPath();c.rect(W*q,0,W*(1-q),H);c.clip();plot(from,1);c.restore();
       if(q<1)rule(W*q,y-255,W*q,y+139,glass+'aa',3);
       alpha(U(z,z+.46),()=>{
        callout(1743,157,labels[j],57,j===3?gold:white,'right');
        for(const m of row.test.peaks){
          const x=X(m*16),v=y-293*row.score[m*16],col=m<4?rose:mint;
          spark(x,v,col,7);callout(x,v-57,m+' m',52,col)
        }
        if(j===1||j===3)callout(X(8160),y-215,'漏检',46,rose)
       })
     },.62);
     // Lock the camera on one observed false alarm. The graph has one
     // ordinate throughout, even when the synthetic echoes are removed.
     L(220.32,240.04,()=>{
       const i=t<224?2:t<227.64?4:5,r=compare[i],off=t>=232.5;
       const p18=E(sec,236.82,239.81);
       const d=fp[0][1],pull=lerp(p18,drop14(p18),.48),wide=E(sec,242.65,245.52);
       const mix=pull*(1-wide),w=1560+6600*mix;
       const x0=lerp(177+22*sin(sec*.57),960-8160*d/1125,mix),X=m=>x0+m*w/1125;
       const y=599-33*wide,amp=500+201*mix,trace=off?dry18:shots18[i];
       rule(0,y,W,y,glass+'50',1.6);
       const gate=y-r.gate*amp;
       rule(0,gate,W,gate,gold+'ad',2,[9,9]);
       const low=Math.max(0,Math.floor(-x0/w*18000)),high=Math.min(17999,Math.ceil((W-x0)/w*18000));
       // Preserve extrema for every screen column on wide shots.
       c.beginPath();
       const dx=Math.max(1,Math.floor((high-low)/2050));
       for(let k=low;k<=high;k+=dx){
          let l=trace[k],h=l;
          for(let j=1;j<dx&&k+j<=high;j++){l=Math.min(l,trace[k+j]);h=Math.max(h,trace[k+j])}
          const x=X(k/16);c.lineTo(x,y-amp*l);c.lineTo(x,y-amp*h)
       }
       c.lineWidth=1.73+mix*1.54;c.strokeStyle=ice;c.stroke();
       for(let m=0;m<=1100;m+=100){
         const x=X(m);if(x<92||x>1826||(m%200&&mix<.56))continue;
         rule(x,798,x,816,glass,2);callout(x,863,m+' m',32,muted)
       }
       if(!off)for(const m of [350,720]){
          const x=X(m);if(x<100||x>1820)continue;
          rule(x,310,x,780,mint+'a1',1.8,[5,7]);callout(x,294,m+' m',40,mint)
       }
       const xx=X(d),yy=y-amp*trace[1924];
       if(i===5){
         for(const m of r.list[cargo].fpAt)if(m!==d&&X(m)>0&&X(m)<W)spark(X(m),y-amp*trace[m*16],rose,4);
         rule(xx,yy,xx,741,rose,2);spark(xx,yy,rose,9);
         point(xx,yy,21+7*sin(sec*4),rose,false);
         callout(xx,784,'120.25 m',54,rose)
       }
       alpha(1-E(sec,236.54,237.74),()=>{
         callout(145,139,'DeepShip',56,white,'left');
         callout(480,138,'4 份录音    24 段',38,glass,'left');
         callout(1774,143,'命中   '+r.hits+' / 48     误报   '+r.fp,47,r.fp?rose:mint,'right');
       });
       alpha(1-wide,()=>{
         callout(149,222,'Cargo41     0 – 1.5 s       σ = '+r.sigma.toFixed(2),39,glass,'left');
         callout(1769,221,(r.auto?'自动门限':'固定门限')+'   '+r.gate.toFixed(4),39,gold,'right');
       });
       alpha(E(sec,237.74,238.47)*(1-wide),()=>callout(960,130,off?'仅船噪':'船噪   +   两路仿真回波',56,off?rose:white));
       alpha(wide,()=>{
         callout(154,145,'Cargo41',64,white,'left');
         callout(153,221,'撤去目标后，25 个误报峰逐一同位',39,glass,'left');
         callout(1760,148,'加入目标时     命中 '+nHit18+' / 12',46,mint,'right');
         callout(1760,228,'精确率    12 / 37    ≈    '+(100*nHit18/(nHit18+nFp18)).toFixed(2)+'%',48,gold,'right')
       })
     },.62);
     L(240.0,254.05,()=>{
       const reveal=soft(239.74,247.46),pull=U(246.46,250.84),end=U(252,255.3);
       const m0=E(sec,256.15,260.8);
       const magnify=lerp(m0,drop14(m0),.46)*(1-E(sec,261.72,265.82));
       const w=1629-80*pull+6050*magnify,x0=lerp(158+32*sin(t*.31),960-.25*w,magnify);
       const X=i=>x0+w*(i+.5)/32,Y=d=>313+468*(d-30)/270+23*cos(t*.43),h=Y(300)-Y(30);
       const release=1-U(248.15,249.6);
       alpha(.22+.31*pull,()=>wash('#011225'));
       alpha(release*(1-.68*pull)*(1-.42*magnify),()=>{c.imageSmoothingEnabled=false;if(reveal)c.drawImage(swath,0,0,32*reveal,540,x0,Y(30),w*reveal,h)});
       for(let j=0;j<32;j++){
         const x=X(j),y=Y(first[j].d);
         alpha(release*clamp((reveal*32-j-.5)*2),()=>{
           spark(x,y,white,4+3*pull);
           if(j)rule(X(j-1),Y(first[j-1].d),x,y,mint,1.4+2*pull);
           alpha(pull*(1-end),()=>rule(x,y,x,Y(300),glass+'46',1.2));
           if(j%4===0&&x>70&&x<W-70&&magnify<.22)callout(x,Y(300)+53,j+1,29,glass);
           if(j===7||j===8)alpha(magnify,()=>{
              point(x,y,22,gold,false);
              rule(x,y+30,x,Y(300)-72,gold+'a5',2,[5,7]);
              callout(x,Y(300)-19,'第 '+(j+1)+' 次',44,gold);
              callout(x,Y(300)+48,first[j].d.toFixed(2)+' m',41,white);
           })
         })
       }
       alpha(release,()=>{label(239.75,136,157,'NOAA',68,white,'left');label(240.58,374,155,'SH2106      38 kHz',41,glass,'left')});
       alpha((1-pull)*(1-magnify),()=>{callout(x0+35,Y(30)-20,'30 m',31,glass);callout(x0+w-44,Y(300)+52,'300 m',31,glass)});
       alpha(pull,()=>{
        const rank=U(248.15,250.48),pick=U(249.78,250.42);
        const values=first.slice(1).map((p,i)=>({i,v:abs(p.d-first[i].d)})).sort((a,b)=>a.v-b.v);
        const med=values[15].v,maximum=values[30].v;
        if(abs(med-validation.delta)>.01)throw Error('NOAA 中位数与强峰序列不符');
        const a=values[15].i,b=a+1;
        alpha(Math.sqrt(release),()=>{
           const x=X(b)+15;
           for(const i of [a,b]){point(X(i),Y(first[i].d),18,gold,false);rule(X(i),Y(first[i].d),x+25,Y(first[i].d),gold,2)}
           rule(x+25,Y(first[a].d),x+25,Y(first[b].d),gold,3);
           callout(1730,149,'相邻两次强峰斜距差的绝对值',38,white,'right');
           callout(1730,224,'第 8、9 次     ΔR ≈ '+med.toFixed(2)+' m',47,gold,'right')
        });
        alpha(Math.sqrt(rank),()=>{
          wash('#03142166');
          values.forEach(({i,v},j)=>{
           const ray=E(t,250.85,253.46);
           const drift=(j-15)*12*ray;
           const x=lerp(X(i+.5),224+j*49+drift,rank),y=lerp(Y(first[i].d),764-455*v/maximum,rank),col=j===15?gold:mint;
           alpha(j===15?1:1-ray*.82,()=>{rule(x,766,x,y,col+'c1',j===15?5:2.3);point(x,y,j===15?10:5,col)});if(j===15)spark(x,y,gold,8+ray*6);
           if(j===15){rule(x,765,x,797,gold,2);callout(x,859,'第 16 个',42,gold)}
          });
          alpha(U(249.6,250.3),()=>callout(947,149,'第 8、9 次    ·    31 个绝对差中的第 16 个',45,white));
          alpha(pick,()=>callout(944,260,'中位数    '+validation.delta.toFixed(2)+' m',79,gold))
        })
       })
     });
     L(281.79,292.85,()=>{
       const p=U(282,292);
       const bound=U(282.3,284.13)*(1-U(288.5,290.35));
       alpha(bound,()=>{
         wash('#01182850');
         for(let k=0;k<2;k++){
          const x=960+(k*2-1)*(261+115*p),col=k?gold:mint;
          const y=714-68*p;
          emit(matrix[2].score,(k?8064:8000)-31,(k?8064:8000)+31,x-230,y,460,181,col);
          callout(x,y+174,k?'504 m':'500 m',53,col)
         }
       })
     });
   }

   if(mix>0){
     c.save();
     if(mix<1){
       // Suppress all outgoing annotations before any incoming type arrives.
       alpha((f1>0?.44:.85)*E(mix,.06,.68),()=>wash('#061b28'));
       iris15(mix,f1>0?470:396,f1>0?39:116);
     }
     await operate14(sec);
     if(mix<1){
       const g=c.createLinearGradient(0,0,0,H),m=(f1>0?470:396)/H,r=.742*mix;
       for(const v of [0,.05,.1,.15,.2,.25,.3,.35,.4,.45,.5,.55,.6,.65,.7,.75,.8,.85,.9,.95,1]){
         const edge=E(abs(v-m),r-.204,r-.062)*(1-E(mix,.92,1));
         g.addColorStop(v,'rgba(6,27,40,'+edge+')')
       }
       wash(g)
     }
     c.restore();
   }
   for(let [a,b,line] of cues)if(f>=a&&f<=b)alpha(E(f,a,a+12)*(1-E(f,b-11,b)),()=>{
     if(sec>289){c.save();c.translate(0,111);wash(haze);c.restore()}else wash(haze);c.shadowColor='#000a13';c.shadowBlur=11;txt(960,sec>=290?1034:995,line,43,white,'center',400,1728)
   });
   alpha(.98*U(299.08,300),()=>wash('#020a13'));
 }

 if(mode==='review'||mode==='stills'){
    // Initialise the GPU light rig even for a selection of plots alone.
    await scene(0);
    const check=mode==='review'?(segments?segments.split(',').map(Number):shots.map(q=>q.i)):segments.split(',').map(Number);
    for(const n of check){
     const f=mode==='review'?shots[n].start+Math.round(shots[n].len*(n===6?.52:n===0?.35:.745)):Math.round(n*fps);
     await scene(f);
     await saveImg((mode==='review'?'shot':'at')+n+'.jpg',output.toDataURL('image/jpeg',.966));
    }
    report.sunVectorError=ocean.sunError;report.model=ocean.model.details.blenderAsset||null;report.error=$('gl').getContext('webgl2').getError();return report
 }
 const selectedShot=mode==='chapter'?shots[Number(segments)-1]:null;
 if(mode==='chapter'&&!selectedShot)throw Error('Please specify a chapter number starting at 1');
 if(selectedShot){await scene(0);await scene(32*fps);await scene(55*fps);report.start=selectedShot.start;report.chapter=selectedShot.i+1}
 const frames=Array.from({length:selectedShot?selectedShot.len:total},(_,i)=>i+(selectedShot?.start||0));
 let queue=[],fault=null;
 const target=new Mp4Muxer.StreamTarget({chunked:true,chunkSize:2*1024*1024,onData(data,pos){queue.push({data:data.slice(),pos})}});
 const mux=new Mp4Muxer.Muxer({target,video:{codec:'avc',width,height,frameRate:fps},fastStart:{expectedVideoChunks:frames.length+16}});
 async function drain(){
  for(let {data,pos} of queue){
    const body=await new Promise((ok,fail)=>{let r=new FileReader();r.onload=()=>ok(r.result);r.onerror=fail;r.readAsDataURL(new Blob([data]))});
    await stream(body.split(',')[1],pos)
  }queue.length=0
 }
 const enc=new VideoEncoder({output:(chunk,meta)=>{mux.addVideoChunk(chunk,meta);report.count++},error:e=>fault=e});
 const config={codec:'avc1.640034',width,height,framerate:fps,bitrate:25500000,latencyMode:'quality',bitrateMode:'variable',hardwareAcceleration:'prefer-hardware'};
 if(!(await VideoEncoder.isConfigSupported(config)).supported)config.hardwareAcceleration='no-preference';
 if(!(await VideoEncoder.isConfigSupported(config)).supported)throw Error('2K60 AVC encoder unsupported');
 report.encoder=config.hardwareAcceleration;
 const gl=$('gl').getContext('webgl2'),dbg=gl.getExtension('WEBGL_debug_renderer_info');
 report.webgl=gl.getParameter(dbg?dbg.UNMASKED_RENDERER_WEBGL:gl.RENDERER);
 console.log('GPU',report.webgl,'encode',report.encoder);
 enc.configure(config);
 const start=performance.now(),keys=new Set(shots.map(q=>q.start));
 for(let i=0;i<frames.length;i++){
    if(fault)throw fault;
    while(enc.encodeQueueSize>6&&!fault)await new Promise(ok=>setTimeout(ok,3));
    if(fault)throw fault;
    await scene(frames[i]);
    const frame=new VideoFrame(output,{timestamp:Math.round(i*1e6/fps),duration:Math.round((i+1)*1e6/fps)-Math.round(i*1e6/fps)});
    enc.encode(frame,{keyFrame:i%120===0||keys.has(frames[i])});frame.close();
    if(queue.length>1)await drain();
    if(keys.has(frames[i]))console.log('timeline',i/60,'elapsed',Math.round((performance.now()-start)/1000));
 }
 await enc.flush();enc.close();mux.finalize();await drain();
 report.sunVectorError=ocean.sunError;report.model=ocean.model.details.blenderAsset||null;report.error=$('gl').getContext('webgl2').getError();return report
}
