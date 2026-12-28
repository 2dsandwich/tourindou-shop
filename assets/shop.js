// Item pages and search: out-of-season marks, quantity, the way to the cart. Runs before site.js; words come from #say.
// The real address loads this file only: its forms go to the shop's present cart. The sample cart is order.js.
const Shop = (() => {
  const d = document, $ = (s, x = d) => x.querySelector(s), $$ = (s, x = d) => [...x.querySelectorAll(s)], en = d.documentElement.lang === 'en';
  const today = () => new Date(Date.now() + 9 * 36e5).toISOString().slice(0, 10);                       // Asia/Tokyo
  const inSeason = (s) => { if (!s) return true; const [a, b] = s, m = today().slice(5); return a <= b ? a <= m && m <= b : m >= a || m <= b; };
  const say = (k, x) => { const p = $(`#say [data-k="${k}"]`); return p ? p.innerHTML.replace('<i>x</i>', x ?? '') : ''; }, plain = (k) => $(`#say [data-k="${k}"]`).textContent;
  const here = $('script[src*="shop.js"]').getAttribute('src').replace(/shop\.js.*/, ''), to = (p) => `${here}${en ? 'en/' : ''}${p}index.html`;
  const amount = (v) => Math.min(999, Math.max(1, Math.round(+v) || 1));

  // Out of season today: said on the card, which goes to the end of its row or group; left out of the home page
  $$('[data-season]:not(button)').forEach((x) => {
    if (inSeason(x.dataset.season.split(' '), today())) return;
    if (x.closest('.home')) { x.remove(); return; }
    x.classList.add('off');
    $('.price', x).insertAdjacentHTML('afterend', `<p class="limit">${say('off')}</p>`);
    if (x.matches('.lead')) { $('.go', x).remove(); return; }
    let last = x; while (last.nextElementSibling && !last.nextElementSibling.matches('.kind')) last = last.nextElementSibling;
    if (last !== x) last.after(x);
  });
  // お勧め: the first three in season
  $$('.reco li').slice(3).forEach((x) => x.remove());
  const first = $('.reco img'); if (first) first.sizes = '(min-width:1024px) 752px, 90vw';
  // Quantity: - and +
  $$('.add input').forEach((i) => {
    const q = d.createElement('span'); q.className = 'qty'; i.parentElement.after(q); i.setAttribute('aria-label', plain('qty'));
    ['less', 'more'].forEach((k) => q.insertAdjacentHTML('beforeend', `<button type="button" data-do="${k}" aria-label="${plain(k)}"></button>`)); q.firstChild.after(i);
    q.addEventListener('click', (e) => { const s = { less: -1, more: 1 }[e.target.dataset.do]; if (s) i.value = amount(+i.value + s); });
  });
  $$('.add > button').forEach((b) => {
    if (!inSeason(b.dataset.season?.split(' '))) { b.disabled = true; b.closest('.add').hidden = true; b.closest('.item-buy').insertAdjacentHTML('beforeend', `<p class="limit shoponly">${say('off')}</p>`); return; }
    // One press, one order: the button rests until the visitor comes back, or 6 s if the cart opened in another tab
    b.form?.addEventListener('submit', () => { const i = $('.add input', b.form); i.value = amount(i.value); const free = () => { b.disabled = false; }; setTimeout(() => { b.disabled = true; }); setTimeout(free, 6000); addEventListener('pageshow', free, { once: true }); });
  });
  if ($('.buy') && !$('.add:not([hidden])')) $('.buy').remove();            // out of season

  const seek = $('#search');
  if (seek) {
    const flat = (s) => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)), 
      // everyday spellings of the same sweet: たい焼き, 羊かん, ギフト (katakana is already hiragana here)
      same = (s) => [[/やき|焼き/g, '焼'], [/たい焼/g, '鯛焼'], [/羊かん|ようかん/g, '羊羹'], [/もなか/g, '最中'], [/まんじゅう|饅頭/g, '饅'], [/ぎふと|贈答|贈り物|詰め?合わ?せ/g, '詰合せ']].reduce((t, [a, b]) => t.replace(a, b), s),
      all = $$('[data-find]').map((li) => { const s = flat(li.dataset.find); return [li, `${s} ${same(s)}`]; }), q = seek.elements.q;
    const run = () => { const w = flat(q.value).split(/\s+/).filter(Boolean); let c = 0; all.forEach(([li, s]) => { li.hidden = !w.every((x) => s.includes(x) || s.includes(same(x))); c += !li.hidden; }); $('.found').innerHTML = c ? '' : `${say('nofound')}<br><a class="btn" href="${to('wagashi/')}">${say('browse')}</a>`; };
    q.value = new URLSearchParams(location.search).get('q') || ''; run(); q.addEventListener('input', run); seek.addEventListener('submit', (e) => { e.preventDefault(); run(); q.blur(); });
  }
  return { d, $, $$, en, today, inSeason, say, plain, here, to, amount };
})();
