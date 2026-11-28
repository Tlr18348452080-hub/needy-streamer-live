#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""图标/立绘构图检查：ASCII 可视化（脚本文件版，避免 -c 被 shell 截断）"""
import os
from colorsys import rgb_to_hsv
from PIL import Image

BASE = os.path.dirname(os.path.abspath(__file__))
CH = " .:-=+*#%@"


def gray_ascii(path, w=40, h=22, label=""):
    print("=== %s ===" % (label or path))
    im = Image.open(path).convert("RGBA")
    bb = im.split()[3].getbbox()
    print("size=%s alpha_bbox=%s" % (im.size, bb))
    if bb:
        im = im.crop(bb)
    print("cropped=%s" % (im.size,))
    c = im.resize((w, h))
    p = c.convert("L")
    a = c.split()[3]
    for y in range(h):
        line = ""
        for x in range(w):
            if a.getpixel((x, y)) < 40:
                line += " "
                continue
            line += CH[min(9, p.getpixel((x, y)) * 10 // 256)]
        print(line)


def hue_ascii(path, w=32, h=16, label=""):
    print("=== %s (hue map: W白 d暗 R红 G绿 B蓝 P紫 M洋红) ===" % (label or path))
    im = Image.open(path).convert("RGBA").resize((w, h))
    a = im.split()[3]
    for y in range(h):
        line = ""
        for x in range(w):
            if a.getpixel((x, y)) < 40:
                line += " "
                continue
            r, g, b, _ = im.getpixel((x, y))
            hh, s, v = rgb_to_hsv(r / 255, g / 255, b / 255)
            if s < 0.15:
                line += "W"
            elif v < 0.4:
                line += "d"
            elif hh < 0.16 or hh > 0.92:
                line += "R"
            elif hh < 0.45:
                line += "G"
            elif hh < 0.62:
                line += "B"
            elif hh < 0.78:
                line += "P"
            else:
                line += "M"
        print(line)


if __name__ == "__main__":
    gray_ascii(os.path.join(BASE, "assets", "cho", "idle", "000.png"),
               label="cho idle (raw)")
    hue_ascii(os.path.join(BASE, "assets", "ui", "app_icon.png"),
              label="app_icon 512")
