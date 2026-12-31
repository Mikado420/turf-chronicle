// サーバーから届いた見せる形を、画面が読む World の形に並べ直す（影の World）。隠す値は届かないので入っていない。
// 計算が要る物は miru.ts が、届いた部分かサーバーへの問い合わせから返す。ここで作った World を game の計算に渡さない
import type { KinView } from "../../server/kin";
import type { FoalNote, Notice, PlayLog, Watch, World } from "../game/types";
import type { HorseView } from "../game/types";
import type { RaceView } from "../game/view";
import { CONFIG } from "../config";
import type { Parts, Tsushin } from "./tsushin";

type Horse = World["horses"][string];
/** 端末だけが持つ、今週の選択と、聞いて届いた物 */
export interface Soba { watch: Record<string, Watch>; trifecta: Record<string, Record<string, number>>; boku?: { kin: Record<string, KinView>; foals: Record<string, FoalNote[]> }; uma?: Record<string, KinView> }
/** 影の World の元 */
export interface Moto { parts: Parts; views: RaceView[]; horses: Map<string, HorseView>; soba: Soba; no: number; cmLeft: string[] }

const MOTO = new WeakMap<World, Moto>();
/** 影の World なら、その元。端末の中だけの World なら undefined */
export const motoOf = (world: World): Moto | undefined => MOTO.get(world);

const SEX = { 牡: "male", 牝: "female", セン: "gelding" } as unknown as Record<string, Horse["sex"]>;
const other = (no: number): string => `p${no}`; // ほかの馬主の番号は届かないので、仮の番号を付ける

/** 今までの年と、前の週までの記録（年の一覧と、表彰を見せる時期を決めるのに使う） */
function logs(year: number, week: number, owner: string): PlayLog[] {
  const last = week > 1 ? { year, week: week - 1 } : { year: year - 1, week: 52 }, out: PlayLog[] = [];
  for (let y: number = CONFIG.koyomi.first; y <= last.year; y++) out.push({ owner, year: y, week: y === last.year ? last.week : 52, sec: {}, bet: 0, points: 0, watch: {}, answered: false });
  return out;
}

/** 影の World。まだ部分がそろっていなければ null */
export function kage(line: Pick<Tsushin, "parts" | "acts" | "no">, soba: Soba): World | null {
  const { parts, acts } = line, s = parts.state, no = line.no ?? -1;
  if (!s || !parts.week) return null;
  const late = s.phase === "race" || s.phase === "result", me = parts.me, myId = me?.id ?? "me";
  if (s.races && s.races.some((r, i) => r.id !== parts.week![i]?.race.id)) return null; // 投票の途中でつないだ。出走馬は走ってから届く
  const marks = { ...me?.marks }, bets = { ...me?.bets };
  let cmLeft = me?.cmLeft ?? [], seen = me?.recordSeen;
  for (const { action: a } of acts) { // 返事を待っている操作を、先に重ねて見せる
    if (a.type === "mark") marks[a.raceId] = { ...marks[a.raceId], [a.n]: a.mark };
    if (a.type === "bet") bets[a.raceId] = a.bets;
    if (a.type === "cmSeen") cmLeft = cmLeft.filter(x => x !== a.raceId);
    if (a.type === "recordSeen") seen = s.week > 1 ? s.year : s.year - 1;
  }
  const views: RaceView[] = parts.week.map(v => {
    const table = v.table && { ...v.table, trifecta: { ...soba.trifecta[v.race.id], ...v.table.trifecta } };
    return { ...v, watch: (s.phase === "vote" && soba.watch[v.race.id]) || (s.races?.find(r => r.id === v.race.id)?.watch as Watch | undefined) || v.watch, ...(table && { table }), entries: v.entries.map((e, i) => ({ ...e, mark: marks[v.race.id]?.[i] ?? "" })) };
  });

  // 馬。見える項目だけ。自分の馬のくわしい形を先に取る
  const seenHorses = new Map<string, HorseView>(), horses: Record<string, Horse> = {};
  const put = (id: string, h: Partial<Horse>) => { horses[id] = { ...horses[id], id, ...h } as Horse; };
  const ownerId = (at?: number) => (at === undefined ? undefined : at === no ? myId : other(at));
  const kin = (k: KinView) => { const { owner, ...rest } = k; put(k.id, { ...rest, retired: true, ownerId: ownerId(owner) } as Partial<Horse>); };
  for (const k of Object.values(soba.boku?.kin ?? {})) kin(k);
  for (const k of Object.values(soba.uma ?? {})) kin(k);
  const view = (h: HorseView, mine: boolean) => {
    seenHorses.set(h.id, h);
    put(h.id, { name: h.name, retired: false, sex: horses[h.id]?.sex ?? SEX[h.sex] ?? "male", birthYear: s.year - h.age, records: h.records, earnings: h.earnings, ...(h.title && { title: h.title }), ...(mine && { ownerId: myId }) } as Partial<Horse>);
  };
  for (const v of views) for (const e of v.entries) view(e.horse, e.horse.mine);
  for (const h of parts.stable ?? []) view(h, true);
  for (const m of parts.farm?.mares ?? []) put(m.id, { name: m.name, birthYear: s.year - m.age, retired: true, records: horses[m.id]?.records ?? [] } as Partial<Horse>);
  for (const n of [...(parts.notices ?? []), ...(parts.condition ?? [])]) if (n.horseId && !horses[n.horseId]) put(n.horseId, { name: n.horse, records: [] });

  const colts = (parts.farm?.waiting ?? []).map(c => ({ horse: { id: c.id, name: c.name, birthYear: s.year - c.age, damId: soba.boku?.kin[c.id]?.damId, sireId: soba.boku?.kin[c.id]?.sireId }, price: c.price, sire: c.sire, year: c.year }));
  const mine = me && {
    id: me.id, name: me.name, silk: me.silk, medals: me.medals, keep: me.keep, earned: me.earned, skills: me.skills, facilities: me.facilities, marks, bets, cm: [], rosen: me.rosen,
    tei: me.tei, kaiYear: me.kaiYear, ...(me.moshi && { moshi: { name: me.moshi } }), market: (parts.market?.offers ?? []).map(o => ({ horse: { id: o.id, birthYear: s.year - o.age }, price: o.price, comment: o.opinion, sire: o.sire })),
    colts, plans: parts.farm?.plans ?? [], mares: (parts.farm?.mares ?? []).map(m => m.id), ranchMares: (parts.farm?.ranchMares ?? []).map(m => ({ id: m.id, name: m.name })), ...(parts.ledger && { ledger: parts.ledger }),
  };
  const people = s.owners.map((o, at) => {
    const f = parts.friends?.find(x => x.no === at);
    return { id: ownerId(at), name: o.name, silk: o.silk, medals: 0, keep: {}, earned: 0, skills: [], mares: [], market: [], facilities: {}, bets: {},
      marks: Object.fromEntries(Object.entries(f?.best ?? {}).map(([race, i]) => [race, { [i]: "◎" }])), ledger: { prize: [], bets: f ? [{ raceId: "", settled: [{ bet: { type: "win", horses: [], amount: 0 }, refund: false, pay: f.sum, odds: 0 }] }] : [], allowance: 0, topUp: 0, before: 0, after: 0 } };
  });
  const world = {
    version: 2, seed: 0, year: s.year, week: s.week, phase: s.phase === "close" ? "prep" : s.phase, horses, owners: mine ? [mine, ...people.filter((_, at) => at !== no)] : [], // 登録していない人には、自分がいない
    races: views.map((v, i) => {
      const w = parts.week![i]!, told = s.scratched?.[v.race.id];
      return { race: v.race, going: v.going, entries: v.entries.map(e => ({ horseId: e.horse.id, weight: e.weight })), watch: v.watch, scratched: late ? w.scratched ?? [] : told ?? [], scratchAt: 1e9, excluded: late ? w.excluded ?? [] : [], ...(v.table && { odds: v.table }), ...(late && w.result && { result: w.result, input: {} }) };
    }),
    answered: [], bias: {}, log: logs(s.year, s.week, myId), condition: parts.condition ?? [], notices: (parts.notices ?? []).map(({ horse: _, ...n }) => n as Notice),
    news: parts.news?.issues ?? [], newsTop: parts.news?.top ?? [], awards: parts.awards ?? [], ...(seen !== undefined && { seenRecord: seen }),
    ...(parts.seri && { seri: { year: s.year, at: parts.seri.at, lots: parts.seri.lots.map(l => ({ horse: { id: l.id ?? "" }, ...(l.own && { consignor: myId }) })) } }),
  } as unknown as World;
  MOTO.set(world, { parts, views, horses: seenHorses, soba, no, cmLeft });
  return world;
}
