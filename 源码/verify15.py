"""Rebuild V15's two result tables from the raw WAVs and time-domain sums."""
import argparse
from pathlib import Path
import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from verify import check, compare_csv
from verify14 import FILES, ROOT, PUBLIC, TX, impulse, correlate, detect


def positions(values):
    return ' '.join(format(x, '.12g') for x in values)


def score():
    # Truth is supplied after the detector has retained peaks. No threshold
    # changes in the scoring experiment. There are 16 lags per metre.
    echo = np.zeros(18000)
    for d in [350, 720]:
        echo[d*16:d*16+144] += TX * .95 / (1+d/520)
    clips = []
    for name in FILES:
        rate, data = wavfile.read(PUBLIC / (name + '.wav'))
        check(rate == 32000 and data.shape == (rate*9,), '录音采样参数错误')
        for k, raw in enumerate(resample_poly(data.astype(float), 3, 8).reshape(6, 18000)):
            noise = ((raw-raw.mean())/raw.std()).astype('<f4').astype(float)
            z = correlate(echo + .70*noise)
            _, peaks, _, _ = detect(z, .3553, 119, ())
            clips.append((name, k*1.5, peaks))
    rows = []
    for tol, goal in [(4.5, (45, 25, 21, 16)), (1, (45, 25, 21, 16)), (.5, (39, 31, 15, 12))]:
        counts = np.zeros(4, dtype=int)
        for file, start, peaks in clips:
            extra, errors = list(peaks), []
            for d in [350, 720]:
                matching = sorted([p for p in extra if abs(p-d) <= tol], key=lambda p:(abs(p-d), p))
                check(len(matching) <= 1, '同一目标容差带内有多个峰，须核对按峰强排序的匹配')
                if not matching:
                    errors.append('')
                    continue
                errors.append(matching[0]-d)
                extra.remove(matching[0])
            successes = len(peaks)-len(extra)
            good = int(successes == 2 and not extra)
            counts += [successes, len(extra), int(successes == 2), good]
            rows.append([file, start, .7, .3553, 12, tol, positions(peaks), *errors,
                         successes, len(extra), positions(extra), good])
        check(tuple(counts) == goal, '容差配对异常')
        print(f'±{tol} m　命中 {counts[0]}/48，误报 {counts[1]}，双中 {counts[2]}/24 段，双中且无误报 {counts[3]}/24 段。')
    return rows


def folding():
    h = impulse(510)
    h[8000] = impulse(500)[-1]
    y = np.convolve(TX, h)
    rows = []
    for n in range(8192, 8305):
        # Browser uses a DFT. Build the periodic sum directly for this check.
        a = np.zeros(18000)
        np.add.at(a, np.arange(len(y)) % n, y)
        f = np.fft.irfft(np.fft.rfft(TX, n)*np.fft.rfft(h, n), n)
        check(np.max(abs(f-a[:n])) < 1e-12, '时域与频域结果不一致')
        count = int(np.count_nonzero(abs(y[n:]) > 1e-12))
        error = np.max(abs(y - a[:len(y)]))
        _, p, fp, miss = detect(correlate(a), .12, 119, (500,510))
        rows.append([500,510,n,8304-n,count,error,int(any(0<d<9 for d in p)),positions(p),2-miss,len(fp)])
        if n in [8192,8266,8301,8302,8303,8304]:
            print(f'{n} 点　越界 {8304-n}，幅度大于 10⁻¹² 的越界点 {count}，直接折回与线性卷积最大绝对差 {error:.8g}。')
    check(next(r[2] for r in rows if r[5] < 1e-10)==8302, '波形吻合边界错误')
    return rows


if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv',type=Path,help='另核本地网页导出 CSV')
    args = parser.parse_args()
    tables = [('船噪计分容差对照.csv','录音,起点_s,噪声标准差,门限,脉宽_ms,单侧容差_m,保留峰_m,A有符号误差_m,B有符号误差_m,命中,误报,误报峰_m,双中无误报',score()),
              ('补零波形与位置核验.csv','A_m,B_m,变换长度,越界位置,幅度超1e-12的越界点,最大绝对差,近端报警,保留峰_m,命中,误报',folding())]
    for i, folder in enumerate([ROOT / '实验记录'] + ([args.csv] if args.csv else [])):
        print('本轮网页导出' if i else '交付目录表格')
        for name,header,rows in tables:
            compare_csv(folder/name,header,rows)
            print(f'{name}　{len(rows)} 行一致。')
    print('共 185 行，计分表数值绝对误差不超过 2×10⁻¹²，波形表数值绝对误差不超过 10⁻¹⁰。')

