"""Render the editable ship in an isolated studio, without saving scene changes."""
import argparse
from pathlib import Path
import sys,time
import bpy
import numpy as np
from mathutils import Vector

here=Path(__file__).resolve().parent
parser=argparse.ArgumentParser()
parser.add_argument('--output',type=Path,default=here.parents[1]/'演示截图'/'Blender全船.jpg')
parser.add_argument('--samples',type=int,default=64)
parser.add_argument('--device',choices=['METAL','CPU'],default='METAL')
parser.add_argument('--percent',type=int,default=100)
opt=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
assert 1<=opt.percent<=100 and opt.samples>=1 and opt.output.suffix.lower()=='.jpg'
start=time.perf_counter()
scene=bpy.context.scene
scene.render.engine='CYCLES'
assert any('stations' in ob for ob in scene.objects), 'Open 东方红3.blend before running this file'
cycles=scene.cycles
if opt.device=='METAL':
    prefs=bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type='METAL'
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use=device.type=='METAL'
    devices=[(d.name,d.type) for d in prefs.devices if d.use]
    if not devices:raise RuntimeError('Metal not available. Run with -- --device CPU for a CPU render.')
    cycles.device='GPU'
else:
    devices=['CPU']
    cycles.device='CPU'
print('Cycles',cycles.device,'using',devices,flush=True)
cycles.use_denoising=True
cycles.denoiser='OPENIMAGEDENOISE'
cycles.samples=opt.samples
cycles.use_adaptive_sampling=True
cycles.adaptive_threshold=.013
cycles.adaptive_min_samples=min(12,opt.samples)
cycles.max_bounces=5
cycles.diffuse_bounces=2
cycles.glossy_bounces=3
cycles.transmission_bounces=4
cycles.sample_clamp_indirect=5.
cycles.seed=1127
cycles.use_auto_tile=True
cycles.tile_size=1024
scene.render.use_persistent_data=False
scene.render.resolution_x=2560
scene.render.resolution_y=1440
scene.render.resolution_percentage=opt.percent
scene.render.image_settings.file_format='JPEG'
scene.render.image_settings.color_mode='RGB'
scene.render.image_settings.quality=98
scene.render.film_transparent=False
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.04

# Camera rays see a soft blue sweep. All other rays see a neutral cool sky.
# Only the studio environment and lighting change, without adding scenery.
world=bpy.data.worlds.new('Studio')
scene.world=world
if world.node_tree is None:world.use_nodes=True
nodes=world.node_tree.nodes
link=world.node_tree.links.new
nodes.clear()
def node(kind):return nodes.new('ShaderNode'+kind)
output=node('OutputWorld')
bg=node('Background')
camera=node('LightPath')
uv=node('TexCoord')
distance=node('VectorMath');distance.operation='DISTANCE'
link(uv.outputs['Window'],distance.inputs[0])
distance.inputs[1].default_value=(.51,.46,0.)
falloff=node('ValToRGB')
ramp=falloff.color_ramp
ramp.interpolation='EASE'
ramp.elements[0].position=.06
ramp.elements[0].color=(.018,.051,.108,1.)
ramp.elements[1].position=.76
ramp.elements[1].color=(.0049,.012,.033,1.)
link(distance.outputs['Value'],falloff.inputs[0])
mix=node('MixRGB')
mix.inputs[1].default_value=(.108,.141,.18,1.)
link(camera.outputs['Is Camera Ray'],mix.inputs[0])
link(falloff.outputs[0],mix.inputs[2])
link(mix.outputs[0],bg.inputs['Color'])
link(bg.outputs[0],output.inputs['Surface'])

# Set view direction, then fit actual evaluated vertex bounds with no crop.
cam=scene.camera
cam.data.sensor_fit='HORIZONTAL';cam.data.sensor_width=36.
cam.location=Vector((172.,-288.,115.))
cam.rotation_euler=(Vector((5.,0.,21.))-cam.location).to_track_quat('-Z','Y').to_euler()
bpy.context.view_layer.update()
view=np.array(cam.matrix_world.inverted())
deps=bpy.context.evaluated_depsgraph_get()
hi=np.array([-np.inf]*2)
lo=-hi
for source in scene.objects:
    if source.type!='MESH' or source.hide_render:continue
    obj=source.evaluated_get(deps)
    mesh=obj.data
    pts=np.empty((len(mesh.vertices),3),dtype=np.float32)
    mesh.vertices.foreach_get('co',pts.ravel())
    transform=view@np.array(obj.matrix_world)
    q=pts@transform[:3,:3].T+transform[:3,3]
    projected=q[:,:2]/-q[:,2:3]
    hi=np.maximum(hi,projected.max(axis=0))
    lo=np.minimum(lo,projected.min(axis=0))
width,height=hi-lo
scale=min(.853/width,.855/height*9/16)
cam.data.lens=scale*36
cam.data.shift_x,cam.data.shift_y=(hi+lo)*.5*scale
print('Framing %.2f%% wide, %.2f%% tall; %.2f mm'%(width*scale*100,height*scale*1600/9,cam.data.lens),flush=True)

for ob in scene.objects:
    if ob.type=='LIGHT':ob.hide_render=True
def area(name,pos,aim,size,power,rgb):
    lamp=bpy.data.lights.new(name,'AREA')
    lamp.color=rgb;lamp.energy=power
    lamp.shape='RECTANGLE';lamp.size,lamp.size_y=size
    ob=bpy.data.objects.new(name,lamp)
    scene.collection.objects.link(ob)
    ob.location=pos
    ob.rotation_euler=(Vector(aim)-ob.location).to_track_quat('-Z','Y').to_euler()
area('Key',(149,-56,129),(18,0,18),(59,37),312500,(1.,.877,.748))
area('Fill',(-91,-118,56),(-20,0,18),(115,85),46000,(.67,.837,1.))
area('Edge',(-57,85,109),(-9,0,26),(137,20),267000,(.53,.793,1.))
area('Stern',(-141,9,56),(-83,0,17),(41,27),36000,(1.,.684,.427))
area('Keel',(6,-43,-41),(20,0,0),(145,10),17100,(.49,.745,1.))
area('Bridge',(22,-89,37),(18,0,39),(65,9),9100,(.718,.876,1.))
# A wider highlight on polished metalwork. The levelled waterline keeps
# the paint transitions and the small ship name readable from a distance.
for m in bpy.data.materials:
    if m.node_tree is None:continue
    bs=m.node_tree.nodes.get('Principled BSDF')
    if not bs:continue
    col=m.get('ink')
    if col==0x1b455b:
        bs.inputs['Base Color'].default_value=(.041,.129,.218,1.)
        bs.inputs['Transmission Weight'].default_value=.35
        bs.inputs['Roughness'].default_value=.17
    if col in (0x718795,0xc9d7de,0x9cabb5,0xc5d3dc):
        bs.inputs['Metallic'].default_value=.55
        bs.inputs['Roughness'].default_value=.285
    if col in (0xe6edf3,0xf2f6fa):
        bs.inputs['Roughness'].default_value=.395
    if col==0x1b455b:
        # A subtle vertical tint on the sloping panes.
        links=m.node_tree.links.new
        n=m.node_tree.nodes.new
        coord=n('ShaderNodeTexCoord')
        split=n('ShaderNodeSeparateXYZ')
        links(coord.outputs['Object'],split.inputs[0])
        tint=n('ShaderNodeMapRange')
        for key,value in [('From Min',38.6),('From Max',41.8),('To Min',0.),('To Max',1.)]:
            tint.inputs[key].default_value=value
        links(split.outputs['Z'],tint.inputs['Value'])
        color=n('ShaderNodeMixRGB')
        color.inputs[1].default_value=(.008,.024,.050,1.)
        color.inputs[2].default_value=(.086,.197,.316,1.)
        links(tint.outputs[0],color.inputs[0])
        links(color.outputs[0],bs.inputs['Base Color'])
    if col==0xe6edf3:
        # The hull paint has a satin sheen. Use a low amplitude ripple in
        # the highlight so the surface stays smooth against the navy sweep.
        links=m.node_tree.links.new
        n=m.node_tree.nodes.new
        coord=n('ShaderNodeTexCoord')
        scale=n('ShaderNodeVectorMath')
        scale.operation='MULTIPLY'
        scale.inputs[1].default_value=(.14,.14,.43)
        links(coord.outputs['Object'],scale.inputs[0])
        texture=n('ShaderNodeTexNoise')
        texture.inputs['Scale'].default_value=1.
        texture.inputs['Detail'].default_value=2.4
        links(scale.outputs[0],texture.inputs[0])
        bump=n('ShaderNodeBump')
        bump.inputs['Distance'].default_value=.042
        bump.inputs['Strength'].default_value=.48
        links(texture.outputs[0],bump.inputs['Height'])
        links(bump.outputs['Normal'],bs.inputs['Normal'])
        pale=n('ShaderNodeMixRGB')
        pale.inputs[1].default_value=(.669,.729,.781,1.)
        pale.inputs[2].default_value=(.867,.895,.934,1.)
        links(texture.outputs[0],pale.inputs[0])
        links(pale.outputs[0],bs.inputs['Base Color'])
        bs.inputs['Coat Weight'].default_value=.29
        bs.inputs['Coat Roughness'].default_value=.27
opt.output.parent.mkdir(exist_ok=True,parents=True)
scene.render.filepath=str(opt.output.resolve())
bpy.ops.render.render(write_still=True)
print('Rendered',opt.output,'in %.2f s'%(time.perf_counter()-start),flush=True)
