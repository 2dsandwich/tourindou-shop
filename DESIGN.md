# 桃林堂 redesign: design rules and where they come from

Measured at 1440×900 on 27 December 2026 (type, columns, header, hero, grid, from the live DOM): とらや, 鈴懸, 鍵善良房, 亀屋良長, 一保堂茶舗, 塩瀬総本家, たねや, 叶匠壽庵, 末富, 本松葉屋, 高林堂, 微笑庵, 飯尾醸造. Some found through mihoncho.com (129 wagashi sites) and SANKOU! (和風).

| decision | here | evidence |
| --- | --- | --- |
| Content width | 1160px, one gutter | とらや 1100, 鍵善 1090, 鈴懸 1140 |
| Page name | inner pages: hangs at the left of everything and stays while the page moves, vertical in Japanese (32px), level PT Serif in English. Below 1024px on top. Item pages keep their own layout | たねや |
| Section title | 28px mincho, left, horizontal | とらや 32, 一保堂 26-30, 叶匠壽庵 30, たねや 27 |
| Body | 16px mincho, line-height 2 (1.7 in English) | 一保堂 16/2.0, 亀屋良長 16/2.0 |
| Header | crest (72px) and 16px mincho nav at the left, signs at the right, 96px, clear over the opening photo. Scrolled: white, 72px, crest 56px, signs only | とらや: 96px clear over the photo, white and low once scrolled |
| Name | the shop's own brush lettering 桃林堂, `assets/logo.svg` (traced from the owner's picture), beside the crest below 1024px, in both languages. Wide header and footer: crest only | the owner's choice |
| English titles | above the text at every width, 32px, 56px below; no column at the left. Japanese stays upright at the left | 19 of 27 sites looked at on 29 December 2026 (たねや, 鈴懸, 虎屋, 民藝館, 資生堂ギャラリー); none sets the only title on its side |
| Page change | the header starts as the last page left it and moves to its own state as the page fades in; the other language opens at the same place | the owner's choice |
| Hero | three photos of one sweet each, 100svh at every size, only the name on them; 7 s apart, 1.8 s fade, pause button | とらや full screen, no words; HIGASHIYA 2 s fades; 亀屋良長 rotates |
| Vertical text | the greeting, sweet names on the opening photos, noren, shop names | 両口屋是清 and 鈴懸 set it alone in white space |
| Noren | category navigation on the home page, 3D render (`noren/`, `./render.sh`) in the indigo and 隷書 lettering of the shop's own noren (山本駅前店 photo): joined top with the crest whole, slits below. A cloth curls up under the mouse | 鈴懸, 鍵善 and 塩瀬 all lead with theirs |
| Product list | grouped by kind, 3 across, photo, name, price and nothing else | とらや, 鍵善 |
| Category row | text between two hairlines | 飯尾醸造 商品紹介 |
| Product page | photo left, title and text right; what it costs online and the way to buy directly under the price; box sizes below | とらや 625px photo + 32px title; 鍵善 530px photo |
| Section gap | 144px (88px on phones) | たねや 148-240, とらや 100, 塩瀬 100 |
| Menu under 桃林堂の和菓子 | full-width white panel: every category with its sweets, and price list, ordering, tea rooms | とらや 取扱商品 / 商品に関する情報 |
| Sliding row | all sweets, four and the edge of the fifth, thin arrows | とらや, たねや, 亀屋良長 |
| Round button back to the top | after one screenful; no breadcrumb anywhere | とらや |
| Questions | closed list, + opens one | とらや, 一保堂 |
| Cart | goods left, grey sum right; adding keeps you on the page and shows a bar under the header | とらや |
| Order | three steps, header with the crest only, a review page that says the order is not placed yet | たねや (seven steps), 鶴屋吉信 |
| Buttons | 1px outline, square | 塩瀬 オンラインショップへ, たねや |

Colours: 白 #FFFFFF for every ground, #EFEFED for the footer and the order sum, 墨 #1D1B1A, 鼠 #66625F, 餡 #682A2B (the current shop site's own colour: current category, cart buttons, links on hover and focus, selected text, what is wrong in a form), 罫 #D9D7D3. The noren alone is 藍 #322F62, like the real one.
Type: PT Serif (Latin, numerals) + Shippori Mincho, weight 400 everywhere, no second typeface but the noren's. The files in `assets/fonts` hold only the characters the site uses: after new text run build, `python3 scripts/fonts.py`, build. What visitors type is shown in the system mincho (`--field`). Sizes 14 (nothing smaller: many buyers are older), 15, 16, 18, 20, 24, 28, 32, 44.
Corners: square everywhere. Grid gap 32px (12px phone).
Photos: styled shots at 7:5 (their native ratio). White-backdrop shots sit on white with multiply. Packshots only in the product rows, whole, never enlarged. Two red backdrops never touch in a grid.
Motion (all off under reduced motion): one timing, .3 s (`--t`), for every change of state. Header, panel, text, crest and line move as one sheet: Safari adds up nested colour transitions, so only one element in each chain has one. Page fade waits for fonts and the photos in view (4 s at most). Card photo grows 4% over .6 s on hover; photos further down fade in over 1 s the first time. Category change, cart and checkout steps cross-fade (`window.smoothly`), folds open by height. Text never moves by itself.
Copy: Japanese is the live site's. `content/tone.json` holds the sentences put in a quieter tone (no exclamation marks, figures and links unchanged); everything else is word for word. content/source holds the original; `python3 scripts/check.py` compares it, and checks that prices stay with their option, facts with their shop, English figures with the Japanese, and every link.

## Behaviour (added 27 Dec 2026)
- Page change: everything under the header goes white, footer included, until the next page has loaded.
- Sweets tabs never change page. Every list page holds all the sweets; a tab shows and hides cards and keeps the choice in the URL's `#`. A link to the page already open scrolls to the top.
- 桃林堂の和菓子 opens a list of categories on hover and on keyboard focus.
- A paragraph that fits on one line has no width limit (`oneLine` in build.mjs). The limits are for long paragraphs.
- Safari's engine breaks lines where Chrome does not: brackets, amounts, times and ranges sit in `.nw` spans, long phrases get extra breaks (`ja-breaks.mjs`). Check line breaks in WebKit.
- 求人案内 (`content/jobs.json`) carries what the shop's own recruitment page says (arwrk.net/recruit/fuudoka-tourindou1925), put into this site's layout. The layout is `scripts/recruit.mjs`: key figures first, conditions and questions folded with their answer in short beside the name, nothing left out.
- 価格一覧表 (`content/prices.json`) is the original page's two price sheets as text. They date from 20 June 2024 and are lower than the product pages, so the page shows that date.

## Photos
- `photos/` holds the originals and is never changed. `scripts/photos.py` makes `graded/`, which the site uses: whites become a warm paper white with soft light from the upper left, strong colours are calmed by up to a quarter, dim photos open up a little, the sweets keep their own tones.
- Light and colour only. Nothing is added, removed or reshaped. Pack shots and logos are left as they are.
- `scripts/hero.py` widens the backdrop of 本煉羊羹2 for the opening photo, smooths it and lets the plate's shadow run out past the old edge; sweets and plates are untouched.
- Corrections for single photos are in `content/photos.json`. After adding a photo: `uv run --no-project --with pillow --with numpy python scripts/photos.py`, then build.

## Hover
One rule per kind, in one block of style.css: a line draws itself under words, buttons fill from the left, signs move a little, photos grow 4%. The line is as wide as the words and no wider (it sits on a span, not on the box).

## Noren shadow
One light, the render's: left, above and in front, a wide window and some sky. site.js sends 64 rays past the real shape of the lifted sheet, so wall, cloth and neighbours get one shadow, sharp where the cloth is near the wall, wider and paler where it is far. One canvas lies over the whole row. The lift is small (`W * .34`, clear of the lettering), slow, and starts only after the pointer has rested 110 ms. `HEM` is measured from the picture: measure again after a new render.

## Screens
Below 600 one column (cards 2), 600 to 1023 cards 3 and forms 2 columns, from 1024 the frame with the hanging page name and the sum at the side. A window lower than 600px (phone on its side) lets go of everything that sticks. The labels at the header's right show from 1280px. 商品一覧 repeats a sweet under each of its kinds; the other lists show it once, what is out of season last, and お菓子の詰合せ gives the price of the smallest set.

## Online shop
It does what the site before did: a set, a quantity, the cart. The old site had no accounts and no のし form, so there are none here.
- Real address (`SITE`): the item pages send the shop's own order codes to the shop's present cart, as the old pages did. `check.py` compares every form with `content/source`. `assets/shop.js` only marks what is out of season, tidies the quantity and stops a double click from ordering twice.
- Sample (`assets/order.js`, pages in `scripts/shop.mjs`): a cart and an order screen in this site's look. To use them for real, replace the two functions in `services`. The server must work out the prices itself from the codes and quantities. `placeOrder` gets the same `id` when an order is sent again, and `replaces` when it takes the place of an unpaid one. The dates (7 to 45 days ahead, never 1 to 3 January) and times of day are proposals.
- Fees, payment and exchange rules are the shop's own (特定商取引法に基づく表記).
- Out of season (`season` in site.json, from 販売予定期間 on the item pages; 上旬, 中旬, 下旬 read as the 1st, 11th, 21st to the 10th, 20th, last): the card says 販売期間外 and goes to the end of its group, the home page leaves it out, the item page has no way to buy. The visitor's day in Japan decides.
- Words that the scripts put on a page stand in `#say` in shop.mjs, so that they get the site's line breaks and font.
- オンラインショップ in the header opens `/hto_online/`, which is missing on the old site: what can be ordered, at its online price, then the shop's own rules. 求人案内 is in the phone menu and the footer. Below 1024px the other language is in the menu too, not in the header.
- `scripts/htaccess` sends the old addresses to the new ones and sets caching. Tested with Apache 2.4; the shop's plan at KAGOYA is not known yet.
