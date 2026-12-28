#!/usr/bin/env python3
"""The site's own copy of its two fonts (SIL Open Font License), with only the characters it uses: assets/fonts/ and fonts.css (the build puts it into style.css).
Google's per-page subsets were up to 70 files a page. Run after building with new text, then build again; check.py says when it is needed."""
import glob, hashlib, html, os, re, subprocess, sys, urllib.parse, shutil
os.chdir(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36'
get = lambda u: subprocess.run(['curl', '-sf', '--compressed', '-A', UA, u], capture_output=True, check=True).stdout
text = ''.join(html.unescape(re.sub(r'<[^>]+>', '', open(f).read())) for f in glob.glob('dist/**/*.html', recursive=True)) + ''.join(open(f).read() for f in glob.glob('assets/*.js'))
latin = ''.join(map(chr, range(32, 127))) + '’“”–·éōūŌŪ©'
ja = sorted({c for c in text if ord(c) > 0x2fff or c in '…※～×・'} | {chr(c) for c in range(0x3041, 0x30ff)} | set('年月日火水木金土午前中、。「」『』（）！？￥〒：／々〆ー'))
now = open('assets/fonts.css').read() if os.path.exists('assets/fonts.css') else ''
have = {chr(int(u, 16)) for u in re.findall(r'U\+(\w+)(?!\w*-)', now)}
if set(ja) <= have and '--all' not in sys.argv: print('fonts: every character is there'); sys.exit()
before = set(glob.glob('assets/fonts/*'))   # they stay until the new ones are complete
os.makedirs('assets/fonts', exist_ok=True); css, total = '', 0
def add(family, weight, chars, name):
    global css, total
    sheet = get(f'https://fonts.googleapis.com/css2?family={family.replace(" ", "+")}:wght@{weight}&text={urllib.parse.quote("".join(chars), safe="")}').decode()
    data = get(re.search(r'url\((https:[^)]+)\)', sheet)[1]); name += '-' + hashlib.md5(data).hexdigest()[:6]; open(f'assets/fonts/{name}.woff2', 'wb').write(data); total += len(data)
    css += f'@font-face{{font-family:"{family}";font-weight:{weight};font-display:swap;src:url(fonts/{name}.woff2) format("woff2");unicode-range:{",".join(f"U+{ord(c):X}" for c in chars)}}}\n'
add('PT Serif', 400, latin, 'pt-serif')
# Characters that the same pages need go in one file, so that a page loads little it does not use: two groups are joined as long as
# the requests saved (5 KB each) outweigh the characters sent for nothing (.23 KB each). The home page counts 16 times. A file may
# hold 420 (the address may not be longer)
shown = [set(html.unescape(re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>|<div hidden id="say">.*?</div>|<[^>]+>', '', open(f).read().partition('<body')[2]))) for f in ['dist/index.html', *glob.glob('dist/**/*.html', recursive=True)]]
groups = {}
for c in ja: groups.setdefault(sum(1 << i for i, s in enumerate(shown) if c in s), []).append(c)
weight = lambda m: bin(m).count('1') + 15 * (m & 1)
gain = lambda a, b: 5 * weight(a[0] & b[0]) - .23 * (weight(b[0] & ~a[0]) * len(a[1]) + weight(a[0] & ~b[0]) * len(b[1])) if len(a[1]) + len(b[1]) <= 420 else 0
groups = list(groups.items())
while (best := max(((gain(a, b), i, j) for i, a in enumerate(groups) for j, b in enumerate(groups[:i])), default=(0,)))[0] > 0:
    a, b = groups.pop(best[1]), groups.pop(best[2]); groups.append((a[0] | b[0], a[1] + b[1]))
for i, (_, chars) in enumerate(sorted(groups, key=lambda g: -weight(g[0]) * len(g[1]))): add('Shippori Mincho', 400, sorted(chars), f'shippori-{i}')
for n in os.listdir('noren/fonts/ofl'): shutil.copy(f'noren/fonts/ofl/{n}', 'assets/fonts/')   # the licence texts go with the fonts
open('assets/fonts.css', 'w').write('/* Made by scripts/fonts.py. PT Serif and Shippori Mincho, SIL Open Font License 1.1. */\n' + css)
for f in before: os.path.basename(f) in css or f.endswith(('.txt', '.pdf')) or os.remove(f)
print(len(ja), 'Japanese characters,', len(os.listdir('assets/fonts')), 'files,', total // 1024, 'KB')
