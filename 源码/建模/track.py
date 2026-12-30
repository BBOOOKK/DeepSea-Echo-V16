"""Bake the shot in the vessel coordinate system, including the moving aim and focal length."""
import bpy, json, math
from pathlib import Path
root=Path(__file__).resolve().parent
# t, camera coordinates, aim coordinates, horizontal focal/sensor. Y is up.
ax=61+30*math.cos(math.radians(-143.5))
ay=31.2+30*math.tan(math.radians(6.8))
az=34+30*math.sin(math.radians(-143.5))
keys=[
 (0,61,31.2,34,ax,ay,az,.47),
 (.2,61,31.2,34.8,ax,ay,az+.8,.47),
 (1.72,58,32.1,47,27,34.0,18,.502),
 (4.14,44,37,94,12,28,9,.593),
 (6.73,41,51,181,4,24,1,.787),
 (9.32,74,62,247,3,23.6,0,1.019),
 (11,119,49,245,14,22.9,2,1.036),
 (12.82,135,27,205,47,18,8,1.022),
 (14.72,102,12.4,143,58,11.6,14,.958),
 (16,61,5.45,106,38,5.15,8,.929),
 (17,26,0,81,11,-1.16,1,.90),
 (17.78,5,-7.48,66,2,-7.83,0,.886),
 (19.06,-10,-20.33,48,-1,-11.66,0,.856),
 (20.72,-6.42,-26.4,25.1,0,-11.9,0,.844),
 (21.9,-3,-34,31,4,-15,0,.82),
 (23.5,7,-63,96,13,-34,7,.81),
 (25.8,71,-111,238,82,-106,33,.86),
 (28.55,209,-177,345,209,-169,6,1),
 (31.2,405,-234,753,309,-208,0,1.06),
 (35,440,-242,1500,440,-211,0,1.08),
 (37,440,-242,1500,440,-211,0,1.08)]
# Use the original 3D-BOX dolly as a rail offset in the two Blender rigs.
# Remove the end-to-end line first. A C2 envelope preserves both joins,
# the waterline crossing and the first fixed underwater target.
import numpy as np
rail=json.loads((root/'LibTV下降轨迹.json').read_text(encoding='utf-8'))
curve=np.asarray(rail['samples'])
def drift(row):
 t,x,y,z,ax,ay,az,lens=row
 if not 2.<t<17.:return row
 p=(t-2.)/15.
 a=p*curve[-1,0]
 sway,heave,reach=[np.interp(a,curve[:,0],curve[:,j])-((1-p)*curve[0,j]+p*curve[-1,j]) for j in (1,2,3)]
 k=math.sin(math.pi*p)**4
 return (t,x+1.92*k*sway,y+1.6*k*heave,z+2.27*k*reach,ax+.76*k*sway,ay+.63*k*heave,az+.68*k*reach,lens-.008*k*sway)
keys=[drift(row) for row in keys]
def make():
 bpy.ops.wm.read_factory_settings(use_empty=True)
 s=bpy.context.scene
 s.name='跟船入水 · 60 FPS'
 s['3D-BOX']=rail['project']+' · '+str(len(curve))+' key samples'
 s.frame_start=1;s.frame_end=2221;s.render.fps=60
 s.render.resolution_x=2560;s.render.resolution_y=1440;s.render.resolution_percentage=100
 s.unit_settings.system='METRIC';s.unit_settings.scale_length=.5
 cam=bpy.data.objects.new('入水镜头',bpy.data.cameras.new('主摄影机'))
 cam.data.sensor_width=36;cam.data.sensor_fit='HORIZONTAL';cam.data.clip_end=5400
 aim=bpy.data.objects.new('注视点',None)
 for a in [cam,aim]:s.collection.objects.link(a)
 follow=cam.constraints.new('TRACK_TO');follow.track_axis='TRACK_NEGATIVE_Z';follow.up_axis='UP_Y';follow.target=aim
 s.camera=cam
 for t,x,y,z,ax,ay,az,f in keys:
  k=round(60*t)+1
  cam.location=(x,-z,y);aim.location=(ax,-az,ay);cam.data.lens=f*cam.data.sensor_width
  for a in [cam,aim]:a.keyframe_insert(data_path='location',frame=k)
  cam.data.keyframe_insert(data_path='lens',frame=k)
 for obj in (cam,aim,cam.data):
  anim=obj.animation_data
  for fc in anim.action.layers[0].strips[0].channelbag(anim.action_slot).fcurves:
   fc.keyframe_points[0].interpolation='LINEAR'
 for t,label in [(0,'接艏甲板'),(5.1,'拉离甲板'),(10.2,'船艏'),(17,'过水线'),(20.72,'换能器'),(28.55,'目标 A'),(35,'距离轴')]:s.timeline_markers.new(label,frame=round(t*60)+1)
 # Link only the vessel. Water, wake and the two targets are projected by the player.
 with bpy.data.libraries.load(str(root/'东方红3.blend'),link=True) as (a,b):
  b.collections=[n for n in a.collections if n[:2].isdigit() and not n.startswith('08')]
 for col in b.collections:
  if col is None:continue
  o=bpy.data.objects.new('跟船参考 '+col.name,None);o.instance_type='COLLECTION';o.instance_collection=col;o.rotation_euler[2]=-.36
  s.collection.objects.link(o)
 s.frame_set(603)
 for a in bpy.context.screen.areas:
  if a.type=='VIEW_3D':
   a.spaces.active.region_3d.view_perspective='CAMERA';a.spaces.active.overlay.show_overlays=False;a.spaces.active.clip_end=5000
 bpy.context.preferences.filepaths.save_version=0
 bpy.ops.wm.save_as_mainfile(filepath=str(root/'跟船入水.blend'),compress=True,relative_remap=True)
 for lib in bpy.data.libraries:lib.filepath='//东方红3.blend'
 bpy.ops.wm.save_as_mainfile(filepath=str(root/'跟船入水.blend'),compress=True)
def bake():
 s=bpy.context.scene;cam=s.camera;aim=cam.constraints[0].target
 def curve(obj,p,i):
  act=obj.animation_data.action
  curves=act.layers[0].strips[0].channelbag(obj.animation_data.action_slot).fcurves
  return next(f for f in curves if f.data_path==p and (p=='lens' or f.array_index==i))
 cs=[curve(a,'location',i) for a in (cam,aim) for i in range(3)]+[curve(cam.data,'lens',0)]
 def row(k):
  x,z,y,a,c,b,mm=[f.evaluate(k+1) for f in cs]
  return [round(v,6) for v in (k/60,x,y,-z,a,b,-c,mm/cam.data.sensor_width)]
 motion=[row(k) for k in range(2221)]
 (root/'镜头轨迹.json').write_text(json.dumps(motion,separators=(',',':')))
 print('camera frames',len(motion),motion[1020],len(bpy.data.libraries))
if not bpy.data.filepath:make()
bake()
