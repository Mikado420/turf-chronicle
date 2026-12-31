// 血統表と、子の成績。画面に渡す形だけ（素質などの隠す値は入れない）
import type { Kin } from "../core/types";
import { MEIBA_BY_ID, katachiOf, koseiOf, lookupOf, yomi } from "./kettou";
import { foalBook, stallions } from "./hanshoku";
import { babaMark, mikomiOf, tokuiOf } from "./haigo";
import { ME } from "./owner";
import type { World } from "./types";

/** 血統表の1頭。fuda=得意な力と気性 */
export interface KettoNode { name: string; fuda: string[]; s?: KettoNode; d?: KettoNode }
/** 1頭の血統と、向く馬場・距離（分からなければ baba は無い） */
export interface KettoView extends KettoNode { baba?: { turf: string; dirt: string; min: number; max: number } }
/** 子の1頭。best=一番の勝ち */
export interface KoRow { name: string; sex: string; born: number; sire: string; starts: number; wins: number; best: string }
export interface KoView { total: number; stakes: number; g1: number; rows: KoRow[] }

/** まだ走っている馬の得意な力は、名前の横に出さない */
const known = (world: World, id: string): boolean => { const h = world.horses[id]; return !h || !!h.retired || h.ranchPrice !== undefined; };
const coltOf = (world: World, id: string) => { for (const o of world.owners) for (const c of o.colts ?? []) if (c.horse.id === id) return { k: c.horse as Kin, sire: c.sire }; };

/** up 代前までの血統。いない馬は undefined */
export function kettoView(world: World, id: string, up = 4): KettoView | undefined {
  const look = lookupOf(world), colt = coltOf(world, id);
  const node = (at: string | undefined, n: number): KettoNode | undefined => {
    const k = at ? look(at) ?? (at === id ? colt?.k : undefined) : undefined;
    if (!k) return undefined;
    const kosei = known(world, k.id) && !(colt && k.id === id) ? koseiOf(world, k.id) : undefined, s = n > 0 ? node(k.sireId, n - 1) : undefined, d = n > 0 ? node(k.damId, n - 1) : undefined;
    return { name: yomi(k.name), fuda: kosei ? [...tokuiOf(kosei.up), ...(kosei.rough ? ["気性"] : [])] : [], ...(s && { s }), ...(d && { d }) };
  };
  const top = node(id, up);
  if (!top) return undefined;
  if (!top.s && colt?.sire) top.s = { name: yomi(colt.sire), fuda: tokuiOf(koseiOf(world, `s:${colt.sire}`)?.up) };
  if (colt) { // 若駒は、血統から見た向き不向き（その馬の素質は使わない）
    const { up: power, ...baba } = mikomiOf(world, colt.k.sireId ?? `s:${colt.sire}`, colt.k.damId ?? "");
    return { ...top, fuda: power, baba };
  }
  const g = known(world, id) ? katachiOf(world, id) : undefined, r = (v: number) => Math.round(v / 100) * 100, best = g && Math.max(g.turf, g.dirt);
  return { ...top, ...(g && best && { baba: { turf: babaMark(g.turf / best), dirt: babaMark(g.dirt / best), min: r(g.min), max: r(g.max) } }) };
}

/** その父・母の、これまでの子。良く走った順に n 頭 */
export function koView(world: World, id: string, no = ME, n = 6): KoView {
  const book = foalBook(world), from = stallions(world, book).find(s => s.id === id)?.from, kids = book.of(id, from), look = lookupOf(world);
  const rows = kids.map(k => {
    const h = world.horses[k.id], m = MEIBA_BY_ID.get(k.id), run = (h?.records ?? []).filter(r => r.status !== "scratch" && r.status !== "exclude"), wins = run.filter(r => r.place === 1).length, sire = look(k.id)?.sireId;
    return { k, wins, row: { name: yomi(h?.name || m?.name || ""), sex: (h?.sex ?? m?.sex) === "female" ? "牝" : "牡", born: k.born, sire: yomi((sire && look(sire)?.name) || ""), starts: run.length, wins, best: k.g1 ? "GⅠ" : k.g ? "重賞" : wins ? `${wins}勝` : run.length ? "未勝利" : "未出走" } };
  }).filter(x => x.row.name && (x.row.starts || x.k.g || (world.horses[x.k.id]?.ownerId && world.horses[x.k.id]!.ranchPrice === undefined))) // まだ走っていない名馬の名前は出さない
    .sort((a, b) => b.k.g1 - a.k.g1 || b.k.g - a.k.g || b.wins - a.wins || b.k.born - a.k.born);
  // 自分の牧場で待っている若駒
  const waka = (world.owners[no]?.colts ?? []).filter(c => c.horse.damId === id || c.horse.sireId === id).map(({ horse: h, sire }) => {
    const age = world.year - h.birthYear;
    return { k: { g: 0, g1: 0 }, row: { name: h.name || (age ? `${age}歳` : "当歳"), sex: h.sex === "female" ? "牝" : "牡", born: h.birthYear, sire: yomi((h.sireId && look(h.sireId)?.name) || sire), starts: 0, wins: 0, best: "牧場" } };
  });
  return { total: rows.length + waka.length, stakes: kids.filter(k => k.g > 0).length, g1: kids.filter(k => k.g1 > 0).length, rows: [...rows, ...waka].slice(0, n).map(x => x.row) };
}
