// 架空馬の騎手。力には関係なく、出馬表と中継に出すだけ（愛馬だけが、騎手で力が変わる）
// 辻褄：1人は1つのレースに1頭だけ、同じ週に別の競馬場では乗らない。その年に現役の人だけ。地方のレースは地方の騎手が先。前に乗った馬には、空いていれば続けて乗る
import { rank } from "../core/calendar";
import hoka from "../data/kishu-hoka.json";
import { HITO } from "./data";
import { calendarOf } from "./koyomi";
import { absWeek, pickIndex, seeded, shuffle } from "./seed";
import type { Entry, WeekRace, World } from "./types";

interface Nori { id: string; local: boolean; w: number }
const HOKA = hoka.hoka as unknown as Record<string, [number[], number, number]>, LOCAL = new Set(hoka.chiho);
const JRA = new Set(["東京", "中山", "京都", "阪神", "中京", "新潟", "福島", "小倉", "札幌", "函館"]);
const pools = new Map<string, Nori[]>();
/** その年に乗れる人。wide は足りないときに広げる年の幅 */
function pool(year: number, wide = 0): Nori[] {
  const key = `${year}-${wide}`, old = pools.get(key);
  if (old) return old;
  const out: Nori[] = HITO.kishu.filter(x => (Array.isArray(x.only) ? x.only.includes(year) : year >= x.from - wide && year <= x.to + wide)).map(x => ({ id: x.id, local: LOCAL.has(x.id), w: 1 + Math.max(0, "CBAS".indexOf(x.rank[0]!)) * (Array.isArray(x.only) ? 0.3 : 1) }));
  for (const [id, [y, local, foreign]] of Object.entries(HOKA)) if (foreign ? y.includes(year) : year >= y[0]! - wide && year <= y[1]! + wide) out.push({ id, local: !!local, w: foreign ? 0.4 : 1 });
  pools.set(key, out);
  return out;
}

/** 今週、もう乗る所が決まっている騎手と、その競馬場 */
export function placesOf(world: World, but?: Entry): Map<string, Set<string>> {
  const at = new Map<string, Set<string>>();
  for (const w of world.races) for (const e of w.entries) if (e.jockey && e !== but) at.set(e.jockey, (at.get(e.jockey) ?? new Set()).add(w.race.course));
  return at;
}
/** その週に、その競馬場以外で乗る人 */
export const awayFrom = (at: Map<string, Set<string>>, course: string): Set<string> => new Set([...at].filter(([, c]) => [...c].some(x => x !== course)).map(([id]) => id));

function ride(world: World, w: WeekRace, e: Entry, at: Map<string, Set<string>>, r: () => number): void {
  const h = world.horses[e.horseId]!, year = calendarOf(world.year).year, away = awayFrom(at, w.race.course), here = new Set(w.entries.filter(x => x !== e).map(x => x.jockey));
  const free = (x: { id: string }) => !here.has(x.id) && !away.has(x.id), local = !JRA.has(w.race.course);
  const put = (id: string) => { e.jockey = h.yane = id; at.set(id, (at.get(id) ?? new Set()).add(w.race.course)); };
  const all = pool(year).filter(free);
  if (h.yane && all.some(x => x.id === h.yane)) return put(h.yane);
  const own = all.filter(x => x.local === local), same = own.filter(x => at.has(x.id)); // same=もうこの競馬場にいる人
  let list = same.length && r() < 0.75 ? same : own; // 同じ日の騎手は、何レースも乗る
  if (!list.length) list = all.length ? all : [2, 5, 10].map(n => pool(year, n).filter(free)).find(l => l.length) ?? [];
  if (list.length) put(list[pickIndex(list.map(x => x.w), r)]!.id);
}

/** 今週の架空馬すべてに騎手を付ける。名馬と愛馬の騎手が決まったあとに呼ぶ */
export function fillRiders(world: World): void {
  const r = seeded(world.seed, absWeek(world), "noriyaku"), at = placesOf(world);
  for (const w of [...world.races].sort((a, b) => rank(a.race.grade) - rank(b.race.grade)))
    for (const e of shuffle(w.entries.filter(x => !x.jockey && world.horses[x.horseId]!.kind === "fictional"), r)) ride(world, w, e, at, r);
}
/** 愛馬に頼んだ騎手が架空馬に乗る予定だったら、その架空馬は別の人に替える */
export function makeRoom(world: World, w: WeekRace, jockey: string): void {
  const r = seeded(world.seed, absWeek(world), "kawari", w.race.id, jockey);
  for (const x of world.races) for (const e of x.entries) {
    if (e.jockey !== jockey || world.horses[e.horseId]!.kind !== "fictional" || (x !== w && x.race.course === w.race.course)) continue;
    delete e.jockey;
    const h = world.horses[e.horseId]!, at = placesOf(world).set(jockey, new Set(["*"])); // 頼んだ人は、もう選べない
    if (h.yane === jockey) delete h.yane;
    ride(world, x, e, at, r);
  }
}
