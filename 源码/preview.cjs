// Select actual decoded frames from verify-video.py. FFmpeg writes two contact sheets.
const {readFileSync,writeFileSync,mkdirSync}=require('fs'),{execFileSync}=require('child_process'),path=require('path');
process.chdir(__dirname);
const d=JSON.parse(readFileSync('qa/decode.json','utf8'));
const folder=path.resolve('qa','proof');
mkdirSync(folder,{recursive:true});
for(const [label,ts] of [
 ['一镜到底预览',[1.5,5,6.7,8.1,11.8,13.65,17.9,20.55,24.5,27,31.98,32.81,36.95,40.7,41.08,42.7,43.4,46.5]],
 ['宣传片预览',[1.5,11.8,17.9,36.95,41.08,43.1,55.2,65.4,74.77,77.93,81.65,85.5,107.5,122.1,145.83,161,182.37,196.5,207.3,222.42,237,256.7,286.2,297]]
]){
 const choices=ts.map(t=>d.stills.map((n,i)=>[Math.abs(n/60-t),i,n]).sort((a,b)=>a[0]-b[0])[0]);
 const list=choices.map(([delta,i])=>"file '../movie"+i+".jpg'").join('\n');
 writeFileSync(path.join(folder,'still.txt'),list+'\n');
 const columns=ts.length===18?3:4;
 execFileSync('ffmpeg',['-v','error','-y','-f','concat','-safe','0','-i',path.join(folder,'still.txt'),'-vf','scale=720:405:flags=lanczos,tile='+columns+'x6:padding=6:margin=6:color=0x061724','-frames:v','1','-q:v','2','../'+label+'.jpg']);
 console.log(label,choices.map(v=>v[2]/60))
}
