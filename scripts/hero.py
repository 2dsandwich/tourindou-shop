# uv run --no-project --with pillow --with numpy python scripts/hero.py  Makes photos/hero_yokan.jpg from 本煉羊羹2.jpg: more of its own backdrop above, below and beside, so a 16:10 screen shows all three plates
import os
import numpy as np
from PIL import Image, ImageDraw
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/photos/'
a = np.asarray(Image.open(R + '2020_08_本煉羊羹2.jpg').convert('RGB'), np.float32); H, W, _ = a.shape
nw, nh = 2360, 1475; ox, oy = (nw - W) // 2, int((nh - H) * .56)
lum = a.mean(-1); bare = (lum > np.percentile(lum, 60) * .965).astype(np.float32)           # the backdrop, without plates and their shadows

def blur(x, s):
    k = np.exp(-.5 * (np.arange(-3 * s, 3 * s + 1) / s) ** 2); k /= k.sum()
    for ax in (0, 1): x = np.apply_along_axis(lambda r: np.convolve(np.pad(r, 3 * s, 'edge'), k, 'valid'), ax, x)
    return x

def smooth(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1); return t * t * (3 - 2 * t)

# The backdrop's own light: one smooth surface through every place where it is bare, levelling off outside the photo
def terms(x, y):                                                                           # x, y: 0 to 1 inside the photo
    x, y = [np.where(np.abs(v - .5) < .5, v, .5 + np.sign(v - .5) * (.5 + .12 * np.tanh((np.abs(v - .5) - .5) / .12))) for v in (x, y)]
    return np.stack([np.ones_like(x), x, y, x * x, x * y, y * y], -1)
yy, xx = np.mgrid[0:H:6, 0:W:6]; m = bare[::6, ::6] > 0
fit = [np.linalg.lstsq(terms(xx[m] / W, yy[m] / H), a[::6, ::6, c][m], rcond=None)[0] for c in range(3)]
Y, X = np.mgrid[0:nh, 0:nw]; ground = np.stack([terms((X - ox) / W, (Y - oy) / H) @ f for f in fit], -1)

# Plates and shadows as a share of that light. Bare backdrop is exactly 1; at the photo's edge a shadow runs on and dies away
inside = ground[oy:oy + H, ox:ox + W]; share = a / inside
ground = ground.mean(-1, keepdims=True) * a[bare > 0].mean(0) / a[bare > 0].mean()                # one colour of white all over
open_ = Image.fromarray((np.abs(share.mean(-1) - 1) < .14).astype(np.uint8) * 255)                      # and grey shadows on it, up to the plates' rims
for corner in ((0, 0), (W - 1, 0), (0, H - 1), (W - 1, H - 1)): ImageDraw.floodfill(open_, corner, 128)
faint = blur((np.asarray(open_) == 128).astype(np.float32), 2)[..., None]; share = share * (1 - faint) + share.mean(-1, keepdims=True) * faint
share = 1 + (share - 1) * smooth(.012, .035, np.abs(blur(share.mean(-1) - 1, 5)))[..., None]
full = np.pad(share, ((oy, nh - H - oy), (ox, nw - W - ox), (0, 0)), mode='edge')
off = np.hypot(np.maximum(np.maximum(ox - X, X - (ox + W - 1)), 0), np.maximum(np.maximum(oy - Y, Y - (oy + H - 1)), 0))[..., None]
soft = np.stack([blur(full[..., c], 14) for c in range(3)], -1)
full = np.where(off > 0, 1 + ((full * (1 - smooth(0, 24, off)) + soft * smooth(0, 24, off)) - 1) * np.exp(-(off / 34) ** 2), full)
out = ground * full + np.random.default_rng(1).normal(0, 1.1, (nh, nw, 1)) * smooth(.06, 0.0, np.abs(full - 1).max(-1, keepdims=True))
Image.fromarray(np.clip(out / np.percentile(out.mean(-1), 75) * 241, 0, 255).astype(np.uint8)).save(R + 'hero_yokan.jpg', quality=95)
