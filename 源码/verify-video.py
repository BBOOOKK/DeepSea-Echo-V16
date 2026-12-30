"""Decode the actual delivered MP4. Verify time base, motion, subtitles and selected frames."""
import av,numpy as np,json,sys,os,math,re
from pathlib import Path
from fractions import Fraction
os.chdir(Path(__file__).parent)
seconds=300
Path('qa').mkdir(exist_ok=True)
p=Path('../深海回响-V18.0-五分钟宣传片-2K60.mp4')
if not p.exists():p=Path('../-V18.0-.-2K60.mp4')
c=av.open(str(p)); st=c.streams.video[0]
assert len(c.streams.audio)==1 and st.cctx.width==2560 and st.cctx.height==1440
assert st.average_rate==60 and st.frames==seconds*60
assert abs(c.duration/1e6-seconds)<.000021 and st.cctx.codec.name=='h264'
st.cctx.thread_type='AUTO'; st.cctx.thread_count=6
# Review early and late readings of each chapter and inspect both handoffs on either side.
import subprocess
start=json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require("./timeline.cjs").shots.map(s=>s.start/60)))']))+[300]
sample_times=[0,1.5,3.2,5,6.5,6.9,7.1,7.3,8.1,10.4,11.35,11.7,12,12.27,13.7,15.2,16.8,17.9,19,20.55,22.6,24.5,27,28.5,29.8,30.6,31.9,1919/60,32,32.2,33.6,34.9,38.8,42.7,42.95,43,43.4,44.7,46.3,50.5,52.77,54.77,55,55.8,69.2,73.3,76.7,79.5,87,97.5,109,112.59,133.9,135,139.5,230.92,237,240.4,284,288.2,298.8,299.96]
sample_times.extend(a+(b-a)*m for a,b in zip(start,start[1:]) for m in (.309,.781))
sample_times.extend([95.84,96.22,97.1,117.51,121.54,130.84,151.87,154.07,158.77,160.91,163.8,177.66,220.86,232.44,244.29,247.61,249.83,251.14,251.51,251.92,252.42,253.51,259.94,290.18])
sample_times.extend([11.8,17.55,31.45,32.81,34.2,42.98,73.8,85.4,118.53,151.33,157.05,178.5,187.4,203.33,215.46,228.54,236.8,246.61,250.51,255.6,257.1,259.5,262.3,265.1,267.1,268.4,270.2,273.54,275.9,277.55,280.06,282.3,286.1,291.7,295.57])
sample_times.extend([6.7,10.5,13,18.1,23.15,127.3,165,175.5,185.3,214,218.5,261.1,263.9,276.65,278.45])
sample_times.extend([40.7,40.92,41,41.06,41.22,41.47,49.96,50.1,67,78.54,84.35,90,102.8,113.26,146.86,154,159,164,167.9,176.35,180.96,198.1,202,205.87,208.15,211.35,222.47,228.08,246.26,251,256.12,263.4,280.51,297.2])
# Inspect both sides of the new time anchors, controls, phasor and in-scene reveal.
sample_times.extend([4.9,13.65,15.8,31.98,32.02,36.95,37.5,40.98,41.08,43.1,44.92,45.1,48.95,49.02,51.65,55.2,60.24,65.4,74.77,77.93,79.31,80.33,81.65,85.5,95,98.91,99.32,100.9,102.46,104.31,106.1,107.5,108.9,110,111.8,112.93,113.08,117.9,122.1,126.9,132.5,139.7,145.83,154.5,161,169.9,173.1,180.94,182.37,185.44,187.2,189,194.56,196.5,207.3,212.95,213.13,215,217.1,219.56,220.1,221,222.42,224.1,225,226.89,227.22,237,244,248,249.41,256.7,269,274.93,275.1,286.2,290,293,295.8,297,298.7])
sample_times.extend([25.7,26.55,40.88,41.18,41.35,98.5,98.9,99,99.5,110.49,110.54,110.83,111.7,112.7,113,113.05,113.52,158.7,212.52,212.92,213,213.46,224.2,226.41,226.98,227,227.04,227.55,285,287.2,288,289,291,296])
sample_times.extend([40.74,41.18,61.37,64,70.5,74.4,80.4,81.1,82,83.25,83.5,83.8,84,85.5,101.32,115.6,122.9,124.42,158.7,161.48,168.5,169,169.4,170,171.5,173.1,173.7,184.39,187.87,194.1,215.22,221.19,222.65,223.23,224.85,237.5,241.0,253.02,272,286.55,292.22,294.68,296.3,298.44])
sample_times.extend([123.98,124,125.95,126.48,126.50,126.6,131.18,131.2,171.8,175.8,223.44,223.45,224.7,224.8,235.9,270,272,275,278,281,283.5,285.1,286,286.5,287,287.45,288,289.5,290.7,293.18,293.20,295.58,295.6,297.4])
sample_times.extend([52.1,53.9,54.7,56.53,57.8,58.99,59.7,97.98,98,98.07,113.94,114,118.98,119,119.6,121.49,121.50,122.46,159.85,166,172.7,174.1,190.7,210.98,211,211.13,213.3,215.5,218,221.25,222.9,224.88,224.9,226.28,226.3,227.97,228,228.3,235.5,240,240.5,242,245.5,256.9,260,262,266,268,286.98,287.02])
sample_times=list(dict.fromkeys(round(x*60)/60 for x in sample_times))
samples={round(t*60):i for i,t in enumerate(sample_times)}
assert len(samples)==len(sample_times)
dur=0;prev=None; previousFrame=None; candidates=[]; repeats=[];drifts=[];dark=[];jumps=[]
codec=av.CodecContext.create('mjpeg','w');codec.width=1920;codec.height=1080;codec.pix_fmt='yuvj420p';codec.time_base=Fraction(1,60);codec.qmin=2;codec.qmax=3;codec.open()
for i,f in enumerate(c.decode(video=0)):
    error=abs(float(f.pts*st.time_base)-i/60);drifts.append(error)
    assert error<.000022,(i,error)
    y=np.ndarray((f.height,f.planes[0].line_size),np.uint8,buffer=f.planes[0])[:,:f.width]
    a=y[::9,::9].astype(np.int16)
    if prev is not None:
        change=np.abs(a-prev)
        if not change.max():
            # A 9-pixel grid can miss very small motion as a camera eases to a stop.
            # Confirm every candidate against all decoded pixels, including chroma.
            old=previousFrame.to_ndarray(format='yuv420p')
            new=f.to_ndarray(format='yuv420p')
            diff=int(np.count_nonzero(old!=new))
            candidates.append(dict(frame=i,changedY=int(np.count_nonzero(old[:f.height]!=new[:f.height])),changedYUV=diff))
            if not diff:repeats.append(i)
        jumps.append((float(change.mean()),i))
    if a.max()<55 and 36<i<st.frames-50:dark.append(i)
    if i in samples:
        down=f.reformat(codec.width,codec.height,format='yuvj420p')
        down.pts=i;down.time_base=Fraction(1,60)
        Path(('qa/movie')+str(samples[i])+'.jpg').write_bytes(b''.join(bytes(q) for q in codec.encode(down)))
    prev=a;previousFrame=f;dur=i+1
assert dur==seconds*60
caps=[]
if dur==18000:
    caps=Path('../深海回响-V18.0-中文字幕.srt').read_text(encoding='utf-8-sig').strip().split('\n\n')
    def stamp(s):
        h,m,r,ms=map(int,re.split('[:,]',s));return h*3600+m*60+r+ms/1000
    assert len(caps)==len(json.loads(subprocess.check_output(['node','-e','console.log(JSON.stringify(require("./timeline.cjs").cues))'])))
    # With the build dependencies present, check every line and time against the
    # exact same frame numbers that drive the burnt-in captions.
    if True:
        import subprocess
        reference=subprocess.check_output(['node','-e','process.stdout.write(require("./timeline.cjs").srt)','time','final']).decode('utf-8')
        assert '\n\n'.join(caps)==reference.strip(), '时间轴与 SRT 不一致'
    end=0
    for i,cue in enumerate(caps):
        idx,ts,txt=cue.splitlines()
        left,right=map(stamp,ts.split(' --> '))
        assert int(idx)==i+1 and end<left<right<=seconds
        end=right
with av.open(str(p)) as audio:
    stream=audio.streams.audio[0]
    assert stream.cctx.sample_rate==48000 and stream.cctx.channels==2 and abs(float(stream.duration*stream.time_base)-300)<.025
    peak=0.0
    ns=0
    for frame in audio.decode(audio=0):
        peak=max(peak,float(np.max(np.abs(frame.to_ndarray()))))
        ns+=frame.samples
    assert 0.1<peak<.995 and abs(ns-300*48000)<1025
res=dict(codec=st.cctx.codec.name,frames=dur,fps=float(st.average_rate),duration=c.duration/1e6,width=st.cctx.width,height=st.cctx.height,audioStreams=1,sampleRateHz=48000,soundPeak=peak,decodedAudioSamples=ns,bytes=p.stat().st_size,subtitles=len(caps),maxPtsErrorSeconds=max(drifts),unchangedSampledFrames=len(candidates),sampleGridCandidates=candidates,identicalDecodedFrames=len(repeats),darkFrames=len(dark),unchangedAt=repeats,largestAdjacentMeanLumaChanges=sorted(jumps,reverse=True)[:10],stills=list(samples))
Path('qa/decode.json').write_text(json.dumps(res,indent=2));print(res)
assert not dark and max(drifts)<.000022 and not repeats
