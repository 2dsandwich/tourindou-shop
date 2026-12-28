"""Lay the render on a pure white page: python finish.py RAW.png OUT.png FRAME_WIDTH_UNITS"""
import sys
import cv2
import numpy as np
from PIL import Image

raw, out, fw = sys.argv[1], sys.argv[2], float(sys.argv[3])
load = lambda f: cv2.imread(f, cv2.IMREAD_UNCHANGED).astype(np.float32)[..., [2, 1, 0, 3]] / 65535
a, cov = load(raw), load(raw.replace("-raw", "-mask"))[..., 3:]
rgb, al = a[..., :3], a[..., 3:]
h, w = al.shape[:2]
k = fw / w
yy, xx = np.mgrid[0:h, 0:w] * k
d = np.minimum.reduce([xx, yy, (w - 1) * k - xx, (h - 1) * k - yy])[..., None]
t = np.clip(d / (12 if fw > 600 else 5), 0, 1)
wall = np.clip((al - cov) / np.maximum(1 - cov, .02), 0, 1)       # shadow on the wall, black with this alpha
gap = np.clip((cv2.blur(cov[..., 0], (int(14 / k), int(14 / k)))[..., None] - .7) / .2, 0, 1)   # deep shade inside the slits
shadow = np.clip((wall - .04) / .96, 0, 1) * (.50 + .28 * gap) * t * t * (3 - 2 * t)
page = 1 - shadow * (1 - np.array([.33, .30, .30]))
img = np.where(cov > .995, rgb, rgb * np.minimum(al, 1) + page * (1 - cov))
grain = np.random.default_rng(0).uniform(0, 1, (h, w, 1))
px = np.where(img >= .9999, 255, img * 255 + grain).clip(0, 255).astype(np.uint8)
Image.fromarray(px).save(out, optimize=True)
c = cov[..., 0] > .5
at = np.flatnonzero(c[int(h * .7)])
low = np.flatnonzero(c[:, at[0]:at[-1]].any(1))
print("cloth px: x", at[0], at[-1], "y", low[0], low[-1], "gaps at 70% height", [int(g) for g in at[:-1][np.diff(at) > 1]])
edge = np.concatenate([px[0], px[-1], px[:, 0], px[:, -1]])
print("border min", edge.min(), "cloth median", np.median(px[(cov[..., 0] > .99) & (px[..., 0] < 170)], 0), "white p90", np.percentile(px[(cov[..., 0] > .99) & (px[..., 2] > 170)], 90, 0))
