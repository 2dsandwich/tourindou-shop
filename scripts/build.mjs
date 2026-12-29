// Builds dist/ from content/, graded/ (photos in one look, made by scripts/photos.py) and photos/. `node scripts/build.mjs`: opens from a folder.
// For the web: SITE=https://www.tourindou100.jp (the real address), or ROOT=/tourindou-shop/ (the demo in a subfolder). No dependencies; macOS sips makes the AVIF files.
import { readFileSync, writeFileSync, mkdirSync, rmSync, cpSync, existsSync, readdirSync } from 'node:fs';
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { promisify } from 'node:util';
import { availableParallelism } from 'node:os';
import { addJaBreaks } from './ja-breaks.mjs';
import { shop } from './shop.mjs';
import { recruit } from './recruit.mjs';

process.chdir(new URL('..', import.meta.url).pathname);
const json = (f) => JSON.parse(readFileSync(`content/${f}`, 'utf8'));
const site = json('site.json'), { products, pages, news } = json('content.json'), dict = json('en.json'), jobs = json('jobs.json'), prices = json('prices.json'), codes = json('codes.json');
shop.season = site.season;
// News written as text files (お知らせ/書き方.md) come first. Their address is their date: /custom/20261228/
for (const f of readdirSync('お知らせ').map((x) => x.normalize('NFC')).filter((x) => x[0] !== '.' && x !== '書き方.md').sort()) {
  const stop = (why) => { throw Error(`お知らせ/${f}: ${why}`); };
  const [, day, file] = f.match(/^(\d{4}-\d\d-\d\d)[\s_]*(.+)\.txt$/i) || []; if (!file || Number.isNaN(Date.parse(day)) || !new Date(day).toISOString().startsWith(day)) stop('名前は「2026-12-28 題名.txt」の形にしてください');
  const wide = (x) => x.replace(/[&<>]/g, (c) => ({ '&': '＆', '<': '＜', '>': '＞' })[c]), name = wide(file);
  const raw = readFileSync(`お知らせ/${f}`), two = { fffe: 'utf-16le', feff: 'utf-16be' }[raw.toString('hex', 0, 2)];
  let typed; try { typed = new TextDecoder(two || 'utf-8', { fatal: true }).decode(raw); } catch { typed = new TextDecoder('shift_jis').decode(raw); }   // Windows may write any of these
  if (/[\0\uFFFD]/.test(typed)) stop('文字を読めません。「標準テキスト」で保存してください');
  const [ja, en, more] = typed.replace(/\r\n?/g, '\n').split(/^[ \t　]*English[ \t]*[:：]/mi).map((x) => x.trim().replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]));
  if (more !== undefined) stop('「English:」は1つだけにしてください');
  const paras = (x) => x.split(/\n\s*\n/).map((y) => y.trim().replace(/\n\s*/g, '<br>')).filter(Boolean), post = (title, x) => ({ title, blocks: paras(x).map((p) => ({ p })) });
  const own = post(name, ja), [title, ...rest] = (en || '').split('\n'), told = en ? post(wide(title.trim()), rest.join('\n')) : own;
  if (told.blocks.length !== own.blocks.length) stop(`日本語と英語の段落の数が違います（${own.blocks.length} と ${told.blocks.length}）`);
  [told.title, ...told.blocks.map((b) => b.p)].forEach((x) => { dict[x] ??= x; });
  const same = news.filter((x) => x.date === day && x.written).length;
  news.push({ slug: day.replace(/-/g, '') + (same ? `-${same + 1}` : ''), date: day, ...own, en: told, written: true });
}
news.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
// The real address sells through the shop's present cart (ショップメーカー), with the same forms and codes as the site before it.
// Without SITE the cart and the order are a sample that works in the browser alone.
const { SITE, ROOT } = process.env, web = SITE || ROOT, ORDER = 'https://www.shopmaker.jp/pro/order.cgi', USER = 'cp011672';
Object.assign(shop, { live: !!SITE, sample: ROOT && !SITE });
const tidy = (s) => (web ? s.replace(/(href="|\$\{p\})index\.html/g, (m, a) => (a === '${p}' ? a : `${a}./`)).replace(/\/index\.html/g, '/') : s);   // on the web a page's address is its folder
const tone = existsSync('content/tone.json') ? json('tone.json') : {};   // the shop's wording put in a quieter tone; content.json and site.json keep the original
// Sold in boxes = belongs under お菓子の詰合せ
products.forEach((p) => { if (!p.cats.includes('assorted') && p.items.some((i) => i.buy)) p.cats.push('assorted'); });
const bySlug = Object.fromEntries(products.map((p) => [p.slug, p]));
const cats = { ...site.cats, ...site.extraCats };
// The width limit is for long paragraphs. One that fits the page on a single line goes without it, so it does not wrap for nothing.
const ems = (s) => [...s.replace(/<[^>]+>/g, '').replace(/&\w+;/g, 'x')].reduce((w, c) => w + (c > '\u2000' ? 1 : 0.48), 0);
const oneLine = (html) => html.replace(/<p(?: class="(intro)")?>(.*?)<\/p>/g, (m, c, s) => (ems(s) < 71 && !s.includes('<br') ? `<p class="${c ? `${c} ` : ''}one">${s}</p>` : m));
const version = createHash('md5').update(readFileSync('assets/fonts.css')).update(readFileSync('assets/style.css')).update(readFileSync('assets/site.js')).update(readFileSync('assets/shop.js')).update(readFileSync('assets/order.js')).update(readFileSync('content/codes.json')).update(readFileSync('content/content.json')).digest('hex').slice(0, 8); // a new page never meets an old stylesheet
// Simple Icons (CC0)
const ICONS = {"Instagram": "M7.0301.084c-1.2768.0602-2.1487.264-2.911.5634-.7888.3075-1.4575.72-2.1228 1.3877-.6652.6677-1.075 1.3368-1.3802 2.127-.2954.7638-.4956 1.6365-.552 2.914-.0564 1.2775-.0689 1.6882-.0626 4.947.0062 3.2586.0206 3.6671.0825 4.9473.061 1.2765.264 2.1482.5635 2.9107.308.7889.72 1.4573 1.388 2.1228.6679.6655 1.3365 1.0743 2.1285 1.38.7632.295 1.6361.4961 2.9134.552 1.2773.056 1.6884.069 4.9462.0627 3.2578-.0062 3.668-.0207 4.9478-.0814 1.28-.0607 2.147-.2652 2.9098-.5633.7889-.3086 1.4578-.72 2.1228-1.3881.665-.6682 1.0745-1.3378 1.3795-2.1284.2957-.7632.4966-1.636.552-2.9124.056-1.2809.0692-1.6898.063-4.948-.0063-3.2583-.021-3.6668-.0817-4.9465-.0607-1.2797-.264-2.1487-.5633-2.9117-.3084-.7889-.72-1.4568-1.3876-2.1228C21.2982 1.33 20.628.9208 19.8378.6165 19.074.321 18.2017.1197 16.9244.0645 15.6471.0093 15.236-.005 11.977.0014 8.718.0076 8.31.0215 7.0301.0839m.1402 21.6932c-1.17-.0509-1.8053-.2453-2.2287-.408-.5606-.216-.96-.4771-1.3819-.895-.422-.4178-.6811-.8186-.9-1.378-.1644-.4234-.3624-1.058-.4171-2.228-.0595-1.2645-.072-1.6442-.079-4.848-.007-3.2037.0053-3.583.0607-4.848.05-1.169.2456-1.805.408-2.2282.216-.5613.4762-.96.895-1.3816.4188-.4217.8184-.6814 1.3783-.9003.423-.1651 1.0575-.3614 2.227-.4171 1.2655-.06 1.6447-.072 4.848-.079 3.2033-.007 3.5835.005 4.8495.0608 1.169.0508 1.8053.2445 2.228.408.5608.216.96.4754 1.3816.895.4217.4194.6816.8176.9005 1.3787.1653.4217.3617 1.056.4169 2.2263.0602 1.2655.0739 1.645.0796 4.848.0058 3.203-.0055 3.5834-.061 4.848-.051 1.17-.245 1.8055-.408 2.2294-.216.5604-.4763.96-.8954 1.3814-.419.4215-.8181.6811-1.3783.9-.4224.1649-1.0577.3617-2.2262.4174-1.2656.0595-1.6448.072-4.8493.079-3.2045.007-3.5825-.006-4.848-.0608M16.953 5.5864A1.44 1.44 0 1 0 18.39 4.144a1.44 1.44 0 0 0-1.437 1.4424M5.8385 12.012c.0067 3.4032 2.7706 6.1557 6.173 6.1493 3.4026-.0065 6.157-2.7701 6.1506-6.1733-.0065-3.4032-2.771-6.1565-6.174-6.1498-3.403.0067-6.156 2.771-6.1496 6.1738M8 12.0077a4 4 0 1 1 4.008 3.9921A3.9996 3.9996 0 0 1 8 12.0077", "Facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z"};
// Material Symbols (Apache 2.0)
const GLOBE = 'M11.99 2C6.47 2 2 6.48 2 12s4.47 10 9.99 10C17.52 22 22 17.52 22 12S17.52 2 11.99 2zm6.93 6h-2.95c-.32-1.25-.78-2.45-1.38-3.56 1.84.63 3.37 1.91 4.33 3.56zM12 4.04c.83 1.2 1.48 2.53 1.91 3.96h-3.82c.43-1.43 1.08-2.76 1.91-3.96zM4.26 14C4.1 13.36 4 12.69 4 12s.1-1.36.26-2h3.38c-.08.66-.14 1.32-.14 2 0 .68.06 1.34.14 2H4.26zm.82 2h2.95c.32 1.25.78 2.45 1.38 3.56-1.84-.63-3.37-1.9-4.33-3.56zm2.95-8H5.08c.96-1.66 2.49-2.93 4.33-3.56C8.81 5.55 8.35 6.75 8.03 8zM12 19.96c-.83-1.2-1.48-2.53-1.91-3.96h3.82c-.43 1.43-1.08 2.76-1.91 3.96zM14.34 14H9.66c-.09-.66-.16-1.32-.16-2 0-.68.07-1.35.16-2h4.68c.09.65.16 1.32.16 2 0 .68-.07 1.34-.16 2zm.25 5.56c.6-1.11 1.06-2.31 1.38-3.56h2.95c-.96 1.65-2.49 2.93-4.33 3.56zM16.36 14c.08-.66.14-1.32.14-2 0-.68-.06-1.34-.14-2h3.38c.16.64.26 1.31.26 2s-.1 1.36-.26 2h-3.38z';
const CART = 'M7 18c-1.1 0-1.99.9-1.99 2S5.9 22 7 22s2-.9 2-2-.9-2-2-2zM1 2v2h2l3.6 7.59-1.35 2.45c-.16.28-.25.61-.25.96 0 1.1.9 2 2 2h12v-2H7.42c-.14 0-.25-.11-.25-.25l.03-.12.9-1.63h7.45c.75 0 1.41-.41 1.75-1.03l3.58-6.49c.08-.14.12-.31.12-.48 0-.55-.45-1-1-1H5.21l-.94-2H1zm16 16c-1.1 0-1.99.9-1.99 2s.89 2 1.99 2 2-.9 2-2-.9-2-2-2z';
const SEARCH = 'M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z';
const SEASONS = ['autumn', 'winter', 'christmas'];
const esc = (s) => s.replace(/&(?!\w+;|#)/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
// One spelling of the shops' names, whatever the older texts say
const names = (s) => s.replace(/陌草園店/g, '陌草園').replace(/(上野|青山)本店/g, '$1店');
const plain = (s) => s.replace(/<br>/g, ' ').replace(/<[^>]+>/g, '');

// ---- photos: every one used gets AVIF at up to three widths and at its own (1414 at most). A photo of the opening slides is made once more for them, larger and finer
const used = new Map(), run = promisify(execFile);
function photo(f, slide) {
  const key = slide ? `${f} ${slide}` : f;
  if (!used.has(key)) {
    const graded = `graded/${f.replace(/\.\w+$/, '')}.jpg`, file = f.startsWith('noren/') ? f : existsSync(graded) ? graded : `photos/${f}`;   // scripts/photos.py
    const out = execFileSync('sips', ['-g', 'pixelWidth', '-g', 'pixelHeight', file], { encoding: 'utf8' });
    const [w, h] = [...out.matchAll(/pixel\w+: (\d+)/g)].map((m) => +m[1]);
    const even = (x) => 2 * Math.round(x / 2), tall = slide === 'tall';              // sips AVIFs with an odd side draw blank in Chrome
    const id = createHash('md5').update(readFileSync(file)).digest('hex').slice(0, 10), big = 2 * Math.floor(Math.min(w, slide ? 2360 : f === site.hero.img ? 1520 : file === f ? 2400 : 1414) / 2);
    const q = slide ? '92' : '62';   // smooth backdrops show blocks sooner
    // A phone held upright shows only the middle third of a slide: it gets that part, as sharp as before
    const cut = tall && even(h * 2 / 3);
    used.set(key, { file, cut, id: id + (q === '62' ? '' : q) + (tall ? 't' : ''), q, w, h, sizes: tall ? [even(big * cut / w)] : slide ? [big] : [...[600, 800, 1200].filter((x) => x * 1.1 < big), big], tall: (x) => even(x * h / (cut || w)) });
  }
  return used.get(key);
}
async function makePhotos() {
  mkdirSync('.cache', { recursive: true });
  const jobs = [...used].flatMap(([f, p]) => p.sizes.map((w) => [p.file, `.cache/${p.id}-${w}.avif`, w, p.tall(w), p.q, p.cut && ['-c', String(p.h), String(p.cut)]])).filter(([, o]) => !existsSync(o));
  await Promise.all(Array.from({ length: Math.min(6, availableParallelism()) }, async () => {
    for (let j; (j = jobs.pop());) {
      if (j[5]) { await run('sips', ['-s', 'format', 'png', ...j[5], j[0], '--out', `${j[1]}.png`]); j[0] = `${j[1]}.png`; }
      await run('sips', ['-s', 'format', 'avif', '-s', 'formatOptions', j[4], '--resampleHeightWidth', String(j[3]), String(j[2]), j[0], '--out', j[1]]);
      if (j[5]) rmSync(j[0]);
    }
  }));
  mkdirSync('dist/img');
  for (const p of used.values()) for (const w of p.sizes) cpSync(`.cache/${p.id}-${w}.avif`, `dist/img/${p.id}-${w}.avif`);
}

// ---- fonts: the files a page needs are asked for together with its style sheet, not after it. In Chrome only: Safari then loads each one twice
const faces = [...readFileSync('assets/fonts.css', 'utf8').matchAll(/url\((.*?)\).*?unicode-range:([^}]*)/g)].map((m) => [m[1], new Set(m[2].split(',').map((u) => String.fromCodePoint(parseInt(u.slice(2), 16))))]);
function preload(html, up) {
  const text = new Set(html.slice(html.indexOf('<body')).replace(/<(script|style|iframe|select)[^]*?<\/\1>|<(li|section|div)[^>]* hidden[^>]*>[^]*?<\/\2>|<\/summary>[^]*?<\/details>|<[^>]+>/g, ''));
  const links = faces.filter(([, has]) => [...text].some((c) => c > ' ' && has.has(c))).map(([f]) => `<link rel="preload" href="${up}${f}" as="font" type="font/woff2" crossorigin>`).join('');
  return links && `<script>"prerendering" in document&&document.head.insertAdjacentHTML('beforeend','${links}')</script>\n`;
}

// ---- one language
const paths = [];                                            // for the sitemap
function build(lang) {
  const L = lang === 'ja' ? 0 : 1, ui = site.ui[lang], out = [];
  const calm = (s) => (Array.isArray(s) ? s.map(calm) : tone[s] ?? s);
  const t = (s) => { if (!s) return s; if (!L) return calm(s); if (/[\u3040-\u9fff￥]/.test(s) && !dict[s]) throw Error(`No English for: ${s}`); return (dict[s] ?? s).replace(/[\u3040-\u30ff\u4e00-\u9fff]+(?: [\u4e00-\u9fff]+)*/g, '<span lang="ja">$&</span>'); };
  const n = (o) => (L ? o.en : calm(o.ja));
  const posts = news.map((x) => (L ? { ...x, ...x.en } : x));
  let up = '';                                             // path from the current page to dist/
  const base = L ? 'en/' : '';
  const url = (p) => { if (p.startsWith('https:')) return p; const [a, h] = p.split('#'); return `${up}${base}${a.slice(1)}index.html${h ? `#${h}` : ''}`; };
  // Links inside texts: this site's pages become relative; pages the live site itself has lost keep their live address.
  const known = new Set();
  const text = (s) => t(s).replace(/(?<![\d-])0\d{1,3}-\d{3,4}-\d{4}(?![^<]*<\/a>)/g, tel).replace(/href="(\/[^"]*)"/g, (m, p) => `href="${known.has(p) ? url(p) : `https://www.tourindou100.jp${p}`}"`);
  const img = (f, alt, sizes, { eager, slide, cls = '' } = {}) => {
    const p = photo(f, slide), src = (w) => `${up}img/${p.id}-${w}.avif`;
    const tag = `<img${cls ? ` class="${cls}"` : ''} src="${src(p.sizes.at(-1))}"${p.sizes[1] ? ` srcset="${p.sizes.map((w) => `${src(w)} ${w}w`).join(', ')}" sizes="${sizes}"` : ''} alt="${esc(alt)}" width="${p.w}" height="${p.h}"${eager ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
    if (!slide) return tag;
    const s = photo(f, 'tall');
    return `<picture><source media="(max-aspect-ratio: 2/3)" srcset="${up}img/${s.id}-${s.sizes[0]}.avif">${tag}</picture>`;
  };
  const addr = (s) => s.addr[L].replace(/[\d丁目-]+$/, '<span class="nw">$&</span>');
  const tel = (no) => `<a href="tel:${no.replace(/-/g, '')}">${no}</a>`;

  // ---- prices: the lowest one on a card
  const yen = (s) => [...s.matchAll(/[￥¥]([\d,]+)/g)].map((m) => +m[1].replace(',', ''));
  const priceTag = (p, items = p.items) => {
    const all = items.flatMap((i) => [...i.lines, ...i.opts].flatMap(yen)), low = Math.min(...all);
    const s = `${L ? '¥' : '￥'}${low.toLocaleString('en-US')}`;
    return new Set(all).size > 1 ? ui.from.replace('{}', s) : s;
  };
  const cover = (p) => site.covers[p.slug] || p.imgs[0].img;
  const card = (p, h = 'h3', sizes = '(min-width:1024px) 266px, 44vw', li = '', price = priceTag(p), eager) => `<li${li}${site.season[p.slug] ? ` data-season="${site.season[p.slug].join(' ')}"` : ''}><a class="card" href="${url(`/${p.slug}/`)}"><span class="pic">${img(cover(p), '', sizes, { eager })}</span>
<${h}><span>${t(p.title)}</span></${h}><p class="price">${price}</p>${codes[p.slug] ? '' : `<p class="limit">${ui.shoponly}</p>`}</a></li>`;
  const cards = (list, h) => `<ul class="cards">${list.map((p) => card(p, h)).join('\n')}</ul>`;
  const inOrder = (f) => site.order.map((s) => bySlug[s]).filter(f);

  const MAIN = ['kika', 'kiwami', 'monaka', 'yakigashi', 'sao', 'wajelly', 'keichou', 'assorted', 'other'];
  // data-cat: on a list page, site.js switches the list in place instead of loading the next page.
  const catLink = (k, attrs = '') => `<li><a href="${url(k === 'all' ? '/wagashi/' : `/category/${k}/`)}" data-cat="${k}"${attrs}>${k === 'all' ? ui.all : n(cats[k])}</a></li>`;
  const catRow = (cur) => {
    const season = SEASONS.includes(cur) || cur === 'kika';
    const item = (k) => catLink(k, k === cur || (k === 'kika' && season) ? ' aria-current="page"' : '');
    return `<nav class="tabs" aria-label="${ui.wagashi}"><ul>${['all', ...MAIN].map(item).join('')}</ul><ul class="sub"${season ? '' : ' hidden'}>${SEASONS.map(item).join('')}</ul></nav>`;
  };
  const sum = (p) => (L ? p.replace('￥', '¥') : p);
  const say = (p) => esc(p[L]).replace(/\n/g, '<br>').replace(/(?<![\d-])0\d{1,3}-\d{3,4}-\d{4}/g, tel);
  // The thirteen gift boxes of the printed price list: on that page, and under お菓子の詰合せ
  const boxes = (k) => `<section class="wrap"${k ? ` data-only="assorted"${k === 'assorted' ? '' : ' hidden'}` : ''}><h2>${say(prices.sheet2.h)}${k ? `<small>${ui.asof}</small>` : ''}</h2><ul class="cards boxes">${prices.sheet2.boxes.map((x) => `<li>${img(x.img, '', '(min-width:1024px) 266px, 44vw')}<h3><b>${x.no}.&nbsp;</b>${say(x.contents)}</h3><p class="price">${sum(x.price)}</p><p class="limit">${[x.allergens, x.note].filter(Boolean).map(say).join('<br>')}</p></li>`).join('\n')}</ul>${k ? `<p class="end"><a class="btn" href="${url('/how_to_order/')}">${ui.order}</a> <a class="btn" href="${url('/shoplist/')}">${ui.shops}</a></p>` : ''}</section>`;
  // Every list page holds all the sweets and hides the ones outside its category.
  const kinds = MAIN.map((k) => [k, inOrder((p) => p.cats.includes(k) && (k !== 'assorted' || !p.cats.some((c) => c !== k && MAIN.includes(c))))]).filter(([, l]) => l.length);
  const own = (p, g) => p.cats.find((c) => MAIN.includes(c)) === g;   // 商品一覧 repeats a sweet under each of its kinds; the other lists show it once
  const shown = (p, g, k) => k === 'all' || (own(p, g) && p.cats.includes(k));
  const twoPrices = (p) => { const one = priceTag(p), sets = p.items.filter((i) => i.buy), set = sets.length ? priceTag(p, sets) : one; return one === set ? one : `<span class="one">${one}</span><span class="set">${set}</span>`; };   // under お菓子の詰合せ, the price of its sets
  const list = (k) => { let seen = 0; return `${head(k === 'all' ? ui.wagashi : n(cats[k]))}<div class="wrap">${catRow(k)}<ul class="cards${k === 'all' ? '' : ' one-kind'}${k === 'assorted' ? ' sets' : ''}" data-list="${k}">${kinds.map(([g, l]) => `<li class="kind" data-in="all"${k === 'all' ? '' : ' hidden'}><h2>${n(cats[g])}</h2></li>${l.map((p) => card(p, 'h3', '(min-width:1024px) 340px, 44vw', ` data-in="all${own(p, g) ? ` ${p.cats.join(' ')}` : ''}"${shown(p, g, k) ? '' : ' hidden'}`, twoPrices(p), shown(p, g, k) && seen++ < 4)).join('\n')}`).join('\n')}</ul></div>${boxes(k)}`; };   // the first four photos are on the first screen
  const more = (p, label) => `<a class="btn" href="${url(p)}">${label}</a>`;
  const dl = (rows, cls = 'facts') => `<dl class="${cls}">${rows.map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('')}</dl>`;

  // ---- page shell
  function page(path, title, body, { cls = '', desc = '' } = {}) {
    known.add(path); if (!/404|search/.test(path)) paths.push(base + path.slice(1));
    out.push(() => {
      up = '../'.repeat((base + path.slice(1)).split('/').length - 1);
      const html = typeof body === 'function' ? body() : body, name = n(site.name);
      const nav = [['/wagashi/', ui.wagashi], ['/hto_online/', ui.online], ['/shoplist/', ui.shops], ['/aboutus/', ui.about], ['/custom/', ui.news], ['/faq/', ui.faq], ['/recruit/', ui.recruit]];
      const on = (p) => (p === path ? ' aria-current="page"' : path.startsWith(p) || (p === '/wagashi/' && (path.startsWith('/category/') || bySlug[path.slice(1, -1)])) ? ' aria-current="true"' : '');
      const links = nav.map(([p, l]) => `<li><a href="${url(p)}"${on(p)}>${l}</a></li>`).join('');
      const other = `<a href="${up}${L ? '' : 'en/'}${path.slice(1)}index.html" lang="${L ? 'ja' : 'en'}" hreflang="${L ? 'ja' : 'en'}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${GLOBE}"/></svg><span>${ui.lang_other}</span></a>`;
      // Menu under 桃林堂の和菓子: every category with its sweets, and what a buyer looks up
      const mega = `<div class="drop"><div class="wrap"><ul class="mega">${MAIN.map((k) => `${catLink(k).slice(0, -5)}<ul>${k === 'assorted' ? '' : cats[k].list.filter((i) => i[2]).map((i) => `<li><a href="${url(i[2])}"><span>${i[L].replace(/ など| and others/, '')}</span></a></li>`).join('')}</ul></li>`).join('')}</ul>
<div><p>${ui.info}</p><ul>${[['/wagashi/', ui.all], ['/hto_online/', ui.online], ['/how_to_order/', ui.order], ['/t_tearoom_info/', ui.tearoom]].map(([p, l]) => `<li><a href="${url(p)}"><span>${l}</span></a></li>`).join('')}</ul></div></div></div>`;
      const sweet = bySlug[path.slice(1, -1)], side = path.startsWith('/custom/') && path !== '/custom/' ? `<p class="side"><a href="${url('/custom/')}">${ui.news}</a></p>` : '';
      const foot = [['/concept/', L ? 'Everything about Tourindou' : '桃林堂のすべて'], ['/t_tearoom_info/', ui.tearoom], ['/price-list_y/', ui.prices], ['/how_to_order/', ui.order], ['/hto_online/', ui.online], ['/contactus/', ui.contact], ['/rights/', ui.rights], ['/specified_commercial_transactions_law/', ui.law], ['/recruit/', ui.recruit]];
      const doc = `<!DOCTYPE html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title ? `${plain(title)} | ${name}` : `${name} | ${n(site.suffix)}`)}</title>
${desc ? `<meta name="description" content="${esc(plain(desc))}">\n` : ''}${SITE && path !== '/404/' ? `<link rel="canonical" href="${SITE}/${base}${path.slice(1)}">\n${[['ja', ''], ['en', 'en/'], ['x-default', '']].map(([l, b]) => `<link rel="alternate" hreflang="${l}" href="${SITE}/${b}${path.slice(1)}">`).join('')}
<meta property="og:title" content="${esc(plain(title || name))}"><meta property="og:site_name" content="${esc(name)}"><meta property="og:type" content="website"><meta property="og:url" content="${SITE}/${base}${path.slice(1)}"><meta property="og:image" content="${SITE}/share.jpg">${desc ? `<meta property="og:description" content="${esc(plain(desc))}">` : ''}<meta name="twitter:card" content="summary_large_image">` : '<meta name="robots" content="noindex">'}
<meta name="theme-color" content="#FFFFFF">
<link rel="icon" href="${up}favicon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="${up}apple-touch-icon.png">
<link rel="stylesheet" href="${up}style.css?v=${version}">
<script>((e,c)=>{c.add('loading');window.giveUp=setTimeout(()=>window.pageIn?pageIn():c.remove('loading'),4000);(window.asLeft=()=>{if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;let h='';try{h=sessionStorage.getItem('tourindou-head')||''}catch{}c.toggle('scrolled',h[0]==='s');e.dataset.at=h&&(h.endsWith(e.lang)?h.slice(-3,-2):'x')})();document.addEventListener('prerenderingchange',asLeft)})(document.documentElement,document.documentElement.classList)</script>
<script type="speculationrules">{"prerender":[{"where":{"href_matches":"/*"},"eagerness":"moderate"}]}</script>
<script src="${up}shop.js?v=${version}" defer></script>${SITE ? '' : `<script src="${up}${base}catalog.js?v=${version}" defer></script><script src="${up}order.js?v=${version}" defer></script>`}<script src="${up}site.js?v=${version}" defer></script>
</head>
<body${cls ? ` class="${cls}"` : ''}>
<a class="skip" href="#main">${ui.skip}</a>
<header class="masthead">
<a class="mark" href="${url('/')}" aria-label="${esc(name)}"><img src="${up}emblem.svg" alt="" width="892" height="646"><span><img src="${up}logo.svg" alt="" width="2301" height="498"></span></a>
<nav class="nav"><ul>${links.replace(/<li><a [^>]*>[^<]*<\/a><\/li>$/, '').replace(/<a (.*?)<\/a><\/li>/, `<a data-cat="all" $1<svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 1.5 6 6l4.5-4.5"/></svg></a>${mega}</li>`)}</ul></nav>
<p class="util"><a class="find" href="${url('/search/')}" title="${ui.search}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${SEARCH}"/></svg><span>${ui.search}</span></a>${other}<a class="cart" href="${SITE ? `${ORDER}?user=${USER}&amp;rm=html&amp;rmode=1&amp;smode=ip` : url('/cart/')}" aria-label="${ui.cart}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${CART}"/></svg><span>${ui.cart_short}</span><b hidden></b></a></p>
<details class="menu"><summary aria-label="${ui.menu}" data-close="${ui.close}"><span></span></summary>
<nav aria-label="${ui.menu}"><ul>${links}</ul><ul class="small"><li>${other}</li><li><a href="${url('/search/')}">${ui.search}</a></li>${foot.filter(([p]) => !/recruit|rights|law|price-list|hto_online/.test(p)).map(([p, l]) => `<li><a href="${url(p)}">${l}</a></li>`).join('')}</ul></nav></details>
</header>
<main class="main${cls === 'home' || sweet ? '' : ' inner'}" id="main">
${side}${html}
</main>
<footer class="footer"><div class="wrap">
<div class="foot-name"><img src="${up}emblem.svg" alt="" width="892" height="646"></div>
<ul class="foot-shops">${site.regions.flatMap((r) => r.shops).map((s) => `<li><a href="${url(`/shoplist/#${s.id}`)}">${n(s)}</a> ${tel(s.tel)}</li>`).join('')}</ul>
<ul class="foot-links">${foot.map(([p, l]) => `<li><a href="${url(p)}"><span>${l}</span></a></li>`).join('')}</ul>
<ul class="social">${Object.entries(site.social).map(([k, v]) => `<li><a href="${v}" aria-label="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[k]}"/></svg></a></li>`).join('')}</ul>
<p class="copy" lang="ja">© 2020 風土菓 桃林堂</p>
</div></footer>
<a class="top-link" href="#" aria-label="${ui.top}"><svg viewBox="0 0 12 8" aria-hidden="true"><path d="M1.5 6.5 6 2l4.5 4.5"/></svg></a>
</body>
</html>`;
      mkdirSync(`dist/${base}${path.slice(1)}`, { recursive: true });
      const full = web ? doc.replace('<link rel="stylesheet"', () => `${preload(doc.replace(mega, ''), up)}<link rel="stylesheet"`) : doc;   // from a folder, a browser refuses to preload fonts
      writeFileSync(`dist/${base}${path.slice(1)}index.html`, tidy(addJaBreaks(names(oneLine(L ? full.replace(/>[^<]+</g, (s) => s.replace(/(\w)'(?=\w|\s)/g, '$1’')) : full)))));
    });
  }
  const head = (title) => `<h1 class="side">${title}</h1>`;
  const prose = (blocks) => blocks.map((b) => b.p ? `<p>${text(b.p)}</p>` : b.h3 ? `<h2>${text(b.h3)}</h2>` : b.h4 ? `<h2>${text(b.h4)}</h2>`
    : b.btn ? `<p>${text(b.btn).replace('<a ', '<a class="btn" ')}</p>` : b.img ? img(b.img, '', '260px', { cls: 'seal' }) : b.table ? dl(b.table.map((r) => r.map(text)), 'facts doc').replace('https://www.tourindou100.jp/contactus/', `<a href="${url('/contactus/')}">$&</a>`) : '').join('\n');
  const date = (d) => { const [y, m, a] = d.split('-').map(Number); return `<time datetime="${d}">${L ? new Date(Date.UTC(y, m - 1, a)).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }) : `${y}年${m}月${a}日`}</time>`; };
  const newsList = (list) => `<ul class="news">${list.map((x) => `<li>${date(x.date)}<a href="${url(`/custom/${x.slug}/`)}"><span>${t(x.title)}</span></a></li>`).join('')}</ul>`;
  const shops = site.regions.flatMap((r) => r.shops);

  // ---- home
  const noren = () => `<div class="noren">${img('noren/out/noren-wide.png', '', '1200px', { cls: 'r0' })}${[1, 2].map((r) => img(`noren/out/noren-phone-${r}.png`, '', '100vw', { cls: `r${r}` })).join('')}${Object.entries(site.cats).map(([k, c]) => `<div class="panel"><a class="cloth" href="${url(`/category/${k}/`)}"${L ? ` aria-label="${c.en}"` : ''}><span lang="ja">${c.ja}</span></a>${L ? `<a class="under" href="${url(`/category/${k}/`)}" tabindex="-1" aria-hidden="true"><span>${c.en}</span></a>` : ''}
<ul>${c.list.map((i) => [i[L].replace(/ (※\S+|\* .+)/, ' <small>$1</small>'), i[2] || (/要ご予約/.test(i[0]) && '/contactus/')]).map(([x, to]) => `<li>${to ? `<a href="${url(to)}">${x}</a>` : x}</li>`).join('')}</ul></div>`).join('\n')}</div>`;
  const chevron = (d) => `<svg viewBox="0 0 12 20" aria-hidden="true"><path d="${d}"/></svg>`;
  const rail = (title, items) => `<section class="rail"><div class="wrap"><h2>${title}</h2></div><button type="button" class="arrow" data-go="-1" aria-label="${ui.prev}" disabled>${chevron('M10 1 1.5 10 10 19')}</button><ul>${items.map((p) => card(p, 'h3', '(min-width:1024px) 266px, 62vw')).join('\n')}</ul><button type="button" class="arrow" data-go="1" aria-label="${ui.next}">${chevron('M2 1l8.5 9L2 19')}</button></section>`;
  const story = (f, alt, title, body) => `<section class="wrap story">${img(f, alt, '(min-width:1024px) 680px, 90vw')}<div><h2>${title}</h2>${body}</div></section>`;
  page('/', '', () => `<section class="hero"><ul>${site.slides.map((s, i) => `<li data-tone="${s.tone}"${i ? '' : ' class="on"'}><a href="${url(s.href)}"${i ? ' tabindex="-1"' : ''}>${img(s.img, n(s), 'max(100vw, 150svh)', { eager: !i, slide: true })}<span>${n(s)}</span></a></li>`).join('')}</ul>
<div class="hero-nav" hidden>${site.slides.map((s, i) => `<button type="button" data-slide="${i}" aria-label="${n(s)}"${i ? '' : ' aria-current="true"'}></button>`).join('')}<button type="button" class="pause" aria-label="${ui.pause}" data-play="${ui.play}"></button></div></section>
<section class="wrap greeting"><div><h1>${n(site.name)}</h1><p>${n(site.hero).join('<br>').replace('100年', '<span class="tcy">100</span>年')}</p><a href="${url('/concept/')}">${ui.concept}</a></div>${img(site.hero.img, L ? 'Kotaiyaki in a bamboo basket' : '竹籠に盛った小鯛焼', '(min-width:1024px) 760px, 90vw')}</section>
<section class="wrap strip"><p>${tel(site.tel.no)} <span>${n(site.tel)}</span></p><p><a href="${url(site.notice.href)}">${n(site.notice)}</a></p></section>
<section class="wrap"><h2>${ui.reco}</h2><ul class="reco">${site.reco.map((s, i) => card(bySlug[s], 'h3', i ? '(min-width:1024px) 376px, 44vw' : '(min-width:1024px) 752px, 90vw')).join('')}</ul></section>
<section class="wrap-noren"><div class="wrap"><h2>${ui.products}</h2><p class="intro">${n(site.intro)}</p></div>${noren()}<p class="wrap end">${more('/hto_online/', ui.online).replace('class="btn"', 'class="btn primary"')}${more('/wagashi/', ui.all)}</p></section>
${rail(ui.wagashi, inOrder(() => true))}
${story('2023_09_★こだわり②（炊いている餡）.jpg', L ? 'Azuki beans simmering in the pot' : '炊いている餡', t(pages.concept.title), `<p>${text(pages.concept.blocks.find((b) => b.h3).h3)}</p>${more('/concept/', ui.more_concept)}`)}
<section class="band">${img('2020_06_陌草園店　外観-3.jpg', L ? 'Hakusoen, Yao' : '陌草園店', '100vw')}<div class="wrap split"><h2>${t(pages.aboutus.title)}</h2><div><p>${n(site.aboutText).replace(/前店・/g, '$&<wbr>')}</p>${more('/aboutus/', ui.more_about)}</div></div></section>
<section class="wrap"><h2>${ui.shops}</h2><ul class="cards shops4" lang="${lang}">${shops.map((s) => `<li><a class="card" href="${url(`/shoplist/#${s.id}`)}"><span class="pic">${img(s.img, '', '(min-width:1024px) 266px, 44vw', { cls: s.id })}</span><h3>${n(s)}</h3><p class="limit">${addr(s)}</p></a></li>`).join('')}</ul></section>
<section class="wrap split"><h2>${ui.news}</h2><div>${newsList(posts.slice(0, 3))}<p class="end"><a href="${url('/custom/')}">${ui.news_all}</a></p></div></section>`, { cls: 'home', desc: n(site.hero).join(' ') });

  // ---- wagashi: all, categories, products
  page('/wagashi/', ui.wagashi, () => list('all') + online.say, { desc: n(site.intro) });
  for (const k of Object.keys(cats)) page(`/category/${k}/`, n(cats[k]), () => list(k) + online.say);
  const isPrice = (l) => /^各?￥[\d,]+$/.test(l);
  const optRow = (o, id, i, code) => { const [a, b] = t(o).split(/\s*(?=[￥¥])/), row = `<span>${a.trim()}</span> <b>${b}</b>`; return id ? `<label class="opt"><input type="radio" name="${SITE && code ? 'number' : id}"${code ? ` value="${SITE ? code.match(/_[^_]+$/)[0] : code}"` : ''}${i ? '' : ' checked'}>${row}</label>` : `<div class="opt">${row}</div>`; };
  const item = (it, id, code, season) => {   // code: its order codes; undefined for what is never sold online (金時, 蕎麦)
    const solo = it.lines.filter(isPrice).length === 1 && !it.opts.length;
    const lines = it.lines.filter((l) => !(solo && isPrice(l)));
    return `<li class="item"><div class="pack">${it.imgs.map((f) => img(f, plain(t(it.name)), '(min-width:1200px) 200px, 104px')).join('')}</div>
<div class="item-text"><h3>${t(it.name)}</h3>${lines.map((l) => `<p${isPrice(l) ? ' class="price"' : ''}>${t(l)}</p>`).join('')}</div>
${it.buy && SITE ? `<form class="item-buy" action="${ORDER}"><input type="hidden" name="user" value="${USER}"><input type="hidden" name="number" value="${it.opts.length ? code[0].replace(/_[^_]+$/, '') : code[0]}">${it.opts.length === 1 ? `<input type="hidden" name="number" value="${code[0].match(/_[^_]+$/)[0]}">` : ''}` : '<div class="item-buy">'}${solo ? `<p class="price big">${t(it.lines.find(isPrice))}</p>` : ''}${it.opts.length === 1 ? optRow(it.opts[0]) : it.opts.length ? `<fieldset><legend>${ui.sets}</legend>${it.opts.map((o, i) => optRow(o, id, i, code?.[i])).join('')}</fieldset>` : ''}${it.buy ? `<div class="add"><label>${ui.qty}<input type="number"${SITE ? ' name="kosuu"' : ''} required min="1" max="999" value="1" inputmode="numeric"></label><button type="${SITE ? 'submit' : 'button'}" data-code="${code[0]}"${season ? ` data-season="${season.join(' ')}"` : ''}>${ui.add}</button></div>` : code ? `<p class="limit shoponly">${ui.shoponly}</p>` : ''}</${it.buy && SITE ? 'form' : 'div'}></li>`;
  };
  for (const p of products) {
    const mates = inOrder((q) => q !== p && q.cats[0] === p.cats[0]).slice(0, 4);
    page(`/${p.slug}/`, t(p.title), () => `<article class="product">
<div class="wrap top"><div class="shots">${p.imgs.map((i, k) => `<figure>${img(i.img, `${plain(t(p.title))}${i.cap ? '' : ` ${k + 1}`}`, '(min-width:1024px) 660px, 90vw', { eager: !k })}${i.cap ? `<figcaption>${t(i.cap)}</figcaption>` : ''}</figure>`).join('')}</div>
<div class="lead"${site.season[p.slug] ? ` data-season="${site.season[p.slug].join(' ')}"` : ''}><h1>${t(p.title)}</h1><p class="price from">${priceTag(p)}</p>${codes[p.slug] ? `<div class="buy"><p>${ui.online} <b>${priceTag(p, p.items.filter((i) => i.buy)).replace('From', 'from')}</b></p><p><a class="btn primary" href="#order">${ui.buy}</a></p></div>` : `<p class="limit">${ui.shoponly}</p>`}${p.badge ? `<p class="badge">${t(p.badge)}</p>` : ''}
${p.desc.map((d) => `<p>${text(d)}</p>`).join('')}${p.facts.length ? `<div class="when">${p.facts.map((f) => `<p>${t(f)}</p>`).join('')}</div>` : ''}<p class="go"><a class="btn" href="${url('/shoplist/')}">${ui.find}</a></p></div></div>
<section class="wrap" id="items"><h2>${ui.sizes}</h2><ul class="items">${p.items.map((it, i) => item(it, `${p.slug}-${i}`, codes[p.slug]?.[i], site.season[p.slug]).replace('<li class="item"', i === p.items.findIndex((x) => x.buy) ? '$& id="order"' : '$&')).join('\n')}</ul>${p.links.length ? `<p class="see">${p.links.map(text).join(' ')}</p>` : ''}<p class="see"><a href="${url('/how_to_order/')}">${ui.order}</a> <a href="${url('/specified_commercial_transactions_law/')}">${ui.law}</a></p></section>
${p.seats.length ? `<section class="wrap"><h2>${ui.seats}</h2><ul class="two">${p.seats.map((s) => `<li>${img(s.img, '', '(min-width:1024px) 564px, 90vw')}<p>${t(s.cap)}</p></li>`).join('')}</ul></section>` : ''}
${p.spec.length ? `<section class="wrap">${dl(p.spec.map((r) => r.map(t)), 'facts doc')}</section>` : ''}
${mates.length ? `<section class="wrap"><h2>${n(cats[p.cats[0]])}<small>${ui.others}</small></h2>${cards(mates)}</section>` : ''}</article>${online.say}`, { desc: t(p.desc[0] || p.title) });
  }

  // ---- shops
  page('/shoplist/', ui.shops, () => `${head(ui.shops)}
<div class="wrap"><nav class="tabs" aria-label="${ui.shops}"><ul>${shops.map((s) => `<li><a href="#${s.id}">${n(s)}</a></li>`).join('')}</ul></nav></div>
${site.regions.map((r) => `<section class="wrap region"><h2>${n(r)}</h2>
${r.shops.map((s) => `<article class="shop" id="${s.id}">${img(s.img, n(s), '(min-width:1024px) 564px, 90vw', { eager: s === shops[0], cls: s.id })}<h3>${n(s)}</h3>
<div>${dl([[ui.addr, addr(s)], [ui.tel, tel(s.tel)], [ui.hours, s.hours[L]], [ui.closed, s.closed[L]]])}
${s.tea || s.soba ? `<p class="see">${s.tea ? `<a href="${url(`/t_tearoom_info/#${s.id}`)}">${n(site.tea)}</a>` : ''} ${s.soba ? `<a href="${url('/teuchi/')}">${n(site.soba)}</a>` : ''}</p>` : ''}</div>
<details class="map"><summary>${ui.map}</summary><iframe src="${site.maps[s.map].replace(/&/g, '&amp;')}" title="${ui.map} ${n(s)}" loading="lazy"></iframe></details></article>`).join('\n')}</section>`).join('\n')}`, { desc: shops.map(n).join(L ? ', ' : '、') });

  // ---- texts
  const doc = (title, html) => `${head(title)}<div class="wrap prose">${html}</div>`;
  page('/concept/', t(pages.concept.title), () => { const [a, h, ...it] = pages.concept.blocks; return `${head(t(pages.concept.title))}<div class="wrap">${img(a.img, '', '100vw', { eager: true, cls: 'wide' })}<p class="say">${text(h.h3)}</p>
<ul class="rows">${it.map((b) => { const h5 = b.item.find((x) => x.h5).h5; return `<li>${img(b.imgs[0], '', '(min-width:1024px) 600px, 90vw')}<div><h2>${t(h5)}</h2>${b.item.filter((x) => x.p).map((x) => `<p>${text(x.p)}</p>`).join('')}</div></li>`; }).join('')}</ul></div>`; });
  page('/aboutus/', t(pages.aboutus.title), () => { const b = pages.aboutus.blocks; return `${head(t(pages.aboutus.title))}<div class="wrap">${img('2020_06_陌草園店　外観-3.jpg', L ? 'Hakusoen, Yao' : '陌草園店', '100vw', { eager: true, cls: 'wide' })}</div>
${[0, 2, 4].map((i) => `<section class="wrap split"><h2>${t(b[i].h3)}</h2><div>${text(b[i + 1].p).split('<br>').map((x) => `<p>${x}</p>`).join('')}</div></section>`).join('')}`; });
  page('/t_tearoom_info/', t(pages.t_tearoom_info.title), () => {
    const [h, a, b, ...rest] = pages.t_tearoom_info.blocks, groups = [];
    for (const x of rest) x.h2 ? groups.push({ h: x.h2, imgs: [] }) : groups.at(-1).imgs.push(x.img);
    const ids = ['ueno', 'hakusoen', 'yao'];
    return `${head(t(pages.t_tearoom_info.title))}<div class="wrap split"><h2>${t(h.h3)}</h2><div><p>${t(a.p)}</p><p>${t(b.p)}</p></div></div>
${[1, 2, 0].map((i) => { const g = groups[i], s = shops.find((x) => x.id === ids[i]); return `<section class="wrap" id="${ids[i]}"><h2>${t(g.h)}</h2>${dl([[ui.hours, s.hours[L]], [ui.closed, s.closed[L]]], 'facts tea')}<div class="mosaic n${g.imgs.length}">${g.imgs.map((f, k) => img(f, `${plain(t(g.h))} ${k + 1}`, k ? '(min-width:1024px) 376px, 44vw' : '(min-width:1024px) 752px, 90vw')).join('')}</div><p class="see"><a href="${url(`/shoplist/#${s.id}`)}">${ui.shops}</a></p></section>`; }).join('\n')}`; });
  page('/faq/', t(pages.faq.title), () => { const [a, ...b] = pages.faq.blocks; return `${head(t(pages.faq.title))}<p class="wrap intro">${text(a.p)}</p><div class="wrap faq">${b.filter((x) => x.h4).map((x) => `<details><summary><h2>${t(x.h4)}</h2></summary><p>${text(b[b.indexOf(x) + 1].p)}</p></details>`).join('')}</div>`; });
  for (const s of ['how_to_order', 'rights', 'specified_commercial_transactions_law']) page(`/${s}/`, t(pages[s].title), () => doc(t(pages[s].title), prose(pages[s].blocks)));
  page('/recruit/', ui.recruit, () => `${head(ui.recruit)}<div class="wrap">${img(site.jobs.img, L ? 'Inside the Hakusoen shop' : '陌草園店の店内', '100vw', { eager: true, cls: 'wide' })}<p class="say">${say(jobs.catch)}</p>
<nav class="tabs" aria-label="${ui.recruit}"><ul>${jobs.sections.map((s) => `<li><a href="#${s.id}">${say(s.h)}</a></li>`).join('')}</ul></nav></div>
${recruit({ jobs, L, say, dl, img })}`, { desc: jobs.catch[L] });
  page('/price-list_y/', ui.prices, () => `${head(ui.prices)}<div class="wrap"><p class="asof">${ui.asof}</p></div>
<section class="wrap"><h2>${say(prices.sheet1.h)}</h2><ul class="sheet">${prices.sheet1.items.map((x) => `<li><h3>${x.slug ? `<a href="${url(`/${x.slug}/`)}">${say(x.name)}</a>` : say(x.name)}</h3><p>${say(x.line)}</p><p class="limit">${[x.keeps, x.allergens].filter(Boolean).map(say).join('<br>')}</p>
${x.groups.map((g) => `${g.label ? `<h4>${say(g.label)}</h4>` : ''}${g.note ? `<p class="limit">${say(g.note)}</p>` : ''}${dl(g.rows.map(([a, b]) => [say(a), sum(b)]))}`).join('')}</li>`).join('\n')}</ul></section>
${boxes()}`);
  page('/custom/', ui.news, () => `${head(ui.news)}<div class="wrap">${newsList(posts)}</div>`);
  for (const x of posts) page(`/custom/${x.slug}/`, t(x.title), () => `<article><header class="wrap"><p>${date(x.date)}</p><h1>${t(x.title)}</h1></header><div class="wrap prose">${prose(x.blocks)}<p class="see"><a href="${url('/custom/')}">${ui.news_all}</a></p></div></article>`);
  const online = shop({ L, page, head, url, img, dl, ui, n, t, text, plain, esc, card, priceTag, inOrder, products, codes, cats, photo, law: pages.specified_commercial_transactions_law.blocks[0].table, addJaBreaks });
  out.forEach((f) => f());
  if (!SITE) writeFileSync(`dist/${base}catalog.js`, Object.entries(online.data).map(([k, v]) => `const ${k} = ${JSON.stringify(v)};\n`).join(''));
  return out.length;
}

rmSync('dist', { recursive: true, force: true, maxRetries: 5 }); mkdirSync('dist');
const count = build('ja') + build('en');
// One page for a wrong address, in both languages. It is shown at any depth, so its links start at the root.
writeFileSync('dist/404.html', readFileSync('dist/404/index.html', 'utf8').replaceAll('../', '/').replaceAll('/en/404/', '/en/').replace(/((?:href|src|srcset)="|, )\/(?!\/)/g, `$1${ROOT || '/'}`)); rmSync('dist/404', { recursive: true });
await makePhotos();
cpSync('assets', 'dist', { recursive: true }); rmSync('dist/fonts.css');
// One style file, and for the web without comments
const slim = (s, note) => (web ? s.replace(note, '').replace(/^[ \t]+|[ \t]+$/gm, '').replace(/\n+/g, '\n') : s), css = /\/\*[^]*?\*\//g, js = /^\s*\/\/.*$/gm;
writeFileSync('dist/style.css', slim(readFileSync('assets/fonts.css', 'utf8') + readFileSync('assets/style.css', 'utf8'), css));
if (SITE) rmSync('dist/order.js'); else rmSync('dist/share.jpg');
for (const f of ['shop.js', 'site.js', ...(SITE ? [] : ['order.js'])]) writeFileSync(`dist/${f}`, tidy(slim(readFileSync(`assets/${f}`, 'utf8'), js)));
if (SITE) {
  cpSync('scripts/htaccess', 'dist/.htaccess');
  writeFileSync('dist/robots.txt', `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
  writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map((p) => `<url><loc>${SITE}/${p}</loc></url>`).join('\n')}\n</urlset>\n`);
}

console.log(`${count} pages, ${used.size} photos`);
