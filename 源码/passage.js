/* Film-only waterline. A rising surface and small bubbles conceal the cut between
   the external and submerged camera passes, without a full black frame. */
function crossingLayer(T,scene,uniforms){
 uniforms.divePhase={value:0};
 const layer=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,transparent:true,depthTest:false,depthWrite:false,
  vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:marineLighting+`
  uniform float divePhase;
  varying vec2 coord;
  float smoothWave(vec2 p){
    vec2 u=fract(p);
    return n(floor(p)+u*u*(3.-2.*u));
  }
  void main(){
    float p=divePhase;
    vec2 q=coord*vec2(skyRatio,1.);
    float scale=f(q*vec2(7.,4.)+vec2(0.,p*.64));
    float fine=f(q*vec2(24.,18.)+vec2(scale*4.4,-p*.85));
    // Keep the interface a single-valued curve across the lens. Using
    // screen y here previously made separate islands of air in the water.
    vec2 trace=vec2(q.x*5.1+p*1.84,6.4+p*2.21);
    float swell=.71*smoothWave(trace)+.29*smoothWave(trace*2.15);
    float detail=smoothWave(vec2(q.x*39.+swell*5.,8.-p*6.));
    float edge=swell*.185+detail*.012+.025*sin(q.x*8.4+6.9*p);
    float surface=smoothstep(-.50,-.014,p)*1.47-.25+edge;
    float d=coord.y-surface;
    float layer=1.-smoothstep(-.017,.006,d);
    // Meniscus, with reflected sky on the lip and a narrow dark band below.
    float lip=exp(-abs(d-.003)*217.);
    float trough=exp(-abs(d+.007)*158.);
    float mist=(.53+.47*fine)*smoothstep(-.48,-.078,p);
    vec3 water=mix(vec3(.006,.069,.121),vec3(.103,.424,.486),pow(coord.y,1.7)*(.44+.84*fine));
    water+=vec3(.18,.386,.419)*exp(-abs(d)*20.)*(.31+fine);
    water*=1.-.42*trough;
    vec3 reflection=day==2.?vec3(.973,.638,.525):vec3(.967,.934,.841);
    water=mix(water,reflection,lip*(.43+.39*detail));
    float shafts=n(vec2((q.x-.4*coord.y)*41.,p*1.34));
    water+=vec3(.059,.117,.142)*shafts*coord.y;
    float spray=0.;
    for(int k=0;k<3;k++){
      float i=float(k);
      vec2 grid=q*(12.+i*17.)+vec2(scale*1.2,-p*(5.+i*3.));
      vec2 cell=floor(grid);
      float h=n(cell+i*19.);
      vec2 delta=fract(grid)-.5+(vec2(n(cell+1.),n(cell+7.))-.5)*.65;
      float radius=.048+.087*n(cell+17.);
      float r=length(delta*vec2(.91,1.12));
      spray+=smoothstep(.7,1.,h)*(.4*exp(-r*25.)+.46*exp(-abs(r-radius)*74.)*smoothstep(-.05,.094,delta.y));
    }
    water+=vec3(.58,.93,1.)*(spray+.074*mist);
    float alpha=max(layer,lip*.71)*(1.-smoothstep(.046,.795,p));
    gl_FragColor=vec4(water,alpha);
  }`
 }));
 layer.frustumCulled=false;layer.renderOrder=25;scene.add(layer);
 return p=>{layer.visible=!window.opticalDive&&!window.splitLens&&p>-.5&&p<.8;uniforms.divePhase.value=p}
}