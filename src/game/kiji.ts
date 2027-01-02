// ニュースの記事の文と表：重賞の結果、愛馬の結果、展望、引退とけが（docs/kimari/6）。ほかの話題は tokushu.ts、言い回しの道具は fude.ts
// 起きたこと（位置・流れ・上がり・着差・時計・過去の対戦）だけから書く。いちばん面白い所を選び、記事ごとに書き出しと終わり方を変える
import { frame, raceById, RACES } from "../core/calendar";
import type { Horse, RunRecord } from "../core/types";
import { crown, crownName, cornersOf, erabu, gapText, graded, gradeScore, gradeText, lengths, mae, months, ownerName, ran, same, sec, secGap, sexAge, streakAt, styleOf, surf, tally, top, weeksBetween, who, winsOf, type Fude, type Item, type Style } from "./fude";
import { jockeyName } from "./hito";
import { coatOf } from "./keiro";
import { monthAt } from "./koyomi";
import type { NewsRow, NewsPay, Notice, OddsTable, WeekRace, World } from "./types";

const JUSHO = new Set(RACES.map(r => r.name));
const GOING = ["良", "稍重", "重", "不良"];
export const clockText = (t: number): string => (t >= 60 ? `${Math.floor(t / 60)}分${((t % 60) + 1e-6).toFixed(1).replace(".", "秒").padStart(4, "0").replace(/^0(\d秒)/, "$1")}` : t.toFixed(1).replace(".", "秒"));
/** 近3走の着順（左が新しい） */
const recent = (h: Horse, n = 3) => ran(h).slice(-n).reverse().map(r => (r.status === "ok" && r.place ? String(r.place) : "中"));
/** 「5月の」「昨年11月の」 */
export const itsu = (year: number, r: RunRecord) => (r.year === year ? "" : r.year === year - 1 ? "昨年" : `${r.year}年`) + `${monthAt(r.week)}月の`;
export const ban = (n: number) => (n === 1 ? "先頭" : `${n}番手`);
/** 「5着」「最後まで走れず」 */
const chaku = (r: RunRecord) => (r.status === "ok" && r.place ? `${r.place}着` : "最後まで走れず");

/** 走りの中身 */
function flowOf(w: WeekRace) {
  const res = w.result!, ok = res.order.filter(i => res.status[i] === "ok" && res.place[i]), n = ok.length, at = (i: number) => res.corners[i]?.filter(c => c > 0) ?? [];
  const win = ok[0]!, lead600 = Math.min(...ok.map(i => res.time[i]! - res.last3f[i]!)), last = res.time[win]! - lead600;
  const ratio = w.race.distance >= 1400 && lead600 > 0 ? (600 / last) / ((w.race.distance - 600) / lead600) : 0; // 前半とくらべた、最後の600mの速さ
  const pace = !ratio ? "" : ratio > 1.045 ? "slow" : ratio < 0.985 ? "fast" : "even";
  const front = ok.find(i => at(i)[0] === 1);
  return { res, ok, n, at, win, pace, front, last };
}
const oddsText = (x: number) => (x >= 100 ? Math.round(x).toLocaleString("en-US") : x.toFixed(1));
function payOf(w: WeekRace, od: OddsTable | undefined): NewsPay[] | undefined {
  const { ok, res } = flowOf(w);
  if (!od?.trio || ok.length < 3 || res.place[ok[1]!] !== 2 || res.place[ok[2]!] !== 3) return; // 同着の週は、結果の画面で見てもらう
  const [a, b, c] = ok as [number, number, number], two = [a, b].sort((x, y) => x - y).join("-"), three = [a, b, c].sort((x, y) => x - y).join("-");
  return ([["単勝", od.win[a]], ["馬連", od.quinella[two]], ["3連複", od.trio[three]]] as const).flatMap(([name, x]) => (x ? [{ name, rate: oddsText(x) }] : []));
}
const rowsOf = (world: World, w: WeekRace, od: OddsTable | undefined): NewsRow[] => {
  const { ok, res } = flowOf(w), size = w.entries.length;
  return ok.slice(0, 5).map(i => [String(res.place[i]), i + 1, frame(i + 1, size), world.horses[w.entries[i]!.horseId]?.name ?? "", clockShort(res.time[i]!), res.margin[i] ?? "", res.last3f[i]!.toFixed(1), od?.pop[i] ? `${od.pop[i]}人気` : ""]);
};
const clockShort = (t: number) => (t >= 60 ? `${Math.floor(t / 60)}:${(t % 60).toFixed(1).padStart(4, "0")}` : t.toFixed(1));


// ---- 重賞の結果
const HOW: Record<Style, string[]> = { nige: ["先頭を譲らずに逃げ切り", "逃げ切り"], mae: ["好位から抜け出し", "直線で前をとらえ"], naka: ["中団から差し切り", "中団から伸び"], ushiro: ["後方から差し切り", "直線一気の脚で差し切り"] };
export function resultItem(world: World, w: WeekRace, od: OddsTable | undefined, year: number, extra: { best?: boolean }, f: Fude): Item | null {
  if (!w.result || !graded(w.race)) return null;
  const { res, ok, n, at, win, pace, front } = flowOf(w), { race } = w, H = (i: number) => world.horses[w.entries[i]!.horseId]!;
  if (ok.length < 3 || ok.some(i => !H(i))) return null;
  const h = H(win), i2 = ok[1]!, h2 = H(i2), h3 = H(ok[2]!), r = h.records.find(x => x.year === year && x.week === race.week && x.raceId === race.id) ?? h.records.at(-1)!;
  const name = h.name, pop = od?.pop[win] ?? 0, fav = od ? od.pop.findIndex((p, i) => p === 1 && ok.includes(i)) : -1, hf = fav >= 0 && fav !== win ? H(fav) : undefined, rec = (x: Horse) => x.records.find(q => same(q, r));
  const c = at(win), cl = c.at(-1) ?? 0, style = styleOf(c, n), m = res.margin[i2]!, len = lengths(m), d = res.time[i2]! - res.time[win]!, tie = res.place[i2] === 1;
  const wins = winsOf(h), big = wins.filter(graded), g1 = wins.filter(top), first = g1.length === 1 && top(race), hatsu = big.length === 1 && !wins.some(x => !x.grade && JUSHO.has(x.name)), /* 昔の戦績には、格の記録がない重賞がある */ G1 = race.grade === "G1" ? "GⅠ" : "JpnⅠ";
  const { win: streak, lose, prev, back } = streakAt(h, r), last = wins.find(x => x.raceId === race.id && x.year === year - 1);
  const crownF = hf ? crown(hf, rec(hf)) : "", crown2 = crown(h2, rec(h2)), met = [hf, h2].flatMap(x => { const v = x && mae(h, x, r); return v ? [{ x: x!, ...v }] : []; }), lost = met.find(v => v.b.place! < v.a.place! && v.b.place! <= 5), beat = met.find(v => v.a.place! < v.b.place! && v.a.place! <= 5);
  const cond = `${race.name}（${gradeText(race.grade)}・${surf(race.surface)}${race.distance}m）`, X = `${pop ? `${pop}番人気の` : ""}${who(world, h)}（${sexAge(h, year)}）`;

  // 見出し：前半＝結果、後半＝その意味や相手
  const taoshi = f("taoshi", ["を抑える", "を破る", "を下す"]);
  const main = tie ? `${race.name}は${name}と${h2.name}が同着` : pop >= 8 ? f("tA", [`${pop}番人気${name}が${race.name}制覇`, `${race.name}は${pop}番人気${name}が勝つ`]) : last ? `${name}が${race.name}連覇` : f("tM", [`${name}が${race.name}を制す`, `${race.name}は${name}が制覇`, `${name}が${race.name}制覇`, `${race.name}は${name}が勝つ`]);
  const sub = erabu(f, tie ? [] : [
    first && { tag: "t-g1", p: 90, t: `${G1}初勝利` }, streak >= 4 && { tag: "t-ren", p: 80 + streak, t: f("ren", [`これで${streak}連勝`, `連勝を${streak}に伸ばす`]) },
    hf && crownF && { tag: "t-fav", p: 72, t: `${crownF}${hf.name}${taoshi}` }, crown2 && h2 !== hf && { tag: "t-2", p: 60, t: `${crown2}${h2.name}${taoshi}` },
    hatsu && !first && { tag: "t-first", p: 58, t: f("hatsu", ["重賞初勝利", "うれしい初タイトル"]) }, len >= 4 && { tag: "t-len", p: 66 + len, t: `${gapText(m)}差の圧勝` },
    back >= 15 && { tag: "t-back", p: 56, t: `${months(back)}ぶりの実戦で` }, lost && { tag: "t-kari", p: 54, t: f("kari", [`${lost.x.name}に借りを返す`, `${lost.x.name}に雪辱`]) },
    lose >= 5 && { tag: "t-lose", p: 53, t: `${lose + 1}戦ぶりの勝利` }, /ハナ|アタマ/.test(m) && { tag: "t-hana", p: 50, t: f("hana", [`${m}差の接戦`, `${h2.name}との接戦を制す`]) },
    style === "nige" && { tag: "t-nige", p: 44, t: "先頭を譲らず" }, style === "ushiro" && { tag: "t-oi", p: 46, t: c[0] === n ? "最後方からの逆転" : "後方からの追い込み" }, big.length >= 2 && { tag: "t-gw", p: 40, t: `重賞${big.length}勝目` },
  ], 1)[0]?.t;

  // 1段目：結果と、ここまでの道のり
  const [feat, featN] = tie ? ["", ""] : first ? [f("fg", [`${G1}初制覇を飾った`, `${G1}の初タイトルをつかんだ`]), `${G1}は初めての勝利になる`] : last ? [f("fl", ["昨年に続く連覇を果たした", "2年続けてこのレースを制した"]), "昨年に続く連覇だ"] : hatsu ? [f("fh", ["重賞初制覇を飾った", "重賞を初めて手にした"]), "これが重賞初勝利"] : streak >= 3 ? [`${streak}連勝を飾った`, `これで${streak}連勝`] : [big.length === 1 ? "重賞の勝ち馬に名を連ねた" : f("fw", [`重賞${big.length}勝目を挙げた`, `重賞の勝ち星を${big.length}に伸ばした`]), big.length === 1 ? "大きな1勝になった" : `重賞はこれで${big.length}勝目`];
  const how = f(`how-${style}`, HOW[style]), before = ran(h).slice(-3, -1).filter(x => x.status === "ok" && x.place);
  const lead = tie ? `${cond}は、${X}と${who(world, h2)}が並んでゴールし、同着で優勝を分け合った。`
    : f("lead", [`${race.course}で行われた${cond}は、${X}が${how}、${feat}。`, `${X}が、${race.course}の${cond}で${feat}。`, `${cond}を制したのは、${X}だった。${how}、${feat}。`, `${X}が${how}、${cond}を制した。${featN}。`]);
  const road = erabu(f, [
    lose >= 2 && before.length === 2 && before.every(x => x.place! >= 4) && { tag: "r-lose", p: 60, t: f("rl", [`${before.map(x => `${x.name}${x.place}着`).join("、")}と負けが続いたあとの、${wins.length === 1 ? "初勝利" : `${wins.length}勝目`}だ。`, `${before[0]!.name}は${before[0]!.place}着、${before[1]!.name}も${before[1]!.place}着。苦しい時期を抜け出す勝利になった。`]) },
    back >= 15 && prev && { tag: "r-back", p: 58, t: f("rb", [`${prev.name}以来、${months(back)}ぶりの実戦だった。`, `${months(back)}の休み明けでも、力は落ちていなかった。`]) },
    streak >= 3 && { tag: "r-ren", p: 55, t: `連勝が始まったのは、${itsu(year, ran(h).at(-streak)!)}${ran(h).at(-streak)!.name}から。` }, streak === 2 && prev && { tag: "r-2", p: 46, t: f("r2", [`前走の${prev.name}に続く連勝だ。`, `前走は${prev.name}を勝っていて、その勢いのままに結果を出した。`]) },
    prev && lose >= 1 && prev.status === "ok" && prev.place! <= 3 && { tag: "r-23", p: 44, t: f("r3", [`前走の${prev.name}は${prev.place}着。あと少しで逃していた勝利を、ここでつかんだ。`, `${prev.name}${prev.place}着からの前進だった。`]) },
    prev && lose >= 1 && prev.status === "ok" && prev.place! >= 4 && { tag: "r-4", p: 42, t: f("r4", [`前走の${prev.name}は${prev.place}着。そこから一気に巻き返した。`, `${prev.place}着に敗れた${prev.name}から、すぐに立て直してきた。`]) },
  ], 1)[0]?.t ?? "";

  // 勝負が動いた場面。部品に分けて、記事の形ごとに使う物を選ぶ
  const cf = hf ? at(fav) : [], f0 = cf[0] ?? 0, fl = cf.at(-1) ?? 0, up = res.last3fRank[win]!, W = sec(res.last3f[win]!), L = sec(res.last3f[i2]!), up2 = res.last3f[i2]! < res.last3f[win]! - 0.25, chase = style === "nige" && up2 && d < 0.4, F = front !== undefined && front !== win ? H(front) : undefined, fP = front !== undefined ? res.place[front]! : 0, G = gapText(m), D = d < 0.05 ? "わずかな差" : `${sec(d)}差`, n2 = h2.name;
  const sFlow = pace === "slow" ? f("slow", ["流れは落ち着いた。", "前半はゆったりと進んだ。", "ペースは上がらず、直線の速さが問われる形になる。", "前の馬が息を入れながら運ぶ、静かな流れ。"]) : pace === "fast" ? f("fast", ["流れは速い。", "前半から速い流れになった。", "ペースは緩まず、最後は我慢くらべになる。", "速い流れに、前の馬は苦しくなっていく。"]) : "";
  const sFront = F ? (fP <= 3 ? f("s1x", [`逃げた${F.name}も${fP}着に粘っている。`, `先手を取った${F.name}は、${fP}着まで粘り込んだ。`, `${F.name}が逃げて、最後まで${fP}着を守った。`]) : fP >= 8 ? f("s1y", [`逃げた${F.name}は、直線で${fP}着まで下がった。`, `先頭で引っ張った${F.name}は${fP}着。`, `${F.name}が飛ばしたが、最後は${fP}着に沈んだ。`]) : f("s1b", [`逃げたのは${F.name}。`, `${F.name}が先頭に立った。`, `レースを引っ張ったのは${F.name}。`, `先手を取ったのは${F.name}。`, `${F.name}がハナを切る。`]))
    : style === "nige" ? f("s1", ["スタートから迷わず先頭に立つ。", "自分から先頭に立ち、レースを引っ張った。", "先頭を奪うと、そのまま主導権を握った。", "最初のコーナーを先頭で入り、あとは自分の形に持ち込んだ。"]) : "";
  const sFav = hf && fav !== front && f0 ? (fl - f0 >= 3 ? f("s2a", [`1番人気${hf.name}は${ban(f0)}で進んだが、4コーナーでは${fl}番手まで下がった。`, `${ban(f0)}にいた1番人気${hf.name}は、勝負どころで${fl}番手まで位置を落とす。`]) : f0 - fl >= 3 ? f("s2b", [`1番人気${hf.name}は${f0}番手から、4コーナーで${ban(fl)}まで上がっていく。`, `1番人気${hf.name}も、${f0}番手から${ban(fl)}へと動いた。`]) : f("s2", [`1番人気${hf.name}は${ban(f0)}から。`, `1番人気${hf.name}は${ban(f0)}で機会を待った。`, `1番人気${hf.name}が選んだのは${ban(f0)}の位置。`])) : "";
  const sWin = style === "nige" ? (chase ? f("s3c", [`直線では${n2}が最後の600mを${L}で追い上げる。それでも前には届かない。`, `${n2}が${L}の脚で迫ったが、${name}はもうひと踏ん張りした。`]) : f("s3n", ["直線に入っても脚は鈍らない。", "並びかけられることなく、ゴールまで走り抜いた。", `最後の600mを${W}でまとめ、うしろの馬に出番を与えなかった。`]))
    : cl === 1 ? f("s3a", [`${name}は4コーナーで先頭に立つと、そのまま押し切った。`, `4コーナーで先頭に並びかけた${name}が、直線で抜け出す。`, `${name}が早めに動いて、4コーナーではもう先頭。最後まで押し切った。`]) : !cl ? ""
    : style === "mae" ? f("s3m", [`直線に入ると、${cl}番手にいた${name}が前をとらえる。`, `前を見る位置で運んだ${name}が、直線で先頭に立った。`, `${cl}番手で直線を向いた${name}が、力強く抜け出した。`, `4コーナー${cl}番手の${name}には、まだ余力が残っていた。`, `${name}は${cl}番手から前の馬を追い、きっちりとらえた。`])
    : style === "naka" ? f("s3k", [`中団の${cl}番手で脚をためた${name}が、直線で伸びてくる。`, `${cl}番手で4コーナーを回った${name}は、前の馬を1頭ずつかわしていった。`, `直線で伸びたのは、4コーナー${cl}番手の${name}。`, `${name}は${cl}番手から。前との差を詰め、ゴールの前でまとめてかわした。`])
    : f("s3u", [`4コーナーではまだ${cl}番手。そこから${name}の追い込みが始まった。`, `${name}は後ろの${cl}番手から、前の馬をまとめてかわした。`, `直線だけで${cl - 1}頭を抜き去る、${name}の追い込みが決まった。`, `4コーナー${cl}番手にいた${name}が、直線で前をのみ込んだ。`]);
  const sUp = style !== "nige" && up === 1 ? f("s4", [`最後の600mは、出走馬でいちばん速い${W}。`, `${W}の末脚は、この日のメンバーで最速だった。`, `600mを${W}。ほかの馬とは伸びが違った。`, `${W}は、2番目に速い馬を上回る数字だ。`]) : "";
  const sGap = d < 0.05 ? f("gap0", ["差はわずか。", "写真判定になるほどの接戦だった。", `${n2}との差は、ほとんどなかった。`, `${G}差の決着だった。`]) : m === "大差" ? "2着には大差をつけた。" : f("gap", [`2着${n2}に${sec(d)}差をつけた。`, `${G}差で${n2}を退けた。`, `${n2}との差は${G}だった。`, `ゴールでは、${n2}に${G}の差がついていた。`, `${n2}は${G}差の2着まで。`, `最後は${n2}を${sec(d)}差で抑えている。`]);

  // 負けた馬のこと
  const pf = hf ? streakAt(hf, rec(hf) ?? r).prev : undefined, fp = fav >= 0 ? res.place[fav]! : 0, p2 = od?.pop[i2] ?? 0, C2 = crownName(world, h2, rec(h2)), q2 = streakAt(h2, rec(h2) ?? r).prev, CF = hf ? crownName(world, hf, rec(hf)) : "";
  const fall = fl && fl < fp ? f("k3", [`4コーナーは${ban(fl)}だったが、直線で伸びを欠いた。`, `${ban(fl)}で直線を向いたものの、そこから順位を落とした。`, `${ban(fl)}の好位置を生かせなかった。`]) : f("k4", ["前との差を最後まで詰められなかった。", "直線で見せ場を作れなかった。", "位置を上げられないまま、レースが終わった。"]);
  const mae2 = pf?.place === 1 ? f("k1", [`前走の${pf.name}に続く勝利を逃した。`, `${pf.name}からの連勝を狙ったが、${fp === 2 ? "あと一歩" : "わずかに"}及ばなかった。`]) : pf?.place && pf.place <= 3 ? f("k2", [`${pf.name}${pf.place}着に続き、勝ち切れないレースになった。`, `前走の${pf.name}も${pf.place}着で、惜しい内容が続いている。`]) : pf?.place && pf.place > fp ? `${pf.place}着だった前走の${pf.name}からは、着順を上げている。` : "";
  const rival = tie ? "" : hf ? (fp <= 3 ? `${CF}は${fp}着。${mae2}` : `${CF}は${fp}着に終わった。${fall}${p2 >= 7 ? `代わって${p2}番人気の${n2}が2着に入っている。` : ""}`)
    : up2 && !chase ? f("k5", [`敗れた${n2}も、最後の600mは勝ち馬を上回る${L}。負けて評価を下げる内容ではない。`, `${n2}の${L}は、勝ち馬より速い。位置取りの差が、そのまま結果に出た。`, `2着の${C2}は、${L}の脚で追い上げた。次につながる走りだった。`]) : p2 >= 7 ? `2着には${p2}番人気の${C2}、3着には${h3.name}が入った。`
    : ran(h2).length >= 3 && q2?.place === 1 ? f("k7", [`${C2}は、前走の${q2.name}に続く連勝を逃した。`, `${q2.name}を勝ってきた${C2}の勢いを、ここで止めた。`, `2着の${C2}も、${q2.name}を勝ったばかりの好調馬だった。`]) : q2?.place && q2.place >= 6 ? f("k8", [`2着の${C2}は、前走の${q2.name}${q2.place}着から巻き返した。`, `${C2}も、${q2.place}着だった${q2.name}から大きく着順を上げている。`, `${q2.name}で${q2.place}着だった${C2}が、2着まで来た。`])
    : f("k6", [`2着は${C2}、3着は${h3.name}。`, `${C2}が2着、${h3.name}が3着に続いた。`, `${C2}も力は出したが、勝ち馬が上だった。3着は${h3.name}。`, `3着には${h3.name}が入った。`, `${n2}は2着、${h3.name}は3着で、ともに賞金を加えている。`, `${C2}、${h3.name}と続いて上位が決まった。`]);

  // この勝利の意味
  const old = (world.shiryo?.races[race.id] ?? []).filter(x => x[0] < year && x[1] > 0), wide = old.filter(x => x[1] >= 6), trial = race.trial && raceById(race.trial.race), T = trial && trial.week > race.week ? trial : undefined;
  const course = ran(h).filter(x => x.course === race.course), styles = big.map(x => styleOf(cornersOf(x), x.field ?? 16)), known = big.every(x => cornersOf(x).length), wet = ran(h).filter(x => (x.going ?? 0) >= 2), kazu = `${tally(ran(h))}`;
  const star = ok.slice(3).filter(i => i !== fav).map(H).find(x => winsOf(x).filter(q => q.grade === "G1").length >= 1);
  const imi = erabu(f, tie ? [{ tag: "i-tie", p: 50, t: "勝ち馬が2頭になる、めったに見られない決着だった。" }] : [
    lost && { tag: "i-kari", p: 64, t: `${itsu(year, lost.a)}${lost.a.name}は、${lost.x.name}が${lost.b.place}着で${name}は${chaku(lost.a)}。${f("i-kari", [`${months(weeksBetween(lost.a, r))}後の再戦で、借りを返した。`, "同じ相手に、今度は先着してみせた。", "あのときの差を、きっちりひっくり返した。", `今度は${name}が前でゴールした。`])}` },
    beat && { tag: "i-beat", p: 45, t: `${beat.x.name}には${itsu(year, beat.a)}${beat.a.name}でも先着していた。${f("i-beat", ["直接対決での強さは変わらない。", "この相手には負けられないという走りだった。", "二頭の力関係は、この日も変わらなかった。", "何度やっても、前にいるのはこちらだ。"])}` },
    last && { tag: "i-ren", p: 62, t: `昨年は${cornersOf(last).length ? `${ban(cornersOf(last).at(-1)!)}から` : ""}${last.beat !== undefined ? `2着に${secGap(last.beat)}差をつけて` : ""}勝った。${last.beat !== undefined && Math.abs(last.beat - d) >= 0.1 ? (last.beat > d ? "差は小さくなったが、追われる立場で勝ち切ったことに価値がある。" : "今年はさらに差を広げ、力の違いを見せた。") : "今年も同じ舞台で、しっかり結果を出した。"}` },
    extra.best && { tag: "i-best", p: 60, t: `勝ちタイムの${clockText(res.time[win]!)}は、この競馬界の${race.course}${surf(race.surface)}${race.distance}mでいちばん速い。` },
    pop >= 6 && old.length >= 3 && { tag: "i-nami", p: 56, t: wide.length ? `${race.name}を6番人気以下の馬が勝つのは、${wide.at(-1)![0]}年の${wide.at(-1)![2]}以来だ。` : `過去${old.length}年の${race.name}は、すべて5番人気までの馬が勝っていた。久しぶりの波乱になった。` },
    T && top(race) && { tag: "i-oki", p: 52, t: f("i-oki", [`${T.week - race.week}週後には${T.name}がある。続けて大きなタイトルをつかめるか、挑戦する資格があるのはこの馬だけだ。`, `次に待つのは${T.week - race.week}週後の${T.name}。同じ世代の馬から、いちばんに狙われる立場になる。`]) },
    T && !top(race) && { tag: "i-mae", p: 50, t: f("i-mae", [`${T.name}へ向けて、${first || big.length === 1 ? "新しい候補が名乗りを上げた" : "いい形で弾みをつけた"}。本番まではあと${T.week - race.week}週。`, `本番の${T.name}は${T.week - race.week}週後。${first || big.length === 1 ? "楽しみな馬が加わった。" : "主役候補として向かうことになる。"}`, `${T.week - race.week}週後には${T.name}が控えている。前哨戦を勝った勢いを、大舞台でも見せられるか。`, `${T.name}を狙う馬たちにとって、無視できない1頭になった。`]) },
    g1.length >= 2 && top(race) && { tag: "i-g1", p: 58, t: `大きいタイトルは、これで${g1.length}つ目。${f("i-g1", ["名前を挙げずには語れない馬になってきた。", "世代や路線を代表する1頭といっていい。"])}` },
    known && styles.length >= 3 && styles.every(x => x === styles[0]) && (style === "nige" || style === "ushiro") && { tag: "i-kata", p: 50, t: `重賞の${big.length}勝は、すべて${style === "nige" ? "逃げ切り" : "後方からの差し切り"}。${f("i-kata", ["勝ちパターンがはっきりしている。", "この形になると強い。"])}` },
    course.length >= 3 && course.filter(x => x.place === 1).length / course.length >= 0.6 && { tag: "i-basho", p: 46, t: `${race.course}ではこれで${tally(course)}。${f("i-basho", ["得意の舞台で、きっちり結果を出した。", "この競馬場では、いつも以上に頼りになる。"])}` },
    w.going >= 2 && wet.length >= 2 && wet.every(x => x.place === 1) && { tag: "i-ame", p: 48, t: `重・不良の馬場では${tally(wet)}。雨を味方にできる強みがある。` },
    star && { tag: "i-star", p: 40, t: `4着以下には${crownName(world, star)}もいた。${f("i-star", ["相手の顔ぶれを考えても、価値のある1勝だ。", "強い相手がそろう中での勝利だった。", "実績のある馬をまとめて負かしている。"])}` },
    h.kind === "player" && { tag: "i-aiba", p: 38, t: `${ownerName(world, h.ownerId)}さんにとって、うれしいタイトルになった。${name}はこれで${kazu}。` },
    { tag: "i-kazu", p: 22, t: f("i-kazu", [`これで${kazu}。次にどの舞台を選ぶのかも楽しみだ。`, `通算成績は${kazu}になった。まだ上を目指せそうな勝ち方だった。`, `${kazu}。勝ち星をまた1つ積み重ねた。`, `${name}の成績は${kazu}。次も目が離せない。`, `ここまで${kazu}。勝ち方を知っている馬は、どこに出てきてもこわい。`, `${kazu}になり、また一段上の相手と戦うことになりそうだ。`, `${race.course}の直線を、${name}がいちばん先に駆け抜けた。成績は${kazu}。`]) },
  ], 1, 0).map(x => x.t);
  // 記事の形：結果から／最後の場面から／背景から／負けた人気馬から／短い記事
  const short = `${cond}は、${pop ? `${pop}番人気の` : ""}${who(world, h)}（${sexAge(h, year)}）が${how}、${feat}。`;
  const kari = !!lost && imi.some(x => x.startsWith(itsu(year, lost.a) + lost.a.name)), FR = streak >= 3 ? ran(h).at(-streak) : undefined;
  const katachi = tie ? "tie" : erabu(f, [
    { tag: "結果", p: 50, t: "結果" },
    (d < 0.1 || cl >= 8 || style === "nige" || len >= 4) && { tag: "場面", p: 52, t: "場面" },
    (kari || last || lose >= 4 || back >= 15 || FR) && { tag: "背景", p: 53, t: "背景" },
    hf && (crownF || fp >= 6) && { tag: "人気", p: 54, t: "人気" },
    !top(race) && h.kind !== "player" && pop < 8 && f.tags.has("結果") && { tag: "短い", p: 45, t: "短い" },
  ], 1)[0]!.t;
  const J = (...x: string[]) => x.join("");
  const body = katachi === "tie" ? [lead, `${name}は${ban(cl || 1)}、${n2}は${ban(at(i2).at(-1) ?? 1)}で4コーナーを回った。最後は二頭が並び、どちらも譲らなかった。`, ...imi]
    : katachi === "場面" ? [J(d < 0.1 ? f("b0", [`${n2}と${name}の争いは、ゴールまで続いた。先に出ていたのは、${name}のほうだった。`, `${name}と${n2}。最後は二頭の勝負になり、${name}が${D}で前に出た。`]) : len >= 4 ? `2着との差は${G}${m === "大差" ? "差" : ""}。${name}の強さは、この数字だけで伝わる。` : style === "nige" ? f("b1", [`${name}の前を走る馬は、最初から最後まで1頭もいなかった。`, `先頭でゲートを出て、先頭でゴールする。${name}のレースは単純で、力強かった。`]) : f("b2", [`4コーナーを回ったとき、${name}の前にはまだ${cl - 1}頭いた。`, `4コーナーを回っても、${name}はまだ${cl}番手にいた。`]), short, road), J(sFront, sFlow, sFav, d < 0.1 || style === "nige" ? sWin : "", sUp, d < 0.1 || len >= 4 ? "" : sGap), rival, ...imi]
    : katachi === "背景" ? [J(kari && lost ? f("c0", [`${name}には、借りを返したい相手がいた。${lost.x.name}だ。`, `${lost.x.name}に、二度続けて負けるわけにはいかなかった。`]) : last ? f("c1x", [`${name}が、また${race.name}を勝った。`, `1年前と同じ馬が、同じゴールを先頭で駆け抜けた。`]) : back >= 15 && prev ? f("c2x", [`最後に走ったのは${prev.name}。そこから${months(back)}、${name}の名前は出馬表になかった。`, `${months(back)}ぶりに戻ってきた馬が、いきなり結果を出した。`]) : FR ? f("c3x", [`${name}が負けない。${itsu(year, FR)}${FR.name}から数えて、これで${streak}連勝だ。`, `また${name}だった。`]) : f("c4x", [`${lose}連敗中だった${name}に、ようやく光が差した。`, `長いトンネルだった。${name}が、${lose + 1}戦ぶりに勝った。`]), short), J(sFront, sFlow, sWin, sUp, sGap), rival, ...imi]
    : katachi === "人気" && hf ? [J(f("e0x", [`1番人気は${CF}。しかし、先にゴールしたのは別の馬だった。`, `${CF}が敗れた。`, `注目を集めた${CF}は、${fp}着までだった。`]), short, road), J(sFlow, sFav.replace("1番人気", ""), F && fav === front ? `先頭で引っ張った${hf.name}は、直線で苦しくなった。` : "", sWin, sUp, sGap), fp >= 4 ? "" : mae2 && `${hf.name}は、${mae2}`, ...imi]
    : katachi === "短い" ? [J(short, sWin, sGap), J(road, imi[0] ?? "")] : [J(lead, road), J(sFront, sFlow, sFav, sWin, sUp, sGap), rival, ...imi];
  const score = gradeScore(race.grade) + (streak >= 3 ? 10 + streak : 0) + (crownF || crown2 ? 8 : 0) + (len >= 5 ? 10 : 0) + (pop >= 8 ? 12 : 0) + (first ? 8 : 0) + (last ? 8 : 0) + (h.kind === "player" ? 40 : 0);
  return { key: `r-${race.id}`, cat: "結果", title: `${main}${sub ? `　${sub}` : ""}`, sub: `${race.name}　${gradeText(race.grade)}`, body: body.filter(Boolean), coat: coatOf(h), pic: `${race.surface === "turf" ? "turf" : "dirt"}${1 + (race.name.charCodeAt(0) + year + race.week) % 3}`, rows: rowsOf(world, w, od), pay: payOf(w, od), score, keep: true };
}

// ---- 愛馬の結果
export function ownItem(world: World, h: Horse, r: RunRecord, year: number, f: Fude): Item {
  const ok = r.status === "ok" && !!r.place, c = cornersOf(r), c0 = c[0] ?? 0, cl = c.at(-1) ?? 0, n = r.field ?? 0, win = r.place === 1, wins = winsOf(h), all = ran(h), i = all.findIndex(x => same(x, r)), past = all.slice(0, i), pw = winsOf(h).filter(x => !same(x, r)), prev = past.at(-1), o = ownerName(world, h.ownerId);
  const lastWin = [...past].reverse().findIndex(x => x.place === 1), since = lastWin < 0 ? past : past.slice(past.length - lastWin), lw = pw.at(-1), upT = r.last3fRank === 1 ? "出走馬でいちばん速い" : `${r.last3fRank}番目に速い`, up = ok && r.last3fRank > 0 && r.last3fRank <= 3 && (win || r.margin < 1);
  const { win: streak, back } = streakAt(h, r), name = h.name, winner = world.horses[r.winner ?? ""]?.name;
  const title = win ? (wins.length === 1 ? f("oT1", [`${name}が初勝利　${all.length}戦目で決めた`, `${name}、${all.length}戦目で初勝利`]) : `${name}が${r.name}を勝つ　${streak >= 2 ? `${streak}連勝` : `通算${wins.length}勝目`}`)
    : !ok ? `${name}、${r.name}は最後まで走れず` : r.place! <= 3 ? `${name}は${r.name}${r.place}着　${r.margin < 0.25 ? f("oT2", ["勝利まであとわずか", "惜しい競馬"]) : up ? f("oT3", ["直線で見せ場", "上位に食い込む"]) : pw.length ? "次こそ勝利へ" : "初勝利が見えてきた"}`
    : `${name}は${r.name}${r.place}着　${lw && since.length ? (!graded(lw) ? f("oT4", ["次の勝利はお預け", "巻き返しは次走へ"]) : `${lw.name}以来の勝利ならず`) : streak === 0 && prev?.place === 1 ? "連勝はならず" : f("oT5", ["次走で巻き返しへ", "初勝利は次へ持ち越し"].slice(0, pw.length ? 1 : 2))}`;
  const X = `${o}さんの${name}（${sexAge(h, year)}）`, pop = r.pop ? `${r.pop}番人気` : "";
  const gapO = r.margin < 0.05 ? "わずかな差" : `${sec(r.margin)}差`;
  const lead = win ? f("oW", [`${X}が、${r.course ?? ""}の${r.name}（${surf(r.surface)}${r.distance}m）を${pop ? `${pop}で` : ""}勝った。`, `${r.course ?? ""}の${r.name}（${surf(r.surface)}${r.distance}m）は、${pop ? `${pop}の` : ""}${X}が制した。`])
    : ok ? f("oL", [`${X}は、${pop ? `${pop}で臨んだ` : ""}${r.name}で${r.place}着だった。`, `${r.name}（${r.course ?? ""}・${surf(r.surface)}${r.distance}m）に出た${X}は、${n ? `${n}頭中の` : ""}${r.place}着${pop ? `。${pop}だった` : "だった"}。`, `${X}が${r.name}に${pop ? `${pop}で` : ""}出走し、${r.place}着でゴールした。`, `${r.course ?? ""}の${r.name}で、${X}は${r.place}着。${pop ? `${pop}での出走だった。` : ""}`, `${pop ? `${pop}に推された` : ""}${X}の${r.name}は、${r.place}着という結果になった。`]) : `${X}は、${r.name}で最後まで走れなかった。`;
  const scene = !ok || !c0 ? "" : (cl - c0 >= 3 ? f("oS1", [`${ban(c0)}から運んだが、途中で${cl}番手まで後退。`, `はじめは${ban(c0)}につけたものの、4コーナーでは${cl}番手まで下がった。`]) : c0 - cl >= 3 ? f("oS2", [`${c0}番手から少しずつ上がり、4コーナーは${ban(cl)}。`, `${c0}番手から${ban(cl)}まで押し上げて、直線を向いた。`]) : f("oS3", [`${ban(c0)}で流れに乗り、${ban(cl)}で直線へ。`, c0 === cl ? `道中は${ban(c0)}。4コーナーも同じ位置で回った。` : `道中は${ban(c0)}、4コーナーは${ban(cl)}。`, `${ban(c0)}につけ、4コーナーは${ban(cl)}で回っている。`]))
    + (win ? (r.beat !== undefined ? (r.beat < 0.05 ? "最後はわずかな差で競り勝った。" : `2着に${sec(r.beat)}差をつけている。`) : "") : up ? `${cl - c0 >= 3 ? "それでも" : ""}最後の600mは${upT}${sec(r.last3f)}で、${r.margin < 0.05 ? "わずかな差" : `${sec(r.margin)}差`}まで詰めた。` : f("oG", [`勝った${winner ?? "馬"}とは${gapO}だった。`, `${winner ?? "勝ち馬"}から${gapO}でゴールしている。`, `先頭でゴールした${winner ?? "馬"}との間には、${gapO}があった。`, `${winner ?? "勝ち馬"}には${gapO}をつけられた。`]));
  const list = [...since.slice(-2), r].map((x, k, a) => (k === a.length - 1 ? `今回の${chaku(x)}` : `${x.name}${chaku(x)}`));
  const story = win ? (wins.length === 1 ? (all.length === 1 ? "デビュー戦を勝利で飾った。" : `${past.slice(-2).map(x => `${x.name}${chaku(x)}`).join("、")}を経て、ついにつかんだ勝利だ。`) : back >= 15 && prev ? `${prev.name}以来、${months(back)}ぶりの実戦だった。通算成績は${tally(all)}になった。` : `これで${tally(all)}。${streak >= 2 ? "勢いに乗ってきた。" : `${since.length ? `${lw!.name}のあと、${since.length}戦を挟んでの勝利だ。` : ""}`}`)
    : !past.length ? f("oD", ["これがデビュー戦だった。経験を積んで、次に生かしたい。", "初めてのレースを終えた。ここからが本当のスタートになる。"]) : !lw ? `${list.length > 1 ? `これまでに${list.slice(0, -1).join("、")}、そして${list.at(-1)}。` : ""}${f("oN", ["初勝利へ、挑戦が続く。", "まだ勝ち星はないが、レースの経験は積み上がっている。"])}`
    : since.length ? `${itsu(year, lw)}${lw.name}を勝ったあとは、${list.slice(0, -1).join("、")}、そして${list.at(-1)}。${(r.place ?? 99) <= 5 && [...since.slice(-2), r].some(x => x.place && x.place <= 3) ? f("oA", ["あと一歩が続く。", "力は見せているが、勝ち切れていない。", "上位には来るものの、先頭でゴールできずにいる。", "あとは勝つだけ、というところまで来ている。"]) : f("oB", ["きっかけがほしいところだ。", "立て直しを図る時期に来ている。", "本来の走りを取り戻すまで、もう少し時間がかかりそうだ。", "ここが踏ん張りどころになる。"])}` : f("oC", [`前走の${lw.name}を勝って臨んだが、連勝はならなかった。`, `${lw.name}からの連勝を狙った一戦だった。`]);
  // 手がかり：勝ったレースとくらべて、今回と違うところ
  const wc = pw.map(cornersOf), ds = pw.map(x => x.distance), lo = Math.min(...ds), hi = Math.max(...ds), k = pw.length, nk = k >= 4 ? "これまでの" : "";
  const soft = pw.filter(x => (x.going ?? 0) === 0), sf = all.filter(x => x.surface === r.surface);
  const clue = win ? erabu(f, [
    wins.length >= 2 && wins.every(x => cornersOf(x).at(-1) === 1) && { tag: "c-saki", p: 50, t: `${wins.length}勝は、すべて4コーナーを先頭で回ったレース。前へ行く形が合っている。` },
    up && r.last3fRank === 1 && { tag: "c-ashi", p: 40, t: `最後の600mは出走馬でいちばん速い${sec(r.last3f)}。${f("cw", ["この脚があれば、上のクラスでも楽しみだ。", "相手が強くなっても、武器になりそうだ。"])}` },
    { tag: "c-w", p: 20, t: f("cw2", ["次はどのレースを選ぶのか。楽しみが広がる。", "次の一戦で、どこまで相手を強くするのかにも注目だ。"]) },
  ], 1) : erabu(f, [
    k >= 2 && wc.every(x => x.at(-1) === 1) && cl > 1 && { tag: "c-saki", p: 70, t: `手がかりは、勝ったレースにある。${nk}${k}勝は、すべて4コーナーを先頭で回っていた。${f("c1", ["次は早めに前へ出られるか。復活のカギは、そこにありそうだ。", "先頭に立てるかどうかが、次の分かれ目になる。"])}` },
    k >= 2 && r.distance > hi + 150 && { tag: "c-kyori", p: 62, t: `${nk}${k}勝は、すべて${hi}m以下。今回の${r.distance}mは少し長かったのかもしれない。${f("c2", ["距離を縮めれば、違う結果が出てもおかしくない。", "得意の距離に戻ったときが狙い目だ。"])}` },
    k >= 2 && r.distance < lo - 150 && { tag: "c-kyori", p: 62, t: `${nk}${k}勝は、すべて${lo}m以上。今回の${r.distance}mでは、流れに乗り切れなかった面もありそうだ。` },
    k >= 1 && pw.every(x => x.surface !== r.surface) && { tag: "c-shiba", p: 60, t: `${surf(r.surface)}ではこれで${tally(sf)}。勝ち星は${surf(r.surface === "turf" ? "dirt" : "turf")}に集まっていて、どちらを走るかが次の悩みどころになる。` },
    k >= 2 && (r.going ?? 0) >= 2 && soft.length === k && { tag: "c-baba", p: 58, t: `この日は${GOING[r.going!]}の馬場。${k}勝はすべて良馬場で、足もとの悪さがこたえた可能性もある。` },
    ok && r.margin <= 0.3 && { tag: "c-sa", p: 55, t: `勝ち馬との差は${r.margin < 0.05 ? "ほんのわずか" : `${sec(r.margin)}だけ`}。${f("c3", ["同じくらいの相手なら、いつ勝っても不思議はない。", "展開ひとつで、結果は変わっていたかもしれない。"])}` },
    back >= 15 && { tag: "c-aki", p: 54, t: `${months(back)}ぶりのレースだった。${f("c4", ["一度使ったことで、次は動きが変わってきそうだ。", "次走でどこまで変わるかを見たい。"])}` },
    up && { tag: "c-ashi", p: 48, t: f("c5", ["直線の脚は、しっかり使えている。もう少し前につけられれば、結果は変わってくるはずだ。", "負けたとはいえ、直線の伸びは収穫だ。次につながる内容だった。"]) },
    r.pop === 1 && { tag: "c-ninki", p: 40, t: f("c6", ["1番人気に応えられなかった分、次は結果がほしい。", "期待が大きかっただけに、悔しい結果になった。"]) },
    ok && cl >= 8 && { tag: "c-ushiro", p: 36, t: `4コーナーで${cl}番手では、${f("c7a", ["さすがに届かなかった。", "前の馬をとらえるのは難しい。", "差を詰めるだけで精いっぱいだった。"])}${f("c7", ["位置取りが次の課題になる。", "もう少し前で運べるかがカギだ。", "前半の進め方を変えてみたい。"])}` },
    ok && cl > 0 && cl <= 3 && r.place! >= 5 && { tag: "c-mae", p: 37, t: f("c8", ["前にはつけたが、最後の踏ん張りが足りなかった。相手や距離を変えてみるのも手だ。", "いい位置で直線を向いたが、伸びを欠いた。ひと息入れるのも選択肢になる。"]) },
    { tag: "c-x", p: 20, t: f("c9", [`これで${tally(all)}。次の一戦で流れを変えたい。`, `通算${tally(all)}。次走の選び方が大事になりそうだ。`, "次はどの舞台で巻き返すのか。レース選びにも注目したい。"]) },
  ], 1);
  return { key: h.id, cat: "愛馬", title, sub: `${o}さんの愛馬`, body: (f("oK", ["a", "b"]) === "a" ? [lead + scene, story, ...clue.map(x => x.t)] : [lead + story, scene + clue.map(x => x.t).join("")]).filter(Boolean), coat: coatOf(h), pic: "aiba", score: win ? 70 + gradeScore(r.grade) * 0.3 : ok && r.place! <= 3 ? 56 : graded(r) ? 50 : 40, keep: win && graded(r),
    rows: all.slice(-5).reverse().map((x): NewsRow => [same(x, r) ? "今回" : `${monthAt(x.week)}月`, 0, 0, x.name, chaku(x).replace("最後まで走れず", "中止"), "", `${surf(x.surface).slice(0, 1)}${x.distance}`, x.pop ? `${x.pop}人気` : ""]), head: ["", "", "", "レース", "着順", "", "距離", ""] };
}

// ---- 展望
/** 予想の点。画面に見える成績だけで決める */
function form(h: Horse, w: WeekRace): number {
  const a = ran(h).slice(-6).reverse();
  return a.reduce((s, r, k) => s + (r.place && r.place <= 5 ? gradeScore(r.grade) * [1, .6, .42, .28, .2][r.place - 1]! * [1, .8, .6, .45, .35, .25][k]! : 0), 0) + near(h, w).filter(r => r.place && r.place <= 3).length * 4;
}
const near = (h: Horse, w: WeekRace) => ran(h).filter(r => Math.abs(r.distance - w.race.distance) <= 200 && r.surface === w.race.surface);
const WON: Record<Style, string> = { nige: "逃げ切って", mae: "好位から抜け出して", naka: "中団から差し切って", ushiro: "後方から追い込んで" };
export function previewItem(world: World, w: WeekRace, f: Fude): Item | null {
  if (!graded(w.race)) return null;
  const { race } = w, year = world.year, now = { year, week: world.week }, list = w.entries.map((e, i) => ({ e, i, h: world.horses[e.horseId]! })).filter(x => x.h).map(x => ({ ...x, p: form(x.h, w) })).sort((a, b) => b.p - a.p || a.i - b.i);
  type X = (typeof list)[number];
  const old = list.find(x => x.h.records.some(r => r.raceId === race.id && r.year === year - 1 && r.place === 1)), a = old ?? list[0], rest = list.filter(x => x !== a), b = rest[0], g = rest[1];
  if (!a || !b || !g) return null;
  const run = (x: X) => { const all = ran(x.h), last = all.at(-1); let l = 0; while (l < all.length && all[all.length - 1 - l]!.place === 1) l++; return { all, last, l, back: last ? weeksBetween(last, now) : 0 }; };
  const A = run(a), big = winsOf(a.h).filter(graded).length, g1 = list.filter(x => winsOf(x.h).some(r => r.grade === "G1")).length, met = mae(a.h, b.h), cond = `${race.name}（${gradeText(race.grade)}・${surf(race.surface)}${race.distance}m）`;
  // 見出し
  const title = old ? f("pT1", [`${old.h.name}が${race.name}連覇に挑む`, `${race.name}連覇へ　${old.h.name}が登場`]) : A.l >= 3 ? `${a.h.name}が${A.l + 1}連勝をかけて${race.name}へ` : a.p < 40 ? f("pT2", [`混戦の${race.name}　中心は${a.h.name}か`, `${race.name}は${list.length}頭の混戦　主役はどの馬か`]) : g1 >= 3 && top(race) ? `GⅠ馬${g1}頭が集まる${race.name}　中心は${a.h.name}`
    : A.back >= 10 && crown(a.h) ? `${crown(a.h)}${a.h.name}が${months(A.back)}ぶりの実戦　${race.name}で始動` : met && met.a.place! <= 3 && met.b.place! <= 3 ? `${race.name}　${a.h.name}と${b.h.name}が${met.a.name}以来の再戦` : f("pT3", [`${crown(a.h)}${a.h.name}が${race.name}で${big ? `重賞${big + 1}勝目へ` : "重賞初制覇へ"}`, `${race.name}の主役は${crown(a.h)}${a.h.name}か`, `${a.h.name}が中心の${race.name}　追うのは${b.h.name}`]);
  /** その馬の話の種 */
  const tane = (x: X, main = false) => {
    const { all, last, l, back } = run(x), d = near(x.h, w), in3 = d.filter(r => r.place && r.place <= 3).length, cs = all.filter(r => r.course === race.course && r.surface === race.surface), p = all.at(-2), sf = all.filter(r => r.surface === race.surface), up = all.slice(-3).filter(r => r.last3fRank >= 1 && r.last3fRank <= 2).length;
    const def = main ? x.h.records.find(r => r.raceId === race.id && r.year === year - 1 && r.place === 1) : undefined;
    return [
      def && { tag: "p-def", p: 90, t: `昨年は${def.pop ? `${def.pop}番人気で` : ""}${cornersOf(def).length ? WON[styleOf(cornersOf(def), def.field ?? 16)] : ""}勝った。` },
      l >= 2 && { tag: "p-ren", p: 60 + l * 3, t: `${itsu(year, all.at(-l)!)}${all.at(-l)!.name}から${l}連勝中だ。` },
      l === 1 && last && { tag: "p-kachi", p: 44 + gradeScore(last.grade) / 5, t: f("p1", [`前走の${last.name}を${cornersOf(last).length ? WON[styleOf(cornersOf(last), last.field ?? 16)] : ""}勝ったばかり。`, `前走は${last.name}で勝利を挙げた。`]) },
      l === 0 && last && p?.place === 1 && graded(p) && { tag: "p-mae2", p: 52, t: `前走の${last.name}は${chaku(last)}${last.status === "ok" ? "に敗れた" : "に終わった"}が、その前の${p.name}は${cornersOf(p).length ? WON[styleOf(cornersOf(p), p.field ?? 16)] : ""}勝っている。` },
      l === 0 && last && last.status === "ok" && last.place! <= 3 && { tag: "p-23", p: 46 + gradeScore(last.grade) / 8, t: f("p2", [`前走の${last.name}は${last.place}着。${last.margin < 0.15 ? "勝ち馬とは差のない内容だった。" : "着実に上位へ来ている。"}`, `${last.name}で${last.place}着に入り、調子を上げてきた。`]) },
      l === 0 && last && !(last.place && last.place <= 3) && { tag: "p-make", p: 30, t: f("p3", [`前走の${last.name}は${chaku(last)}${last.status === "ok" ? "だった" : "に終わった"}。ここで巻き返したい。`, `${last.name}${last.status === "ok" ? `の${last.place}着` : ""}からの立て直しがテーマになる。`]) },
      back >= 10 && last && { tag: "p-aki", p: 45, t: `${last.name}以来、${months(back)}ぶりの実戦になる。` },
      sf.length === 0 && all.length >= 2 && { tag: "p-hatsu", p: 58, t: `${surf(race.surface)}を走るのは初めて。適性が問われる。` },
      sf.length > 0 && d.length === 0 && all.length >= 3 && { tag: "p-kyori0", p: 43, t: `${surf(race.surface)}の${race.distance}m前後は初めて。距離をこなせるかがカギになる。` },
      d.length >= 3 && in3 / d.length >= 0.7 && { tag: "p-kyori", p: 47, t: f("p4", [`${surf(race.surface)}${race.distance}m前後では${d.length}戦して${in3}回3着以内。距離はぴったり合う。`, `この距離の前後では、${d.length}戦のうち${in3}戦で3着以内。大きく崩れない。`, `${race.distance}m前後が得意で、${d.length}回走って3着を外したのは${d.length - in3 || "一度もな"}${d.length - in3 ? "回だけ" : "い"}。`]) },
      cs.length >= 2 && cs.filter(r => r.place === 1).length >= 2 && { tag: "p-basho", p: 48, t: `${race.course}の${surf(race.surface)}は${tally(cs)}。${f("p6", ["舞台の良さも味方になる。", "走り慣れたコースだ。", "この競馬場との相性はいい。", "得意の舞台で力を出したい。"])}` },
      up >= 2 && { tag: "p-ashi", p: 42, t: `近3走のうち${up}回は、最後の600mが出走馬の中で2番目以内の速さ。${f("p7", ["直線の脚は確かだ。", "最後の伸びは、ここでも武器になる。", "切れ味勝負になれば出番がある。"])}` },
      !all.some(graded) && all.length > 0 && { tag: "p-chosen", p: 50, t: f("p5", [`重賞は初めてだが、${tally(all)}の成績を引っさげて挑む。`, "初めての重賞で、どこまでやれるか。"]) },
      last?.jockey && x.e.jockey && last.jockey !== x.e.jockey && { tag: "p-nori", p: 26, t: `今回は${jockeyName(x.e.jockey)}騎手が手綱をとる。` },
      !all.length && { tag: "p-shin", p: 40, t: "これがデビュー戦になる。" },
      { tag: "p-kazu", p: 18, t: `ここまで${tally(all)}。` },
    ];
  };
  const nameOf = (x: X) => `${x === old ? who(world, x.h) : crownName(world, x.h)}（${sexAge(x.h, year)}）`;
  const head = f("pL", [`今週の${race.course}で行われる${cond}。中心になりそうなのは、${nameOf(a)}だ。`, `${nameOf(a)}が、${race.course}の${cond}に出てくる。`, `${cond}に${list.length}頭が集まった。まず名前が挙がるのは${nameOf(a)}。`, `${list.length}頭で争う${cond}。注目は${nameOf(a)}だ。`, `${race.course}の${cond}で、いちばん実績が目立つのは${nameOf(a)}。`, `${nameOf(a)}がどんな走りをするのか。今週の${cond}は、そこから考えたい。`]);
  const P1 = head + erabu(f, tane(a, true), 2).map(x => x.t).join("");
  const B = f("pB", [`相手の筆頭は${nameOf(b)}。`, `これに続くのが${nameOf(b)}。`, `${nameOf(b)}も差はない。`, `対するのは${nameOf(b)}。`, `逆転を狙うのが${nameOf(b)}。`]) + erabu(f, tane(b), 1).map(x => x.t).join("");
  const C = f("pC", [`${nameOf(g)}も見逃せない。`, `${nameOf(g)}にもチャンスがある。`, `もう1頭挙げるなら${nameOf(g)}。`, `${nameOf(g)}も上位をうかがう。`, `${nameOf(g)}の名前も挙げておきたい。`]) + erabu(f, tane(g), 1).map(x => x.t).join("");
  // 過去の傾向と、枠
  const his = (world.shiryo?.races[race.id] ?? []).filter(x => x[0] < year), know = his.filter(x => x[1] > 0), fav = know.filter(x => x[1] === 1).length, wide = know.filter(x => x[1] >= 6).length, cnt = (["nige", "mae", "naka", "ushiro"] as const).map(k => [k, his.filter(x => x[4] === k).length] as const).sort((p, q) => q[1] - p[1])[0]!;
  const data = erabu(f, [
    know.length >= 3 && fav === 0 && { tag: "d-fav", p: 50, t: `過去${know.length}年、1番人気は一度も勝っていない。人気どおりには決まりにくいレースだ。` },
    know.length >= 3 && fav >= know.length * 0.6 && { tag: "d-fav", p: 46, t: `過去${know.length}年で1番人気が${fav}勝。力どおりに決まりやすい。` },
    know.length >= 3 && wide >= 2 && { tag: "d-nami", p: 47, t: `過去${know.length}年のうち${wide}回は、6番人気以下の馬が勝っている。` },
    his.length >= 4 && cnt[1] >= his.length * 0.6 && { tag: "d-kata", p: 42, t: `過去${his.length}年の勝ち馬は、${{ nige: "逃げ切り", mae: "好位からの抜け出し", naka: "中団からの差し", ushiro: "後方からの追い込み" }[cnt[0]]}が${cnt[1]}回。${f("dk", { nige: ["前へ行く馬から考えたい。", "前が止まりにくいレースだ。"], mae: ["前につけられる馬から考えたい。", "位置取りのうまさが生きる。"], naka: ["脚をためる馬に向く。", "中団で流れを見る馬が面白い。"], ushiro: ["後ろの馬にも、十分に出番がある。", "追い込み馬から考えるのも手だ。"] }[cnt[0]])}` },
    a.i + 1 === w.entries.length && w.entries.length >= 12 && { tag: "d-waku", p: 44, t: `${a.h.name}は大外の${a.i + 1}番。外からどう運ぶかも見どころになる。` }, a.i === 0 && { tag: "d-waku", p: 40, t: `${a.h.name}は最内の1番。包まれずに運べるかがポイントだ。` },
  ], 1, 30)[0]?.t ?? "";
  // 締め：見どころを1つ
  const nige = list.filter(x => /逃/.test(x.h.style)), n1 = nige[0], Z = n1 === a ? b : a;
  const end = erabu(f, [
    nige.length === 1 && n1 && { tag: "e-nige1", p: 50, t: f("e1", [`逃げそうなのは${n1.h.name}。${Z.h.name}がどこでつかまえにいくのか、仕掛けのタイミングに注目したい。`, `${n1.h.name}が楽に先頭へ立てば、簡単には止まらない。${Z.h.name}の動きがカギを握る。`]) },
    nige.length >= 4 && { tag: "e-nige4", p: 52, t: f("e4", [`前へ行きたい馬が${nige.length}頭。流れが速くなれば、後ろの馬にも出番が回ってくる。`, `先頭争いは${nige.length}頭。はじめの位置取りから目が離せない。`]) },
    nige.length === 0 && { tag: "e-nige0", p: 48, t: f("e0", ["はっきりした逃げ馬はいない。誰が先頭に立つのか、スタート直後から見どころがある。", "逃げる馬が見当たらず、ゆったりした流れになれば直線の速さ比べになる。"]) },
    met && { tag: "e-sai", p: 51, t: `${itsu(year, met.a)}${met.a.name}では、${a.h.name}が${chaku(met.a)}、${b.h.name}が${met.b.place}着。${met.a.place! < met.b.place! ? `${b.h.name}が巻き返すのか` : `${a.h.name}が借りを返すのか`}、再戦の行方が気になる。` },
    w.going >= 2 && { tag: "e-baba", p: 53, t: `馬場は${GOING[w.going]}の見込み。道悪をこなせるかどうかで、順番が入れ替わるかもしれない。` },
    { tag: "e-x", p: 34, t: f("ex", [`${a.h.name}が力を見せるのか、それとも新しい主役が現れるのか。`, `${a.h.name}を負かすとしたら、どの馬か。そこに予想の面白さがある。`, `${b.h.name}と${g.h.name}がどこまで迫れるか。直線の攻防に注目したい。`, "締め切りまで、じっくり考えたい一戦だ。"]) },
  ], 1).map(x => x.t);
  const best = [a, ...rest].slice(0, 5);
  const rows: NewsRow[] = best.map((x, k) => [["◆", "◇", "・", "・", "・"][k]!, x.i + 1, frame(x.i + 1, w.entries.length), x.h.name, recent(x.h).join("-") || "－", "", tally(near(x.h, w)), sexAge(x.h, year)]);
  return { key: `p-${race.id}`, cat: "展望", title, sub: `${race.name}　${gradeText(race.grade)}`, body: [P1, B + C, data + end.join("")].filter(Boolean), coat: coatOf(a.h), pic: race.surface === "turf" ? "mukou" : "mukoud", rows, head: ["", "番", "", "馬", "近3走", "", "この距離", "年齢"], score: gradeScore(race.grade) * 0.75 };
}

// ---- 引退・けが・海外
/** 大きい勝ちを並べる。同じレースを何度も勝っていれば「2年続けて」「2回」 */
function ayumi(h: Horse, f: Fude): string {
  const big = winsOf(h).filter(graded).sort((a, b) => gradeScore(b.grade) - gradeScore(a.grade)), names = [...new Set(big.map(r => r.name))], twice = names.map(n => ({ n, y: big.filter(r => r.name === n).map(r => r.year).sort() })).filter(x => x.y.length >= 2);
  if (!big.length) return "";
  const D = big.map(r => r.distance), kata = D.length >= 3 && Math.min(...D) >= 2000 ? "長い距離で力を見せた馬だ。" : D.length >= 3 && Math.max(...D) <= 1400 ? "短い距離で速さを生かした馬だ。" : D.length >= 3 && big.every(r => r.surface === "dirt") ? "ダートの重賞を渡り歩いた。" : "";
  const t = twice[0], once = names.filter(n => n !== t?.n).slice(0, 3);
  return `${kata}${t ? `${t.n}は${t.y.length === 2 && t.y[1]! - t.y[0]! === 1 ? "2年続けて" : `${t.y.length}回`}優勝。` : ""}${once.length ? `${t ? "ほかに" : ""}${once.join("、")}${names.length > once.length + (t ? 1 : 0) ? "など" : ""}を勝った。` : ""}${big.length >= 3 ? f("ay", [`重賞の勝ち星は${big.length}つを数える。`, `手にした重賞は${big.length}つ。`]) : ""}`;
}
/** 勝てなかったが、いちばん惜しかったGⅠ */
const oshii = (h: Horse) => ran(h).filter(r => r.grade === "G1" && r.place === 2 && r.margin > 0).sort((a, b) => a.margin - b.margin)[0];
export function intaiItem(world: World, h: Horse, f: Fude, why?: string): Item {
  const own = h.kind === "player", a = ran(h), wins = winsOf(h), big = wins.filter(graded), g1 = wins.filter(top), last = a.at(-1), last2 = a.slice(-2), near = oshii(h), o = ownerName(world, h.ownerId);
  const after = !h.breed ? "" : h.sex === "female" ? f("in-f", ["これからは母として、牧場で次の世代へつないでいく。", "春からは繁殖牝馬として、子どもたちに夢を託す。"]) : f("in-m", ["これからは種牡馬として、子どもたちに夢を託す。", "牧場へ帰り、父としての日々が始まる。"]);
  return { key: h.id, cat: "引退", title: `${h.name}が引退　${why && last ? (last.place === 1 && graded(last) ? `${last.name}優勝の直後に${why}` : `${why}のため`) : g1.length ? (g1.length <= 2 ? `${[...new Set(g1.map(r => r.name))].join("と")}を制した馬` : `大きなタイトルを${g1.length}つ手にした名馬`) : big.length ? `重賞${big.length}勝` : `${tally(a)}で現役を終える`}`, sub: own ? `${o}さんの愛馬` : "名馬の引退",
    body: [`${own ? `${o}さんの愛馬` : crown(h)}${h.name}（${sexAge(h, world.year)}）が${why ? `、${why}のため` : ""}現役を引退${why ? "する" : "した"}。通算${tally(a)}${big.length ? `、うち重賞${big.length}勝` : ""}だった。${why && last?.place === 1 ? `${last.name}を勝ったばかりだった。` : ""}`,
      ayumi(h, f) + (near && g1.length < 3 ? `${near.year}年の${near.name}では、${secGap(near.margin)}差の2着に入った。` : ""),
      `${last2.length === 2 && last2.every(r => r.place === 1) ? "最後の2戦は、どちらも1着。強いままターフを去る。" : last?.place === 1 ? `最後の一戦となった${last.name}を勝ち、いちばん良い形で現役を終える。` : last ? `最後の一戦は${last.name}で${last.status === "ok" && last.place ? `${last.place}着` : ""}${last.status === "ok" ? "だった。" : "あった。"}` : ""}${after}`].filter(Boolean),
    coat: coatOf(h), pic: "makiba", score: own ? 76 + Math.min(20, big.length * 3) : 40 + g1.length * 8, keep: true,
    rows: [...big].sort((x, y) => gradeScore(y.grade) - gradeScore(x.grade) || y.year - x.year).slice(0, 5).map((x): NewsRow => [`${x.year}`, 0, 0, x.name, `${x.distance}m`, "", gradeText(x.grade), x.pop ? `${x.pop}人気` : ""]), head: ["年", "", "", "勝った重賞", "距離", "", "格", ""] };
}
export function noticeItem(world: World, n: Notice, f: Fude): Item | null {
  const h = n.horseId ? world.horses[n.horseId] : undefined;
  if (!h) return null;
  if (n.kind === "retire") return intaiItem(world, h, f, n.name);
  const a = ran(h), wins = winsOf(h), big = wins.filter(graded), last = a.at(-1), o = ownerName(world, h.ownerId), base = { key: h.id, coat: coatOf(h) };
  if (n.kind === "abroad") return { ...base, cat: "海外", title: `${h.name}が海外で快挙　${n.race}を制覇`, sub: "海外GⅠ", body: [`${crown(h, h.records.find(r => r.name === n.race && r.place === 1))}${h.name}が、海外のGⅠ、${n.race}を勝った。日本の馬が海の向こうで大きなタイトルをつかんだ。`, `これで${tally(a)}。${ayumi(h, f)}`, f("ab", ["世界を相手に勝った経験は、帰国後の大きな財産になる。", "次はどの国の、どの舞台に立つのか。挑戦の続きが待ち遠しい。"])], pic: "kaigai", score: 120, keep: true };
  if (n.kind !== "injury") return null;
  const w = n.weeks ?? 1, back = world.week + w, month = back <= 52 ? monthAt(back) : monthAt(back - 52);
  return { ...base, cat: "愛馬", title: `${h.name}が${w >= 12 ? "長期休養へ" : "ひと休み"}　復帰は${month}月ごろ`, sub: `${o}さんの愛馬`, pic: "umaya", score: w >= 12 ? 62 : 48,
    body: [`${o}さんの${h.name}（${sexAge(h, world.year)}）が${n.name ? `${n.name}のため` : ""}休養に入る。復帰までは${w}週ほどの見込みで、早ければ${month}月に戻ってくる。`,
      last ? `${last.name}${last.place === 1 ? "を勝った直後だけに、残念な知らせになった" : last.status === "ok" ? `で${last.place}着に入ったあとだった` : "のあとに分かった"}。${big.length ? `重賞${big.length}勝の実力馬で、` : ""}ここまでの成績は${tally(a)}。` : "",
      w >= 12 ? f("inj1", ["あせらず立て直して、元気な姿で戻ってくるのを待ちたい。", "時間はかかるが、まずはしっかり治すことが先になる。"]) : f("inj2", ["長くはかからない見込みで、次の目標を考える時間になりそうだ。", "ひと息入れて、次の舞台に備える。"])].filter(Boolean) };
}
