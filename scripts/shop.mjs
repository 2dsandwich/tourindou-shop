// The online shop's screens: search, and a sample of the cart and the order that does what the shop's present cart does and no more. assets/shop.js and order.js make them work.
// Words that they put on the page itself stand in #say, so that they get phrase breaks and the site's font like all others. <i>x</i> in them is filled in.
const FEES = [[2090, '北海道', 'Hokkaido'], [1320, '青森県 岩手県 秋田県', 'Aomori Iwate Akita'], [1210, '宮城県 山形県 福島県', 'Miyagi Yamagata Fukushima'],
  [1100, '茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 山梨県 新潟県 長野県', 'Ibaraki Tochigi Gunma Saitama Chiba Tokyo Kanagawa Yamanashi Niigata Nagano'],
  [990, '富山県 石川県 福井県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県', 'Toyama Ishikawa Fukui Gifu Shizuoka Aichi Mie Shiga Kyoto Osaka Hyogo Nara Wakayama Tottori Shimane Okayama Hiroshima Yamaguchi Tokushima Kagawa Ehime Kochi'],
  [1100, '福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県', 'Fukuoka Saga Nagasaki Kumamoto Oita Miyazaki Kagoshima'], [1760, '沖縄県', 'Okinawa']];

export function shop({ L, page, head, url, img, dl, ui, n, t, text, plain, esc, card, priceTag, inOrder, products, codes, cats, photo, law, addJaBreaks }) {
  const w = (ja, en) => (L ? en : ja);
  const [fee0, fee1] = [Math.min, Math.max].map((f) => f(...FEES.map(([x]) => x)).toLocaleString('en-US'));
  const words = {
    added: w('カートに入れました', 'Added to your cart'), see: ui.cart, close: ui.close, off: w('販売期間外', 'Out of season'), shoponly: w('店頭にて販売', 'Sold in our shops'),
    empty: w('カートに商品は入っておりません。', 'Your cart is empty.'), browse: ui.all, remove: w('削除', 'Remove'), removed: w('<i>x</i>を削除いたしました。', '<i>x</i> has been removed.'), undo: w('元に戻す', 'Undo'), less: w('数量を減らす', 'One fewer'), more: w('数量を増やす', 'One more'), qty: ui.qty,
    gone: w('販売期間外のため、ご注文いただけません。', 'Out of season, so it cannot be ordered now.'),
    goods: w('商品合計', 'Goods'), ship: w('送料', 'Delivery'), later: w(`￥${fee0}～￥${fee1}（お届け先により）`, `¥${fee0} to ¥${fee1} by address`), cod: w('代金引換手数料', 'Cash on delivery fee'), total: w('合計', 'Total'), extra: w('（送料別）', '(plus delivery)'),
    need: w('<i>x</i>をご入力ください。', 'Please fill in “<i>x</i>”.'), pick: w('<i>x</i>をお選びください。', 'Please choose “<i>x</i>”.'), zip: w('郵便番号は7桁の数字でご入力ください。', 'Please enter the seven digits of the postcode.'), tel: w('電話番号は市外局番からご入力ください。', 'Please enter the full telephone number.'),
    mail: w('メールアドレスの形式をご確認ください。', 'Please check the email address.'), agree: w('ご確認のうえ、チェックをお願いいたします。', 'Please read this and tick the box.'),
    wrong: w('ご入力内容をご確認ください。', 'Please check the entries marked below.'), failed: w('送信できませんでした。恐れ入りますが、しばらくしてからもう一度お試しください。', 'It could not be sent. Please try again in a little while.'),
    unpaid: w('お支払いが完了しておりません。恐れ入りますが、もう一度お手続きください。', 'The payment was not completed. Please try again.'), sending: w('送信しています', 'Sending'),
    change: w('変更', 'Change'), sama: w('様', ''), buyer: w('ご注文主', 'Ordered by'), to: w('お届け先', 'Deliver to'), date: w('お届け希望日', 'Delivery date'), slot: w('お届け時間帯', 'Time of day'), pay: w('お支払い方法', 'Payment'), note: w('備考', 'Notes'), items: w('ご注文商品', 'Items'),
    anyday: w('指定なし（1週間前後）', 'No preference (about a week)'),
    nofound: w('該当する商品が見つかりませんでした。', 'No sweets were found.'),
    orderno: w('ご注文番号', 'Order number'), ordered: w('ご注文日', 'Ordered on'),
    card: w('クレジットカード', 'Credit card'), cash: w('代金引換', 'Cash on delivery'),
    nostore: w('ブラウザーに保存できませんでした。サイトデータの保存を許可のうえ、もう一度お試しください。', 'Your browser did not save this. Please allow this site to store data and try again.'),
    altered: w('カートの内容が変わりました。もう一度ご確認ください。', 'The cart has changed. Please review the order again.'), redate: w('お届け希望日をもう一度お選びください。', 'Please choose the delivery date again.'),
  };
  const slots = [w('指定なし', 'No preference'), w('午前中', 'Morning'), '14:00–16:00', '16:00–18:00', '18:00–20:00', '19:00–21:00'];
  const say = `<div hidden id="say">${Object.entries(words).filter(([k]) => !shop.live || /^(off|qty|less|more|nofound|browse)$/.test(k)).map(([k, v]) => `<p data-k="${k}">${v}</p>`).join('')}</div>`;

  // ---- catalogue: what can be put in the cart, under the shop's own order codes
  const catalog = {};
  for (const p of products) p.items.forEach((it, i) => it.buy && (codes[p.slug]?.[i] || []).forEach((code, k) => {
    const [a, b] = it.opts.length ? t(it.opts[k]).split(/\s*(?=[￥¥])/) : ['', t(it.lines.find((l) => /^各?￥/.test(l)))], ph = photo(it.imgs[0] || p.imgs[0].img);
    const soft = (s) => addJaBreaks(`<b>${s}</b>`).slice(3, -4), name = t(it.name), opt = a.trim();
    catalog[code] = { slug: p.slug, name: soft(name), opt: opt && opt !== name ? soft(opt) : '', price: +b.replace(/\D/g, ''), img: `${ph.id}-${ph.sizes[0]}.avif`, season: site_season(p.slug) };
  }));
  function site_season(slug) { return shop.season[slug]; }

  // ---- parts of forms
  const must = `<em>${w('必須', 'Required')}</em>`;
  const field = (name, label, { type = 'text', auto = 'off', mode, req = 1, cls = '', check = '' } = {}) => `<label class="field ${cls}"><span>${label}${req ? must : ''}</span><input type="${type}" name="${name}" autocomplete="${auto}"${mode ? ` inputmode="${mode}"` : ''}${req ? ' required' : ''}${check ? ` data-check="${check}"` : ''}></label>`;
  const select = (name, label, options, { req = 1, cls = '', auto = 'off' } = {}) => `<label class="field ${cls}"><span>${label}${req ? must : ''}</span><select name="${name}" autocomplete="${auto}"${req ? ' required' : ''}>${options}</select></label>`;
  const radio = (name, label, list) => `<fieldset class="choice"><legend>${label}</legend>${list.map(([v, l, s], i) => `<label class="opt"><input type="radio" name="${name}" value="${v}"${i ? '' : ' checked'}><span>${l}${s ? `<small>${s}</small>` : ''}</span></label>`).join('')}</fieldset>`;
  const area = (name, label) => `<label class="field"><span>${label}</span><textarea name="${name}" rows="4"></textarea></label>`;
  const tick = (label) => `<label class="tick"><input type="checkbox" name="agree" required data-check="agree"><span>${label}</span></label>`;
  const main = (label, extra = '') => `<button class="btn primary"${extra}>${label}</button>`;
  const prefs = `<option value=""></option>${FEES.flatMap(([fee, ja, en]) => ja.split(' ').map((p, i) => `<option value="${p}" data-fee="${fee}">${L ? en.split(' ')[i] : p}</option>`)).join('')}`;
  const address = (x, auto) => `<div class="grid">${field(`${x}zip`, w('郵便番号', 'Postcode'), { auto: `${auto} postal-code`, mode: 'numeric', check: 'zip', cls: 'short' })}${select(`${x}pref`, w('都道府県', 'Prefecture'), prefs, { auto: `${auto} address-level1`, cls: 'short' })}
${field(`${x}city`, w('市区町村、番地', 'City, street and number'), { auto: `${auto} street-address` })}${field(`${x}bldg`, w('建物名、部屋番号', 'Building and room'), { req: 0, auto: `${auto} address-line2` })}</div>`;
  const person = (x, auto) => `<div class="grid">${field(`${x}name`, w('お名前', 'Name'), { auto: `${auto} name` })}${field(`${x}tel`, w('電話番号', 'Telephone'), { type: 'tel', auto: `${auto} tel`, mode: 'tel', check: 'tel' })}`;
  const mail = field('mail', w('メールアドレス', 'Email address'), { type: 'email', auto: 'email', mode: 'email', check: 'mail' });
  const form = (id, body) => `<form id="${id}" novalidate><p class="alert" role="alert" hidden></p>${body}</form>`;
  const privacy = w(`<a href="PRIV" target="_blank">個人情報の取り扱い</a>に同意する`, `I agree to the <a href="PRIV" target="_blank">handling of personal information</a>`);
  const agree = () => tick(privacy.replace('PRIV', url('/rights/')));
  // The public demo says so wherever a visitor could believe an order went out
  const sample = (p) => (shop.sample && p.startsWith('/checkout/') ? `<p class="wrap sample">${w('この画面はデザインの見本です。実際のご注文は承っておりません。', 'This is a design sample. It takes no real orders.')}</p>` : '');
  const go = (p, title, body, opt = {}) => page(p, title, () => `${head(title)}${sample(p)}${body()}${say}`, { cls: 'online', ...opt });
  const tel = '<a href="tel:0729230003">072-923-0003</a>';

  const rows = law.filter(([a]) => /必要料金|支払方法|引渡時期|返品/.test(a));
  // ---- cart: goods left, sum right (虎屋)
  if (!shop.live) {
  go('/cart/', w('カート', 'Cart'), () => `<div class="wrap desk"><div id="cart"></div>
<aside class="sum" hidden><h2>${w('お支払い金額', 'Your order')}</h2><div class="sums" aria-live="polite"></div><p><a class="btn primary" href="${url('/checkout/')}">${w('ご注文手続きへ進む', 'Continue to order')}</a></p></aside></div>`);

  // ---- order: three steps on one page, then the browser's Back goes one step back
  const steps = [['delivery', w('お届け先', 'Address')], ['payment', w('お届け日、お支払い', 'Date and payment')], ['confirm', w('ご確認', 'Review')]];
  const next = (label, back) => `<p class="moves">${main(label)}<a href="${back[0]}">${back[1]}</a></p>`;
  go('/checkout/', w('ご注文', 'Your order'), () => `<div class="wrap"><ol class="steps">${steps.map(([k, l]) => `<li data-to="${k}">${l}</li>`).join('')}</ol></div>
<div class="wrap desk"><div>${form('checkout', `
<div data-step="delivery"><h2>${w('ご注文主', 'Your details')}</h2>${person('', 'billing')}${mail}</div>${L ? '' : address('', 'billing')}
<h2>${words.to}</h2>${radio('dest', w('お受け取りになる方', 'Who receives it'), [['self', w('ご注文主と同じ', 'Deliver to me')], ['other', w('別の方、別の住所', 'Deliver to someone else')]])}
<div id="other" hidden>${person('to_', 'shipping')}</div></div>${L ? address('to_', 'shipping') : `<div id="otheraddr" hidden>${address('to_', 'shipping')}</div>`}
${next(w('お届け日、お支払いへ進む', 'Continue to date and payment'), [url('/cart/'), w('カートへ戻る', 'Back to cart')])}</div>
<div data-step="payment" hidden><h2>${w('お届け日', 'Delivery')}</h2><div class="grid">${select('date', words.date, '', { req: 0 })}${select('slot', words.slot, slots.map((x, i) => `<option value="${i}">${x}</option>`).join(''), { req: 0 })}</div>
<h2>${words.pay}</h2>${radio('pay', words.pay, [['card', words.card, w('ご注文の確定後、クロネコwebコレクトの画面でお手続きいただきます。', 'You pay on the Kuroneko Web Collect page after placing the order.')], ['cash', words.cash, w('商品お受け取りの際にお支払いください。手数料330円を申し受けます。', 'Pay when the sweets arrive. A fee of ¥330 is added.')]])}
<h2>${words.note}</h2>${area('note', words.note)}
${next(w('ご注文内容の確認へ進む', 'Continue to review'), ['#delivery', w('お届け先へ戻る', 'Back to address')])}</div>
<div data-step="confirm" hidden><p class="notyet">${w('ご注文はまだ完了しておりません。<br>内容をご確認のうえ、「ご注文を確定する」をお選びください。', 'Your order has not been placed yet.<br>Please review it, then choose “Place order”.')}</p><div id="review"></div>
<h2>${w('お支払い、お届け、返品について', 'Payment, delivery and returns')}</h2>${dl(rows.map((r) => r.map(text)), 'facts doc')}
<p class="see"><a href="${url('/specified_commercial_transactions_law/')}" target="_blank">${ui.law}</a></p>${agree()}
<p class="moves">${main(w('ご注文を確定する', 'Place order'))}<a href="#payment">${w('お届け日、お支払いへ戻る', 'Back to date and payment')}</a></p></div>`)}</div>
<details class="sum"><summary>${w('ご注文内容', 'Your order')} <b class="grand"></b></summary><div class="lines"></div><div class="sums"></div></details></div>`, { cls: 'online bare' });
  go('/checkout/complete/', w('ご注文完了', 'Order placed'), () => `<div class="wrap narrow"><p class="say">${w('ご注文ありがとうございます。', 'Thank you for your order.')}</p><p id="mailed"><span class="to"></span>${w('宛に、ご注文内容の確認メールをお送りいたします。', ' will receive a confirmation of the order.')}</p>
<p>${w('ご注文内容の変更、ご不明な点は、ご注文番号をお手元にご用意のうえ、お電話ください。', 'To change the order or ask a question, please telephone with the order number at hand.')}<br>${tel}${w('（午前9時～午後5時、定休日：1月1日～3日）', ' (9:00 to 17:00, closed 1 to 3 January)')}</p><div id="order"></div><p class="end"><a class="btn" href="${url('/wagashi/')}">${ui.all}</a></p></div>`, { cls: 'online bare' });
  }

  // ---- enquiry (by telephone, as before), search, list, not found
  go('/contactus/', w('お問い合わせ', 'Contact us'), () => `<div class="wrap narrow"><p>${w('お電話にて承っております。', 'Please telephone us.')}<br>${tel}${w('（午前9時～午後5時、定休日：1月1日～3日）', ' (9:00 to 17:00, closed 1 to 3 January)')}</p></div>`);
  go('/search/', w('商品検索', 'Search'), () => `<div class="wrap"><form id="search" role="search" class="seek"><label class="field"><span>${w('商品名、原材料など', 'Name or ingredient')}</span><input type="search" name="q" autocomplete="off"></label>${main(w('検索', 'Search'))}</form><p class="found" role="status"></p><ul class="cards">${inOrder(() => true).map((p) => card(p, 'h2', '(min-width:1024px) 340px, 44vw', ` data-find="${esc(plain([p.title, t(p.title), ...p.cats.flatMap((c) => (cats[c] ? [cats[c].ja, n(cats[c])] : [])), ...p.desc.map(t), ...p.spec.slice(0, 1).flat().map(t)].join(' ')))}"`)).join('\n')}</ul></div>`);
  go('/hto_online/', ui.online, () => `<div class="wrap"><ul class="cards">${inOrder((p) => codes[p.slug]).map((p) => card(p, 'h2', '(min-width:1024px) 340px, 44vw', '', priceTag(p, p.items.filter((i) => i.buy)))).join('\n')}</ul></div>
<section class="wrap guide"><h2>${w('オンラインショップのご利用案内', 'How to order online')}</h2>${dl(rows.map((r) => r.map(text)), 'facts doc')}</section>`);
  if (!L) page('/404/', 'ページが見つかりません', () => `${head('ページが見つかりません')}<div class="wrap narrow"><p>お探しのページは、移動または削除された可能性がございます。</p><p lang="en">The page you are looking for may have been moved or removed.</p><p class="end"><a class="btn" href="${url('/')}">トップページへ</a> <a class="btn" href="${url('/').replace(/index.html$/, 'en/index.html')}" lang="en">English</a></p></div>`);
  const data = { CATALOG: catalog, SLOTS: slots, PREFS: Object.fromEntries(FEES.flatMap(([, ja, en]) => ja.split(' ').map((p, i) => [p, L ? en.split(' ')[i] : p]))) };
  return { say, data };
}
