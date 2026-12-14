# naiji — 無い字

漢字の骨格（IDS）を選び、その骨格を持つ字を選び、葉をひとつ選んで、そこに次の字を流し込む。
それを何層か繰り返して、Unicode に無い一文字を作る。

pick a skeleton (IDS), a kanji that has it, one of its leaves — and nest another kanji there.
repeat a few layers down; what comes out is a character that does not exist.

## 使い方

- **Auto**: 層の数を決めて ⚄ New。骨格と字と葉をランダムに引いて入れ子にする
- **Manual**: 層ごとに depth / 骨格 / 字 / 葉を自分で選ぶ。字や葉を変えても、下の層が条件を満たすなら残る
- **Series**: 部首や部品を固定して、残りを引き直した変種を 2×2 / 3×3 に並べる。fix で「部首（外側の層）／部首（全層）／骨格のみ」を選び、層ごとに固定する部品（同じ位置に同じ部品を持つ字に限る）や字そのものを指定できる。部首は「流し込み先でない側で、同じ骨格・同じ位置の仲間がいちばん多い部品」で近似する。コマを選んで位置だけ微調整し、タイルで書き出す
- キャンバス上で字をクリック → 層を選択。ドラッグで移動、ホイール／ピンチで拡大縮小
- **SVG / PNG**: 静止画。IDS の設計図と `in Unicode` / `not in Unicode` の判定が入る
- **▶ Export**: 組み立てのアニメーション（構造のシャッフル → 部品のシャッフル → 決定 → 次の層）を 1080×1080 / 30fps の MP4（H.264 + AAC）に書き出す。音は同じ時刻表から合成して埋め込む

## ファイル

| file | |
|---|---|
| `index.html` / `nest.js` | 通常ページ（Auto / Manual / Series） |
| `naiji-export.html` / `naiji-export.js` | 録画ページ |
| `naiji-core.js` | 装置の中身：IDS の木・KanjiVG の部品・入れ子の変換・描画 |
| `naiji-anim.js` | 組み立てのシーケンス（タイムライン・候補の抽選・描画・音） |
| `kvg_all.json` | KanjiVG 6,984 字の筆画・部品木（`src/build_kvg_all.py` で生成） |
| `ids.json` | 6,517 字の IDS（`src/build_ids.py` で生成。cjkvi-ids の [J] 優先） |
| `export-credits.js` | 出力内の出典・ライセンス表示 |
| `mono.woff2`, `mono-bold.woff2` | JetBrains Mono (OFL 1.1) |
| `mp4-muxer.js`, `webm-muxer.js` | [mp4-muxer](https://github.com/Vanilagy/mp4-muxer), [webm-muxer](https://github.com/Vanilagy/webm-muxer) (MIT) |

ビルド工程はない。静的ファイルをそのまま置けば動く（GitHub Pages など）。
`kvg_all.json` は 19 MB（gzip 後 6 MB）。

## データと謝辞

- 字形・部品の木：[KanjiVG](https://kanjivg.tagaini.net/) © Ulrich Apel — [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/)
- IDS：[CJKVI-IDS](https://github.com/cjkvi/cjkvi-ids) の `ids.txt`（[CHISE](http://www.chise.org/) IDS の派生。CHISE の条件＝GPLv2 に従う）
- 読み・意味：[KANJIDIC2](https://www.edrdg.org/wiki/index.php/KANJIDIC_Project) © [EDRDG](https://www.edrdg.org/) — [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)（[kanji-data](https://github.com/davidluzgouveia/kanji-data) 経由）
- フォント：[JetBrains Mono](https://www.jetbrains.com/lp/mono/) — SIL OFL 1.1

## ライセンス

自作コードは MIT License。外部ライブラリ・フォント・データには、それぞれの配布条件が適用されます。

[出典・第三者ライセンス](THIRD_PARTY_NOTICES.md)に、対象ファイルと JSON 内の範囲、著作権表示、加工内容、元データを記載しています。原文は `licenses/` に同梱しています。

SVG・PNG・Series・動画には下部中央に `credits: ogrew.github.io/naiji/credits.html` の1行を小さく自動表示します。SVG には埋め込みフォントの OFL 原文も含めます。

画像・動画を公開するときの表示例は [credits.txt](credits.txt)、画面から読める案内は [出典・ライセンス](https://ogrew.github.io/naiji/credits.html)を参照してください。

## 関連

- [rigo](https://ogrew.github.io/rigo/) — 漢字を部品にほどき、部品を別の字へ渡す装置
- [jigumi](https://ogrew.github.io/jigumi/) — 漢字の部品をブロックとして敷き詰める装置
- [ouhen](https://ogrew.github.io/ouhen/) — IDC の形をした部品の塊が、グリッドを行き来する装置
