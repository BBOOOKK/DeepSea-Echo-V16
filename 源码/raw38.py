import struct,datetime,numpy as np
import xml.etree.ElementTree as ET
def read38(b):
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
    return pings,times,speed
