#!/usr/bin/env python3
"""Slice a 4x2 (8-frame, left-to-right, top-to-bottom) right-facing Run sprite sheet.

Features:
- Auto-detects solid background color from sheet corners (magenta, white, green, etc.).
- Removes background with soft-edge alpha & magenta/green despill.
- Strips stray fragments from neighboring cells using center-anchored connected components.
- Normalizes all 8 frames to a shared character scale and identical foot-center baseline
  so height/ratio never jitter across frames.
- Outputs assets/sprites/{slug}_run8_{0..7}.webp and updates assets/sprites/manifest.json
  with RUN_E (+ hero8Anchors for hero categories).

Usage:
  python3 scripts/slice_run8_sheet.py <sheet.png|jpg> --category hero8 --slug hero8 --height 196
  python3 scripts/slice_run8_sheet.py <sheet.png> --category mobDir --entity WOLF --slug mob_wolf --height 156
"""
import argparse
import collections
import json
import math
import os
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SP_DIR = os.path.join(ROOT, 'assets', 'sprites')
MANIFEST = os.path.join(SP_DIR, 'manifest.json')


def detect_bg_color(img):
    rgb = img.convert('RGB')
    w, h = rgb.size
    samples = []
    for ox in (4, w - 5):
        for oy in (4, h - 5):
            samples.append(rgb.getpixel((ox, oy)))
    r = sorted(s[0] for s in samples)[len(samples) // 2]
    g = sorted(s[1] for s in samples)[len(samples) // 2]
    b = sorted(s[2] for s in samples)[len(samples) // 2]
    return (r, g, b)


def remove_bg(cell, bg, tol=62, soft=48):
    rgb = cell.convert('RGB')
    w, h = rgb.size
    src = rgb.load()
    out = Image.new('RGBA', (w, h))
    dst = out.load()
    br, bg_g, bb = bg
    is_magenta = (br > 180 and bb > 180 and bg_g < 80)
    is_green = (bg_g > 180 and br < 90 and bb < 90)
    for y in range(h):
        for x in range(w):
            r, g, b = src[x, y]
            d = math.sqrt((r - br) ** 2 + (g - bg_g) ** 2 + (b - bb) ** 2)
            if is_magenta:
                mex = min(r, b) - g
                if d < tol or (mex > 115 and g < 95):
                    dst[x, y] = (0, 0, 0, 0)
                    continue
                a = 255 if d >= tol + soft else int(255 * (d - tol) / soft)
                if d < tol + soft + 45 and mex > 0:
                    k = 0.85 if d < tol + soft else 0.5
                    r = int(r - mex * k)
                    b = int(b - mex * k)
                dst[x, y] = (max(0, r), g, max(0, b), a)
            elif is_green:
                gex = g - max(r, b)
                if d < tol or (gex > 95 and max(r, b) < 120):
                    dst[x, y] = (0, 0, 0, 0)
                    continue
                a = 255 if d >= tol + soft else int(255 * (d - tol) / soft)
                if d < tol + soft + 40 and gex > 0:
                    g = int(g - gex * 0.7)
                dst[x, y] = (r, max(0, g), b, a)
            else:
                if d < tol:
                    dst[x, y] = (0, 0, 0, 0)
                elif d < tol + soft:
                    a = int(255 * (d - tol) / soft)
                    dst[x, y] = (r, g, b, a)
                else:
                    dst[x, y] = (r, g, b, 255)
    return out


def keep_main_component(rgba):
    """Drop small stray blobs (e.g. clipped parts bleeding from adjacent cells)."""
    w, h = rgba.size
    a = rgba.getchannel('A').load()
    visited = bytearray(w * h)
    comps = []
    for y in range(h):
        row = y * w
        for x in range(w):
            if visited[row + x] or a[x, y] <= 40:
                continue
            q = collections.deque([(x, y)])
            visited[row + x] = 1
            pts = []
            cx_sum = 0
            cy_sum = 0
            while q:
                px, py = q.popleft()
                pts.append((px, py))
                cx_sum += px
                cy_sum += py
                if px > 0 and not visited[py * w + px - 1] and a[px - 1, py] > 40:
                    visited[py * w + px - 1] = 1
                    q.append((px - 1, py))
                if px + 1 < w and not visited[py * w + px + 1] and a[px + 1, py] > 40:
                    visited[py * w + px + 1] = 1
                    q.append((px + 1, py))
                if py > 0 and not visited[(py - 1) * w + px] and a[px, py - 1] > 40:
                    visited[(py - 1) * w + px] = 1
                    q.append((px, py - 1))
                if py + 1 < h and not visited[(py + 1) * w + px] and a[px, py + 1] > 40:
                    visited[(py + 1) * w + px] = 1
                    q.append((px, py + 1))
            comps.append((len(pts), cx_sum / len(pts), cy_sum / len(pts), pts))
    if not comps:
        return rgba
    comps.sort(key=lambda c: c[0], reverse=True)
    main_size = comps[0][0]
    # Keep the largest component plus any substantial attached piece near the cell center (e.g. sword tip/floating ribbon)
    keep = set()
    for sz, cx, cy, pts in comps:
        dist_center = math.hypot((cx - w * 0.5) / w, (cy - h * 0.5) / h)
        if sz == main_size or (sz >= main_size * 0.04 and dist_center < 0.42):
            keep.update(pts)
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            if a[x, y] > 40 and (x, y) not in keep:
                px[x, y] = (0, 0, 0, 0)
    return rgba


def bbox_and_foot_center(rgba):
    w, h = rgba.size
    a = rgba.getchannel('A').load()
    min_x, min_y, max_x, max_y = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            if a[x, y] > 40:
                if x < min_x: min_x = x
                if x > max_x: max_x = x
                if y < min_y: min_y = y
                if y > max_y: max_y = y
    if max_x < min_x:
        return None, 0.5, 1.0
    # Torso X centroid (20%-72% height) for steady horizontal anchor
    top_y = min_y + int((max_y - min_y) * 0.20)
    bot_y = min_y + int((max_y - min_y) * 0.72)
    sx = n = 0
    for y in range(top_y, max(top_y + 1, bot_y)):
        for x in range(min_x, max_x + 1):
            if a[x, y] > 40:
                sx += x
                n += 1
    cx = (sx / n) if n else (min_x + max_x) * 0.5
    return (min_x, min_y, max_x + 1, max_y + 1), cx, max_y + 1


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('sheet', help='Path to 4x2 (8-frame) run sprite sheet')
    ap.add_argument('--category', required=True, choices=['hero8', 'hero8_sapa', 'hero8_cm', 'mobDir', 'bossDir'])
    ap.add_argument('--entity', default='', help='Entity key for mobDir/bossDir (e.g. WOLF)')
    ap.add_argument('--slug', required=True, help='Output filename prefix (e.g. hero8)')
    ap.add_argument('--dir', default='E', choices=['S', 'SE', 'E', 'NE', 'N'], help='Direction key (registers RUN_<DIR>)')
    ap.add_argument('--height', type=int, default=196, help='Target sprite height in px')
    ap.add_argument('--tol', type=int, default=62, help='Background color distance tolerance')
    args = ap.parse_args()

    dir_key = args.dir.upper()
    dir_slug = dir_key.lower()
    run_key = f'RUN_{dir_key}'

    sheet = Image.open(args.sheet)
    bg = detect_bg_color(sheet)
    W, H = sheet.size
    cw, ch = W // 4, H // 2
    print(f'Sheet {W}x{H} -> 4x2 cells {cw}x{ch}, dir={dir_key} ({run_key}), detected bg={bg}')

    cleaned = []
    heights = []
    for row in range(2):
        for col in range(4):
            cell = sheet.crop((col * cw, row * ch, (col + 1) * cw, (row + 1) * ch))
            rgba = remove_bg(cell, bg, tol=args.tol)
            rgba = keep_main_component(rgba)
            box, cx, foot_y = bbox_and_foot_center(rgba)
            if not box:
                raise RuntimeError(f'Empty frame at row={row}, col={col}')
            heights.append(box[3] - box[1])
            cleaned.append((rgba, box, cx, foot_y))

    # Shared scale across all 8 frames keeps character height & proportions locked
    ref_h = sorted(heights)[len(heights) // 2]
    scale = args.height / float(ref_h)

    manifest = json.load(open(MANIFEST))
    rel_paths = []
    anchors = {}
    for idx, (rgba, box, cx, foot_y) in enumerate(cleaned):
        crop = rgba.crop(box)
        nw = max(1, round(crop.width * scale))
        nh = max(1, round(crop.height * scale))
        resized = crop.resize((nw, nh), Image.LANCZOS)
        ax = round(max(0.05, min(0.95, (cx - box[0]) / max(1, box[2] - box[0]))), 4)
        ay = 1.0
        rel = f'assets/sprites/{args.slug}_run8_{dir_slug}_{idx}.webp'
        resized.save(os.path.join(ROOT, rel), 'WEBP', quality=90, method=6)
        rel_paths.append(rel)
        anchors[rel] = [ax, ay]
        print(f'  frame {idx}: {rel} ({nw}x{nh}) anchor={[ax, ay]}')

    if args.category in ('hero8', 'hero8_sapa', 'hero8_cm'):
        manifest[args.category][run_key] = rel_paths
        manifest.setdefault('hero8Anchors', {}).update(anchors)
    else:
        if not args.entity:
            raise ValueError('--entity is required for mobDir/bossDir')
        manifest[args.category][args.entity][run_key] = rel_paths

    with open(MANIFEST, 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=2)
    print('Updated', MANIFEST, 'key=', run_key)


if __name__ == '__main__':
    main()
