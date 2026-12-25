"""Generates the demo pictures used by seed.js (needs: pip install pillow).
Output: seed-images/avatars/*.jpg and seed-images/posts/*.jpg
You can also just drop your OWN .jpg/.png/.webp photos into those folders - seed.js uses whatever is there."""
import math, os, random
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
W, H = 960, 640

def lerp(a, b, t): return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))
def shade(c, f): return tuple(max(0, min(255, int(v * f))) for v in c)

def vgrad(w, h, top, bot):
    im = Image.new('RGB', (w, h)); d = ImageDraw.Draw(im)
    for y in range(h): d.line([(0, y), (w, y)], fill=lerp(top, bot, y / (h - 1)))
    return im

def glow(im, x, y, r, color, blur=None):
    mask = Image.new('L', im.size, 0)
    ImageDraw.Draw(mask).ellipse([x - r, y - r, x + r, y + r], fill=255)
    im.paste(Image.new('RGB', im.size, color), (0, 0), mask.filter(ImageFilter.GaussianBlur(blur or r * 0.5)))

def stars(d, rng, n, ymax):
    for _ in range(n):
        x, y, s = rng.randint(0, W), rng.randint(0, ymax), rng.choice([1, 1, 2, 3])
        d.ellipse([x, y, x + s, y + s], fill=(255, 255, 255))

def ridge(rng, base, amp, sharp=False, terms=4):
    ph = [rng.uniform(0, 6.28) for _ in range(terms)]
    fr = [rng.uniform(.8, 1.6) * (i + 1) * 1.3 for i in range(terms)]
    pts = []
    for x in range(0, W + 8, 8):
        v = sum(math.sin(x / W * fr[i] * math.pi + ph[i]) * amp / (i + 1) for i in range(terms))
        pts.append((x, base - abs(v) if sharp else base + v))
    return pts + [(W, H), (0, H)]

PAL = [
    dict(top=(34, 40, 92), bot=(255, 150, 100), sun=(255, 230, 170), m=[(120, 90, 150), (80, 60, 110), (45, 35, 75)]),
    dict(top=(20, 90, 140), bot=(250, 210, 160), sun=(255, 250, 220), m=[(100, 150, 170), (60, 110, 130), (30, 70, 90)]),
    dict(top=(180, 70, 110), bot=(255, 190, 120), sun=(255, 240, 200), m=[(150, 80, 120), (100, 50, 90), (55, 30, 60)]),
    dict(top=(60, 120, 200), bot=(190, 225, 250), sun=(255, 255, 240), m=[(130, 170, 200), (80, 130, 160), (40, 90, 110)]),
    dict(top=(15, 60, 70), bot=(240, 170, 110), sun=(255, 225, 170), m=[(60, 110, 100), (35, 80, 75), (15, 50, 50)]),
]

def sky(p, rng):
    im = vgrad(W, H, p['top'], p['bot'])
    sx, sy = rng.randint(180, W - 180), rng.randint(190, 300)
    glow(im, sx, sy, 150, p['sun'], 70); ImageDraw.Draw(im).ellipse([sx - 45, sy - 45, sx + 45, sy + 45], fill=p['sun'])
    return im

def mountains(rng, p):
    im = sky(p, rng); d = ImageDraw.Draw(im)
    for i, c in enumerate(p['m']): d.polygon(ridge(rng, 330 + i * 80, 120 - i * 15, True), fill=c)
    return im

def ocean(rng, p):
    im = sky(p, rng); d = ImageDraw.Draw(im); hz = 380
    d.rectangle([0, hz, W, H], fill=0)
    sea = vgrad(W, H - hz, shade(p['bot'], .7), shade(p['top'], .6)); im.paste(sea, (0, hz))
    d = ImageDraw.Draw(im)
    for _ in range(90):
        y = rng.randint(hz + 6, H - 4); x = rng.randint(0, W); l = rng.randint(30, 140) * (y - hz) / 150 + 20
        d.line([(x, y), (x + l, y)], fill=lerp(p['sun'], p['bot'], .4), width=2 if y > 480 else 1)
    return im

def city(rng, p):
    im = vgrad(W, H, (8, 10, 32), lerp((60, 40, 110), p['bot'], .35)); d = ImageDraw.Draw(im)
    stars(d, rng, 120, 300); glow(im, rng.randint(150, 800), 140, 70, (255, 250, 220), 30); d = ImageDraw.Draw(im)
    for layer, col, hmax in ((0, (24, 24, 56), 330), (1, (14, 14, 34), 420)):
        x = -20
        while x < W:
            w = rng.randint(45, 95); h = rng.randint(120, hmax); top = H - h
            d.rectangle([x, top, x + w, H], fill=col)
            for wy in range(top + 14, H - 10, 22):
                for wx in range(x + 8, x + w - 10, 16):
                    if rng.random() < (.35 if layer else .2): d.rectangle([wx, wy, wx + 7, wy + 11], fill=rng.choice([(255, 214, 120), (255, 238, 180), (140, 200, 255)]))
            x += w + rng.randint(2, 10)
    return im

def forest(rng, p):
    im = sky(p, rng); d = ImageDraw.Draw(im)
    d.polygon(ridge(rng, 400, 40), fill=shade(p['m'][0], 1.0))
    for row in range(4):
        col = shade((30, 110, 80), .85 ** row * (1.1 - row * .1)); y0 = 360 + row * 70; x = -30
        while x < W + 30:
            h = rng.randint(120, 190) - row * 10; w = h // 3
            for k in range(3):
                d.polygon([(x, y0 + 40 - k * h // 4 - h // 2 + h // 2), (x - w + k * 6, y0 + 40 + h // 4 - k * h // 4), (x + w - k * 6, y0 + 40 + h // 4 - k * h // 4)], fill=col)
            x += rng.randint(38, 70)
        d.rectangle([0, min(y0 + 90, H - 1), W, H], fill=col)
    return im

def dunes(rng, p):
    im = sky(dict(p, top=(90, 140, 200), bot=(255, 214, 160)), rng); d = ImageDraw.Draw(im)
    for i, c in enumerate([(236, 178, 110), (214, 146, 84), (180, 110, 64), (132, 78, 48)]): d.polygon(ridge(rng, 340 + i * 75, 55, False, 3), fill=c)
    return im

def aurora(rng, p):
    im = vgrad(W, H, (4, 8, 28), (14, 44, 66)); d = ImageDraw.Draw(im); stars(d, rng, 200, 420)
    for col in rng.sample([(60, 255, 160), (90, 200, 255), (180, 110, 255), (120, 255, 200)], 3):
        mask = Image.new('L', (W, H), 0); md = ImageDraw.Draw(mask); ph, fr = rng.uniform(0, 6), rng.uniform(1.2, 2.4); y0 = rng.randint(120, 240)
        for x in range(0, W, 6): md.line([(x, y0 + math.sin(x / W * fr * math.pi + ph) * 60), (x, y0 + 150 + math.sin(x / W * fr * math.pi + ph) * 60)], fill=170, width=7)
        im.paste(Image.new('RGB', (W, H), col), (0, 0), mask.filter(ImageFilter.GaussianBlur(22)))
    d = ImageDraw.Draw(im); d.polygon(ridge(rng, 500, 80, True), fill=(8, 12, 22))
    return im

def abstract(rng, p):
    cols = rng.choice([[(255, 94, 98), (255, 195, 113), (255, 143, 177)], [(45, 212, 191), (56, 189, 248), (129, 140, 248)], [(250, 204, 21), (251, 113, 133), (167, 139, 250)], [(34, 197, 94), (20, 184, 166), (250, 204, 21)]])
    im = vgrad(W, H, shade(cols[0], .5), shade(cols[1], .5)); layer = Image.new('RGB', (W, H)); layer.paste(im)
    d = ImageDraw.Draw(layer)
    for _ in range(9):
        r = rng.randint(110, 240); x, y = rng.randint(0, W), rng.randint(0, H); d.ellipse([x - r, y - r, x + r, y + r], fill=rng.choice(cols))
    return layer.filter(ImageFilter.GaussianBlur(55))

def meadow(rng, p):
    im = sky(dict(p, top=(90, 160, 230), bot=(230, 245, 255)), rng); d = ImageDraw.Draw(im)
    for i, c in enumerate([(120, 190, 110), (80, 160, 90), (50, 130, 70)]):
        d.polygon(ridge(rng, 360 + i * 90, 40, False, 3), fill=c)
    for _ in range(260):
        x, y = rng.randint(0, W), rng.randint(430, H - 6); s = 3 + (y - 430) // 40
        d.ellipse([x, y, x + s, y + s], fill=rng.choice([(255, 255, 255), (255, 220, 90), (255, 130, 170), (190, 140, 255)]))
    return im

SCENES = [mountains, ocean, city, forest, dunes, aurora, abstract, meadow]

SKIN = [(255, 219, 186), (241, 194, 150), (224, 172, 125), (198, 134, 92), (141, 85, 54), (104, 64, 40)]
HAIR = [(30, 24, 22), (70, 45, 30), (120, 80, 45), (200, 160, 90), (160, 60, 40), (90, 90, 100), (20, 20, 30)]
SHIRT = [(15, 118, 110), (225, 29, 72), (59, 130, 246), (234, 179, 8), (147, 51, 234), (249, 115, 22), (31, 41, 55)]
BG = [((255, 154, 158), (250, 208, 196)), ((161, 196, 253), (194, 233, 251)), ((132, 250, 176), (143, 211, 244)), ((246, 211, 101), (253, 160, 133)), ((224, 195, 252), (142, 197, 252)), ((255, 236, 210), (252, 182, 159))]

def avatar(i):
    rng = random.Random(1000 + i); S = 1024; cx = S // 2
    im = vgrad(S, S, *rng.choice(BG)); d = ImageDraw.Draw(im)
    skin, hair, shirt, style = rng.choice(SKIN), rng.choice(HAIR), rng.choice(SHIRT), rng.choice(['short', 'long', 'bun', 'bald', 'cap', 'short'])
    if style == 'long': d.rounded_rectangle([cx - 250, 330, cx + 250, 820], radius=200, fill=hair)
    d.ellipse([cx - 380, 740, cx + 380, 1320], fill=shirt)
    d.rectangle([cx - 70, 620, cx + 70, 790], fill=shade(skin, .88))
    d.ellipse([cx - 235, 500, cx - 185, 590], fill=shade(skin, .95)); d.ellipse([cx + 185, 500, cx + 235, 590], fill=shade(skin, .95))
    d.ellipse([cx - 210, 330, cx + 210, 760], fill=skin)
    if style in ('short', 'long', 'bun'): d.pieslice([cx - 228, 290, cx + 228, 660], 180, 360, fill=hair)
    if style == 'bun': d.ellipse([cx - 85, 190, cx + 85, 350], fill=hair)
    if style == 'cap':
        c = rng.choice(SHIRT); d.pieslice([cx - 228, 280, cx + 228, 660], 180, 360, fill=c); d.rounded_rectangle([cx - 20, 450, cx + 300, 490], radius=20, fill=shade(c, .8))
    for dx in (-85, 85):
        d.ellipse([cx + dx - 20, 525, cx + dx + 20, 565], fill=(30, 30, 40))
        d.line([(cx + dx - 35, 490), (cx + dx + 35, 485 if dx < 0 else 495)], fill=shade(hair, .9), width=10)
    if rng.random() < .35:
        for dx in (-85, 85): d.ellipse([cx + dx - 52, 495, cx + dx + 52, 595], outline=(40, 40, 50), width=9)
        d.line([(cx - 33, 540), (cx + 33, 540)], fill=(40, 40, 50), width=8)
    d.arc([cx - 80, 590, cx + 80, 700], 20, 160, fill=(130, 55, 60), width=14)
    return im.resize((512, 512), Image.LANCZOS)

def hires(im):
    # scenes are composed at 960x640; save them at 2x with smooth resampling and a touch of sharpening so they stay crisp on wide and retina screens
    return im.resize((W * 2, H * 2), Image.LANCZOS).filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))

if __name__ == '__main__':
    os.makedirs(f'{HERE}/seed-images/avatars', exist_ok=True); os.makedirs(f'{HERE}/seed-images/posts', exist_ok=True)
    for i in range(30): avatar(i).save(f'{HERE}/seed-images/avatars/avatar_{i + 1:02d}.jpg', quality=94, subsampling=0, optimize=True)
    for i in range(32):
        rng = random.Random(i * 77 + 5)
        hires(SCENES[i % 8](rng, rng.choice(PAL))).save(f'{HERE}/seed-images/posts/post_{i + 1:02d}.jpg', quality=92, subsampling=0, optimize=True)
    print('done')
