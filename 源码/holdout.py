"""Build and independently check the frozen file-level holdout. Python 3.12 + NumPy/SciPy."""
from pathlib import Path
import struct,json,base64,sys,datetime,os
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
os.chdir(Path(__file__).parent)
files=['Passengership16','Tanker19','Cargo41','Tug49']
names=['客船','油轮','货船','拖轮']
def enc(a):return base64.b64encode(a.tobytes()).decode()
noise=[]
for s in files:
 f,x=wavfile.read('../深海回响-公开数据/'+s+'.wav')
 assert f==32000 and len(x)==9*f
 for a in resample_poly(x.astype(float),3,8).reshape(6,18000):
  noise.append(((a-a.mean())/a.std()).astype('<f4'))
# Use the original RAW3 decoder, independently recompute the power peaks.
from raw38 import read38
P,times,speed=read38(Path('active.part').read_bytes()+Path('extended.part').read_bytes())
assert len(P)>=64 and len(noise)==24
P=np.array(P[32:64],dtype='<i2')
ds=dict(noise=list(map(enc,noise)),power=enc(P),names=names,speed=speed,times=times[32:64],files=files)
r=np.arange(1,10201)*.00002*speed;w=np.hanning(27);w/=w.sum()
peaks=[]
for a in P:
 p=np.convolve(2.**(a/256),w,'same')
 peaks.append(r[np.argmax(np.where((r>=30)&(r<=300),p,-1))])
print('NOAA 33–64',np.median(peaks),np.median(np.abs(np.diff(peaks))))
n=np.arange(144);tx=np.hanning(144)*np.cos(np.pi*n/4);E=tx@tx
clean=np.zeros(18000)
for d in [350,720]: clean[d*16:d*16+144]+=.95/(1+d/520)*tx
rows=['file,start_s,sigma,A_m,B_m,hits,false_peaks,blank_peaks']
for sigma in [.15,.4,.7]:
 counts=[]
 for i,raw in enumerate(noise):
  def detect(rx):
   c=np.correlate(rx,tx,'valid')/E
   cand=[z for z in range(1,len(c)) if c[z]>max(.12,4.6*sigma/np.sqrt(E)) and c[z]>c[z-1] and (z==len(c)-1 or c[z]>=c[z+1])]
   h=[]
   for z in sorted(cand,key=lambda z:-c[z]):
    if all(abs(z-y)>144*.82 for y in h):h.append(z)
   return np.array(h)/16
  a=raw.astype(float)*sigma
  h=detect(clean+a);blank=detect(a)
  ok=[next((d for d in h if abs(d-t)<=4.5),None) for t in [350,720]]
  m=sum(d is not None for d in ok);counts.append([m,len(h)-m,len(blank)])
  rows.append(','.join(map(str,[files[i//6],f'{i%6*1.5:.1f}',f'{sigma:.2f}',*[f'{d:.4f}' if d is not None else '' for d in ok],*counts[-1]])))
 print(sigma,np.array(counts).reshape(4,6,3).sum(1).tolist(),np.sum(counts,axis=0))
outputs={'holdout-data.js':'window.TEST_SET='+json.dumps(ds,ensure_ascii=False,separators=(',',':'))+';',
'留出船噪.csv':'\ufeff'+'\r\n'.join(rows),'留出测线.csv':'\ufeff'+'\r\n'.join(['ping,UTC,peak_m']+[f'{33+j},{times[32+j]},{v:.6f}' for j,v in enumerate(peaks)])}
for name,val in outputs.items():
 file=Path(name) if name.endswith('.js') else Path('../实验记录')/name
 if '--build' in sys.argv:file.write_bytes(val.encode())
 assert file.read_bytes()==val.encode(),name
 print('OK',file)
