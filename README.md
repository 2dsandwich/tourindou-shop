# 桃林堂 online shop: redesign demo

A demo redesign of the website of 風土菓 桃林堂, a wagashi house in Yao, Osaka. Japanese and English, static, no dependencies.

The cart, checkout, account and forms work on the page only. Nothing is sent, charged or ordered. The shop's real website is https://www.tourindou100.jp/.

- Build: `node scripts/build.mjs` writes `dist/` (macOS, which makes the AVIF photos with `sips`)
- Public demo: `ROOT=/tourindou-shop/ node scripts/build.mjs`. It adds one line to the order, contact and account pages saying that this is a sample; without `ROOT` the line is gone
- Check: `python3 scripts/check.py`
- Design rules, and how to connect the real services: `DESIGN.md`

The photos, texts, name and crest belong to 桃林堂. Credits for the lettering and the noren are in `noren/CREDITS.md`.
