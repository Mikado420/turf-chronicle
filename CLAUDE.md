# ターフクロニクル 第1段階

競馬の予想と育成のゲーム。1人で1年（52週）を遊べる試作を作る。TypeScript + Vite + React。スマホの横画面（844×390）。

## 決まり
- 今やることは `tasks/` の1つだけ。その中の「読むもの」以外は、必要になるまで開かない。
- 数値は `src/config.ts`、型は `src/core/types.ts` と `src/game/types.ts`。同じことを別の所に書かない。
- `src/core` は完成品。読むのは型と関数の1行目まで。直すのは `npm run check` で誤りと分かったときだけ。
- `src/core` と `src/game` では `Math.random` `Date` 画面の部品を使わない。乱数は `rng(seed)`。
- 隠す値（peak、traits、wave、fatigue、growth）を画面に渡さない。渡してよいのは `HorseView` だけ。
- 画面は `src/ui/samples/*.html` を写してから中身を差し込む。CSSは `base.css` にそろっている。足りない分だけ `src/ui/extra.css` に書く。
- 企画書（`docs/spec`）は、迷ったときに `00-目次.md` から該当の節だけ検索して読む。【決定】は変えない。
- 3D（`src/race3d`）の `horses.js` `track.js` `post.js` は完成品で1行が長い。開かずに `README.md` を見る。動きは作らず、位置は `game/replay.ts` の `smooth` だけを使う。
- 実在の写真、ロゴ、勝負服、騎手名は使わない。

## 進め方
- 確かめるのは `npm run check`（型とテスト。失敗した所だけ出る）。`npx tsc` などを直接動かさない。
- 画像は自分で開かず、`look` に任せる。1つの画面につき2回まで。
- ファイルは300行を超えたら分ける。直すときは必要な行だけ読む。
- 返事は短く：変えたファイル、確かめた結果、残った問題だけ。手順やコードの説明はいらない。
- 迷ったら簡単なほうを選び、`NOTES.md` に1行書いて進む。止まって聞くのは、【決定】と食い違うときだけ。
- 自動進行（`/auto`）では、合否の判定、記録、`git commit` は `tools/auto.mjs` が行う。`.auto.json` は手で変えない。

## 圧縮するとき
変えたファイル、通っていないテスト、NOTES に書いた判断だけを残す。
