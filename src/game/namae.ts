// 架空馬の名前。6つの作り方（日本語・英語・外国の1語・遊び心・馬主の冠名・飾りの言葉）を混ぜる。材料は names.json（作り方は tools/namae.py）
import names from "../data/names.json";
import { MEIBA } from "./data";
import { pickIndex, seeded } from "./seed";
import type { World } from "./types";

const KATA = names.kata as { w: number; a: string[]; b?: string[] }[], NG = new Set(names.ng); // ng=実在の馬と同じになる組
const MALE = new Set(names.maleOnly), FEMALE = new Set(names.femaleOnly);
const one = (list: string[], r: () => number): string => list[Math.floor(r() * list.length)]!;

/** 新しい名前を1つ。9文字以内で、used（今いる馬と名馬）と重ならない */
export function newName(female: boolean, used: Set<string>, r: () => number): string {
  for (let k = 0; k < 5000; k++) {
    const x = KATA[pickIndex(KATA.map(p => p.w), r)]!, a = one(x.a, r), b = !x.b ? "" : female && a.length <= 5 && r() < 0.12 ? one(names.female, r) : one(x.b, r);
    const n = a + b, not = female ? MALE : FEMALE;
    if (n.length <= 9 && !not.has(a) && !not.has(b) && !NG.has(n) && !used.has(n)) return used.add(n), n;
  }
  throw new Error("馬名が足りない");
}

// ---- 前の作り方の名前（40×30の組み合わせで、似た名前ばかりだった）を、1回だけ付け替える
const HEAD = [...names.mukashi.head].sort((a, b) => b.length - a.length), TAIL = new Set(names.mukashi.tail);
const isOld = (n: string): boolean => HEAD.some(h => n.startsWith(h) && TAIL.has(n.slice(h.length)));
/** 世界の中の前の名前を、すべて新しい名前に替える（馬・戦績の相手・ニュースなど）。人が付けた名前と名馬は変えない */
export function renameAll(world: World): void {
  if (world.namae === 2) return;
  world.namae = 2;
  const all = Object.values(world.horses), keep = new Set([...MEIBA.map(m => m.name), ...all.filter(h => h.kind !== "fictional").map(h => h.name), ...world.owners.flatMap(o => [o.name, ...(o.colts ?? []).map(c => c.horse.name)])]);
  const used = new Set([...keep, ...all.map(h => h.name)]), r = seeded(world.seed, "namae"), sex = new Map(all.map(h => [h.name, h.sex === "female"])), to = new Map<string, string>();
  const swap = (s: string): string => s.replace(/[ァ-ヴー]{2,}/g, n => {
    if (keep.has(n) || !isOld(n)) return n;
    if (!to.has(n)) to.set(n, newName(sex.get(n) ?? false, used, r));
    return to.get(n)!;
  });
  const walk = (x: unknown): void => {
    if (!x || typeof x !== "object") return;
    for (const [k, v] of Object.entries(x)) { if (typeof v === "string") { const n = swap(v); if (n !== v) (x as Record<string, unknown>)[k] = n; } else walk(v); }
  };
  walk(world);
}
