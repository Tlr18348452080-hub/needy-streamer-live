# -*- coding: utf-8 -*-
"""全量立绘 alpha 扫描：区分「透明叠加立绘」与「全屏不透明帧」。
输出：
  _scan.txt        —— 人类可读表格 + faces 体检
  asset_safety.js  —— 供 editor.html 使用的安全清单
"""
import os, json, datetime
from PIL import Image

ROOT = '/sdcard/Download/needy-streamer-live/assets'
A = ['cho', 'ame']

def alpha_stats(p):
    im = Image.open(p).convert('RGBA')
    a = im.getchannel('A')
    px = a.tobytes()
    n = len(px)
    opa = sum(1 for v in px if v > 250) / n
    tr = sum(1 for v in px if v < 5) / n
    return opa, tr, im.size

res = {}
for d in A:
    base = os.path.join(ROOT, d)
    if not os.path.isdir(base):
        continue
    for name in sorted(os.listdir(base)):
        dd = os.path.join(base, name)
        if not os.path.isdir(dd):
            continue
        files = sorted(f for f in os.listdir(dd) if f.lower().endswith('.png'))
        if not files:
            continue
        p = os.path.join(dd, '000.png')
        if not os.path.exists(p):
            p = os.path.join(dd, files[0])
        try:
            opa, tr, size = alpha_stats(p)
        except Exception as e:
            print('ERR', name, e)
            continue
        res['%s/%s' % (d, name)] = (round(opa * 100, 1), round(tr * 100, 1), size)

safe, full = [], []
for k, (opa, tr, size) in res.items():
    if opa >= 92.0:
        full.append(k)
    else:
        safe.append(k)

lines = []
lines.append('扫描目录数：%d   （可放 faces 的透明立绘 %d 个 / 全屏不透明帧 %d 个）'
             % (len(res), len(safe), len(full)))
lines.append('')
lines.append('%-34s %8s %8s' % ('素材', 'opa%', 'trans%'))
lines.append('-' * 54)
for k in sorted(res):
    opa, tr, size = res[k]
    flag = '  <== 全屏帧' if opa >= 92.0 else ''
    lines.append('%-34s %8.1f %8.1f%s' % (k, opa, tr, flag))

# ---- faces 体检 ----
faces = json.load(open('/sdcard/Download/needy-streamer-live/_faces.json', 'r', encoding='utf-8'))
lines.append('')
lines.append('=== faces 映射体检 ===')
bad = []
for face, anim in faces.items():
    if anim in res:
        opa, tr, size = res[anim]
        ok = opa < 92.0
        lines.append('%-10s -> %-24s opa=%5.1f%%  %s'
                     % (face, anim, opa, 'OK' if ok else '!! 全屏帧，会盖屏 !!'))
        if not ok:
            bad.append((face, anim))
    else:
        lines.append('%-10s -> %-24s [目录缺失]' % (face, anim))
lines.append('')
lines.append('问题项：%s' % (bad if bad else '无'))

txt = '\n'.join(lines)
open('/sdcard/Download/needy-streamer-live/_scan.txt', 'w', encoding='utf-8').write(txt)

# ---- 生成安全清单 ----
today = datetime.date.today().isoformat()
js = ['/* 自动生成（_scan.py）· 立绘安全清单',
      ' * safe = 透明叠加立绘，可以接进 assets.js 的 faces；',
      ' * full = 全屏不透明帧，接进 faces 会把整个舞台盖掉（就是「立绘发黑」的元凶）。',
      ' * 判定：取该目录的 000.png，算 alpha>250 的像素占比，>= 92% 即视为全屏帧。',
      ' * 素材有变动时重跑 _scan.py 即可。 */',
      'window.NS_ASSET_SAFETY = {',
      '  "generated": "%s",' % today,
      '  "full": [',
      '    %s' % ',\n    '.join('"%s"' % k for k in sorted(full)),
      '  ],',
      '  "safe": [',
      '    %s' % ',\n    '.join('"%s"' % k for k in sorted(safe)),
      '  ]',
      '};',
      '']
open('/sdcard/Download/needy-streamer-live/asset_safety.js', 'w', encoding='utf-8').write('\n'.join(js))

print('done: res=%d safe=%d full=%d bad_faces=%s' % (len(res), len(safe), len(full), bad))
