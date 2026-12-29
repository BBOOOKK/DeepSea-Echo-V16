"""复算实验并核对 CSV。python verify.py [--raw] [--csv 网页新导出的目录]"""
import argparse
import base64
import csv
import json
import math
import shutil
import subprocess
import sys
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

SRC = Path(__file__).resolve().parent
RESULTS = SRC.parent / '实验记录'
FS, N, C = 12000, 18000, 1500       # 采样率、接收点数、仿真声速
FAR = (350, 720)
PEAK_RATIO = .82


def check(ok, message):
    if not ok:
        raise ValueError(message)


def extract_again():
    # extract.py 会写出 records.js，因此只在临时目录中运行副本。
    with TemporaryDirectory() as tmp:
        source = Path(tmp) / '源码'
        public = Path(tmp) / '深海回响-公开数据'
        source.mkdir()
        public.mkdir()
        for name in ('extract.py', 'active.part'):
            shutil.copyfile(SRC / name, source / name)
        for name in ('passenger30.wav', 'tanker50.wav'):
            shutil.copyfile(SRC.parent / public.name / name, public / name)
        subprocess.run([sys.executable, '-X', 'utf8', 'extract.py'], cwd=source, check=True,
                       stdout=subprocess.DEVNULL)
        check((source / 'records.js').read_bytes() == (SRC / 'records.js').read_bytes(),
              '原始文件重提取与 records.js 不一致，请检查输入文件及 NumPy、SciPy 版本')
    print('原始数据重提取通过，records.js 逐字节一致。')


def compare_csv(path, header, expected):
    if path.name == '距离分辨力.csv' or path.name.endswith('对照.csv'):
        check(path.read_bytes().startswith(b'\xef\xbb\xbf'), f'{path} 缺少 UTF-8 BOM')
    with path.open(encoding='utf-8-sig', newline='') as f:
        columns, *rows = csv.reader(f)
    check(columns == header.split(','), f'{path} 表头不符')
    check(len(rows) == len(expected), f'{path} 行数不符')
    tol = 2e-12 if path.name.endswith('对照.csv') or path.name in ('交叉项逐点累计.csv','补零与双门限.csv','包络与权重.csv','截尾与折回.csv','移距与反相.csv', '相位干涉.csv', '脉宽与筛峰.csv', '近端假峰逐点定位.csv') else 1e-7
    if path.name in ('补零波形与位置核验.csv','补零初相反例.csv'):
        tol = 1e-10  # 8192–8304 点非二幂变换与时域直接折回比较
    for i, (row, reference) in enumerate(zip(rows, expected), 2):
        check(len(row) == len(columns), f'{path} 第 {i} 行列数不符')
        for key, text, value in zip(columns, row, reference):
            if isinstance(value, str):
                ok = text == value  # 空白表示漏检或没有前一列，不能当作零
            else:
                ok = text and math.isclose(float(text), value, rel_tol=0, abs_tol=tol)
            check(ok, f'{path} 第 {i} 行 {key} 为 {text!r}，复算为 {value!r}')


def noaa(data):
    # 功率索引先转为线性功率，再做 27 点 Hann 加权平均。
    indices = np.frombuffer(base64.b64decode(data['power']), '<i2').reshape(32, 10200)
    check(len(data['times']) == 32, 'NOAA 发射时间数量不符')
    tau_ms = np.arange(1, 10201) * .04
    distance = data['speed'] * tau_ms / 2000
    mask = (distance >= 30) & (distance <= 300)
    window = np.hanning(27)
    rows = []
    for i, samples in enumerate(indices):
        power = np.exp2(samples.astype(float) / 256)
        smooth = np.convolve(power, window / window.sum(), 'same')
        peak = np.flatnonzero(mask)[np.argmax(smooth[mask])]
        contrast = 10 * np.log10(smooth[peak]) - np.median(10 * np.log10(smooth[mask]))
        change = abs(distance[peak] - rows[-1][3]) if i else ''
        rows.append([i + 1, data['times'][i], tau_ms[peak], distance[peak], contrast, change])
    return rows


def pulse(width_ms, hz=1500):
    length = width_ms * FS // 1000
    return np.hanning(length) * np.cos(2 * np.pi * hz * np.arange(length) / FS)


def echo(tx, targets):
    # 两个延时冲激与发射信号卷积，冲激的权重表示每条路径的衰减。
    h = np.zeros(N)
    for d in targets:
        h[round(2 * d * FS / C)] += .95 / (1 + d / 520)
    return np.convolve(h, tx)[:N]


def inspect_peaks(rx, tx, sigma, limit_ms=None, fixed_threshold=None, stable=False):
    energy = tx @ tx
    score = np.r_[np.correlate(rx, tx, 'valid') / energy, 0]
    threshold = max(.12, 4.6 * sigma / np.sqrt(energy)) if fixed_threshold is None else fixed_threshold
    y = score[1:-1]
    candidates = 1 + np.flatnonzero((y > threshold) & (y > score[:-2]) & (y >= score[2:]))
    spacing = PEAK_RATIO * len(tx) if limit_ms is None else limit_ms * FS / 1000
    peaks = []
    # 反相的两个对称侧峰在不同平台可能有舍入差异。新增对照只在
    # 排序时取小数点后 11 位，同分按样本先后，原始相关值仍保留。
    def rank(k):
        return -math.floor(score[k] * 1e11 + .5) if stable else -score[k]
    for i in sorted(candidates, key=rank):
        if all(abs(i - j) > spacing for j in peaks):
            peaks.append(i)
    return score, candidates, peaks


def detect(rx, tx, sigma):
    _, _, peaks = inspect_peaks(rx, tx, sigma)
    return [float(i * C / (2 * FS)) for i in peaks]


def match(peaks, targets=FAR, width_ms=12, tolerance=None):
    # 每个峰按强度从大到小匹配最近的未命中目标。等距时按目标输入顺序选取。
    if tolerance is None:
        tolerance = max(2, width_ms * C / 4000)
    found = [''] * len(targets)
    for d in peaks:
        free = [i for i, v in enumerate(found) if v == '']
        if not free:
            break
        nearest = min(free, key=lambda i: abs(targets[i] - d))
        if abs(targets[nearest] - d) <= tolerance:
            found[nearest] = d
    hit = sum(x != '' for x in found)
    return [*found, hit, len(peaks) - hit]


def resolution_grid():
    rows = []
    for gap in (1, 2, 3, 4, 5, 6, 8, 10, 12, 16, 20, 25):
        targets = (500, 500 + gap)
        for width in (2, 4, 6, 8, 12, 16, 24, 32, 36):
            tx = pulse(width)
            peaks = detect(echo(tx, targets), tx, 0)
            hits = match(peaks, targets, width)[2]
            split = int(hits == 2 and len(peaks) == 2)
            distances = ' '.join(f'{d:.15g}' for d in sorted(peaks))
            rows.append([gap, width, 2000 * gap / C, PEAK_RATIO * width,
                         len(peaks), hits, split, distances])
    return rows


def deepship(data, tx, clean):
    clips = np.array([np.frombuffer(base64.b64decode(s), '<f4') for s in data['noise']], float)
    check(clips.shape == (10, N), '船噪片段数量或长度不符')
    rows = []
    for sigma in (0, .15, .40, .70):
        for i, clip in enumerate(clips):
            name, j = ('passenger30', i) if i < 4 else ('tanker50', i - 4)
            peaks = detect(clean + sigma * clip, tx, sigma)
            rows.append([sigma, name, j * 1.5, *match(peaks)])
    return rows


def gaussian(seed):
    # 沿用网页的种子和随机数顺序，以便复现同一批高斯噪声。
    u = np.empty(2 * N)
    for i in range(len(u)):
        seed = (1664525 * seed + 1013904223) % 2**32
        u[i] = seed / 2**32
    return np.sqrt(-2 * np.log(1 - u[::2])) * np.cos(2 * np.pi * u[1::2])


def filter_demo(tx, clean):
    noise = [gaussian(i) for i in range(700, 712)]
    hits = [sum(match(detect(clean + s * a, tx, s))[2] for a in noise)
            for s in (0, .15, .4, .7, 1, 1.5)]
    check(hits == [24, 24, 21, 3, 0, 0], f'高斯噪声命中次数变化 {hits}')
    # 中心 1500 Hz，带宽 150 Hz，两侧在偏离中心 60–90 Hz 时平滑衰减。
    offset = abs(np.fft.rfftfreq(32768, 1 / FS) - 1500)
    response = .5 + .5 * np.cos(np.pi * np.clip((offset - 60) / 30, 0, 1))
    false = []
    for amp in (1, 9):
        rx = clean + .06 * gaussian(56)
        rx[1650:1794] += amp * pulse(12, 1650)
        freq = np.fft.rfft(np.pad(rx, (5000, 0)), n=32768)
        filtered = np.fft.irfft(freq * response)[5000:5000 + N]
        for signal in (rx, filtered):
            _, _, hit, fp = match(detect(signal, tx, .06))
            check(hit == 2, '滤波实验漏检目标')
            false.append(fp)
    check(false == [1, 0, 1, 4], f'滤波实验误报次数变化 {false}')
    print(f'高斯噪声各档命中次数 {hits}，每档 24 次机会。带通滤波前后误报为 1 → 0、1 → 4。')


def phase_rows():
    tx = pulse(12)
    a = echo(tx, [500])
    for lag in range(64, 73):
        gap = lag * C / (2 * FS)
        b = echo(tx, [500 + gap])
        rx = a + b
        ratio = np.sum(rx**2) / (np.sum(a**2) + np.sum(b**2))
        score, _, peaks = inspect_peaks(rx, tx, 0)
        for i in range(660 * 12, 686 * 12 + 1):
            yield [gap, lag, (lag % 8) * 45, ratio, i, a[i], b[i], rx[i], score[i], int(i in peaks)]


def gate_rows():
    for width in (12, 4):
        tx = pulse(width)
        rx = echo(tx, [500, 504])
        for limit in (9.84, 3.28, 0):
            score, candidates, peaks = inspect_peaks(rx, tx, 0, limit)
            for i in candidates:
                yield [width, limit, i, i * C / (2 * FS), score[i], int(i in peaks)]


def four_cases():
    conditions = [(12, 9.84), (4, 9.84), (4, 3.28), (12, 3.28)]
    counts = []
    for case, (width, limit) in enumerate(conditions, 1):
        x = pulse(width)
        score, candidates, peaks = inspect_peaks(echo(x, (500, 504)), x, 0, limit)
        counts.append(len(peaks))
        for k in range(7904, 8161):
            yield [case, width, limit, k, k / 16, score[k], int(k in candidates), int(k in peaks)]
    check(counts == [1, 1, 2, 5], '四种条件的保留峰数变化')
    print(f'四组筛峰按步骤依次留下 {counts} 个峰。')


def polarity_cases():
    x = pulse(12)
    a, b = echo(x, [500]), echo(x, [504])
    original = np.sum(a*a + b*b) / FS
    for sign in (1, -1):
        y = a + sign * b
        cross = 2 * sign * np.cumsum(a * b) / FS
        total = np.sum(y*y) / FS
        check(abs(total - original - cross[-1]) < 1e-15, '能量交叉项不一致')
        score, _, peaks = inspect_peaks(y, x, 0)
        print(f'B 极性 {sign:+d}，交叉项 {cross[-1]:+.10f}，能量比 {total/original:.6f}。')
        for k in range(7920, 8233):
            yield [sign, k, a[k], sign*b[k], y[k], cross[k], total, total/original,
                   score[k], int(k in peaks)]


def tolerance_cases(grid):
    passed = np.zeros(4, int)
    false = np.zeros(4, int)
    for gap, width, *_ in grid:
        x = pulse(width)
        targets = (500, 500 + gap)
        peaks = detect(echo(x, targets), x, 0)
        distances = ' '.join(f'{d:.15g}' for d in sorted(peaks))
        for j, tol in enumerate((max(2, width * C / 4000), 2, 1, .5)):
            a, b, matched, fp = match(peaks, targets, width, tol)
            errors = ['' if d == '' else abs(d - t) for d, t in zip((a, b), targets)]
            ok = int(matched == 2 and len(peaks) == 2)
            passed[j] += ok
            false[j] += fp
            yield [gap, width, '动态' if j == 0 else '固定', tol, distances, len(peaks),
                   matched, fp, 2 - matched, ok, *errors]
    print(f'动态、2 m、1 m、0.5 m 容差下双峰均匹配 {passed.tolist()} 组，未匹配峰 {false.tolist()} 个。')


def check_padding(path):
    # 只比较两条路径共有的样本。8192 点时，线性卷积末段应折回开头。
    with path.open(encoding='utf-8-sig') as f:
        check(f.readline().strip() == 'FFT点数,样本,线性卷积,逆变换,逆变换减线性,理论折回量', f'{path} 表头不符')
        rows = np.loadtxt(f, delimiter=',', ndmin=2)
    check(rows.shape == (8192 + 2 * 8208, 6), f'{path} 行列数不符')
    h = np.zeros(8065)
    h[[8000, 8064]] = [.95 / (1 + d / 520) for d in (500, 504)]
    x = pulse(12)
    y = np.convolve(x, h)
    start = 0
    for n in (8192, 8208, 16384):
        m = min(n, len(y))
        d = rows[start:start+m]
        start += m
        check(np.all(d[:, 0] == n) and np.array_equal(d[:, 1], np.arange(m)), '变换点数或顺序不符')
        folded = np.zeros(m)
        folded[:len(y)-m] = y[m:]
        restored = np.fft.irfft(np.fft.rfft(x, n) * np.fft.rfft(h, n), n)[:m]
        np.testing.assert_allclose(d[:, 2], y[:m], atol=2e-14, rtol=0)
        np.testing.assert_allclose(d[:, 3], restored, atol=1e-12, rtol=0)
        check(np.array_equal(d[:, 4], d[:, 3]-d[:, 2]), '补零实验差值列不符')
        np.testing.assert_allclose(d[:, 5], folded, atol=2e-14, rtol=0)
        np.testing.assert_allclose(d[:, 4], folded, atol=1e-12, rtol=0)
        print(f'补零到 {n} 点，折回 {len(y)-m} 点，共有区间最大绝对误差 {np.max(abs(d[:, 4])):.6g}。')


def check_dual(path):
    # 分开核对两条计算路径和误差列。浏览器与 NumPy 的浮点运算顺序不同。
    with path.open(encoding='utf-8-sig') as f:
        check(f.readline().strip() == '脉宽_ms,斜距差_m,FFT点数,样本,时域卷积,频域还原,还原减时域', f'{path} 表头不符')
        rows = np.loadtxt(f, delimiter=',', ndmin=2)
    check(rows.shape[1] == 7, f'{path} 列数不符')
    offset = 0
    for width in (4, 8, 12, 16):
        tx = pulse(width)
        for gap in (4, 4.25, 8):
            targets = np.array([500, 500 + gap])
            delays = np.rint(2 * targets * FS / C).astype(int)
            h = np.zeros(delays[-1] + 1)
            h[delays] = .95 / (1 + targets / 520)
            time = np.convolve(tx, h)
            size = len(time)
            nfft = 1 << (size - 1).bit_length()
            product = np.fft.rfft(tx, nfft) * np.fft.rfft(h, nfft)
            restored = np.fft.irfft(product, nfft)[:size]
            chunk = rows[offset:offset + size]
            label = f'{path.name} 脉宽 {width} ms，间隔 {gap} m'
            check(len(chunk) == size and np.all(chunk[:, :3] == [width, gap, nfft])
                  and np.array_equal(chunk[:, 3], np.arange(size)), f'{label} 参数或样本序号不符')
            np.testing.assert_allclose(chunk[:, 4], time, rtol=0, atol=2e-14, err_msg=label)
            np.testing.assert_allclose(chunk[:, 5], restored, rtol=0, atol=1e-12, err_msg=label)
            check(np.array_equal(chunk[:, 6], chunk[:, 5] - chunk[:, 4]), f'{label} 误差列不符')
            offset += size
    check(offset == len(rows), f'{path} 有多余数据')
    print(f'{path.name} 共 {offset} 行，时域卷积、频域还原与差值逐点通过，最大绝对误差 {np.max(abs(rows[:, 6])):.3g}。')


def noise_controls(data):
    # The same ten non-overlapping time intervals are reused across all four cells.
    base, short = pulse(12), pulse(4)
    sigma = .40
    gain = np.linalg.norm(base) / np.linalg.norm(short)
    thresholds = [max(.12, 4.6 * sigma / np.linalg.norm(x)) for x in (short, base)]
    clips = [np.frombuffer(base64.b64decode(v), '<f4').astype(float) for v in data['noise']]
    counts, exact = [], []
    for row, scale in enumerate((1, gain)):
        tx = short * scale
        energy = (tx @ tx) / (base @ base)
        clean = echo(tx, (500, 504))
        for col, threshold in enumerate(thresholds):
            passed, identical = 0, 0
            for i, clip in enumerate(clips):
                y = clean + sigma * clip
                r, _, peaks = inspect_peaks(y, tx, sigma, fixed_threshold=threshold, stable=True)
                distances = [float(k) / 16 for k in peaks]
                _, _, hits, fp = match(distances, (500, 504), 4, 1)
                ok = int(hits == 2 and fp == 0)
                passed += ok
                identical += int(sorted(distances) == [500, 504])
                name, j = ('passenger30', i) if i < 4 else ('tanker50', i - 4)
                yield [scale, energy, threshold, int(row == col), name, 1.5 * j, sigma, r[8000], r[8064],
                       ' '.join(f'{v:.15g}' for v in sorted(distances)), hits, fp, ok]
            counts.append(passed)
            exact.append(identical)
    check(counts == [0, 10, 0, 10], '近邻船噪四组门限结果变化')
    check(exact == [0, 7, 0, 10], '近邻船噪精确命中次数变化')
    print(f'近邻船噪，等幅、等能量依次配高低门限，双峰达标 {counts} 段，每组 10 段。恰好读出两目标设定斜距 {exact} 段。')


def phase_controls(grid):
    # Rebuild both polarities on the full record, including zero-valued regions.
    double, passed = [], []
    for sign in (1, -1):
        two, success = set(), set()
        for gap, width, *_ in grid:
            tx = pulse(width)
            targets = (500, 500 + gap)
            y = echo(tx, [500]) + sign * echo(tx, [500 + gap])
            score, _, peaks = inspect_peaks(y, tx, 0, stable=True)
            distances = [float(k) / 16 for k in peaks]
            _, _, hits, fp = match(distances, targets, width, 1)
            ok = int(hits == 2 and fp == 0)
            if len(peaks) == 2:
                two.add((gap, width))
            if ok:
                success.add((gap, width))
            yield [sign, gap, width, score[8000], score[8000 + gap * 16],
                   ' '.join(f'{v:.15g}' for v in sorted(distances)), len(peaks), hits, fp, ok]
        double.append(two)
        passed.append(success)
    check(len(double[0]) == 65 and len(double[1]) == 87 and double[0] < double[1], '反转 B 时双峰变化不符')
    check(passed[0] == passed[1] and len(passed[0]) == 58, '反转 B 时合格的参数组合变化')
    print('B 反相增加 22 组双峰，逐格核对两种极性的 58 组合格位置相同。')


def range_controls():
    tx = pulse(12)
    h = np.zeros(8065)
    h[[8000, 8064]] = [.95 / (1 + d / 520) for d in (500, 504)]
    linear = np.convolve(h, tx)
    for n in (8192, 8208, 16384):
        length = min(n, len(linear))
        raw = np.fft.irfft(np.fft.rfft(tx, n) * np.fft.rfft(h, n), n)[:length]
        error = np.max(np.abs(raw - linear[:length]))
        rx = np.pad(raw, (0, N - length))
        score, _, peaks = inspect_peaks(rx, tx, 0, stable=True)
        head = max(0, np.max(score[:16]))
        distances = [float(k) / 16 for k in peaks]
        check(distances == [502] and head < .12, f'{n} 点折回后的检测峰变化')
        for k in range(16):
            yield [n, k, raw[k], score[k], error, head, .12, ' '.join(f'{v:.15g}' for v in distances)]
        print(f'{n} 点逆变换，开头 16 点最大正相关值 {head:.6g}，整段保留峰 {distances} m。')


# New trials are independent of the dashboard. The full-length reference uses
# NumPy correlation and convolution; the browser limits work to overlapping taps.
STUDY_TAIL = '检测斜距_m,峰数,匹配数,误报,漏检'


def study_score(s, targets, spacing_ms, gate=.12, tolerance=1, false_positions=None):
    ranks = np.floor(s * 1e11 + .5)
    valid = np.flatnonzero((s[1:-1] > gate) & (ranks[1:-1] > ranks[:-2]) &
                           (ranks[1:-1] >= ranks[2:])) + 1
    peaks = []
    for k in valid[np.argsort(-ranks[valid], kind='stable')]:
        if all(abs(k - p) > FS * spacing_ms / 1000 for p in peaks):
            peaks.append(k)
    distances = [float(p) / 16 for p in peaks]
    assigned = match(distances, targets, tolerance=tolerance)
    hit, fp = assigned[-2:]
    if false_positions is not None:
        false_positions.extend(sorted(set(distances) - set(assigned[:-2])))
        check(len(false_positions) == fp, '误报峰数与误报位置不一致')
    text = ' '.join(f'{d:.15g}' for d in sorted(distances))
    return [text, len(peaks), hit, fp, len(targets) - hit], len(valid)


def study_mask(samples=48, gap=4, guard=3.28):
    check(24 <= samples <= 288 and 1 <= gap <= 12 and gap*16 == round(gap*16) and 0 <= guard <= 15,
          '弱回波对照超出网页参数范围')
    tx = np.hanning(samples) * np.cos(np.pi*np.arange(samples)/4)
    targets = (500, 500+gap)
    rows = []
    for i in range(21):
        gain = i/20
        rx = echo(tx, [500]) + gain * echo(tx, [500+gap])
        s = np.r_[np.correlate(rx, tx) / (tx @ tx), 0.]
        pack, n = study_score(s, targets, guard)
        rows.append([samples, gap, gain, guard, len(tx)/16, s[8000+round(gap*16)], n, *pack])
    if (samples, gap, guard) == (48, 4, 3.28):
        check(rows[4][7] == '500' and rows[5][7] == '500 504', '弱回波临界点变化')
        print('B 衰减至原幅度 20% 时只剩 500 m。25% 时保留 500 与 504 m。')
    return rows


def study_blank(data):
    tx, rows = pulse(4), []
    clips = [np.frombuffer(base64.b64decode(v), '<f4').astype(float) for v in data['noise']]
    for targets in ((), (500,), (500, 504)):
        clean = echo(tx, targets)
        for gate in (.6198, .3553, .3, .25, .2):
            alarms, fp, hit = 0, 0, 0
            for i, clip in enumerate(clips):
                rx = clean + .4 * clip
                s = np.r_[np.correlate(rx, tx) / (tx @ tx), 0.]
                pack, _ = study_score(s, targets, 3.28, gate)
                name, j = ('passenger30', i) if i < 4 else ('tanker50', i-4)
                rows.append([len(targets), gate, name, 1.5*j, *pack])
                fp += pack[-2]
                hit += pack[-3]
                alarms += int(pack[-2] > 0)
            if gate == .30:
                check((alarms, fp, hit) == (4, 6, len(targets)*10), '0.30 门限的负对照变化')
            if gate == .3553:
                check((alarms, fp, hit) == (0, 0, len(targets)*10), '0.3553 门限的负对照变化')
    print('空白、单目标、双目标各 10 段。门限由 0.3553 降到 0.30，每组均从 0 个误报增至 6 个，涉及 4 段。')
    return rows


def study_rules():
    tx, targets = pulse(12), (500, 504)
    a = echo(tx, [500])
    rows, changes = [], []
    for angle in range(361):
        b = np.zeros(N)
        b[8064:8208] = .95/(1+504/520) * np.hanning(len(tx)) * np.cos(np.pi*np.arange(len(tx))/4 + np.deg2rad(angle))
        y = a + b
        ratio = (y @ y)/((a @ a)+(b @ b))
        cross = 2*(a @ b)/FS
        s = np.r_[np.correlate(y, tx)/(tx @ tx), 0.]
        results = []
        for kind, z, gate in [('正峰', s, .12), ('绝对值', abs(s), .12), ('平方', s*s, .0144)]:
            pack, _ = study_score(z, targets, 9.84, gate)
            results.append(pack)
            rows.append([angle, kind, gate, ratio, cross, *pack])
        check(results[1] == results[2], f'角度 {angle}° 下等效门限结果不一致')
        if angle == 180:
            check(results[0][0] == '497 504.75' and results[1][0] == '499.25 506.75', '180° 峰位变化')
        if angle < 360 and results[0][0] != results[1][0]:
            changes.append(angle)
    print(f'相位从 0° 扫至 360°。绝对值与平方的读数逐角相同。去重后 360 档中，正峰与绝对值的读数有 {len(changes)} 档不同。')
    return rows


def study_aliasing():
    tx = pulse(12)
    rows = []
    for i in range(121):
        d = 504+i/16
        h = np.zeros(8065+i)
        h[8000], h[-1] = .95/(1+500/520), .95/(1+d/520)
        linear = np.convolve(h, tx)
        for nf in (8192, 16384):
            # An independent periodic summation demonstrates why an unpadded
            # FFT returns a near-range peak, even when neither input is clipped.
            check(len(h) <= nf and len(tx) <= nf, '输入被截断')
            rx = np.zeros(N)
            np.add.at(rx, np.arange(len(linear)) % nf, linear)
            scores = np.r_[np.correlate(rx, tx)/(tx @ tx), 0.]
            pack, _ = study_score(scores, (500,d), 9.84)
            nfold = max(0, len(linear)-nf)
            rows.append([d, len(h), len(linear), nf, nfold, scores[8], *pack])
            if d == 510:
                check(pack[0] == ('0.5 500' if nf==8192 else '500 510'), '510 m 折回反例变化')
                print(f'510 m，{nf} 点变换，折回 {nfold} 点，样本 8 的相关值为 {scores[8]:.6f}，保留 {pack[0]} m。')
    return rows


def guard_sweep():
    tx = pulse(12)
    a = echo(tx, [500])
    phases = np.arange(360)[:, None] * np.pi/180
    bursts = .95/(1+504/520) * np.hanning(len(tx)) * np.cos(np.pi*np.arange(len(tx))/4 + phases)
    scores = []
    for b in bursts:
        y = a.copy()
        y[8064:8208] += b
        scores.append(np.r_[np.correlate(y, tx)/(tx @ tx), 0.])
    scan, bounds = [], []
    for guard in [9.84, 8, 7, 6, 5.33, 4, 3.28]:
        start = len(scan)
        for angle, s in enumerate(scores):
            pack, _ = study_score(s, (500,504), guard)
            _, n, matches, fp, miss = pack
            scan.append([guard, angle, *pack, int(n == 2), int(matches == 2), int(not (fp or miss))])
        counts = [sum(r[j] for r in scan[start:]) for j in [-3,-2,-1]]
        # Independently enumerate the two closed tolerance windows in samples.
        a_bins, b_bins = np.arange(7984,8017), np.arange(8048,8081)
        gaps = b_bins[:,None] - a_bins
        threshold = guard*FS/1000
        possible = int(np.any(gaps > threshold))
        check(possible or not counts[1], '不满足严格峰距的两目标却同时命中')
        bounds.append([guard, threshold/16, math.floor(threshold)+1, gaps.max()/16, possible, *counts])
    check([r[-3:] for r in bounds] == [[156,0,0], [264,0,0], [276,95,95], [183,176,176],
          [159,176,159], [115,180,115], [0,294,0]], '筛峰间隔扫描发生变化')
    print('7 ms 缩至 6 ms，恰好两峰由 276 组降至 183 组，双中且无误报由 95 组增至 176 组。')
    print('两容差区最远相隔 96 个采样间隔，8 ms 要求至少 97 个，9.84 ms 要求至少 119 个。')
    return scan, bounds


def seam_sweep():
    tx = pulse(12)
    rows, errors = [], []
    for i in range(121):
        d = 504 + i/16
        h = np.zeros(8065+i)
        h[8000], h[-1] = .95/(1+500/520), .95/(1+d/520)
        linear = np.convolve(tx, h)
        length = len(linear)
        # Compare the nominal full DFT length against direct convolution.
        full = np.fft.irfft(np.fft.rfft(h,length)*np.fft.rfft(tx,length), length)
        check(np.max(abs(full-linear)) < 1e-11, '足长频域卷积误差偏大')
        errors.append(np.max(abs(full-linear)))
        y = np.zeros(N)
        y[:8192] = np.fft.irfft(np.fft.rfft(h,8192)*np.fft.rfft(tx,8192), 8192)
        s = np.r_[np.correlate(y,tx)/(tx @ tx), 0.]
        pack, _ = study_score(s, (500,d), 9.84)
        ghost = any(float(v)<9 for v in pack[0].split())
        ranks = np.floor(1e11*s[:145]+.5)
        near = np.where((ranks[1:-1]>ranks[:-2]) & (ranks[1:-1]>=ranks[2:]) & (ranks[1:-1]>0))[0]+1
        peak = near[ranks[near].argmax()]
        check(ghost == bool(s[peak] > .12), f'{d} m 的近端检测与门限不符')
        rows.append([d, length, length-8192, peak, s[peak], s[8], int(ghost), pack[0]])
    alarms = [q for q in rows if q[6]]
    check(len(alarms)==48 and alarms[0][0]==508.5625 and alarms[0][3]==1 and alarms[0][5]<.12,
          '首次近端误报的位置发生变化')
    print(f'121 组均折回，48 组在 9 m 以内误报。首次误报的峰值为 {alarms[0][4]:.6f}，样本 8 的相关值为 {alarms[0][5]:.6f}。')
    print(f'逐个长度补至 8208 至 8328 点，NumPy 频域还原最大绝对误差 {max(errors):.3g}。')
    return rows


def paired_scan(scan, guard=6):
    check(3 <= guard <= 10, '配对用新间隔超出滑块范围')
    tx = pulse(12)
    ref = [r for r in scan if r[0] == 7]
    rows, counts = [], [0] * 4
    for before in ref:
        angle = before[1]
        y = echo(tx, [500])
        y[8064:8208] += .95/(1+504/520) * np.hanning(144) * np.cos(np.pi*np.arange(144)/4 + np.deg2rad(angle))
        s = np.r_[np.correlate(y,tx)/(tx@tx), 0.]
        after, _ = study_score(s, (500,504), guard)
        a, b = before[-1], int(after[2] == 2 and after[3] == 0)
        code = 2*a+b
        counts[code] += 1
        rows.append([angle,7,guard,before[2],after[0],a,b,['均未通过','新增通过','失去通过','均通过'][code]])
    if guard == 6:
        check(counts==[184,81,0,95], '7 ms 到 6 ms 的逐个相位配对结果变化')
    print(f'7 ms 与 {guard:g} ms 逐角比较，均未通过、新增通过、失去通过、均通过分别为 {counts} 组。')
    return rows


def tolerance_audit(scan):
    rows = []
    for guard in [9.84,8,7,6,5.33,4,3.28]:
        peaks = [list(map(float,r[2].split())) for r in scan if r[0]==guard]
        # The two tolerance windows are disjoint for all allowed values.
        for m in range(8,29):
            tol = m/16
            lim = 4+2*tol
            a,b = np.arange(8000-m,8000+m+1),np.arange(8064-m,8064+m+1)
            viable = int(np.any((b[:,None]-a)>12*guard))
            two = sum(len(p)==2 for p in peaks)
            both = [p for p in peaks if all(any(abs(v-t)<=tol for v in p) for t in (500,504))]
            good = sum(len(p)==2 for p in both)
            check(viable or not both, '容差上限与实测结果矛盾')
            rows.append([guard,tol,lim,math.floor(12*guard)+1,viable,two,len(both),good])
    test = [r[6] for r in rows if r[0]==8 and r[1] in [1,1.0625,1.25]]
    check(test == [0,0,36], '8 ms 的容差扫描结果变化')
    print(f'8 ms，容差依次为 1、1.0625、1.25 m，360 档相位中同时命中 {test} 组。')
    return rows


def length_audit():
    tx = pulse(12)
    linear = echo(tx, [500,510])[:8304]
    rows = []
    for nf in range(8192,8305):
        # Periodic summation in time, independent of the browser DFT.
        rx = np.zeros(N)
        np.add.at(rx, np.arange(len(linear))%nf, linear)
        s = np.r_[np.correlate(rx,tx)/(tx@tx), 0.]
        pack, _ = study_score(s, (500,510), 9.84)
        ranks = np.floor(s[:145]*1e11+.5)
        near = [j for j in range(1,144) if ranks[j]>0 and ranks[j]>ranks[j-1] and ranks[j]>=ranks[j+1]]
        idx = max(near,key=lambda j:ranks[j]) if near else ''
        height = s[idx] if near else 0.
        ghost = int(any(float(v)<9 for v in pack[0].split()))
        rows.append([510,nf,8304-nf,idx,height,ghost,pack[0],*pack[2:]])
    steps = [next(r[1] for r in rows if f(r)) for f in
             [lambda r: not r[5],lambda r:r[7]==2,lambda r:r[6]=='500 510',lambda r:not r[2]]]
    check(steps == [8216,8233,8266,8304], '补零后的变化顺序与原记录不同')
    print(f'B = 510 m，无近端误报、同时命中、准确读出两处距离、完整容纳卷积的首个点数依次为 {steps}。')
    return rows


def frozen_guard():
    # Evaluate the same ranked list against 701 thresholds in sample intervals.
    tx = pulse(12)
    y = echo(tx,[500,504])
    score, candidates, _ = inspect_peaks(y,tx,0)
    ranking = candidates[np.argsort(-score[candidates])]
    check(len(ranking)==23 and ranking[0]==8032, '候选峰或最强峰位置变化')
    rows = []
    for i in range(300,1001):
        kept = []
        for k in ranking:
            # Use integer cross-products to test strict > at exact equality.
            if all(100 * abs(k-j)>12*i for j in kept):
                kept.append(k)
        ds = [k/16 for k in kept]
        hits, false = match(ds,[500,504],tolerance=1)[-2:]
        rows.append([i/100,len(ranking),ranking[0]/16,' '.join(f'{d:g}' for d in sorted(ds)),hits,false,2-hits])
    check([r[0] for r in rows if r[3]=='502'][0]==7.34 and rows[28][4:]==[2,3,0],'筛峰条件扫描错位')
    print('锁定 23 个候选峰，筛峰间隔从 3 到 10 ms，701 档最强峰均在 502 m。')
    return rows


def move_or_flip():
    tx = pulse(12)
    a = echo(tx,[500])
    rows = []
    for d,sign in [(504,1),(504,-1),(504.25,1)]:
        b = sign*echo(tx,[d])
        lag = round((d-500)*16)
        phase = (45*lag + (180 if sign<0 else 0)) % 360
        ea, eb = a@a/FS, b@b/FS
        y = a+b
        total = y@y/FS
        cross = 2*(a@b)/FS
        check(abs(total-ea-eb-cross)<1e-14,'能量恒等式不成立')
        ds = detect(y,tx,0)
        rows.append([d,sign,lag,phase,ea,eb,cross,total,total/(ea+eb),' '.join(f'{x:g}' for x in sorted(ds))])
    check([round(r[8],4) for r in rows]==[1.2456,.7544,.7987],'移距与极性反转结果变化')
    print('反转极性与移远 25 cm，时延差分别为 64 和 68 个采样间隔，叠加能量比分别为 0.7544 和 0.7987。')
    return rows


def grouped_noise(positions):
    db = json.loads((SRC/'holdout-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
    clips = [np.frombuffer(base64.b64decode(d),dtype='<f4').astype(float) for d in db['noise']]
    check(len(clips)==24 and len(set(db['files']))==4,'分组录音数量不符')
    long, short = pulse(12), pulse(4)
    equal = math.sqrt((long@long)/(short@short))
    rows, summary = [], {}
    for label, x, gain in [('12 ms 基准',long,1),('4 ms 等幅',short,1),('4 ms 等能',short,equal)]:
        tx = x*gain
        clean = echo(tx, FAR)
        for sigma in [.15,.4,.7]:
            for mode,gate in [('自动',max(.12,4.6*sigma/math.sqrt(tx@tx))),('固定',.3553)]:
                counts = []
                for i,raw in enumerate(clips):
                    noise = raw*sigma
                    # Sum signals before correlation, independent of how JS
                    # caches the noiseless and background-only responses.
                    s = np.r_[np.correlate(clean+noise,tx)/(tx@tx),0.]
                    z = np.r_[np.correlate(noise,tx)/(tx@tx),0.]
                    a, b = [], []
                    full, _ = study_score(s,FAR,9.84,gate,4.5,false_positions=a)
                    blank, _ = study_score(z,[],9.84,gate,4.5,false_positions=b)
                    text = lambda peaks: ' '.join(f'{d:.15g}' for d in peaks)
                    positions.append([db['files'][i//6],1.5*(i%6),sigma,label,mode,text(a),text(b),len(set(a)&set(b))])
                    counts.append([full[2],full[3],blank[3]])
                    rows.append([db['files'][i//6],1.5*(i%6),sigma,label,gain,mode,gate,*full[2:],blank[3],full[0]])
                summary[(label,sigma,mode)] = np.sum(counts,axis=0).tolist()
    cases = [r for r in positions if r[2:5]==[.7,'12 ms 基准','固定']]
    n = [r[-1] for r in cases if r[0]=='Cargo41']
    check(n==[8,1,5,3,8,0] and sum(row[-1] for row in cases)==25 and all(r[5]==r[6] for r in cases),'同一段船噪的误报峰位出现变化')
    print('12 ms、σ = 0.70、固定门限 0.3553，含目标与空白对照逐位置配对。25 个误报位置全部吻合，Cargo41 六段同位峰数为',n)
    v = [summary[('12 ms 基准',.7,m)] for m in ['自动','固定']]
    check(v == [[5,0,0],[45,25,25]], '船噪分组交叉复核发生变化')
    print(f'四份录音，12 ms、σ = 0.70，自动和固定门限下的命中、误报峰、空白误报峰分别为 {v}。')
    return rows


def guard_transfer12(noisy):
    """Rebuild every received record before correlation, then apply all seven guards."""
    tx = pulse(12)
    guards = [9.84, 8, 7, 6, 5.33, 4, 3.28]
    noise = []
    if noisy:
        source = json.loads((SRC/'holdout-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
        noise = [.4*np.frombuffer(base64.b64decode(t),dtype='<f4').astype(float) for t in source['noise']]
    rows = []
    gate_list = [.12,.3553]
    for gap in [4,3]:
        base = echo(tx,[500])
        start = 8000+gap*16
        gain = .95/(1+(500+gap)/520)
        for n in range(24 if noisy else 360):
            angle = 0 if noisy else n
            rx = base.copy()
            rx[start:start+144] += gain*np.hanning(144)*np.cos(np.arange(144)*np.pi/4+np.deg2rad(angle))
            if noisy:
                rx += noise[n]
                blank = np.r_[np.correlate(noise[n],tx)/(tx@tx),0.]
            score = np.r_[np.correlate(rx,tx)/(tx@tx),0.]
            for gate in gate_list:
                for spacing in guards:
                    r,nc = study_score(score,[500,500+gap],spacing,gate)
                    item = [nc,*r[1:],int(r[2]==2 and not r[3])]
                    if noisy:
                        control,_ = study_score(blank,[],spacing,gate)
                        rows.append([gap,gate,source['files'][n//6],1.5*(n%6),spacing,*item,control[3]])
                    else:
                        rows.append([gap,gate,n,spacing,*item,r[0]])
    grouped = [[sum(r[-2] for r in rows if r[:2]==[gap,gate] and r[-8]==g)
                for g in guards] for gate in gate_list for gap in [4,3]]
    if noisy:
        check(grouped==[[0]*7,[0]*7,[0,0,0,0,3,2,0],[0]*7], '实录船噪复测变化')
        print('同一批 24 段船噪，B 初相 0°，σ = 0.40。4 m、门限 0.3553 时，七档双中且无误报组数',grouped[2])
    else:
        check(grouped==[[0,0,95,176,159,115,0],[0,0,0,57,73,53,0],[0,0,95,176,176,180,176],[0,0,0,20,36,72,63]], '迁移扫描发生变化')
        print('每组 360 个初相，依次为 4 m、3 m 配门限 0.12，再配门限 0.3553。七档双中且无误报组数',grouped)
    return rows


def cross12():
    # Use a precomputed cosine burst. 64 samples span 8 carrier periods,
    # 68 span 8.5, so its local sign must flip to preserve global opposition.
    tx = pulse(12)
    a = np.r_[.95/(1+500/520)*tx,np.zeros(68)]
    rows = []
    for lag,sign in [(64,-1),(68,1)]:
        for d in [504,504.25]:
            gain = .95/(1+d/520)
            b = np.pad(sign*gain*tx,(lag,68-lag))
            energy = lambda x: (x@x)/FS
            ea,eb,total = map(energy,(a,b,a+b))
            rows.append([lag,d,gain,180,ea,eb,total-ea-eb,total,total/(ea+eb)])
    ratios = [round(float(r[-1]),8) for r in rows]
    check(ratios==[.75443611,.75443635,.79872948,.79872968], '交叉控制的能量比变化')
    print('固定全局反相，延迟 64、68 个采样间隔分别配两档权重，能量比',ratios)
    return rows


def split12():
    tx = pulse(12)
    x = echo(tx,[500,510])
    tail = x[8192:8304].copy()
    rows = []
    for i,name in enumerate(['完整保留','只截尾','保留并复制','实际折回']):
        rx = x.copy()
        if i%2:
            rx[8192:] = 0
        if i>=2:
            rx[:112] += tail
        if i==3:
            h = np.zeros(8192)
            for j in (500,510):
                h[j*16] = .95/(1+j/520)
            z = np.fft.irfft(np.fft.rfft(tx,8192)*np.fft.rfft(h))
            check(np.max(np.abs(z-rx[:8192]))<1e-12,'8192 点逆变换与时域折回不同')
        s = np.r_[np.correlate(rx,tx)/(tx@tx),0.]
        r,nc = study_score(s,[500,510],9.84)
        rows.append([name,int(not i%2),int(i>=2),s[8],s[8160],nc,*r[1:],int(r[2]==2 and not r[3]),r[0]])
    check([r[-1] for r in rows]==['500 510','500','0.5 500 510','0.5 500'],'分组截尾与折回读数不符')
    print('完整、仅截尾、保留并复制、实际折回的读数（米）',[r[-1] for r in rows])
    return rows


def switches13():
    """Correlate each source independently and add scores before peak picking."""
    source=json.loads((SRC/'holdout-data.js').read_text(encoding='utf-8').split('=',1)[1].strip().rstrip(';'))
    tx=pulse(12)
    def score(signal):
        return np.r_[np.correlate(signal,tx)/(tx@tx),0.]
    a,b=[score(echo(tx,[d])) for d in (500,504)]
    noises=[score(np.frombuffer(base64.b64decode(v),'<f4').astype(float)) for v in source['noise']]
    rows,counts=[],[]
    for fa,fb in [(0,0),(1,0),(0,1),(1,1)]:
        target=[d for d,on in zip([500,504],[fa,fb]) if on]
        clean=a*fa+b*fb
        base=None
        for j in range(-1,24):
            s=clean if j<0 else clean+.4*noises[j]
            false=[]
            r,nc=study_score(s,target,3.28,.3553,1,false)
            if j<0:
                base=r[0]
            name,start=('无','') if j<0 else (source['files'][j//6],1.5*(j%6))
            rows.append([fa,fb,0 if j<0 else .4,name,start,.3553,3.28,nc,*r[1:],r[0],
                         ' '.join(f'{x:g}' for x in false),'' if j<0 else int(r[0]==base)])
        counts.append(sum(r[-1] for r in rows[-24:]))
    check([r[12] for r in rows[::25]]==['','500','504','499.5 502 504.5'],'双路开关的无噪声基准变化')
    check(counts==[24,15,14,9] and all(r[8:12]==[3,2,1,0] for r in rows[-25:]),'逐片段比较发生变化')
    check(sum(r[13]=='502' for r in rows[-24:])==9,'误报位置复核不同')
    print('撤掉船噪后仍保留 499.5、502、504.5 m。空白、仅 A、仅 B、双路的 24 段船噪中，与各自无噪声读数完全相同的段数为',counts)
    return rows


def cumulative13():
    # Compute running energies first; their residual independently recovers
    # the integrated product, including the sign of the actual second path.
    tx=pulse(12)
    a,b=[echo(tx,[d])[8000:8208] for d in (500,504)]
    energy=lambda signal:np.cumsum(signal*signal)/FS
    rows=[]
    for sign in [1,-1]:
        signed=sign*b
        y=a+signed
        ea,eb,total=map(energy,(a,signed,y))
        cross=total-ea-eb
        term=np.diff(cross,prepend=0.)
        check(np.max(abs(term-2*a*signed/FS))<2e-17,'交叉项分解不闭合')
        for n in range(208):
            ratio=total[n]/(ea[n]+eb[n]) if n else ''
            rows.append([sign,n,a[n],b[n],signed[n],y[n],term[n],cross[n],ea[n],eb[n],total[n],ratio])
    check([round(float(r[-1]),8) for r in rows[207::208]]==[1.24556389,.75443611],'正反极性的完整能量比变化')
    check(max(abs(rows[i][7]+rows[i+208][7]) for i in range(208))<2e-17,'反向交叉项没有变号')
    print('208 个采样点逐点复算，正反两组交叉项等大反号。第 104 点与第 207 点正向累计值为',
          [round(float(rows[n][7]),12) for n in (104,207)])
    return rows


def gate13():
    # Browser CSV uses periodic summation in time. Check all 113 lengths in
    # the frequency domain, including odd lengths, independently of that code.
    tx=pulse(12)
    h=np.zeros(8161)
    for d in (500,510):
        h[d*16]=.95/(1+d/520)
    rows=[]
    for n in range(8192,8305):
        rx=np.zeros(N)
        rx[:n]=np.fft.irfft(np.fft.rfft(h,n)*np.fft.rfft(tx,n),n)
        s=np.r_[np.correlate(rx,tx)/(tx@tx),0.]
        k=np.floor(s[:145]*1e11+.5)
        maxima=[j for j in range(1,144) if k[j]>0 and k[j]>k[j-1] and k[j]>=k[j+1]]
        idx=max(maxima,key=lambda j:k[j]) if maxima else ''
        value=s[idx] if maxima else 0.
        for gate in [.12,.117]:
            r,nc=study_score(s,[500,510],9.84,gate)
            ghost=int(any(float(d)<9 for d in r[0].split()))
            rows.append([n,8304-n,gate,idx,value,ghost,nc,*r[1:],r[0]])
    first=[min(r[0] for r in rows if r[2]==g and not r[5]) for g in [.12,.117]]
    check(first==[8216,8224] and all(r[5]==int(r[0]<(8216 if r[2]==.12 else 8224)) for r in rows),'近端误报边界变化')
    check([r[-1] for r in rows if r[0]==8216]==['500 508','0.5 500 508'],'8216 点双门限读数变化')
    print('逐一完成 113 个长度的频谱乘法。门限 0.120 和 0.117 下，近端误报分别从 8216 和 8224 点起消失。完整长度为 8304 点。')
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--raw', action='store_true', help='从原始文件重提取，需要 SciPy')
    parser.add_argument('--csv', type=Path, help='额外核对网页导出的实测、分辨力、相位、筛峰或卷积 CSV 文件')
    args = parser.parse_args()
    if args.raw:
        extract_again()
    data = json.loads((SRC / 'records.js').read_text(encoding='utf-8').split('=', 1)[1].strip().rstrip(';'))
    tx, short = pulse(12), pulse(4)
    pair = [sorted(detect(echo(x, (500, 504)), x, 0)) for x in (tx, short)]
    ratio = (short @ short) / (tx @ tx)
    check(pair == [[502], [500, 504]] and round(ratio, 4) == .3287, '双目标读数或相对能量变化')
    print(f'双目标 12 ms 检测峰 {pair[0]} m，4 ms 检测峰 {pair[1]} m，短脉冲相对能量 {ratio:.6f}。')

    clean = echo(tx, FAR)
    filter_demo(tx, clean)
    profiles = noaa(data)
    trials = deepship(data, tx, clean)
    details = [[r[1], r[2], r[0], *r[3:]] for r in trials]
    for folder in (SRC, RESULTS):
        compare_csv(folder / '检测明细.csv', '录音,起点(s),噪声标准差,目标A估计(m),目标B估计(m),命中数,误报数', details)
    grid = resolution_grid()
    scan, bounds = guard_sweep()
    paired = []
    noise_trials = grouped_noise(paired)
    tables = {
        '双路与船噪开关.csv':('A开启,B开启,船噪标准差,录音,起点_s,门限,筛峰间隔_ms,候选数,保留数,命中,误报,漏检,保留峰_m,误报峰_m,与无噪声峰位全同',switches13()),
        '交叉项逐点累计.csv':('极性s,相对样本n,a,b,有符号分量bs,叠加,本点交叉项,累计交叉项,累计A能量,累计B能量,累计总能量,累计能量比',cumulative13()),
        '补零与双门限.csv':('变换点数,折回点数,门限,近端最高正峰样本,近端最高正峰相关值,近端误报,候选数,保留数,命中,误报,漏检,保留峰_m',gate13()),
        '筛峰间隔迁移.csv':('斜距差_m,门限,B初相_deg,筛峰间隔_ms,候选数,保留数,命中,误报,漏检,双中且无误报,保留峰_m',guard_transfer12(False)),
        '近邻船噪迁移.csv':('斜距差_m,门限,录音,起点_s,筛峰间隔_ms,候选数,保留数,命中,误报,漏检,双中且无误报,空白误报',guard_transfer12(True)),
        '包络与权重.csv':('包络延迟差_点,权重参考斜距_m,B权重,载波相位差_deg,A能量,B能量,交叉项,叠加能量,能量比',cross12()),
        '截尾与折回.csv':('条件,保留原尾,开头叠加尾段,样本8相关值,样本8160相关值,候选数,保留数,命中,误报,漏检,双中且无误报,保留峰_m',split12()),
        '船噪误报峰位配对.csv': ('录音,起点_s,噪声标准差,脉冲,门限模式,含目标误报_m,空白误报_m,同位峰数',paired),
        '移距与反相.csv': ('B位置_m,B极性,往返间隔点数,载波相位差_deg,A能量,B能量,交叉项,叠加能量,能量比,保留峰_m',move_or_flip()),
        '锁定候选峰.csv': ('筛峰间隔_ms,候选峰数,最强峰_m,保留峰_m,命中,误报,漏检',frozen_guard()),
        '逐角配对复核.csv': ('B初相_deg,原筛峰间隔_ms,新筛峰间隔_ms,原读数_m,新读数_m,原合格,新合格,变化', paired_scan(scan)),
        '容差边界复核.csv': ('筛峰间隔_ms,单侧容差_m,两读数最远间距_m,最少采样间隔,几何可行,恰好两峰组数,双中组数,合格组数', tolerance_audit(scan)),
        '逐点补零复核.csv': ('B斜距_m,变换点数,折回点数,近端最高正峰样本,最高正峰相关值,近端误报,检测斜距_m,命中,误报,漏检', length_audit()),
        '录音分组能量与门限.csv': ('录音,起点_s,噪声标准差,脉冲,幅度倍数,门限模式,门限,命中,误报,漏检,空白误报,检测斜距_m', noise_trials),
        '峰距与初相联合扫描.csv': ('筛峰间隔_ms,B初相_deg,'+STUDY_TAIL+',恰好两峰,两目标均命中,两目标均命中且无误报', scan),
        '容差区间与严格峰距.csv': ('筛峰间隔_ms,距离须严格超过_m,最少间隔点数,两区间最远距离_m,几何可行,恰好两峰组数,两目标均命中组数,均命中且无误报组数', bounds),
        '近端假峰逐点定位.csv': ('B斜距_m,线性卷积点数,折回点数,近端最高正峰样本,最高正峰相关值,样本8相关值,近端误报,整段检测斜距_m', seam_sweep()),
        '弱目标幅比对照.csv': ('脉冲采样点,斜距差_m,B幅度倍率,筛峰间隔_ms,距离尺度_m,B处相关值,候选峰数,' + STUDY_TAIL, study_mask()),
        '无目标船噪对照.csv': ('目标数,门限,录音,起点_s,' + STUDY_TAIL, study_blank(data)),
        '连续相位判决对照.csv': ('B初相_deg,判决规则,门限,叠加能量比,交叉项,' + STUDY_TAIL, study_rules()),
        '折回误报对照.csv': ('B斜距_m,冲激响应点数,线性卷积点数,FFT点数,折回点数,样本8相关值,' + STUDY_TAIL, study_aliasing()),
        'SH2106.csv': ('ping,UTC,往返_ms,强峰斜距_m,峰与中位数差_dB,相邻绝对位移_m', profiles),
        'DeepShip.csv': ('噪声标准差,录音,起点_s,A_m,B_m,命中,误报', trials),
        '距离分辨力.csv': ('斜距差_m,脉宽_ms,往返时延差_ms,筛峰间隔_ms,峰数,匹配数,分开,检测斜距_m', grid),
        '相位干涉.csv': ('斜距差_m,滞后点数,滞后角_deg,能量比,样本,回波A,回波B,叠加,相关输出,保留峰', list(phase_rows())),
        '四组筛峰对照.csv': ('组号,脉宽_ms,筛峰间隔_ms,样本,斜距_m,相关值,候选峰,保留峰', list(four_cases())),
        '固定斜距相位对照.csv': ('B极性,样本,A,B,叠加,交叉项累计,总能量,能量比,相关值,保留峰', list(polarity_cases())),
        '分辨力容差对照.csv': ('斜距差_m,脉宽_ms,容差模式,容差_m,检测斜距_m,峰数,匹配数,误报,漏检,双峰且均匹配,A误差_m,B误差_m', list(tolerance_cases(grid))),
        '近邻船噪门限对照.csv': ('幅度倍数,相对能量,门限,公式门限,录音,起点_s,标准差,A处相关值,B处相关值,检测斜距_m,匹配数,误报,双峰均匹配', list(noise_controls(data))),
        '同相反相分辨力对照.csv': ('B极性,斜距差_m,脉宽_ms,A处相关值,B处相关值,检测斜距_m,峰数,匹配数,误报,双峰均匹配', list(phase_controls(grid))),
        '补零与测距对照.csv': ('FFT点数,样本,逆变换,相关值,共有区间波形最大绝对差,开头最大正相关值,检测门限,检测斜距_m', list(range_controls())),
        '脉宽与筛峰.csv': ('脉宽_ms,筛峰间隔_ms,候选样本,峰斜距_m,相关输出,保留峰', list(gate_rows())),
    }
    for name, (header, rows) in tables.items():
        if name in ('DeepShip.csv', 'SH2106.csv'):
            compare_csv(SRC / name, header, rows)
        compare_csv(RESULTS / name, header, rows)
        print(f'{name} 共 {len(rows)} 行，逐项一致。')
    transforms = {'卷积定理.csv': check_dual, '补零长度对照.csv': check_padding}
    for name, verify in transforms.items():
        verify(RESULTS / name)
    if args.csv:
        files = [name for name in [*tables, *transforms] if (args.csv / name).is_file()]
        check(files, f'{args.csv} 中没有可核对的网页导出文件')
        for name in files:
            if name in transforms:
                transforms[name](args.csv / name)
            elif name == '逐角配对复核.csv':
                with (args.csv / name).open(encoding='utf-8-sig',newline='') as f:
                    guard = float(next(csv.DictReader(f))['新筛峰间隔_ms'])
                compare_csv(args.csv / name, tables[name][0], paired_scan(scan,guard))
            elif name == '弱目标幅比对照.csv':
                # This sweep accepts three user-set controls. The bundled reference
                # above remains fixed, while a download is checked at its own settings.
                with (args.csv / name).open(encoding='utf-8-sig', newline='') as f:
                    first = next(csv.DictReader(f))
                config = (int(first['脉冲采样点']), float(first['斜距差_m']), float(first['筛峰间隔_ms']))
                compare_csv(args.csv / name, tables[name][0], study_mask(*config))
            else:
                compare_csv(args.csv / name, *tables[name])
            print(f'额外核对通过 {args.csv / name}')
    fixed=sum(int(r[9]) for r in tables['分辨力容差对照.csv'][1] if r[2]=='固定' and r[3]==1)
    check(fixed==58,'固定 1 m 匹配组数改变')
    print(f'距离分辨力对照中，{len(grid)} 组参数有 {sum(r[6] for r in grid)} 组检出两峰。动态容差下均双中，课堂固定 ±1 m 时 {fixed} 组双中。')
    q1, median, q3 = np.quantile([r[3] for r in profiles], [.25, .5, .75])
    # 与已逐行核过的导出表交叉检查。网页对相邻次序统计量做线性插值。
    check([round(v, 2) for v in (q1, median, q3)] == [56.25, 66.86, 82.63], '强峰斜距分位数变化')
    delta = np.median([r[5] for r in profiles[1:]])
    print(f'NOAA 首次强峰 {profiles[0][3]:.2f} m，相邻变化绝对值中位数 {delta:.2f} m。')
    print(f'32 次强峰斜距 P25 {q1:.2f} m，中位数 {median:.2f} m，P75 {q3:.2f} m。')
    for level in (0, .15, .40, .70):
        group = [r for r in trials if r[0] == level]
        a, b = (sum(r[col] != '' for r in group) for col in (3, 4))
        passenger, tanker = (sum(r[5] for r in group if r[1] == name)
                             for name in ('passenger30', 'tanker50'))
        hits = sum(r[5] for r in group)
        check(a + b == hits == passenger + tanker, f'船噪 {level} 档分组计数不一致')
        print(f'DeepShip σ={level:.2f}，命中 {hits}/20，A {a}/10，B {b}/10，'
              f'客船 {passenger}/8，油轮 {tanker}/12，误报 {sum(r[6] for r in group)} 次。')


if __name__ == '__main__':
    main()
