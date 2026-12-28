# One-off: turns the live site's saved API/HTML (argv[1]) into content/content.json, text kept verbatim.
import json, re, sys, os, html, unicodedata, urllib.parse
from html.parser import HTMLParser
src = sys.argv[1]
class Node:
    def __init__(s, tag, a): s.tag, s.a, s.k = tag, dict(a), []
class P(HTMLParser):
    VOID = {'img', 'br', 'hr', 'input'}
    def __init__(s): super().__init__(convert_charrefs=True); s.root = Node('root', []); s.st = [s.root]
    def handle_starttag(s, t, a):
        n = Node(t, a); s.st[-1].k.append(n)
        if t not in s.VOID: s.st.append(n)
    def handle_startendtag(s, t, a): s.st[-1].k.append(Node(t, a))
    def handle_endtag(s, t):
        for i in range(len(s.st) - 1, 0, -1):
            if s.st[i].tag == t: del s.st[i:]; break
    def handle_data(s, d): s.st[-1].k.append(d)
def walk(n):
    yield n
    if isinstance(n, Node):
        for k in n.k: yield from walk(k)
def find(n, f): return [x for x in walk(n) if isinstance(x, Node) and f(x)]
def img(u):
    u = re.sub(r'-\d+x\d+(?=\.\w+$)', '', urllib.parse.unquote(u).split('/uploads/')[1])
    return unicodedata.normalize('NFC', u.replace('/', '_'))
def inline(n, links=True):
    o = ''
    for k in n.k:
        if isinstance(k, str): o += html.escape(re.sub(r'[ \t\r\n]+', ' ', k), quote=False)
        elif k.tag == 'br': o += '<br>'
        elif k.tag == 'p' and o.strip() and n.tag == 'td': o += '<br>' + inline(k, links)
        elif k.tag in ('img', 'input', 'select', 'form', 'hr'): pass
        elif k.tag == 'a' and links and 'href' in k.a and not k.a['href'].startswith('javascript'):
            o += f'<a href="{html.escape(k.a["href"])}">{inline(k)}</a>'
        else: o += inline(k, links)
    return o
def clean(s):
    s = s.replace('\ufeff', '').replace('\xa0', ' ')
    s = re.sub(r'\s*<br>\s*', '<br>', s); s = re.sub(r'^(<br>|[ \u3000])+|(<br>|[ \u3000])+$', '', s.strip()); return s.strip()
def cls(n): return n.a.get('class') or ''
def price_opts(n): return [clean(inline(o)) for o in find(n, lambda x: x.tag == 'option')]
def blocks(n, out):
    for k in n.k:
        if isinstance(k, str):
            if k.strip(): out.append({'p': clean(html.escape(k, quote=False))})
            continue
        c = cls(k)
        if 'gallery ' in c + ' ' and k.tag == 'div':
            for dl in find(k, lambda x: x.tag == 'dl'):
                im = find(dl, lambda x: x.tag == 'img')[0]; cap = find(dl, lambda x: x.tag == 'dd')
                b = {'img': img(im.a['src'])}
                if cap: b['cap'] = clean(inline(cap[0]))
                out.append(b)
        elif k.tag == 'table':
            rows = []
            for tr in find(k, lambda x: x.tag == 'tr'):
                c2 = [clean(inline(x)) for x in tr.k if isinstance(x, Node) and x.tag in ('th', 'td')]
                if c2: rows.append(c2)
            out.append({'table': rows})
        elif 'btn' in c.split(): out.append({'btn': clean(inline(k))})
        elif 'column-2pc' in c or re.search(r'column-\dpc', c):
            it = {'item': [], 'opts': price_opts(k), 'imgs': [img(i.a['src']) for i in find(k, lambda x: x.tag == 'img')]}
            sub = []
            for col in k.k:
                if isinstance(col, Node): blocks(col, sub)
            it['item'] = [b for b in sub if 'img' not in b]
            out.append(it)
        elif re.fullmatch(r'h[1-6]', k.tag):
            t = clean(inline(k))
            if t: out.append({k.tag: t})
        elif k.tag == 'img': out.append({'img': img(k.a['src'])})
        elif k.tag == 'form':
            o = price_opts(k); t = clean(inline(k))
            out.append({'form': t, 'opts': o})
        elif k.tag in ('p', 'span', 'a', 'strong', 'li'):
            for i in find(k, lambda x: x.tag == 'img'): out.append({'img': img(i.a['src'])})
            t = clean(inline(k))
            if t: out.append({'label' if find(k, lambda x: 'ep-label' in cls(x)) else 'p': t})
        elif k.tag in ('br', 'hr', 'style', 'script', 'iframe'): pass
        else: blocks(k, out)
    return out
def parse(h): p = P(); p.feed(h); return blocks(p.root, [])
load = lambda f: json.load(open(os.path.join(src, f)))
media = {}
out = {'products': [], 'pages': {}, 'news': []}
for q in load('api_posts.json'):
    out['products'].append({'slug': q['slug'], 'title': html.unescape(q['title']['rendered']), 'cats': q['categories'], 'blocks': parse(q['content']['rendered'])})
for q in load('api_pages.json'):
    if q['slug'] in ('top', 'price-list_y'): continue
    out['pages'][q['slug']] = {'title': html.unescape(q['title']['rendered']), 'blocks': parse(q['content']['rendered'])}
json.dump(out, open('content/raw.json', 'w'), ensure_ascii=False, indent=1)

# ---- second pass: raw blocks -> content/content.json, the shape the build uses
CATS = {18: 'kika', 3: 'kiwami', 6: 'monaka', 8: 'yakigashi', 9: 'sao', 7: 'wajelly', 10: 'keichou', 15: 'other', 25: 'winter', 21: 'autumn', 22: 'christmas', 17: 'assorted'}
def fix(u):  # live-site links -> this site's paths; the rest stay as they are
    u = re.sub(r'^https?://www\.tourindou100\.jp', '', u); u = re.sub(r'^\./?', '/', u)
    if u.startswith('/') and '.' not in u: u = u.rstrip('/') + '/'
    return u
relink = lambda s: re.sub(r'href="([^"]+)"', lambda m: f'href="{fix(m[1])}"', s)
def product(p):
    r = {'slug': p['slug'], 'title': p['title'], 'cats': [CATS[c] for c in p['cats']], 'badge': '', 'imgs': [], 'desc': [], 'facts': [], 'spec': [], 'items': [], 'seats': [], 'links': []}
    sec = ''
    for b in p['blocks']:
        if 'h3' in b: sec = b['h3']
        elif 'img' in b: r['imgs'].append(b)
        elif 'label' in b: r['badge'] = b['label']
        elif 'table' in b: r['spec'] += b['table']
        elif 'btn' in b:
            if 'shoplist' not in b['btn']: r['links'].append(relink(b['btn']))
        elif 'p' in b:
            if re.match(r'販売(予定)?期間|取扱店舗', b['p']): r['facts'] = b['p'].split('<br>')
            else: r['desc'].append(b['p'])
        elif 'item' in b:
            if sec == '座席':
                r['seats'] = [{'img': i, 'cap': c['p']} for i, c in zip(b['imgs'], [x for x in b['item'] if 'p' in x])]; continue
            it = {'name': '', 'lines': [], 'opts': b['opts'], 'imgs': b['imgs'], 'buy': False}; r['items'].append(it)
            for x in b['item']:
                if 'label' in x:
                    n, *rest = x['label'].split('<br>')
                    if it['name'] and not it['lines']: it['lines'].append(n)
                    elif it['name']:  # a second product in the same block (soba, large)
                        it = {'name': n, 'lines': [], 'opts': [], 'imgs': [], 'buy': False}; r['items'].append(it)
                    else: it['name'] = n
                    it['lines'] += rest
                elif 'p' in x: it['lines'] += x['p'].split('<br>')
                elif 'table' in x: it['lines'] += [f'{a}：{c}' for a, c in x['table']]
                elif 'form' in x: it['buy'] = True
    if p['slug'] == 'teuchi':  # one photo for both sizes; its caption says it shows the large one
        r['items'][1]['imgs'], r['items'][0]['imgs'] = r['items'][0]['imgs'], []
    return r
c = {'products': [product(p) for p in out['products']], 'pages': {}, 'news': []}
for s, p in out['pages'].items():
    if s != 'shoplist': c['pages'][s] = p
NEWS = {'202512-01': '2025-12-18', '202510-01': '2025-10-01', '202509-01': '2025-09-12', '202412-01': '2024-12-12', '202104-01': '2022-12-08', '202103-02': '2021-03-25', '202103-01': '2021-03-24', '202009-01': '2020-09-12'}
for s, d in NEWS.items():
    h = open(os.path.join(src, f'news_{s}.html')).read()
    body = re.search(r'(?s)<div class="postContents">(.*?)<!--/postContents-->', h)[1]
    c['news'].append({'slug': s, 'date': d, 'title': clean(re.search(r'(?s)heading-primary">(.*?)</h1>', h)[1]), 'blocks': json.loads(json.dumps(parse(body)))})
def links(o):
    if isinstance(o, str): return relink(o)
    if isinstance(o, list): return [links(x) for x in o]
    if isinstance(o, dict): return {k: links(v) for k, v in o.items()}
    return o
json.dump(links(c), open('content/content.json', 'w'), ensure_ascii=False, indent=1)
