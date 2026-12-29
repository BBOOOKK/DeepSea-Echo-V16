"""Recalculate the three V14 counterexamples independently. Run python verify14.py [--csv DIR]."""
from pathlib import Path
import argparse

import numpy as np
from scipy.io import wavfile
from scipy.signal import resample_poly
from verify import compare_csv, check

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / '深海回响-公开数据'
FILES = ['Passengership16', 'Tanker19', 'Cargo41', 'Tug49']
FS = 12000
# Hann duration 12 ms and carrier 1.5 kHz.
TX = np.hanning(144) * np.cos(2 * np.pi * 1500 * np.arange(144) / FS)


def impulse(d):
    h = np.zeros(16 * d + 1)
    h[-1] = .95 / (1 + d / 520)
    return h


def correlate(rx):
    return np.correlate(rx, TX, 'valid') / (TX @ TX)


def detect(r, gate, min_samples, targets, zero=False):
    # The support of both paths is sampled at 16 indices per metre.
    # Rank ties on the same decimal grid as the published detection rule.
    a = np.floor(1e11 * r + .5)
    peaks = np.flatnonzero((r[1:] > gate) & (a[1:] > a[:-1]) &
                           (a[1:] >= np.r_[a[2:], 0])) + 1
    if zero and r[0] > gate and a[0] > a[1]:
        peaks = np.r_[0, peaks]
    accepted = []
    for i in sorted(peaks, key=lambda k: (-a[k], k)):
        if all(abs(i - k) >= min_samples for k in accepted):
            accepted.append(i)
    # Match only AFTER all decisions have been made.
    remaining, fp = list(targets), []
    for k in accepted:
        d = k / 16
        matches = [t for t in remaining if abs(t - d) <= 1]
        if matches:
            remaining.remove(min(matches, key=lambda t: abs(t - d)))
        else:
            fp.append(d)
    return len(peaks), sorted(k / 16 for k in accepted), sorted(fp), len(remaining)


def positions(z):
    return ' '.join(f'{d:g}' for d in z)


def paired():
    rows = []
    h = impulse(504)
    h[8000] = impulse(500)[-1]
    echo = np.convolve(TX, h)
    totals = np.zeros((2, 5), dtype=int)
    by_file = np.zeros((2, 4), dtype=int)
    for j, name in enumerate(FILES):
        fs, wav = wavfile.read(PUBLIC / (name + '.wav'))
        check(fs == 32000 and wav.shape == (9 * fs,), name + ' 采样规格不符')
        samples = resample_poly(wav.astype(float), 3, 8).reshape(6, 18000)
        for k, raw in enumerate(samples):
            nz = ((raw - raw.mean()) / raw.std()).astype('<f4').astype(float)
            rx = .4 * nz
            rx[:len(echo)] += echo
            r = correlate(rx)
            for i, (gap, least) in enumerate([(3.33, 40), (3.34, 41)]):
                guard = gap * FS / 1000
                check(least - 1 <= guard < least, '严格峰距换算错误')
                count, peaks, fp, misses = detect(r, .3553, least, (500, 504))
                clean = int(not fp and not misses)
                rows.append([j*6+k+1, name, 1.5*k, 500, 504, 12, .4, .3553, 1,
                             gap, guard, least, count, len(peaks), 2-misses, len(fp),
                             misses, positions(peaks), positions(fp), clean])
                totals[i] += [len(peaks) == 3, misses == 0, len(fp), misses, clean]
                by_file[i, j] += int(misses == 0)
    check(totals.tolist() == [[24, 24, 24, 0, 0], [24, 12, 36, 12, 0]], '峰距计数不符')
    print('24 段船噪，各段均留三峰。按录音分列双命中片段数，顺序为 ' + ' / '.join(FILES) + '。')
    for i, ms in enumerate((3.33, 3.34)):
        _, hits, fp, missed, clean = totals[i]
        print(f'{ms:.2f} ms　{by_file[i].tolist()}　双命中 {hits}/24 段，'
              f'误报 {fp} 个，漏检 {missed} 个，双中且无误报 {clean}/24 段。')
    return rows


def energy():
    a = np.pad(TX * impulse(500)[-1], (0, 64))
    b = np.pad(TX * impulse(504)[-1], (64, 0))
    denom = np.cumsum(a*a + b*b) / FS
    rows = []
    for sign in (1, -1):
        total = np.cumsum((a + sign*b)**2) / FS
        cross = np.cumsum(2 * sign * a * b) / FS
        ratio = total[1:] / denom[1:]
        k = np.argmax(sign * ratio) + 1
        check(k == 123 and np.allclose(total, denom + cross, rtol=0, atol=1e-16),
              '累计量恒等式或极值位置错误')
        check(abs(cross[124]) > abs(cross[123]) and denom[124] > denom[123] and
              abs(ratio[123]-1) < abs(ratio[122]-1), '极值两侧的变化方向不符')
        for n in range(208):
            rows.append([sign, n, cross[n], denom[n], total[n],
                         ratio[n-1] if n else '',
                         ratio[n-1] - ratio[n-2] if n > 1 else '', int(n == k)])
        print(f'极性 {sign:+d}　极值 n = {k}，ρ = {ratio[k-1]:.9f}，'
              f'相邻下一点 {ratio[k]:.9f}，末点 {ratio[-1]:.9f}。')
    return rows


def endpoint():
    h = impulse(510)
    h[8000] = impulse(500)[-1]
    rows = []
    first = {}
    worst = 0.
    for n in range(8192, 8305):
        # Independent spectral synthesis. Browser CSV uses direct folding.
        y = np.fft.irfft(np.fft.rfft(TX, n) * np.fft.rfft(h, n), n)
        record = np.pad(y, (0, 18000 - n))
        z = correlate(record)
        if n == 8304:
            worst = np.max(np.abs(y - np.convolve(TX, h)))
            check(worst < 1e-12, '线性卷积与频域结果不符')
        for gate in (.120, .117):
            for zero in (0, 1):
                count, peaks, fp, misses = detect(z, gate, 119, (500, 510), zero)
                near = [p for p in peaks if p < 9]
                check(len(near) <= 1, '出现多个近端误报')
                key = (gate, zero)
                if not near:
                    first.setdefault(key, n)
                else:
                    check(key not in first, '近端误报在首次无误报之后重现')
                rows.append([n, 8304 - n, gate, zero, z[0], z[1], z[8],
                             near[0] if near else '', count, len(peaks),
                             2-misses, len(fp), misses, positions(peaks)])
    check(list(first.values()) == [8216, 8217, 8224, 8225], '端点边界不符')
    for gate in (.120, .117):
        print(f'门限 {gate:.3f}　近端从 {first[gate,0]} 点起未报，'
              f'纳入零时延后从 {first[gate,1]} 点起未报。')
    print(f'8304 点与线性卷积的最大绝对差为 {worst:.3g}。')
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--csv', type=Path, help='另核对网页导出的三张表')
    args = parser.parse_args()
    tables = [
        ('峰距采样边界对照.csv', '片段,录音,起点_s,A_m,B_m,脉宽_ms,噪声系数,门限,容差_m,筛峰间隔_ms,排除半径_点,最小保留间隔_点,候选数,保留数,命中,误报,漏检,峰位_m,误报峰_m,双中无误报', paired()),
        ('能量比分母对照.csv', '极性,相对样本n,累计交叉项C,分母D,累计总能量,累计能量比,相邻比值差,全程极值点', energy()),
        ('零时延端点对照.csv', '变换长度,折回点数,门限,纳入零时延,r0,r1,r8,近端误报_m,候选数,保留数,命中,误报,漏检,保留峰_m', endpoint()),
    ]
    for folder in [ROOT / '实验记录'] + ([args.csv] if args.csv else []):
        for name, header, rows in tables:
            compare_csv(folder / name, header, rows)
            print(f'{name}　{len(rows)} 行逐项一致。')
    print(f'三张表共 {sum(len(t[2]) for t in tables)} 行，数值列允许的绝对误差为 2 × 10⁻¹²。')


if __name__ == '__main__':
    main()
