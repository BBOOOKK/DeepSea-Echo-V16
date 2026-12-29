"""Import the offline geometry export. The browser scene remains the authoritative model."""
from pathlib import Path
import bpy, numpy as np,json,sys,math
from mathutils import Vector
home=Path(__file__).resolve().parent
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
folder=Path(args[0]) if args else home.parent/'qa'/'东门模型'
dst=Path(args[1]) if len(args)>1 else home/'西海岸校区东门.blend'
pack=json.loads((folder/'geometry.json').read_text(encoding='utf8'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.name='海军路 · 校区东门'
scene.render.resolution_x=2560;scene.render.resolution_y=1440;scene.render.resolution_percentage=100
scene.render.fps=60;scene.frame_start=1;scene.frame_end=720
scene.unit_settings.system='METRIC'
scene.view_settings.view_transform='Standard'
scene.world=bpy.data.worlds.new('晴天')
scene.world.use_nodes=True
bg=scene.world.node_tree.nodes.get('Background')
bg.inputs[0].default_value=(.68,.794,.98,1);bg.inputs[1].default_value=.68
scene['核对说明']='门厅参考启用合影，7 米为校方公布高度，门距、旗杆高度和楼群按照片估算。正 X 为北，正 Y 向校内。'
scene['室内风动']='四幅窗帘与一张讲义按每秒 60 帧记录，360 个状态，每六秒复播。'
scene['旗帜']='校旗源自校方 B6 6.1，国旗原图源自中国政府网。三面旗各有 360 个状态。第 361 帧回到第 1 帧。'
collections={}
def add(o,key):
 if key not in collections:
  ct=bpy.data.collections.new(key);scene.collection.children.link(ct);collections[key]=ct
 collections[key].objects.link(o)
def convert(x):
 x=x[..., [0,2,1]].copy();x[...,1]*=-1;return x
materials={}
def shader(d):
 tex=d.get('tex')
 key=(tex,d['alpha'],tuple(d['repeat']),d['opacity'],d['emission'],d['rough'],d['metal'])
 if key in materials:return materials[key]
 mat=bpy.data.materials.new(('旗帜 · ' if d['cloth'] else '')+(tex or '顶点色'))
 mat.use_nodes=True
 n=mat.node_tree.nodes;link=mat.node_tree.links.new
 bs=n.get('Principled BSDF');bs.inputs['Roughness'].default_value=d['rough'];bs.inputs['Metallic'].default_value=d['metal']
 col=n.new('ShaderNodeVertexColor');col.layer_name='颜色';col.location=(-660,450)
 source=col.outputs[0]
 if tex:
  img=n.new('ShaderNodeTexImage');img.location=(-680,140)
  image=bpy.data.images.load(str(folder/tex),check_existing=True)
  if not image.packed_file:image.pack()
  image.filepath='//'+tex;img.image=image
  mul=n.new('ShaderNodeMixRGB');mul.blend_type='MULTIPLY';mul.location=(-290,390)
  mul.inputs[0].default_value=1
  link(source,mul.inputs[1]);link(img.outputs[0],mul.inputs[2]);source=mul.outputs[0]
  if d['alpha']:
   mask=n.new('ShaderNodeMath');mask.operation='GREATER_THAN';mask.inputs[1].default_value=.44
   mask.location=(-290,-154);link(img.outputs[1],mask.inputs[0]);link(mask.outputs[0],bs.inputs['Alpha'])
 link(source,bs.inputs['Base Color'])
 if d['cloth'] or d['emission']>0:
  link(source,bs.inputs['Emission Color']);bs.inputs['Emission Strength'].default_value=d['emission'] or .12
 if d['cloth']:
  bs.inputs['Sheen Weight'].default_value=.217
  bs.inputs['Sheen Roughness'].default_value=.43
  # Three.js uses a diffuse wrap term. Cycles traces rays through thin fabric.
  cloth=n.new('ShaderNodeBsdfTranslucent');cloth.location=(220,-280)
  link(source,cloth.inputs['Color'])
  out=n.get('Material Output');out.location=(780,260)
  mix=n.new('ShaderNodeMixShader');mix.location=(540,260);mix.inputs[0].default_value=.138
  facing=n.new('ShaderNodeLayerWeight');facing.location=(-430,-510)
  facing.inputs['Blend'].default_value=.34
  attenuation=n.new('ShaderNodeMapRange');attenuation.location=(-194,-520)
  attenuation.inputs['To Min'].default_value=.178;attenuation.inputs['To Max'].default_value=.051
  link(facing.outputs['Facing'],attenuation.inputs['Value'])
  link(attenuation.outputs['Result'],mix.inputs[0])
  link(bs.outputs[0],mix.inputs[1]);link(cloth.outputs[0],mix.inputs[2]);link(mix.outputs[0],out.inputs['Surface'])
 if d['opacity']<1:
  bs.inputs['Alpha'].default_value=d['opacity']
  bs.inputs['Roughness'].default_value=.16
 materials[key]=mat
 return mat
for d in pack['data']:
 g=d.get('group') or [(d['transform'],d['color'])]
 mat=np.array([x[0] for x in g]).reshape(-1,4,4)
 point=np.asarray(d['xyz']).reshape(-1,3)
 pos=convert(np.matmul(point,mat[:,:3,:3])+mat[:,3:4,:3]).reshape(-1,3)
 col=np.repeat(np.asarray([x[1] for x in g]),len(point),axis=0)
 ix=np.array(d['ix'],dtype=np.int32).reshape(-1,3)
 tri=(ix[None,...]+np.arange(len(g),dtype=np.int32)[:,None,None]*len(point)).reshape(-1,3)
 mesh=bpy.data.meshes.new(d['name']);mesh.from_pydata(pos.tolist(),[],tri.tolist());mesh.update()
 rgb=mesh.color_attributes.new(name='颜色',type='FLOAT_COLOR',domain='POINT')
 rgb.data.foreach_set('color',np.column_stack([col,np.ones(len(col))]).astype('f').ravel())
 if d.get('tex'):
  uv=np.tile(np.asarray(d['uv']).reshape(-1,2)*d['repeat'],(len(g),1))
  mesh.uv_layers.new(name='纹理').data.foreach_set('uv',uv[tri.ravel()].astype('f').ravel())
 mesh.materials.append(shader(d));o=bpy.data.objects.new(d['name'],mesh)
 add(o,'旗阵' if d['cloth'] else '室内风动' if d['gust'] else d['name'])
 if d['wind']>=0:
  for f in mesh.polygons:f.use_smooth=True
  states=np.fromfile(folder/f"wind{d['wind']}.bin",dtype='<f4').reshape(-1,len(point),3)
  samples=convert(np.matmul(states,mat[0,:3,:3])+mat[0,3:4,:3])
  base=o.shape_key_add(name='起始')
  for j in range(1,len(samples)):
   k=o.shape_key_add(name='风场 %03d'%(pack['steps'][j]+1),from_mix=False)
   k.data.foreach_set('co',samples[j].astype('f').ravel())
   for a in range(j-1,min(j+2,len(samples))):
    k.value=1 if j==a else 0;k.keyframe_insert(data_path='value',frame=pack['steps'][a]+1)
  keys=mesh.shape_keys;action=keys.animation_data.action
  for f in action.layers[0].strips[0].channelbag(keys.animation_data.action_slot).fcurves:
   # Use an identical interval on every shape channel, including the
   # zero-weight endpoints, when the campus is linked into a longer film.
   if f.keyframe_points[0].co.x>1:f.keyframe_points.insert(1,0)
   f.keyframe_points.insert(361,0)
   for k in f.keyframe_points:k.interpolation='LINEAR'
   f.modifiers.new('CYCLES')
for name in ['出航','校旗与国旗','南楼 304303']:
 c=bpy.data.objects.new(name,bpy.data.cameras.new(name));add(c,'镜头与日光')
 c.data.clip_end=3500;c.data.sensor_fit='HORIZONTAL';c.data.sensor_width=36
 if name=='出航':
  scene.camera=c
  for i,row in enumerate(pack['cameras']):
   c.location=convert(np.array(row[:3]));c.rotation_euler=Vector(convert(np.array(row[3:6]))).to_track_quat('-Z','Y').to_euler()
   c.data.lens=row[6];c.keyframe_insert(data_path='location',frame=i+1);c.keyframe_insert(data_path='rotation_euler',frame=i+1);c.data.keyframe_insert(data_path='lens',frame=i+1)
 elif name=='南楼 304303':
  # Frame 1 uses the same physical lens and camera as the film.
  x,y,z,yaw,tilt,f,bank=json.loads((home.parent/'route.json').read_text(encoding='utf8'))[0]
  c.location=(x*.5,(-z-290)*.5,(y-8)*.5);c.data.lens=f*36
  c.rotation_euler=(math.pi/2+tilt,0.,-math.pi/2-yaw)
  c.rotation_euler.rotate_axis('Z',bank)
 else:
  c.location=(1.12,39,12.8);c.data.lens=43
  c.rotation_euler=(Vector((1.12,62,14.04))-c.location).to_track_quat('-Z','Y').to_euler()
for i,x in enumerate((-94,-90,-86)):
 led=bpy.data.objects.new('教室灯列 %d'%(i+1),bpy.data.lights.new('灯带','AREA'));add(led,'学习综合体南楼 · 304303')
 led.location=(x,106,14.22);led.data.energy=500;led.data.shape='RECTANGLE';led.data.size=3.9;led.data.size_y=8.9
sun=bpy.data.objects.new('阳光',bpy.data.lights.new('阳光','SUN'));add(sun,'镜头与日光')
sun.location=(51,-52,62);sun.rotation_euler=(-sun.location).to_track_quat('-Z','Y').to_euler()
sun.data.energy=3.15;sun.data.angle=.08;sun.data.color=(1,.954,.90)
scene.frame_set(1)
for screen in bpy.data.screens:
 for a in screen.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.clip_end=3600
   a.spaces.active.shading.color_type='TEXTURE';a.spaces.active.overlay.show_overlays=False
assert all(i.packed_file for i in bpy.data.images)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dst.resolve()),compress=True,relative_remap=False)
print('Objects',len(bpy.data.objects),'textures',len(bpy.data.images),'animation states',len(pack['steps']))
# An optional third path holds three stills for checking the saved scene.
# Render overrides are applied after saving; they do not alter the master.
if len(args)>2:
 preview=Path(args[2]);preview.mkdir(parents=True,exist_ok=True)
 prefs=bpy.context.preferences.addons['cycles'].preferences
 scene.render.engine='CYCLES'
 scene.cycles.device='CPU'
 for backend in ['METAL','OPTIX','CUDA','HIP','ONEAPI']:
  try:
   prefs.compute_device_type=backend;prefs.refresh_devices()
   for device in prefs.devices:device.use=device.type==backend
   if any(d.use for d in prefs.devices):
    scene.cycles.device='GPU';break
  except (TypeError,RuntimeError):pass
 print('Cycles',scene.cycles.device,[(d.name,d.type) for d in prefs.devices if d.use],flush=True)
 scene.cycles.samples=24;scene.cycles.use_denoising=True
 scene.cycles.use_adaptive_sampling=True;scene.cycles.adaptive_min_samples=8;scene.cycles.max_bounces=4
 scene.view_settings.exposure=-.41
 def still(name,camera,frame):
  scene.frame_set(frame);scene.camera=bpy.data.objects[camera]
  scene.render.filepath=str(preview.joinpath(name+'.png').resolve())
  bpy.ops.render.render(write_still=True)
 for c in bpy.data.collections:c.hide_render=c.name not in ['旗阵','镜头与日光','三杆旗台']
 still('旗阵近景','校旗与国旗',188)
 for c in bpy.data.collections:c.hide_render=False
 scene.view_settings.exposure=-.69
 # The opening close-up frames only the chalk question. Move to the
 # recorded 3.0 s pose for the row, desktop and window-light check.
 c=bpy.data.objects['南楼 304303']
 x,y,z,yaw,tilt,f,bank=json.loads((home.parent/'route.json').read_text(encoding='utf8'))[180]
 c.location=(x*.5,(-z-290)*.5,(y-8)*.5);c.data.lens=f*36
 c.rotation_euler=(math.pi/2+tilt,0.,-math.pi/2-yaw)
 c.rotation_euler.rotate_axis('Z',bank)
 scene.cycles.samples=16
 still('Blender阶梯教室','南楼 304303',181)
 scene.cycles.samples=24
 scene.view_settings.exposure=-.23
 still('Blender东门','出航',318)
