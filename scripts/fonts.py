#!/usr/bin/env python3
"""The site's own copy of its two fonts (SIL Open Font License), with only the characters it uses: assets/fonts/ and fonts.css.
Google's per-page subsets were up to 70 files a page. Run after building with new text, then build again; check.py says when it is needed."""
import glob, html, os, re, subprocess, urllib.parse, shutil
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
get = lambda u: subprocess.run(['curl', '-sf', '--compressed', '-A', UA, u], capture_output=True, check=True).stdout
text = ''.join(html.unescape(re.sub(r'<[^>]+>', '', open(f).read())) for f in glob.glob('dist/**/*.html', recursive=True)) + ''.join(open(f).read() for f in glob.glob('assets/*.js'))
latin = ''.join(map(chr, range(32, 127))) + '’“”–·éōūŌŪ©'
ja = sorted({c for c in text if ord(c) > 0x2fff or c in '…※～×・'} | {chr(c) for c in range(0x3041, 0x30ff)} | set('年月日火水木金土午前中、。「」『』（）！？￥〒：／々〆ー'))
for f in glob.glob('assets/fonts/*'): os.remove(f)
os.makedirs('assets/fonts', exist_ok=True); css, total = '', 0
def add(family, weight, chars, name):
    global css, total
    sheet = get(f'https://fonts.googleapis.com/css2?family={family.replace(" ", "+")}:wght@{weight}&text={urllib.parse.quote("".join(chars), safe="")}').decode()
    data = get(re.search(r'url\((https:[^)]+)\)', sheet)[1]); open(f'assets/fonts/{name}.woff2', 'wb').write(data); total += len(data)
    css += f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url(fonts/{name}.woff2) format("woff2");unicode-range:{",".join(f"U+{ord(c):X}" for c in chars)}}}\n'
add('PT Serif', 400, latin, 'pt-serif')
N = 420                                                     # characters per request: the address may not be longer
for i in range(0, len(ja), N): add('Shippori Mincho', 400, ja[i:i + N], f'shippori-{i // N}')
# The names of the pages are written like the noren: Aoyagi Reisho (free, also for business; its notes go with it)
from fontTools import subset
titles = ''.join(re.sub(r'<[^>]+>', '', html.unescape(t)) for f in glob.glob('dist/**/index.html', recursive=True) if '/en/' not in f for t in re.findall(r'class="side">(.*?)</(?:h1|p)>', open(f).read(), re.S))
titles += ''.join(re.sub(r'<[^>]+>', '', t) for t in re.findall(r'data-cat="[^"]*"[^>]*>(.*?)</a>', open('dist/wagashi/index.html').read()))
subset.main(['noren/fonts/aoyagi/AoyagiReisho.ttf', f'--text={titles}', '--layout-features=*', '--drop-tables+=gasp,mort', '--flavor=woff2', '--output-file=assets/fonts/noren.woff2'])
css += '@font-face{font-family:Noren;font-display:swap;src:url(fonts/noren.woff2) format("woff2")}\n'; total += os.path.getsize('assets/fonts/noren.woff2')
# Its katakana is small and light beside its kanji (body 591 against 854 of 1024), so the titles take a heavier, larger cut
# of it, under the same family name: outlines 16 units thicker, 115% in the same cell, level ones centred in it
KANA = 'noren/fonts/aoyagi/AoyagiReisho-kana-bold.ttf'
if not os.path.exists(KANA):   # made once from the font beside it; to remake, delete it and add --with skia-pathops
    import pathops
    from fontTools.ttLib import TTFont
    from fontTools.pens.ttGlyphPen import TTGlyphPen
    from fontTools.pens.cu2quPen import Cu2QuPen
    from fontTools.pens.transformPen import TransformPen
    f = TTFont('noren/fonts/aoyagi/AoyagiReisho.ttf')
    o = subset.Options(); o.layout_features = ['*']; o.drop_tables += ['gasp', 'mort']; o.name_IDs = ['*']
    cut = subset.Subsetter(o); cut.populate(unicodes=range(0x30a0, 0x3100)); cut.subset(f)
    level, gs, new = set(f.getBestCmap().values()), f.getGlyphSet(), {}
    long = {f.getBestCmap()[0x30fc]}
    for lookup in f['GSUB'].table.LookupList.Lookup:   # and its upright form
        for t in lookup.SubTable: long |= {v for k, v in getattr(t, 'ExtSubTable', t).mapping.items() if k in long}
    for g in f.getGlyphOrder():
        p = pathops.Path(); gs[g].draw(p.getPen(glyphSet=gs))
        if not list(p.contours): continue
        fat = pathops.Path(p); fat.stroke(16, pathops.LineCap.ROUND_CAP, pathops.LineJoin.ROUND_JOIN, 4); fat.convertConicsToQuads()
        res, parts = pathops.op(fat, p, pathops.PathOp.UNION), list(p.contours)
        for c in parts:   # the hole of a ゜ stays as wide as it was, or パ reads as バ
            if any(o is not c and o.bounds[2] - o.bounds[0] < 220 and o.bounds[0] < c.bounds[0] and o.bounds[1] < c.bounds[1] and o.bounds[2] > c.bounds[2] and o.bounds[3] > c.bounds[3] for o in parts):
                res = pathops.op(res, c, pathops.PathOp.DIFFERENCE)
        x0, _, x1, _ = p.bounds; dx = 512 - (x0 + x1) / 2 if g in level else 0   # upright forms (vert) are placed already
        k = 1 if g in long else 1.15   # ー is long enough
        pen = TTGlyphPen(None)
        res.draw(TransformPen(Cu2QuPen(pen, 1, reverse_direction=True), (k, 0, 0, k, k * dx + 512 * (1 - k), 368 * (1 - k))))
        new[g] = pen.glyph()
    for g, glyph in new.items():
        top = f['glyf'][g].yMax; glyph.recalcBounds(f['glyf']); f['glyf'][g] = glyph
        f['hmtx'][g] = (1024, glyph.xMin)   # ー was 617 wide and ran into the next letter
        f['vmtx'][g] = (f['vmtx'][g][0], f['vmtx'][g][1] + top - glyph.yMax)
    f.save(KANA)
kana = ''.join(sorted({c for c in titles if '\u30a0' <= c <= '\u30ff'}))
subset.main([KANA, f'--text={kana}', '--layout-features=*', '--flavor=woff2', '--output-file=assets/fonts/noren-kana.woff2'])
css += '@font-face{font-family:Noren;font-display:swap;src:url(fonts/noren-kana.woff2) format("woff2");unicode-range:U+30A0-30FF}\n'; total += os.path.getsize('assets/fonts/noren-kana.woff2')
for n in os.listdir('noren/fonts/ofl'): shutil.copy(f'noren/fonts/ofl/{n}', 'assets/fonts/')   # the licence texts go with the fonts
shutil.copy('noren/fonts/aoyagi/usage.txt', 'assets/fonts/noren-usage.txt'); shutil.copy('noren/fonts/aoyagi/about.pdf', 'assets/fonts/noren-about.pdf')
open('assets/fonts.css', 'w').write('/* Made by scripts/fonts.py. PT Serif and Shippori Mincho, SIL Open Font License 1.1 */\n' + css)
print(len(ja), 'Japanese characters,', len(os.listdir('assets/fonts')), 'files,', total // 1024, 'KB')
