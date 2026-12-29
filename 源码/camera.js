// View targets are in the vessel's coordinate system. Orbit is independent of the cutaway.
function researchCamera(){
 const anchors=[
   [.32,54,372,0,21],
   [.92,30,161,67,15],
   [.285,66,136,13,40],
   [-1.45,67,161,-68,19],
   [-.77,255,337,-3,10]
 ];
 let now=anchors[0].slice(),from,to,start=0,segment=0,active=0;
 const buttons=Array.from(document.querySelectorAll('#stations button:not(#fly)'));
 const fly=$('fly'),hints=[
   '全船　 /　拖动环绕观察 · 滚轮缩放 · 航行仅作示意',
   '船艏　 /　观察船首排开的水和沿舷侧扩散的泡沫',
   '驾驶台　 /　观察雷达转动和桥楼舷窗随天色改变的反光',
   '艉甲板　 /　从近到远可见艉部吊架、绞车和采水器',
   '航拍　 /　观察船侧波纹与船尾航迹'
 ];
 let flying=false,last=0,phase=0;
 // Short, elapsed-time based inertial tail after a drag. Pointer-down itself
 // remains direct, and all station changes cancel any residual travel.
 let vx=0,vy=0,dragStamp=0,coastStamp=0;
 const noMotion=matchMedia('(prefers-reduced-motion: reduce)');
 function stopCoast(){vx=vy=dragStamp=coastStamp=0}
 function setFly(on){
   flying=on;
   fly.classList.toggle('chosen',on);
   fly.setAttribute('aria-pressed',String(on));
   fly.querySelector('span').textContent=on?'停止':'环绕';
   fly.title=on?'停止环绕并留在当前机位':'自动环绕全船，拖动或滚轮可接管镜头';
   if(document.body.dataset.mode==='3')$('hint').textContent=on?'自动环绕　 /　拖动或滚轮可随时接管镜头':hints[active];
 }
 fly.onclick=()=>{
   if(flying){segment=0;setFly(false)}
   else{
     select(0);setFly(true);last=0;phase=0;
     buttons[0].classList.remove('chosen');buttons[0].setAttribute('aria-pressed','false');
   }
   rev++
 };
 function highlight(i){
   active=i;
   buttons.forEach((b,j)=>{b.classList.toggle('chosen',i===j);b.setAttribute('aria-pressed',i===j)})
 }
 function select(i,instant=false){
   stopCoast();highlight(i);setFly(false);
   to=anchors[i].slice();from=now.slice();
   to[0]=from[0]+Math.atan2(Math.sin(to[0]-from[0]),Math.cos(to[0]-from[0]));
   start=performance.now();segment=instant||matchMedia('(prefers-reduced-motion: reduce)').matches?0:1420;
   if(!segment)now=to.slice()
 }
 function advance(camera,w,h,x,z){
   if(segment){
    let a=Math.min(1,(performance.now()-start)/segment);
    const s=a*a*a*(10+a*(-15+6*a));
    now=from.map((value,i)=>value+s*(to[i]-value));
    if(a>=1)segment=0;else rev++;
   }
   if(flying){
     const stamp=performance.now();
     if(!segment){
       const dt=last?Math.min(.06,(stamp-last)/1000):0;
       phase+=dt;
       now[0]+=dt*.115*Math.min(1,phase/1.6);
       now[1]=54+48*(1-Math.cos(phase*.193));
       now[2]=372-36*(1-Math.cos(phase*.147))
     }
     last=stamp;rev++
   }
   if(!segment&&!flying&&coastStamp&&!noMotion.matches){
     const stamp=performance.now();
     if(stamp-dragStamp>32){
       const dt=Math.min(.05,(stamp-coastStamp)/1000),fade=Math.exp(-12.8*dt);
       now[0]+=vx*(1.-fade)/12.8;
       now[1]=Math.max(7,Math.min(420,now[1]+vy*(1.-fade)/12.8));
       vx*=fade;vy*=fade;
       if(Math.abs(vx)+.008*Math.abs(vy)<.002)stopCoast();
     }
     if(coastStamp){rev++;coastStamp=stamp}
   }
   const [az,elev,dist,k,y]=now;
   let dx=x+.936*k,dz=z+.352*k,D=dist*Math.max(1,Math.min(1.27,w/h*.456));
   camera.position.set(dx+Math.sin(az)*D,elev,dz+Math.cos(az)*D);
   camera.lookAt(dx,y,dz);
   camera.fov=2*Math.atan(h/(2*w*1.24))*180/Math.PI;
 }
 function orbit(dx,dy){
    if(flying)setFly(false);
    const stamp=performance.now(),dt=Math.max(.009,(stamp-dragStamp)/1000);
    if(!noMotion.matches){
      if(dt>.09){vx=vy=0}
      else{
        vx=.6*vx+.4*Math.max(-1.54,Math.min(1.54,-dx*.0054/dt));
        vy=.6*vy+.4*Math.max(-87,Math.min(87,dy*.42/dt));
      }
      dragStamp=coastStamp=stamp;
    }
    segment=0;now[0]-=dx*.0054;now[1]=Math.max(7,Math.min(420,now[1]+dy*.42))
 }
 function zoom(f){
   stopCoast();
   if(flying)setFly(false);
   segment=0;
   const min=active===1||active===3?74:active===2?79:146;
   now[2]=Math.max(min,Math.min(628,now[2]/f))
 }
 for(const [i,b] of buttons.entries())b.onclick=()=>{select(i);rev++};
 return {advance,orbit,zoom,select}
}
// A single rail for the campus stills, interactive inspection and 12 s shot.
// The rise precedes the crossing of the mast; no clipping or field-of-view cut.



function coastCamera(){
 let manual=false,frame=null,goal=0,position=0,from=0,stamp=0,offsetX=0,offsetY=0,zoom=1;
 const smooth=x=>x<=0?0:x>=1?1:x*x*(3-2*x);
 const clear=()=>{offsetX=offsetY=0;zoom=1};
 return {
   get enabled(){return manual||frame!==null},
   get movie(){return frame!==null},
   get progress(){return frame??position},
   frame(t){frame=t==null?null:Math.min(1,Math.max(0,t))},
   select(i){
     clear();from=position;goal=i;
     stamp=manual&&!matchMedia('(prefers-reduced-motion: reduce)').matches?performance.now():0;
     if(!stamp)position=i;manual=true
   },
   exit(){manual=false;stamp=position=goal=0;clear()},
   move(dx,dy){offsetX=Math.min(.36,Math.max(-.36,offsetX-dx*.0035));offsetY=Math.min(13,Math.max(-2,offsetY+dy*.064))},
   zoom(f){zoom=Math.max(.74,Math.min(2.1,zoom*f))},
   advance(cam,ratio,Xs,Zs){
     if(frame===null&&stamp){
       let s=(performance.now()-stamp)/3250;
       position=from+(goal-from)*smooth(s);if(s>=1)stamp=0;else rev++
     }
     const t=frame??(.46+.54*position);
     const p=.07*t+.93*smooth((t-.095)/.94);
     const baseZ=30.3+269*p*(.27+.73*p),link=smooth((p-.29)/.45);
     const z=baseZ+(1-link)*(-9.15+12.8*p-3.65*p*p);
     const rise=smooth((z-27)/133),out=smooth((z-115)/177);
     const a=frame===null?offsetX:0,b=frame===null?offsetY:0,f=frame===null?zoom:1;
     const x=(-1.55+11*Math.sin(p*Math.PI)+76*smooth(p))*link;
     const targetZ=-290+(290+Zs)*out;
     const posZ=-290+2*z;
     const targetX=Xs*out;
     const d=posZ-targetZ;
     cam.position.set(x*2+Math.sin(a)*d,11.34+114.86*rise-28*out+b*(1+rise*3),targetZ+d*Math.cos(a));
     cam.lookAt(targetX,13.82+12.90*rise-3*out,targetZ);
     const field=(1.035-.145*out)*Math.max(1,ratio/2.15)/f;
     cam.fov=2*Math.atan(field*.5/ratio)*180/Math.PI
   }
 }
}
