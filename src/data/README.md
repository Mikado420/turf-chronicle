# データの形（JSONは開かず、これを見る）

- `races.json`：`Race[]` 176件（`src/core/types.ts`）。使うときは `calendar.ts` の `RACES` から。
- `legends.json`：60件 `{id,name,sex,turf,dirt,min,max,pref,level,phases:("2"|"3"|"O")[],accident:"never"|"default"}`。level は総合力、O は古馬。
- `names.json`：`{head:string[40],tail:string[30],femaleTail:string[6],sire:string[12],trainer:string[6]}`。馬名は head＋tail（9文字以内、重複なし）。
- `lines.json`：
  - `hint.{tired,good,bad,neutral}` 各12（8字以内）、`hintLong.{同じ4つ}` 1文
  - `report.{fresh,normal,tired,danger}` 各8、`report.{rest,won,lost,late,boxed,bump,shoe,bleed,fib,stop,fall}`。`{w}` は週
  - `trait.{gate,temper,nimble,hand,wet,pack}` は [値が＋のとき, −のとき]。ただし temper は逆で [−, ＋]
  - `distance` `{a}{b}`、`growth.{early,normal,late,peak,down}`、`next.{fit,short,far,near,surface,strong,easy,trial,rest}` `{g}` は本番のレース名
  - `race.*` は中継の字幕。`{h}` 馬名、`{b}` もう1頭
