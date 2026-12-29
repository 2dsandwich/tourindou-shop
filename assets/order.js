// The sample cart and order screens (not on the real address). Runs after shop.js. CATALOG, PREFS and SLOTS come from catalog.js, pages from scripts/shop.mjs.
(() => {
  const { d, $, $$, en, today, inSeason, say, plain, here, to, amount } = Shop;

  // ==== The only place that talks to anything outside this browser. Each function answers a promise; connect the real services here.
  // The server must look up the prices itself from the codes and quantities.
  // These stand-ins send nothing.
  const soon = (v) => new Promise((r) => { setTimeout(() => r(v), 500); });
  const services = {
    // order.id stays the same when the same order is sent again; order.replaces: number of an unpaid order that this one takes the place of
    placeOrder: (order) => soon({ ok: true, no: `T${order.at.slice(2, 10).replace(/-/g, '')}-${String(Math.floor(Math.random() * 1e4)).padStart(4, '0')}` }),
    pay: (order) => soon({ ok: true }),                                   // クロネコwebコレクト; { ok: false } when the visitor gives up or the card is refused
  };

  // ==== kept in this browser. Both answer without an error when the browser keeps nothing
  const box = (area) => ({ get: (k, or = null) => { try { return JSON.parse(window[area].getItem(`tourindou-${k}`)) ?? or; } catch { return or; } }, set: (k, v) => { try { v === null ? window[area].removeItem(`tourindou-${k}`) : window[area].setItem(`tourindou-${k}`, JSON.stringify(v)); return true; } catch { return false; } } });
  const { get: load, set: save } = box('localStorage'), visit = box('sessionStorage');
  const cart = () => [load('cart', [])].flat().filter((l) => l && Object.hasOwn(CATALOG, l.code)).map((l) => ({ code: l.code, qty: amount(l.qty) }));

  // ==== rules
  const DAY = 864e5, LEAD = 7, AHEAD = 45;                                // no date given = about a week; dates offered up to 45 days on
  const dates = () => Array.from({ length: AHEAD - LEAD + 1 }, (_, i) => new Date(Date.parse(today()) + (LEAD + i) * DAY).toISOString().slice(0, 10)).filter((x) => !/-01-0[123]$/.test(x));   // closed on 1 to 3 January
  const canOrder = (code) => inSeason(CATALOG[code].season);
  const goods = (lines) => lines.reduce((s, l) => s + CATALOG[l.code].price * l.qty, 0);
  const COD = 330;

  // ==== words
  const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const own = (s) => `<span class="typed">${esc(s)}</span>`;              // typed by a visitor: any character, any font, breaks anywhere
  const yen = (v) => `${en ? '¥' : '￥'}${v.toLocaleString('en-US')}`;
  const day = (x) => (x ? new Date(`${x}T00:00Z`).toLocaleDateString(en ? 'en-GB' : 'ja-JP', { timeZone: 'UTC', year: 'numeric', month: 'long', day: 'numeric', weekday: 'short' }) : '');
  const rows = (list) => list.filter(([, v]) => v).map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join('');

  // ==== cart
  const count = () => { const c = cart().reduce((s, l) => s + l.qty, 0), b = $('.cart b'); b.textContent = c; b.hidden = !c; };
  const put = (lines) => { const kept = save('cart', lines); draw(); return kept; };
  const name = (c) => `${c.name}${c.opt ? ` <small>${c.opt}</small>` : ''}`;
  const pic = (c) => `<img src="${here}img/${c.img}" alt="" width="200" height="200">`;

  $$('.add > button:not(:disabled)').forEach((b) => {
    const box = b.closest('.item-buy'), code = () => ($('input:checked', box)?.value || b.dataset.code);
    b.addEventListener('click', () => {
      const field = $('.add input', box), qty = amount(field.value), lines = cart(), had = lines.find((l) => l.code === code());
      field.value = qty;
      if (had) had.qty = amount(had.qty + qty); else lines.push({ code: code(), qty });
      const kept = put(lines);
      const again = $('.added:not(.gone)'); $('.added')?.remove();          // already showing: new words, no new fade
      const c = CATALOG[code()];
      $('.masthead').insertAdjacentHTML('beforeend', `<div class="added" role="status">${kept ? `<p><b>${say('added')}</b> <span>${name(c)} × ${qty}</span></p><a class="btn" href="${to('cart/')}">${say('see')}</a>` : `<p>${say('nostore')}</p>`}<button type="button" aria-label="${plain('close')}"></button></div>`);
      const bar = $('.added'); if (again) bar.style.animation = 'none';
      $('button', bar).onclick = () => { bar.classList.add('gone'); setTimeout(() => bar.remove(), 300); b.focus(); };
    });
  });


  const bill = (lines, ship = 0, pay) => { const g = goods(lines), cod = pay === 'cash' ? COD : 0; return { goods: g, ship, cod, total: g + ship + cod }; };
  const billView = (b) => `<dl>${rows([[say('goods'), yen(b.goods)], [say('ship'), b.ship ? yen(b.ship) : say('later')], b.cod ? [say('cod'), yen(b.cod)] : [], [say('total'), `<b class="grand">${yen(b.total)}</b>${b.ship ? '' : ` <small>${say('extra')}</small>`}`]])}</dl>`;
  const drawCart = () => {
    const box = $('#cart'), lines = cart(), bad = lines.filter((l) => !canOrder(l.code));
    $('.sum').hidden = !lines.length;
    if (!lines.length) { box.innerHTML = `<p>${say('empty')}</p><p class="end"><a class="btn" href="${to('wagashi/')}">${say('browse')}</a></p>`; return; }
    const stay = d.activeElement?.closest('[data-line]') && [d.activeElement.closest('[data-line]').dataset.line, d.activeElement.dataset.do];
    box.innerHTML = `<ul class="lines">${lines.map((l) => { const c = CATALOG[l.code]; return `<li data-line="${l.code}"><a class="pack" href="${to(`${c.slug}/`)}" tabindex="-1">${pic(c)}</a><div><h2><a href="${to(`${c.slug}/`)}">${c.name}</a></h2>${c.opt ? `<p>${c.opt}</p>` : ''}<p>${yen(c.price)}</p>${bad.includes(l) ? `<p class="wrong">${say('gone')}</p>` : ''}
<p class="qty"><button type="button" data-do="less" aria-label="${plain('less')}"${l.qty < 2 ? ' disabled' : ''}></button><span aria-label="${plain('qty')}">${l.qty}</span><button type="button" data-do="more" aria-label="${plain('more')}"${l.qty > 998 ? ' disabled' : ''}></button> <button type="button" class="text" data-do="remove">${say('remove')}</button></p>
</div><p class="price">${yen(c.price * l.qty)}</p></li>`; }).join('')}</ul>`;
    if (stay?.[1]) ($(`[data-line="${stay[0]}"] [data-do="${stay[1]}"]:not(:disabled)`) || $(`[data-line="${stay[0]}"] .qty button:not(:disabled)`))?.focus();
    $('.sums').innerHTML = billView(bill(lines));
    const stuck = bad.length > 0;
    $('.sum .primary').toggleAttribute('data-off', stuck); $('.sum .primary').setAttribute('aria-disabled', String(stuck));
  };
  $('#cart')?.addEventListener('click', (e) => {
    const b = e.target.closest('.qty [data-do]'); if (!b) return;
    const code = b.closest('[data-line]').dataset.line, step = { less: -1, more: 1 }[b.dataset.do];
    const next = b.closest('[data-line]').nextElementSibling?.dataset.line, was = cart(), at = was.findIndex((l) => l.code === code);
    const change = () => {
    put(step ? cart().map((l) => (l.code === code ? { ...l, qty: amount(l.qty + step) } : l)) : cart().filter((l) => l.code !== code));
    if (step) return;
    $('#cart').insertAdjacentHTML('afterbegin', `<p class="undo" role="status"><span>${say('removed', name(CATALOG[code]))}</span> <button type="button" class="text">${say('undo')}</button></p>`);
    $('.undo button').onclick = () => smoothly(() => { const now = cart(); now.splice(at, 0, was[at]); put(now); $(`[data-line="${code}"] h2 a`).focus(); });
    ($(next ? `[data-line="${next}"] h2 a` : '#cart h2 a') || $('#cart .btn')).focus();
    };
    step ? change() : smoothly(change);
  });
  $('.sum a.primary')?.addEventListener('click', (e) => { if (e.currentTarget.hasAttribute('data-off')) { e.preventDefault(); $('.wrong')?.scrollIntoView({ block: 'center' }); } });

  // ==== forms: a message under the field, the first wrong one gets the focus
  const norm = (i) => { const v = i.value.normalize('NFKC').trim(); return i.dataset.check === 'zip' ? v.replace(/\D/g, '').replace(/^(\d{3})(\d{4})$/, '$1-$2') : i.dataset.check === 'tel' ? v.replace(/[‐－ー―−–]/g, '-').replace(/\s+/g, en ? ' ' : '') : i.type === 'email' ? v : i.value.trim(); };
  const RULE = { zip: /^\d{3}-\d{4}$/, tel: en ? /^[+\d][\d\-() ]{7,}$/ : /^0[\d-]{9,12}$/, mail: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ };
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
  const values = (x) => Object.fromEntries(inputs(x).filter((i) => i.name && live(i) && (i.type !== 'radio' || i.checked) && i.type !== 'checkbox').map((i) => [i.name, i.value]));
  const fill = (x, v = {}) => inputs(x).forEach((i) => { if (v[i.name] == null) return; if (i.type === 'radio') i.checked = i.value === v[i.name]; else i.value = v[i.name]; });
  const wire = (id, done) => {
    const f = $(`#${id}`); if (!f) return;
    f.addEventListener('focusout', (e) => { if (e.target.value && e.target.matches('input:not([type=radio], [type=checkbox])')) mark(e.target); });
    // While typing, a message goes as soon as the entry is right: if it went when the field is left, the button would move away under the click
    ['input', 'change'].forEach((k) => f.addEventListener(k, (e) => { if (e.target.closest?.('.field, .tick')?.querySelector('.wrong') && !test(e.target, true)) mark(e.target); }));
    f.addEventListener('submit', async (e) => {
      e.preventDefault(); const b = $$('.primary', f).find((x) => live(x)); if (b.disabled || !right(stepOf(f))) return;
      const label = b.innerHTML; b.disabled = true; b.innerHTML = say('sending');
      let left; try { left = await done(f); } catch { stop(f, say('failed')); }
      if (!left) { b.disabled = false; b.innerHTML = label; }                // left: on the way to the next page, so a second click must not send again
    });
    return f;
  };
  const stepOf = (f) => $('[data-step]:not([hidden])', f) || f;

  // ==== order
  const person = (v) => `${own(v.name)} ${say('sama')}<br>${v.zip ? `${en ? '' : '〒'}${own(v.zip)}<br>${own((en ? [v.bldg, v.city, PREFS[v.pref]] : [v.pref, v.city, v.bldg]).filter(Boolean).join(en ? ', ' : ''))}<br>` : ''}${own(v.tel)}`;
  const orderRows = (o, edit) => {
    const link = (step) => (edit ? `<a class="change" href="${step === 'cart' ? to('cart/') : `#${step}`}">${say('change')}</a>` : '');
    const block = (title, step, body) => `<section><h2>${title}${link(step)}</h2>${body}</section>`;
    return block(say('items'), 'cart', `<ul class="lines small">${o.lines.map((l) => `<li><div><p>${CATALOG[l.code] ? name(CATALOG[l.code]) : esc(l.code)}</p></div><p>× ${+l.qty}</p><p class="price">${yen(l.price * l.qty)}</p></li>`).join('')}</ul><div class="sums">${billView(o.bill)}</div>`)
      + block(say('buyer'), 'delivery', `<p>${person(o.buyer)}<br>${own(o.buyer.mail)}</p>`)
      + (o.dest === 'self' && o.buyer.zip ? '' : block(say('to'), 'delivery', `<p>${person(o.to)}</p>`))
      + block(say('date'), 'payment', `<p>${o.date ? day(o.date) : say('anyday')}<br>${SLOTS[o.slot]}</p>`) + block(say('pay'), 'payment', `<p>${say(o.pay)}</p>`)
      + (o.note ? block(say('note'), 'payment', `<p>${own(o.note)}</p>`) : '');
  };
  const orderView = (o) => `<dl class="facts">${rows([[say('orderno'), `<b class="no">${esc(o.no)}</b>`], [say('ordered'), day(o.at.slice(0, 10))]])}</dl><div class="review">${orderRows(o)}</div>`;
  const wizard = () => {
    const f = $('#checkout'), STEPS = $$('[data-step]', f).map((s) => s.dataset.step);
    if (!cart().length || !cart().every((l) => canOrder(l.code))) { location.replace(to('cart/')); return; }   // the cart page says why
    const all = () => Object.fromEntries(inputs(f).filter((i) => i.name && i.type !== 'checkbox' && (i.type !== 'radio' || i.checked)).map((i) => [i.name, i.value]));
    const build = () => {
      const v = all(), at = (x) => ({ zip: v[`${x}zip`], pref: v[`${x}pref`], city: v[`${x}city`], bldg: v[`${x}bldg`] }), self = v.dest === 'self';
      const where = at(en || !self ? 'to_' : ''), ship = +f.elements.to_pref.querySelector(`[value="${where.pref}"]`)?.dataset.fee || 0, lines = cart().map((l) => ({ ...l, price: CATALOG[l.code].price }));
      return { lines, buyer: { name: v.name, tel: v.tel, mail: v.mail, ...at('') }, dest: v.dest, to: { name: self ? v.name : v.to_name, tel: self ? v.tel : v.to_tel, ...where }, pay: v.pay, date: v.date, slot: +v.slot, note: v.note, bill: bill(lines, ship, v.pay) };
    };
    const side = () => { const o = build(); $('.sum .lines').innerHTML = o.lines.map((l) => `<p><span>${name(CATALOG[l.code])} × ${l.qty}</span><span>${yen(l.price * l.qty)}</span></p>`).join(''); $('.sum .sums').innerHTML = billView(o.bill); $('.sum summary .grand').innerHTML = `${yen(o.bill.total)}${o.bill.ship ? '' : ` <small>${say('extra')}</small>`}`; };
    // The days on offer today. False when the day chosen before has passed
    const days = (want = f.elements.date.value) => {
      const free = dates(), good = !want || free.includes(want);
      f.elements.date.innerHTML = `<option value="">${plain('anyday')}</option>${free.map((x) => `<option value="${x}">${day(x)}</option>`).join('')}`;
      if (good) f.elements.date.value = want;
      return good;
    };
    const adapt = () => {
      const other = f.elements.dest.value === 'other';
      $('#other').hidden = !other; if ($('#otheraddr')) $('#otheraddr').hidden = !other;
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
    const draft = Object.fromEntries(Object.entries(visit.get('draft', {})).filter(([, v]) => v));
    days(draft.date || '');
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
        sent = { same, no: answer.no, at }; visit.set('sent', sent);
      }
      if (o.pay === 'card' && !(await services.pay({ ...o, no: sent.no }).catch(() => ({ ok: false }))).ok) { stop(f, say('unpaid')); return false; }
      visit.set('last', { ...o, no: sent.no, at: sent.at }); ['sent', 'try', 'draft'].forEach((x) => visit.set(x, null)); save('cart', null);
      location.replace(to('checkout/complete/')); return true;
    });
  };

  // ==== pages
  const draw = () => { count(); if ($('#cart')) drawCart(); };
  draw();
  // A page may have been prepared before the cart changed, or come back from the browser's memory, or the cart may change in another tab
  const fresh = (e) => { if ($('#checkout, #mailed')) { e.stopImmediatePropagation(); d.documentElement.classList.add('loading'); asLeft(); location.reload(); } else draw(); };   // not shown (site.js) before it has reloaded
  d.addEventListener('prerenderingchange', fresh); addEventListener('pageshow', (e) => e.persisted && fresh(e)); addEventListener('storage', draw);
  if ($('#checkout')) wizard();
  if ($('#mailed')) {
    const last = visit.get('last');
    if (last) { $('#mailed .to').innerHTML = own(last.buyer.mail); $('#order').innerHTML = orderView(last); } else location.replace(to(''));
  }
})();
