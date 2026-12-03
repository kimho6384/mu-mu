"""High-detail supersampled wuxia skill shortcut icons & 18 상승 무공 V-skill domain/icon generator."""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter, ImageChops

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "assets", "sprites")
os.makedirs(OUT, exist_ok=True)
K = 2
rnd = random.Random(42)


def P(v):
    return int(round(v * K))


def new_cv(w=512, h=512):
    return Image.new("RGB", (w * K, h * K), (0, 0, 0))


def add(a, b):
    return ImageChops.add(a, b)


def glow(img, radii=((2, 1.0), (7, 0.85), (18, 0.65))):
    out = img.copy()
    for r, wgt in radii:
        b = img.filter(ImageFilter.GaussianBlur(r * K))
        if wgt != 1.0:
            b = b.point(lambda v: min(255, int(v * wgt)))
        out = add(out, b)
    return out


def scale_col(c, f):
    return tuple(max(0, min(255, int(v * f))) for v in c)


def to_rgba_black_trans(img, size=None):
    img = img.resize((img.width // K, img.height // K), Image.LANCZOS)
    px = img.convert("RGBA")
    data = px.getdata()
    out = []
    for r, g, b, _ in data:
        m = max(r, g, b)
        if m <= 6:
            out.append((0, 0, 0, 0))
        else:
            a = min(255, int((m - 6) * 1.75))
            f = 255.0 / m
            out.append((min(255, int(r * f)), min(255, int(g * f)), min(255, int(b * f)), a))
    px.putdata(out)
    if size:
        px = px.resize(size, Image.LANCZOS)
    return px


def ring(d, cx, cy, r, w, col):
    d.ellipse([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], outline=col, width=max(1, P(w)))


def disc(d, x, y, r, col):
    d.ellipse([P(x - r), P(y - r), P(x + r), P(y + r)], fill=col)


def crescent(d, cx, cy, R, thick, span, col, steps=72, rot=0.0):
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
        d.line([(P(p0[0]), P(p0[1])), (P(p1[0]), P(p1[1]))], fill=col, width=max(1, P(width)))
        return
    mx, my = (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2
    L = math.hypot(p1[0] - p0[0], p1[1] - p0[1])
    nx, ny = -(p1[1] - p0[1]) / (L + 1e-6), (p1[0] - p0[0]) / (L + 1e-6)
    off = rnd.uniform(-1, 1) * L * jitter
    m = (mx + nx * off, my + ny * off)
    lightning(d, p0, m, col, width, depth - 1, jitter)
    lightning(d, m, p1, col, width * 0.9, depth - 1, jitter)


def draw_sword(d, cx, cy, length, ang, col_blade, col_hilt=(220, 180, 90)):
    ca, sa = math.cos(ang), math.sin(ang)
    nx, ny = -sa, ca
    tip = (cx + ca * length * 0.62, cy + sa * length * 0.62)
    base = (cx - ca * length * 0.28, cy - sa * length * 0.28)
    pommel = (cx - ca * length * 0.45, cy - sa * length * 0.45)
    bw = length * 0.055
    pts = [
        (P(tip[0]), P(tip[1])),
        (P(cx + ca * length * 0.45 + nx * bw), P(cy + sa * length * 0.45 + ny * bw)),
        (P(base[0] + nx * bw), P(base[1] + ny * bw)),
        (P(base[0] - nx * bw), P(base[1] - ny * bw)),
        (P(cx + ca * length * 0.45 - nx * bw), P(cy + sa * length * 0.45 - ny * bw)),
    ]
    d.polygon(pts, fill=col_blade)
    gw = length * 0.14
    d.line([(P(base[0] + nx * gw), P(base[1] + ny * gw)), (P(base[0] - nx * gw), P(base[1] - ny * gw))], fill=col_hilt, width=P(4))
    d.line([(P(base[0]), P(base[1])), (P(pommel[0]), P(pommel[1]))], fill=col_hilt, width=P(4))


def draw_petal(d, cx, cy, r, ang, col):
    ca, sa = math.cos(ang), math.sin(ang)
    nx, ny = -sa, ca
    pts = [
        (P(cx - ca * r * 0.6), P(cy - sa * r * 0.6)),
        (P(cx + nx * r * 0.48), P(cy + ny * r * 0.48)),
        (P(cx + ca * r), P(cy + sa * r)),
        (P(cx - nx * r * 0.48), P(cy - ny * r * 0.48)),
    ]
    d.polygon(pts, fill=col)


def draw_rune_circle(d, cx, cy, r, col, count=12, rot=0.0):
    ring(d, cx, cy, r, 3, col)
    ring(d, cx, cy, r * 0.88, 2, scale_col(col, 0.7))
    for i in range(count):
        a = rot + (math.pi * 2 * i) / count
        x1, y1 = cx + r * 0.88 * math.cos(a), cy + r * 0.88 * math.sin(a)
        x2, y2 = cx + r * math.cos(a), cy + r * math.sin(a)
        d.line([(P(x1), P(y1)), (P(x2), P(y2))], fill=col, width=P(3))
        if i % 2 == 0:
            disc(d, (x1 + x2) / 2, (y1 + y2) / 2, 4, (255, 255, 255))


def draw_taiji(d, cx, cy, r, c1, c2):
    d.ellipse([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], fill=c1)
    d.pieslice([P(cx - r), P(cy - r), P(cx + r), P(cy + r)], 90, 270, fill=c2)
    disc(d, cx, cy - r * 0.5, r * 0.5, c1)
    disc(d, cx, cy + r * 0.5, r * 0.5, c2)
    disc(d, cx, cy - r * 0.5, r * 0.16, c2)
    disc(d, cx, cy + r * 0.5, r * 0.16, c1)


def draw_icon_frame(d, col):
    ring(d, 128, 128, 114, 4, scale_col(col, 0.85))
    ring(d, 128, 128, 104, 2, (240, 210, 130))


# ---------------- 1. Skill Shortcut Icons (128x128) ----------------
def gen_shortcut_icons():
    # Q: convert generated jpg
    q_src = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/5a984b02-0be5-4a89-a3e3-3ec28ac3429b/skill_q_single_1796307935954.jpg"
    if os.path.exists(q_src):
        q_im = Image.open(q_src).convert("RGBA").resize((128, 128), Image.LANCZOS)
        q_im.save(os.path.join(OUT, "skill_q.webp"), "WEBP", quality=90, method=6)
        print("saved skill_q.webp")

    # E: close frontal crimson-amber cleave
    c = new_cv(256, 256)
    d = ImageDraw.Draw(c)
    crescent(d, 110, 138, 92, 34, 62, (255, 110, 40), rot=-20)
    crescent(d, 114, 136, 94, 16, 56, (255, 225, 140), rot=-20)
    draw_sword(d, 108, 146, 135, -0.55, (255, 240, 200))
    for _ in range(18):
        a = rnd.uniform(-1.1, 0.4)
        rr = rnd.uniform(60, 105)
        disc(d, 110 + math.cos(a) * rr, 138 + math.sin(a) * rr, rnd.uniform(2, 4), (255, 200, 100))
    g = glow(c, ((2, 1.0), (6, 0.8)))
    draw_icon_frame(ImageDraw.Draw(g), (255, 130, 50))
    g.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, "skill_e.webp"), "WEBP", quality=90, method=6)
    print("saved skill_e.webp")

    # F: 3 flying spirit swords (어검술)
    c = new_cv(256, 256)
    d = ImageDraw.Draw(c)
    for off_y, off_x, sc in [(-38, -10, 0.85), (0, 10, 1.0), (38, -10, 0.85)]:
        draw_sword(d, 128 + off_x, 128 + off_y, 115 * sc, -0.35, (140, 235, 255))
        d.line([(P(50), P(148 + off_y)), (P(190 + off_x), P(108 + off_y))], fill=(90, 200, 255), width=P(5))
    g = glow(c, ((2, 1.0), (6, 0.85)))
    draw_icon_frame(ImageDraw.Draw(g), (100, 210, 255))
    g.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, "skill_f.webp"), "WEBP", quality=90, method=6)
    print("saved skill_f.webp")

    # V: grand ultimate array
    c = new_cv(256, 256)
    d = ImageDraw.Draw(c)
    draw_rune_circle(d, 128, 128, 90, (255, 190, 70), count=12)
    draw_rune_circle(d, 128, 128, 56, (255, 90, 90), count=8, rot=0.4)
    for i in range(6):
        a = i * math.pi / 3
        draw_sword(d, 128 + math.cos(a) * 52, 128 + math.sin(a) * 52, 65, a + math.pi / 2, (255, 240, 190))
    disc(d, 128, 128, 18, (255, 255, 220))
    g = glow(c, ((2, 1.0), (7, 0.9)))
    draw_icon_frame(ImageDraw.Draw(g), (255, 180, 60))
    g.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, "skill_v.webp"), "WEBP", quality=90, method=6)
    print("saved skill_v.webp")

    # Dash: lightness wind-step
    c = new_cv(256, 256)
    d = ImageDraw.Draw(c)
    for y_off, col in [(-32, (100, 220, 255)), (0, (190, 245, 255)), (32, (80, 180, 240))]:
        crescent(d, 118, 128 + y_off, 78, 14, 48, col, rot=-15)
    for i in range(14):
        x = 55 + i * 11
        y = 148 - i * 4 + math.sin(i) * 8
        disc(d, x, y, 3, (200, 250, 255))
    g = glow(c, ((2, 1.0), (6, 0.8)))
    draw_icon_frame(ImageDraw.Draw(g), (110, 225, 255))
    g.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, "skill_dash.webp"), "WEBP", quality=90, method=6)
    print("saved skill_dash.webp")


# ---------------- 2. 18 상승 무공 고유 대 광역기(V) + 아이콘 ----------------
SPECS = [
    # Jeongpa Swords
    ("jp_s_3", (255, 107, 157), (220, 120, 255), "MAEHWA"),
    ("jp_s_4", (165, 243, 252), (255, 245, 200), "TAEGEUK"),
    ("jp_s_5", (253, 224, 71), (120, 220, 255), "MANGUM"),
    # Jeongpa Blades
    ("jp_b_3", (56, 189, 248), (180, 240, 255), "DRAGON"),
    ("jp_b_4", (234, 179, 8), (255, 230, 130), "VAJRA"),
    ("jp_b_5", (253, 224, 71), (255, 160, 40), "HEAVEN"),
    # Sapa Swords
    ("sp_s_3", (192, 132, 252), (160, 230, 255), "YINFROST"),
    ("sp_s_4", (244, 63, 94), (170, 20, 50), "BLOODVORTEX"),
    ("sp_s_5", (52, 211, 153), (180, 80, 255), "VENOM"),
    # Sapa Blades
    ("sp_b_3", (239, 68, 68), (255, 130, 60), "BLOODSTORM"),
    ("sp_b_4", (249, 115, 22), (255, 60, 40), "ASURA"),
    ("sp_b_5", (251, 191, 36), (220, 40, 40), "OVERLORD"),
    # Cheonma Swords
    ("cm_s_3", (255, 77, 77), (180, 20, 40), "DEMONDESCEND"),
    ("cm_s_4", (192, 132, 252), (255, 60, 100), "ABYSSVORTEX"),
    ("cm_s_5", (253, 224, 71), (255, 50, 50), "APOCALYPSE"),
    # Cheonma Blades
    ("cm_b_3", (220, 38, 38), (130, 15, 30), "BLOODSEA"),
    ("cm_b_4", (192, 132, 252), (110, 200, 255), "BLACKTHUNDER"),
    ("cm_b_5", (253, 224, 71), (255, 40, 60), "DEMONKING"),
]


def gen_high_martial(mid, c1, c2, motif):
    cv = new_cv(512, 512)
    d = ImageDraw.Draw(cv)
    cx, cy = 256, 256

    draw_rune_circle(d, cx, cy, 228, c1, count=16)
    draw_rune_circle(d, cx, cy, 165, c2, count=8, rot=0.25)

    if motif == "MAEHWA":
        for i in range(18):
            a = i * math.pi * 2 / 18
            rr = 95 + (i % 3) * 45
            draw_petal(d, cx + math.cos(a) * rr, cy + math.sin(a) * rr, 26, a + 0.6, c1 if i % 2 == 0 else c2)
        for i in range(5):
            a = i * math.pi * 2 / 5
            draw_petal(d, cx + math.cos(a) * 45, cy + math.sin(a) * 45, 32, a, (255, 220, 240))
    elif motif == "TAEGEUK":
        draw_taiji(d, cx, cy, 92, c1, c2)
        for i in range(8):
            a = i * math.pi / 4
            for k in range(3):
                r = 122 + k * 14
                x1, y1 = cx + math.cos(a - 0.12) * r, cy + math.sin(a - 0.12) * r
                x2, y2 = cx + math.cos(a + 0.12) * r, cy + math.sin(a + 0.12) * r
                d.line([(P(x1), P(y1)), (P(x2), P(y2))], fill=(255, 255, 255), width=P(4))
    elif motif == "MANGUM":
        for i in range(12):
            a = i * math.pi * 2 / 12
            draw_sword(d, cx + math.cos(a) * 125, cy + math.sin(a) * 125, 110, a + math.pi, c1 if i % 2 == 0 else c2)
        disc(d, cx, cy, 24, (255, 255, 230))
    elif motif in ("DRAGON", "BLOODSEA"):
        for s in range(3):
            base = s * math.pi * 2 / 3
            for i in range(60):
                t = i / 59
                r = 40 + 170 * t
                a = base + 3.6 * t
                disc(d, cx + math.cos(a) * r, cy + math.sin(a) * r, 14 * (1 - 0.6 * t), c1 if s % 2 == 0 else c2)
    elif motif in ("VAJRA", "HEAVEN", "OVERLORD", "DEMONKING"):
        for i in range(8):
            a = i * math.pi / 4
            crescent(d, cx, cy, 195, 28, 20, c1, rot=math.degrees(a))
            draw_sword(d, cx + math.cos(a) * 105, cy + math.sin(a) * 105, 95, a, c2)
        disc(d, cx, cy, 32, (255, 250, 210))
    elif motif in ("YINFROST", "BLACKTHUNDER"):
        for i in range(10):
            a = i * math.pi * 2 / 10
            lightning(d, (cx, cy), (cx + math.cos(a) * 215, cy + math.sin(a) * 215), c1 if i % 2 == 0 else c2, width=4, depth=4)
        ring(d, cx, cy, 115, 5, (230, 245, 255))
    elif motif == "VENOM":
        for i in range(12):
            a = i * math.pi * 2 / 12
            rr = 115 + (i % 2) * 45
            disc(d, cx + math.cos(a) * rr, cy + math.sin(a) * rr, 18, c1)
            disc(d, cx + math.cos(a + 0.2) * (rr - 25), cy + math.sin(a + 0.2) * (rr - 25), 10, c2)
        for i in range(6):
            a = i * math.pi / 3
            crescent(d, cx, cy, 150, 22, 24, (140, 255, 190), rot=math.degrees(a))
    else:
        for i in range(8):
            a = i * math.pi / 4
            crescent(d, cx, cy, 180, 26, 30, c1 if i % 2 == 0 else c2, rot=math.degrees(a))
        for i in range(4):
            a = i * math.pi / 2 + 0.35
            lightning(d, (cx, cy), (cx + math.cos(a) * 195, cy + math.sin(a) * 195), c2, width=3, depth=3)

    g = glow(cv, ((2, 1.0), (8, 0.9), (20, 0.65)))
    dom = to_rgba_black_trans(g, (512, 512))
    dom.save(os.path.join(OUT, f"domain_{mid}.webp"), "WEBP", quality=88, method=6)

    # Icon (128x128) with crisp obsidian-gold border
    ic = g.resize((256, 256), Image.LANCZOS)
    draw_icon_frame(ImageDraw.Draw(ic), c1)
    ic.resize((128, 128), Image.LANCZOS).save(os.path.join(OUT, f"icon_{mid}.webp"), "WEBP", quality=90, method=6)
    print("saved domain & icon:", mid)


if __name__ == "__main__":
    gen_shortcut_icons()
    for mid, c1, c2, motif in SPECS:
        gen_high_martial(mid, c1, c2, motif)
