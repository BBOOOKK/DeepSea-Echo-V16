/* Ocean in ship units, approx 2 scene units / metre. 2-D inverse FFT.
   RG and BA each carry one complex transform. No shader downloads. */
function oceanSpectrum(T,gl,uniforms){
  const N=256;
  const samples=[];
  const empty=()=>({value:zero});
  const zero=new T.DataTexture(new Uint8Array([0,0,0,0]),1,1);
  zero.needsUpdate=true;
  Object.assign(uniforms,{fftField:empty(),fftNormals:empty(),swellD:empty(),swellN:empty(),windD:empty(),windN:empty(),
      extraBands:{value:0},fftOn:{value:0},waveGain:{value:1}});
  const gpu=gl.capabilities.isWebGL2&&gl.getContext().getExtension('EXT_color_buffer_float');
  if(!gpu)return {step(){},available:false};
  function band(L,energyScale,low,damping,code,field,normals){
  const unit=2*Math.PI/L;
  // Directional seed, suppressed DC and Nyquist bins. Normalise significant height separately.
  const seed=new Float32Array(N*N*4),r=rng(code),ks=i=>unit*(i<N/2?i:i-N);
  let total=0;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const a=ks(i),b=ks(j),k=Math.hypot(a,b),o=(j*N+i)*4;
    if(!k||i===128||j===128)continue;
    const d=(.74*a+.6726*b)/k;
    const spectral=Math.exp(-((low/k)**2))*Math.exp(-((damping*k)**2))/k**4;
    const energy=spectral*(.12+.88*d*d)*(d>0?1:.12);
    const amp=Math.sqrt(-Math.log(1-r())*energy),phase=r()*Math.PI*2;
    seed[o]=amp*Math.cos(phase);seed[o+1]=amp*Math.sin(phase);
    seed[o+2]=Math.sqrt(19.62*k);seed[o+3]=k;
    total+=amp*amp*2;
  }
  for(let i=0;i<seed.length;i+=4){seed[i]*=energyScale/Math.sqrt(total);seed[i+1]*=energyScale/Math.sqrt(total)}
  // Keep only the energetic long modes for a cheap, lag-free hull response.
  // A distributed sample along the keel damps wavelengths shorter than the ship.
  if(L>200)for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const o=4*(j*N+i), k=seed[o+3];
    if(k>0&&k<.132&&Math.hypot(seed[o],seed[o+1])>.006){
      const x=ks(i),z=ks(j);
      samples.push({x,z,phase:-(x+z)*L/(2*N),w:seed[o+2],a:seed[o]*2,b:seed[o+1]*2,long:L>1000})
    }
  }
  const seedTex=new T.DataTexture(seed,N,N,T.RGBAFormat,T.FloatType);seedTex.needsUpdate=true;
  const buffers=Array.from({length:3},(_,i)=>new T.WebGLRenderTarget(N,N,{
     type:T.HalfFloatType,depthBuffer:false,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping,
     minFilter:i===2?T.LinearMipmapLinearFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:i===2
  }));
  const stage=new T.Scene,cam=new T.Camera;
  const u={initial:{value:seedTex},waveTime:{value:0},source:{value:null},halfSpan:{value:1},vertical:{value:false},gain:uniforms.waveGain};
  function shader(fragmentShader){
    return new T.ShaderMaterial({uniforms:u,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,fragmentShader:
    'uniform sampler2D initial,source;uniform float waveTime,gain;uniform int halfSpan;uniform bool vertical;'+fragmentShader})
  }
  const evolve=shader(`
   void main(){
     ivec2 i=ivec2(gl_FragCoord.xy);
     vec4 a=texelFetch(initial,i,0),b=texelFetch(initial,(256-i)%256,0);
     vec2 k=vec2((i+128)%256-128);
     vec2 dir=k/max(1.,length(k));
     float angle=waveTime*a.z,co=cos(angle),si=sin(angle);
     vec2 h=vec2((a.x+b.x)*co+(a.y+b.y)*si,(a.y-b.y)*co+(b.x-a.x)*si);
     vec2 ih=vec2(-h.y,h.x);
     gl_FragColor=vec4(h+ih*a.w,ih*dir.x-h*dir.y);
   }`);
  // Ascending radix-2 butterflies. Bit reversal only on the first pass of each axis.
  const transform=shader(`
   int rev8(int x){
     x=((x&85)<<1)|((x>>1)&85);
     x=((x&51)<<2)|((x>>2)&51);
     return ((x&15)<<4)|(x>>4);
   }
   void main(){
     ivec2 at=ivec2(gl_FragCoord.xy);
     int k=vertical?at.y:at.x;
     int lo=k & (~halfSpan), hi=lo+halfSpan;
     if(halfSpan==1){lo=rev8(lo);hi=rev8(hi);}
     vec4 a=texelFetch(source,vertical?ivec2(at.x,lo):ivec2(lo,at.y),0);
     vec4 b=texelFetch(source,vertical?ivec2(at.x,hi):ivec2(hi,at.y),0);
     float phi=3.14159265*float(k%(2*halfSpan))/float(halfSpan);
     gl_FragColor=a+b*cos(phi)+b.yxwz*vec4(-1.,1.,-1.,1.)*sin(phi);
   }`);
  const normal=shader(`
    vec3 sampleD(ivec2 offset){
      vec4 q=texelFetch(source,(ivec2(gl_FragCoord.xy)+offset+256)%256,0);
      return gain*vec3(q.b*1.54,q.r,q.a*1.54);
    }
    void main(){
      vec3 tx=vec3(1.,0.,0.)+(sampleD(ivec2(1,0))-sampleD(ivec2(-1,0)))/${(L*2/N).toFixed(4)};
      vec3 tz=vec3(0.,0.,1.)+(sampleD(ivec2(0,1))-sampleD(ivec2(0,-1)))/${(L*2/N).toFixed(4)};
      vec3 v=cross(tz,tx);
      gl_FragColor=vec4(normalize(v).xz,1.-v.y,texelFetch(source,ivec2(gl_FragCoord.xy),0).r*gain);
    }`);
  const tile=new T.Mesh(new T.PlaneGeometry(2,2),evolve);tile.frustumCulled=false;stage.add(tile);
  function pass(mat,to){tile.material=mat;gl.setRenderTarget(buffers[to]);gl.render(stage,cam)}
  function step(t,on){

    if(!on)return;
    const prior=gl.getRenderTarget();
    u.waveTime.value=t;u.source.value=null;pass(evolve,0);
    let read=0;
    for(let axis=0;axis<2;axis++){
      u.vertical.value=axis===1;
      for(let span=1;span<256;span*=2){
        u.halfSpan.value=span;u.source.value=buffers[read].texture;pass(transform,1-read);read=1-read
      }
    }
    u.source.value=buffers[read].texture;pass(normal,2);gl.setRenderTarget(prior);
    field.value=buffers[read].texture;normals.value=buffers[2].texture
  }
  return step;
  }
  const main=band(448,.704,.071,.935,724572,uniforms.fftField,uniforms.fftNormals);
  const swell=band(1600,.756,.019,17.2,16201,uniforms.swellD,uniforms.swellN);
  const wind=band(104,.074,.665,.215,51377,uniforms.windD,uniforms.windN);
  function step(t,level){
    uniforms.fftOn.value=level>0?1:0;
    uniforms.extraBands.value=level===2?1:0;
    main(t,level>0);
    if(level===2){swell(t,true);wind(t,true)}
  }
  function hull(x,z,t){
    let y=0,y1=0,y2=0;
    for(const m of samples){
      if(m.long&&!uniforms.extraBands.value)continue;
      let a=x*m.x+z*m.z+m.phase-t*m.w,
          h=m.a*Math.cos(a)-m.b*Math.sin(a),
          dh=-m.a*Math.sin(a)-m.b*Math.cos(a),
          lineK=.936*m.x+.352*m.z,beamK=-.352*m.x+.936*m.z;
      let response= Math.exp(-.5*((lineK*41)**2+(beamK*10)**2));
      y+=response*h;y1+=dh*lineK*response;y2+=dh*beamK*response
    }
    return [y*.87,Math.max(-.024,Math.min(.024,y1)),Math.max(-.031,Math.min(.031,-y2*.79))]
  }
  // During a split-lens shot, sample a narrow strip of the *current*
  // three wave fields, with two inverse horizontal displacement iterations.
  // No additional draw, allocation or GPU readback during normal operation.
  let readStrip;
  function makeStrip(){
    const n=385;
    const strip=new T.WebGLRenderTarget(n,1,{type:T.UnsignedByteType,minFilter:T.NearestFilter,magFilter:T.NearestFilter,depthBuffer:false});
    const scene=new T.Scene(),view=new T.Camera();
    const center={value:new T.Vector2()},across={value:new T.Vector2()};
    const program=new T.ShaderMaterial({
      depthWrite:false,depthTest:false,
      uniforms:{...uniforms,center,across},
      vertexShader:'void main(){ gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader:`
        uniform sampler2D fftField,windD,swellD,slopeMap;
        uniform vec2 center,across;
        uniform float t,extraBands,waveGain;
        vec3 displace(vec2 q){
          vec4 a=texture2D(fftField,q/448.);
          if(extraBands>.5)a+=texture2D(windD,q/104.)+texture2D(swellD,q/1600.);
          return waveGain*vec3(1.54*a.b,1.54*a.a,a.r);
        }
        void main(){
          vec2 p=center+across*((gl_FragCoord.x-.5)/384.-.5);
          vec2 q=p-displace(p).xy;
          q=p-displace(q).xy;
          vec3 field=displace(q);
          vec2 grain=texture2D(slopeMap,(q-vec2(1.66,.82)*t)/94.).rg-.5;
          vec2 fleck=texture2D(slopeMap,(mat2(.36,-.93,.93,.36)*q+vec2(-.49,.27)*t)/28.).rg-.5;
          float a=clamp(.5+field.z/16.,.0,.9999)*255.;
          gl_FragColor=vec4(floor(a)/255.,fract(a),.5+grain.x,.5+fleck.y);
        }`});
    const plane=new T.Mesh(new T.PlaneGeometry(2,2),program);
    plane.frustumCulled=false;scene.add(plane);
    const line=new Uint8Array(n*4),values=new Float32Array(n);
    return camera=>{
      // One focal plane at a 9-metre range, measured across the image.
      const direction=camera.getWorldDirection(new T.Vector3());
      const right=new T.Vector3().setFromMatrixColumn(camera.matrixWorld,0);
      const width=36*camera.aspect*Math.tan(camera.fov*Math.PI/360);
      const pos=camera.position,run=uniforms.route.value;
      center.value.set(pos.x+18*direction.x+.936*run,pos.z+18*direction.z+.352*run);
      across.value.set(width*right.x,width*right.z);
      const prior=gl.getRenderTarget();
      gl.setRenderTarget(strip);gl.render(scene,view);
      gl.readRenderTargetPixels(strip,0,0,n,1,line);
      gl.setRenderTarget(prior);
      let avg=0;
      for(let i=0;i<n;i++){
        const k=4*i;
        values[i]=16*((line[k]+line[k+1]/255)/255-.5);
        avg+=values[i]/n
      }
      // Remove common heave already represented by the downward camera
      // movement. Compress only extremes to preserve both sides of the cut.
      for(let i=0;i<n;i++){
        let delta=values[i]-.88*avg;
        const cap=(line[4*i+2]-127)*.000093+(line[4*i+3]-127)*.000041;
        values[i]=-.081*Math.tanh(delta*.954)-cap;
      }
      return values
    }
  }
  return {step,hull,waveStrip(camera){return (readStrip??=makeStrip())(camera)},available:true}
}