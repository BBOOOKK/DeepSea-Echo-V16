"""Build the 60 fps opening from the modelled window crossing and V18 camera controls."""
from pathlib import Path
import numpy as np,json
from scipy.interpolate import CubicSpline
base=Path(__file__).resolve().parent
d=np.array(json.loads((base/'建模/教室航迹.json').read_text()))
t=np.arange(1921)/60
# Camera XYZ, yaw and elevation, lens/sensor width, roll. Angles in degrees.
keys=[]
def camera(t,x,y,z,yaw,pitch,f,roll=0):
 keys.append([t,x,y,z,np.radians(yaw),np.radians(pitch),f,np.radians(roll)])
def campus(t,x,y,z,*a):camera(t,2*x,8+2*y,2*z-290,*a)
def room(t,x,y,z,*a):campus(t,x-90,y+9.8,z-100,*a)
def deck(t,x,y,z,*a):
 shift=35.25+12.34*(t-32)
 camera(t,x+.936*shift,y,z+.352*shift,*a)
room(0,4.34,2.158,-8.327,-.8,.1,.69)
room(.59,4.05,2.169,-8.337,.07,.21,.69)
room(1.55,1.45,2.286,-8.191,4.33,-.68,.661,-.19)
room(2.45,-2.04,2.745,-8.151,9.28,-5.92,.577,-.36)
room(3.12,-3.26,2.689,-7.87,14.1,-9.6,.515,-.49)
room(4.29,-.276,1.947,-5.949,31.19,-7.37,.517,-1.2)
room(5.45,1.903,1.818,-3.83,65,-1.92,.516,-1.27)
room(6.30,2.566,2.047,-1.294,83.62,3,.519)
keys.append([6.7,*d[426]])
room(7.21,3.22,2.66,3.24,77.9,4.15,.537,.58)
# A longer acceleration leaving the open window. Roll dampens before
# the focus pull. The foreground trees and three poles are at different
# depths so parallax remains visible even with the longer flag lens.
campus(8.02,-79.11,13.42,-83.56,51.2,3.74,.535,.73)
campus(8.97,-62.47,13.28,-64.31,13.54,3.22,.657,.83)
campus(9.82,-44.87,12.32,-49.54,-18.32,3.25,.957,.55)
campus(10.55,-31.53,10.64,-40.41,-37.01,5.72,1.149,.12)
campus(11.31,-21.16,9.56,-35.26,-51.28,7.58,1.236,-.02)
campus(12.14,-13.25,7.95,-31.2,-64.22,9.72,1.202,-.19)
campus(12.83,-10.52,8.66,-28.38,-67.48,8.24,1.131,-.45)
campus(13.39,-10.97,10.13,-25.93,-56.91,2.59,1.019,-.5)
campus(14.31,-14.01,12.41,-18.16,-27.71,-7.27,.839,-.55)
campus(14.92,-16.54,11.15,-6.89,-25.4,-10.51,.737,-.62)
campus(15.78,-15.21,9.51,14.68,-46.01,-13.18,.64,.57)
campus(16.79,-8.96,7.77,42.65,-72.03,-7.98,.58,.69)
campus(17.24,-5.14,7.12,50.91,-84.64,-7.13,.575,.22)
campus(18.09,-1.74,7.06,53.5,-87.95,-6.64,.575,.07)
campus(18.92,2.98,7.56,54.42,-94.03,-6.92,.575,.11)
campus(19.48,7.54,8.88,53.58,-105.72,-7.21,.58,.35)
campus(20.36,16.88,13.14,52.76,-137.09,-8.4,.58,1.32)
campus(21.68,28.42,19.34,56.41,-191.71,-6.83,.612,1.47)
campus(23.14,30.3,24,68,-234.68,-6.68,.601,.97)
deck(24,112,65,-124,-232.19,-13,.598)
deck(25.8,117,72,-76,-216.8,-20.4,.494,-1.64)
deck(27.46,100,60,-26,-201,-25.72,.484,-.72)
deck(28.79,82,46,9,-176,-19,.49,-.54)
deck(30,68,35.8,25.4,-154,-3,.476,-.39)
deck(31.13,61.78,31.88,30.8,-146.5,5,.47,-.21)
deck(32,61,31.2,34,-143.5,6.8,.47)
keys=np.array(keys)
initial=(keys[1,1:]-keys[0,1:])/2
final=[.936*12.34,0,.352*12.34+4,0,0,0,0]
e=CubicSpline(keys[:,0],keys[:,1:],bc_type=((1,initial),(1,final)))(t)
# Stay below the sight line from the school flags to the roof parapet.
# Change height and pitch together, keeping the centre pole in frame. The
# near terrace has shorter crowns in campus.js, checked against all frames.
def smooth(x):
    u=np.clip(x,0.,1.)
    return u**3*(10+u*(-15+6*u))
drop=1.84*smooth((t-9.6)/1.99)*smooth((14.66-t)/2.01)
dist=np.maximum(10.,np.hypot(e[:,0]/2,(e[:,2]+290)/2+62))
rise=np.maximum(0.,14.-(e[:,1]-8)/2.)
e[:,1]-=2*drop
e[:,4]+=np.arctan2(rise+drop,dist)-np.arctan2(rise,dist)
# Remove the steering jerk once the camera releases the flags. Blend only
# the yaw curvature, leaving the eye path, flag interval and gate pose intact.
from scipy.ndimage import gaussian_filter1d
tap=np.clip(np.minimum(t-12.03,17.7-t)/1.23,0.,1.)
tap=tap*tap*(3.-2.*tap)
yaw=e[:,3].copy()
e[:,3]+=tap*(gaussian_filter1d(yaw,30)-yaw)
# Dampen the second sweep over the campus road. This only changes gaze,
# never the physical eye trajectory, lens or surveyed classroom crossing.
# Preserve the direction on either side of the blend with a quintic ramp.
# Lengthen the focus pull from the window. Interpolate the field angle
# rather than the lens ratio so magnification changes smoothly.
hfov=2*np.arctan(.5/e[:,5])
weight=smooth((t-6.7)/1.1)*smooth((13.33-t)/1.83)
hfov+=weight*(gaussian_filter1d(hfov,46)-hfov)
e[:,5]=.5/np.tan(hfov/2)
# Keep the track through the window unchanged while the line of sight
# catches up with the flags. Avoid simultaneous peak pan and peak zoom.
entry=smooth((t-6.7)/1.14)*smooth((11.95-t)/1.91)
e[:,3]+=entry*(gaussian_filter1d(e[:,3],39)-e[:,3])
# Replace the whip above the road by a longer turn, starting at the side
# of the gate. Anchor the moment the inscription is facing the viewer.
tap=smooth(np.minimum((t-14.36)/4.34,(27.2-t)/3.20))
e[:,3]+=tap*(gaussian_filter1d(e[:,3],64)-e[:,3])
# Give both wings extra headroom during the longer yaw blend. Ease the
# camera back above the water and continue a little further north. No
# gate geometry or nominal lens angle is altered to fit the framing.
e[:,2]+=2.*5.13*smooth((t-15.24)/2.28)*smooth((22.93-t)/3.53)
e[:,0]+=2.*5.52*smooth((t-17.48)/1.87)*smooth((22.74-t)/3.27)
# 3D-BOX rail referenced to its endpoint chord. Carry the lateral movement
# and bank into the release from shore, vanishing before deck approach.
rail=np.asarray(json.loads((base/'建模/LibTV下降轨迹.json').read_text())['samples'])
assert np.all(np.diff(rail[:,0])>0)
u=np.clip((t-18.45)/7.1,0.,1.)
weight=np.sin(np.pi*u)**4
drift=CubicSpline(rail[:,0],rail[:,1:],bc_type='natural')(u*rail[-1,0])-np.outer(1.-u,rail[0,1:])-np.outer(u,rail[-1,1:])
e[:,0]+=weight*.68*drift[:,0]
e[:,1]+=weight*.47*drift[:,1]
e[:,2]+=weight*.62*drift[:,2]
e[:,6]+=weight*np.radians(-.0082*drift[:,4])
for lo,hi in [(17.2,1154/60),(1154/60,24.)]:
 a=np.diff(np.degrees(e[round(lo*60):round(hi*60)+1,3]))*60
 print('Release over shore',lo,hi,'deg/s and deg/s²',abs(a).max(),abs(np.diff(a)*60).max())
for field in [yaw,e[:,3]]:
 speed=np.diff(np.degrees(field))*60
 acc=np.diff(speed)*60
 print('Gate pan, speed + accel',speed[780:960].min(),speed[780:960].max(),abs(acc[780:960]).max())
# Check the horizontal field of view and its rate near the three flagstaffs.
hfov=np.degrees(2*np.arctan(.5/e[:,5]))
for lo,hi in [(6.7,11.31),(10.5,14.31),(17.45,18.83)]:
 a=hfov[round(lo*60):round(hi*60)+1]
 print(lo,hi,'HFOV',a.min(),a.max(),'max abs rate',abs(np.diff(a)).max()*60)
assert np.allclose(d[426],e[402])
for a in [d,e]:
 vel=np.diff(a[:,3])*60*180/np.pi
 print('yaw max',abs(vel).max(),abs(vel).argmax()/60)
print('End and velocity',e[-1],(e[-1]-e[-2])*60)
(base/'route.json').write_text(json.dumps(e.round(10).tolist(),separators=(',',':')))
