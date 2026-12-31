// 異名256個。条件は画面に見える成績と血統だけで判定し、一度付いたら消えない
import type { Horse } from "../core/types";
import { IMYO, MEIBA, type Imyo } from "./data";
import { ATO, EN } from "./imyo/en";
import { HASHIRI } from "./imyo/hashiri";
import { KANMURI } from "./imyo/kanmuri";
import { contextOf, type Test } from "./imyo/kata";
import type { World } from "./types";

/** 条件の名前は imyo.json の名前（引退のあとの5個は別に持つ） */
export const CONDITIONS: Record<string, Test> = { ...KANMURI, ...HASHIRI, ...EN };
export { ATO };

const futatsuna = new Set(MEIBA.filter(m => m.futatsuna).map(m => m.id));
let byName: Map<string, Imyo> | undefined;
const find = (name: string) => (byName ??= new Map(IMYO.flatMap(x => [[x.name, x], ...(x.female.length > 1 ? [[x.female, x]] : [])] as [string, Imyo][]))).get(name);

/** めずらしさ 0〜3 */
export const rareOf = (name: string): number => find(name)?.rare ?? 0;

/** その馬が呼ばれる形。牝馬に付かない異名は undefined */
export function nameFor(x: Imyo, sex: Horse["sex"]): string | undefined {
  if (sex !== "female") return x.name;
  if (x.female === "=なし") return undefined;
  if (x.female === "=" || x.female === x.name) return x.name;
  return x.female || (x.name.includes("女王") ? x.name : x.name.replace(/王/g, "女王"));
}

/** いま条件を満たしている異名 */
export function earned(world: World | undefined, h: Horse, table: Record<string, Test> = CONDITIONS): string[] {
  const c = contextOf(h, world);
  return IMYO.flatMap(x => { const name = nameFor(x, h.sex); return name && table[x.name]?.(c) ? [name] : []; });
}

/** 新しく満たした異名を足す。愛馬の付ける異名は持ち主が選び、ほかはいちばんめずらしいものを付ける */
export function award(world: World | undefined, h: Horse): void {
  if (futatsuna.has(h.id) || !h.records.length) return;
  const got = earned(world, h).filter(n => !h.titles.includes(n));
  if (!got.length) return;
  h.titles = [...h.titles, ...got];
  if (h.kind === "player") return;
  h.title = h.titles.reduce((a, b) => (rareOf(b) > rareOf(a) ? b : a));
}

/** 引退したあとの5個。血統表、種牡馬、繁殖の画面だけで使う */
export const afterTitles = (world: World, h: Horse): string[] => earned(world, h, ATO);
