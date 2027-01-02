// 画面が使う計算の窓口。端末の中だけのときは game の計算をそのまま呼び、サーバーにつないだときは、届いた見せる形か、聞いて届いた物を返す。
// 名前と引数は game と同じ。聞いた物が届くまでは、空か、前に届いた物を見せ、届いたら画面を描き直す
import * as aibaView from "../game/aiba-view";
import * as baken from "../game/baken";
import * as gamen from "../game/bokujo-gamen";
import * as bokujo from "../game/bokujo-view";
import type { Cue } from "../game/captions";
import * as cm from "../game/cm";
import * as haigo from "../game/haigo";
import * as hyo from "../game/kettohyo";
import * as hanshoku from "../game/hanshoku";
import { soraKeiro } from "../game/data";
import { coatOf as keiro } from "../game/keiro";
import * as kekka from "../game/kekka";
import * as kiroku from "../game/kiroku";
import * as nisshi from "../game/nisshi";
import * as owner from "../game/owner";
import { yearRecord as record } from "../game/record";
import type { Replay } from "../game/replay";
import * as stable from "../game/stable";
import type { HorseView, WeekRace, World } from "../game/types";
import * as view from "../game/view";
import * as shutsubaHyo from "../game/shutsuba";
import * as yotei from "../game/yotei";
import { motoOf, type Soba } from "./kage";

export type { Rider } from "../game/aiba-view";
export type { TrainerView, YoungView } from "../game/bokujo-gamen";
export type { HaigoView } from "../game/haigo";
export type { KettoNode, KettoView, KoView } from "../game/kettohyo";
export type { Mare, Stallion } from "../game/hanshoku";
export type { Pick } from "../game/stable";
export type { RaceView } from "../game/view";
export type { Shutsuba, ShutsubaUma } from "../game/shutsuba";
export type { Au, Kumi, RosenView, Shitagaki, YoteiKun, YoteiRow, YoteiView } from "../game/yotei";

type Horse = World["horses"][string];

// ---- 聞く
interface Memo { v?: unknown; got: boolean; old: boolean; keep: boolean }
const BOKU = JSON.stringify(["boku"]);
let memo = new Map<string, Memo>();
let asker: { ask(name: string, ...args: unknown[]): Promise<unknown>; changed(): void } | undefined;
/** 聞く相手を決める（store が1度だけ呼ぶ） */
export const kikuAite = (a: typeof asker): void => { asker = a; };
/** 週や段階が変わったら忘れ、同じ週で何かが変わったら聞き直す（見せるのは、届くまで前の物）。boku=牧場の馬が変わった */
export function furuku(how: "all" | "boku" | "some"): void {
  if (how === "all") memo = new Map();
  else for (const [key, m] of memo) m.old = !m.keep || (how === "boku" && key === BOKU);
}
/** 聞いて届いた物。まだなら undefined。keep=同じ週の間は聞き直さない */
export function kiku<T>(name: string, args: unknown[] = [], keep = false): T | undefined {
  const key = JSON.stringify([name, ...args]), m = memo.get(key) ?? { got: false, old: true, keep }, now = memo;
  if (m.old && asker) {
    m.old = false; now.set(key, m);
    const done = (v: unknown, ok: boolean) => { if (now !== memo) return; if (ok) m.v = v; m.got = true; asker?.changed(); };
    asker.ask(name, ...args).then(v => done(v, true), () => done(undefined, false));
  }
  return m.v as T | undefined;
}
const answered = (name: string, args: unknown[]): boolean => memo.get(JSON.stringify([name, ...args]))?.got ?? false;

/** 牧場の血統と、中継の出走馬の血統（影の World を作るときに入れる） */
export const kikuBoku = () => kiku<NonNullable<Soba["boku"]>>("boku", [], true);
export const kikuUma = (races: string[]): Soba["uma"] => Object.assign({}, ...races.map(id => (memo.get(JSON.stringify(["tv", id]))?.v as { uma?: Soba["uma"] } | undefined)?.uma ?? {})) as Soba["uma"];

// ---- 今週
export const weekView = (w: World): view.RaceView[] => motoOf(w)?.views ?? view.weekView(w);
export const oddsNow = (w: World, r: WeekRace) => (motoOf(w) ? r.odds : baken.oddsNow(w, r)); // サーバーの表は、全員の買い目を足し終えている
export const stableView = (w: World) => { const m = motoOf(w); return m ? m.parts.stable ?? [] : view.stableView(w); };
export const horseView = (w: World, h: Horse, full = false, no = 0) => motoOf(w)?.horses.get(h.id) ?? view.horseView(w, h, full, no);
/** もう使われている勝負服（登録の前は、影の World に馬主がいないので、届いた一覧を見る） */
export const usedSilks = (w: World) => (motoOf(w)?.parts.state?.owners ?? w.owners).map(o => o.silk);
export const canClose = (w: World, o: World["owners"][number]) => { const m = motoOf(w); return m ? m.parts.me?.canClose ?? false : owner.canClose(w, o); };
export const prepSec = (w: World) => motoOf(w)?.parts.me?.prepSec ?? owner.prepSec(w);
export const waiting = (w: World) => motoOf(w)?.parts.me?.waiting ?? stable.waiting(w);
export const needsAnswer = (w: World, id: string) => { const m = motoOf(w); return m ? m.parts.me?.needs.includes(id) ?? false : stable.needsAnswer(w, id); };
export const cmLeft = (w: World): WeekRace[] => { const m = motoOf(w); return m ? (w.phase === "prep" ? w.races.filter(r => m.cmLeft.includes(r.race.id)) : []) : cm.cmLeft(w); };
/** CM の中身。まだ届いていなければ undefined、作れなければ null */
export const cmOf = (w: World, r: WeekRace): cm.Cm | null | undefined => {
  if (!motoOf(w)) return cm.cmOf(w, r);
  const v = kiku<cm.Cm>("cm", [r.race.id], true);
  return v ?? (answered("cm", [r.race.id]) ? null : undefined);
};
/** サーバーで作った中継。端末で作るときは "own"、まだ届いていなければ undefined */
export interface Tape { replay: Replay | null; cues: Cue[] }
export const tapeOf = (w: World, r: WeekRace): Tape | "own" | undefined => {
  if (!motoOf(w)) return "own";
  const v = kiku<Tape>("tv", [r.race.id], true);
  return v ?? (answered("tv", [r.race.id]) ? { replay: null, cues: [] } : undefined);
};

/** 終わったレースの結果。まだ届いていなければ undefined、無ければ null */
export const kekkaOf = (w: World, id: string, r: { year: number; week: number; name: string }): kekka.KekkaView | null | undefined => {
  if (!motoOf(w)) return kekka.kekkaOf(w, id, r);
  const args = [id, r.year, r.week, r.name], v = kiku<kekka.KekkaView | null>("kekka", args, true);
  return v ?? (answered("kekka", args) ? null : undefined);
};

// ---- 愛馬
export const planned = (w: World, id: string) => (motoOf(w) ? kiku<stable.Plan | null>("planned", [id]) ?? null : stable.planned(w, id));
export const nextRows = (w: World, id: string) => (motoOf(w) ? kiku<stable.Plan[]>("nextRows", [id]) ?? [] : stable.nextRows(w, id));
export const picks = (w: World, id: string) => (motoOf(w) ? kiku<stable.Pick[]>("picks", [id]) ?? [] : stable.picks(w, id));
/** 組みかけの予定（d）の見通し。届いていなければ undefined */
export const yoteiView = (w: World, id: string, d: yotei.Shitagaki = {}): yotei.YoteiView | undefined => (motoOf(w) ? kiku<yotei.YoteiView>("yotei", [id, d]) : yotei.yoteiView(w, id, d));
export const rosenView = (w: World, id: string): yotei.RosenView[] => (motoOf(w) ? kiku<yotei.RosenView[]>("rosen", [id]) ?? [] : yotei.rosenView(w, id));
export const omakase = (w: World, id: string): ReturnType<typeof yotei.omakase> | undefined => (motoOf(w) ? kiku<ReturnType<typeof yotei.omakase>>("omakase", [id]) : yotei.omakase(w, id));
/** 先のレースの出走予定馬。届いていなければ undefined */
export const shutsuba = (w: World, raceId: string, ahead: number): shutsubaHyo.Shutsuba | undefined => (motoOf(w) ? kiku<shutsubaHyo.Shutsuba>("shutsuba", [raceId, ahead]) : shutsubaHyo.shutsuba(w, raceId, ahead, 0));
/** どの馬でも、公になっている形（戦績つき） */
export const umaView = (w: World, id: string): HorseView | undefined => (motoOf(w) ? kiku<HorseView>("horse", [id]) : w.horses[id] && view.horseView(w, w.horses[id]!));
export const outlook = (w: World, id: string) => (motoOf(w) ? kiku<string>("outlook", [id]) ?? "" : stable.outlook(w, id));
export const riders = (w: World, id: string, next?: string) => (motoOf(w) ? kiku<ReturnType<typeof aibaView.riders>>("riders", [id, next ?? ""]) ?? undefined : aibaView.riders(w, id, next));
export const searchRiders = (w: World, id: string, next: string | undefined, name: string, good: string) =>
  (motoOf(w) ? kiku<ReturnType<typeof aibaView.searchRiders>>("searchRiders", [id, next ?? "", name, good]) ?? [] : aibaView.searchRiders(w, id, next, name, good));
export const riderGoods = (w: World) => (motoOf(w) ? kiku<string[]>("riderGoods") ?? [] : aibaView.riderGoods(w));
export const skillBlocked = (w: World, id: string, name: string) => (motoOf(w) ? kiku<string>("skill", [id, name]) ?? "確かめています" : aibaView.skillBlocked(w, id, name));
export const titlesOf = (w: World, id: string): ReturnType<typeof aibaView.titlesOf> => (motoOf(w) ? kiku<ReturnType<typeof aibaView.titlesOf>>("titles", [id]) ?? { rows: [], total: 0 } : aibaView.titlesOf(w, id));

// ---- 牧場
export const coltView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.colts ?? [] : bokujo.coltView(w); };
export const mareView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.mares ?? [] : bokujo.mareView(w); };
export const ranchMareView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.ranchMares ?? [] : bokujo.ranchMareView(w); };
export const seriView = (w: World) => { const m = motoOf(w); return m ? m.parts.seri ?? undefined : bokujo.seriView(w); };
export const waitingView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.waiting ?? [] : gamen.waitingView(w); };
export const atoView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.ato ?? [] : nisshi.atoView(w); };
export const kabeView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.kabe ?? [] : nisshi.kabeView(w); };
export const offerView = (w: World) => { const m = motoOf(w); return m ? m.parts.market?.offers ?? [] : gamen.offerView(w); };
export const shijitsuView = (w: World) => { const m = motoOf(w); return m ? m.parts.market?.shijitsu ?? [] : gamen.shijitsuView(w); };
export const retiredView = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.retired ?? [] : gamen.retiredView(w); };
export const trainerChoice = (w: World) => { const m = motoOf(w); return m ? m.parts.farm?.trainers ?? [] : gamen.trainerChoice(w); };
export const trainerCards = (w: World, id: string) => (motoOf(w) ? kiku<ReturnType<typeof gamen.trainerCards>>("trainers", [id]) ?? { current: "", rec: [], all: [] } : gamen.trainerCards(w, id));
export const coatOf = (w: World, id: string): string => { const m = motoOf(w); return m ? m.horses.get(id)?.coatName ?? m.soba.boku?.kin[id]?.coat ?? soraKeiro(id) : gamen.coatOf(w, id); };
export const foalBook = (w: World): hanshoku.FoalBook => { const m = motoOf(w); return m ? { of: id => m.soba.boku?.foals[id] ?? [], self: () => undefined, all: [] } : hanshoku.foalBook(w); };
export const stallions = (w: World, book?: hanshoku.FoalBook) => (motoOf(w) ? kiku<hanshoku.Stallion[]>("stallions") ?? [] : hanshoku.stallions(w, book));
export const mares = (w: World, book?: hanshoku.FoalBook) => (motoOf(w) ? kiku<hanshoku.Mare[]>("mares") ?? [] : hanshoku.mares(w, book));
/** 配合の見立て。届いていなければ undefined */
export const haigoView = (w: World, sire: string, dam: string, book?: hanshoku.FoalBook, studs?: hanshoku.Stallion[]): haigo.HaigoView | undefined =>
  (motoOf(w) ? kiku<Record<string, haigo.HaigoView>>("haigo", [dam])?.[sire] : haigo.haigoView(w, sire, dam, book, studs));

/** 血統表と、子の成績。届いていなければ undefined */
export const kettoView = (w: World, id: string): hyo.KettoView | undefined => (motoOf(w) ? kiku<hyo.KettoView>("ketto", [id], true) : hyo.kettoView(w, id));
export const koView = (w: World, id: string): hyo.KoView | undefined => (motoOf(w) ? kiku<hyo.KoView>("ko", [id]) : hyo.koView(w, id));

// ---- 記録
type Dendo = kiroku.DendoView & { coat: string; earnings: number; title?: string };
const dendo = () => kiku<Dendo[]>("dendo") ?? [];
export const dendoList = (w: World, id: string): Pick4<Horse>[] => (motoOf(w) ? dendo().map(d => ({ id: d.id, name: d.name, earnings: d.earnings, ...(d.title && { title: d.title }) })) : kiroku.dendoList(w, id));
type Pick4<T extends Horse> = { [K in "id" | "name" | "earnings"]: T[K] } & { title?: string };
export const dendoView = (w: World, h: { id: string }): kiroku.DendoView => (motoOf(w) ? dendo().find(d => d.id === h.id)! : kiroku.dendoView(w, h as Horse, hanshoku.foalBook(w).of(h.id)));
/** 殿堂の馬の毛色 */
export const dendoCoat = (w: World, h: { id: string }): string => (motoOf(w) ? dendo().find(d => d.id === h.id)?.coat ?? "鹿毛" : keiro(h as Horse));
export const seiha = (w: World, id: string, level: 1 | 2 | 3) => (motoOf(w) ? kiku<kiroku.SeihaRace[]>("seiha", [level]) ?? [] : kiroku.seiha(w, id, level));
export const yosoSeiseki = (w: World, id: string, year: number): kiroku.YosoSeiseki => (motoOf(w) ? kiku<kiroku.YosoSeiseki>("yoso", [year]) ?? { returnRate: null, hitRate: null, races: 0, friends: [], top: [] } : kiroku.yosoSeiseki(w, id, year));
/** その年の的中率 */
export const hitRate = (w: World, year: number): number | null => (motoOf(w) ? kiku<ReturnType<typeof record>>("year", [year])?.hitRate ?? null : record(w, year).hitRate);

/** 厩舎の頭数。名前の付いた入厩前の馬も枠を使う。ato=次の1頭が増えるまでの賞金（もう増えないなら undefined） */
export function kyusha(w: World): { now: number; max: number; full: boolean; ato?: number } {
  const me = owner.ownerAt(w), now = stableView(w).length + coltView(w).filter(c => c.name).length, max = owner.slotsOf(me);
  return { now, max, full: now >= max, ato: owner.slotNext(me) };
}
