// 端末が要るときだけ聞く物（候補の一覧、配合、記録、中継）。名前は下の表にある物だけ。返すのは見せる形だけ
import { rank } from "../src/core/calendar";
import { riderGoods, riders, searchRiders, skillBlocked, titlesOf } from "../src/game/aiba-view";
import { trainerCards } from "../src/game/bokujo-gamen";
import { captions, type Cue } from "../src/game/captions";
import { cmOf } from "../src/game/cm";
import { trifectaOdds } from "../src/game/entries";
import { haigoView } from "../src/game/haigo";
import { kettoView, koView } from "../src/game/kettohyo";
import { coatOf } from "../src/game/keiro";
import { foalBook, mares, stallions } from "../src/game/hanshoku";
import { kekkaOf } from "../src/game/kekka";
import { dendoList, dendoView, seiha, yosoSeiseki } from "../src/game/kiroku";
import { scenesOf } from "../src/game/meijikkyo";
import { yearRecord } from "../src/game/record";
import { replay, type Replay } from "../src/game/replay";
import { nextRows, outlook, picks, planned } from "../src/game/stable";
import type { WeekRace, World } from "../src/game/types";
import { horseView, recommend, schedule, weekView } from "../src/game/view";
import { shutsuba } from "../src/game/shutsuba";
import { omakase, rosenView, yoteiView, type Shitagaki } from "../src/game/yotei";
import { Bad, int, isObj, kumi, str } from "./check";
import { kin, ranchKin } from "./kin";
import { over } from "./mado";

/** 中継は作るのに時間がかかるので、その週の間だけ覚える。段階が変わったら clear する */
export class Tapes {
  private tapes = new Map<string, Replay | null>();
  private cues = new Map<string, Cue[]>();
  private used = new Map<number, Record<string, string>>();
  clear(): void { this.tapes.clear(); this.cues.clear(); this.used.clear(); }
  /** 走りと、その人に合わせた字幕（愛馬の呼び方が変わる）。種と名場面の材料は送らない */
  get(world: World, w: WeekRace, no: number): { replay: Replay | null; cues: Cue[] } {
    const id = w.race.id, key = `${id}/${no}`;
    if (!this.tapes.has(id)) this.tapes.set(id, replay(w));
    const r = this.tapes.get(id)!;
    if (r && !this.cues.has(key)) {
      const view = weekView(world, no).find(v => v.race.id === id)!, mine = view.entries.findIndex(e => e.horse.mine), used = this.used.get(no) ?? {};
      this.used.set(no, used);
      this.cues.set(key, captions(r, w.seed, { name: i => view.entries[i]!.horse.name, race: w.race.name, mine: mine < 0 ? undefined : mine, pop: view.entries.map(e => e.odds?.pop ?? 99), g1: rank(w.race.grade) === 1, scenes: scenesOf(w, world) }, used));
    }
    return { replay: r, cues: this.cues.get(key) ?? [] };
  }
}

interface Who { world: World; no: number; tapes: Tapes }
type Args = unknown[];
const none = (): never => { throw new Bad("今は見られません"); };
const race = ({ world }: Who, id: unknown): WeekRace => { const key = str(id); return world.races.find(w => w.race.id === key) ?? none(); };
/** 自分の馬の番号。ほかの人の馬なら断る */
function own({ world, no }: Who, id: unknown): string {
  const key = str(id), h = Object.hasOwn(world.horses, key) ? world.horses[key] : undefined;
  return h && h.ownerId && h.ownerId === world.owners[no]?.id ? key : none();
}
/** 自分の、入厩を待つ馬も含む */
const ownOrColt = (who: Who, id: unknown): string => {
  const key = str(id);
  return who.world.owners[who.no]?.colts?.some(c => c.horse.id === key) ? key : own(who, id);
};
const me = ({ world, no }: Who): string => world.owners[no]?.id ?? none();
const maybe = (v: unknown): string | undefined => (v === undefined || v === null || v === "" ? undefined : str(v));

const shitagaki = (v: unknown): Shitagaki => {
  if (v === undefined || v === null) return {};
  if (!isObj(v)) return none();
  return { ...(v.next !== undefined && { next: v.next === null ? null : str(v.next) }), ...(v.rest !== undefined && { rest: int(v.rest, 0, 26) }), ...(v.list !== undefined && { list: kumi(v.list) }), ...(v.mato !== undefined && { mato: v.mato === null ? null : str(v.mato) }) };
};

const ASKS: Record<string, (who: Who, a: Args) => unknown> = {
  recommend: (w, [id, n]) => recommend(w.world, own(w, id), n === undefined ? 3 : int(n, 1, 10)),
  schedule: (w, [id]) => schedule(w.world, own(w, id)),
  nextRows: (w, [id]) => nextRows(w.world, own(w, id)),
  picks: (w, [id]) => picks(w.world, own(w, id)),
  planned: (w, [id]) => planned(w.world, own(w, id)),
  /** 組みかけの予定を、間隔と疲れの見込みつきで見る */
  yotei: (w, [id, d]) => yoteiView(w.world, own(w, id), shitagaki(d)),
  rosen: (w, [id]) => rosenView(w.world, own(w, id), w.no),
  /** 先のレースの出走予定馬。ahead=何週あとか */
  shutsuba: (w, [id, ahead]) => (me(w), shutsuba(w.world, str(id), int(ahead, 0, 52), w.no)),
  omakase: (w, [id]) => omakase(w.world, own(w, id)),
  outlook: (w, [id]) => outlook(w.world, own(w, id)),
  riders: (w, [id, next]) => riders(w.world, own(w, id), maybe(next)) ?? null,
  searchRiders: (w, [id, next, name, good]) => searchRiders(w.world, own(w, id), maybe(next), maybe(name) ?? "", maybe(good) ?? ""),
  riderGoods: w => riderGoods(w.world),
  titles: (w, [id]) => titlesOf(w.world, own(w, id)),
  skill: (w, [id, name]) => skillBlocked(w.world, own(w, id), str(name), w.no),
  trainers: (w, [id]) => trainerCards(w.world, ownOrColt(w, id)),
  /** 今週出る馬か自分の馬の、くわしい形。評価と様子は自分の馬だけに付く */
  horse: (w, [id]) => {
    const key = str(id), h = Object.hasOwn(w.world.horses, key) ? w.world.horses[key] : undefined;
    return h ? horseView(w.world, h, false, w.no) : none();
  },
  /** 終わったレースの結果。どの馬の、いつの走りか */
  kekka: (w, [id, year, week, name]) => {
    const key = str(id);
    return Object.hasOwn(w.world.horses, key) ? kekkaOf(w.world, key, { year: int(year, 1900, 9999), week: int(week, 1, 53), name: str(name) }) : none();
  },
  stallions: w => { me(w); return stallions(w.world); },
  mares: w => { me(w); return mares(w.world); },
  /** 1頭の牝馬と、今年つけられる種牡馬ぜんぶの配合 */
  haigo: (w, [dam]) => {
    me(w);
    const book = foalBook(w.world), studs = stallions(w.world, book), d = str(dam), o = w.world.owners[w.no]!;
    if (!(o.mares.includes(d) || o.ranchMares?.some(h => h.id === d) || mares(w.world, book).some(x => x.id === d))) return none();
    return Object.fromEntries(studs.map(s => [s.id, haigoView(w.world, s.id, d, book, studs)]));
  },
  /** 血統表と、子の成績。名前と血統は公になっている物。入厩を待つ馬は、自分の馬だけ */
  ketto: (w, [id]) => {
    me(w);
    const key = str(id);
    if (w.world.owners.some((o, i) => i !== w.no && o.colts?.some(c => c.horse.id === key))) return none();
    return kettoView(w.world, key) ?? none();
  },
  ko: (w, [id]) => { me(w); return koView(w.world, str(id), w.no); },
  seiha: (w, [level]) => seiha(w.world, me(w), int(level, 1, 3) as 1 | 2 | 3),
  dendo: w => { const book = foalBook(w.world); return dendoList(w.world, me(w)).map(h => ({ ...dendoView(w.world, h, book.of(h.id)), coat: coatOf(h), earnings: h.earnings, ...(h.title && { title: h.title }) })); },
  /** 牧場の画面に書く、血統と子の記録 */
  boku: w => { me(w); return ranchKin(w.world, w.no); },
  yoso: (w, [year]) => yosoSeiseki(w.world, me(w), int(year, 1900, 9999)),
  year: (w, [year]) => { me(w); return yearRecord(w.world, int(year, 1900, 9999), w.no); },
  cm: (w, [id]) => cmOf(w.world, race(w, id), w.no),
  /** 見ている3連単の組の倍率。取消があることは伝えない */
  trifecta: (w, [id, combos]) => {
    const r = race(w, id), n = r.entries.length;
    if (w.world.phase !== "prep" || !r.odds || !Array.isArray(combos) || combos.length > 400) return none();
    const list = combos.map(c => (Array.isArray(c) && c.length === 3 && new Set(c).size === 3 ? c.map(i => int(i, 0, n - 1)) : none()));
    return trifectaOdds(r, w.world, list, false);
  },
  /** uma=出走馬の父・母・調教師 */
  tv: (w, [id]) => {
    if (!over(w.world)) return none();
    const r = race(w, id);
    return { ...w.tapes.get(w.world, r, w.no), uma: kin(w.world, r.entries.map(e => w.world.horses[e.horseId]!), 1) };
  },
};

export const askNames = Object.keys(ASKS);
export function ask(who: Who, name: string, args: Args): unknown {
  return Object.hasOwn(ASKS, name) ? ASKS[name]!(who, args) : none();
}
