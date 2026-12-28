#!/bin/bash
# お知らせなどを直したあとに開く。「確認用」は見るため、「公開用」はサーバーへ送るため
cd "$(dirname "$0")" || exit 1
export PATH="/opt/homebrew/bin:/usr/local/bin:$HOME/.local/bin:$HOME/.local/share/mise/shims:$PATH"
make() { node scripts/build.mjs && python3 scripts/check.py; }
make && python3 scripts/fonts.py && make && rm -rf 確認用 && mv dist 確認用 &&
  export SITE=https://www.tourindou100.jp && make && rm -rf 公開用 && mv dist 公開用 &&
  echo && echo "できました。確認用の index.html を開いて確かめ、公開用の中身をサーバーへ送ってください。" && exit
echo; echo "できませんでした。上の文を担当者へ送ってください。"; exit 1
