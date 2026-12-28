#!/usr/bin/env python3
"""One look for every photo: photos/ (originals, never changed) -> graded/, which build.mjs uses.
Light and colour only. Run: uv run --no-project --with pillow --with numpy python scripts/photos.py
Left as they are: pack shots (cut out on white, the page tints them) and logos."""
import json, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageOps

PAPER = np.array([.985, .974, .952])      # what pure white becomes: washi, not screen white
W = np.array([.2126, .7152, .0722])
# By hand, where the measurements mislead: ev = brightness, sat = colour, fall = light fall-off, wb = 0 keeps the cast, local = depth
FIX = json.load(open('content/photos.json')) if os.path.exists('content/photos.json') else {}

def blur(x, r):
    im = Image.fromarray(x.astype(np.float32)); h, w = x.shape
    return np.asarray(im.resize((max(2, w // r), max(2, h // r)), Image.BOX).resize((w, h), Image.BICUBIC))

def grade(name):
    fix = FIX.get(name, {})
    im = ImageOps.exif_transpose(Image.open(f'photos/{name}'))
    if im.mode in ('RGBA', 'P', 'LA'):
        im = im.convert('RGBA'); bg = Image.new('RGBA', im.size, 'white'); bg.alpha_composite(im); im = bg
    icc = im.info.get('icc_profile')
    a = np.asarray(im.convert('RGB')).astype(np.float64) / 255
    L, sat = a @ W, a.max(2) - a.min(2)
    # White balance: near-neutral light areas should be neutral
    m = (L > .55) & (L < .97) & (sat < .16)
    if m.mean() > .03 and fix.get('wb', 1):
        c = a[m].mean(0); a = a * (1 + .75 * fix.get('wb', 1) * ((c.mean() / c).clip(.9, 1.1) - 1))
    # Exposure: dim photos open up a little. Whites come down, everything darker than the sweets' own tones stays put
    L = (a @ W).clip(1e-4, 1); mean = L.mean(); white = (L > .93).mean()
    ev = np.clip(.5 * np.log2(.46 / mean), 0, .45) + fix.get('ev', 0)
    N = 1 - (1 - L) ** (2 ** ev)
    t, c = .62, 1 - .13 * min(1, white / .15); N = np.where(N > t, t + (N - t) * c, N)
    # Depth: a little local contrast, less in the shadows so that dark bean paste keeps its detail
    N = N + .2 * fix.get('local', 1) * (N - blur(N, max(L.shape) // 45)) * np.clip(N / .35, .3, 1)
    N = N.clip(0, 1); a = a * (N / L)[..., None]
    # Colour: strong colours calm down, soft ones stay, tints in white cloth and china fade
    y = (a @ W)[..., None]; s = (a.max(2) - a.min(2))[..., None]
    tint = np.clip((y - .5) / .2, 0, 1) * np.clip((.1 - s) / .06, 0, 1)
    a = y + (a - y) * (1 - .26 * np.clip((s - .3) / .5, 0, 1)) * (1 - .6 * tint) * fix.get('sat', 1)
    # Daylight from the upper left, on light surfaces only
    h, w = L.shape; Y, X = np.mgrid[0:h, 0:w]; X = X / w; Y = Y / h
    k = fix.get('fall', .05 + .12 * min(1, white / .3)) * np.clip((N - .4) / .3, .15, 1)
    a = a * (1 - k * np.clip(X * .55 + Y * .75 - .2, 0, 1.2) ** 1.2)[..., None]
    a = .012 + a.clip(0, 1) * (PAPER - .012)
    os.makedirs('graded', exist_ok=True)
    rng = np.random.default_rng(1); out = (a * 255 + rng.uniform(-.5, .5, a.shape)).clip(0, 255)      # dither: no bands in the fall-off
    Image.fromarray(out.round().astype(np.uint8)).save(f'graded/{os.path.splitext(name)[0]}.jpg', quality=95, subsampling=0, icc_profile=icc)

if __name__ == '__main__':
    c = json.load(open('content/content.json')); pack = {f for p in c['products'] for i in p['items'] for f in i['imgs']}
    names = [f for f in sorted(os.listdir('photos')) if f not in pack and 'ロゴマーク' not in f and not f.startswith('.')]
    if len(sys.argv) > 1: names = [n for n in names if any(x in n for x in sys.argv[1:])]
    with ProcessPoolExecutor(6) as ex: list(ex.map(grade, names))
    print(len(names), 'photos graded,', len(pack), 'pack shots left alone')
