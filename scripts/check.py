# After a build: python3 scripts/check.py. Every text on the live site (content/source) is in dist, word for word;
# every link and file in dist resolves; no em dashes in English.
import json, re, html, os, glob, urllib.parse, sys
os.chdir(os.path.join(os.path.dirname(__file__), '..'))
bad = []
file = lambda p: os.path.join(p, 'index.html') if os.path.isdir(p) else p   # on the web a page's address is its folder
names = lambda s: re.sub('(上野|青山)本店', r'\1店', s.replace('陌草園店', '陌草園'))   # as in build.mjs
strip = lambda h: names(re.sub(r'[\s\u3000\ufeff\u200b]+', '', html.unescape(re.sub(r'<[^>]+>', '', re.sub(r'(?s)<(script|style)[^>]*>.*?</\1>|<!--.*?-->', '', h)))))
# content/tone.json rewords the shop's text: put the original back before comparing, and see that no figure or link changed
tone = json.load(open('content/tone.json')) if os.path.exists('content/tone.json') else {}
for a, b in tone.items():
    for what, r in (('figures', r'\d+'), ('tags', r'<[^>]+>')):
        if re.findall(r, a) != re.findall(r, b): bad.append(f'tone.json: {what} differ in {b[:60]}')
    if re.search('[！!]', re.sub('<[^>]+>', '', b)): bad.append(f'tone.json: exclamation mark in {b[:60]}')
back = sorted(((strip(b), strip(a)) for a, b in tone.items()), key=lambda x: -len(x[0]))
def read(p):
    s = strip(open(p).read())
    if '/en/' not in p and p.startswith('dist/'):
        for b, a in back: s = s.replace(b, a)
    return s
def cmp(slug, src, label):
    d = read(f'dist/{slug}index.html')
    src = re.sub(r'(?s)<(script|style|select)[^>]*>.*?</\1>|<!--.*?-->', '', src) + ''.join(re.findall(r'<option[^>]*>.*?</option>', src))
    for x in re.split(r'<(?:br|/?p|/?div|/?td|/?th|/?tr|/?h\d|/?li|/?dt|/?dd|/?option|/?span|/?form|/?input|/?font|hr|img|/?a|/?table|/?tbody|/?dl|/?strong|/?section)\b[^>]*>', src):
        t = strip(x)
        for part in ([t] if t in d else re.split(r'(?=[￥])', t)):   # option name and price sit in separate elements
            if part and part not in d and part.replace('：', '', 1) not in d and part not in ('詰合せ内容：', '詰め合わせ内容：', '内容', '前のページへ戻る'): bad.append(f'{label}: {part[:80]}')
for q in json.load(open('content/source/api_posts.json')): cmp(q['slug'] + '/', q['content']['rendered'] + q['title']['rendered'], q['slug'])
for q in json.load(open('content/source/api_pages.json')):
    if q['slug'] not in ('top', 'price-list_y'): cmp(q['slug'] + '/', q['content']['rendered'] + q['title']['rendered'], q['slug'])
for f in glob.glob('content/source/news_*.html'):
    h = open(f).read(); s = re.search(r'news_(.*)\.html', f)[1]
    cmp(f'custom/{s}/', re.search(r'(?s)<div class="postContents">(.*?)<!--/postContents-->', h)[1] + re.search(r'(?s)<h1.*?</h1>', h)[0], 'news ' + s)
site, live = json.load(open('content/site.json')), read('content/source/index.html')
home = [*site['hero']['ja'], site['tel']['ja'], site['tel']['no'], site['notice']['ja'], site['intro']['ja'], site['aboutText']['ja'], *[i[0] for k, c in site['cats'].items() if k != 'other' for i in c['list']]]
for x in home:
    if strip(x) not in live: bad.append(f'home: not on the live site: {x}')
    if strip(x) not in read('dist/index.html'): bad.append(f'home: not in dist: {x}')
# Each price stays with its option, each fact with its shop, and the English carries the same figures in the same order.
label = lambda h: [strip(x) for x in re.findall(r'(?s)<(?:label|div) class="opt">.*?</(?:label|div)>', h)]
for q in json.load(open('content/source/api_posts.json')):
    want = [strip(x) for x in re.findall(r'<option[^>]*>(.*?)</option>', q['content']['rendered'])]
    if label(open(f"dist/{q['slug']}/index.html").read()) != want: bad.append(f"{q['slug']}: options and prices are not as in the original, in order")
# At the real address the order forms carry the same fields to the same cart as those of the site before
def form(h):   # [cart, shop, first part of the code, second parts on offer, is there a quantity] of each
    out = []
    for f in re.findall(r'(?s)<form[^>]*order\.cgi.*?</form>', h):
        tags = [dict(re.findall(r'(\w+)="([^"]*)"', x)) for x in re.findall(r'<(?:input|option)[^>]*>', f)]
        if 'name="kosuu"' in f: out.append([re.search(r'action="([^"]*)"', f)[1], [t['value'] for t in tags if t.get('name') == 'user'], [t['value'] for t in tags if t.get('name') == 'number' or not {'name', 'type'} & set(t)]])   # a list entry has neither
    return out
sells = 0
for q in json.load(open('content/source/api_posts.json')):
    for en in ('', 'en/'):
        got, want = form(open(f"dist/{en}{q['slug']}/index.html").read()), form(q['content']['rendered']); sells += len(got)
        if got and got != want: bad.append(f"{en}{q['slug']}: order forms differ from the site before: {got} / {want}")
if os.path.exists('dist/sitemap.xml') and sells != 48: bad.append(f'{sells} order forms, not 24 in each language')
src = read('content/source/shoplist.html')
for a in re.findall(r'(?s)<article class="shop".*?</article>', open('dist/shoplist/index.html').read()):
    name = strip(re.search(r'(?s)<h3>(.*?)</h3>', a)[1]); at = src.find(name + '住所')
    if at < 0: bad.append(f'shoplist: {name} is not on the live site')
    for x in re.findall(r'(?s)<dd>(.*?)</dd>', a):
        i = src.find(strip(x), at)
        if i < 0: bad.append(f'shoplist: {strip(x)} is not under the right shop')
        else: at = i
typed = lambda f: re.search(r'custom/\d{8}', f)                                # news from a text file: the writer's own words
money = lambda h: [a or b for a, b in re.findall(r'[￥¥]([\d,]+)|([\d,]+)円', re.sub(r'<wbr>|</?span[^>]*>', '', h))] + re.findall(r'(?<!\d)0\d{1,3}-\d{3,4}-\d{4}', html.unescape(re.sub(r'<[^>]+>', ' ', h)))
for f in glob.glob('dist/en/**/*.html', recursive=True):
    if typed(f): continue
    if money(open(f).read()) != money(open(f.replace('dist/en/', 'dist/')).read()): bad.append(f'{f}: prices or phone numbers differ from the Japanese page')
for h in re.findall(r'(?s)<a class="card".*?</a>', open('dist/wagashi/index.html').read()):
    p = open(file('dist/wagashi/' + re.search(r'href="([^"]+)"', h)[1])).read()
    low = min(int(x.replace(',', '')) for x in money(re.search(r'(?s)<ul class="items">.*?</ul>', p)[0]))
    if int(money(h)[0].replace(',', '')) != low: bad.append(f'wagashi: card price {money(h)[0]}, product page {low}')
food = {'卵': 'egg', '小麦': 'wheat', '乳': 'milk', '大豆': 'soy', 'そば': 'buckwheat', '蕎麦': 'buckwheat', 'りんご': 'apple', '山芋': 'yam', 'やまいも': 'yam', 'くるみ': 'walnut', 'ごま': 'sesame'}
for k, v in json.load(open('content/en.json')).items():
    for ja, en in food.items():
        if '特定原材料' in k and ja in k.split('特定原材料', 1)[1] and en not in v.lower().split('allergen', 1)[-1]: bad.append(f'English allergen missing: {en} in {v[:60]}')
ids = {}
files = glob.glob('dist/**/*.html', recursive=True)
for f in files: ids[os.path.normpath(f)] = set(re.findall(r'\bid="([^"]+)"', open(f).read()))
for f in files:
    h = open(f).read()
    for u in re.findall(r'(?:href|src)="([^"]+)"', h) + [x.split()[0] for s in re.findall(r'srcset="([^"]+)"', h) for x in s.split(', ')]:
        if re.match(r'(https?|tel|mailto):', u): continue
        p, _, a = html.unescape(u).partition('#'); p = p.partition('?')[0]
        if a in ('delivery', 'payment') and not p: continue                      # steps of the order, shown by shop.js
        t = os.path.normpath('dist/' + p.removeprefix(os.environ.get('ROOT', '/')) if p[0:1] == '/' else os.path.join(os.path.dirname(f), urllib.parse.unquote(p))) if p else os.path.normpath(f)
        t = file(t)
        if not os.path.isfile(t) or (a and t in ids and a not in ids[t]): bad.append(f'{f}: broken {u}')
    if os.environ.get('SITE') and re.search('noindex', h) and '404' not in f: bad.append(f'{f}: hidden from search engines')
    if '&lt;' in h and not typed(f): bad.append(f'{f}: a tag shows as text')
    if '/en/' in f:
        t = re.sub(r'(?s)<head>.*?</head>|<[^>]*lang="ja"[^>]*>.*?</(?:a|span|p|option)>|<[^>]+>', ' ', h)
        if re.search('[—―]', re.sub(r'(?s)<script.*?</script>', '', t)) and not typed(f): bad.append(f'{f}: em dash')
        for m in set(re.findall(r'[\u3040-\u30ff\u4e00-\u9fff]{2,}', t)): bad.append(f'{f}: Japanese left: {m}')
print(f'{len(files)} pages, {len(bad)} problems'); print('\n'.join(sorted(set(bad))[:60])); sys.exit(bool(bad))
