(() => {
  const d = document, root = d.documentElement, $$ = (s) => [...d.querySelectorAll(s)];

  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  // Changes part of the page: the old state fades into the new one, what only moves slides there (view-transition-name in the CSS)
  let change;
  window.smoothly = (fn) => {
    if (!motion.matches || !d.startViewTransition) return fn();
    change = d.startViewTransition(fn); change.ready.catch(() => {});       // cut short by the next one: not an error
  };
  // WebKit loses a click made while a change is playing (it lands on <html>): end the change and pass the click on
  d.addEventListener('click', (e) => {
    if (e.target !== root || !change) return;
    change.skipTransition(); change.finished.then(() => d.elementFromPoint(e.clientX, e.clientY)?.closest('a, button, summary, label, input')?.click());
  });

  // Sweets list: a tab shows and hides cards on the page itself; the choice is kept in the URL's #.
  const list = d.querySelector('[data-list]'), h1 = d.querySelector('h1');
  const pick = (moved) => {
    const k = location.hash.slice(1) || list.dataset.list, tab = d.querySelector(`.tabs [data-cat="${CSS.escape(k)}"]`);
    if (!tab || (!moved && !location.hash)) return;
    const sub = tab.closest('.sub'), kika = k === 'kika' || !!sub, name = d.querySelector(k === 'all' ? '.menu [href]' : `.tabs [data-cat="${k}"]`);
    $$('[data-in]').forEach((li) => { li.hidden = !li.dataset.in.split(' ').includes(k); });
    $$('[data-only]').forEach((s) => { s.hidden = s.dataset.only !== k; });
    $$('.tabs a').forEach((a) => (a === tab || (kika && a.dataset.cat === 'kika') ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')));
    d.querySelector('.tabs .sub').hidden = !kika;
    list.classList.toggle('sets', k === 'assorted'); list.classList.toggle('one-kind', k !== 'all');
    h1.innerHTML = name.innerHTML;
    d.title = d.title.replace(/^.*(?= \| )/, name.textContent);
    $$('a[hreflang]').forEach((a) => { a.hash = k; });
  };
  if (list) { pick(); addEventListener('hashchange', () => smoothly(() => pick(true))); }

  const place = (hash) => { try { return d.getElementById(decodeURIComponent(hash.slice(1))); } catch { return null; } };
  // Same page in the other language: the reader keeps the place. Both are built alike, so the block at the top there is the one at the top here
  const parts = () => $$('.main :is(section, article, li, h2, h3, p, img, tr, dt, dd, details):not(.side)').filter((x) => x.getClientRects().length);
  const top = (x) => x.getBoundingClientRect().top;
  const bare = (url) => url.split(/[?#]/)[0].replace(/index\.html$/, '');
  const twin = bare(d.querySelector('a[hreflang]').href);
  const mark = () => {
    const all = parts(), i = all.findIndex((x) => top(x) >= 0);
    try { sessionStorage.setItem('tourindou-place', JSON.stringify([twin, scrollY > 16 ? i : -1, i < 0 ? 0 : top(all[i])])); } catch { /* keeps nothing: starts at the top */ }
  };
  const land = () => {
    let spot; try { spot = JSON.parse(sessionStorage.getItem('tourindou-place')); sessionStorage.removeItem('tourindou-place'); } catch { /* as above */ }
    const x = spot?.[0] === bare(location.href) && parts()[spot[1]];
    if (x) scrollTo({ top: scrollY + top(x) - spot[2], behavior: 'instant' });
    else if (location.hash) place(location.hash)?.scrollIntoView();
  };
  // Page fade-in: <main> stays hidden (.loading, set in <head>) until the fonts and every photo in view (or not lazy)
  // have loaded, 4 s at most. A prerendered page waits until it is shown.
  const inView = (i) => { if (i.closest('.hero li:not(.on)')) return false; const b = i.getBoundingClientRect(); return b.top < innerHeight && b.bottom > 0; };
  // offsetWidth makes the browser ask for the fonts. Each font is asked in turn: in Safari fonts.ready may never come
  const fonts = (async () => { for (let f; !f || f.length;) { d.body.offsetWidth; await new Promise((r) => setTimeout(r)); f = [...d.fonts].filter((x) => x.status === 'loading'); await Promise.all(f.map((x) => x.loaded.catch(() => {}))); } })();
  const ready = () => {
    land();                                                                // go there first, so the photos in view are the right ones
    const photos = $$('.main img').filter((i) => i.loading !== 'lazy' || inView(i));
    photos.forEach((i) => { i.loading = 'eager'; });                       // a lazy one scrolled out of view would never finish
    return Promise.race([Promise.all([fonts, ...photos.map((i) => i.decode().catch(() => {}))]), new Promise((r) => setTimeout(r, 4000))]);
  };
  // The header starts as the last page left it (asLeft, in <head>) and goes to this page's own state as the page fades in.
  // <head>'s own 4 s end here: left running, they would go off in a page kept for the back button.
  // Chrome starts no transition unless styles were worked out once since drawing began, so one harmless change (order) makes it do so.
  const reveal = (...more) => { clearTimeout(giveUp); root.style.order = +!+root.style.order; d.body.offsetWidth; root.classList.remove('loading', ...more); moved(); };
  window.pageIn = () => reveal();                          // <head>'s 4 s bring the header along too
  // The page was made ready earlier (prerendered, or kept for the back button): look again how the last one left things
  const again = () => { clearTimeout(giveUp); root.classList.add('loading'); asLeft(); kept = ''; };
  const soon = (...more) => requestAnimationFrame(() => reveal(...more));
  const start = () => ready().then(() => soon())
    .then(() => $$('[data-in] img, .hero li:nth-child(2) img').forEach((i) => { i.loading = 'eager'; }))   // so a tab, or the next slide, never shows an empty photo
    .then(() => setTimeout(look, 300));
  // A prerendered page fetches its photos now, but cannot decode them before it is shown
  if (d.prerendering) { ready(); d.addEventListener('prerenderingchange', () => { again(); start(); }, { once: true }); } else start();
  addEventListener('scroll', () => $$('.rail img').forEach((i) => { i.loading = 'eager'; }), { once: true, passive: true });

  // The header's labels shrink from their own width, so they start moving when the header does
  fonts.then(() => $$('.util a:not(.find) span').forEach((s) => { if (s.scrollWidth) s.style.setProperty('--w', `${s.scrollWidth}px`); }));

  // The pages linked on the screen are asked for before the click, 12 at most: speculation rules, in Chrome and Safari.
  // (What fetch() or a preload brings, Safari loads again.)
  const near = new Set();
  const look = () => {
    if (navigator.connection?.saveData || !HTMLScriptElement.supports?.('speculationrules')) return;
    const watch = new IntersectionObserver((seen) => {
      const urls = [...new Set(seen.filter((x) => x.isIntersecting).map((x) => bare(x.target.href)))].filter((u) => !near.has(u)).slice(0, 12 - near.size);
      if (!urls.length) return;
      urls.forEach((u) => near.add(u));
      d.head.append(Object.assign(d.createElement('script'), { type: 'speculationrules', textContent: JSON.stringify({ prefetch: [{ urls, eagerness: 'immediate' }] }) }));
    });
    $$('a[href]').filter((a) => /^http/.test(a.protocol) && a.origin === location.origin && !a.target && bare(a.href) !== bare(location.href) && !/\/(cart|checkout)\//.test(a.pathname) && !a.closest('.drop') && !(list && a.dataset.cat)).forEach((a) => watch.observe(a));
  };

  // Page fade-out: 120 ms, then go. A second click goes at once.
  let leave = 0;
  d.addEventListener('click', (e) => {
    const a = e.target.closest('a[href]');
    if (!a || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.target) return;
    if (list && a.dataset.cat) { e.preventDefault(); location.hash = a.dataset.cat; return; }
    if (a.href === location.href.split('#')[0]) { e.preventDefault(); shut(); scrollTo({ top: 0, behavior: motion.matches ? 'smooth' : 'auto' }); return; }   // already on this page
    if (a.hreflang) mark();
    if (!motion.matches) return;
    const spot = a.hash && a.pathname === location.pathname && !d.body.matches('.bare') && !a.matches('.skip') && place(a.hash);
    if (spot) { e.preventDefault(); history.pushState(null, '', a.hash); spot.scrollIntoView({ behavior: 'smooth' }); spot.tabIndex = -1; spot.focus({ preventScroll: true }); return; }
    if (!/^(https?|file):$/.test(a.protocol) || a.origin !== location.origin || (a.hash && a.pathname === location.pathname)) return;
    e.preventDefault();
    clearTimeout(leave);
    // If the next page never arrives (stopped, offline), this one comes back after 3 s.
    const go = () => { location.href = a.href; leave = setTimeout(() => { root.classList.remove('leaving', 'other'); shut(true); next = under; moved(); }, 3000); };
    // The line goes to the name clicked. Other words, or none at the checkout: they fade out with the page
    const li = a.closest('.nav > ul > li'), other = a.hreflang || /\/checkout\/(index\.html)?$/.test(a.pathname);
    root.classList.toggle('other', !!other);
    next = li ? names.indexOf(li) + 1 : other ? 'x' : under; keep(next);
    root.dataset.at = li ? next : under;
    if (root.classList.contains('leaving')) return go();
    root.classList.add('leaving');
    if (menu.open) menu.classList.add('shutting');
    leave = setTimeout(go, 120);
  });
  // What folds open does so gradually
  d.addEventListener('click', (e) => {
    const x = e.target.closest('summary')?.parentElement;
    if (x && x === menu && x.open) {                                       // closing: fade first; a click meanwhile keeps it open
      e.preventDefault();
      if (x.matches('.shutting')) { clearTimeout(leaving); x.classList.remove('shutting'); } else shut();
      return;
    }
    if (!x || x === menu || !motion.matches) return;
    e.preventDefault();
    // An open map moves under the photo, so there the whole shop grows, and the map's link fades in where it lands
    const box = x.closest('.shop') || x, from = box.offsetHeight, left = x.offsetLeft, going = x.open && !x.matches('.shutting');
    box.getAnimations().forEach((a) => a.cancel());
    x.open = !going; const to = box.offsetHeight, moved = x.offsetLeft !== left; x.open = true; x.classList.toggle('shutting', going);
    const time = { duration: 300, easing: 'cubic-bezier(.25, .46, .45, .94)' }, fade = () => moved && x.animate({ opacity: [0, 1] }, time);
    box.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${to}px`, overflow: 'clip' }], time).onfinish = () => { x.open = !going; x.classList.remove('shutting'); if (going) fade(); };
    if (!going) fade();
  });
  const menu = d.querySelector('.menu'), head = d.querySelector('.masthead');
  let leaving = 0;
  const shut = (now) => {                                                  // the phone menu fades out, then closes; now: at once
    clearTimeout(leaving);
    menu.classList.toggle('shutting', now !== true && menu.open && motion.matches);
    if (menu.matches('.shutting')) leaving = setTimeout(shut, 300, true); else menu.open = false;
  };

  // Header low and white once the page has moved; the way back to the top after a screenful
  // two thresholds for .scrolled, so it cannot flicker
  const names = $$('.nav > ul > li'), under = d.body.matches('.bare') ? 'x' : names.findIndex((li) => li.querySelector(':scope > [aria-current]')) + 1;
  let next = under, kept = '';                                                           // 's' when low, the number of the underlined name (x: no names, at the checkout), the language
  const keep = (n) => { const k = `${root.classList.contains('scrolled') ? 's' : ''}${n}${root.lang}`; if (k !== kept) try { sessionStorage.setItem('tourindou-head', kept = k); } catch { /* keeps nothing: the next header starts large */ } };
  const moved = () => {
    if (motion.matches && root.classList.contains('loading')) return;
    root.classList.toggle('scrolled', scrollY > (root.classList.contains('scrolled') ? 4 : 16)); root.classList.toggle('far', scrollY > innerHeight);
    keep(next);
  };
  addEventListener('scroll', moved, { passive: true }); moved();
  d.querySelector('.top-link').addEventListener('click', (e) => { e.preventDefault(); scrollTo({ top: 0, behavior: motion.matches ? 'smooth' : 'auto' }); });
  // Esc closes the menu under 桃林堂の和菓子 until the pointer or focus has left it
  d.addEventListener('keydown', (e) => { if (e.key === 'Escape' && names[0].matches(':hover, :has(:focus-visible)')) head.classList.add('shut'); });
  // It opens once the mouse has rested on the name for 0.12 s, and stays 0.2 s after: on the way to a sweet the mouse may brush
  // the next name. A page just opened by a click on this name waits until the mouse has left and come back.
  const first = names[0], is = first.classList; let rest, clicked = under === 1 && d.referrer.startsWith(location.origin);
  is.toggle('wait', clicked);
  first.addEventListener('pointerenter', (e) => {
    clearTimeout(rest);
    if (e.pointerType !== 'mouse') is.remove('wait');
    else if (!is.contains('held')) { is.add('wait'); if (!clicked) rest = setTimeout(() => is.remove('wait'), 120); }
    is.remove('held');
  });
  first.addEventListener('pointerleave', (e) => {
    clearTimeout(rest);
    if (e.pointerType === 'mouse' && !is.contains('wait') && !head.matches('.shut')) { is.add('held'); rest = setTimeout(() => is.remove('held'), 200); }
    is.remove('wait');
  });
  addEventListener('pointermove', () => { clicked = false; }, { once: true });   // comes after pointerenter
  ['pointerleave', 'focusout'].forEach((n) => head.querySelector('.nav li').addEventListener(n, () => head.classList.remove('shut')));

  // Opening photos: one every 7 s. They stop for good when the visitor picks one, pauses, or asks for less motion.
  const slides = $$('.hero li'), dots = $$('[data-slide]'), pause = d.querySelector('.pause');
  if (slides.length) {
    let at = 0, on = motion.matches, timer, turn, picked;
    const words = [pause.getAttribute('aria-label'), pause.dataset.play];
    const show = (i, picked) => {
      slides[i].style.animation = picked ? 'none' : '';                     // a picked photo cross-fades with smoothly, which cannot jump when picks overlap
      slides.forEach((s, k) => { s.className = k === i ? 'on' : k === at ? 'was' : ''; s.firstChild.tabIndex = k === i ? 0 : -1; });
      dots.forEach((b, k) => (k === i ? b.setAttribute('aria-current', 'true') : b.removeAttribute('aria-current')));
      at = i; load(i + 1);
      // by itself, the header turns as the new photo takes over, not while the old one still fills the window
      const tone = () => { root.dataset.tone = slides[i].dataset.tone; };
      clearTimeout(turn); if (picked || !motion.matches) tone(); else turn = setTimeout(tone, 700);
    };
    const load = (i) => { const p = slides[i % slides.length].querySelector('img'); p.loading = 'eager'; return p.decode().catch(() => {}); };
    const next = async () => {
      const i = (at + 1) % slides.length;
      await load(i);
      if (on && !d.hidden && scrollY < innerHeight) show(i);
      clearTimeout(timer); if (on) timer = setTimeout(next, 7000);
    };
    const play = (v) => { on = v; clearTimeout(timer); if (v) timer = setTimeout(next, 7000); pause.classList.toggle('off', !v); pause.setAttribute('aria-label', words[+!v]); };
    dots.forEach((b, i) => b.addEventListener('click', () => { play(false); picked = i; load(i).then(() => { if (i === picked && i !== at) smoothly(() => show(i, true)); }); }));
    pause.addEventListener('click', () => play(!on));
    d.querySelector('.hero-nav').addEventListener('pointerover', () => slides.forEach((s, i) => load(i)), { once: true });
    d.querySelector('.hero-nav').hidden = false; if (d.prerendering) d.addEventListener('prerenderingchange', () => play(on), { once: true }); else play(on);
  }

  // The sliding row: arrows go one screenful of cards
  $$('.rail').forEach((r) => {
    const ul = r.querySelector('ul'), arrows = [...r.querySelectorAll('.arrow')];
    const ends = () => [ul.scrollLeft < 4, ul.scrollLeft > ul.scrollWidth - ul.clientWidth - 4].forEach((end, i) => { if (end && d.activeElement === arrows[i]) arrows[1 - i].focus(); arrows[i].disabled = end; });
    arrows.forEach((b) => b.addEventListener('click', () => { const w = ul.children[1].offsetLeft - ul.children[0].offsetLeft; ul.scrollBy({ left: b.dataset.go * w * 4 }); }));
    ul.addEventListener('scroll', ends, { passive: true });
  });

  // Photos further down fade in the first time they come into view, once they have loaded
  if (motion.matches) {
    const eye = new IntersectionObserver((seen) => seen.forEach(({ target: i, isIntersecting }) => {
      if (!isIntersecting) return;
      eye.unobserve(i); i.decode().catch(() => {}).then(() => i.classList.add('in'));
    }));
    $$('.main img').filter((i) => !i.closest('.hero, .noren, .rail, [data-in]') && i.getBoundingClientRect().top > innerHeight).forEach((i) => { i.classList.add('soon'); eye.observe(i); });
  }
  addEventListener('pageshow', (e) => { if (e.persisted) { is.add('wait'); is.remove('held'); clearTimeout(leave); shut(true); next = under; again(); soon('leaving', 'other');   /* a frame later: until then its clock stands where the page was left, and the motion would be over at once */ } });

  // Noren: under the mouse, a cloth's lower right corner curls up. The picture is redrawn in thin strips parallel to
  // the fold, bent round a roll of radius R (canvas 2D, since a page opened as a file may not use WebGL textures).
  // One canvas lies over the whole row and is kept, so that hovering does not pile up memory.
  const noren = d.querySelector('.noren');
  if (noren && matchMedia('(hover: hover)').matches && motion.matches) {
    const pic = noren.querySelector('.r0'), up = $$('.cloth').map((a) => ({ a, t: 0, to: 0 }));   // t: 0 hanging, 1 lifted
    const layer = (w, h) => Object.assign(d.createElement('canvas'), { width: Math.ceil(w), height: Math.ceil(h) });
    // The light of the render (noren/noren.py) as 64 rays: 44 from all over the window, 20 from the sky. A thing z before a
    // surface keeps each of them off it at z * [right, down]. So a shadow is sharp near the cloth, and wide and pale far from it.
    const LIGHT = Array.from({ length: 64 }, (_, i) => {
      const a = i * .7549 % 1 * 2 - 1, b = i * .5698 % 1 * 2 - 1, front = .586 + .094 * a - .045 * b, n = (i - 43.5) / 25, far = Math.sqrt(n / (1 - n));
      return i < 44 ? [(.689 - .08 * a - .052 * b) / front, (.427 + .146 * b) / front] : [far * Math.cos(i * 2.4), far * Math.sin(i * 2.4)];
    });
    const turn = -.52, cos = Math.cos(turn), sin = Math.sin(turn);                                          // the fold; it runs up to the right
    // Where each cloth ends in the picture, below spec.py's hem, in its units: left, middle, right
    const HEM = [[-.5, 0, -1], [0, -.5, -1.3], [-2.5, -1, -2], [-.8, -.5, 1.5], [1, -1, -1.5], [-1, -.5, 0], [.5, -.5, -2], [-2, -2.5, 0]];
    let row, busy = false, then;
    const hang = () => {
      const p = pic.getBoundingClientRect(), box = noren.getBoundingClientRect(), b = up[0].a.getBoundingClientRect(), k = Math.min(devicePixelRatio, 2);
      const W = b.width, u = W / 145, top = p.height * .39, H = p.height * .921 - top;   // u: one unit of noren/spec.py. H: the free part of the cloths, from the slits to the hem
      const l = Math.min(70 * u, b.left), w = Math.min(root.clientWidth - b.left, 8 * W + 120 * u) + l, h = p.height - top, R = W * .09, most = W * .34, DEEP = 18 * u;   // DEEP: from the cloth back to the wall
      const cv = layer(w * k, h * k), c = cv.getContext('2d'), soft = layer(w / 2, h / 2), s = soft.getContext('2d');
      cv.style.cssText = `left:${b.left - l - box.left}px;top:${p.top - box.top + top}px;width:${cv.width / k}px;height:${cv.height / k}px`; pic.after(cv);
      // A cloth's corner turned so that the fold is level: x along the fold, y down to the corner
      const hem = (i, x) => HEM[i].map((e, n) => [x + [0, .55, 1][n] * W, H + e * u]).reverse();             // from right to left
      const trace = (g, shapes) => { g.beginPath(); shapes.forEach((q) => { q.forEach(([x, y], n) => (n ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }); };
      const flat = (i, paint) => {
        const m = layer(1.32 * W * k, most * k), g = m.getContext('2d');
        g.scale(k, k); g.translate(W, most); g.rotate(-turn); g.translate(-W, -H); const [z, ...rest] = hem(i, 0), out = i === 7 ? 0 : -1.2 * u;
        trace(g, [[[1.2 * u, 0], [W + out, 0], [W + out, H - 60 * u], [W + (out || 1.5 * u), z[1]], ...rest]]); g.clip();
        g.drawImage(pic, p.left - b.left - i * W, -top, p.width, p.height); paint?.(g); return m;
      };
      const sides = (i) => up[i].sides ||= [flat(i), flat(i, (g) => {                                        // no lettering on the back; the folded hem and its stitches
        g.globalCompositeOperation = 'darken'; g.fillStyle = '#373467'; g.fillRect(0, 0, 2 * W, 2 * H); g.globalCompositeOperation = 'source-over'; g.globalAlpha = .7; g.fillRect(0, 0, 2 * W, 2 * H); g.globalAlpha = 1;
        [['rgb(12 10 40 / .5)', 9], ['rgb(190 190 230 / .25)', 10], ['rgb(200 200 235 / .5)', 1.5]].forEach(([colour, e]) => { g.strokeStyle = colour; g.lineWidth = 1; g.strokeRect(e, -9, W - 2 * e, H + 9 - e); });
      })];
      const high = Math.ceil((most - Math.PI * R) * k) + 2, roll = layer(1.32 * W * k, high + R * k + 2), r = roll.getContext('2d');
      // Where the cloth is, q past the fold: how far down and how far out; and where that line meets the left and the right edge
      const bend = (q) => { const n = Math.min(q / R, Math.PI); return [q < Math.PI * R ? R * Math.sin(n) : Math.PI * R - q, R * (1 - Math.cos(n)), n]; };
      const ends = (m) => [Math.max(m * cos / sin, (m + W * sin) * -sin / cos - W * cos), -m * sin / cos];   // m: from there to the corner
      const wall = (x) => DEEP * (x > 7 * W ? 1 - .34 * (x / W - 7) : 1);                                     // the row's outer edge hangs closer to it
      // How much light the shapes keep off a surface behind them, as black in `soft`. Every piece turns the same way, or two that overlap would cancel out
      const shade = (shapes, behind) => {
        s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, soft.width, soft.height); s.scale(.5, .5); s.translate(l, 0); s.globalCompositeOperation = 'lighter'; s.fillStyle = 'rgb(0 0 0 / .0157)';
        LIGHT.forEach(([right, down]) => {
          trace(s, shapes.map((q) => {
            const f = q.map(([x, y, z = 0]) => { const far = z + behind(x); return [x + far * right, y + far * down]; });
            return (f[2][0] - f[0][0]) * (f[3][1] - f[1][1]) < (f[2][1] - f[0][1]) * (f[3][0] - f[1][0]) ? f.reverse() : f;
          })); s.fill();
        });
      };
      const cover = () => c.drawImage(soft, -l, 0, 2 * soft.width, 2 * soft.height);
      const paint = () => {
        c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, w + 1, h + 1); c.translate(l, 0);
        const lifted = [], still = [], bare = [];
        up.forEach(({ t }, i) => {
          if (!t && !up[i - 1]?.t && !up[i + 1]?.t) return;
          const x = i * W, D = most * t, at = (q) => { const [y, z] = bend(q); return ends(D - q).map((e) => [x + W + e * cos - (y - D) * sin, H + e * sin + (y - D) * cos, z]); };
          const slit = [[x + (i ? 1.2 * u : 0), H], [x, 0]];                                                // light falls through between the cloths
          if (!t) { still.push([[x, -H], [x + W, -H], [x + W, 0], [x + W - (i < 7 ? 1.2 * u : 0), H], ...slit]); return; }
          const round = Math.min(D, Math.PI * R), lines = [...Array.from({ length: 9 }, (_, n) => round * n / 8), ...(D > round ? [D] : [])].map(at), [a, z] = lines[0];
          still.push([[x, -H], [x + W, -H], z, a, ...slit]); const [e, g] = at(Math.min(D, .7)), side = x + W + (i === 7 ? 2 * u : 0); bare.push([e, g, [side, g[1]], [side, H + 2.5 * u], [e[0], H + 2.5 * u]]);
          lines.slice(1).forEach((q, n) => lifted.push([...lines[n], q[1], q[0]]));
        });
        // 1. The wall: bare where the cloth has left it; under the hems it takes the place of the render's own shadow as the cloth begins to move
        shade([...still, ...lifted], wall);
        s.globalCompositeOperation = 'source-in'; s.fillStyle = 'rgb(11 0 0 / .35)'; s.fillRect(-l, 0, w, h);
        s.globalCompositeOperation = 'destination-over'; s.fillStyle = '#fff'; s.fillRect(-l, 0, w, h);
        c.save(); trace(c, bare); c.clip(); cover(); c.restore();
        s.globalCompositeOperation = 'destination-in'; const mask = s.createLinearGradient(-l, 0, w - l, 0);
        for (let n = 0; n <= 80; n++) {
          const x = n / 80 * w - l, near = Math.max(...up.map(({ t }, i) => Math.min(1, most * t / (24 * u), (x - i * W) / (15 * u) + 1, i === 7 ? 1 : ((i + 1) * W + 110 * u - x) / (40 * u))));
          mask.addColorStop(n / 80, `rgb(0 0 0 / ${Math.max(0, near)})`);
        }
        s.fillStyle = mask; s.fillRect(-l, 0, w, h);
        const down = s.createLinearGradient(0, 0, 0, 40 * u); down.addColorStop(0, '#000'); down.addColorStop(1, 'transparent');
        s.globalCompositeOperation = 'destination-out'; s.fillStyle = down; s.fillRect(8 * W, 0, w, h);      // into the picture above and the page below, without a step
        const low = s.createLinearGradient(0, h - 14 * u, 0, h); low.addColorStop(0, 'transparent'); low.addColorStop(1, '#000'); s.fillStyle = low; s.fillRect(-l, h - 14 * u, w, h);
        c.save(); trace(c, [...up.map((_, i) => [...hem(i, i * W).map(([x, y]) => [x, y + .7 * u]), [i * W, h], [i * W + W, h]]), [[8 * W, 0], [w, 0], [w, h], [8 * W, h]]]); c.clip(); cover(); c.restore();
        // 2. The shadow on the cloths that hang
        shade(lifted.filter(([a]) => a[2]), () => 0);
        c.save(); trace(c, still.map((q) => q.map(([x, y]) => [x, Math.max(0, y)]))); c.clip(); c.globalAlpha = .62; cover(); c.restore();
        // 3. The lifted corners
        up.forEach(({ t }, i) => {
          if (!t) return;
          const D = most * t, [front, back] = sides(i), wide = i === 7 ? 1.5 * u : 0;
          r.setTransform(1, 0, 0, 1, 0, 0); r.clearRect(0, 0, roll.width, roll.height); r.translate(W * k, high);
          // One row of pixels: q past the fold, turned by n, seen y rows below it
          const line = (side, q, n, y) => {
            // How squarely the side we see faces the light, against a cloth hanging straight (.585); a third of the light comes from the sky
            const sun = Math.max(0, (side === front ? 1 : -1) * (.713 * Math.sin(n) + .585 * Math.cos(n))) / .585, light = .36 + .64 * sun, [from, to] = ends(D - q);
            r.drawImage(side, 0, (most - D + q) * k, side.width, 1, -W * k, y, side.width, 1);
            r.globalCompositeOperation = 'source-atop'; r.fillStyle = light > 1 ? `rgb(141 139 196 / ${(light - 1) * .45})` : `rgb(7 6 26 / ${1 - light})`; r.fillRect(from * k, y, (to - from + wide) * k, 1); r.globalCompositeOperation = 'source-over';
          };
          const last = Math.floor(R * k);
          for (let y = 0, n; y <= last && (n = Math.asin(y / R / k)) * R < D; y++) line(front, n * R, n, y);
          for (let y = last, q = 0; ; y--) {
            const n = Math.PI - Math.asin(Math.max(0, y / R / k)); q = n * R - Math.min(0, y / k); if (q >= D) break;
            line(back, q, n, y);
          }
          c.save(); c.translate(i * W + W, H); c.rotate(turn); c.drawImage(roll, -W, -D - high / k, roll.width / k, roll.height / k); c.restore();
        });
      };
      return { paint, drop: () => { [cv, soft, roll, ...up.flatMap((x) => x.sides || [])].forEach((m) => { m.width = 0; }); up.forEach((x) => { x.sides = 0; }); cv.remove(); } };
    };
    const step = (now) => {
      const go = 1 - Math.exp(-Math.max(0, Math.min(now - then, 50)) / 170); busy = false;       // a frame's time can lie before the event that asked for it
      up.forEach((x) => { x.t += (x.to - x.t) * go; if (Math.abs(x.to - x.t) < .002) x.t = x.to; });
      row?.paint(); wake(now);
    };
    const wake = (now = performance.now()) => {
      if (busy || up.every((x) => x.t === x.to) || !pic.offsetParent || !pic.complete || !pic.naturalWidth) return;   // phones: two rows, no mouse
      row ||= hang(); busy = true; then = now; requestAnimationFrame(step);
    };
    // Another size, or another picture for it: measure again
    const redo = () => { row?.drop(); row = null; if (up.some((x) => x.t) && pic.offsetParent) { row = hang(); row.paint(); } wake(); };
    new ResizeObserver(redo).observe(noren); pic.addEventListener('load', redo);
    up.forEach((x) => {
      const leave = () => { clearTimeout(x.wait); x.wait = x.to = 0; wake(); };
      // A pointer only passing over moves nothing. Moves count too: the pointer may have come in while the page was still hidden or frozen
      ['pointerenter', 'pointermove'].forEach((n) => x.a.addEventListener(n, (e) => { if (e.pointerType === 'mouse') x.wait ||= setTimeout(() => { x.to = 1; wake(); }, 110); }));
      x.a.addEventListener('pointerleave', leave);
      addEventListener('pagehide', () => { leave(); x.t = 0; redo(); });                                      // back on this page, nothing hangs in mid-air
    });
  }

  // Phone menu: <details>, opens without JS. Esc, going back to the page and a wider window close it.
  const btn = menu.querySelector('summary'), label = [btn.getAttribute('aria-label'), btn.dataset.close];
  menu.addEventListener('toggle', () => btn.setAttribute('aria-label', label[+menu.open]));
  menu.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menu.open) { shut(); btn.focus(); } });
  menu.addEventListener('focusout', (e) => { if (menu.open && e.relatedTarget && !menu.contains(e.relatedTarget)) shut(); });
  matchMedia('(min-width: 1024px)').addEventListener('change', () => shut(true));
})();
