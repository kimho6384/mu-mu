"""Procedural martial-art VFX sprite generator.

Outputs assets/fx/{jp,sp,cm}_{slash,whirl,slam,wave,domain,seal}.webp (RGBA, black -> transparent).
Geometry contract used by index.html (keep when swapping in AI-generated art):
  slash : 512x512, arc centre at (110,256), outer radius 300px, convex side faces +x
  wave  : 512x256, projectile head at (400,128), faces +x
  whirl/slam/domain/seal : 512x512, circle centre (256,256), radius ~240px
"""
import math
import os
import random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "fx")
os.makedirs(OUT, exist_ok=True)
K = 2  # supersample
rnd = random.Random(7)


def P(v):
    return v * K


class Cv:
    def __init__(self, w=512, h=512):
        self.w, self.h = w, h
        self.layers = []  # (image, blurs)

    def new(self):
        return Image.new("RGB", (self.w * K, self.h * K), (0, 0, 0))


def add(a, b):
    return ImageChops.add(a, b)


def glow(img, radii=((2, 1.0), (7, 0.9), (18, 0.7))):
    out = img.copy()
    for r, wgt in radii:
        b = img.filter(ImageFilter.GaussianBlur(P(r)))
        if wgt != 1.0:
            b = b.point(lambda v: min(255, int(v * wgt)))
        out = add(out, b)
    return out


def scale_col(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def crescent(d, cx, cy, R, thick, span, col, steps=80, rot=0.0):
    outer, inner = [], []
    for i in range(steps + 1):
        t = -span + 2 * span * i / steps
        a = math.radians(t + rot)
        outer.append((P(cx + R * math.cos(a)), P(cy + R * math.sin(a))))
    for i in range(steps, -1, -1):
        t = -span + 2 * span * i / steps
        a = math.radians(t + rot)
        k = math.cos((t / span) * math.pi / 2) ** 0.85
        rr = R - thick * k
        inner.append((P(cx + rr * math.cos(a)), P(cy + rr * math.sin(a))))
    d.polygon(outer + inner, fill=col)


def lightning(d, p0, p1, col, width=3, depth=4, jitter=0.22):
    if depth == 0:
        d.line([(P(p0[0]), P(p0[1])), (P(p1[0]), P(p1[1]))], fill=col, width=max(1, int(P(width))))
        return
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
    L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    nx, ny = -(p1[1] - p0[1]) / (L + 1e-6), (p1[0] - p0[0]) / (L + 1e-6)
    off = rnd.uniform(-1, 1) * L * jitter
    m = (mx + nx * off, my + ny * off)
    lightning(d, p0, m, col, width, depth - 1, jitter)
    lightning(d, m, p1, col, width * 0.9, depth - 1, jitter)


def disc(d, x, y, r, col):
    d.ellipse([P(x - r), P(y - r), P(x + r), P(y + r)], fill=col)


def ring(d, cx, cy, r, w, col):
    d.ellipse([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], outline=col, width=max(1, int(P(w))))


def spiral_arm(d, cx, cy, base, r0, r1, turn, w0, col, fade=0.55):
    n = 90
    for i in range(n):
        t = i / (n - 1)
        r = r0 + (r1 - r0) * t
        a = base + turn * t
        x, y = cx + r * math.cos(a), cy + r * math.sin(a)
        disc(d, x, y, max(1.0, w0 * (1 - 0.85 * t)), scale_col(col, 1 - fade * t))


def finalize(img, name, size=None):
    img = img.resize((img.width // K, img.height // K), Image.LANCZOS)
    arr = np.asarray(img).astype(np.float32)
    m = arr.max(axis=2)
    alpha = np.clip((m - 6) * 1.7, 0, 255)
    rgb = arr / np.maximum(m[..., None], 1) * 255.0
    rgb = np.where(m[..., None] > 6, rgb, 0)
    out = np.dstack([rgb, alpha]).astype(np.uint8)
    im = Image.fromarray(out, "RGBA")
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(OUT, name + ".webp"), "WEBP", quality=88, method=6)
    print("saved", name, im.size)


# ---------------------------------------------------------------- slash
def slash_jp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    crescent(d, 110, 256, 270, 18, 55, (40, 120, 190))
    crescent(d, 110, 256, 290, 30, 58, (90, 200, 255))
    b = c.new(); d2 = ImageDraw.Draw(b)
    crescent(d2, 110, 256, 300, 62, 62, (120, 215, 255))
    crescent(d2, 110, 256, 300, 24, 60, (255, 255, 255))
    out = add(glow(add(a, b)), b)
    finalize(out, "jp_slash")


def slash_sp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for off, rot in ((-78, -6), (0, 0), (78, 6)):
        crescent(d, 110, 256 + off * 0.25, 300, 40, 30, (255, 110, 20), rot=rot + off * 0.18)
        crescent(d, 110, 256 + off * 0.25, 300, 14, 28, (255, 235, 150), rot=rot + off * 0.18)
    for _ in range(40):
        ang = rnd.uniform(-35, 35); rr = rnd.uniform(280, 360)
        disc(d, 110 + rr * math.cos(math.radians(ang)), 256 + rr * math.sin(math.radians(ang)), rnd.uniform(1.5, 3.5), (255, 190, 80))
    finalize(glow(a, ((2, 1), (6, 0.8), (14, 0.6))), "sp_slash")


def slash_cm():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    crescent(d, 90, 256, 330, 120, 62, (70, 0, 55))  # dark smoky underlay
    crescent(d, 110, 256, 300, 70, 62, (200, 10, 35))
    crescent(d, 110, 256, 300, 22, 58, (255, 190, 190))
    for _ in range(9):
        ang = math.radians(rnd.uniform(-55, 55))
        p0 = (110 + 300 * math.cos(ang), 256 + 300 * math.sin(ang))
        p1 = (110 + rnd.uniform(345, 400) * math.cos(ang + 0.1), 256 + rnd.uniform(345, 400) * math.sin(ang + 0.1))
        lightning(d, p0, p1, (255, 60, 70), 2.5, 3)
    finalize(glow(a), "cm_slash")


# ---------------------------------------------------------------- whirl
def whirl(name, arms, col, w0, turn, extra=None):
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for i in range(arms):
        spiral_arm(d, 256, 256, i * 2 * math.pi / arms, 55, 232, turn, w0, col)
        spiral_arm(d, 256, 256, i * 2 * math.pi / arms + 0.18, 70, 222, turn, w0 * 0.45, scale_col(col, 0.55))
    if extra:
        extra(d)
    ring(d, 256, 256, 236, 2, scale_col(col, 0.5))
    finalize(glow(a), name)


def whirl_jp():
    whirl("jp_whirl", 4, (130, 225, 255), 8, 2.1)


def whirl_sp():
    def ex(d):
        for _ in range(70):
            ang = rnd.uniform(0, 6.28); r = rnd.uniform(70, 235)
            disc(d, 256 + r * math.cos(ang), 256 + r * math.sin(ang), rnd.uniform(1.5, 3), (255, 170, 60))
    whirl("sp_whirl", 5, (230, 30, 40), 12, 2.4, ex)


def whirl_cm():
    def ex(d):
        for _ in range(7):
            ang = rnd.uniform(0, 6.28)
            lightning(d, (256 + 70 * math.cos(ang), 256 + 70 * math.sin(ang)), (256 + 235 * math.cos(ang + .3), 256 + 235 * math.sin(ang + .3)), (255, 70, 90), 2.5, 4)
    whirl("cm_whirl", 4, (190, 20, 50), 13, 1.8, ex)


# ---------------------------------------------------------------- slam
def slam_jp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    cols = [(70, 140, 255), (60, 220, 110), (255, 70, 70), (255, 215, 70), (245, 245, 255)]
    for i, col in enumerate(cols):
        a0 = math.radians(-90 + i * 72 - 14); a1 = math.radians(-90 + i * 72 + 14)
        d.polygon([(P(256), P(256)), (P(256 + 235 * math.cos(a0)), P(256 + 235 * math.sin(a0))), (P(256 + 245 * math.cos((a0 + a1) / 2)), P(256 + 245 * math.sin((a0 + a1) / 2))), (P(256 + 235 * math.cos(a1)), P(256 + 235 * math.sin(a1)))], fill=scale_col(col, 0.85))
    pts = [(256 + 190 * math.cos(math.radians(-90 + i * 144)), 256 + 190 * math.sin(math.radians(-90 + i * 144))) for i in range(5)]
    d.line([(P(x), P(y)) for x, y in pts + [pts[0]]], fill=(255, 255, 255), width=P(4))
    ring(d, 256, 256, 236, 5, (190, 230, 255)); ring(d, 256, 256, 120, 4, (255, 245, 200)); disc(d, 256, 256, 38, (255, 255, 255))
    finalize(glow(a), "jp_slam")


def slam_sp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    disc(d, 256, 256, 70, (255, 120, 20))
    for i in range(11):
        ang = i * 2 * math.pi / 11 + rnd.uniform(-.1, .1)
        lightning(d, (256, 256), (256 + 238 * math.cos(ang), 256 + 238 * math.sin(ang)), (255, 130, 25), 5, 5, 0.16)
    for _ in range(60):
        ang = rnd.uniform(0, 6.28); r = rnd.uniform(90, 240)
        disc(d, 256 + r * math.cos(ang), 256 + r * math.sin(ang), rnd.uniform(2, 6), (255, rnd.randint(130, 230), 60))
    ring(d, 256, 256, 235, 4, (230, 80, 20)); disc(d, 256, 256, 30, (255, 245, 190))
    finalize(glow(a), "sp_slam")


def slam_cm():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    ring(d, 256, 256, 150, 40, (90, 0, 25)); ring(d, 256, 256, 215, 14, (160, 10, 40))
    for i in range(9):
        ang = i * 2 * math.pi / 9 + rnd.uniform(-.15, .15)
        lightning(d, (256, 256), (256 + 245 * math.cos(ang), 256 + 245 * math.sin(ang)), (255, 55, 75), 4.5, 5, 0.2)
    for _ in range(50):
        ang = rnd.uniform(0, 6.28); r = rnd.uniform(60, 240)
        disc(d, 256 + r * math.cos(ang), 256 + r * math.sin(ang), rnd.uniform(1.5, 4), (255, 215, 90))
    disc(d, 256, 256, 44, (255, 200, 200)); disc(d, 256, 256, 22, (255, 255, 255))
    finalize(glow(a), "cm_slam")


# ---------------------------------------------------------------- wave
def wave_jp():
    c = Cv(512, 256); a = c.new(); d = ImageDraw.Draw(a)
    d.polygon([(P(60), P(128)), (P(335), P(98)), (P(335), P(158))], fill=(70, 160, 220))
    d.polygon([(P(150), P(128)), (P(335), P(112)), (P(335), P(144))], fill=(235, 250, 255))
    cx, cy, r = 400, 128, 62
    disc(d, cx, cy, r, (130, 225, 255)); disc(d, cx, cy - r / 2, r / 2, (255, 255, 255))
    d.pieslice([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], 90, 270, fill=(20, 60, 90))
    disc(d, cx, cy + r / 2, r / 2, (20, 60, 90)); disc(d, cx, cy - r / 2, r / 2, (255, 255, 255))
    disc(d, cx, cy - r / 2, r / 8, (20, 60, 90)); disc(d, cx, cy + r / 2, r / 8, (255, 255, 255))
    ring(d, cx, cy, r, 4, (210, 245, 255))
    finalize(glow(a), "jp_wave", (512, 256))


def wave_sp():
    c = Cv(512, 256); a = c.new(); d = ImageDraw.Draw(a)
    for _ in range(14):
        disc(d, rnd.uniform(60, 330), 128 + rnd.uniform(-45, 45), rnd.uniform(18, 40), (60, 15, 90))
    for dy, col in ((-42, (110, 255, 90)), (0, (190, 80, 255)), (42, (110, 255, 90))):
        x0 = 120 + abs(dy) * 0.5
        d.polygon([(P(x0), P(128 + dy - 4)), (P(440), P(128 + dy)), (P(x0), P(128 + dy + 4))], fill=col)
        d.line([(P(x0 - 60), P(128 + dy)), (P(x0), P(128 + dy))], fill=scale_col(col, 0.4), width=P(2))
        disc(d, 440, 128 + dy, 5, (255, 255, 255))
    out = glow(a)
    finalize(out, "sp_wave", (512, 256))


def wave_cm():
    c = Cv(512, 256); a = c.new(); d = ImageDraw.Draw(a)
    d.polygon([(P(0), P(128)), (P(300), P(40)), (P(300), P(216))], fill=(90, 0, 35))
    crescent(d, 250, 128, 135, 70, 78, (200, 10, 35))
    crescent(d, 250, 128, 135, 20, 74, (255, 215, 215))
    for _ in range(10):
        ang = math.radians(rnd.uniform(-75, 75))
        p0 = (250 + 135 * math.cos(ang), 128 + 135 * math.sin(ang))
        p1 = (250 + rnd.uniform(165, 195) * math.cos(ang + .12), 128 + rnd.uniform(165, 195) * math.sin(ang + .12))
        lightning(d, p0, p1, (255, 90, 80), 2.2, 3)
    finalize(glow(a), "cm_wave", (512, 256))


# ---------------------------------------------------------------- domain
def sword(d, cx, cy, ang, ln, w, col):
    ux, uy = math.cos(ang), math.sin(ang)  # points toward centre
    nx, ny = -uy, ux
    tip = (cx + ux * ln, cy + uy * ln)
    b1 = (cx + nx * w, cy + ny * w); b2 = (cx - nx * w, cy - ny * w)
    d.polygon([(P(tip[0]), P(tip[1])), (P(b1[0]), P(b1[1])), (P(cx - ux * 6), P(cy - uy * 6)), (P(b2[0]), P(b2[1]))], fill=col)


def domain_jp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for r, n, ln in ((215, 28, 46), (160, 20, 38), (105, 13, 30)):
        ring(d, 256, 256, r, 1.5, (60, 130, 190))
        for i in range(n):
            ang = i * 2 * math.pi / n
            sword(d, 256 + r * math.cos(ang), 256 + r * math.sin(ang), ang + math.pi, ln, 5, (170, 235, 255))
    ring(d, 256, 256, 238, 3, (200, 240, 255)); disc(d, 256, 256, 14, (255, 255, 255))
    finalize(glow(a), "jp_domain")


def domain_sp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for _ in range(40):
        ang = rnd.uniform(0, 6.28); r = rnd.uniform(40, 220)
        disc(d, 256 + r * math.cos(ang), 256 + r * math.sin(ang), rnd.uniform(18, 38), (90, 8, 20))
    for i in range(30):
        ang = i * 2 * math.pi / 30
        sword(d, 256 + 232 * math.cos(ang), 256 + 232 * math.sin(ang), ang + math.pi, 58 + (i % 2) * 22, 11, (255, 120, 30))
    for i in range(3):
        spiral_arm(d, 256, 256, i * 2.09, 30, 200, -3.0, 7, (230, 40, 30))
    ring(d, 256, 256, 238, 4, (255, 150, 50))
    finalize(glow(a), "sp_domain")


def skull(d, x, y, s, col):
    disc(d, x, y, s, col)
    d.rectangle([P(x - s * .55), P(y + s * .6), P(x + s * .55), P(y + s * 1.25)], fill=col)
    disc(d, x - s * .38, y, s * .26, (0, 0, 0)); disc(d, x + s * .38, y, s * .26, (0, 0, 0))
    d.polygon([(P(x), P(y + s * .2)), (P(x - s * .12), P(y + s * .5)), (P(x + s * .12), P(y + s * .5))], fill=(0, 0, 0))


def domain_cm():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for i in range(4):
        spiral_arm(d, 256, 256, i * 1.57, 40, 215, 3.4, 16, (170, 25, 120))
        spiral_arm(d, 256, 256, i * 1.57 + .25, 50, 205, 3.4, 7, (255, 90, 90))
    for i in range(8):
        ang = i * math.pi / 4
        skull(d, 256 + 190 * math.cos(ang), 256 + 190 * math.sin(ang), 17, (225, 190, 255))
    ring(d, 256, 256, 238, 4, (255, 200, 90)); ring(d, 256, 256, 150, 2, (200, 60, 110))
    finalize(glow(a), "cm_domain")


# ---------------------------------------------------------------- seal
def star(d, cx, cy, r, n, step, col, w):
    pts = [(cx + r * math.cos(2 * math.pi * i * step / n - math.pi / 2), cy + r * math.sin(2 * math.pi * i * step / n - math.pi / 2)) for i in range(n)]
    d.line([(P(x), P(y)) for x, y in pts + [pts[0]]], fill=col, width=P(w))


def ticks(d, r, n, ln, col, w=2):
    for i in range(n):
        a = 2 * math.pi * i / n
        d.line([(P(256 + r * math.cos(a)), P(256 + r * math.sin(a))), (P(256 + (r - ln) * math.cos(a)), P(256 + (r - ln) * math.sin(a)))], fill=col, width=P(w))


def seal_sp():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    for i in range(8):
        ang = i * math.pi / 4
        sword(d, 256 + 240 * math.cos(ang), 256 + 240 * math.sin(ang), ang + math.pi, 40, 14, (255, 130, 30))
    ring(d, 256, 256, 205, 4, (255, 140, 40)); ring(d, 256, 256, 170, 2, (220, 90, 30)); ticks(d, 205, 48, 14, (255, 170, 60))
    star(d, 256, 256, 160, 6, 2, (255, 190, 80), 3)
    disc(d, 256, 256, 52, (255, 120, 30)); disc(d, 232, 244, 8, (0, 0, 0)); disc(d, 280, 244, 8, (0, 0, 0))
    d.polygon([(P(256), P(266)), (P(244), P(286)), (P(268), P(286))], fill=(0, 0, 0))
    finalize(glow(a), "sp_seal")


def seal_cm():
    c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
    ring(d, 256, 256, 236, 5, (255, 200, 90)); ring(d, 256, 256, 206, 3, (200, 30, 70)); ticks(d, 206, 72, 16, (255, 120, 120))
    star(d, 256, 256, 200, 9, 4, (230, 40, 70), 3); star(d, 256, 256, 150, 9, 2, (255, 200, 90), 2)
    for i in range(9):
        a0 = 2 * math.pi * i / 9
        skull(d, 256 + 120 * math.cos(a0), 256 + 120 * math.sin(a0), 10, (255, 190, 190))
    ring(d, 256, 256, 70, 3, (255, 90, 90)); disc(d, 256, 256, 26, (255, 230, 230))
    finalize(glow(a), "cm_seal")


def seal_jp_from_ai():
    import glob
    src = glob.glob("/home/antigravity/.gemini/jetski/brain/**/jp_seal_*.jpg", recursive=True)
    if not src:
        return False
    im = Image.open(src[0]).convert("RGB").resize((512 * K, 512 * K), Image.LANCZOS)
    finalize(im, "jp_seal")
    return True


if __name__ == "__main__":
    slash_jp(); slash_sp(); slash_cm()
    whirl_jp(); whirl_sp(); whirl_cm()
    slam_jp(); slam_sp(); slam_cm()
    wave_jp(); wave_sp(); wave_cm()
    domain_jp(); domain_sp(); domain_cm()
    seal_sp(); seal_cm()
    if not seal_jp_from_ai():
        c = Cv(); a = c.new(); d = ImageDraw.Draw(a)
        ring(d, 256, 256, 236, 4, (210, 245, 255)); star(d, 256, 256, 200, 8, 3, (255, 220, 120), 3); finalize(glow(a), "jp_seal")
