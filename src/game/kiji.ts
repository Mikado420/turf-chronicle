// ニュースの記事の文と表（docs/kimari/6）。レースで起きたこと（位置・流れ・上がり・着差・時計・払い戻し）だけから書く。
// 書かないもの：異名、隠す値、実在の人の言葉や評価、亡くなったこと・事故
import { ageOf, frame, RACES } from "../core/calendar";
import type { Horse, RunRecord } from "../core/types";
import { jockeyName } from "./hito";
import { coatOf } from "./keiro";
import { calendarOf, planOf } from "./koyomi";
import { nameOfHorse } from "./bokujo-gamen";
import { mix } from "./seed";
import type { NewsArticle, NewsRow, NewsPay, OddsTable, Shiryo, WeekRace, World } from "./types";

export interface Item extends NewsArticle { key: string; score: number; keep?: boolean /* 10大ニュースの候補 */ }

const GRADE: Record<string, number> = { G1: 100, Jpn1: 90, G2: 70, Jpn2: 65, G3: 55, Jpn3: 50, OP: 30, L: 30 };
export const gradeScore = (g: string): number => GRADE[g] ?? 10;
export const gradeText = (g: string): string => g.replace(/^(G|Jpn)(\d)$/, (_, a, n) => a + ["Ⅰ", "Ⅱ", "Ⅲ"][+n - 1]);
const GOING = ["良", "稍重", "重", "不良"], SEX = { male: "牡", female: "牝", gelding: "セ" } as const;
export const ran = (h: Horse): RunRecord[] => h.records.filter(r => r.status === "ok" || r.status === "stop" || r.status === "fall");
export const winsOf = (h: Horse): RunRecord[] => ran(h).filter(r => r.place === 1);
const graded = (r: { grade: string }) => /^(G|Jpn)\d$/.test(r.grade), top = (r: { grade: string }) => r.grade === "G1" || r.grade === "Jpn1";
export const ownerName = (world: World, id?: string): string => world.owners.find(o => o.id === id)?.name ?? "";
const surf = (s: string) => (s === "turf" ? "芝" : "ダート");
export const clockText = (t: number): string => (t >= 60 ? `${Math.floor(t / 60)}分${((t % 60) + 1e-6).toFixed(1).replace(".", "秒").padStart(4, "0").replace(/^0(\d秒)/, "$1")}` : t.toFixed(1).replace(".", "秒"));
const sec = (t: number) => t.toFixed(1).replace(".", "秒");
/** 着差を文にする */
const gapText = (m: string): string => (/^\d/.test(m) ? `${m.replace(" ", "と")}馬身` : m || "ハナ");
const lengths = (m: string): number => (m === "大差" ? 12 : /^\d/.test(m) ? parseFloat(m) || 0 : 0);
const who = (world: World, h: Horse) => (h.kind === "player" ? `${ownerName(world, h.ownerId)}の${h.name}` : h.name);
const pick = <T>(list: T[], ...seed: (string | number)[]): T => list[mix(...seed) % list.length]!;
const sexAge = (h: Horse, year: number) => `${SEX[h.sex as keyof typeof SEX] ?? ""}${ageOf(h, year)}`;
/** 近3走の着順（左が新しい） */
const recent = (h: Horse, n = 3) => ran(h).slice(-n).reverse().map(r => (r.status === "ok" && r.place ? String(r.place) : "中"));
const streakOf = (h: Horse) => { const a = ran(h); let n = 0; while (n < a.length && a[a.length - 1 - n]!.place === 1) n++; return n; };

/** 走りの中身 */
function flowOf(w: WeekRace) {
  const res = w.result!, ok = res.order.filter(i => res.status[i] === "ok" && res.place[i]), n = ok.length, at = (i: number) => res.corners[i]?.filter(c => c > 0) ?? [];
  const win = ok[0]!, lead600 = Math.min(...ok.map(i => res.time[i]! - res.last3f[i]!)), last = res.time[win]! - lead600;
  const ratio = w.race.distance >= 1400 && lead600 > 0 ? (600 / last) / ((w.race.distance - 600) / lead600) : 0; // 前半とくらべた、最後の600mの速さ
  const pace = !ratio ? "" : ratio > 1.045 ? "slow" : ratio < 0.985 ? "fast" : "even";
  const front = ok.find(i => at(i)[0] === 1);
  return { res, ok, n, at, win, pace, front, last };
}
type Style = "nige" | "mae" | "naka" | "ushiro";
const styleOf = (c: number[], n: number): Style => (!c.length ? "naka" : c[0] === 1 && c.at(-1) === 1 ? "nige" : c.at(-1)! <= Math.max(3, n * 0.3) ? "mae" : c.at(-1)! <= n * 0.62 ? "naka" : "ushiro");
export const STYLE: Record<Style, string> = { nige: "逃げ切り", mae: "好位から", naka: "中団から", ushiro: "後方から" };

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

// ---- 結果
export function resultItem(world: World, w: WeekRace, od: OddsTable | undefined, year: number, extra: { back?: number; best?: boolean; beaten?: string }): Item | null {
  if (!w.result || !graded(w.race)) return null;
  const { res, ok, n, at, win, pace, front } = flowOf(w), { race } = w, H = (i: number) => world.horses[w.entries[i]!.horseId];
  const h = H(win), h2 = ok[1] !== undefined ? H(ok[1]) : undefined, h3 = ok[2] !== undefined ? H(ok[2]) : undefined;
  if (!h || !h2 || ok.length < 3) return null;
  const pop = (i: number) => od?.pop[i], P = (i: number) => (pop(i) ? `${pop(i)}番人気の` : ""), c = at(win), style = styleOf(c, n), m = res.margin[ok[1]!]!, len = lengths(m), tie = res.place[ok[1]!] === 1;
  const wins = winsOf(h), streak = streakOf(h), g1 = wins.filter(top).length, gw = wins.filter(graded).length, last = c.at(-1), jockey = w.entries[win]!.jockey, S = [year, race.id] as const;
  const name = h.name, end = `／${race.name}`;
  // 見出し：いちばん目立つことを1つ
  const title = (tie ? `${name}と${h2.name}が同着`
    : (pop(win) ?? 0) >= 10 ? pick([`${pop(win)}番人気${name}が波乱を起こす`, `伏兵${name}、${pop(win)}番人気で勝つ`], ...S)
    : len >= 5 ? `${name}、${gapText(m)}差の圧勝`.replace("大差差", "大差")
    : streak >= 4 ? `${name}、これで${streak}連勝`
    : top(race) && g1 === 1 ? pick([`${name}、GⅠ初制覇`, `${name}がGⅠ初勝利`], ...S)
    : extra.back ? `${name}、約${extra.back}か月ぶりの出走で勝つ`
    : /ハナ|アタマ/.test(m) ? pick([`${name}、${m}差の接戦を制す`, `${name}、ゴール前でかわす`, `${name}がわずかに先着`], ...S)
    : top(race) && g1 >= 2 ? `${name}、GⅠ${g1}勝目`
    : style === "nige" ? pick([`${name}が逃げ切る`, `${name}、先頭を譲らず`], ...S)
    : style === "mae" ? pick([`${name}が好位から抜け出す`, `${name}、直線で堂々と抜け出す`], ...S)
    : style === "naka" ? pick([`${name}が中団から差し切る`, `${name}、直線で伸びて差し切る`], ...S)
    : c[0] === n ? `${name}、最後方から差し切る` : pick([`${name}、後方から差し切る`, `${name}、直線一気`], ...S)) + end;
  const how = style === "nige" ? "そのまま逃げ切って" : style === "mae" ? "直線で抜け出し" : style === "naka" ? "直線で外から伸び" : "直線で一気に伸び";
  const ride = style === "nige" ? "先頭に立った" : style === "mae" ? "前のほうでレースを進めた" : style === "naka" ? "中団を進んだ" : c[0] === n ? "最後方を進んだ" : "後方を進んだ";
  const lead = `${race.name}（${race.course}・${surf(race.surface)}${race.distance}m・${w.entries.length}頭）は、${ride}${P(win)}${who(world, h)}（${sexAge(h, year)}${jockey ? `、${jockeyName(jockey)}騎手` : ""}）が${how}${tie ? `、${h2.name}と並んでゴールし、同着で優勝した` : `、${P(ok[1]!)}${who(world, h2)}に${gapText(m)}差${m === "大差" ? "" : "をつけて"}`.replace("大差差", "大差をつけて")}${tie ? "" : "優勝した"}。勝ちタイムは${clockText(res.time[win]!)}（${GOING[w.going]}）。`;
  // 流れ
  const fav = od ? od.pop.findIndex((p, i) => p === 1 && ok.includes(i)) : -1, favAt = fav >= 0 ? at(fav)[0] : undefined, rank = res.last3fRank[win]!;
  const flow = [
    front !== undefined && front !== win ? `レースを引っ張ったのは${front === fav ? "1番人気の" : ""}${H(front)?.name}。` : "",
    pace === "slow" ? pick(["前半はゆったりした流れになり、最後の速さくらべになった。", "ペースは上がらず、直線の瞬発力の勝負になった。"], ...S) : pace === "fast" ? pick(["前半から速い流れになった。", "速いペースで進み、最後は我慢くらべになった。"], ...S) : pace ? pick(["流れは平均的だった。", "淡々とした流れで直線に向かった。"], ...S) : "",
    fav >= 0 && fav !== win && fav !== front && favAt ? `1番人気の${H(fav)?.name}は${favAt}番手から。` : "",
    last && style !== "nige" ? `${name}は${last === 1 ? "4コーナーで先頭に立ち" : `4コーナーを${last}番手で回り`}、最後の600mを${rank === 1 ? "出走馬でいちばん速い" : rank === 2 ? "2番目に速い" : ""}${sec(res.last3f[win]!)}でまとめた。` : `${name}は最後の600mを${sec(res.last3f[win]!)}でまとめ、並ばせなかった。`,
  ].join("");
  // 2着より後ろ
  const m3 = res.margin[ok[2]!]!, favPlace = fav >= 0 ? res.place[fav] : undefined, second = od ? od.pop.findIndex((p, i) => p === 2 && ok.includes(i)) : -1;
  const after = [
    !tie && h3 ? `${/^\d/.test(m3) || m3 === "大差" ? `さらに${gapText(m3)}差` : `${m3}差`}の3着に${P(ok[2]!)}${who(world, h3)}が入った。`.replace("大差差", "大差") : "",
    favPlace && favPlace > 3 ? `1番人気の${H(fav)?.name}は${favPlace}着だった。` : "", second >= 0 && (res.place[second] ?? 0) > 3 ? `2番人気の${H(second)?.name}は${res.place[second]}着。` : "",
  ].join("");
  const sire = nameOfHorse(world, h.sireId), dam = nameOfHorse(world, h.damId);
  const about = [
    `${name}はこれで${ran(h).length}戦${wins.length}勝${gw ? `、重賞は${gw === 1 ? "初めての勝利" : `${gw}勝目`}` : ""}。`, streak >= 2 ? `連勝を${streak}に伸ばした。` : "", extra.beaten ? `2着以下には${extra.beaten}もいた。` : "",
    extra.best ? `時計は、この競馬界の${race.course}${surf(race.surface)}${race.distance}mでこれまでいちばん速い。` : "", sire ? `父は${sire}${dam ? `、母は${dam}` : ""}。` : "",
  ].join("");
  const score = gradeScore(race.grade) + (streak >= 3 ? 10 + streak : 0) + (extra.beaten ? 10 : 0) + (len >= 5 ? 10 : 0) + ((pop(win) ?? 0) >= 10 ? 12 : 0) + (top(race) && g1 === 1 ? 8 : 0) + (h.kind === "player" ? 40 : 0);
  return { key: `r-${race.id}`, cat: "結果", title, sub: `${race.name}　${gradeText(race.grade)}`, body: [lead, flow, after, about].filter(Boolean), coat: coatOf(h), pic: `${race.surface === "turf" ? "turf" : "dirt"}${1 + (mix(year, race.id, "pic") % 3)}`, rows: rowsOf(world, w, od), pay: payOf(w, od), score, keep: true };
}

/** 勝てなかった愛馬。走りの中身を書く */
export function ownItem(world: World, h: Horse, r: RunRecord, year: number): Item {
  const ok = r.status === "ok" && !!r.place, c = r.corners.filter(x => x > 0), n = r.field ?? 0, win = r.place === 1, wins = winsOf(h), all = ran(h).length;
  const title = win ? (wins.length === 1 ? `${h.name}、初勝利` : `${h.name}、${r.name}を勝つ`) : ok ? (r.place! <= 3 ? `${h.name}、${r.name}で${r.place}着に入る` : `${h.name}、${r.name}は${r.place}着`) : `${h.name}、${r.name}は最後まで走れず`;
  const body = [
    `${who(world, h)}（${sexAge(h, year)}${r.jockey ? `、${jockeyName(r.jockey)}騎手` : ""}）が${r.course ? `${r.course}の` : ""}${r.name}（${surf(r.surface)}${r.distance}m${n ? `・${n}頭` : ""}）に${r.pop ? `${r.pop}番人気で` : ""}出走し、${win ? "勝った" : ok ? `${r.place}着だった` : "途中で走るのをやめた"}。${ok && !win ? `勝ち馬${world.horses[r.winner ?? ""] ? `の${world.horses[r.winner!]!.name}` : ""}との差は${r.margin.toFixed(1)}秒。` : ""}`,
    ok && c.length ? `${c[0] === 1 ? "先頭" : `${c[0]}番手`}から進めて、4コーナーは${c.at(-1) === 1 ? "先頭" : `${c.at(-1)}番手`}。最後の600mは${sec(r.last3f)}で、${r.last3fRank === 1 ? "出走馬の中でいちばん速かった" : `${r.last3fRank}番目の速さだった`}。` : "",
    `これで${all}戦${wins.length}勝。${wins.length === 1 && win ? "うれしい初勝利になった。" : ""}`,
  ].filter(Boolean);
  return { key: h.id, cat: "愛馬", title, sub: `${ownerName(world, h.ownerId)}さんの愛馬`, body, coat: coatOf(h), pic: "aiba", score: (win ? 70 + gradeScore(r.grade) * 0.3 : ok && r.place! <= 3 ? 52 : 40), keep: win && graded(r) };
}

// ---- 展望
/** 予想の点。画面に見える成績だけで決める */
function form(h: Horse, w: WeekRace): number {
  const a = ran(h).slice(-6).reverse();
  return a.reduce((s, r, k) => s + (r.place && r.place <= 5 ? gradeScore(r.grade) * [1, .6, .42, .28, .2][r.place - 1]! * [1, .8, .6, .45, .35, .25][k]! : 0), 0) + ran(h).filter(r => Math.abs(r.distance - w.race.distance) <= 200 && r.surface === w.race.surface && r.place && r.place <= 3).length * 4;
}
const near = (h: Horse, w: WeekRace) => ran(h).filter(r => Math.abs(r.distance - w.race.distance) <= 200 && r.surface === w.race.surface);
const tally = (a: RunRecord[]) => `${a.length}戦${a.filter(r => r.place === 1).length}勝`;
export function previewItem(world: World, w: WeekRace): Item | null {
  if (!graded(w.race)) return null;
  const { race } = w, year = world.year, list = w.entries.map((e, i) => ({ e, i, h: world.horses[e.horseId]! })).filter(x => x.h).map(x => ({ ...x, p: form(x.h, w) })).sort((a, b) => b.p - a.p || a.i - b.i), best = list.slice(0, 4), a = best[0]!;
  if (!a) return null;
  const k = streakOf(a.h), old = list.find(x => x.h.records.some(r => r.raceId === race.id && r.year === year - 1 && r.place === 1)), g1 = list.filter(x => winsOf(x.h).some(top)).length;
  const head = `【${race.name}】`, title = head + (old ? `${old.h.name}が連覇を狙う` : k >= 3 ? `${a.h.name}が${k + 1}連勝を狙う` : g1 >= 3 ? `GⅠ馬${g1}頭が顔をそろえる` : a.p < 40 ? `混戦模様の${list.length}頭立て` : pick([`${a.h.name}が主役か`, `${a.h.name}を中心に${list.length}頭`, `${list.length}頭で争う　注目は${a.h.name}`], year, race.id));
  const line = (x: (typeof list)[number]): string => {
    const all = ran(x.h), r = all.at(-1), d = near(x.h, w), l = streakOf(x.h);
    return `${who(world, x.h)}（${sexAge(x.h, year)}${x.e.jockey ? `、${jockeyName(x.e.jockey)}騎手` : ""}）は${all.length}戦${winsOf(x.h).length}勝。${r ? `${l >= 2 ? `${l}連勝中で、` : ""}前走の${r.name}は${r.status === "ok" && r.place ? (r.place === 1 ? `${STYLE[styleOf(r.corners.filter(c => c > 0), r.field ?? 16)]}勝った`.replace("逃げ切り勝った", "逃げ切った") : `${r.place}着`) : "最後まで走れなかった"}。` : "まだ走っていない。"}${d.length ? `${surf(race.surface)}の${race.distance}m前後では${tally(d)}。` : `${surf(race.surface)}のこの距離は初めて。`}`;
  };
  const nige = list.filter(x => /逃げ/.test(x.h.style)).length;
  const body = [`今週の${race.course}では、${race.name}（${gradeText(race.grade)}・${surf(race.surface)}${race.distance}m）が行われる。出走は${list.length}頭、馬場は${GOING[w.going]}の見込み。${nige >= 4 ? "前へ行きたい馬が多く、流れは速くなりそうだ。" : nige <= 1 ? "逃げる馬が少なく、ゆったりした流れも考えられる。" : ""}`, ...best.slice(0, 3).map(line)];
  const rows: NewsRow[] = best.concat(list.slice(4, 5)).map(x => [["◆", "◇", "・", "・", "・"][list.indexOf(x)]!, x.i + 1, frame(x.i + 1, w.entries.length), x.h.name, recent(x.h).join("-") || "－", "", tally(near(x.h, w)), sexAge(x.h, year)]);
  return { key: `p-${race.id}`, cat: "展望", title, sub: `${race.name}　${gradeText(race.grade)}`, body, coat: coatOf(a.h), pic: race.surface === "turf" ? "mukou" : "mukoud", rows, head: ["", "番", "", "馬", "近3走", "", "この距離", "年齢"], score: gradeScore(race.grade) * 0.75 };
}

// ---- データ：今週いちばん大きいレースの、予想の手がかり
export function dataItems(world: World, w: WeekRace, S: Shiryo, max: number): Item[] {
  const out: Item[] = [];
  if (!graded(w.race)) return out;
  const { race } = w, year = world.year, all = w.entries.map((e, i) => ({ i, h: world.horses[e.horseId]! })), size = w.entries.length, old = S.races[race.id] ?? [];
  const row = (x: { i: number; h: Horse }, v: string, note: string): NewsRow => ["", x.i + 1, frame(x.i + 1, size), x.h.name, v, "", note, ""];
  const kinds: (() => Omit<Item, "key" | "cat" | "score"> | null)[] = [
    () => { // このレースの過去
      if (old.length < 3) return null;
      const fav = old.filter(x => x[1] === 1).length, st = Object.entries(STYLE).map(([k, t]) => [t, old.filter(x => x[4] === k).length] as const).sort((a, b) => b[1] - a[1])[0]!, big = old.filter(x => x[1] >= 6).length;
      return { title: `${race.name}、1番人気は過去${old.length}年で${fav}勝`, body: [`この競馬界で行われた過去${old.length}回の${race.name}を調べた。1番人気は${fav}勝${big ? `、6番人気より下の馬も${big}回勝っている` : ""}。`, `勝ち馬の走りでは「${st[0]}」が${st[1]}回でいちばん多い。${st[0] === "後方から" ? "差しが届くレースといえる。" : st[0] === "逃げ切り" || st[0] === "好位から" ? "前にいる馬が有利なレースといえる。" : ""}`], rows: old.slice(-5).reverse().map((x): NewsRow => [`${calendarOf(x[0]).year}`, 0, 0, x[2], clockShort(x[3]), "", STYLE[x[4] as Style] ?? "", x[1] ? `${x[1]}人気` : ""]), head: ["年", "", "", "勝ち馬", "時計", "", "走り", "人気"] };
    },
    () => { // 上がりの速さ
      const v = all.flatMap(x => { const a = ran(x.h).slice(-3).filter(r => r.status === "ok" && r.surface === race.surface && r.last3f > 0); return a.length ? [{ ...x, v: Math.min(...a.map(r => r.last3f)), top: a.filter(r => r.last3fRank <= 2).length }] : []; }).sort((a, b) => b.top - a.top || a.v - b.v).slice(0, 5);
      if (v.length < 3) return null;
      return { title: `${race.name}、直線の速さなら${v[0]!.h.name}`, body: [`${race.name}に出る馬を、近3走の「最後の600m」で比べた。出走馬の中で1〜2番目に速かった回数がいちばん多いのは${v[0]!.h.name}で、${v[0]!.top}回。いちばん速い時計は${sec(v[0]!.v)}だった。`, `続くのは${v[1]!.h.name}と${v[2]!.h.name}。流れがゆったりすれば、この速さが生きる。`], rows: v.map(x => row(x, x.v.toFixed(1), `上位${x.top}回`)), head: ["", "番", "", "馬", "最速", "", "近3走で", ""] };
    },
    () => { // 距離の成績
      const v = all.map(x => { const a = near(x.h, w); return { ...x, a, in3: a.filter(r => r.place && r.place <= 3).length }; }).filter(x => x.a.length >= 2).sort((a, b) => b.in3 / b.a.length - a.in3 / a.a.length || b.a.length - a.a.length).slice(0, 5), first = all.filter(x => !near(x.h, w).length).length;
      if (v.length < 3) return null;
      return { title: `${race.name}、距離が合うのは${v[0]!.h.name}`, body: [`${surf(race.surface)}${race.distance}mに近い距離（前後200m）の成績を比べた。${v[0]!.h.name}は${v[0]!.a.length}回走って3着以内が${v[0]!.in3}回。${v[1]!.h.name}も${v[1]!.a.length}回で${v[1]!.in3}回と安定している。`, first ? `この距離を初めて走る馬は${first}頭いる。` : "この距離が初めての馬はいない。"], rows: v.map(x => row(x, `${x.in3}/${x.a.length}`, tally(x.a))), head: ["", "番", "", "馬", "3着内", "", "成績", ""] };
    },
    () => { // 競馬場の成績
      const v = all.map(x => { const a = ran(x.h).filter(r => r.course === race.course && r.surface === race.surface); return { ...x, a, in3: a.filter(r => r.place && r.place <= 3).length }; }).filter(x => x.in3 >= 1).sort((a, b) => b.in3 - a.in3 || a.a.length - b.a.length).slice(0, 5);
      if (v.length < 3) return null;
      return { title: `${race.course}で強い馬は？　${race.name}`, body: [`${race.course}の${surf(race.surface)}で3着以内に入った回数を数えた。いちばん多いのは${v[0]!.h.name}の${v[0]!.in3}回（${tally(v[0]!.a)}）。`, `${v[1]!.h.name}が${v[1]!.in3}回、${v[2]!.h.name}が${v[2]!.in3}回で続く。コースの経験は、混戦になるほど頼りになる。`], rows: v.map(x => row(x, `${x.in3}回`, tally(x.a))), head: ["", "番", "", "馬", "3着内", "", "成績", ""] };
    },
  ];
  const from = old.length >= 3 && top(race) ? 0 : mix(year, race.id, "data") % kinds.length;
  for (let k = 0; k < kinds.length && out.length < max; k++) { const x = kinds[(from + k) % kinds.length]!(); if (x) out.push({ ...x, key: `d-${race.id}-${k}`, cat: "データ", sub: `${race.name}　${gradeText(race.grade)}`, pic: "data", score: gradeScore(race.grade) * 0.6 - out.length * 8 }); }
  return out;
}

// ---- 次走：ひと月先までの大きいレースへ向かう名馬
export function nextItems(world: World): Item[] {
  const out: Item[] = [], plan = planOf(world.year);
  for (const [id, x] of plan.races) {
    const race = RACES.find(r => r.id === id);
    if (!race || !top(race) || race.week <= world.week + 1 || race.week > world.week + 4) continue;
    const list = x.ids.map(h => world.horses[h]).filter((h): h is Horse => !!h && !h.retired && winsOf(h).some(graded)).sort((a, b) => winsOf(b).filter(graded).length - winsOf(a).filter(graded).length).slice(0, 4);
    if (!list.length || (world.week + mix(id)) % 2) continue; // 同じ話を毎週くり返さない
    const a = list[0]!, r = ran(a).at(-1), left = race.week - world.week;
    out.push({ key: `n-${id}`, cat: "次走", title: `${a.name}、${left}週後の${race.name}へ`, sub: `${race.name}　${gradeText(race.grade)}`, coat: coatOf(a), pic: "umaya", score: 46,
      body: [`${a.name}（${sexAge(a, world.year)}）は、${left}週後の${race.name}（${race.course}・${surf(race.surface)}${race.distance}m）へ向かう。${r ? `前走は${r.name}で${r.place ? `${r.place}着` : "最後まで走れなかった"}。` : ""}これまで${ran(a).length}戦${winsOf(a).length}勝、重賞は${winsOf(a).filter(graded).length}勝。`, list.length > 1 ? `ほかに${list.slice(1).map(h => h.name).join("、")}も予定している。` : ""].filter(Boolean) });
  }
  return out;
}
