# データの形（JSONは開かず、これを見る）

- `races.json`：`Race[]` 176件（`src/core/types.ts`）。使うときは `calendar.ts` の `RACES` から。
- `legends.json`：60件 `{id,name,sex,turf,dirt,min,max,pref,level,phases:("2"|"3"|"O")[],accident:"never"|"default"}`。level は総合力、O は古馬。
- `names.json`：架空馬の名前の材料 `{kata:[{w:出やすさ,a:前の言葉,b?:後ろの言葉}](6つの作り方),female:牝馬の後ろの言葉,maleOnly,femaleOnly,ng:実在の馬と同じになる組,sire,trainer,mukashi:前の材料}`。作るのは `tools/namae.py`、使うのは `src/game/namae.ts`。
- `kishu-hoka.json`：`{hoka:{名前:[[年の初め,終わり]か乗った年,地方か,海外か]},chiho:一覧のうち地方の騎手の id}`。架空馬の騎手に使う（`tools/kishu.py`）
- `lines.json`：
  - `hint.{tired,good,bad,neutral}` 各12（8字以内）、`hintLong.{同じ4つ}` 1文
  - `report.{fresh,normal,tired,danger}` 各8、`report.{rest,won,lost,late,boxed,bump,shoe,bleed,fib,stop,fall}`。`{w}` は週
  - `trait.{gate,temper,nimble,hand,wet,pack}` は [値が＋のとき, −のとき]。ただし temper は逆で [−, ＋]
  - `distance` `{a}{b}`、`growth.{early,normal,late,peak,down}`、`next.{fit,short,far,near,surface,strong,easy,trial,rest}` `{g}` は本番のレース名
  - `race.*` は中継の字幕。`{h}` 馬名、`{b}` もう1頭

## 第2段階のデータ（検査は `tests/data.test.ts`）
- `meiba.json`：1,228頭 `{id,name,born,sex,level,stats:[スピード,スタミナ,瞬発力,根性,パワー],health,healthYoung(3歳まで),turf,dirt,min,max,style,temper,grow,long,traits,g1,g1eq(地方2勝で1勝),fee(牡の始まりの種付け料),breed:[始,終。0は続く]|null,futatsuna|null,guest?(国)}`。id は `m番号`、招待馬は `g番号`
- `public/data/saigen/年.json`：再現の材料 `[{race(races.json の id),name,md:[月,日],n(頭数),tm?(勝ち時計。距離か芝・ダートが今と違う年は無い。tools/kachidokei.py),R(going は実際の馬場),H:[{h(名前),id,o(着順。0は中止など),p(人気),od?(実際の単勝の倍率),mg(着差の秒。1着は2着との差),t6(残り600mの通過),pref,flex,kg,tk(寄せる重さ),sc(道中の台本),j(騎手)}]}]`。名前が `＊` で始まる馬は代役（id なし）
- `nittei.json`：上にない3レースの出走 `{"年|レース":[[id,着順]]}`
- `public/data/senreki/生まれ年.json`：`{id:[[年,月,日,場,レース,格,芝ダ,距離,馬場,頭数,人気,着順,着差,時計,上がり,斤量,勝ち馬か2着馬]]}`。`shotai.json` は招待馬の海外の分
- `links.json`：`{links:{"年レース":[前提]},groups:[[まとめて決める組]]}`
- `meijikkyo.json`：`{"年|レース":[{h(馬id),w(流す場面。captions.ts の when),s(言葉),b?(相手),pos?,f?(1 先頭のとき 2 勝つとき),need?(前提のレース。名馬全頭が史実の着順だったとき),jo?(言ってよい条件。文字か並び),kae?:[{s,jo?}](合わないときの言い換え。上から順に試し、どれも合わなければ言わない)}]}`。言葉の中の `<戦>` `<勝>` はこのレースを勝ったあとの数、`<冠>` はGⅠの勝ち数、`<頭>` は史上何頭目の三冠馬か。条件は `src/game/tashikame.ts` が、この世界の戦績で確かめる：`無敗` `勝:レース` `未勝:` `負:`(走って勝っていない) `年勝:`(今年) `昨勝:` `昨負:` `着:レース=2` `昨着:` `前勝(:レース)` `前負` `前着:2` `前間:週(-週)` `前レコード` `走:何戦目` `G1:これまでの勝ち数` `G1馬` `芝G1` `初:芦毛|牝|連覇=レース`(ほかにした馬がまだいない) `未下:x@相手` と、このレースの `出:x@相手` `下:x@相手`(先着した) `内:3@相手`。終わりに `@馬id` を付けると、その馬のこと
- `shuboba.json`：`{kaigai,nihon:[{name,from,to,fee,kodashi,…}],kodashi:{id:0〜5}}`（0ランダム 1低い 2やや低い 3ふつう 4高い 5とても高い）
- `hinba.json`：390頭 `{id?,name,kind:"haha"(母として有名)|"meiba"(名馬の牝馬),meihin,from?,to?(ない馬は meiba の breed),kodashi,foals:{子の名前:1 GⅠ馬|0 重賞馬など},rentFirst,rent}`
- `coats.json`：史実の馬の毛色 `{馬の名前:毛色}`（8種類）。名馬1,227頭（記事のないレジェーロだけ無い）・名牝・種牡馬。出どころは Wikipedia日本語版の「競走馬」の表と血統表。作るのは `tools/keiro.py`。引くときは `coatOf`（`keiro.ts`）か、競馬界にいない馬は `soraKeiro`（`data.ts`）
- `shirushi.json`：史実の馬のマーキング `{馬の名前:"顔・左前・右前・左後・右後"}`（5字。顔 0なし〜6三日月、脚 0なし〜3長白、`-` は分からない）。266頭。公式の記録と記事の言葉を先に、残りは写真を読んだ結果（`tools/legends/shirushi.tsv`）。作るのは `tools/shirushi.py`。引くときは `shirushiOf`（`src/game/shirushi.ts`）
- `ketto.json`：史実の父と母 `{馬の名前:[父,母]}`。約6,000頭。分からない所は空の文字。引くときは `kinOf`（`src/game/data.ts`）を使う
- `hito.json`：`{kishu,chokyoshi:[{id,name,from,to(9999 今も),only?(1なら海外から来た騎手。使える年は from〜to のまま),st[5],rank(SABC×5),good}]}`
- `imyo.json`：`{id,name,female(空なら王→女王),cond,rare 1〜4,cat}`、`hitokoto.json`：`{レース:[言葉]}`、`styles.json`・`calls.json`：実況の文
