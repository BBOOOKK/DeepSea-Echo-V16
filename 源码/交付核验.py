"""Check the V17.0 handoff in place. Read-only and stdlib-only."""
from pathlib import Path
import csv
import hashlib
import json
import re
import sys
import unicodedata

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / '源码'
REC = ROOT / '实验记录'
FILM = '深海回响-V17.0-五分钟宣传片-2K60.mp4'
ALT = '-V17.0-.-2K60.mp4'


def check(value, message):
    if not value:
        raise ValueError(message)


def digest(paths):
    h = hashlib.sha256()
    for path in paths:
        with path.open('rb') as f:
            for block in iter(lambda: f.read(1 << 20), b''):
                h.update(block)
    return h.hexdigest()


def read(p):
    return json.loads(p.read_text(encoding='utf-8'))


def main():
    movie = ROOT / FILM
    if not movie.is_file():
        movie = ROOT / ALT
    check(movie.is_file(), '请把 v17.0 Release 中的 MP4 放到两份 HTML 所在目录。')
    report = read(REC / 'film-final.json')
    decode = read(REC / 'decode.json')
    check(movie.stat().st_size == decode['bytes'] and
          digest([movie]) == report['deliverySha256'], '影片与解码验收记录不一致')
    check([decode[k] for k in ('frames','fps','duration','width','height','subtitles')]
          == [18000,60,300,2560,1440,46], '成片参数不符')
    check(report['count'] == 18000 and not report['error'] and not report['overflow'],
          '渲染记录中有错误')
    check(decode['maxPtsErrorSeconds'] < .000022 and decode['darkFrames'] == 0
          and decode['identicalDecodedFrames'] == 0 and decode['unchangedAt'] == [],
          '解码记录中有时基、黑帧或重复帧问题')
    candidates=decode['sampleGridCandidates']
    check(len(candidates)==decode['unchangedSampledFrames'] and
          all(c['changedYUV']>0 for c in candidates), '网格初筛标记的帧缺少整帧核对')
    check(decode['sampleRateHz']==48000 and decode['audioStreams']==1 and
          abs(decode['decodedAudioSamples']-14400000)<1025, '环境声音轨异常')
    cues = (ROOT / '深海回响-V17.0-中文字幕.srt').read_text(encoding='utf-8-sig')
    check(cues.count(' --> ') == decode['subtitles'], '字幕数量不同')
    print('影片与验收记录一致，300 秒、2560 × 1440、60 FPS、46 条字幕。')

    for name, expected in read(REC / '穿窗与登船.json')['输入SHA256'].items():
        check(digest([SRC / name]) == expected, '需重新核验三维场景或轨迹 ' + name)
    takes = read(SRC / '实操/inputs.json')
    check(len(takes) == 550 and sum(e['action']=='drag' for e in takes) == 541,
          '实操记录缺失')
    inputs = ['lecture.js','timeline.cjs','建模/LibTV下降轨迹.json','route.json',
              '建模/镜头轨迹.json','实操/inputs.json']
    paths = [SRC / n for n in inputs] + [SRC / '实操' / row['name'] for row in takes]
    check(digest(paths) == report['timelineAndInputSha256'], '拍摄输入与成片不同')
    print('四份 Blender 工程、相机轨迹、公式与 550 张网页原帧通过校验。')

    tables = [p for p in REC.glob('*.csv') if p.name != '检测明细.csv']
    rows = 0
    for p in tables:
        with p.open(encoding='utf-8-sig', newline='') as f:
            rows += sum(1 for row in csv.reader(f) if row) - 1
    check((len(tables),rows) == (42,147623) and (REC / '检测明细.csv').is_file(),
          f'实验表数量或行数不符，当前为 {len(tables)} 张、{rows} 行')
    check(len(list((ROOT / '深海回响-公开数据').glob('*.wav'))) == 6, '录音不全')
    for ext in ('*.png','*.svg'):
        check(len(list((ROOT / '实验图集').rglob(ext))) == 50, '图集不完整 ' + ext)
    print('42 张独立表共 147,623 行，另有换列对照表、6 份录音和 100 张图。')

    for item in read(REC / '交付文件.json'):
        path = ROOT / item['file']
        check(digest([path]) == item['sha256'], '文件与发布版本不同 ' + item['file'])
    docs = list(ROOT.glob('*.md')) + list(SRC.glob('*.md')) + list(SRC.glob('*/README.md'))
    docs += [SRC/'建模/静帧说明.md', SRC/'展板/重建说明.md']
    for p in docs:
        for ref in re.findall(r'\]\(([^)]+)\)',p.read_text(encoding='utf8')):
            if not ref.startswith(('http:', 'https:', '#')):
                name = unicodedata.normalize('NFC', ref.split('#')[0])
                check((p.parent / name).exists(), f'{p.name} 缺少 {name}')
    print('发布文件和说明文档中的本地链接均已核对。')


if __name__ == '__main__':
    try:
        main()
    except (OSError, KeyError, ValueError) as exc:
        sys.exit(f'核验未通过，{exc}')
