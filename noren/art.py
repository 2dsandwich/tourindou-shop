"""Flat maps for one noren: dye (R lettering, G stitches) and relief (hems, gathers, puckers) in units.
uv run --with pillow --with numpy --with fonttools --with resvg-py python art.py NAME OUTDIR"""
import io, re, sys
from pathlib import Path
import numpy as np
import resvg_py
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageFilter
from spec import SPECS

here = Path(__file__).parent
name, out = sys.argv[1], Path(sys.argv[2])
s = SPECS[name]
W, H, P, n = s["W"], s["H"], s["ppu"], len(s["words"])
pw = W / n
rng = np.random.default_rng(s["seed"])

# --- lettering and crest
font = TTFont(here / "fonts/aoyagi/AoyagiReisho.ttf")
cmap, glyphs, upm = font.getBestCmap(), font.getGlyphSet(), font["head"].unitsPerEm
asc = 0.88 * upm
gsub = font["GSUB"].table
vert = {}
for fr in gsub.FeatureList.FeatureRecord:
    if fr.FeatureTag == "vert":
        for i in fr.Feature.LookupListIndex:
            for st in gsub.LookupList.Lookup[i].SubTable:
                vert.update(getattr(getattr(st, "ExtSubTable", st), "mapping", {}))
parts = []
for i, word in enumerate(s["words"]):
    size = s["size"][len(word)]
    top, bot = s["text"]
    pitch = min((bot - top) / len(word), size * (1.12 if len(word) == 2 else 1.0))
    y = (top + bot) / 2 - pitch * len(word) / 2
    for ch in word:
        assert ord(ch) in cmap, ch
        g = cmap[ord(ch)]
        pen = SVGPathPen(glyphs)
        glyphs[vert.get(g, g)].draw(pen)
        k = size / upm
        parts.append(f'<path transform="translate({(i + .5) * pw - size / 2},{y + (pitch - size) / 2 + asc * k}) scale({k},{-k})" stroke="#fff" stroke-linejoin="round" stroke-width="{.03 * upm}" d="{pen.getCommands()}"/>')
        y += pitch
if s["crest"]:
    svg = (here.parent / "assets/emblem.svg").read_text()
    k = s["crest"] / 892
    body = re.sub(r"^.*?<svg[^>]*>|</svg>\s*$", "", svg, flags=re.S)
    parts.append(f'<g transform="translate({W / 2 - s["crest"] / 2},{s["crest_y"]}) scale({k})">{body}</g>')
svg = f'<svg xmlns="http://www.w3.org/2000/svg" width="{W * P}" height="{H * P}" viewBox="0 0 {W} {H}" fill="#fff"><rect width="{W}" height="{H}" fill="#000"/>{"".join(parts)}</svg>'
png = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_string=svg)))).convert("L")
assert png.size == (W * P, H * P), png.size


def noise(shape, cell, r=rng):
    """Smooth noise, unit deviation, cell = (rows, cols) feature size in px."""
    small = r.standard_normal([max(2, int(shape[k] / cell[k]) + 3) for k in (0, 1)]).astype(np.float32)
    a = np.asarray(Image.fromarray(small).resize((int(small.shape[1] * cell[1]), int(small.shape[0] * cell[0])), Image.BICUBIC))
    a = a[int(cell[0]):, int(cell[1]):][:shape[0], :shape[1]]
    a = np.pad(a, [(0, shape[0] - a.shape[0]), (0, shape[1] - a.shape[1])], "edge")
    return a / (a.std() + 1e-6)


# discharge dye creeps along the threads: jitter the edge by a fraction of a thread, then soften
shape = (H * P, W * P)
dye = np.asarray(png.filter(ImageFilter.GaussianBlur(0.22 * P)), np.float32) / 255
dye = np.clip((dye - 0.5 + 1.6 / P * dye * (1 - dye) * noise(shape, (0.5 * P, 0.9 * P))) * 2.6 + 0.5, 0, 1)

# --- distances
yy, xx = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32)
x, y = (xx + .5) / P, (yy + .5) / P
edge = np.abs(x - np.round(x / pw) * pw)            # to the nearest panel edge
outer = np.minimum(x, W - x)
dside = np.where(y >= s["slit"], edge, outer)       # above the slits only the outer edges are hemmed
dbot = H - y
step = lambda d, w: 1 / (1 + np.exp(np.clip(d / w, -30, 30)))
gauss = lambda d, w: np.exp(-(d / w) ** 2)

# --- stitches, one thread per dash, spacing slightly uneven
pitch, dash = s["hem"] * .30, .68
wob = noise(shape, (6 * P, 9 * P)) * .12


def run(along, across, r=.34):
    ph = (along + wob) / pitch % 1
    return np.clip(1.4 - np.abs(across + wob * .8) / r, 0, 1) * np.clip((dash / 2 - np.abs(ph - .5)) * pitch / .25, 0, 1)


side_ok = (y > s["slit"] + 1) | (outer < s["side"] * 2)
stitch = np.maximum.reduce([
    run(x, y - s["seam"]),
    run(x, dbot - s["hem"]),
    run(y, dside - s["side"]) * side_ok * (dbot > s["hem"]),
])
bar = np.zeros(shape, np.float32)                   # bar tack at every slit top
for k in range(1, n):
    bar = np.maximum(bar, np.clip(1.5 - np.abs(y - s["slit"] + .2) / .7, 0, 1) * (np.abs(x - k * pw) < s["side"] * .8))
stitch = np.maximum(stitch, bar * (.6 + .4 * np.sin(x * 9)))

# --- relief: gathers along the pole seam, puckers along the hems, doubled cloth, storage creases
u = s["hem"] / 11                                   # relief scales with the hem
amp = lambda c: .55 + .45 * np.tanh(noise(shape, c))
seam_d = y - s["seam"]
fine = noise(shape, (60 * u * P, 5.5 * u * P)) * .55 + noise(shape, (90 * u * P, 13 * u * P))
gather = fine * amp((200 * P, 60 * u * P)) * .95 * u * np.where(seam_d > 0, np.exp(-seam_d / (17 * u)), .45 + .55 * np.exp(seam_d / (6 * u)))
skew = lambda a, b, c: noise((shape[0], shape[1] * 2), c)[yy.astype(int), np.clip(xx + b * P, 0, shape[1] * 2 - 1).astype(int)]
pb = skew(x, dbot * .9, (40 * u * P, 6.5 * u * P)) * amp((200 * P, 45 * u * P)) * .30 * u
pb *= np.where(dbot > s["hem"], np.exp(-(dbot - s["hem"]) / (9 * u)), .75)
ps = noise(shape, (9 * u * P, 30 * u * P)) * amp((50 * u * P, 60 * P)) * .15 * u
ps *= np.where(dside > s["side"], np.exp(-(dside - s["side"]) / (6 * u)), .8)
hem = .34 * u * (step(dbot - s["hem"], .35 * u) + step(dside - s["side"], .3 * u) * (y > s["slit"] - 2))
groove = -.30 * u * (gauss(dbot - s["hem"], .9 * u) + gauss(dside - s["side"], .8 * u) * side_ok + 1.3 * gauss(seam_d, 1.1 * u))
crease = .10 * u * (gauss(y - .57 * H - .4 * noise(shape, (H * P, 80 * P)), 1.0 * u)
                    - sum(gauss(x - c * W - .3 * noise(shape, (90 * P, W * P)), .9 * u) for c in ((.25, .75) if n == 8 else (.5,))))
broad = .14 * u * noise(shape, (34 * u * P, 26 * u * P))   # hand of the cloth: never quite flat
relief = gather + pb + ps + hem + groove + crease + broad

Image.fromarray(np.dstack([dye * 255, stitch * 255, np.zeros(shape)]).astype(np.uint8)).save(out / f"{name}-dye.png")
np.save(out / f"{name}-relief.npy", relief.astype(np.float32))
print(name, shape, "relief", relief.min(), relief.max())
