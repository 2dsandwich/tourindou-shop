// The online shop: cart, order, account. Runs before site.js. CATALOG, NOSHI, PREFS and SLOTS come from catalog.js, words from #say, pages from scripts/shop.mjs.
(() => {
  const d = document, $ = (s, x = d) => x.querySelector(s), $$ = (s, x = d) => [...x.querySelectorAll(s)], en = d.documentElement.lang === 'en';

  // ==== The only place that talks to anything outside this browser. Each function answers a promise; connect the real services here.
  // The server must look up the prices itself from the codes and quantities. Passwords go to the account service and are never stored.
  // Until then the stand-ins keep orders and accounts in this browser.
  const soon = (v) => new Promise((r) => { setTimeout(() => r(v), 500); });
  const me = () => load('user'), mine = (k) => `${k}-${me()?.mail}`;
  const services = {
    // order.id stays the same when the same order is sent again; order.replaces: number of an unpaid order that this one takes the place of
    placeOrder: (order) => { const all = load('orders', []), had = all.find((o) => o.id === order.id), no = had?.no || `T${order.at.slice(2, 10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}`; if (!had) save('orders', [{ ...order, no }, ...all.filter((o) => o.no !== order.replaces)]); return soon({ ok: true, no }); },
    pay: (order) => soon({ ok: true }),                                   // クロネコwebコレクト; { ok: false } when the visitor gives up or the card is refused
    findOrder: (no, mail) => soon(load('orders', []).find((o) => o.no === no && o.buyer.mail === mail)),
    findAddress: (zip) => soon({ 5810013: ['大阪府', '八尾市山本町南'], 1100002: ['東京都', '台東区上野桜木'], 1000001: ['東京都', '千代田区千代田'], 5300001: ['大阪府', '大阪市北区梅田'] }[zip]),
    account: async () => me(),                                            // who is signed in, or null
    signIn: (mail, pass) => { save('user', load(`profile-${mail}`, { mail })); return soon({ ok: true }); },
    register: (user, pass) => { save(`profile-${user.mail}`, user); save('user', user); return soon({ ok: true }); },
    saveAccount: (user) => { save(`profile-${user.mail}`, user); save('user', user); return soon({ ok: true }); },
    signOut: async () => save('user', null),
    orders: async () => load('orders', []).filter((o) => o.buyer.mail === me()?.mail),
    places: async () => load(mine('places'), []),
    savePlaces: async (list) => save(mine('places'), list),
    sendReset: (mail) => soon({ ok: true }),
    sendContact: (message) => soon({ ok: true }),
  };

  // ==== kept in this browser. Both answer without an error when the browser keeps nothing
  const box = (area) => ({ get: (k, or = null) => { try { return JSON.parse(window[area].getItem(`tourindou-${k}`)) ?? or; } catch { return or; } }, set: (k, v) => { try { v === null ? window[area].removeItem(`tourindou-${k}`) : window[area].setItem(`tourindou-${k}`, JSON.stringify(v)); return true; } catch { return false; } } });
  const { get: load, set: save } = box('localStorage'), visit = box('sessionStorage');
  const cart = () => load('cart', []).filter((l) => CATALOG[l.code]);

  // ==== rules
  const DAY = 864e5, LEAD = 7, AHEAD = 45;                                // no date given = about a week; dates offered up to 45 days on
  const iso = (t) => new Date(t).toISOString().slice(0, 10), today = () => iso(Date.now() + 9 * 36e5);   // Asia/Tokyo
  const inSeason = (s, day) => { if (!s) return true; const [a, b] = s, m = day.slice(5); return a <= b ? a <= m && m <= b : m >= a || m <= b; };
  const open = (day) => !/-01-0[123]$/.test(day);
  const dates = (lines, from = today()) => Array.from({ length: AHEAD - LEAD + 1 }, (_, i) => iso(Date.parse(from) + (LEAD + i) * DAY)).filter((x) => open(x) && lines.every((l) => inSeason(CATALOG[l.code].season, x)));
  const soonest = (lines) => [LEAD, LEAD + 3].every((n) => lines.every((l) => inSeason(CATALOG[l.code].season, iso(Date.parse(today()) + n * DAY))));   // may the shop choose the day: about a week on, all still in season
  const canOrder = (code) => dates([{ code }]).length > 0;
  const goods = (lines) => lines.reduce((s, l) => s + CATALOG[l.code].price * l.qty, 0);
  const COD = 330;

  // ==== words
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const say = (k, x) => { const p = $(`#say [data-k="${k}"]`); return p ? p.innerHTML.replace('<i>x</i>', x ?? '') : ''; };
  const own = (s) => `<span class="typed">${esc(s)}</span>`;              // typed by a visitor: any character, any font, breaks anywhere
  const yen = (v) => `${en ? '¥' : '￥'}${v.toLocaleString('en-US')}`;
  const day = (x) => (x ? new Date(`${x}T00:00Z`).toLocaleDateString(en ? 'en-GB' : 'ja-JP', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }) : '');
  const rows = (list) => list.filter(([, v]) => v).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');
  const here = $('script[src*="shop.js"]').getAttribute('src').replace(/shop\.js.*/, ''), to = (p) => `${here}${en ? 'en/' : ''}${p}index.html`;

  // ==== cart
  const count = () => { const c = cart().reduce((s, l) => s + l.qty, 0), b = $('.cart b'); b.textContent = c; b.hidden = !c; };
  const put = (lines) => { const kept = save('cart', lines); draw(); return kept; };
  const noshiText = (o, cord) => { const u = o && NOSHI.uses[o.use]; return u ? [u.name, u.heads[o.head], o.named && own(o.named), NOSHI.wraps[o.wrap], cord && u.cord].filter(Boolean).join(en ? ', ' : '、') : say('none'); };
  const name = (c) => `${c.name}${c.opt ? ` <small>${c.opt}</small>` : ''}`;
  const pic = (c) => `<img src="${here}img/${c.img}" alt="" width="200" height="200">`;

  // Out of season today: said on the card, which goes to the end of its row or group; left out of the home page
  $$('[data-season]').forEach((x) => {
    if (inSeason(x.dataset.season.split(' '), today())) return;
    if (x.closest('.home')) { x.remove(); return; }
    x.classList.add('off');
    $('.price', x).insertAdjacentHTML('afterend', `<p class="limit">${say('off')}</p>`);
    if (x.matches('.lead')) { $('.go', x).remove(); return; }
    let last = x; while (last.nextElementSibling && !last.nextElementSibling.matches('.kind')) last = last.nextElementSibling;
    if (last !== x) last.after(x);
  });
  // Quantity on item pages: the same - and + as in the cart
  $$('.add input').forEach((i) => {
    const q = d.createElement('span'); q.className = 'qty'; i.parentElement.after(q); i.setAttribute('aria-label', $('#say [data-k=qty]').textContent);
    ['less', 'more'].forEach((k) => q.insertAdjacentHTML('beforeend', `<button type="button" data-do="${k}" aria-label="${$(`#say [data-k=${k}]`).textContent}"></button>`)); q.firstChild.after(i);
    q.addEventListener('click', (e) => { const s = { less: -1, more: 1 }[e.target.dataset.do]; if (s) i.value = Math.min(99, Math.max(1, (parseInt(i.value, 10) || 1) + s)); });
  });
  $$('.add > button').forEach((b) => {
    const box = b.closest('.item-buy'), code = () => ($('input:checked', box)?.value || b.dataset.code);
    if (!canOrder(code())) { b.closest('.add').hidden = true; box.insertAdjacentHTML('beforeend', `<p class="limit shoponly">${say('off')}</p>`); return; }
    b.addEventListener('click', () => {
      const field = $('.add input', box), qty = Math.min(99, Math.max(1, parseInt(field.value, 10) || 1)), lines = cart(), had = lines.find((l) => l.code === code());
      field.value = qty;
      if (had) had.qty = Math.min(99, had.qty + qty); else lines.push({ code: code(), qty });
      const kept = put(lines);
      const again = $('.added:not(.gone)'); $('.added')?.remove();          // already showing: new words, no new fade
      const c = CATALOG[code()];
      $('.masthead').insertAdjacentHTML('beforeend', `<div class="added" role="status">${kept ? `<p><b>${say('added')}</b> <span>${name(c)} × ${qty}</span></p><a class="btn" href="${to('cart/')}">${say('see')}</a>` : `<p>${say('nostore')}</p>`}<button type="button" aria-label="${$('#say [data-k=close]').textContent}"></button></div>`);
      const bar = $('.added'); if (again) bar.style.animation = 'none';
      $('button', bar).onclick = () => { bar.classList.add('gone'); setTimeout(() => bar.remove(), 300); b.focus(); };
    });
  });

  if ($('.buy') && !$('.add:not([hidden])')) $('.buy').remove();            // out of season

  const bill = (lines, ship = 0, pay) => { const g = goods(lines), cod = pay === 'cash' ? COD : 0; return { goods: g, ship, cod, total: g + ship + cod }; };
  const billView = (b) => `<dl>${rows([[say('goods'), yen(b.goods)], [say('ship'), b.ship ? yen(b.ship) : say('later')], b.cod ? [say('cod'), yen(b.cod)] : [], [say('total'), `<b class="grand">${yen(b.total)}</b>${b.ship ? '' : ` <small>${say('extra')}</small>`}`]])}</dl>`;
  const drawCart = () => {
    const box = $('#cart'), lines = cart(), bad = lines.filter((l) => !canOrder(l.code));
    $('.sum').hidden = !lines.length;
    if (!lines.length) { box.innerHTML = `<p>${say('empty')}</p><p class="end"><a class="btn" href="${to('wagashi/')}">${say('browse')}</a></p>`; return; }
    const stay = d.activeElement?.closest('[data-line]') && [d.activeElement.closest('[data-line]').dataset.line, d.activeElement.dataset.do], opened = $$('.noshi[open]', box).map((x) => x.closest('[data-line]').dataset.line);
    box.innerHTML = `<ul class="lines">${lines.map((l) => { const c = CATALOG[l.code]; return `<li data-line="${l.code}"><a class="pack" href="${to(`${c.slug}/`)}" tabindex="-1">${pic(c)}</a><div><h2><a href="${to(`${c.slug}/`)}">${c.name}</a></h2>${c.opt ? `<p>${c.opt}</p>` : ''}<p>${yen(c.price)}</p>${bad.includes(l) ? `<p class="wrong">${say('gone')}</p>` : ''}
<p class="qty"><button type="button" data-do="less" aria-label="${$('#say [data-k=less]').textContent}"${l.qty < 2 ? ' disabled' : ''}></button><span aria-label="${$('#say [data-k=qty]').textContent}">${l.qty}</span><button type="button" data-do="more" aria-label="${$('#say [data-k=more]').textContent}"${l.qty > 98 ? ' disabled' : ''}></button> <button type="button" class="text" data-do="remove">${say('remove')}</button></p>
</div><p class="price">${yen(c.price * l.qty)}</p><details class="noshi"${opened.includes(l.code) ? ' open' : ''}><summary>${say('noshi')}${en ? ': ' : '：'}<span>${noshiText(l.noshi)}</span></summary></details></li>`; }).join('')}</ul>`;
    $$('.noshi', box).forEach((x) => { if (x.open) noshi(x); $('summary', x).addEventListener('click', () => noshi(x)); });
    if (stay?.[1]) ($(`[data-line="${stay[0]}"] [data-do="${stay[1]}"]:not(:disabled)`) || $(`[data-line="${stay[0]}"] .qty button:not(:disabled)`))?.focus();
    $('.sums').innerHTML = billView(bill(lines));
    const free = dates(lines); $('.first').textContent = day(free[0]); $('.first').parentElement.hidden = !free.length;
    $('.sum .primary').toggleAttribute('data-off', bad.length > 0 || !free.length); $('.sum .primary').setAttribute('aria-disabled', String(bad.length > 0 || !free.length));
  };
  // Noshi of one line: the occasion decides which inscriptions and which cord are offered
  const noshi = (x) => {
    if ($('.noshi-form', x)) return;
    x.append($('#noshi').content.cloneNode(true));
    const code = x.closest('[data-line]').dataset.line, mine = () => cart().find((l) => l.code === code), use = $('[name=use]', x), was = mine().noshi, group = () => $(`[data-use="${use.value}"]`, x);
    $$('[name=wrap]', x).forEach((r) => { r.name = `wrap-${code}`; });
    if (was) { use.value = was.use; $('[name=head]', group()).value = was.head; $('[name=named]', x).value = was.named; $(`[value=${was.wrap}]`, x).checked = true; }
    if (cart().length > 1) $('.named', x).insertAdjacentHTML('beforeend', `<p><button type="button" class="text" data-do="all">${say('all')}</button></p>`);
    const show = () => { $$('[data-use]', x).forEach((g) => { g.hidden = g !== group(); }); $('.named', x).hidden = !use.value; };
    const keep = (e) => {
      if (e.target.name === 'use') smoothly(show); else show();
      const lines = cart(), l = lines.find((a) => a.code === code);
      if (!use.value) delete l.noshi;
      else l.noshi = { use: use.value, head: $('[name=head]', group()).value, named: $('[name=named]', x).value.trim(), wrap: $('.choice :checked', x).value };
      save('cart', lines); $('summary span', x).innerHTML = noshiText(l.noshi);
    };
    show(); x.addEventListener('change', keep); $('[name=named]', x).addEventListener('input', keep);
    $('[data-do=all]', x)?.addEventListener('click', () => { const n = mine().noshi; put(cart().map((l) => ({ ...l, noshi: n }))); });
  };
  $('#cart')?.addEventListener('click', (e) => {
    const b = e.target.closest('.qty [data-do]'); if (!b) return;
    const code = b.closest('[data-line]').dataset.line, step = { less: -1, more: 1 }[b.dataset.do];
    const next = b.closest('[data-line]').nextElementSibling?.dataset.line, was = cart(), at = was.findIndex((l) => l.code === code);
    const change = () => {
    put(step ? cart().map((l) => (l.code === code ? { ...l, qty: Math.min(99, Math.max(1, l.qty + step)) } : l)) : cart().filter((l) => l.code !== code));
    if (step) return;
    $('#cart').insertAdjacentHTML('afterbegin', `<p class="undo" role="status"><span>${say('removed', name(CATALOG[code]))}</span> <button type="button" class="text">${say('undo')}</button></p>`);
    $('.undo button').onclick = () => smoothly(() => { const now = cart(); now.splice(at, 0, was[at]); put(now); $(`[data-line="${code}"] h2 a`).focus(); });
    ($(next ? `[data-line="${next}"] h2 a` : '#cart h2 a') || $('#cart .btn')).focus();
    };
    step ? change() : smoothly(change);
  });
  $('.sum a.primary')?.addEventListener('click', (e) => { if (e.currentTarget.hasAttribute('data-off')) { e.preventDefault(); $('.wrong')?.scrollIntoView({ block: 'center' }); } });

  // ==== forms: a message under the field, the first wrong one gets the focus
  const norm = (i) => { const v = i.value.normalize('NFKC').trim(); return i.dataset.check === 'zip' ? v.replace(/\D/g, '').replace(/^(\d{3})(\d{4})$/, '$1-$2') : i.dataset.check === 'tel' ? v.replace(/[‐－ー―−–]/g, '-').replace(/\s+/g, en ? ' ' : '') : i.dataset.check === 'kana' ? i.value.trim().replace(/[ぁ-ゖ]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 96)) : i.type === 'email' ? v : i.type === 'password' ? i.value : i.value.trim(); };
  const RULE = { zip: /^\d{3}-\d{4}$/, tel: en ? /^[+\d][\d\-() ]{7,}$/ : /^0[\d-]{9,12}$/, mail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/, kana: /^[ァ-ヶー・\s　]+$/, pass: /^.{8,}$/ };
  const live = (i) => !i.closest('[hidden]') && !i.disabled;
  const test = (i, look) => {                                              // look: say what is wrong, leave the entry as it is
    if (!live(i)) return '';
    if (i.type === 'checkbox') return i.required && !i.checked ? say('agree') : '';
    const v = i.tagName === 'INPUT' && i.type !== 'radio' ? norm(i) : i.value;
    if (!look && v !== i.value) i.value = v;
    const label = [...$('span', i.closest('.field') || i.parentElement).childNodes].filter((x) => x.tagName !== 'EM').map((x) => x.textContent).join('');
    if (!v.trim()) return i.required ? say(i.tagName === 'SELECT' ? 'pick' : 'need', label) : '';
    return i.dataset.check && !RULE[i.dataset.check].test(v) ? say(i.dataset.check) : '';
  };
  let ids = 0;
  const mark = (i) => {
    const msg = test(i), box = i.closest('.field, .tick'); if (!box) return msg;
    const old = $('.wrong', box); if (msg && old?.innerHTML === msg) return msg;   // the same message stays put, so it does not fade in again
    old?.remove(); i.toggleAttribute('aria-invalid', !!msg); if (msg) i.setAttribute('aria-invalid', 'true');
    if (msg) { const id = `w${ids++}`; box.insertAdjacentHTML('beforeend', `<small class="wrong" id="${id}">${msg}</small>`); i.setAttribute('aria-describedby', id); } else i.removeAttribute('aria-describedby');
    return msg;
  };
  const inputs = (x) => $$('input, select, textarea', x);
  const right = (x) => { const bad = inputs(x).filter(mark); alarm(x.closest('form'), bad.length ? say('wrong') : ''); bad[0]?.focus(); return !bad.length; };
  const alarm = (f, msg) => { const a = $('.alert', f); a.innerHTML = msg; a.hidden = !msg; };
  const stop = (f, msg) => { alarm(f, msg); const a = $('.alert', f); a.tabIndex = -1; a.focus(); };                    // says why it went no further
  const values = (x) => Object.fromEntries(inputs(x).filter((i) => i.name && live(i) && (i.type !== 'radio' || i.checked) && i.type !== 'checkbox' && i.type !== 'password').map((i) => [i.name, i.value]));
  const fill = (x, v = {}) => inputs(x).forEach((i) => { if (v[i.name] == null) return; if (i.type === 'radio') i.checked = i.value === v[i.name]; else i.value = v[i.name]; });
  const wire = (id, done) => {
    const f = $(`#${id}`); if (!f) return;
    f.addEventListener('focusout', (e) => { if (e.target.value && e.target.matches('input:not([type=radio], [type=checkbox])')) mark(e.target); });
    // While typing, a message goes as soon as the entry is right: if it went when the field is left, the button would move away under the click
    ['input', 'change'].forEach((k) => f.addEventListener(k, (e) => { if (e.target.closest?.('.field, .tick')?.querySelector('.wrong') && !test(e.target, true)) mark(e.target); }));
    const filled = {};                                                     // what a postcode put there; it may be replaced when the postcode is corrected
    f.addEventListener('input', async (e) => {                             // seven digits: the address appears, if it is known
      const i = e.target; if (i.dataset.check !== 'zip' || norm(i).length !== 8) return;
      const x = i.name.slice(0, -3), pref = f.elements[`${x}pref`], city = f.elements[`${x}city`], zip = norm(i), was = filled[x] || ['', ''], found = await services.findAddress(zip.replace('-', '')).catch(() => null);
      if (!found || norm(i) !== zip) return;
      if (!pref.value || pref.value === was[0]) pref.value = found[0];
      if (!en && (was[1] ? city.value.startsWith(was[1]) : !city.value)) city.value = found[1] + city.value.slice(was[1].length);
      filled[x] = found; [pref, city].forEach((y) => y.dispatchEvent(new Event('change', { bubbles: true })));
    });
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const b = $$('.primary', f).find((x) => live(x)); if (b.disabled || !right(stepOf(f))) return;
      const label = b.innerHTML; b.disabled = true; b.innerHTML = say('sending');
      let left; try { left = await done(f); } catch { stop(f, say('failed')); }
      if (!left) { b.disabled = false; b.innerHTML = label; }                // left: on the way to the next page, so a second click must not send again
    });
    return f;
  };
  const stepOf = (f) => $('[data-step]:not([hidden])', f) || f;
  const finished = (f) => smoothly(() => { f.hidden = true; const m = $('.done', f.parentElement); m.hidden = false; m.tabIndex = -1; m.focus(); });

  // ==== order
  const person = (v) => `${own(v.name)} ${say('sama')}<br>${v.zip ? `${en ? '' : '〒'}${own(v.zip)}<br>${own((en ? [v.bldg, v.city, PREFS[v.pref]] : [v.pref, v.city, v.bldg]).filter(Boolean).join(en ? ', ' : ''))}<br>` : ''}${own(v.tel)}`;
  const orderRows = (o, edit) => {
    const link = (step) => (edit ? `<a class="change" href="${step === 'cart' ? to('cart/') : `#${step}`}">${say('change')}</a>` : '');
    const block = (title, step, body) => `<section><h2>${title}${link(step)}</h2>${body}</section>`;
    return block(say('items'), 'cart', `<ul class="lines small">${o.lines.map((l) => `<li><div><p>${CATALOG[l.code] ? name(CATALOG[l.code]) : esc(l.code)}</p>${l.noshi ? `<p class="limit">${say('noshi')}${en ? ': ' : '：'}${noshiText(l.noshi, true)}</p>` : ''}</div><p>× ${+l.qty}</p><p class="price">${yen(l.price * l.qty)}</p></li>`).join('')}</ul><div class="sums">${billView(o.bill)}</div>`)
      + block(say('buyer'), 'delivery', `<p>${person(o.buyer)}<br>${own(o.buyer.mail)}</p>`)
      + (o.dest === 'self' && o.buyer.zip ? '' : block(say('to'), 'delivery', `<p>${person(o.to)}</p>`))
      + block(say('date'), 'payment', `<p>${o.date ? day(o.date) : say('anyday')}<br>${SLOTS[o.slot]}</p>`) + block(say('pay'), 'payment', `<p>${say(o.pay)}</p>`)
      + block(say('receipt'), 'payment', `<p>${o.receipt ? own(o.receipt) : say('no')}</p>`) + (o.note ? block(say('note'), 'payment', `<p>${own(o.note)}</p>`) : '');
  };
  const orderView = (o) => `<dl class="facts">${rows([[say('orderno'), `<b class="no">${esc(o.no)}</b>`], [say('ordered'), day(o.at.slice(0, 10))], [say('state'), say('prep')]])}</dl><div class="review">${orderRows(o)}</div>`;
  const wizard = async () => {
    const f = $('#checkout'), STEPS = $$('[data-step]', f).map((s) => s.dataset.step);
    if (!cart().length || !dates(cart()).length) { location.replace(to('cart/')); return; }   // the cart page says why
    const all = () => Object.fromEntries(inputs(f).filter((i) => i.name && i.type !== 'checkbox' && (i.type !== 'radio' || i.checked)).map((i) => [i.name, i.value]));
    const build = () => {
      const v = all(), at = (x) => ({ zip: v[`${x}zip`], pref: v[`${x}pref`], city: v[`${x}city`], bldg: v[`${x}bldg`] }), self = v.dest === 'self';
      const where = at(en || !self ? 'to_' : ''), ship = +f.elements.to_pref.querySelector(`[value="${where.pref}"]`)?.dataset.fee || 0, lines = cart().map((l) => ({ ...l, price: CATALOG[l.code].price }));
      return { lines, buyer: { name: v.name, kana: v.kana, tel: v.tel, mail: v.mail, ...at('') }, dest: v.dest, to: { name: self ? v.name : v.to_name, kana: v.to_kana, tel: self ? v.tel : v.to_tel, ...where }, pay: v.pay, date: v.date, slot: +v.slot, receipt: v.receipt === 'yes' ? v.receiptname : '', note: v.note, bill: bill(lines, ship, v.pay) };
    };
    const side = () => { const o = build(); $('.sum .lines').innerHTML = o.lines.map((l) => `<p><span>${name(CATALOG[l.code])} × ${l.qty}</span><span>${yen(l.price * l.qty)}</span></p>`).join(''); $('.sum .sums').innerHTML = billView(o.bill); $('.sum summary .grand').innerHTML = `${yen(o.bill.total)}${o.bill.ship ? '' : ` <small>${say('extra')}</small>`}`; };
    // The days on offer today. False when the day chosen before is no longer one of them
    const days = (want = f.elements.date.value) => {
      const free = dates(cart()), any = soonest(cart()), good = want ? free.includes(want) : any;
      f.elements.date.innerHTML = `${any ? `<option value="">${$('#say [data-k=anyday]').textContent}</option>` : ''}${free.map((x) => `<option value="${x}">${day(x)}</option>`).join('')}`;
      if (good) f.elements.date.value = want;
      return good;
    };
    const adapt = () => {
      const v = all(), other = v.dest === 'other';
      $('#other').hidden = !other; if ($('#otheraddr')) $('#otheraddr').hidden = !other;
      const cash = $('[value=cash]', f); cash.disabled = other; cash.closest('.opt').hidden = other; $('#nocash').hidden = !other;   // paid at the door: the one who receives a gift would pay for it
      if (other && cash.checked) $('[value=card]', f).checked = true;
      $('#receiptname').hidden = v.receipt !== 'yes';
      side(); visit.set('draft', all());
    };
    let seen = '';                                                         // the order as the review page shows it
    const show = () => {
      const k = location.hash ? STEPS.indexOf(location.hash.slice(1)) : 0; if (k < 0) return false;
      const wrong = STEPS.slice(0, k).findIndex((s) => { const x = $(`[data-step=${s}]`, f), was = x.hidden; x.hidden = false; const bad = inputs(x).some((i) => test(i, true)); x.hidden = was; return bad; });
      if (wrong >= 0) { location.replace(`#${STEPS[wrong]}`); return false; }
      $$('[data-step]', f).forEach((s, i) => { s.hidden = i !== k; }); $$('.steps li').forEach((l, i) => { i === k ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current'); l.classList.toggle('past', i < k); });
      alarm(f, ''); if (k === 2) { const o = build(); seen = JSON.stringify(o); $('#review').innerHTML = `<div class="review">${orderRows(o, true)}</div>`; }
      scrollTo(0, 0); return true;
    };
    const user = await services.account().catch(() => null), draft = Object.fromEntries(Object.entries(visit.get('draft', {})).filter(([, v]) => v));
    days(draft.date || ''); if (user) fill(f, { ...user, ...(en ? { to_zip: user.zip, to_pref: user.pref, to_city: user.city, to_bldg: user.bldg } : {}) });
    const { date, ...rest } = draft; fill(f, rest);
    const wide = matchMedia('(min-width: 1024px)'), fold = () => { $('details.sum').open = wide.matches; }; fold(); wide.addEventListener('change', fold);
    f.addEventListener('change', (e) => (e.target.type === 'radio' ? smoothly(adapt) : adapt())); f.addEventListener('input', () => visit.set('draft', all())); adapt(); if (!show()) { $$('[data-step]', f).some((s) => !s.hidden) || show(); }
    addEventListener('hashchange', () => smoothly(() => { if (!show()) return; const h = $('[data-step]:not([hidden]) :is(h2, .notyet)', f); h.tabIndex = -1; h.focus({ preventScroll: true }); }));
    addEventListener('storage', (e) => { if (e.key === 'tourindou-cart') location.reload(); });       // the cart changed in another tab
    wire('checkout', async () => {
      const k = STEPS.indexOf(stepOf(f).dataset.step); adapt();
      if (k > 0 && !days()) { if (k > 1) location.hash = STEPS[1]; await new Promise((go) => { setTimeout(go, 100); }); adapt(); stop(f, say('redate')); return false; }
      if (k < 2) { location.hash = STEPS[k + 1]; return false; }
      const o = build(), same = JSON.stringify(o);
      if (!o.lines.length) { location.replace(to('cart/')); return true; }
      if (same !== seen) { show(); stop(f, say('altered')); return false; }
      // An order whose payment was refused is paid again, not placed again
      let sent = visit.get('sent');
      if (sent?.same !== same) {
        const had = visit.get('try'), id = had?.same === same ? had.id : `${Date.now()}-${Math.random()}`; visit.set('try', { same, id });   // kept, in case the answer gets lost on the way
        const at = new Date(Date.now() + 9 * 36e5).toISOString(), answer = await services.placeOrder({ ...o, id, at, replaces: sent?.no }); if (!answer.ok) throw Error('order');
        sent = { same, no: answer.no, mail: o.buyer.mail }; visit.set('sent', sent);
      }
      if (o.pay === 'card' && !(await services.pay({ ...o, no: sent.no }).catch(() => ({ ok: false }))).ok) { stop(f, say('unpaid')); return false; }
      if (o.dest === 'other' && user) { const had = await services.places().catch(() => []); if (!had.some((x) => JSON.stringify(x) === JSON.stringify(o.to))) await services.savePlaces([...had, o.to]).catch(() => 0); }
      visit.set('last', sent); ['sent', 'try', 'draft'].forEach((x) => visit.set(x, null)); save('cart', null);
      location.replace(to('checkout/complete/')); return true;
    });
  };

  // ==== pages
  const draw = () => { count(); if ($('#cart')) drawCart(); };
  const greet = async () => { if (await services.account().catch(() => null)) $$('[data-account]').forEach((a) => { a.href = to('mypage/'); }); };
  draw(); greet();
  // A page may have been prepared before the cart changed, or come back from the browser's memory, or the cart may change in another tab
  const fresh = () => { if ($('#checkout, #orders, #mailed')) location.reload(); else { draw(); greet(); } };
  d.addEventListener('prerenderingchange', fresh); addEventListener('pageshow', (e) => e.persisted && fresh()); addEventListener('storage', draw);
  if ($('#checkout')) wizard();
  if ($('#mailed')) (async () => { const last = visit.get('last'), o = last && await services.findOrder(last.no, last.mail).catch(() => null); if (last) $('#mailed .to').innerHTML = own(last.mail); if (o) $('#order').innerHTML = orderView(o); else if (last) $('#order').innerHTML = `<dl class="facts">${rows([[say('orderno'), `<b class="no">${esc(last.no)}</b>`]])}</dl>`; else location.replace(to('')); })();
  $('[data-next]')?.addEventListener('click', () => visit.set('next', 'checkout/'));
  const enter = async (f) => { if (!(await services.account())) { stop(f, say('nostore')); return false; } const next = visit.get('next'); visit.set('next', null); location.href = to(next || 'mypage/'); return true; };
  wire('login', async (f) => { const r = await services.signIn(f.elements.mail.value, f.elements.pass.value); if (r.ok) return enter(f); stop(f, say('denied')); return false; });
  wire('register', async (f) => { const r = await services.register(values(f), f.elements.pass.value); if (!r.ok) throw Error('register'); return enter(f); });
  wire('password', async (f) => { const r = await services.sendReset(f.elements.mail.value); if (!r.ok) throw Error('reset'); finished(f); });
  wire('contact', async (f) => { const r = await services.sendContact(values(f)); if (!r.ok) throw Error('contact'); finished(f); });
  wire('lookup', async (f) => { $('#order').innerHTML = ''; const o = await services.findOrder(f.elements.no.value.normalize('NFKC').trim().toUpperCase(), f.elements.mail.value); if (o) { alarm(f, ''); $('#order').innerHTML = orderView(o); } else stop(f, say('notthere')); });
  if ($('#orders')) (async () => {
    let user = await services.account().catch(() => null); if (!user) { location.replace(to('login/')); return; }
    const hello = () => { $('#who').innerHTML = `${own(user.name || user.mail)} ${say('sama')}`; }; hello(); fill($('#profile'), user);
    const orders = await services.orders().catch(() => null);
    $('#orders').innerHTML = !orders ? `<p>${say('unread')}</p>` : orders.length ? orders.map((o) => `<details><summary><span>${day(o.at.slice(0, 10))}</span><span>${esc(o.no)}</span><span>${say('prep')}</span><span>${yen(o.bill.total)}</span></summary><div class="review">${orderRows(o)}</div></details>`).join('') : `<p>${say('noorder')}</p>`;
    let list = await services.places().catch(() => []);
    const places = () => { $('#places').innerHTML = list.length ? `<ul>${list.map((a, i) => `<li><p>${person(a)}</p><button type="button" class="text" data-drop="${i}">${say('remove')}</button></li>`).join('')}</ul>` : `<p>${say('noaddr')}</p>`; };
    places(); $('#places').addEventListener('click', async (e) => { const b = e.target.closest('[data-drop]'); if (!b) return; const left = list.filter((_, i) => i !== +b.dataset.drop); await services.savePlaces(left); list = left; smoothly(places); const h = $('#places').previousElementSibling; h.tabIndex = -1; h.focus(); });
    wire('profile', async (f) => { const next = { ...user, ...values(f) }, r = await services.saveAccount(next); if (!r.ok) throw Error('profile'); user = next; $('.done', f).hidden = false; hello(); });
    $('#logout').addEventListener('click', async () => { await services.signOut(); ['draft', 'sent', 'try', 'last', 'next'].forEach((k) => visit.set(k, null)); location.replace(to('')); });
  })();
  const seek = $('#search');
  if (seek) {
    const flat = (s) => s.normalize('NFKC').toLowerCase().replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 96)), 
      // everyday spellings of the same sweet: たい焼き, 羊かん, ギフト (katakana is already hiragana here)
      same = (s) => [[/やき|焼き/g, '焼'], [/たい焼/g, '鯛焼'], [/羊かん|ようかん/g, '羊羹'], [/もなか/g, '最中'], [/まんじゅう|饅頭/g, '饅'], [/ぎふと|贈答|贈り物|詰め?合わ?せ/g, '詰合せ']].reduce((t, [a, b]) => t.replace(a, b), s),
      all = $$('[data-find]').map((li) => { const s = flat(li.dataset.find); return [li, `${s} ${same(s)}`]; }), q = seek.elements.q;
    const run = () => { const w = flat(q.value).split(/\s+/).filter(Boolean); let c = 0; all.forEach(([li, s]) => { li.hidden = !w.every((x) => s.includes(x) || s.includes(same(x))); c += !li.hidden; }); $('.found').innerHTML = c ? '' : `${say('nofound')}<br><a class="btn" href="${to('wagashi/')}">${say('browse')}</a>`; };
    q.value = new URLSearchParams(location.search).get('q') || ''; run(); q.addEventListener('input', run); seek.addEventListener('submit', (e) => { e.preventDefault(); run(); q.blur(); });
  }
})();
