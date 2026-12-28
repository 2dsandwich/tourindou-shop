# Lists every Japanese string the build translates (content/content.json), split into two files for translation.
import json, re
c = json.load(open('content/content.json')); a, b = [], []
def add(l, s):
    if s and re.search(r'[\u3040-\u9fff￥※]', s) and s not in a and s not in b: l.append(s)
for i, p in enumerate(c['products']):
    l = a if i < 9 else b
    for s in [p['title'], p['badge'], *[x.get('cap') for x in p['imgs']], *p['desc'], *p['facts'], *p['links']]: add(l, s)
    for r in p['spec']: [add(l, s) for s in r]
    for it in p['items']: [add(l, s) for s in [it['name'], *it['lines'], *it['opts']]]
    for s in p['seats']: add(l, s['cap'])
def blk(o, l):
    if isinstance(o, list): [blk(x, l) for x in o]
    elif isinstance(o, dict):
        for k, v in o.items():
            if k in ('p', 'h2', 'h3', 'h4', 'h5', 'btn', 'title'): add(l, v)
            elif k == 'table': [add(l, s) for r in v for s in r]
            elif k in ('blocks', 'item'): blk(v, l)
for s, p in c['pages'].items(): blk(p, b)
for n in c['news']: blk(n, a)
for n, l in (('a', a), ('b', b)): json.dump(l, open(f'content/todo-{n}.json', 'w'), ensure_ascii=False, indent=1); print(n, len(l), sum(map(len, l)))
