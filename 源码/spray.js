/* Point emitters sit just outside the bow. Particles follow short ballistic arcs. */
function makeBowSpray(T,world,uniforms,random) {
 const count=10240,seed=new Float32Array(4*count),positions=new Float32Array(3*count);
 for(let i=0;i<count;i++){
   seed.set([random(),random(),random(),random()],4*i)
 }
 const geom=new T.BufferGeometry;
 geom.setAttribute('seed',new T.BufferAttribute(seed,4));
 geom.setAttribute('position',new T.BufferAttribute(positions,3));
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,vertexShader:`
 ${hullWaterline}
 attribute vec4 seed;
 uniform float t,shipX,shipZ,waveGain,day,cinematic,fftOn,extraBands,route;
 uniform sampler2D fftField,swellD;
 uniform vec2 resolution;
 varying float alpha,streak,skew;varying vec3 hue;
 void main(){
  float dt=fract(t*(.79+.89*seed.x)+seed.z),sgn=seed.w<.5?-1.:1.;
  float amount=.68+.21*sin(3.3*t)+.15*sin(5.87*t+.12*sgn);
  float x=94.-pow(seed.y,1.82)*46.-dt*(12.+5.*seed.z);
  float beam=halfBreadth(x);
  float z=sgn*(beam+.7+(1.85+6.7*seed.x)*dt+seed.z*1.7);
  // Reserve a small share of the fixed particle budget for the transom.
  float stern=step(.889,seed.y);
  x=mix(x,-103.36-8.81*dt-1.2*seed.w,stern);
  z=mix(z,sgn*(3.45+seed.x*11.74+dt*(2.06+1.63*seed.w)),stern);
  x*=1.007963;
  // Cluster droplets on pressure crests. Both sides share the passing wave.
  float jet=bowSheet(x/1.007963,z,t);
  // A parcel leaves the crest at its emission phase, then drifts with
  // the sheet. Avoid synchronised pulses across the whole stem.
  float release=t-dt/(.79+.89*seed.x);
  jet=mix(jet,bowSheet((x+dt*12.)/1.007963,z,release),.76*cinematic);
  amount=.6*amount+.4*(.66+.24*sin(3.23*release+.21*x+sgn*.68));
  float launch=(1.46+4.68*seed.y*seed.x+1.65*seed.w)*amount*sqrt(waveGain)*(.56+.58*jet);
  launch*=1.-.68*stern;
  // At half a metre per scene unit the gravitational acceleration is
  // 19.62 units/s². A few short, fast droplets fall back between crests.
  float flight=sqrt(max(.013,launch)*8./19.62);
  float seconds=dt*flight;
  float y=.39+9.81*seconds*(flight-seconds)-.74*dt;
  z+=sgn*seconds*(.39+.52*seed.z)*jet;
  // Fine droplets lose their forward velocity to the oncoming air
  // sooner than the heavy sheet thrown out by the bow.
  x-=seconds*seconds*(.49+1.24*(1.-seed.z));
  z+=.51*seconds*seconds*(1.-seed.z);
  vec3 P=vec3(shipX+.936*x-.352*z,y,shipZ+.352*x+.936*z);
  // Anchor spray to moving waves as they encounter the stem.
  if(cinematic>.5 && fftOn>.5){
    vec2 g=P.xz+vec2(.936,.352)*route;
    float swell=texture2D(swellD,g/1600.).r;
    float impact=texture2D(fftField,g/448.).r;
    float lip=1.18*exp(-.028*pow(abs(abs(z)-.23*(100.-x)-3.),2.));
    P.y+=(swell+.74*impact)*waveGain+lip+.46*stern;
    P.y+=dt*(1.-dt)*4.3*max(impact,0.);
    float gap=abs(z)-beam-.86;
    P.y+=1.51*jet*exp(-.136*gap*gap)*sqrt(waveGain);
  }
  vec4 eye=modelViewMatrix*vec4(P,1.);
  gl_Position=projectionMatrix*eye;
  gl_PointSize=clamp(resolution.y*projectionMatrix[1][1]*(.093+seed.w*seed.w*seed.z*.369)/max(2.,-eye.z),1.,18.);
  alpha=(.38+.36*seed.x)*(1.-dt*dt)*(.43+.47*amount)*min(waveGain,1.);
  alpha*=.54+.49*jet;
  alpha*=1.-.22*cinematic;
  // Droplets fan out from the impact point and stretch on descent.
  // Fade individual billboards as they re-enter the moving surface.
  alpha*=smoothstep(.0,.12,dt)*(1.-smoothstep(.77,.97,dt));
  alpha*=.74+.31*step(.77,seed.x);
  streak=.9+.56*abs(dt-.5)*seed.x;
  skew=.1+.47*sgn*(dt-.37)+.067*(seed.z-.5);
  streak+=.47*sqrt(waveGain)*abs(2.*dt-1.)*jet;
  hue=day==0.?vec3(.973,.913,.816):day==1.?vec3(.961,.98,1.):vec3(.873,.743,.766);
  hue*=.81+.19*smoothstep(.05,1.66,y);
 }`,fragmentShader:`
 varying float alpha,streak,skew;varying vec3 hue;
 void main(){
 vec2 p=gl_PointCoord-.5;
 p.x+=skew*p.y;p.y*=.86/streak;float q=max(0.,1.-4.*dot(p,p));
 float rim=q*(1.-q)*3.41;
 vec3 body=hue*(.891+.21*rim);
 body+=vec3(.139,.137,.114)*rim*(.5-p.y);
 gl_FragColor=vec4(body,q*(.32+.68*q)*alpha);
 }`});
 const x=new T.Points(geom,mat);x.frustumCulled=false;x.renderOrder=6;world.add(x);return x
}
// Entrained air below the same breaking shoulder as the surface foam.
// Seeds live in vessel coordinates and use the green wake channel. Their
// submergence, rise and dissolution are deterministic when time is sought.
function makeBubbleWake(T,world,uniforms,random){
 const count=7424,g=new T.BufferGeometry(),data=new Float32Array(count*4);
 for(let i=0;i<data.length;i++)data[i]=random();
 g.setAttribute('seed',new T.BufferAttribute(data,4));
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*count),3));
 const m=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
   vertexShader:`
   ${hullWaterline}
   uniform sampler2D wakeHistory,fftField,swellD;
   uniform float t,shipX,shipZ,wakeOn,fftOn,waveGain;
   uniform vec2 resolution;
   attribute vec4 seed;
   varying float opacity,phase;
   void main(){
     float age=fract(.29*t+seed.z);
     float signZ=seed.w<.5?-1.:1.;
     float launch=77.-119.*seed.x;
     float x=launch-12.34*age/.29;
     float eddy=sin(1.61*t+.24*x+.93*signZ);
     float gap=.64+seed.y*seed.y*8.84+1.32*eddy+age*(1.76+1.24*seed.x);
     float z=signZ*(halfBreadth(x)+gap);
     vec2 st=(vec2(x,z)+vec2(528.,168.))/vec2(672.,336.);
     vec2 density=texture2D(wakeHistory,st).rg;
     float air=mix(.29,clamp(.23+.71*density.g+.26*density.r,0.,1.),wakeOn);
     float depth=(.35+8.79*seed.w*seed.w)*sin(3.14159265*age)+.89*seed.y;
     x*=1.007963;
     vec3 P=vec3(shipX+.936*x-.352*z,-depth,shipZ+.352*x+.936*z);
     if(fftOn>.5){
       float wave=texture2D(swellD,P.xz/1600.).x+.8*texture2D(fftField,P.xz/448.).x;
       P.y+=wave*waveGain*exp(-.12*depth);
     }
     vec4 eye=modelViewMatrix*vec4(P,1.);
     float dist=length(eye.xyz);
     gl_Position=projectionMatrix*eye;
     gl_PointSize=clamp(resolution.y*projectionMatrix[1][1]*(.031+.213*seed.x*seed.y)/max(2.,-eye.z),1.,16.);
     opacity=air*smoothstep(.0,.11,age)*(1.-smoothstep(.53,.98,age))*
        exp(-.006*dist)*smoothstep(.018,.79,depth)*(1.-smoothstep(12.,49.,-cameraPosition.y));
     phase=eddy;
   }`,fragmentShader:`
   varying float opacity,phase;
   void main(){
      vec2 uv=gl_PointCoord-.5;
      float r=length(uv*vec2(.96,1.04));
      float edge=1.-smoothstep(.36,.49,r);
      float rim=smoothstep(.14,.36,r)*(.65-.54*uv.y+.14*phase);
      vec3 hue=mix(vec3(.073,.26,.32),vec3(.76,.96,1.),rim);
      gl_FragColor=vec4(hue,min(.78,opacity*edge*(.46+1.21*rim)));
   }`});
 const plume=new T.Points(g,m);plume.frustumCulled=false;plume.renderOrder=6;
 plume.visible=false;world.add(plume);return plume
}
