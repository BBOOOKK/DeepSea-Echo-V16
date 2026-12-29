from pathlib import Path
import struct,json,base64,os,datetime
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
import xml.etree.ElementTree as ET
os.chdir(Path(__file__).parent)
url='https://noaa-wcsd-pds.s3.amazonaws.com/data/raw/Bell_M._Shimada/SH2106/EK80/Hake-D20210710-T000745.raw'
b=Path('active.part').read_bytes()
assert len(b)==16777216
i=0
pings=[]; times=[]; params={}
while i+8<=len(b):
 n,=struct.unpack_from('<I',b,i)
 if i+n+8>len(b):break
 assert struct.unpack_from('<I',b,i+n+4)[0]==n
 typ=b[i+4:i+8];d=b[i+16:i+4+n];stamp=struct.unpack_from('<Q',b,i+8)[0];i+=n+8
 if typ==b'XML0':
  xml=ET.fromstring(d.rstrip(b'\0'))
  if xml.tag=='Environment':speed=float(xml.get('SoundSpeed'))
  if xml.tag=='Parameter':
   ch=xml.find('Channel');params[ch.get('ChannelID')]=ch
 if typ==b'RAW3':
  key=d[:128].split(b'\0')[0].decode()
  if 'ES38B' not in key:continue
  ch=params[key];t,off,num=struct.unpack_from('<H2xii',d,128)
  assert (t,off,ch.get('ChannelMode'),float(ch.get('Frequency')),float(ch.get('SampleInterval')),float(ch.get('PulseDuration')))==(3,0,'0',38000,4e-5,.001024)
  assert abs(speed-1479.95204)<.001 and num>10200
  pings.append(np.frombuffer(d,'<i2',10200,140))
  times.append(datetime.datetime.fromtimestamp(stamp/1e7-11644473600,datetime.timezone.utc).isoformat(timespec='milliseconds'))
assert len(pings)>=32
def enc(x):return base64.b64encode(x.tobytes()).decode()
segs=[]
for name in ['passenger30','tanker50']:
 f,x=wavfile.read('../深海回响-公开数据/'+name+'.wav')
 x=resample_poly(x.astype(float),12000,f)
 for j in range(len(x)//18000):
  a=x[j*18000:(j+1)*18000]
  segs.append(enc(((a-a.mean())/a.std()).astype('<f4')))
print(len(pings),times[0],times[31])
Path('records.js').write_text('window.SURVEY='+json.dumps(dict(speed=speed,times=times[:32],url=url,noise=segs,power=enc(np.array(pings[:32],dtype='<i2'))))+';')
