// 持ち主。何人いてもよい。番号は owners の位置
import { CONFIG } from "../config";
import { conditionRaces } from "../core/calendar";
import type { Horse } from "../core/types";
import { FACILITIES, type Facility, type Owner, type World } from "./types";

/** この端末で遊ぶ人の番号 */
export const ME = 0;
export const ownerAt = (world: World, no = ME): Owner => world.owners[no]!;

export const newOwner = (id: string, name: string, silk: Owner["silk"]): Owner => ({
  id, name, silk, medals: CONFIG.medal.start, keep: {}, market: [], earned: 0, mares: [], skills: [],
  facilities: Object.fromEntries(FACILITIES.map(f => [f, 0])) as Record<Facility, number>, marks: {}, bets: {},
  ledger: { prize: [], bets: [], allowance: 0, topUp: 0, before: CONFIG.medal.start, after: CONFIG.medal.start },
});

/** 今使えるメダル。今週の賭け金は、締め切りで引くので残しておく */
export const free = (o: Owner): number => o.medals - Object.values(o.bets).flat().reduce((a, b) => a + b.amount, 0);
/** 入厩を待つ馬の数（配合の予定も含む） */
export const waiting = (o: Owner): number => (o.colts?.length ?? 0) + (o.plans?.length ?? 0);

export const mine = (world: World, owner: Owner): Horse[] => Object.values(world.horses).filter(h => h.ownerId === owner.id && !h.retired);
/** 準備を終えてよいか。最初の1頭を買うまで待つ。ただし、一番安い馬も買えないときは進める（手当が入らず止まるため） */
export const canClose = (world: World, o: Owner): boolean =>
  !!o.colts?.length || Object.values(world.horses).some(h => h.ownerId === o.id) || !o.market.some(x => x.price <= free(o));

/** 走らせられる頭数（1〜6）。受け取った賞金の合計で増え、減らない */
export const slotsOf = (owner: Owner): number => CONFIG.stable.slotMin + CONFIG.stable.slotAt.filter(x => owner.earned >= x).length;

/** 準備の時間の上限（秒）。愛馬が出る週は長い */
export function prepSec(world: World, no = ME): number {
  const own = mine(world, ownerAt(world, no)), conditions = conditionRaces();
  const runs = own.some(h => world.races.some(w => w.entries.some(e => e.horseId === h.id)) || (!world.answered.includes(h.id) && conditions.some(c => c.id === h.nextRace)));
  return runs ? CONFIG.popup.prepOwnSec : CONFIG.popup.prepSec;
}

/** 次の1頭が増えるまでの、あと何枚。もう増えないなら undefined */
export const slotNext = (owner: Owner): number | undefined => { const t = CONFIG.stable.slotAt.find(x => owner.earned < x); return t === undefined ? undefined : t - owner.earned; };
