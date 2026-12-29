"""用随包 CSV 刷新图表数据，仅使用 Python 标准库。"""
from pathlib import Path
from statistics import median
import csv,json,re
from xml.etree import ElementTree

home=Path(__file__).resolve().parent
def rows(name):
    with (home.parents[1]/'实验记录'/(name+'.csv')).open(encoding='utf-8-sig') as f:
        return list(csv.reader(f))[1:]
d={}
q=rows('四组筛峰对照')
charts=[]
for i in range(1,5):
    a=[r for r in q if int(r[0])==i]
    assert len(a)==257 and all(float(r[4])==494+j/16 for j,r in enumerate(a))
    if i==2:
        rejected=[j for j,r in enumerate(a) if float(r[4])==504 and int(r[6]) and not int(r[7])]
        assert len(rejected)==1
        d['rejected']=rejected[0]
    charts.append(dict(ms=float(a[0][1]),gate=float(a[0][2]),y=[float(r[5]) for r in a],peaks=[j for j,r in enumerate(a) if int(r[7])],n=sum(int(r[6]) for r in a)))
assert [len(c['peaks']) for c in charts]==[1,1,2,5]
d['charts']=charts
a=rows('分辨力容差对照')
assert len(a)==432 and all(len({v[4] for v in a[i:i+4]})==1 for i in range(0,432,4))
d['passed']=[sum(int(r[9]) for r in a[i::4]) for i in range(4)]
assert d['passed']==[65,60,58,57]
d['gaps']=sorted(set(int(r[0]) for r in a))
d['widths']=sorted(set(int(r[1]) for r in a))
d['grid']={r[0]+'-'+r[1]:int(r[9]) if int(r[5])==2 else -1 for r in a[2::4]}
assert len(d['grid'])==108 and list(d['grid'].values()).count(0)==7
a=rows('固定斜距相位对照')
d['energy']=[float(a[0][7]),float(a[-1][7])]
assert [round(x,4) for x in d['energy']]==[1.2456,0.7544]
a=rows('补零长度对照')
d['tail']=[float(r[3]) for r in a[:16]]
assert abs(d['tail'][0]-.05052)<.000001 and max(abs(float(r[4])) for r in a if int(r[0])==8208)<1e-12
d['meters']=[float(r[3]) for r in rows('SH2106')]
d['medianFirst']=round(median(d['meters']),2)
assert len(d['meters'])==32 and d['medianFirst']==66.86
a=rows('DeepShip')
d['hits']=[[s,sum(int(r[5]) for r in a if float(r[0])==s)] for s in sorted(set(float(r[0]) for r in a))]
assert [t for s,t in d['hits']]==[20,20,19,0]

# 对应同一格脉宽和距离差，防止只按总数推断新增双峰。
a=rows('同相反相分辨力对照')
assert len(a)==216
double=[]; passed=[]
for sign in (1,-1):
    cells={(int(r[1]),int(r[2])):r for r in a if int(r[0])==sign}
    assert set(cells)=={(g,w) for g in d['gaps'] for w in d['widths']}
    double.append({key for key,r in cells.items() if int(r[6])==2})
    passed.append({key for key,r in cells.items() if int(r[9])})
assert passed[0]==passed[1] and len(passed[0])==58 and double[0]<double[1]
assert [len(x) for x in double]==[65,87] and not (double[1]-double[0])&passed[1]
d['phase']=[len(x) for x in double]+[len(passed[0]),len(double[1]-double[0])]
# 固定四组使用相同录音区间，分别统计 1 m 容差与采样点精确读数。
a=rows('近邻船噪门限对照')
assert len(a)==40 and all(float(r[6])==.4 for r in a)
d['matrix']=[]
for group in range(4):
    b=a[group*10:group*10+10]
    assert len({(r[4],r[5]) for r in b})==10 and [(r[4],r[5]) for r in b]==[(r[4],r[5]) for r in a[:10]]
    assert len({tuple(r[:4]) for r in b})==1 and int(b[0][3])==int(group in [0,3])
    d['matrix'].append([round(float(b[0][0]),3),round(float(b[0][1]),4),round(float(b[0][2]),4),
                        sum(int(r[12]) for r in b),sum(r[9]=='500 504' for r in b)])
assert d['matrix']==[[1,.3287,.6198,0,0],[1,.3287,.3553,10,7],[1.744,1,.6198,0,0],[1.744,1,.3553,10,10]]
# 只核对开头 16 点的相关峰值，整段检测结果另由 CSV 最后一列给出。
a=rows('补零与测距对照')
assert len(a)==48
d['fft']=[]
for n in (8192,8208,16384):
    b=[r for r in a if int(r[0])==n]
    assert [int(r[1]) for r in b]==list(range(16)) and len({tuple(r[4:]) for r in b})==1
    assert float(b[0][6])==.12 and b[0][7]=='502' and float(b[0][5])==max(float(r[3]) for r in b)
    d['fft'].append([n,float(b[0][4]),float(b[0][5]),float(b[0][7])])
assert round(d['fft'][0][1],5)==.05052 and round(d['fft'][0][2],7)==.0000521
assert all(error<1e-12 for _,error,_,_ in d['fft'][1:])
a=rows('弱目标幅比对照')
assert len(a)==21 and a[4][7]=='500' and a[5][7]=='500 504'
d['weak']=[round(float(a[j][5]),4) for j in [4,5]]
assert d['weak']==[.0965,.1206]
a=rows('无目标船噪对照')
assert len(a)==150
d['blank']=[]
for gate in [.3553,.3]:
    b=[[r for r in a if int(r[0])==n and float(r[1])==gate] for n in range(3)]
    assert all(len(c)==10 for c in b) and all([v[2:4] for v in c]==[v[2:4] for v in b[0]] for c in b)
    fp=sum(int(r[7]) for r in b[0])
    assert all(sum(int(r[7]) for r in c)==fp for c in b)
    d['blank'].append([gate,sum(int(r[6]) for r in b[2]),sum(int(r[7])>0 for r in b[0]),fp])
assert d['blank']==[[.3553,20,0,0],[.3,20,4,6]]
a=rows('连续相位判决对照')
assert len(a)==1083 and all(a[j+1][5:]==a[j+2][5:] for j in range(0,len(a),3))
d['changed']=sum(a[j][5]!=a[j+1][5] for j in range(0,1080,3))
d['rules']=[r[5].split() for r in a if r[0]=='180']
assert d['changed']==248 and d['rules']==[['497','504.75'],['499.25','506.75'],['499.25','506.75']]
a=rows('折回误报对照')
b=[r for r in a if float(r[0])==510]
assert len(a)==242 and [r[6] for r in b]==['0.5 500','500 510'] and [int(r[4]) for r in b]==[112,0]
d['ghost']=[round(float(r[5]),4) for r in b]
assert d['ghost']==[.2839,0]
a=rows('留出船噪')
assert len(a)==72 and len(set(r[0] for r in a))==4 and all(int(r[6])==int(r[7])==0 for r in a)
d['test']=[sum(int(r[5]) for r in a if float(r[2])==sig) for sig in [.15,.4,.7]]
a=rows('留出测线')
assert [int(r[0]) for r in a]==list(range(33,65))
v=[float(r[2]) for r in a]
d['transect']=[round(median(v),2),round(median(abs(x-y) for x,y in zip(v,v[1:])),2)]
assert d['test']==[48,46,5] and d['transect']==[59.63,14.92]
print('弱回波、空白对照、判决规则、折回误报及留出数据通过。')
# 在逐角实验中检查三种计数，并逐格核对近端误报的位置。
a=rows('峰距与初相联合扫描')
b=rows('容差区间与严格峰距')
assert len(a)==7*360 and len(b)==7
d['counts']=[]
for i,r in enumerate(b):
    partial=a[i*360:i*360+360]
    assert [int(q[1]) for q in partial]==list(range(360)) and all(r[0]==q[0] for q in partial)
    counts=[sum(int(q[j]) for q in partial) for j in [-3,-2,-1]]
    assert counts==list(map(int,r[-3:])) and (int(r[2])<=96)==bool(int(r[4]))
    d['counts'].append([float(r[0]),*counts])
assert d['counts'][2:4]==[[7,276,95,95],[6,183,176,176]]
d['bounds']=[int(b[1][2]),round(float(b[1][3])*16),int(b[1][-2])]
assert d['bounds']==[97,96,0]
a=rows('近端假峰逐点定位')
alarms=[r for r in a if int(r[6])]
assert len(a)==121 and len(alarms)==48 and all(int(r[2])>0 for r in a)
first=alarms[0]
assert float(first[0])==508.5625 and int(first[3])==1 and float(first[5])<.12<float(first[4])
d['first']=[float(first[0]),int(first[3]),float(first[4]),float(first[5]),len(alarms)]
print('7 档筛峰间隔、360 个初相与 121 个近端回绕位置核对通过。')
pairs=rows('逐角配对复核')
d['pair10']=[sum((int(r[-3]),int(r[-2]))==state for r in pairs) for state in [(0,0),(0,1),(1,0),(1,1)]]
assert len(pairs)==360 and d['pair10']==[184,81,0,95]
bounds=rows('容差边界复核')
d['bound10']=[int(r[6]) for r in bounds if float(r[0])==8 and float(r[1]) in (1,1.0625,1.25)]
assert len(bounds)==147 and d['bound10']==[0,0,36]
pad=rows('逐点补零复核')
d['pad10']=[next(int(r[1]) for r in pad if test(r)) for test in
    (lambda r:int(r[5])==0,lambda r:int(r[7])==2,lambda r:r[6]=='500 510',lambda r:int(r[2])==0)]
assert len(pad)==113 and d['pad10']==[8216,8233,8266,8304]
policy=rows('录音分组能量与门限')
d['cost10']=[]
for mode in ['自动','固定']:
    a=[r for r in policy if float(r[2])==.7 and r[3]=='12 ms 基准' and r[5].startswith(mode)]
    assert len(a)==24
    d['cost10'].append([sum(int(r[i]) for r in a) for i in (7,8,10)])
assert len(policy)==432 and d['cost10']==[[5,0,0],[45,25,25]]
alarms=[r for r in a if int(r[8])>0]
assert len(alarms)==5 and {r[0] for r in alarms}=={'Cargo41'}
print('逐角配对、容差、补零和船噪门限核对通过。',d['pair10'],d['bound10'],d['pad10'],d['cost10'])
frozen=rows('锁定候选峰')
assert len(frozen)==701 and all(r[1:3]==['23','502'] for r in frozen)
assert all(abs(float(r[0])-(3+j/100))<1e-10 for j,r in enumerate(frozen))
d['scan16']=[len(frozen),sum(r[4]=='2' for r in frozen),sum(r[4:6]==['2','0'] for r in frozen)]
assert d['scan16']==[701,100,0]
initial=rows('补零初相反例')
assert len(initial)==10
for ph,nonzero in [('0',0),('45',1)]:
    take=[r for r in initial if r[0]==ph and r[1]=='8302']
    assert len(take)==1 and take[0][2:4]==['2',str(nonzero)]
    assert take[0][7:]==['500 510','2','0']
    assert (abs(float(take[0][4]))>1e-12)==bool(nonzero)
    if nonzero:
        d['tail16']=format(float(take[0][4]),'.6f')
        assert d['tail16']=='0.000164'
print('固定候选峰 701 档与 8302 点初相对照通过。')

d['gates11']=[[float(r[0]),len(r[3].split()),int(r[5])] for r in reversed(frozen) if float(r[0]) in [3.28,9.84]]
assert d['gates11']==[[9.84,1,1],[3.28,5,3]]
d['first11']=next(float(r[0]) for r in frozen if r[3]=='502')
assert d['first11']==7.34
peer=rows('移距与反相')
d['energy11']=[round(float(r[8]),4) for r in peer]
assert d['energy11']==[1.2456,.7544,.7987]
paired=rows('船噪误报峰位配对')
test=[r for r in paired if r[2:5]==['0.7','12 ms 基准','固定']]
assert len(paired)==432 and len(test)==24 and all(r[5]==r[6] for r in test)
d['same11']=sum(int(r[7]) for r in test)
assert d['same11']==25 and [int(r[7]) for r in test if r[0]=='Cargo41']==[8,1,5,3,8,0]
print('候选峰固定扫描、移距与极性反转、同位误报核对通过。')
phase12=rows('筛峰间隔迁移')
assert len(phase12)==10080 and all(int(r[5])==int(r[6])+int(r[7]) and int(r[6])+int(r[8])==2 for r in phase12)
d['transfer12']=[]
guards=[9.84,8,7,6,5.33,4,3.28]
for gate in [.12,.3553]:
    rec=[gate]
    for gap in [4,3]:
        block=[r for r in phase12 if int(r[0])==gap and float(r[1])==gate]
        scores=[sum(int(r[9]) for r in block if float(r[3])==g) for g in guards]
        assert scores.count(max(scores))==1 and len(block)==2520
        rec.append([guards[scores.index(max(scores))],max(scores)])
    d['transfer12'].append(rec)
assert d['transfer12']==[[.12,[6,176],[5.33,73]],[.3553,[4,180],[4,72]]]
ns=rows('近邻船噪迁移')
clip=[r for r in ns if r[0:2]==['4','0.3553'] and r[4]=='3.28']
assert len(ns)==672 and len(clip)==24 and all(r[6:]==['3','2','1','0','0','0'] for r in clip)
d['clip12']=[len(clip),sum(int(r[8]) for r in clip),sum(int(r[11]) for r in clip)]
p=rows('包络与权重')
d['ratios12']=[round(float(r[8]),8) for r in p]
assert d['ratios12']==[.75443611,.75443635,.79872948,.79872968]
d['locations12']=[r[-1] for r in rows('截尾与折回')]
assert d['locations12']==['500 510','500','0.5 500 510','0.5 500']
print('筛峰条件迁移、近邻船噪复验、包络延迟与权重、截尾与复制四组检查通过。')
mix=rows('双路与船噪开关')
assert len(mix)==100
d['mix13']=[]
for j,label in enumerate(['空白','仅 A','仅 B','A 与 B']):
    block=mix[j*25:(j+1)*25]
    baseline=block[0][12]
    assert len({tuple(r[:2]) for r in block})==1 and block[0][2]=='0'
    assert len({tuple(r[3:5]) for r in block[1:]})==24
    assert all(float(r[5])==.3553 and float(r[6])==3.28 and int(r[14])==int(r[12]==baseline) for r in block[1:])
    d['mix13'].append([label,baseline,sum(int(r[14]) for r in block[1:])])
assert [r[2] for r in d['mix13']]==[24,15,14,9]
assert d['mix13'][3][1]=='499.5 502 504.5'
assert all(r[8:12]==['3','2','1','0'] for r in mix[75:])
sums=rows('交叉项逐点累计')
assert len(sums)==416
assert all(abs(float(r[10])-sum(float(v) for v in r[7:10]))<1e-16 for r in sums)
assert all(abs(float(sums[i][7])+float(sums[208+i][7]))<1e-16 for i in range(208))
d['sum13']=[[i,*[round(float(sums[j+i][7])*1000,6) for j in [0,208]]] for i in [104,207]]
assert d['sum13']==[[104,.138078,-.138078],[207,.256394,-.256394]]
gates=rows('补零与双门限')
assert len(gates)==226
d['gate13']=[]
for gate in [.120,.117]:
    block=[r for r in gates if float(r[2])==gate]
    first=min(int(r[0]) for r in block if r[5]=='0')
    assert len(block)==113 and all(int(r[5])==int(int(r[0])<first) for r in block)
    d['gate13'].append([gate,first,block[24][11]])
assert d['gate13']==[[.12,8216,'500 508'],[.117,8224,'0.5 500 508']]
d['near13']=round(float(gates[48][4]),6)
assert d['near13']==.117776
print('双路与船噪、交叉项累计、变换长度双门限三张表核对通过。')
# V14. Use the same segments, local sample and endpoint rule as the laboratory.
edge=rows('峰距采样边界对照')
den=rows('能量比分母对照')
zero=rows('零时延端点对照')
assert len(edge)==48 and len(den)==416 and len(zero)==452
assert all((r[13],r[19])==('3','0') for r in edge)
both=[sum(1 for r in edge if float(r[9])==g and r[14]=='2') for g in (3.33,3.34)]
peak=max((r for r in den if r[0]=='1' and r[5]),key=lambda r:float(r[5]))
end=[min(int(r[0]) for r in zero if float(r[2])==.12 and r[3]==str(i) and not r[7]) for i in (0,1)]
assert both==[24,12] and peak[1]=='123' and end==[8216,8217]
d['cross14']=[both, int(peak[1]),round(float(peak[5]),4),end]
# V15 对齐同一批录音，并从本版实验图集复用矢量曲线。只取数字坐标。
d['edge15']=[]
for distance in (3.33,3.34):
    a=sorted((r for r in edge if float(r[9])==distance),key=lambda r:int(r[0]))
    assert [int(r[0]) for r in a]==list(range(1,25))
    assert all(float(r[6])==.4 and float(r[7])==.3553 and int(r[11])==(40 if distance==3.33 else 41) for r in a)
    assert {int(r[14]) for r in a}<={1,2}
    d['edge15'].append([int(r[14]) for r in a])
    if distance==3.33:
        keys=[r[:9] for r in a]
    else:
        assert [r[:9] for r in a]==keys
assert [a.count(2) for a in d['edge15']]==both
assert pad[74][:3]==['510','8266','38'] and pad[74][6]=='500 510'
for num,n in [(13,217),(21,65)]:
    f,=(home.parents[1]/'实验图集/浅色/SVG').glob(f'{num}-*.svg')
    chart=ElementTree.parse(f).getroot()
    traces=[el.attrib['d'] for el in chart.iter() if el.tag.endswith('}path') and el.get('d','').count('L')==n-1]
    assert len(traces)==2 and all(re.fullmatch('[ML0-9. -]+',path) for path in traces)
    d['fig'+str(num)]=traces
assert d['fig13'][0].startswith('M128 351') and d['fig13'][1].startswith('M128 593')
assert d['fig21'][1].split('L')[8].startswith('251.75 273.6')
print('24 段峰距边界、8266 点折回位置、图集 13 和 21 通过。')
(home/'实验数据.js').write_text('const D='+json.dumps(d,separators=(',',':'))+';\n',encoding='utf-8')
print('四组筛峰、108 组容差、极性、补零、实测及三组对照核验通过。',d['hits'],d['phase'],d['matrix'],d['fft'])

