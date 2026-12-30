"""Time-locked stereo effects. Synthetic environmental noise and transducer clicks only.
No field recordings, score, sampled audio, or narration. FFmpeg is used for muxing only.
"""
from pathlib import Path
import subprocess,os,wave,sys
import numpy as np
from scipy import signal
os.chdir(Path(__file__).parent)
Path("qa").mkdir(exist_ok=True)
fs=48000
rng=np.random.default_rng(304303)
mix=np.zeros((300*fs,2),np.float32)
def time(n):return np.arange(n,dtype='f')/fs
def shape(t,a,b):return (.5-.5*np.cos(np.pi*np.clip((t-a)/(b-a),0,1)))
def bed(a,b,lo,hi,level,attack,rel,pan=0,move=0,chop=0):
    i,j=round(fs*a),round(fs*b)
    z=mix[i:j]
    t=time(len(z))
    env=level*shape(t,0,attack)*(1-shape(t,b-a-rel,b-a))
    if chop:env*=.76+.17*np.sin(t*chop)+.1*np.sin(t*chop*.447+1.63)+.12*np.sin(t*chop*.756+6)
    stereo=np.clip(pan+np.linspace(-move,move,len(z),dtype='f'),-.98,.98)
    filt=signal.butter(2,[lo,hi],btype="bandpass",fs=fs,output="sos")
    def layer():
        v=signal.sosfilt(filt,rng.standard_normal(len(z),dtype='f')).astype('f')
        return v/max(v.std(),1e-6)
    base=layer()
    for k in range(2):z[:,k]+=(.84*base+.53*layer())*env*np.sqrt(1+(2*k-1)*stereo)
def ping(a,gain=1,width=.012,pan=0):
    # The first arrival is an exact Hann-windowed 1500 Hz burst. Later taps give audible decay.
    for lag,att in [(0,1),(.017,.27),(.033,.13),(.054,.08),(.092,.05),(.136,.03)]:
        n=round(fs*width);t=time(n)
        x=np.hanning(n)*np.cos(2*np.pi*1500*t)*.135*att*gain
        i=round(fs*(a+lag))
        for c in [0,1]:mix[i:i+n,c]+=x*np.sqrt(1+(2*c-1)*pan)
def bubble(a,level):
    f=rng.uniform(306,2400);d=rng.uniform(.016,.072);t=time(round(d*fs))
    v=level*np.sin(2*np.pi*f*t*(1+t*2))*np.exp(-t*85)*shape(t,0,.0019)
    i=round(fs*a);mix[i:i+len(v),rng.integers(2)]+=v
bed(0,8,67,810,.0056,.52,1.5,chop=1.2)
for a in [1.25,1.52,2.03,2.28,2.57]:
    bed(a,a+.145,1400,5300,.004,.032,.101,pan=-.34)
for a in [4.6,6.6,12.4,20.6,28.8,32.04,40.1]:
    bed(a-.85,a+1.45,67,375,.015,.93,1.37,move=.8)
bed(5.45,41.14,290,2700,.0083,2.29,.31,pan=-.12,chop=1.93)
bed(6.11,41.3,83,780,.012,3.1,.52,chop=1.37)
bed(19.5,43.9,34,96,.016,5.8,3.2,chop=3.63)
def waves(start,end):
    for a in np.arange(start,end-1.9,2.71):
        d=min(end-a,rng.uniform(2.2,4.7))
        bed(a,a+d,520,5480,rng.uniform(.004,.011),.36*d,.64*d,pan=rng.uniform(-.44,.44),move=.39)
waves(18.74,41.04)
bed(40.31,41.47,95,4200,.019,.6,.51,move=.72)
bed(40.74,43.72,37,281,.055,.38,2.29)
for i in range(340):
    p=rng.random()**1.87
    bubble(40.9+p*3.95,.029*(1-p))
for i in range(8):
    a=40.97+28*i
    bed(max(40.97,a-3),min(251,a+31),38,204,.008,2.93,4.5,chop=.77)
    bed(max(40.97,a-2),min(251,a+32),218,663,.0038,3.93,5.6,chop=2.14)
import json
anchors=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require("./timeline.cjs").warp))']))
def sec(t):
    for (a,b),(x,y) in zip(anchors,anchors[1:]):
        if a<=t<x and y>b:return b+(t-a)*(y-b)/(x-a)
    raise ValueError(t)
for a in [48.09,55.5,65.2,81.3,90.7,100.4,113.45,129.5,134.7,141.2,148.45,158.12,168.17,179.81,187.11,195.42,205.42,213.5,220.4,227.64,283.8]:
    t={129.5:126.5,134.7:131.2}.get(a,sec(a))
    width=.004 if a in [129.5,134.7,283.8] else .012
    ping(t,.75 if a<56 else .46,width)
    if a<56 or a in [100.4,113.45,129.5,134.7,283.8]:
        ping(t+2*500/1500,.31,width,pan=-.42);ping(t+2*504/1500,.23,width,pan=.42)
    if a in [65.2,81.3,90.7]:
        ping(t+2*350/1500,.31,width,pan=-.42);ping(t+.96,.23,width,pan=.42)
# Reflected room noise recedes on exit. Four sets of peaks are separated by pan.
bed(5.94,7.81,530,4200,.011,.69,1.14,move=.64)
for k,at in enumerate([212.98,214.14,215.30,216.46]):
    at=sec(at)
    if k>=2:bed(at,at+.235,750,1545,.013,.019,.19,pan=-.64)
    if k%2==0:bed(at+.27,at+.57,430,891,.018,.031,.25,pan=.59)
for j,a in enumerate([46,53.2,58.5,64,68.5,76.9,82.3,87.9,93.4,98.9,106.1,113,119,126.25,131.2,136,142.43,151.2,154.62,165.1,170.2,177.08,183.45,191.8,199,204,213.1,227.09,233.67,240.12,248.6,260.86,275.04,286.8]):
    bed(a-1.43,a+1.78,80,485,.011,1.49,1.72,move=.87*(-1)**j)
    bed(a-.19,a+1.87,36,115,.019,.17,1.87)
    bed(a-.66,a+.86,710,1900,.003,.67,.84,move=.68)
# Optical handoffs. Approach the detector on one bearing and leave on the other.
for j,m in enumerate([98,114,211,228]):
    bed(m-.62,m+.54,231,1280,.008,.52,.55,move=.75*(-1)**j)
bed(40.84,41.72,850,4100,.014,.18,.61,chop=7.2)
bed(246,290.27,45,206,.012,2.85,3.91,chop=1.5)
bed(247.1,290.21,240,2355,.0053,4.5,3.8,chop=1.31)
waves(248.4,272.95);waves(273.7,289.63)
for j in range(32):ping(248.01+j*.338,.153,.006,pan=j/23-.72)
import json
for e in json.loads(Path('实操/inputs.json').read_text()):
    if e['action']=='click':
        a=e['t']
        bed(a,a+.068,550,4486,.019,.002,.062,pan=e['x']-.5)
        bed(a+.084,a+.127,320,3114,.011,.002,.038)
bed(101.28,110.35,740,3770,.0027,1.21,1.35,move=-.53,chop=13)
for j,a in enumerate([157.9,158.7,160.54,162.2]):
    bed(a-.25,a+.40,218,860,.008,.23,.39,pan=-.47+j*.31)
bed(10.44,15.18,491,3988,.0065,.98,1.36,move=.84,chop=4.13)
bed(289.13,300,71,822,.0077,2.4,1.98,chop=1.2)
for a in [290.93,291.41,291.83,293.65,294.13,294.5,296.16,296.61,297.03,297.64]:
    bed(a,a+.236,1282,5200,.006,.033,.13,move=.24,chop=16)
# Latch, wake receding into an open classroom, then chalk on the board.
bed(123.996,124.119,940,3260,.024,.005,.106,pan=.34)
bed(282.3,288.4,255,1750,.009,2.2,1.48,move=-.38)
bed(287.19,287.91,81,417,.019,.24,.43,move=.72)
bed(287.4,289.65,1190,3790,.003,.42,1.27,chop=9)
for a in [.12,.55,290.5,293.2,295.6]:
    bed(a,a+.32,2540,5740,.006,.033,.14,move=.31,chop=37)
mix*=.7/np.max(abs(mix))
print('peak',abs(mix).max(),'rms',np.sqrt(np.mean(mix**2)),'seconds',len(mix)/fs)
with wave.open("qa/环境声.wav","wb") as w:
    w.setparams((2,2,fs,0,'NONE',''));w.writeframes((mix*32767).astype('<i2').tobytes())
if '--sound-only' not in sys.argv:
    subprocess.run(['ffmpeg','-loglevel','error','-y','-i','qa/master.mp4','-i','qa/环境声.wav','-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','224k','-movflags','+faststart','../深海回响-V18.0-五分钟宣传片-2K60.mp4'],check=True)


