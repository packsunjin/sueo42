#!/usr/bin/env python3
# 앱 아이콘·시작 화면 그림을 한 그림에서 모두 만든다: native/brand/mark.png(발표자료 로고의 '하트와 새끼손가락' 부분, 바탕을 비움. 모양·색은 원본 그대로)
#   → 웹(sueo42/img) · 안드로이드(native/android) · 아이폰(native/ios) · 스토어(native/store)
# 쓰는 법: python3 tools/app-icons.py   (Pillow 필요)
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
MARK = Image.open(ROOT / "native/brand/mark.png").convert("RGBA")
WHITE, GROUND = (255, 255, 255, 255), (243, 249, 245, 255)      # GROUND = 앱 바탕색(css --c-bg)


def place(size, width, ground=None, dy=0.0, mark=MARK):
    """size×size 판 가운데에 그림을 폭 width(판의 비율)로 놓는다. ground 가 없으면 바탕은 비움"""
    w = round(size * width)
    m = mark.resize((w, round(w * mark.height / mark.width)), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), ground or (255, 255, 255, 0))
    out.alpha_composite(m, ((size - m.width) // 2, round((size - m.height) / 2 + size * dy)))
    return out


def save(img, path, opaque=False):
    path = ROOT / path
    path.parent.mkdir(parents=True, exist_ok=True)
    (img.convert("RGB") if opaque else img).save(path, optimize=True)
    print(f"{path.relative_to(ROOT)}  {img.width}×{img.height}  {path.stat().st_size // 1024}KB")


def one_color(mark):
    """폰이 배경에 맞춰 한 가지 색으로 칠하는 아이콘(안드로이드 13+)용: 선과 작은 하트는 진하게, 큰 하트는 옅게, 손 안은 비움"""
    r, g, b, a = mark.split()
    dark = r.point(lambda v: max(0, min(255, round((150 - v) * 255 / 120))))                # 진초록 선
    lime = ImageChops.subtract(b.point(lambda v: 255 if v < 150 else max(0, round((230 - v) * 255 / 80))), dark)
    alpha = ImageChops.multiply(ImageChops.add(dark, lime.point(lambda v: round(v * .42))), a)
    solid = Image.new("L", mark.size, 0)
    return Image.merge("RGBA", (solid, solid, solid, alpha))


# ── 웹(홈 화면에 추가·탭 그림) ──
save(place(512, .84, WHITE), "sueo42/img/icon-512.png", True)
save(place(192, .84, WHITE), "sueo42/img/icon-192.png", True)
save(place(180, .80, WHITE), "sueo42/img/apple-touch-icon.png", True)
save(place(512, .62, WHITE), "sueo42/img/icon-maskable-512.png", True)
save(place(256, .92, WHITE), "sueo42/img/logo-mark.png", True)

# ── 안드로이드: 108dp 판. 어떤 모양으로 잘려도 보이는 곳은 가운데 지름 66dp 동그라미 ──
RES = "native/android/app/src/main/res"
mono = one_color(MARK)
for name, k in {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    save(place(round(108 * k), .54), f"{RES}/mipmap-{name}/ic_launcher_foreground.png")
    save(place(round(108 * k), .54, mark=mono), f"{RES}/mipmap-{name}/ic_launcher_mono.png")
# 시작 그림: 288dp 판, 가운데 지름 192dp 동그라미 안
for name, k in {"xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}.items():
    save(place(288 * k, .54), f"{RES}/drawable-{name}/splash_mark.png")

# ── 아이폰: 아이콘은 비친 곳이 없어야 함. 시작 그림은 화면을 꽉 채우는 정사각형 ──
IOS = "native/ios/App/App/Assets.xcassets"
save(place(1024, .76, WHITE), f"{IOS}/AppIcon.appiconset/AppIcon-512@2x.png", True)
save(place(2732, .24, GROUND), f"{IOS}/Splash.imageset/splash.png", True)

# ── 스토어에 올리는 아이콘(구글 512) ──
save(place(512, .76, WHITE), "native/store/icon-512.png", True)
