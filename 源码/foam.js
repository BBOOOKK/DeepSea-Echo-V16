/* A wake density field in hull coordinates. Red carries freshly aerated water.
   Green is the slowly decaying subsurface component. Semi-Lagrangian backtrace. */
function sternWake(T,renderer,U,enabled){
 const density=U.wakeHistory={value:U.tex.value},strength=U.wakeOn={value:0};
 if(!enabled)return ()=>{};
 const rw=896,rh=448;
 const targets=[0,1].map(()=>new T.WebGLRenderTarget(rw,rh,{
   type:T.HalfFloatType,depthBuffer:false,magFilter:T.LinearFilter,minFilter:T.LinearFilter,
   wrapS:T.ClampToEdgeWrapping,wrapT:T.ClampToEdgeWrapping
 }));
 const v={lastWake:{value:null},steps:{value:0},at:{value:0},rand:U.tex,gain:U.waveGain};
 const scene=new T.Scene,cam=new T.Camera;
 const pass=new T.ShaderMaterial({uniforms:v,depthTest:false,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}',
 fragmentShader:`
 varying vec2 st;uniform sampler2D lastWake,rand;
 uniform float steps,at,gain;
 ${hullWaterline}
 float n(vec2 x){return texture2D(rand,(x+.5)/256.).x;}
 float bell(float d){return exp(-d*d);}
 void main(){
   vec2 q=st*vec2(672.,336.)-vec2(528.,168.);
   float y=abs(q.y),d=100.-q.x,stern=-q.x-99.;
   float w=sign(q.y);
   vec2 a=q+vec2(12.34*at,.6*sin(at));
   vec2 rip=vec2(n(.063*a+19.),n(a*.124))-.5;
   float flow=(n(a*.16+2.2*rip)+n(a*.068+1.2*rip)+n(a*.37+1.7*rip))/3.;
   float f=clamp(.46+.54*gain,0.,1.45);
   float edge=halfBreadth(q.x);
   float outward=1.18+2.2*bell((d-29.)/22.)+1.7*bell(stern/26.);
   vec2 velocity=vec2(-12.34-2.61*bell(stern/39.),w*outward)+rip*5.7;
   // Two narrow jets carry aerated water past the transom. Their
   // opposite lateral velocities broaden into the resolved wake.
   float aft=max(stern,0.);
   float vortex=bell((y-7.76-.032*aft)/(4.8+.028*aft))*smoothstep(-3.,9.,stern)*exp(-.013*aft);
   float helix=sin(.178*aft-2.41*at+.42*y+1.73*flow);
   velocity+=vortex*vec2(-4.3-.86*helix,w*(2.88*helix-.79));
   // A pair of slower counterrotating vortices carry old foam towards
   // the outside of the wake; the screw jets keep their narrow core.
   vec2 vortexP=vec2(stern-25.-11.*sin(at*.83+y*.16),y-16.2-.051*aft);
   float shell=exp(-.0013*dot(vortexP,vortexP));
   velocity+=vec2(-.147*vortexP.y,w*.13*vortexP.x)*shell;
   // Modulate divergent flow at the stern without another wake pass.
   // Stretch each lane along its own helix before the two lanes mix.
   float swirl=vortex*flow*helix;
   velocity+=vec2(-2.17*swirl,w*1.95*swirl);
   // Surface water is deflected by the widening forward stations.
   float rise=bowSheet(q.x,q.y,at)*bell((y-edge-1.3)/3.56);
   velocity+=vec2(-.72,w*3.21)*rise;
   // Stretch the initial fan into two short breaking wakes. Keep the
   // lateral deflection tied to the time-varying pressure band.
   float front=bell((y-edge-2.5)/5.1)*smoothstep(29.,71.,q.x)*(1.-smoothstep(91.,106.,q.x));
   float pulse=sin(.39*d-2.35*at+2.6*flow);
   velocity+=front*vec2(-1.39-.97*pulse,w*(2.44+.91*pulse));

   float wave=bell((y-edge-1.+rip.x*2.)/3.2)*smoothstep(1.,15.,d)*(1.-smoothstep(44.,153.,d));
   // Allow holes between distinct wave packets. A residual trace is
   // advected aft instead of continuously repainting the whole waterline.
   float group=.5+.5*sin(.14*q.x+1.33*at+1.71*rip.y+.67*w);
   wave*=.34+.57*smoothstep(.14,.87,group);
   wave+=1.06*rise*(.32+.78*flow);
   float flank=bell((y-edge-2.85-.34*w)/3.3)*bell((q.x-6.)/62.);
   // Backtrace after all velocity contributions (including flank shear).
   velocity+=flank*vec2(-2.81,.59*w*(group-.31));
   vec2 previous=st-velocity*steps/vec2(672.,336.);
   vec2 trail=texture2D(lastWake,previous).rg;
   wave+=.38*front*smoothstep(.11,.85,pulse)*smoothstep(.29,.68,flow);
   float screw=bell((y-7.7-3.1*rip.y)/5.8)*bell((stern-12.)/9.2);
   screw+=.29*vortex*smoothstep(.04,.77,helix);
   float lip=bell((stern-4.4+1.4*rip.y)/2.3)*(1.-smoothstep(13.,17.,y));
   float corner=bell((y-14.4-.108*stern+2.*rip.x)/2.55)*bell((stern-6.)/10.);

   float outside=bell((y-18.-.182*stern+4.2*rip.x)/(2.4+.024*max(0.,stern)))*smoothstep(-7.,6.,stern)*exp(-.013*max(0.,stern));
   float source=f*(wave*1.23+screw*1.84+outside*.66+corner*1.11+lip*.49)*smoothstep(.23,.76,flow);
   float farfield=bell((y-9.+5.*rip.y)/(10.+.062*max(stern,0.)))*exp(-.009*max(0.,stern))*smoothstep(-7.,19.,stern);
   float stripe=bell((y-17.5-.086*d+3.*rip.y)/(3.+.016*abs(d)))*exp(-.006*max(d-59.,0.))*smoothstep(24.,58.,d);
   float mask=1.-smoothstep(.43,.5,max(abs(st.x-.5),abs(st.y-.5)));
   vec2 base=vec2(.76*farfield+.36*stripe,.94*farfield+.42*stripe)*smoothstep(.07,.89,flow)*f;
   if(steps<=0.)trail=base+vec2(1.16,.82)*source;
   else{
     float shear=.26*abs(helix)*vortex+.13*smoothstep(67.,224.,aft);
     trail*=exp(-steps*vec2(.33+.11*flow+shear,.126+.049*flow));
     // Fresh air disperses into a less reflective subsurface plume.
     trail.g+=.17*trail.r*steps*(.63+shear);
     // The aerated tongue lingers after the bright crest breaks.
     float collapse=flank*steps*(.37+.75*(1.-group)+.31*abs(pulse))*trail.r;
     trail+=vec2(-collapse,.62*collapse);
     // A small share of fresh foam is drawn below the surface where
     // the two propeller lanes converge and shear is strongest.
     float entrain=(.33*vortex+.24*shell)*steps*trail.r;
     trail.r-=entrain;trail.g+=.72*entrain;
     trail+=vec2(3.3,1.52)*steps*source;
     trail=max(trail,base*vec2(.74,.9));
   }
   gl_FragColor=vec4(clamp(trail,0.,1.)*mask,0.,1.);
 }`});
 const screen=new T.Mesh(new T.PlaneGeometry(2,2),pass);screen.frustumCulled=false;scene.add(screen);
 let last=-10,id=0;
 return (time,on)=>{
   strength.value=on?1:0;
   if(!on){last=-10;return}
   if(time===last)return;
   const old=renderer.getRenderTarget(),dt=time-last;
   v.steps.value=dt>0&&dt<=.125?dt:0;last=time;v.at.value=time;
   v.lastWake.value=targets[id].texture;
   id=1-id;
   renderer.setRenderTarget(targets[id]);renderer.render(scene,cam);renderer.setRenderTarget(old);
   density.value=targets[id].texture
 }
}