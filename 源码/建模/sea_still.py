"""Ocean portrait. Open the editable ship first. No changes are saved to the .blend."""
import bpy, math, numpy as np, sys, re, base64, tempfile
from mathutils import Vector
from pathlib import Path
import argparse
parser=argparse.ArgumentParser()
parser.add_argument('--samples',type=int,default=64)
parser.add_argument('--percent',type=int,default=100)
parser.add_argument('--sky',type=int,default=0)
parser.add_argument('--size',type=int,default=1456)
parser.add_argument('--output',type=Path,default=Path('../演示截图/Blender全船.jpg'))
parser.add_argument('--cpu',action='store_true')
opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
assert opt.output.suffix.lower()=='.jpg' and 96<=opt.size and 1<=opt.percent<=100 and opt.samples>0
scene=bpy.context.scene
assert any(o.get('stations')==220 for o in scene.objects)
base=Path(bpy.data.filepath).resolve().parents[1]
scene.frame_set(249)
scene.render.engine='CYCLES'
cycles=scene.cycles
if not opt.cpu:
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='METAL'
    prefs.refresh_devices()
    for d in prefs.devices:d.use=d.type=='METAL'
    print('Metal',[(d.name,d.type) for d in prefs.devices if d.use],flush=True)
    assert any(d.use for d in prefs.devices)
    cycles.device='GPU'
else:cycles.device='CPU'
cycles.use_denoising=True
cycles.denoiser='OPENIMAGEDENOISE'
cycles.samples=opt.samples
cycles.use_adaptive_sampling=True
cycles.adaptive_threshold=.013
cycles.adaptive_min_samples=min(12,opt.samples)
cycles.max_bounces=5
cycles.diffuse_bounces=2
cycles.glossy_bounces=3
cycles.transmission_bounces=3
cycles.sample_clamp_indirect=5.
cycles.seed=1127
cycles.use_auto_tile=True
cycles.tile_size=1024
scene.render.resolution_x=2560
scene.render.resolution_y=1440
scene.render.resolution_percentage=opt.percent
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.quality=98
scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=-.12
for obj in scene.objects:
    if obj.type=='LIGHT':obj.hide_render=True
def illuminate(kind,label,point,power,tint,size):
    light=bpy.data.lights.new(label,kind)
    light.energy=power;light.color=tint
    if kind=='SUN':light.angle=size
    else:light.size=size
    o=bpy.data.objects.new(label,light)
    scene.collection.objects.link(o)
    o.location=point;o.rotation_euler=(Vector((0.,0.,17.))-o.location).to_track_quat('-Z','Y').to_euler()
illuminate('SUN','Warm key',(106,-28,48),3.56,(1,.78,.534),.032)
illuminate('AREA','Cloud fill',(-37,-50,153),81120,(.565,.806,1.),182)
illuminate('AREA','Back light',(-146,176,66),190600,(1.,.851,.561),114)
# Low back lighting produces a warm grazing reflection behind the ship.
if opt.sky==0:
    illuminate('SUN','Rising sun',(-102.,101.,26.),.039,(1.,.683,.419),.081)
cam=scene.camera
cam.location=(209,-279,53)
cam.rotation_euler=(Vector((-46.,-35.,16.3))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=32.65
cam.data.clip_end=20480.
cam.data.sensor_width=36.
cam.data.sensor_fit='HORIZONTAL'
cam.data.shift_x=0
cam.data.shift_y=0
world=bpy.data.worlds.new('Blue hour')
scene.world=world
if not world.node_tree:world.use_nodes=True
nodes=world.node_tree.nodes
nodes.clear()
link=world.node_tree.links.new
def node(ty):return nodes.new('ShaderNode'+ty)
def arg(target,field,v):
    if isinstance(v,(int,float,tuple)):target.inputs[field].default_value=v
    else:link(v,target.inputs[field])
def mathnode(op,a,b=0):
    o=node('Math');o.operation=op;arg(o,0,a);arg(o,1,b)
    return o.outputs[0]
def colorblend(a,b,t):
    o=node('MixRGB');arg(o,0,t);arg(o,1,a);arg(o,2,b);return o.outputs[0]
out=node('OutputWorld')
bg=node('Background')
bg.inputs[1].default_value=1.08
link(bg.outputs[0],out.inputs[0])
asset=re.findall(r'data:image/webp;base64,([^"]+)',(base/'environment.js').read_text())[opt.sky]
with tempfile.TemporaryDirectory() as tmp:
    q=Path(tmp)/'sky.webp';q.write_bytes(base64.b64decode(asset));sky=bpy.data.images.load(str(q));sky.pack()
tex=node('TexImage');tex.image=sky
coord=node('TexCoord')
xyz=node('SeparateXYZ');link(coord.outputs['Generated'],xyz.inputs[0])
x,y,z=xyz.outputs
u=mathnode('ADD',mathnode('MULTIPLY',mathnode('ARCTAN2',y,x),-.159154943),.990)
elevation=mathnode('MAXIMUM',mathnode('ARCSINE',z),0.)
v=mathnode('ADD',.001,mathnode('MULTIPLY',elevation,.944))
uv=node('CombineXYZ')
arg(uv,0,u);arg(uv,1,v);arg(tex,0,uv.outputs[0])
fade=mathnode('MINIMUM',1.,mathnode('MULTIPLY',elevation,18.7))
skycol=colorblend((.494,.546,.641,1.),tex.outputs[0],fade)
if opt.sky==0:
    # The same elevation and bearing drive the visible sun and the rim.
    source=Vector((-102.,101.,9.)).normalized()
    alignment=mathnode('ADD',mathnode('MULTIPLY',x,source.x),mathnode('MULTIPLY',y,source.y))
    alignment=mathnode('ADD',alignment,mathnode('MULTIPLY',z,source.z))
    glare=mathnode('POWER',mathnode('MAXIMUM',0.,alignment),51.)
    corona=mathnode('POWER',mathnode('MAXIMUM',0.,alignment),1670.)
    disk=mathnode('POWER',mathnode('MAXIMUM',0.,alignment),49000.)
    # Keep the solar radiance linear. MixRGB's factor would clip the disk.
    solar=node('VectorMath');solar.operation='SCALE'
    arg(solar,0,(1.,.541,.207))
    glow=node('MixRGB');glow.blend_type='ADD'
    arg(solar,'Scale',mathnode('ADD',mathnode('MULTIPLY',glare,.42),mathnode('ADD',mathnode('MULTIPLY',disk,22.8),mathnode('MULTIPLY',corona,1.37))))
    arg(glow,0,1.);arg(glow,1,skycol);arg(glow,2,solar.outputs[0])
    skycol=glow.outputs[0]
    # Aerosol scattering softens contrast near the horizon.
    glaze=node('MixRGB');glaze.blend_type='MULTIPLY'
    arg(glaze,0,mathnode('POWER',mathnode('MAXIMUM',0.,alignment),12.))
    arg(glaze,1,skycol);arg(glaze,2,(1.057,.849,.661,1.))
    skycol=glaze.outputs[0]
path=node('LightPath')
loss=mathnode('MULTIPLY',.572,path.outputs['Is Glossy Ray'])
arg(bg,0,colorblend(skycol,(.019,.045,.097,1.),loss))
# A dense adaptive grid over the ship, sparse at the optical horizon.
n=opt.size
a=np.linspace(-1.,1.,n)
f=196.*a+9200.*a**15
x,y=np.meshgrid(f,f)
rng=np.random.default_rng(198)
def ocean(L,gain,damp):
    N=512
    a=np.fft.fftfreq(N,L/N)*2*np.pi
    kx,ky=np.meshgrid(a,a);k2=kx**2+ky**2;k2[0,0]=1.
    spec=np.exp(-(.034**2/k2))
    spec*=np.exp(-k2*damp**2)
    spec*=(.14+.86*(.81*kx-.586*ky)**2/k2)/k2**1.94
    spec[0,0]=0.
    wave=np.fft.ifft2(np.fft.fft2(rng.standard_normal((N,N)))*np.sqrt(spec)).real
    # Bilinear interpolation on a torus limits tile boundaries.
    Q=(x/L+.5)*N;R=(y/L+.5)*N
    i=np.floor(Q).astype(int)%N;j=np.floor(R).astype(int)%N
    u=Q%1;v=R%1
    amp=lambda a,b:wave[(j+b)%N,(i+a)%N]
    z=(1-v)*((1-u)*amp(0,0)+u*amp(1,0))+v*((1-u)*amp(0,1)+u*amp(1,1))
    return z*(gain/wave.std())
bell=lambda w:np.exp(-w*w)
def ramp(a,b,w):
    t=np.clip((w-a)/(b-a),0.,1.)
    return t*t*(3.-2.*t)
swell=ocean(424,1.004,.38)+ocean(151,.41,.148)+ocean(62,.18,.109)
# Invert the q=0 waterline as in lighting.js, including the longitudinal scale.
x=x/float(scene['span_ratio'])
age=np.maximum(0.,100.-x);side=np.abs(y)
station=x+np.maximum(0.,x-48.)*(10.6/44.4)
beam=.955*(18.-2.7*np.clip((-88.-x)/15.,0.,1.)**2)*(1.-np.clip((station-44.)/59.,0.,1.)**1.86)
contact=bell((side-beam)/(1.6+.013*age))*ramp(-114.,-98.,x)*(1.-ramp(89.,102.,x))
bow=bell((side-.236*age-3.1)/(3.4+.041*age))*ramp(0.,23.,age)*np.exp(-.007*age)
fan=side-.33*age
wake=bell(fan/13.7)*ramp(0.,28.,age)*np.exp(-.005*age)
churn=bell((side-7.7)/(5.8+.028*age))*ramp(188.,215.,age)*np.exp(-.006*(age-210.))
x=x*float(scene['span_ratio'])
bubble=ocean(35,.38,.05)
shoulder=ramp(36.,74.,x)*(1.-ramp(90.3,95.,x))
# A sector of each wave packet reaches the tilted front before the
# midpoint. The contact line thins as flow detaches along the sides.
packet=.5+.5*np.cos(.162*x+np.sign(y)*1.13+.41*bubble)
surge=.5+.5*np.sin(.43*x+1.5*np.sin(.24*x)-.4*np.sign(y))
lift=shoulder*(.31+1.01*surge)*(.67+.62*ramp(.16,.82,packet))
flank=ramp(-103.,-64.,x)*(1.-ramp(24.,71.,x))
contact*=1.-flank*(.39+.32*packet)
sheet=lift*bell((side-beam-.86+1.31*bubble)/2.71)
z=swell+1.31*sheet+2.62*bow+1.56*contact+1.53*wake*np.cos(.54*fan)+bubble*(.081+2.67*bow+1.36*contact+1.39*churn)
# At 6.17 m/s the transverse component has a wavelength of about
# 24.4 m. Match the browser scale of two coordinates per metre.
tail=np.maximum(-x-103.,0.)
wave_train=ramp(0.,19.,tail)*bell(side/(9.+.146*tail))*np.exp(-.0053*tail)
z+=.42*wave_train*np.sin(.12885*(tail+.46*side**2/(31.+tail)))
z*=1.-ramp(740.,9000.,np.hypot(x,y))
# Keep the near wake bright and separate the paired vortices downstream.
swirl=np.sin(.178*tail+.42*side+1.72*bubble)
slip=bell((side-7.76-.032*tail+2.3*swirl)/(2.9+.028*tail))
slip*=ramp(0.,9.,tail)*np.exp(-.013*tail)
white=np.clip(.79*bow+.86*sheet+.74*contact+.49*wake+.78*churn+.62*slip,0.,1.)*(.78+.58*bubble)
# The leading bevel of the sheet breaks first. Merge the fragment
# into propeller lanes well behind the transom.
front=ramp(28.,72.,x)*(1.-ramp(86.,99.,x))
toe=bell((side-beam-1.96+.87*bubble)/1.61)*front
ribbons=bell((fan+np.sin(.234*x)+2.7*bubble)/1.33)*wake
z+=toe*(.34+.39*bubble)
white=np.clip(white+.28*toe+.28*ribbons+.22*ramp(1.18,1.69,swell)*ramp(.0,.5,bubble)+.19*wave_train,0.,1.)
# Along the midbody a receding, aerated film is translucent. Keep white
# streaks in the outward transport but expose the waterline again.
sideflow=flank*bell((side-beam)/(8.35+.047*age))
white*=1.-sideflow*(.31+.36*ramp(.127,.73,packet))
rind=lift*bell((side-beam-3.48+.74*bubble)/.89)
z+=.27*rind
white=np.clip(white+.24*rind*(.23+ramp(.05,.51,bubble)),0.,1.)
vals=np.column_stack([x.ravel(),y.ravel(),z.ravel()]).astype('f')
i=np.arange(n*n,dtype=np.int32).reshape(n,n)[:-1,:-1].ravel()
quads=np.column_stack([i,i+1,i+n+1,i+n])
geo=bpy.data.meshes.new('FFT ocean')
geo.vertices.add(len(vals));geo.vertices.foreach_set('co',vals.ravel())
geo.loops.add(quads.size);geo.loops.foreach_set('vertex_index',quads.ravel())
geo.polygons.add(len(i));geo.polygons.foreach_set('loop_start',np.arange(len(i),dtype=np.int32)*4)
geo.polygons.foreach_set('use_smooth',np.ones(len(i),dtype=bool))
geo.update()
attr=geo.attributes.new('air',type='FLOAT',domain='POINT');attr.data.foreach_set('value',white.ravel().astype('f'))
m=bpy.data.materials.new('Offshore water');m.use_nodes=True
nodes=m.node_tree.nodes;link=m.node_tree.links.new
bs=nodes.get('Principled BSDF')
bs.inputs['IOR'].default_value=1.338
bs.inputs['Metallic'].default_value=0.076
geo.materials.append(m)
obj=bpy.data.objects.new('Wave train',geo);scene.collection.objects.link(obj)
space=node('TexCoord').outputs['Object']
def octave(scale,details=4):
    o=node('TexNoise');arg(o,0,space);arg(o,'Scale',scale);arg(o,'Detail',details);arg(o,'Roughness',.664)
    return o.outputs['Fac']
noise=octave(1.45);wind=octave(.226,4);crackle=octave(7.6,3)
def remap(src,lo,hi):
    o=node('MapRange');arg(o,'Value',src);arg(o,'From Min',lo);arg(o,'From Max',hi)
    return o.outputs['Result']
density=node('Attribute');density.attribute_name='air'
factor=mathnode('ADD',mathnode('MULTIPLY',noise,.66),mathnode('MULTIPLY',wind,.34))
foam=remap(mathnode('ADD',mathnode('MULTIPLY',density.outputs['Fac'],.57),factor),.64,.985)
sea=colorblend((.001,.008,.027,1.),(.002,.085,.127,1.),wind)
# In-scattered light through the thin backs of high wavelets.
waveHeight=node('SeparateXYZ');arg(waveHeight,0,space)
crest=remap(waveHeight.outputs['Z'],.31,3.56)
sea=colorblend(sea,(.012,.203,.207,1.),mathnode('MULTIPLY',crest,.54))
sea=colorblend(sea,(.071,.361,.375,1.),mathnode('MULTIPLY',density.outputs['Fac'],.58))
surface=colorblend(sea,(.823,.921,.982,1.),foam)
arg(bs,'Base Color',surface)
# A fine ridge on the exposed face of each crest prevents a broad,
# uniform white ribbon against the hull.
gloss=mathnode('ADD',.074,mathnode('MULTIPLY',.55,foam));dist=node('CameraData')
rough=remap(dist.outputs['View Distance'],523.,1410.)
arg(bs,'Roughness',mathnode('ADD',gloss,mathnode('MULTIPLY',rough,.107)))
# A low, grazing sun breaks into specular fragments on wind ripples,
# while soft sky light reflects off the broader primary faces.
bp=node('Bump');arg(bp,'Height',noise);arg(bp,'Strength',.68);arg(bp,'Distance',.122)
fine=node('Bump');arg(fine,'Height',crackle);arg(fine,'Strength',.51);arg(fine,'Distance',.021)
arg(fine,'Normal',bp.outputs[0]);arg(bs,'Normal',fine.outputs[0])
# Apply a restrained veil of air over the distant water only. The
# marine horizon tends to the same haze colour as the sky texture.
out=nodes.get('Material Output')
haze=node('Emission');arg(haze,0,(.458,.482,.511,1.));arg(haze,1,.97)
mix=node('MixShader')
visibility=remap(dist.outputs['View Distance'],640.,5520.)
arg(mix,0,mathnode('MULTIPLY',visibility,.79));arg(mix,1,bs.outputs[0]);arg(mix,2,haze.outputs[0])
arg(out,0,mix.outputs[0])
print('SEA',len(vals),'vertices',flush=True)
opt.output.parent.mkdir(parents=True,exist_ok=True)
scene.render.filepath=str(opt.output.resolve())
bpy.ops.render.render(write_still=True)
