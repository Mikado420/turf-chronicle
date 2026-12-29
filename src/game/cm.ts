// レースのCM。注目馬5頭、字幕、最後の一言、時間割を決める。レースの前に、だれでも知っていることだけを使う
import { CONFIG } from "../config";
import { rank, RACES } from "../core/calendar";
import type { Horse, Race, RunRecord } from "../core/types";
import { MEIJIKKYO, needsOf } from "./bond";
import type { Cue, Scene } from "./captions";
import { HITOKOTO, MEIBA } from "./data";
import { jockeyName } from "./hito";
import { calendarOf } from "./koyomi";
import { ME } from "./owner";
import { happened } from "./saigen";
import { absWeek, seeded, shuffle } from "./seed";
import { ageNow } from "./sewa";
import type { WeekRace, World } from "./types";

const K = CONFIG.cm;
/** 注目馬。i=出走表の位置（0から）、cues=右下の字幕（CMの始まりからの秒。say は声を足すときの口） */
export interface CmStar { i: number; name: string; jockey?: string; title?: string; cues: Cue[] }
/** fan=客席、uma=注目馬（h=何頭目、c=何カット目）、black=黒、koto=一言、gate=ゲートから題字 */
export interface CmCut { kind: "fan" | "uma" | "black" | "koto" | "gate"; a: number; b: number; h: number; c: number }
export interface Cm { race: Race; stars: CmStar[]; koto: string; cuts: CmCut[]; long: number }

export const cmKey = (w: { year: number; week: number }, raceId: string) => `${w.year}-${w.week}|${raceId}`;
export const hasCm = (race: Race) => rank(race.grade) === 1;
/** 今週まだ見ていないCM */
export const cmLeft = (world: World, no = ME): WeekRace[] => world.phase !== "prep" ? [] : world.races.filter(w => hasCm(w.race) && w.entries.length > 0 && !world.owners[no]?.cm?.includes(cmKey(world, w.race.id)));

const TRI = [["皐月賞", "日本ダービー", "菊花賞"], ["桜花賞", "オークス", "秋華賞"], ["羽田盃", "東京ダービー", "ジャパンダートクラシック"]];
const BIG: Record<string, number> = { 日本ダービー: 3, 有馬記念: 3, ジャパンC: 3, "天皇賞（秋）": 2.5, "天皇賞（春）": 2.5 };
const isG1 = (r: RunRecord) => r.grade === "G1" || r.grade === "Jpn1", isGraded = (r: RunRecord) => /^(G|Jpn)\d/.test(r.grade);
const point = (r: RunRecord) => (isG1(r) ? BIG[r.name] ?? 2 : isGraded(r) ? .5 : .05);
const ran = (h: Horse) => h.records.filter(r => r.place !== null);
const streak = (A: RunRecord[]) => { let n = 0; for (let i = A.length - 1; i >= 0 && A[i]!.place === 1; i--) n++; return n; };

/** 話の大きさ（docs/mihon/keisan/hitokoto.py の story と同じ点） */
function story(world: World, h: Horse, race: Race, field: Horse[]): number {
  const n = race.name, y = world.year, A = ran(h), won = A.filter(r => r.place === 1), g = won.filter(isG1), o: number[] = [], all = A.length >= 3 && won.length === A.length;
  const now = new Set(g.filter(r => r.year === y).map(r => r.name)), age = ageNow(world, h), last = A[A.length - 1];
  for (const [a, b, c] of TRI) { if (n === c && now.has(a!) && now.has(b!)) o.push(100); if (n === b && now.has(a!)) o.push(86); }
  if (n === "有馬記念" && now.has("天皇賞（秋）") && now.has("ジャパンC")) o.push(96);
  if (n === "宝塚記念" && now.has("大阪杯") && now.has("天皇賞（春）")) o.push(96);
  let st = 0; while (won.some(r => r.name === n && r.year === y - 1 - st)) st++;
  if (st) o.push(st >= 2 ? 94 : 80);
  if (all) o.push(g.length ? 84 : 58);
  if (last && g.length && age >= 4 && absWeek(world) - absWeek(last) >= 26) o.push(76);
  if (!g.length && A.filter(r => isG1(r) && r.place === 2).length >= 3) o.push(78);
  if (A.some(r => r.name === n && r.year === y - 1 && r.place === 2)) o.push(72);
  if (h.sireId && world.horses[h.sireId]?.records.some(r => r.name === n && r.place === 1)) o.push(68);
  if (!all && streak(A) >= 5) o.push(77);
  if (h.id.startsWith("g")) o.push(66);
  if (h.sex === "female" && g.length && race.sex !== "female" && race.age !== "3") o.push(60);
  if (age === 3 && g.length && race.age === "3+" && !A.some(r => ["3+", "4+"].includes(RACES.find(x => x.id === r.raceId)?.age ?? ""))) o.push(64);
  if (g.length) for (const z of field) if (z !== h) {
    const theirs = new Map(ran(z).map(r => [cmKey(r, r.raceId), r.place!])), gz = ran(z).filter(r => isG1(r) && r.place === 1).length;
    const m = A.flatMap(r => { const p = theirs.get(cmKey(r, r.raceId)); return p ? [[r.place!, p] as const] : []; }), a = m.filter(([x, w]) => x < w).length;
    if (gz && ((m.length >= 4 && a * 2 === m.length) || (m.length >= 3 && Math.abs(2 * a - m.length) === 1 && m.every(x => Math.min(...x) <= 3)))) { o.push(g.length > 1 && gz > 1 ? 81 : 70); break; }
  }
  return o.length ? Math.max(...o) + Math.min(won.reduce((s, r) => s + point(r), 0), 9) * 1.6 : 0;
}
/** 5頭を選ぶ点。今年と去年の勝ちを重く数える */
function heat(world: World, h: Horse, race: Race, field: Horse[]): number {
  const k = absWeek(world), now = ran(h).filter(r => r.place === 1).reduce((s, r) => s + point(r) * (k - absWeek(r) <= 52 ? 1.5 : k - absWeek(r) <= 104 ? .7 : .3), 0);
  return story(world, h, race, field) * .05 + now;
}

/** CMに使える場面。直線・ゴール・勝った直後・勝負どころ・大逃げ（失敗や中止の言葉は使わない） */
const USE: Scene["when"][] = ["L", "C", "S", "G", "A"];
const nameOf = new Map(MEIBA.map(m => [m.id, m.name])), weekOf = new Map(RACES.map(r => [r.name, r.week]));
const byHorse = new Map<string, { year: number; race: string; k: number; x: (typeof MEIJIKKYO)[string][number] }[]>();
for (const [key, list] of Object.entries(MEIJIKKYO)) list.forEach((x, k) => {
  if (USE.includes(x.w)) byHorse.set(x.h, [...(byHorse.get(x.h) ?? []), { year: Number(key.slice(0, 4)), race: key.slice(5), k, x }]);
});
/** その馬の過去の名実況。史実どおりに終わったレースだけ。新しいレース・勝ったレースを先に選び、古い順に返す */
function quotes(world: World, h: Horse, count: number): string[] {
  const year = calendarOf(world.year).year;
  const ok = (byHorse.get(h.id) ?? []).flatMap(q => {
    const wk = weekOf.get(q.race), past = q.year < year || (q.year === year && wk !== undefined && wk < world.week);
    if (!past || !happened(world, `${q.year}${q.race}`) || !needsOf(q.x).every(n => happened(world, n))) return [];
    if (q.x.b !== undefined && !nameOf.has(q.x.b)) return [];
    const text = q.x.s.replaceAll("{h}", h.name).replaceAll("{b}", nameOf.get(q.x.b ?? "") ?? "");
    return text.length > K.long ? [] : [{ ...q, text, at: q.year * 52 + (wk ?? 0), won: q.x.f === 2 || q.x.w === "G" || q.x.w === "A" }];
  });
  const best = ok.sort((a, b) => +b.won - +a.won || b.at - a.at || a.k - b.k).slice(0, count);
  return best.sort((a, b) => a.at - b.at || a.k - b.k).map(q => q.text);
}
/** 戦績から作る、事実だけの短い文。大事な順 */
export function facts(world: World, h: Horse, race: Race): string[] {
  const A = ran(h), won = A.filter(r => r.place === 1), last = A[A.length - 1], out: string[] = [], n = streak(A), used = new Set<RunRecord>();
  const when = (r: RunRecord) => (r.year === world.year ? "今年の" : r.year === world.year - 1 ? "去年の" : "");
  const say = (r: RunRecord | undefined, text: (r: RunRecord) => string) => { if (r && !used.has(r)) { used.add(r); out.push(text(r)); } };
  say(won.filter(isG1).at(-1), r => `${when(r)}${r.name}を勝った。`);
  if (n >= 3) out.push(`いま${n}連勝中。`);
  if (last && last.place! <= 3) say(last, r => (r.place === 1 ? `前走は${r.name}を勝った。` : `前走は${r.name}で${r.place}着。`));
  say(won.filter(isGraded).at(-1), r => `${when(r)}${r.name}を勝った。`);
  if (won.length) out.push(`ここまで${A.length}戦${won.length}勝。`);
  out.push(`${race.name}に挑む。`, "大きな舞台へ。");
  return out;
}

/** 字幕を時間割に入れる。どの文も最短の秒は出し、残りを長さで分ける */
function cuesOf(texts: string[], hot: number, a: number, long: number): Cue[] {
  const sum = texts.reduce((s, x) => s + x.length, 0), rest = long - texts.length * K.hold; let t = a;
  return texts.map((text, i) => { const c: Cue = { t, text, say: [text], hot: i >= hot, must: false }; t += K.hold + rest * text.length / sum; return c; });
}
/** 今年の一言。全部出るまで、同じ言葉はくり返さない */
export function kotoOf(world: { seed: number; year: number }, name: string): string {
  const all = HITOKOTO[name] ?? [name], n = Math.max(0, world.year - CONFIG.koyomi.first), lap = Math.floor(n / all.length);
  return shuffle([...all], seeded(world.seed, name, lap, "koto"))[n % all.length]!;
}
export function cutsOf(count: number): CmCut[] {
  let t = 0; const out: CmCut[] = [], add = (kind: CmCut["kind"], long: number, h = 0, c = 0) => { out.push({ kind, a: t, b: t + long, h, c }); t += long; };
  add("fan", K.fan);
  K.cuts.slice(0, count).forEach((q, h) => q.forEach((long, c) => add("uma", long, h, c)));
  add("black", K.black); add("koto", K.koto); add("gate", K.gate);
  return out;
}
/** 注目馬の位置。名馬 → 愛馬（自分のを先に）→ 架空馬の順にうめ、並びは話の大きさの順 */
export function starsOf(world: World, w: WeekRace, no = ME): number[] {
  const field = w.entries.map(e => world.horses[e.horseId]!), me = world.owners[no]?.id;
  const group = (h: Horse) => (h.kind === "legend" ? 0 : h.kind === "player" ? (h.ownerId === me ? 1 : 2) : 3);
  const all = field.map((h, i) => ({ i, g: group(h), p: heat(world, h, w.race, field) })).sort((a, b) => a.g - b.g || b.p - a.p || a.i - b.i).slice(0, K.star.length);
  return all.sort((a, b) => b.p - a.p || a.g - b.g || a.i - b.i).map(x => x.i);
}
export function cmOf(world: World, w: WeekRace, no = ME): Cm {
  const at = starsOf(world, w, no), cuts = cutsOf(at.length);
  const stars = at.map((i, k): CmStar => {
    const e = w.entries[i]!, h = world.horses[e.horseId]!, own = cuts.filter(c => c.kind === "uma" && c.h === k), a = own[0]!.a, long = own.at(-1)!.b - a;
    const said = quotes(world, h, K.lines[k]!), texts = [...facts(world, h, w.race).slice(0, K.lines[k]! - said.length), ...said];
    return { i, name: h.name, ...(e.jockey && { jockey: jockeyName(e.jockey) }), ...(h.title && { title: h.title }), cues: cuesOf(texts, texts.length - said.length, a, long) };
  });
  return { race: w.race, stars, koto: kotoOf(world, w.race.name), cuts, long: cuts.at(-1)!.b };
}
