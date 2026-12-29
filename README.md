# 桃林堂 online shop: redesign

A new look for the website of 風土菓 桃林堂, a wagashi house in Yao, Osaka. Japanese and English, static, no dependencies. Texts, prices and the way to order are those of https://www.tourindou100.jp/. The English version is new.

`node scripts/build.mjs` writes `dist/` (macOS, which makes the AVIF photos with `sips`). Three ways:

| Command | For | Cart |
| --- | --- | --- |
| `node scripts/build.mjs` | looking at it from a folder | sample |
| `ROOT=/tourindou-shop/ node scripts/build.mjs` | the public demo on GitHub Pages; the order pages say that they are a sample | sample |
| `SITE=https://www.tourindou100.jp node scripts/build.mjs` | the real address: search engine files, `.htaccess`, no sample pages | the shop's present ショップメーカー cart |

- Check, with the same `SITE` or `ROOT`: `python3 scripts/check.py`
- News: a text file in `お知らせ/` (see `お知らせ/書き方.md`), then open `更新.command`. It makes `確認用/` to look at and `公開用/` to upload
- Uploading: leave the old files in `img/` and `fonts/` on the server until the next upload. A page already open may still ask for them
- Design rules: `DESIGN.md`

The sample cart sends, charges and orders nothing.

The photos, texts, name and crest belong to 桃林堂. Credits for the lettering and the noren are in `noren/CREDITS.md`.
