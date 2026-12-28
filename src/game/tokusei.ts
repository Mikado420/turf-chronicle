// 34種の特性。効き目（レースの力へ）と、覚える条件（画面に見える成績だけで数える）、親から受けつぐ
import { CONFIG } from "../config";
import { frame, monthOf } from "../core/calendar";
import { opposite, toRunner } from "../core/horse";
import type { Runner } from "../core/sim";
import { BAD_TRAITS, type Horse, type Race, type RunRecord, type StatKey, type Stats, type TraitName } from "../core/types";
import { hitoBonus } from "./hito";
import { monthAt } from "./koyomi";
import { absWeek, seeded } from "./seed";
import type { WeekRace, World } from "./types";

const T = CONFIG.tokusei;
export const JRA = ["札幌", "函館", "福島", "新潟", "東京", "中山", "中京", "京都", "阪神", "小倉"];
export const NAR = ["大井", "川崎", "船橋", "浦和", "盛岡", "水沢", "門別", "旭川", "帯広", "金沢", "笠松", "名古屋", "園田", "姫路", "高知", "佐賀", "荒尾", "宇都宮", "足利", "高崎", "上山", "福山"];
const left = (c?: string) => !!c && T.left.includes(c);
const right = (c?: string) => !!c && !T.left.includes(c) && (JRA.includes(c) || NAR.includes(c)); // 海外は回りが分からないので数えない
const tight = (c?: string) => !!c && T.tight.includes(c);
const far = (c?: string) => !!c && !T.main.includes(c);
const graded = (r: { grade: string }) => /^(G|Jpn)/.test(r.grade);
const g1 = (r: { grade: string }) => r.grade === "G1" || r.grade === "Jpn1";
const month = (r: { week: number }) => monthAt(r.week);
const at = (r: RunRecord) => absWeek(r);

/** 着順のついた走り */
const ran = (records: RunRecord[]) => records.filter(r => r.place !== null);
type Test = (r: RunRecord, i: number, a: RunRecord[]) => boolean;
const many = (test: Test) => (a: RunRecord[]) => a.filter(test).length;
/** n走続けて当てはまった回数（n走目から1走ごとに1回） */
const streak = (a: RunRecord[], n: number, ok: (r: RunRecord) => boolean) => { let k = 0, hit = 0; for (const r of a) { k = ok(r) ? k + 1 : 0; if (k >= n) hit++; } return hit; };
const over = (count: number, n: number) => Math.max(0, count - n + 1);
/** 同じ鍵の走りがいちばん多い数 */
const most = (a: RunRecord[], key: (r: RunRecord) => string | undefined) => { const c = new Map<string, number>(); for (const r of a) { const k = key(r); if (k) c.set(k, (c.get(k) ?? 0) + 1); } return Math.max(0, ...c.values()); };
const layoffs = (a: RunRecord[]) => a.filter((r, i) => i > 0 && at(r) - at(a[i - 1]!) >= T.rest);
const firsts = (a: RunRecord[]) => a.filter((r, i) => r.course && !a.slice(0, i).some(x => x.course === r.course));
const has = (r: RunRecord, note: NonNullable<RunRecord["note"]>) => !!(r.notes?.includes(note) || r.note === note);
const top2 = (r: RunRecord) => r.place! <= 2;

/** 特性ごとの、条件を満たした回数。0なら満たしていない。「○○巧者」は競馬場ごとに venue で数える */
export const CONDITIONS: Record<Exclude<TraitName, `${string}巧者`> | "右回り巧者" | "左回り巧者" | "小回り巧者", (a: RunRecord[]) => number> = {
  右回り巧者: a => over(many(r => right(r.course) && r.place === 1)(a), 5),
  大舞台に強い: many(r => g1(r) && r.place === 1),
  リピーター: a => over(most(a.filter(r => graded(r) && top2(r)), r => r.name), 2),
  勢いに乗る: a => streak(a, 3, r => r.place === 1),
  刺客: many(r => !!r.fav),
  大駆け: a => over(many(r => (r.pop ?? 0) >= 6 && top2(r))(a), 2),
  小回り巧者: a => over(many(r => tight(r.course) && top2(r))(a), 2),
  左回り巧者: a => over(many(r => left(r.course) && top2(r))(a), 6),
  外枠に強い: a => over(many(r => (r.waku ?? 0) >= 6 && top2(r))(a), 4),
  内枠に強い: a => over(many(r => !!r.waku && r.waku <= 3 && top2(r))(a), 5),
  休み明けに強い: a => streak(layoffs(a), 3, top2),
  冬場に強い: a => over(many(r => T.winter.includes(month(r)) && r.place === 1)(a), 2),
  遠征に強い: a => over(many(r => graded(r) && far(r.course) && top2(r))(a), 2),
  巻き返し: a => over(many((r, i) => i > 0 && a[i - 1]!.place! >= 8 && r.place === 1)(a), 2),
  堅実派: a => streak(a, 9, r => r.place! <= 5),
  夏場に強い: a => over(many(r => T.summer.includes(month(r)) && r.place === 1)(a), 3),
  ロケットスタート: a => over(many(r => r.place === 1 && r.corners[0] === 1)(a), 2),
  馬群を割る: a => over(many(r => has(r, "boxed") && top2(r))(a), 2),
  右回りが苦手: a => over(many(r => right(r.course) && r.place! >= 10)(a), 7),
  大歓声が苦手: a => over(many(r => g1(r) && r.place! >= 10)(a), 4),
  負け癖: a => streak(a, 7, r => r.place! >= 8),
  人気を裏切る: a => over(many(r => r.pop === 1 && r.place! >= 5)(a), 3),
  小回りが苦手: a => over(many(r => tight(r.course) && r.place! >= 10)(a), 2),
  左回りが苦手: a => over(many(r => left(r.course) && r.place! >= 6)(a), 9),
  初コースが苦手: a => streak(firsts(a), 3, r => r.place! >= 10),
  夏場が苦手: a => streak(a.filter(r => T.summer.includes(month(r))), 2, r => r.place! >= 10),
  冬場が苦手: a => streak(a.filter(r => T.winter.includes(month(r))), 2, r => r.place! >= 10),
  休み明けが苦手: a => over(many(r => r.place! >= 10)(layoffs(a)), 8),
  出遅れ癖: a => many((_, i) => i >= 2 && has(a[i]!, "late") && a.slice(Math.max(0, i - 6), i + 1).filter(r => has(r, "late")).length >= 3)(a),
  遠征が苦手: a => streak(a.filter(r => graded(r) && far(r.course)), 2, r => r.place! >= 12),
  馬群が苦手: a => over(many(r => has(r, "boxed") && r.place! >= 7)(a), 2),
  もたれ癖: many(r => has(r, "bump")),
  物見癖: a => over(many(r => !!r.passed)(a), 2),
};
/** その競馬場の重賞で3回4着以内 */
export const venue = (course: string) => (a: RunRecord[]) => over(many(r => graded(r) && r.course === course && r.place! <= 4)(a), 3);

export const isBad = (t: string) => (BAD_TRAITS as readonly string[]).includes(t);
const room = (held: readonly string[], t: string) => held.length < CONFIG.traits.max && !held.includes(t) && !held.some(x => opposite(x, t));

/** 1走のあとに特性を覚える。良い特性は満たせば必ず、悪い特性は満たすたびに2回に1回。覚えた特性を返す */
export function learnTokusei(world: World, h: Horse): TraitName[] {
  const a = ran(h.records), before = a.slice(0, -1), r = seeded(world.seed, absWeek(world), "tokusei", h.id);
  const list: [TraitName, (a: RunRecord[]) => number][] = [...Object.entries(CONDITIONS) as [TraitName, (a: RunRecord[]) => number][],
    ...[...new Set(a.flatMap(x => (x.course && graded(x) ? [x.course] : [])))].map(c => [`${c}巧者` as TraitName, venue(c)] as [TraitName, (a: RunRecord[]) => number])];
  const got: TraitName[] = [];
  for (const [t, count] of list) {
    if (!room(h.traits, t)) continue;
    const n = count(a);
    if (!n || (isBad(t) && !(n > count(before) && r() < T.badRate))) continue;
    h.traits.push(t); got.push(t);
  }
  return got;
}

/** 親から受けつぐ特性（配合で生まれた馬に使う）。miracle=奇跡の血量の配合 */
export function inherit(sire: readonly TraitName[], dam: readonly TraitName[], miracle: boolean, r: () => number): TraitName[] {
  const out: TraitName[] = [], I = T.inherit;
  for (const t of [...sire, ...dam]) {
    const rate = (isBad(t) ? I.bad : I.good) * (miracle ? I.miracle : 1);
    if (r() < rate && room(out, t)) out.push(t);
  }
  return out;
}

/** このレースで能力に足し引きする点と、調子の波に掛ける・足す数 */
export function effect(h: Horse, race: Race, now: number, waku: number): { stat: number; scale: number; shift: number } {
  const a = ran(h.records), last = a[a.length - 1], C = race.course, m = monthOf(race), rest = !!last && now - h.lastRun >= T.rest;
  let stat = 0, scale = 1, shift = 0;
  const when = (ok: boolean, sign: number, size = T.stat) => { if (ok) stat += sign * size; };
  for (const t of h.traits) {
    if (t === "右回り巧者" || t === "右回りが苦手") when(right(C), t === "右回り巧者" ? 1 : -1);
    else if (t === "左回り巧者" || t === "左回りが苦手") when(left(C), t === "左回り巧者" ? 1 : -1);
    else if (t === "小回り巧者" || t === "小回りが苦手") when(tight(C), t === "小回り巧者" ? 1 : -1);
    else if (t === "大舞台に強い" || t === "大歓声が苦手") when(g1(race), t === "大舞台に強い" ? 1 : -1);
    else if (t === "リピーター") when(a.some(r => r.name === race.name && graded(r) && top2(r)), 1);
    else if (t === "勢いに乗る") when(a.length >= 2 && a.slice(-2).every(r => r.place === 1), 1);
    else if (t === "負け癖") when(a.length >= 3 && a.slice(-3).every(r => r.place! >= 6), -1);
    else if (t === "刺客") when(g1(race), 1, T.small);
    else if (t === "外枠に強い") when(waku >= 6, 1);
    else if (t === "内枠に強い") when(waku <= 3, 1);
    else if (t === "休み明けに強い" || t === "休み明けが苦手") when(rest, t === "休み明けに強い" ? 1 : -1);
    else if (t === "冬場に強い" || t === "冬場が苦手") when(T.winter.includes(m), t === "冬場に強い" ? 1 : -1);
    else if (t === "夏場に強い" || t === "夏場が苦手") when(T.summer.includes(m), t === "夏場に強い" ? 1 : -1);
    else if (t === "遠征に強い" || t === "遠征が苦手") when(far(C), t === "遠征に強い" ? 1 : -1);
    else if (t === "巻き返し") when(!!last && last.place! >= 8, 1);
    else if (t === "人気を裏切る") shift -= T.small;
    else if (t === "初コースが苦手") when(!a.some(r => r.course === C), -1);
    else if (t === "物見癖") when(true, -1, T.small);
    else if (t in T.wave) scale *= T.wave[t]!;
    else if (t.endsWith("巧者")) when(t === `${C}巧者`, 1);
    // ロケットスタート・出遅れ癖・馬群を割る・馬群が苦手・もたれ癖は CONFIG.traitForce で効く
  }
  return { stat, scale, shift };
}

/** 出走表の i 番目の馬を、特性の効き目を入れてレースの計算に渡す形にする */
export function runnerOf(world: World, w: WeekRace, i: number): Runner {
  const e = w.entries[i]!, h = world.horses[e.horseId]!, run = toRunner(h, w.race, world.year, world.week, e.weight);
  const x = effect(h, w.race, absWeek(world), frame(i + 1, w.entries.length));
  const add = x.stat + hitoBonus(world, w, i); // 騎手と調教師の分も足す
  if (!add && x.scale === 1 && !x.shift) return run;
  const stats = Object.fromEntries((Object.keys(run.stats) as StatKey[]).map(k => [k, run.stats[k] + add])) as Stats;
  return { ...run, stats, wave: run.wave! * x.scale + x.shift };
}
