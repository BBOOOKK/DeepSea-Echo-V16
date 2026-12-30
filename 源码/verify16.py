"""V18.0. Check each new table and compare theoretical claims to observations."""
from pathlib import Path
import argparse
import csv
import io
import numpy as np
from verify import check, compare_csv
from verify14 import ROOT, TX, detect, positions, impulse


def counterexample():
    h = impulse(510)
    h[8000] = impulse(500)[-1]
    rows = []
    for phase in (0, 45):
        # Phase belongs to the emitted signal, so it also applies to the template.
        pulse = np.hanning(144) * np.cos(np.arange(144)*np.pi/4 + np.deg2rad(phase))
        y = np.convolve(pulse,h)
        for n in (8266,8301,8302,8303,8304):
            modulo = np.zeros(18000)
            np.add.at(modulo, np.arange(y.size) % n, y)
            alt = np.fft.irfft(np.fft.rfft(h,n)*np.fft.rfft(pulse,n),n)
            check(np.max(np.abs(modulo[:n]-alt)) < 1e-12, '时域折回与频域乘积不符')
            err = np.max(abs(y-modulo[:y.size]))
            _,peaks,fp,miss = detect(np.correlate(modulo,pulse,'valid')/(pulse@pulse), .12, 119, (500,510))
            rows.append([phase,n,y.size-n,int(np.count_nonzero(abs(y[n:])>1e-12)),
                         y[8302],y[8303],err,positions(peaks),2-miss,len(fp)])
        first = next(r[1] for r in rows if r[0]==phase and r[6]<1e-10)
        check(first == (8303 if phase else 8302),'相位边界漂移')
        print(f'发射初相 {phase}°，8302 点时的越界样本 y[8302] = {y[8302]:.9g}，最大绝对差小于 10⁻¹⁰ 的首次长度为 {first} 点。')
    return rows


def read(name):
    with (ROOT/'实验记录'/(name+'.csv')).open(encoding='utf-8-sig', newline='') as f:
        return list(csv.reader(f))[1:]


def summary():
    # Verify 701 strict sample spacings without relying on floating-point gap steps.
    h=impulse(504)
    h[8000]=impulse(500)[-1]
    y=np.convolve(TX,h)
    r=np.correlate(np.pad(y, (0,144)),TX,'valid')/(TX@TX)
    table=read('锁定候选峰')
    check(len(table)==701,'间隔数错误')
    counts=np.zeros(2, int)
    for hundredths,entry in enumerate(table,300):
        num,peaks,fp,miss=detect(r,.12,(12*hundredths)//100+1,(500,504))
        check(502 in fp and r.argmax()==8032 and num==23,'最高峰或误报判定错误')
        check(entry[3]==positions(peaks) and [int(k) for k in entry[4:]]==[2-miss,len(fp),miss],'筛峰配对错误')
        counts += [int(not miss),int(not miss and not fp)]
    check(list(counts)==[100,0],'701 档汇总异常')
    print('12 ms，701 档间隔均保留 502 m 误报。100 档双中，其中 0 档无误报。')
    short=np.hanning(48)*np.cos(np.arange(48)*np.pi/4)
    narrow=np.convolve(short,h)
    rs=np.correlate(np.pad(narrow,(0,48)),short,'valid')/(short@short)
    for gap,count in [(328,2),(984,1)]:
        num,peaks,fp,miss=detect(rs,.12,(12*gap)//100+1,(500,504))
        check(num==10 and peaks==[500,504][:count] and not fp and miss==2-count,'4 ms 对照偏离')
        print(f'脉宽 4 ms，间隔 {gap/100:.2f} ms，10 个候选峰，保留 {positions(peaks)} m，命中 {2-miss}，误报 {len(fp)}。')
    phase=read('同相反相分辨力对照')
    pairs=[{(r[1],r[2]) for r in phase if r[0]==k and int(r[7])==2 and int(r[8])==0} for k in ('1','-1')]
    check(len(pairs[0])==58 and pairs[0]==pairs[1],'双中且无误报的条件未能全部配对')
    print('脉宽与斜距差逐格核对。正向与反向均有 58 组双中且无误报，参数集合的对称差为 0。')
    a=np.pad(TX*h[8000],(0,64))
    b=np.pad(-TX*h[-1],(64,0))
    ratio=2*np.cumsum(a*b)/(a@a+b@b)
    early=round(ratio[82],4)
    check(early==-0.0165 and round(1+ratio[-1],4)==.7544,'积分状态错误')
    print(f'以两路全程能量之和作分母。n = 82，累计交叉项占比 {ratio[82]:.8f}，全程 {ratio[-1]:.8f}。')
    q=[float(s[-1]) for s in read('包络与权重')]
    print(f'固定 504 m 权重，将包络延迟增加 4 点，能量比增加 {q[2]-q[0]:.8f}。随后更改权重，增加 {q[3]-q[2]:.8f}。')
    a=[r for r in read('船噪计分容差对照') if float(r[5])==1]
    hits=sum(int(v[9]) for v in a)
    alarms=hits+sum(int(v[10]) for v in a)
    check(len(a)==24 and hits==45 and alarms==70,'报警数错误')
    both=sum(int(v[9])==2 for v in a)
    clean=sum(int(v[12]) for v in a)
    check((both,clean)==(21,16),'逐段双中统计异常')
    print(f'24 段中双中 {both} 段，双中且无误报 {clean} 段。')
    print(f'目标命中率 {hits}/48 = {hits/48:.2%}，报警精确率 {hits}/{alarms} = {hits/alarms:.2%}。')


def full_audit(directory):
    # The two equivalent tables have different headers and column order.
    files=sorted((ROOT/'实验记录').glob('*.csv'))
    check(len(files)==43,'交付表数量有变化')
    count=0
    for path in files:
        sheet=directory/path.name
        if path.name=='检测明细.csv' and not sheet.is_file():
            # Rebuild the alternate column order in memory using this run's exported rows.
            with (directory/'DeepShip.csv').open(encoding='utf-8-sig',newline='') as fp:
                raw=list(csv.reader(fp))[1:]
            buf=io.StringIO(newline='')
            w=csv.writer(buf)
            w.writerow(['录音','起点(s)','噪声标准差','目标A估计(m)','目标B估计(m)','命中数','误报数'])
            w.writerows([r[1],r[2],r[0],*r[3:]] for r in raw)
            data=buf.getvalue().encode('utf-8-sig')
        else:
            check(sheet.is_file(),f'缺少网页下载 {path.name}')
            data=sheet.read_bytes()
        check(data==path.read_bytes(),f'基准文件有差异 {path.name}')
        with io.StringIO(data.decode('utf-8-sig'),newline='') as f:
            n=sum(1 for _ in csv.reader(f))-1
        print(f'{path.name}　{n} 行，逐字节一致。')
        if path.name!='检测明细.csv':
            count+=n
    check(count==147623,'独立实验行数变化')
    check([[row[1],row[2],row[0],*row[3:]] for row in read('DeepShip')]==read('检测明细'),'换列对照失败')
    print(f'核对 42 张独立实验表，共 {count:,} 行。另 1 张检测明细由 DeepShip 换列得到。')


if __name__=='__main__':
    args=argparse.ArgumentParser(description=__doc__)
    args.add_argument('--csv',type=Path,help='另核浏览器新导出的补零初相反例表')
    args.add_argument('--all-tables',action='store_true',help='逐字节核对全部标准导出文件，含检测明细换列对照。须指定 --csv。')
    inp=args.parse_args()
    if inp.all_tables and not inp.csv:
        args.error('--all-tables 需要 --csv 文件夹路径')
    rows=counterexample()
    hdr='发射初相_deg,变换点数,越界位置,幅度超1e-12的越界点,y8302,y8303,最大波形差,保留峰_m,命中,误报'
    for i,folder in enumerate([ROOT/'实验记录']+([inp.csv] if inp.csv else [])):
        compare_csv(folder/'补零初相反例.csv',hdr,rows)
        print(('本轮网页导出' if i else '交付目录')+'　补零初相反例表 10 行逐项一致，数值允许绝对误差 10⁻¹⁰。')
    summary()
    if inp.all_tables:
        full_audit(inp.csv)

