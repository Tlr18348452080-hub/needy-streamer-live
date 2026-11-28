#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
NEEDY STUDIO 应用图标生成器（程序化，不糊图）
- 底色：紫(#9a7fd0) -> 粉(#ff5cae) 渐变 + 柔光圆 + 圆角遮罩
- 主体：日常立绘 cho/idle/000.png（按 alpha 裁边后底部居中当吉祥物）
- 输出：assets/ui/app_icon.png (512) + _build/apk/res/mipmap-*/ic_launcher.png
用法：python3 make_icon.py
"""
import os
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
S = 512

# 主题取色（与 style.css 一致）
C_TOP = (154, 127, 208)   # #9a7fd0 purple
C_BOT = (255, 92, 174)    # #ff5cae pink
C_CYAN = (42, 168, 122)   # #2aa87a
C_GOLD = (255, 203, 61)   # #ffcb3d


def lerp(a, b, t):
    return tuple(int(round(a[i] + (b[i] - a[i]) * t)) for i in range(3))


def make_base():
    """渐变底 + 圆角遮罩（不放顶部白光，避免把白色元素吃掉）"""
    grad = Image.new("RGBA", (S, S))
    d = ImageDraw.Draw(grad)
    for y in range(S):
        d.line([(0, y), (S, y)], fill=lerp(C_TOP, C_BOT, y / (S - 1)) + (255,))

    # 四角轻微压暗，做出球面感
    vig = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dv = ImageDraw.Draw(vig)
    dv.ellipse([-S * 0.35, -S * 0.35, S * 1.35, S * 1.35],
               outline=(80, 40, 140, 255), width=int(S * 0.75))
    vig = vig.filter(ImageFilter.GaussianBlur(70))
    grad = Image.alpha_composite(grad, vig)

    # 底部压暗，托住角色
    shade = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ds = ImageDraw.Draw(shade)
    ds.ellipse([-S * 0.2, S * 0.58, S * 1.2, S * 1.35],
               fill=(64, 32, 120, 130))
    shade = shade.filter(ImageFilter.GaussianBlur(60))
    grad = Image.alpha_composite(grad, shade)

    # 圆角遮罩
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        [0, 0, S - 1, S - 1], radius=int(S * 0.22), fill=255)

    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(grad, (0, 0), mask)
    return out, mask


def load_cho():
    p = os.path.join(BASE, "assets", "cho", "idle", "000.png")
    im = Image.open(p).convert("RGBA")
    bb = im.split()[3].getbbox()          # 用 alpha 通道裁掉透明边
    if bb:
        im = im.crop(bb)
    return im


def ring(im, mask, w=14):
    """沿圆角描一圈白色内边"""
    m = Image.new("L", (S, S), 0)
    ImageDraw.Draw(m).rounded_rectangle(
        [w, w, S - 1 - w, S - 1 - w], radius=int(S * 0.22) - w, outline=255, width=w)
    white = Image.new("RGBA", (S, S), (255, 255, 255, 235))
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    layer.paste(white, (0, 0), m)
    return Image.alpha_composite(im, layer)


def build():
    icon, mask = make_base()

    # 角色（吉祥物），放大到 78% 高，底部居中
    cho = load_cho()
    target_h = int(S * 0.78)
    w = max(1, int(cho.width * target_h / cho.height))
    cho = cho.resize((w, target_h), Image.LANCZOS)
    cx = S // 2
    x = cx - w // 2
    y = int(S * 0.95) - target_h

    # 角色背后的白色聚光（在角色之下、底色之上，给人物轮廓打亮）
    spot = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(spot).ellipse(
        [cx - int(S * 0.36), y - int(S * 0.06),
         cx + int(S * 0.36), y + target_h + int(S * 0.04)],
        fill=(255, 255, 255, 120))
    spot = spot.filter(ImageFilter.GaussianBlur(46))
    icon = Image.alpha_composite(icon, spot)

    # 角色脚下投影
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(sh).ellipse(
        [x - 12, y + target_h - 26, x + w + 12, y + target_h + 6],
        fill=(60, 20, 100, 140))
    sh = sh.filter(ImageFilter.GaussianBlur(14))
    icon = Image.alpha_composite(icon, sh)

    icon.alpha_composite(cho, (x, y))

    # 顶部鲸鱼尾标（深紫 #4020c0 + 白描边，保证在浅紫底上看得见）
    tail_pts = [(cx, 96), (cx - 46, 58), (cx - 20, 40),
                (cx, 66), (cx + 20, 40), (cx + 46, 58)]
    t = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    dt = ImageDraw.Draw(t)
    dt.polygon(tail_pts, fill=(64, 32, 192, 255), outline=(255, 255, 255, 255))
    icon = Image.alpha_composite(icon, t)

    icon = ring(icon, mask, w=12)

    # 收边
    out = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    out.paste(icon, (0, 0), mask)
    return out


def main():
    icon = build()

    # 1) 大图（README / 商店用）
    ui_dir = os.path.join(BASE, "assets", "ui")
    os.makedirs(ui_dir, exist_ok=True)
    icon.save(os.path.join(ui_dir, "app_icon.png"))
    print("saved", os.path.join(ui_dir, "app_icon.png"), icon.size)

    # 2) mipmap 五档
    dens = {"mdpi": 48, "hdpi": 72, "xhdpi": 96, "xxhdpi": 144, "xxxhdpi": 192}
    for name, px in dens.items():
        d = os.path.join(BASE, "_build", "apk", "res", "mipmap-" + name)
        os.makedirs(d, exist_ok=True)
        icon.resize((px, px), Image.LANCZOS).save(
            os.path.join(d, "ic_launcher.png"))
        print("saved mipmap-" + name, px)
    print("DONE")


if __name__ == "__main__":
    main()
