"""从南楼教室到艏甲板。X朝北，Z朝东，Y向上，每米两单位。"""
import bpy,math,json
from pathlib import Path
root=Path(__file__).resolve().parent
# camera yaw from north (+X) through east (+Z), elevation and roll, in degrees
keys=[]
def world(t,x,y,z,yaw,pitch,lens,bank=0):
 keys.append((t,x,y,z,yaw,pitch,lens,bank))
def campus(t,x,y,z,*a):world(t,x*2,8+y*2,-290+2*z,*a)
def room(t,x,y,z,*a):campus(t,-90+x,9.8+y,-100+z,*a)
def deck(t,x,y,z,*a):
 shift=35.25+12.34*(t-32)
 world(t,x+.936*shift,y,z+.352*shift,*a)
room(0,-6.25,2.91,-7.33,6.7,-5.95,.68)
room(1.85,-5.06,2.74,-7.45,7,-5.25,.695)
room(3.6,-2.63,2.33,-6.77,9.7,-2.9,.67,-.65)
room(4.95,.29,1.96,-5.5,29,-1.2,.57,-2)
room(5.95,1.97,1.94,-3.63,68,1.85,.52,-1.85)
room(6.74,2.61,2.05,-1.23,85,3,.51)
room(7.10,2.70,2.12,0,85,4.1,.515)
room(7.58,2.95,2.41,2.56,77,5,.537,1.6)
campus(8.56,-83.23,14.03,-88.8,48,1,.62,3)
campus(10.5,-63.3,18.76,-66.8,19,-6,.72,2.9)
campus(12.25,-33,16.4,-53.3,-2,-8,.795,1.8)
campus(13.55,-17.7,13.95,-36.9,30,-10,.70,-3)
campus(14.85,-13.48,10.1,-12.5,43,-18,.64,-.65)
campus(15.84,-11.47,7.14,4.56,-18,-20,.585,3.35)
campus(17.17,-4.56,5.97,22,-79,-10.8,.63,2)
campus(18.5,6.38,7.4,25.6,-104,-12,.719,1.38)
campus(19.6,16.91,11.6,31.6,-128,-14,.666,2.75)
campus(20.8,25,17.5,43,-186,-7,.63,3)
campus(22.4,30.3,24.3,64,-231,-6,.627,1.7)
deck(24,112,65,-124,-228,-13,.612)
deck(25.8,117,72,-76,-215,-21,.535,-2)
deck(27.46,100,60,-26,-201,-27,.51,-1.4)
deck(28.8,82,46,9,-177,-21,.493,-1)
deck(30.6,68,30.95,23,-160,1.8,.502)
deck(32,65.1,26.71,24.5,-159.21,15.54,.504)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene;s.name='从课堂到甲板 · 304303'
s.frame_start=1;s.frame_end=1921;s.render.fps=60;s.unit_settings.scale_length=.5
s.render.resolution_x=2560;s.render.resolution_y=1440;s.render.resolution_percentage=100
cam=bpy.data.objects.new('连续运镜',bpy.data.cameras.new('摄影机'))
cam.data.sensor_width=36;cam.data.sensor_fit='HORIZONTAL';cam.data.clip_start=.075;cam.data.clip_end=5400
s.collection.objects.link(cam);s.camera=cam
for t,x,y,z,yaw,pitch,f,bank in keys:
 k=round(t*60)+1
 cam.location=(x,-z,y)
 cam.rotation_euler=(math.radians(90+pitch),0,math.radians(-90-yaw))
 cam.data.lens=f*36
 cam['bank']=float(bank)
 for p in ['location','rotation_euler','["bank"]']:cam.keyframe_insert(data_path=p,frame=k)
 cam.data.keyframe_insert(data_path='lens',frame=k)
for t,name in [(0,'课堂'),(4.95,'转向侧窗'),(7.1,'窗台'),(12,'旗阵'),(15.6,'东门'),(17.7,'回望校名'),(22,'出海'),(27.5,'艏甲板上空'),(32,'衔接跟船')]:
 s.timeline_markers.new(name,frame=1+round(t*60))
def samples(ob,path,idx):
 a=ob.animation_data
 cs=a.action.layers[0].strips[0].channelbag(a.action_slot).fcurves
 return next(f for f in cs if f.data_path==path and f.array_index==idx)
curves=[samples(cam,'location',j) for j in range(3)]+[samples(cam,'rotation_euler',j) for j in [2,0]]+[samples(cam.data,'lens',0),samples(cam,'["bank"]',0)]
# Interpolate a constant vessel speed through the splice.
p=curves[0].keyframe_points[-1]
for axis,v in [(0,.936*12.34),(1,-.352*12.34)]:
 p=curves[axis].keyframe_points[-1];p.handle_left_type='FREE';p.handle_left=(1921-20,p.co[1]-v/3)
frames=[]
for n in range(1921):
 x,z,y,yaw,tilt,f,b=[c.evaluate(n+1) for c in curves]
 frames.append([round(a,7) for a in (x,y,-z,-math.pi/2-yaw,tilt-math.pi/2,f/36,math.radians(b))])
(root/'教室航迹.json').write_text(json.dumps(frames,separators=(',',':')))
print('flight',frames[426],frames[-1])
ship=bpy.data.objects.new('东方红3 · 船心',None);s.collection.objects.link(ship)
with bpy.data.libraries.load(str(root/'东方红3.blend'),link=True) as (a,b):
 b.collections=[n for n in a.collections if n[:2].isdigit() and not n.startswith('08')]
for col in b.collections:
 if col is None: continue
 o=bpy.data.objects.new('接船参考 '+col.name,None);o.instance_type='COLLECTION';o.instance_collection=col;o.rotation_euler[2]=-.36;o.parent=ship
 s.collection.objects.link(o)
for idx,v in [(0,.936),(1,-.352)]:
 ship.driver_add('location',idx).driver.expression=f'{v}*(35.25+12.34*((frame-1)/60-32))'
campus_path=root.parent/'校区'/'西海岸校区东门.blend'
with bpy.data.libraries.load(str(campus_path),link=True) as (names,link):
 link.collections=[n for n in names.collections if '镜头与日光' not in n]
for col in link.collections:
 if col is None:continue
 o=bpy.data.objects.new('岸景 '+col.name,None);o.instance_type='COLLECTION';o.instance_collection=col
 o.scale=(2,2,2);o.location=(0,290,8);s.collection.objects.link(o)
for lib in bpy.data.libraries:
 lib.filepath='//东方红3.blend' if '东方红3' in lib.filepath else '//../校区/西海岸校区东门.blend'
# Bank around the optical axis with an animated child lens.
from mathutils import Quaternion
rig=cam
cam=bpy.data.objects.new('横滚补偿',rig.data);cam.parent=rig;s.collection.objects.link(cam)
# Key the sampled roll explicitly so the file opens with scripting disabled.
for i,values in enumerate(frames):
 cam.rotation_euler.z=values[6];cam.keyframe_insert(data_path='rotation_euler',index=2,frame=i+1)
s.camera=cam
s.frame_set(1801)
for a in bpy.context.screen.areas:
 if a.type=='VIEW_3D':
  a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.overlay.show_overlays=False;a.spaces.active.clip_end=5000
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'从课堂到甲板.blend'),compress=True,relative_remap=False)

# Package the independent synchroniser in the linked file, then bake from the
# final route (the baseline rail above supplies only the window crossing pose).
import sys
if '--sync' in sys.argv:
    t=bpy.data.texts.new('V17_同步片头.py')
    t.from_string((root/'同步片头.py').read_text(encoding='utf8'))
    t.use_fake_user=True
    exec(compile(t.as_string(),t.name,'exec'),{})
    bpy.ops.wm.save_as_mainfile(filepath=str(root/'从课堂到甲板.blend'),compress=True,relative_remap=False)
