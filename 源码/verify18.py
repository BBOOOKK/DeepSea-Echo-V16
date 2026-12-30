"""Rebuild the two paths from the pulse definition, then compare with the film."""
from pathlib import Path
import argparse
import json
import numpy as np

def verify(report):
    x=np.arange(7904,8161)
    for length,polarity in [(144,1),(48,1),(144,-1)]:
        s=np.hanning(length)*np.cos(np.pi*np.arange(length)/4)
        direct=np.correlate(s,s,'full')/(s@s)
        def path(distance):
            return .95/(1+distance/520)*np.interp(x-16*distance,
                np.arange(1-length,length),direct,left=0,right=0)
        a,b=path(500),path(504)*polarity
        c=a+b
        # Independent convolution using both delayed replicas in a 400-point record.
        y=np.zeros(400)
        for d,sign in [(500,1),(504,polarity)]:
            i=d*16-x[0]
            y[i:i+length]+=.95*sign/(1+d/520)*s
        r=np.convolve(y,s[::-1],mode='valid')[:len(c)]/(s@s)
        np.testing.assert_allclose(c,r,atol=1e-12,rtol=0)
        print(f'{length/12:g} ms  B × {polarity:+d}  502 m  {a[128]:.9f} + ({b[128]:.9f}) = {c[128]:.9f}')
        if length==144 and polarity==1:
            rows=np.stack([x/16,a,b,c],axis=1)[[96,128,160]]
            np.testing.assert_allclose(rows,report['checks']['sum18'],atol=1e-11,rtol=0)
            assert x[c.argmax()]==8032
            print('500、502、504 m 的合成相关',c[[96,128,160]])
        else:
            assert c[128]<.12
    print('逐点卷积与分路相关相加一致，3 × 257 个样本。')
    f=np.array(report['camera']['roomJoin'])
    np.testing.assert_allclose(f[5,1:],json.loads((Path(__file__).parent/'route.json').read_text())[402],atol=1e-7,rtol=0)
    v=np.diff(f[:5,1:],axis=0)*60
    print('返程 287 s 前后两侧的相邻帧，米每秒、偏航与仰角度每秒')
    for d in v[1:3]:
        print(f'{np.linalg.norm(d[:3])/2:.4f}   {np.degrees(d[3]):.4f}   {np.degrees(d[4]):.4f}')
    print('287.45 s 与片头第 402 帧穿窗机位一致。')

if __name__=='__main__':
    args=argparse.ArgumentParser()
    args.add_argument('report',nargs='?',type=Path,default=Path(__file__).resolve().parents[1]/'实验记录/film-final.json')
    verify(json.loads(args.parse_args().report.read_text(encoding='utf8')))
