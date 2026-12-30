const marineWater=marineLighting+`
uniform sampler2D reflected,fftNormals,swellN,windN,wakeHistory;
uniform float wakeOn;
uniform sampler2D sunDepth;
uniform mat4 sunMatrix;
uniform float useShipShadow;
#include <packing>
float visibility(vec2 p,float d){
 return step(d,unpackRGBAToDepth(texture2D(sunDepth,p)));
}
float vesselShade(vec3 world){
 vec3 p=(sunMatrix*vec4(world,1.)).xyz;
 float edge=max(abs(p.x-.5),abs(p.y-.5));
 if(edge>.499)return 0.;
 float d=p.z-.00038;
 vec2 e=vec2(.00068,0.);
 float openSea=.25*(visibility(p.xy+e.xy,d)+visibility(p.xy-e.xy,d)+visibility(p.xy+e.yx,d)+visibility(p.xy-e.yx,d));
 return (1.-openSea)*(1.-smoothstep(.46,.498,edge));
}
uniform float extraBands;
uniform vec2 resolution;
uniform float shipSize;
varying vec3 pos;
varying vec2 coord;
float sq(float a){return a*a;}
void main(){
 vec2 g=coord+vec2(.936,.352)*route;
 vec3 eye=normalize(cameraPosition-pos);
 float dist=length(cameraPosition-pos);
 float u=dot(g,vec2(.032,.026))-t*.889,v=dot(g,vec2(-.058,.038))-t*1.165;
 float lod=smoothstep(560.,3450.,dist);
 vec4 fft=texture2D(fftNormals,g/448.)*fftOn;
 vec4 longS=vec4(0.),gust=vec4(0.);
 if(extraBands>.5){
   longS=texture2D(swellN,g/1600.);
   gust=texture2D(windN,g/104.);
 }
 vec2 slope=-.705*vec2(.032,.026)*cos(u)-.372*vec2(-.058,.038)*cos(v)-.411*vec2(.032,.026)*cos(2.21*u+.3*sin(v));
 if(fftOn<.5)slope-=vec2(.063,.049)*cos(dot(g,vec2(.107,.083))-t*1.66)+vec2(.015,-.034)*cos(dot(g,vec2(.08,-.179))+t*1.94);
 // Independent ripples in three wind bands. Filter towards the horizon.
 vec2 drift=vec2(sin(.06*g.y+t*.445),cos(.107*g.x-.63*t));
 vec2 l0=texture2D(slopeMap,(g+3.7*drift+vec2(-2.,-1.52)*t)/308.).rg-.5;
 vec2 l1=texture2D(slopeMap,(mat2(.80,.6,-.6,.80)*g+.88*drift+vec2(-1.66,-.82)*t)/94.).rg-.5;
 vec2 l2=texture2D(slopeMap,(mat2(.36,-.93,.93,.36)*g+vec2(-.49,.27)*t)/28.).rg-.5;
 vec2 small=(l0*.315+l1*.214+l2*.126)*sqrt(waveGain);
 float windMod=1.+.15*sin(.015*g.x+.023*g.y-.21*t)+.091*longS.a;
 vec2 normalXZ=(fft.xy*.921+slope*waveGain*(1.-extraBands)+longS.xy+gust.xy*.69*windMod+small*(1.-.38*extraBands)*windMod)*(1.-.78*lod);
 // A final band of wind ripples is filtered out when its projected spacing
 // falls below the pixel footprint. Its mean energy feeds the broad sun lobe.
 float slopeCut=1.-smoothstep(.29,2.2,length(fwidth(g)));
 if(cinematic>.5 && dist<975.){
    vec2 capillary=texture2D(slopeMap,(g*.789+drift*.49-vec2(.27,.118)*t)/10.47).rg-.5;
    float gustMask=n(g*.016+t*vec2(.015,-.027));
    normalXZ+=capillary*slopeCut*sqrt(waveGain)*(.069+.115*gustMask)*(1.-smoothstep(600.,975.,dist));
    normalXZ+=gust.xy*.25*(1.-smoothstep(430.,960.,dist));
 }
 vec2 delta=(coord-vec2(shipX,shipZ))/shipSize;
 vec2 m=vec2(.936*delta.x+.352*delta.y,-.352*delta.x+.936*delta.y);
 m.x/=1.007963;
 float aft=max(0.,100.-m.x),side=abs(m.y);
 // Contact spans the entire transom. Fast outward streaks start at its
 // corners and merge with the two propeller wash streams a few metres aft.
 float backEdge=m.x+103.+dot(pos.xz-coord,vec2(.929,.349));
 float skirt=exp(-sq((backEdge+.7*drift.x)/2.47))*(1.-smoothstep(13.9,17.2,side));
 float eddies=exp(-sq((side-13.9+.125*backEdge+1.91*drift.y)/2.48))*exp(-sq(backEdge/14.2));
 normalXZ+=travel*(skirt*.27+eddies*.23)*(small*1.26+drift*.24);
 float ridge=side-(.283*aft+2.7),prop=side-8.+2.1*sin(m.x*.07+t*1.7);
 float bow=exp(-sq(ridge/(6.9+.035*aft)))*smoothstep(1.,21.,aft)*exp(-.004*aft)*travel;
 float churn=exp(-sq(prop/(6.+.048*aft)))*smoothstep(187.,222.,aft)*exp(-.0038*(aft-202.))*travel;
 float wakePhase=.65*ridge-.3*t;
 normalXZ+=vec2(-.1,.275*sign(m.y))*sin(wakePhase)*bow;
 normalXZ+=churn*.084*drift;
 vec2 turbulence=vec2(0.);
 if(wakeOn>.5){
   vec2 uvw=(m+vec2(528.,168.)+fft.xy*4.7+drift*.82)/vec2(672.,336.);
   turbulence=texture2D(wakeHistory,uvw).rg;
   normalXZ=normalXZ*(1.-.285*turbulence.g)+small*.55*turbulence.r;
   float kel=side-.326*aft;
   float envelope=exp(-.00087*kel*kel)*smoothstep(50.,115.,aft)*exp(-max(aft-180.,0.)*.0028);
   float lateral=(.119*sin(.28*kel+.3*t)+.093*sin(.464*kel-.22*t))*envelope;
   normalXZ+=lateral*vec2(.305-.352*sign(m.y),.115+.936*sign(m.y));
   float age=max(0.,-backEdge-.9),width=8.+age*.17,k=.12885;
   float train=smoothstep(0.,24.,age)*exp(-.0063*age-.72*side*side/(width*width));
   float phase=k*(age+.46*side*side/(31.+age));
   vec2 derivative=vec2(-1.+.46*sq(side/(31.+age)),.92*m.y/(31.+age));
   normalXZ+=mat2(.936,.352,-.352,.936)*derivative*k*train*(.41*sin(phase)+.28*sin(phase*2.));
 }
 // Recover the displaced surface station so long swells cannot drag
 // the contact shadow or reflection off the independently moving hull.
 vec2 waterline=m+mat2(.936,-.352,.352,.936)*(pos.xz-coord)/vec2(1.007963,1.)/shipSize;
 float halfBeam=halfBreadth(waterline.x);
 float shellGap=abs(waterline.y)-halfBeam;
 float liftSheet=0.;
 if(cinematic>.5 && m.x>34. && m.x<99. && side<33.){
   float edge=shellGap-.86;
   liftSheet=bowSheet(waterline.x,waterline.y,t)*exp(-.136*edge*edge)*sqrt(waveGain)*travel;
   float rake=.73*smoothstep(41.,91.,waterline.x);
   normalXZ+=mat2(.936,.352,-.352,.936)*vec2(rake,sign(waterline.y))*.341*liftSheet*edge;
 }
 float pressure=side-.204*aft-5.6;
 float rollFace=exp(-.047*pressure*pressure)*smoothstep(1.,17.,aft)*exp(-.008*max(0.,aft-23.))*travel;
 if(cinematic>.5){
   vec2 frontNormal=vec2(.191-.352*sign(m.y),.072+.936*sign(m.y));
   normalXZ+=frontNormal*pressure*.142*rollFace*sqrt(waveGain);
 }
 // The harbour apron shoals over the last 80 scene units. Keep the
 // oscillation in phase with the displaced mesh; only whitewater breaks up.
 float bank=0.,breaker=0.,shallows=0.,revetment=0.,reflux=0.;
 if(campusHaze>.001&&coord.y< -24.){
   float shoreZ=coord.y+194.;
   float along=.112*coord.x+.28*t;
   float phase=.45*shoreZ+2.19*t+.88*sin(along);
   float wash=4.1*(n(coord*vec2(.034,.068)+vec2(.022*t,.076*t))-.5);
   bank=campusHaze*(1.-smoothstep(1.,81.,abs(shoreZ)));
   shallows=campusHaze*(1.-smoothstep(6.,165.,abs(shoreZ+5.*wash)));
   revetment=bank*exp(-sq((shoreZ-2.4+wash)/6.63));
   // Thin receding foam filaments run seaward between the stone blocks.
   float returning=.332*shoreZ-1.53*t+1.74*sin(.21*coord.x+.76*cos(phase));
   reflux=bank*bank*exp(-sq((shoreZ-6.1+wash)/15.2))*smoothstep(.23,.85,cos(returning));
   float slopeBank=.41*cos(phase)+.188*sin(2.*phase);
   normalXZ.y+=.073*reflux*sin(returning+.54*phase);
   normalXZ-=bank*sqrt(waveGain)*slopeBank*vec2(.09856*cos(along),.45);
   normalXZ+=revetment*(drift*.063+small*.86);
   breaker=bank*bank*smoothstep(.54,.956,sin(phase+.32*wash+.77*fft.y));
 }
 vec3 normal=normalize(vec3(normalXZ.x,1.,normalXZ.y));
 if(under==1.){
   // Ignore back-facing patches below the split lens. They used to paint
   // an opaque cyan strip over the moving hull during the crossing.
   if(wetLens>.5 && cameraPosition.y> -3. && eye.y>0.)discard;
   vec3 c=mix(vec3(.008,.131,.196),vec3(.024,.324,.425),smoothstep(-1050.,880.,pos.z));
   float light=pow(sat(dot(normalize(-eye+vec3(normalXZ.x,0.,normalXZ.y)),normalize(vec3(.75*sunWorld.x,.68,.75*sunWorld.z)))),28.);
   c+=vec3(.13,.395,.429)*(.18+light)*(.64+smoothstep(-.09,.15,normalXZ.y));
   float windowLight=pow(sat(dot(-eye,normalize(vec3(.75*sunWorld.x,.68,.75*sunWorld.z)))),19.);
   float patchLight=n(g*.012+vec2(-t*.096,.021*t))*.71+n(g*.056)*.29;
   c+=vec3(.25,.506,.545)*windowLight*(.27+.84*patchLight);
   if(cinematic>.5){
      // Shade the underside of tilted faces and limit overexposure of the solar image.
      float lens=dot(-eye,normal);
      c*=.88+.22*smoothstep(-.012,.36,lens);
      // An oblique view of an entrained bubble veil softens the sky
      // under the wind-facing wave. Project the caustic through the
      // same normals that refract the outside world.
      float fold=clamp(fft.b+.41*gust.b+.28*longS.b,.0,1.);
      vec2 ridge=(g+1.36*normalXZ)*vec2(.442,.789)-t*vec2(.39,.23);
      float filament=1.-smoothstep(.042,.197,abs(n(ridge)-.49));
      float bubbles=smoothstep(.16,.56,fold)*(.41+.59*filament);
      float depthLit=exp(-.032*abs(cameraPosition.y));
      c=mix(c,vec3(.286,.694,.719),bubbles*depthLit*.31);
      c+=vec3(.012,.052,.056)*filament*depthLit*smoothstep(.38,.71,lens);
      c+=vec3(.045,.161,.17)*smoothstep(.21,.51,fft.b+gust.b*.5)*(.54+windowLight);
      c=min(c,vec3(.77))+.23*(1.-exp(-max(c-.77,vec3(0.))*4.35));
   }
   // Snell window. Outside the escape cone, neighbouring facets
   // reflect the water column; inside it they transmit the sky.
   float angle=sat(dot(-eye,normal));
   float coneCos=sqrt(1.-1./(1.333*1.333));
   float coneWidth=.021+clamp(.63*fwidth(angle),.003,.059);
   float edge=smoothstep(coneCos-coneWidth,coneCos+coneWidth,angle);
   vec3 skyRay=refract(-eye,-normal,1.333);
   float shine=pow(sat(dot(skyRay,sunWorld)),96.);
   vec3 flooded=vec3(.215,.695,.79)+sunlightColor()*(.07+.47*shine);
   float band=n(g*vec2(.086,.158)+fft.xy*2.41+vec2(t*.12,-t*.43));
   float joints=1.-smoothstep(.009,.13,abs(band-.51));
   float bleed=smoothstep(.18,.61,angle);
   c*=.82+.14*bleed;
   c+=vec3(.014,.108,.145)*joints*(.41+.61*bleed);
   c=mix(c,flooded,edge*(.53+.32*band));
   c=mix(c,watercol(gl_FragCoord.y/resolution.y,gl_FragCoord.x/resolution.x),max(1.-smoothstep(.001,.142,-eye.y),smoothstep(520.,min(3680.,1070.+abs(cameraPosition.y)*7.2),dist)));
   // As the lens clears the interface, light is cut off under the
   // shadow of the research vessel. A tilted, decaying volume of bubbles
   // stays below the crest, without introducing a second flat horizon.
   if(cinematic>.5){
     float keelShade=smoothstep(-106.,-85.,waterline.x)*(1.-smoothstep(70.,99.,waterline.x))*
        (1.-smoothstep(-1.,11.,shellGap+2.36*normalXZ.y));
     float shear=n(g*vec2(.14,.32)+vec2(1.31*t,-.64*t)+1.9*normalXZ);
     float scatter17=smoothstep(.18,.67,fft.b+.47*gust.b+.28*longS.b)*(.34+.66*shear);
     float column=exp(-.054*abs(cameraPosition.y)-.009*dist);
     c*=1.-.51*keelShade*(1.-.47*edge);
     c+=vec3(.082,.163,.161)*column*scatter17*bleed;
     // Inside the boat shadow, retain the same subsurface wake density
     // visible just before immersion. Attenuate as it drifts astern.
     float entrained18=sat(.81*turbulence.g+.16*turbulence.r);
     float drift18=n(vec2(.186*(waterline.x+12.34*t),.67*shellGap)+.73*fft.xy);
     c+=vec3(.176,.365,.352)*entrained18*column*(.42+.58*drift18);
     float upBlend=smoothstep(-.11,.18,-eye.y+.046*(band-.5));
     c=mix(watercol(gl_FragCoord.y/resolution.y,gl_FragCoord.x/resolution.x),c,.28+.72*upBlend);
   }
   vec3 extinction=exp(-max(0.,-cameraPosition.y)*vec3(.0043,.0021,.00135));
   gl_FragColor=vec4(c*extinction+vec3(.001,.022,.032)*(1.-extinction),1.);return;
 }
 float shade=useShipShadow>.5?vesselShade(pos)*(.61+.39*smoothstep(.014,.27,sunWorld.y))*exp(-.0041*max(0.,length(coord-vec2(shipX,shipZ))-85.)):0.;
 float cosI=sat(dot(eye,normal));
 vec3 R=reflect(-eye,normal);
 // Reflections below the horizon are broken by neighbouring wave faces.
 float occlusion=smoothstep(-.23,.081,R.y);
 R.y=max(.0001,R.y);R=normalize(R);
 vec3 skyBounce=air(normalize(R),3.49+1.68*lod);
 float fresnel=.021+.979*pow(1.-cosI,5.);
 vec3 deep=day==1.?vec3(.002,.093,.174):day==0.?vec3(.006,.079,.136):vec3(.016,.049,.112);
 vec3 scatter=day==1.?vec3(.009,.318,.375):day==0.?vec3(.018,.232,.248):vec3(.028,.133,.196);
 float back=pow(sat(dot(-eye,sunWorld)),4.);
 float incidence=dot(normal,sunWorld);
 float waveShadow=smoothstep(-.046,.112,incidence+.008*pos.y);
 // Drive the crest from one optical path. Shadowed ridges scatter only
 // diffuse sky light. The narrow transmitted rim requires a grazing sun,
 // a thin crest, and alignment of the swell with the incident direction.
 float grazing=1.-smoothstep(.08,.74,sunWorld.y);
 float cold=day==1.?1.:day==0.?.52:.31;
 float daylight=(.19+.81*waveShadow)*(1.-.89*shade);
 float grazingLight=mix(daylight,(1.-shade)*(.25+.75*waveShadow),grazing*back);
 float crest=smoothstep(.02,2.18,pos.y)*(.17+.83*back);
 float thickness=smoothstep(.119,.49,fft.b+gust.b*.42+longS.b*.74);
 float thinLip=thickness*smoothstep(-.44,1.59,pos.y);
 float transmission=thinLip*(.16*daylight+.84*back*(1.-shade));
 float waterLight=(.18+.82*cold)*(.53+.47*daylight);
 vec3 water=mix(deep,scatter,.079+waterLight*(.38*crest+.23*transmission));
 // Across-shore attenuation. Blend suspended mineral colour and dark
 // submerged rocks in a fixed depth field so they remain visible from above.
 float coastZ=coord.y+194.;
 if(shallows>.001){
    vec2 bed=coord+normalXZ*clamp(.23*coastZ,.35,13.);
    float shoal=n(bed*vec2(.021,.062))+n(.116*bed)*.34;
    float roughBottom=1.-smoothstep(.34,.76,shoal);
    float height=max(.4,.165*coastZ+3.6*shoal-1.9);
    vec3 trans=exp(-vec3(.21,.089,.068)*height/max(.27,cosI));
    vec3 sand=mix(vec3(.024,.133,.146),vec3(.247,.434,.338),smoothstep(.39,.91,shoal));
    water=mix(water,sand,trans*shallows*.82);
    water+=shallows*vec3(.012,.131,.117)*(.3+.7*(1.-roughBottom));
 }
 // Cool backscatter in suspended bubbles, with a warmer silt band at the rocks.
 water+=shallows*vec3(.017,.069,.051)*(.81+.18*crest);
 water+=bank*bank*vec3(.038,.045,.016)*(.93+.24*drift.x);
 water+=vec3(.065,.179,.151)*(breaker+.52*revetment);
 water+=.047*turbulence.g*vec3(.143,.48,.55);
 if(cinematic>.5){
    float trough=smoothstep(.15,2.1,-pos.y)*(.5+.5*occlusion);
    water*=vec3(.934,1.,1.051)*(1.-.27*trough);
 }
 float amount=(.076+.79*fresnel)*(.3+.7*occlusion)*(day==1.?.85:1.);
 vec3 col=mix(water,skyBounce,amount);
 col+=vec3(.010,.026,.031)*smoothstep(-.4,1.85,pos.y)*(1.-amount)*daylight;
 col=mix(col,vec3(.006,.098,.145),.084*sat(-pos.y));
 float reflectedSun=sat(dot(R,sunWorld));
 // Average the highlight across a pixel footprint to limit temporal sparkle.
 vec3 dx=dFdx(normal),dy=dFdy(normal);
 float variance=clamp(.17*(dot(dx,dx)+dot(dy,dy)),0.,.004);
 float spread=.000215+.000367*lod+variance*.753;
 float glint=pow(reflectedSun,1./spread)*sqrt(.00032/spread);
 vec3 halfway=normalize(eye+sunWorld);
 float facing=sat(dot(halfway,normal));
 float alpha2=.00089+.88*variance+.002*lod;
 float spec=alpha2*alpha2/sq(1.+facing*facing*(alpha2-1.));
 float rim=fresnel*smoothstep(.019,.11,cosI)*smoothstep(-.04,.13,dot(normal,sunWorld));
 float broad=pow(reflectedSun,57.);
 float sunLobe=(glint*1.83+.141*broad+1.28*spec*rim)*occlusion;
 if(cinematic>.5){
   float pearl=pow(reflectedSun,1./(.0011+variance))*sqrt(.0011/(.0011+variance));
   sunLobe+=.38*pearl*occlusion*(.57+.43*fresnel);
   // Suppress glints on wave backs hidden by up-sun facets.
   float horizonMask=smoothstep(-.08,.19,incidence+.029*pos.y);
   float grazingMask=smoothstep(.014,.194,cosI);
   float faceVisibility=(.27+.73*horizonMask)*(.43+.57*grazingMask);
   sunLobe*=faceVisibility;
   col=mix(water, col, .86+.14*smoothstep(-.01,.065,R.y));
 }
 // Wind stretches the unresolved solar image. Slope variance broadens
 // the lobe with distance, preserving energy through the camera pullback.
 vec2 sunDelta=normalXZ-halfway.xz/max(.25,halfway.y);
 vec2 facet=mat2(.824,-.566,.566,.824)*sunDelta;
 float sigma=.00166+.0029*lod+.95*variance;
 float glimmer=exp(-dot(facet*facet,vec2(.69,1.63))/sigma)*(.00166/sigma);
 // Patchy cloud shadow travels with the weather, independent of the
 // wake and the projection. The specular path broadens in wind gusts.
 vec2 cloudG=g*vec2(.00186,.0027)+vec2(-.0037,.0016)*t;
 float sunBreak=smoothstep(.184,.756,n(cloudG)+.28*n(cloudG*3.7));
 float weatherShade=1.-.273*sunBreak;
 col*=vec3(.956,.994,1.02)*(.69+.31*weatherShade);
 float glitter=(.77+.23*waveShadow)*sunLobe+.29*glimmer*rim;
 if(cinematic>.5){
   // The brightest patches move with the wind below the resolution
   // limit. Anisotropy follows the existing long wind direction.
   float veil17=.47+.53*smoothstep(.11,.72,1.-sunBreak);
   float fleck17=smoothstep(.027,.273,incidence)*thinLip*(1.-lod)*daylight;
   float lobe17=exp(-dot(facet*facet,vec2(.18,.64))/(sigma*1.68));
   glitter+=.24*lobe17*veil17*rim*occlusion;
   col+=vec3(.014,.068,.073)*fleck17*(.43+.61*back);
 }
 float glancing=smoothstep(.0,.52,1.-cosI)*(1.-smoothstep(.78,.996,1.-cosI));
 float surfGlint=glimmer*glancing*(.44+sat(incidence))*(1.-.43*lod);
 col+=sunlightColor()*(glitter*(.54+.58*fresnel)+.51*surfGlint)*(1.-shade)*weatherShade;
 // One bounded film of light replaces the old additive blue layers.
 // Warm low-angle transmission follows the colour of the sky behind it.
 vec3 edgeRGB=mix(vec3(.074,.254,.293),vec3(.234,.326,.298)*sunlightColor(),.72*grazing);
 float crestRay=sat(.76*transmission+.22*thinLip*grazingLight*cold);
 col=mix(col,edgeRGB,crestRay*(1.-fresnel)*weatherShade*(.46+.17*cinematic));
 if(cinematic>.5)col*=1.-(.103-.076*waveShadow)*smoothstep(.26,1.94,-pos.y);
 // Atmospheric perspective across distant wavelets.
 vec3 farTint=mix(deep,hazeColor(),day==1.?.48:.72);
 farTint+=sunlightColor()*.15*pow(sat(dot(-eye,sunWorld)),23.);
 col=mix(col,farTint,smoothstep(1230.,10100.,dist)*(pelagic>.5?.86:.35));
 if(cinematic>.5){
   float path=1.-exp(-max(0.,dist-240.)*.000135);
   vec3 maritime=mix(vec3(.238,.39,.507),hazeColor(),.18+.49*back);
   float marineBand=exp(-abs(eye.y)*8.);
   float glimmering=pow(sat(dot(-eye,sunWorld)),7.);
   maritime+=.085*glimmering*sunlightColor()*marineBand;
   col=mix(col,maritime,(.31+.212*marineBand)*path);
 }
 float haze=smoothstep(1900.,10400.,dist);
 if(haze>0.)col=mix(col,air(normalize(vec3(-eye.x,.004,-eye.z)),4.),haze*(pelagic>.5?.3:.21));
 // Extinction at glancing angles along the horizon.
 float seaAir=smoothstep(3450.,9600.,dist);
 float bearing=pow(sat(dot(-eye,sunWorld)),18.);
 vec3 mist=hazeColor()*(day==1.?.862:.892)+.137*sunlightColor()*bearing;
 if(pelagic>.5){
   col=mix(col,mist,.48*seaAir);
   if(dist>5300.)col=mix(col,air(-eye,.4),.899*smoothstep(5300.,9180.,dist));
   col+=vec3(.012,.015,.017)*(n(g*.027+vec2(t*.14,0.))-.5)*smoothstep(590.,2000.,dist)*(1.-seaAir);
 }
 vec2 uv=gl_FragCoord.xy/resolution;
 vec2 offset=(mat3(viewMatrix)*vec3(normal.x,0.,normal.z)).xz*vec2(.081,.201)*(.24+1.12*smoothstep(4.,108.,length(delta)-22.));
 if(cinematic>.5)offset+=vec2(.022,.068)*fft.xy*(.3+.7*smoothstep(15.,105.,side));
 // Anchor the reflected keel to the contact line, then break the
 // reflection into wave facets further from the hull. The same pass
 // carries the coast and its trees, with no extra render target.
 float gap=max(abs(shellGap),max(waterline.x-93.,-103.-waterline.x));
 float hullProx=1.-smoothstep(.9,14.,gap);
 offset*=1.-.84*hullProx;
 offset*=1.-.68*exp(-1.69*gap);
 if(cinematic>.5 && gap<41.){
    // Project heave into screen space at the actual camera distance.
    // Mirror the waterline close to the plating; both coordinates
    // diverge gradually into the rough reflection farther offshore.
    vec3 level=(mat3(viewMatrix)*vec3(0.,pos.y,0.));
    vec2 heave=level.xy*vec2(2.,2.*skyRatio)/max(.001,viewAngle)/max(39.,dist);
    offset-=clamp(heave,vec2(-.043),vec2(.043))*(.39+.42*hullProx)*(1.-smoothstep(18.,41.,gap));
 }
 vec2 mirrorCoord=clamp(uv+offset,.001,.999);
 vec4 mirror=texture2D(reflected,mirrorCoord,.14+.55*thickness-.58*hullProx);
 if(cinematic>.5&&gap<21.){
    // Two rough reflection lobes using the same reflection target.
    vec2 lobe=offset*.55+vec2(.0007,.0012)*drift;
    vec4 tap=texture2D(reflected,clamp(mirrorCoord-lobe,.001,.999),.36+.41*thickness);
    float b=.43*hullProx;
    vec3 radiance=mix(mirror.rgb*mirror.a,tap.rgb*tap.a,b);
    mirror.a=mix(mirror.a,tap.a,b);
    mirror.rgb=radiance/max(.0001,mirror.a);
 }
 float hullFade=exp(-sq(max(0.,abs(m.x)-86.)/32.)-sq(m.y/41.));
 col*=(1.-.28*hullFade)*(1.-vec3(.51,.35,.24)*shade);
 // At steep viewing angles the ship masks diffuse sky as well.
 col*=1.-.133*shade*(1.-fresnel);
 vec3 shipBounce=pow(max(mirror.rgb,vec3(0.)),vec3(.593));
 // Keep the reflected shore dark near the rocks. The roughest areas
 // carry only the mean reflected colour, without bright edge repeats.
 float bound=smoothstep(.0,.036,min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y)));
 float mirrorMix=mirror.a*min(.96,.47+.48*fresnel+.18*hullProx)*(1.-.24*thickness)*bound;
 if(campusHaze>.001){
   float landBounce=campusHaze*(1.-smoothstep(-185.,-7.,coord.y));
   mirrorMix*=1.-landBounce*(.34+.36*thickness);
   col*=1.-.185*bank*bank*(1.-breaker);
   col+=vec3(.036,.104,.087)*reflux;
 }
 vec3 mirrorTint=mix(vec3(.54,.643,.718),vec3(.625,.643,.682)*mix(vec3(1.),sunlightColor(),.49),grazing);
 col=mix(col,shipBounce*mirrorTint+water*.077,mirrorMix);
 // Foam at the waterline, diverging wake, and intermittent breaking crests.
 float contact=exp(-sq(shellGap/(2.57+.026*aft)))*smoothstep(-107.,-100.,waterline.x)*(1.-smoothstep(92.,95.,waterline.x));
 contact=max(contact,skirt);
 // Detached flow and foam islands at the flank. The older sub-surface
 // lane is thinner, bluer and less reflective than fresh entrained air.
 float amid=travel*smoothstep(-103.,-64.,waterline.x)*(1.-smoothstep(24.,71.,waterline.x));
 float strake=.5+.5*sin(.14*waterline.x+1.33*t+.67*sign(waterline.y)+1.71*fft.x);
 float thin=amid*(1.-smoothstep(.9,6.1,abs(shellGap)))*(.51+.44*(1.-strake));
 float blueWake=max(0.,turbulence.g-.73*turbulence.r);
 contact*=1.-.69*thin;
 col=mix(col,col*vec3(.89,1.07,1.03)+vec3(.008,.049,.053),blueWake);
 float flow=travel*12.34;
 vec2 base=vec2(m.x+t*flow,m.y)+drift*1.76;
 float lobes=f(base*vec2(.072,.145)+3.1*fft.xy);
 float veil=f(base*.44+lobes*2.8);
 float cells=texture2D(slopeMap,base/55.).g;
 float lacing=smoothstep(.34,.69,.57*lobes+.25*veil+.18*cells);
 float fold=fft.b+.47*gust.b+.42*longS.b;
 // Whitecaps form in wind patches. The propeller trail has its own
 // lifetime and remains legible in flat conditions.
 float fetch=n(g*vec2(.0068,.0147)+vec2(t*.021,-t*.039));
 float breaking=fold*sqrt(waveGain)*(.73+.49*fetch)+.055*lobes;
 float roughSea=smoothstep(.31,1.34,waveGain);
 float broken=smoothstep(.403,.713,breaking)*smoothstep(.401,.701,veil)*(.029+.971*roughSea);
 // Whitening is concentrated around converging, steep wave faces.
 col+=vec3(.017,.032,.037)*broken*daylight*(1.-lod);
 float wing=side-(.17*aft+6.1);
 float crossWake=exp(-sq(wing/(2.1+.056*aft)))*smoothstep(41.,84.,aft)*exp(-.004*aft);
 float streak=sin(.233*aft-.52*side+5.8*lobes+t*.76);
 float wakeFork=crossWake*travel*(.66+.34*streak);
 float lace=smoothstep(.18,.88,veil+.133*(cells-.5));
 float foamAge=exp(-max(0.,aft-243.)*.0049);
 // Paired helices merge into a dispersed, long-lived bubble plume.
 float wakeDist=max(0.,aft-203.);
 float spiral=sin(.178*wakeDist-2.41*t+.42*side+1.73*lobes);
 float jets=exp(-sq((side-7.76-.032*wakeDist+2.3*spiral)/(2.9+.028*wakeDist)));
 jets*=travel*smoothstep(0.,9.,wakeDist)*exp(-.013*wakeDist);
 float foamSlip=step(.0,-backEdge)*(1.-foamAge);
 float breakup=smoothstep(.17,.63,abs(veil-.43)+.34*cells);
 float stream=smoothstep(.095,1.14,turbulence.r*(.64+lace))*(.35+.73*foamAge);
 stream*=1.-foamSlip*(.26+.44*breakup);
 stream*=.89+.18*lobes;
 stream+=.31*jets*(1.-stream);
 col+=vec3(.011,.063,.056)*jets*(1.-veil);
 float eddy=sin(.071*aft-.84*t+2.17*lobes);
 float wetTrack=exp(-sq((m.y-eddy*2.2)/(6.+.031*aft)))*smoothstep(182.,233.,aft)*foamAge*travel;
 col=mix(col,water*.69+vec3(.055,.196,.216),wetTrack*(.19+.36*veil));
 float foam=sat(contact*(.19+.77*lacing)+bow*(.18+.83*lacing)+churn*(.39+.72*lacing)+broken*.89+wakeFork*lacing+stream*(.39+.67*lace));
 col+=vec3(.046,.12,.138)*turbulence.g*(.55+.67*lobes);
 col+=vec3(.018,.025,.017)*broken;
 col+=vec3(.042,.072,.081)*(bow+churn+wakeFork)*(.43+.57*daylight);
 vec3 froth=day==1.?vec3(.864,.971,1.):day==0.?vec3(.721,.846,.909):vec3(.616,.659,.775);
 // Whitewater breaks up into a fine lace over a more slowly evolving trail.
 float net=smoothstep(.24,.78,veil+.33*(cells-.5));
 float flecks=smoothstep(.42,.57,abs(lobes-.5)+.51*net);
 foam=sat(wetTrack*.66*smoothstep(.21,.79,veil)+foam*(.79+.21*net+.22*flecks)+.21*flecks*(bow+churn+stream));
 if(cinematic>.5){
   // Advect two independent scales of foam along the hull. Foam thins to
   // blue-green bubbles, then fractures into short, wind-aligned strands.
   vec2 filament=base*vec2(.128,.322)+fft.xy*2.06+vec2(.75*lobes,1.3*veil);
   float pockets=n(filament)+.44*n(filament*2.92+vec2(-t*.32,.23*t));
   float threads=1.-smoothstep(.015,.19,abs(pockets-.68));
   float cap=smoothstep(.326,.641,breaking+.026*lobes)*smoothstep(.42,.79,veil)*roughSea;
   float spilling=rollFace*(.33+.69*lobes)+.46*bow+.46*churn+.39*turbulence.r;
   spilling*=1.-.39*foamSlip;
   cap*=.69+.31*waveShadow;
   float wash=sat(spilling*(.69+.48*threads)+cap);
   float fluff=(.28+.56*threads+.37*net);
   foam=sat(foam*(.82+.17*threads)+wash*fluff*.89);
   col+=vec3(.037,.115,.127)*wash*(1.-foam)*(.73+.53*net);
   col*=1.-.29*contact*(1.-foam);
   froth*=.893+.133*net+.094*threads;
   // Irregular lip and bubbles are strongest just ahead of the toe of a
   // plunging breaker. Only evaluate the high band inside active foam.
   if((foam>.022||contact>.018)&&dist<940.){
      vec2 q=base*vec2(.97,1.73)+vec2(veil*2.6,lobes*3.17);
      float bead=n(q*2.8+vec2(-t*.81,t*.387));
      float line=1.-smoothstep(.013,.192,abs(.38*n(q)+.62*bead-.51));
      float edge=sat(4.*foam*(1.-foam));
      float liquid=.17+.83*sat(net+.14*threads);
      float tape=contact*smoothstep(.26,.71,liquid);
      float bubble=(line-.47)*edge*slopeCut;
      foam=sat(foam+.36*bubble+.29*tape*(.37+.73*line));
      froth*=.91+.15*line*slopeCut+.108*liquid;
      col+=vec3(.043,.077,.086)*edge*(1.-foam)*liquid;
   }
 }
 // A narrow trough and asymmetric lace keep the transom distinct from
 // the wake even when the viewer looks straight down the centreline.
 float trough=exp(-sq((backEdge+.48*drift.x)/1.25))*(1.-smoothstep(13.8,16.,side));
 float curl=smoothstep(.25,.73,veil+.28*net);
 if(cinematic>.5&&gap<15.){
    float aerated=exp(-.67*gap)*travel;
    float seam=exp(-sq((shellGap-.53*lobes-.42)/(.43+.93*lace)))*hullProx;
    float crestFoam=sat(liftSheet*(.37+.61*veil));
    foam*=1.-.45*aerated;
    foam=sat(foam+(.31*seam+.69*crestFoam)*(.43+.54*curl+.37*flecks));
    col*=1.-vec3(.58,.41,.32)*aerated;
    col+=vec3(.012,.117,.152)*liftSheet*(.29+.74*net);
    froth*=1.-.22*aerated;
    // Thin, cool self-shadow beneath the spilling edge curls aft.
    float surf=exp(-sq((shellGap-1.84-.52*drift.y)/1.21))*travel;
    float capRoll=sat(liftSheet*(.37+.78*lobes)+rollFace*.39);
    float line=smoothstep(.29,.61,capRoll)*surf;
    float head=smoothstep(.0,.59,incidence);
    float underLip=surf*capRoll*(1.-head);
    col*=1.-.31*underLip;
    froth*=1.-vec3(.31,.197,.133)*underLip;
    froth+=line*(.16+.19*net)*sunlightColor()*head*(1.-shade);
    foam=sat(foam+.19*line*flecks-.064*underLip*(1.-net));
 }
 if(cinematic>.5){
   float lineRun=exp(-.31*sq(shellGap-1.3))*amid;
   float reach=.63+.28*lobes+.25*net;
   // The crest follows the pressure shoulder and breaks into shorter
   // filaments under a gust. Keep the dark trough on its seaward side.
   float band15=sat(.61*fft.b+.36*gust.b+.26*longS.b);
   float wake15=sat(.31*rollFace+.34*curl+.46*band15);
   float crest15=lineRun*wake15*travel;
   float lee15=exp(-.58*sq(shellGap-2.44-.37*lobes))*amid*travel;
   foam=sat(foam+crest15*(.17+.41*flecks+.28*net)*(1.-foam));
   froth*=1.-.23*lee15*(1.-smoothstep(.06,.51,incidence));
   col*=1.-vec3(.23,.11,.084)*lee15*(.42+.58*veil);
   col+=vec3(.007,.072,.088)*crest15*(.36+.64*daylight)*(1.-shade);
   foam*=1.-.44*thin*reach;
   col+=lineRun*(1.-foam)*vec3(.005,.042,.051)*sat(veil+blueWake);
   // Cool diffuse light coming back through an aerated crest before it
   // is capped by whitewater. Foam and the wake cast the same sun shadow.
   float translucent=sat(liftSheet*rollFace+blueWake*.38)*sat(1.-foam);
   col+=translucent*vec3(.021,.113,.096)*(.41+.59*daylight)*(1.-.73*shade);
   froth*=1.-.21*thin*(1.-net);
 }
 foam*=1.-.59*trough;
 foam=sat(foam+(.34*skirt+.41*eddies)*curl*travel);
 float spill=(.88*breaker+.81*revetment)*(.67+.33*sqrt(waveGain));
 foam=sat(foam+spill*(.19+.42*lace+.46*net)+.17*bank*bank*flecks
          +reflux*(.08+.42*lace+.26*net)+revetment*flecks*.44);
 // The shoulder breaks first. A receding water film exposes the
 // central strakes, leaving ribbons of dissolved air and a compact crest.
 float flare16=amid*exp(-sq(shellGap/(7.7+1.42*strake)));
 float stretch16=sin(.378*waterline.x+3.6*t+.8*sign(waterline.y));
 float strand16=smoothstep(.46,.92,net+.14*stretch16+.196*lace);
 float detach16=flare16*(.78-.47*strand16)*sat(1.-spill);
 foam*=1.-detach16;
 froth*=1.-.39*detach16;
 col=mix(col,col*vec3(.85,.95,1.06)+vec3(.003,.026,.032),
          detach16*(.6+.31*blueWake));
 float flank16=exp(-sq((shellGap-1.91-.61*net)/.72))*liftSheet*travel;
 foam=sat(foam+.27*flank16*(.15+.85*strand16));
 if(cinematic>.5){
    // Entrained air below the shoulder thins into braided streaks.
    // shellGap is measured from the displaced hull and signed by side.
    float clearing17=exp(-sq((shellGap-3.26-.95*lobes)/2.38))*amid*travel;
    float line17=sin(.531*waterline.x+4.2*t+1.7*lobes+.76*shellGap);
    float slip17=exp(-sq((shellGap-1.34-1.16*line17-.42*fft.x)/.67))*travel;
    float crown17=sat(liftSheet+.27*rollFace)*smoothstep(.11,.84,curl+.32*lace);
    float crest17=sat(.59*slip17+.37*clearing17)*crown17;
    float recede17=clearing17*(1.-smoothstep(.31,.71,veil+.14*line17));
    foam*=1.-.39*recede17;
    foam=sat(foam+.73*crest17*(.42+.57*flecks));
    col+=vec3(.008,.091,.083)*(1.-shade)*(.48*recede17+.73*crest17);
    froth*=1.-vec3(.21,.13,.094)*recede17;
    // Neighbouring streams have different lifetimes. Stretch crests
    // with the vessel speed and preserve gaps in newly aerated streaks.
    float slip18=n(vec2(.127*(waterline.x+12.34*t),.87*shellGap)+1.31*fft.xy);
    float fingers18=smoothstep(.39,.83,.71*slip18+.29*lace);
    float patch18=amid*travel*exp(-.071*sq(shellGap-3.71));
    foam*=1.-patch18*(.19+.31*(1.-fingers18))*(1.-crown17*.57);
    foam=sat(foam+.35*patch18*fingers18*turbulence.r);
    col+=vec3(.006,.068,.084)*patch18*turbulence.g*(1.-foam);
    // Warm narrow rims catch low-angle light, leaving the troughs cool.
    froth+=sunlightColor()*(1.-shade)*crown17*rim*(.11+.27*flecks);
 }
 col*=1.-.23*revetment*(1.-net);
 col*=1.-.45*trough;
 froth*=1.-.39*trough-.075*skirt;
 froth*=mix(vec3(1.),vec3(.61,.74,.85),shade);
 froth*=.80+.20*weatherShade;
 froth*=mix(vec3(.83,.88,.95),vec3(1.),sunWorld.y+.29*waveShadow);
 float lipShade=1.-smoothstep(.16,.78,incidence);
 froth*=mix(vec3(1.038,1.018,1.),vec3(.762,.85,.943),lipShade);
 if(day!=1.)froth+=sunlightColor()*.16*sat(incidence)*(1.-shade);
 froth+=.074*sunlightColor()*back*(1.-shade);
 col=mix(col,froth*(.77+.32*veil),foam*(1.-lod));
 if(cinematic>.5){
   // Compress highlights without dulling the reflected solar path.
   // A restrained shoulder and deeper blue in the troughs.
   col=mix(col,vec3(.006,.021,.037)+col*vec3(.827,.939,.98),
           .42*(1.-foam)*(1.-sat(crest)));
   col=min(col,vec3(.835))+.165*(1.-exp(-max(col-.835,vec3(0.))*6.06));
 }
 col+=.00263*(fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5);
 gl_FragColor=vec4(col,1.);
}`;