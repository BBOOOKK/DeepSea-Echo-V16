"""Build a standalone HTML with no network dependencies. Run with Python 3."""
from pathlib import Path
import re,os,base64
os.chdir(Path(__file__).parent)
s=Path('index.html').read_text(encoding='utf8')
def read(name):return Path(name).read_text(encoding='utf8')
s=re.sub(r'<link rel="stylesheet" href="([^"]+)">',lambda m:'<style>'+read(m[1])+'</style>',s)
s=re.sub('<script src="([^"]+)"></script>',lambda m:'<script>'+read(m[1]).replace('</script>',r'<\/script>')+'</script>',s)
for plate in Path('封面').glob('*.jpg'):
 s=s.replace(plate.as_posix(),'data:image/jpeg;base64,'+base64.b64encode(plate.read_bytes()).decode('ascii'))
assert '<script src' not in s and 'rel="stylesheet"' not in s
s+='\n<!-- '+read('THREE-LICENSE.txt')+'\n'+read('CMOCEAN-LICENSE.txt')+' -->\n'
target=Path('../深海回响-V16.0-2K离线演示.html')
target.write_text(s,encoding='utf8')
print(target,target.stat().st_size)