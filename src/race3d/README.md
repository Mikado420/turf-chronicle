# 3Dのレース

| ファイル | 役目 | 直してよいか |
|---|---|---|
| `stage.js` | 舞台。カメラ、時間帯、画質の自動調整、1コマの描画 | よい |
| `venues.js` | 競馬場ごとの見た目（スタンド、幅、時間帯）。1周や坂は `core/sim/courses.js` の値を使う | よい |
| `track.js` `horses.js` `gait.js` `post.js` | 競馬場、馬、走り方、仕上げ | 必要なときだけ、該当の行を検索して |

- 中継の入口は `tv/index.ts` だけ（部品は `tv/*.js`）。画面側は `src/ui/Tv.tsx`、読み込みは `src/ui/stage3d.ts`、背景の1枚は `tv/haikei.ts` と `src/ui/haikei.ts`。
- 見た目の確認：`npm run shot -- 名前 "/?scene=レース&race=r057&at=20"`（race はレースの番号、at は発走からの秒か場面名 intro・entry・starter・fan・gate・goal）。背景の3Dは `&haikei` を付けると、観戦しなくても描く。`&view=2d` で2D。
- 3Dが使えない端末と、影・陰・もやを切っても毎秒20コマに届かない端末では、自動で2D（`RaceFlat.tsx`）になる。
- スタンドの形を実物に寄せてあるのは東京・中山・京都・大井だけ。ほかは近い形を借りている。
- 引き込み線は、向正面を後ろへ延ばした250mまでの発走地点だけ作る。それより遠い発走地点（東京芝2000mなど）はコーナーの途中から出る。
- 名馬の毛色 `src/data/coats.json` は、2027-01-01 に全頭調べ直した（`tools/keiro.py`）。
