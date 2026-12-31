// 名実況の言葉が、この世界の戦績と合っているかを確かめる。合わなければ言い換え、それもなければ言わない（条件の書き方は src/data/README.md）
import { MEIJIKKYO, needsOf, type Jo, type Meijikkyo } from "./bond";
import { coatOf } from "./keiro";
import { calendarOf } from "./koyomi";
import { happened } from "./saigen";
import type { Horse, RunRecord } from "../core/types";
import type { WeekRace, World } from "./types";

const SANKAN = { 三冠: ["皐月賞", "日本ダービー", "菊花賞"], 牝三冠: ["桜花賞", "オークス", "秋華賞"] } as const, MAE = 2; // MAE=ゲームより前の三冠馬の数（セントライトとシンザン）
/** 史実の戦績は「天皇賞(春)」と半角のかっこで入っている */
const na = (r: RunRecord) => r.name.replace("(", "（").replace(")", "）");
const ran = (r: RunRecord) => r.status !== "scratch" && r.status !== "exclude", g1 = (r: RunRecord) => /^(G|Jpn)1$/.test(r.grade);
const list = (x?: Jo): string[] => [x ?? []].flat();
/** ほかの馬の勝ちで、あとから要る物（"皐月賞@m46"） */
const WANT = new Set(Object.values(MEIJIKKYO).flat().flatMap(x => [...list(x.jo), ...(x.kae ?? []).flatMap(k => list(k.jo))]).filter(j => /^(勝|無敗):.*@/.test(j)));

/** 引退した馬は年の終わりに消えるので、言葉の条件に要る事実だけを残す（world.oboe）。年を替える前に呼ぶ */
export function oboeru(world: World): void {
  const out = new Set(calendarOf(world.year).lap === calendarOf(world.year - 1).lap ? world.oboe : []); // 次の周では、同じ名馬がまた生まれる
  for (const h of Object.values(world.horses)) for (const f of factsOf(h)) out.add(f);
  world.oboe = [...out];
}
function factsOf(h: Horse): string[] {
  const A = h.records.filter(ran), won = A.filter(r => r.place === 1), out: string[] = [];
  for (const r of won) {
    if (WANT.has(`勝:${na(r)}@${h.id}`)) out.push(`勝:${na(r)}@${h.id}`);
    if (WANT.has(`無敗:${na(r)}@${h.id}`) && A.slice(0, A.indexOf(r)).every(x => x.place === 1)) out.push(`無敗:${na(r)}@${h.id}`);
    if (won.some(x => na(x) === na(r) && x.year === r.year - 1) && g1(r)) out.push(`連覇=${na(r)}|${h.id}|${r.year}`);
    if (r.name === "日本ダービー" && h.sex === "female") out.push(`牝|${h.id}|${r.year}`);
    if (r.name === "日本ダービー" && coatOf(h) === "芦毛") out.push(`芦毛|${h.id}|${r.year}`);
  }
  for (const [key, set] of Object.entries(SANKAN)) { const hit = set.map(n => won.find(r => r.name === n)); if (hit.every(r => r)) out.push(`${key}|${h.id}|${hit[2]!.year}`); }
  return out;
}

export interface Toki { year: number; week: number; /** このレース。前のレースの言葉（CM）では渡さない */ w?: WeekRace }
/** 言ってよい言葉。何も言えなければ undefined */
export function tashikame(world: World, x: Meijikkyo, at: Toki): string | undefined {
  const before = (r: RunRecord) => ran(r) && (r.year < at.year || (r.year === at.year && r.week < at.week)), past = (id: string) => (world.horses[id]?.records ?? []).filter(before);
  const A = past(x.h), last = A.at(-1), big = A.filter(r => r.place === 1 && g1(r)).length;
  const horse = world.horses[x.h];
  if (!horse) return;
  /** その馬より前に、同じことをした馬の数 */
  const before2 = (head: string): number => {
    const ids = new Set<string>(), add = (f: string) => { const [k, id, year] = f.split("|"); if (k === head && id !== x.h && Number(year) < at.year) ids.add(id!); };
    (world.oboe ?? []).forEach(add); for (const h of Object.values(world.horses)) if (h.id !== x.h && h.records.some(r => r.place === 1 && g1(r))) factsOf(h).forEach(add);
    if (head === "三冠") for (const a of world.awards ?? []) if (a.horse && a.year < at.year && a.horse.id !== x.h && SANKAN.三冠.every(n => a.horse!.g1.includes(n))) ids.add(a.horse.id);
    return ids.size;
  };
  const placeOf = (id: string): number | null | undefined => { const i = at.w?.entries.findIndex(e => e.horseId === id) ?? -1; return i < 0 || at.w!.scratched.includes(i) || at.w!.excluded.includes(i) ? undefined : at.w!.result?.place[i] ?? null; };
  const ok = (j: string): boolean => {
    const [all, key, name = "", id] = /^([^:@]+)(?::([^@]*))?(?:@(.*))?$/.exec(j) ?? [], R = id ? past(id) : A, of = (n: string) => R.filter(r => na(r) === n);
    if (!all) return false;
    switch (key) {
      case "無敗": return name ? !!world.oboe?.includes(j) || R.some((r, k) => na(r) === name && R.slice(0, k + 1).every(q => q.place === 1)) : R.length > 0 && R.every(r => r.place === 1);
      case "勝": return of(name).some(r => r.place === 1) || !!id && !!world.oboe?.includes(j);
      case "未勝": return !of(name).some(r => r.place === 1);
      case "負": return of(name).length > 0 && of(name).every(r => r.place !== 1);
      case "年勝": return of(name).some(r => r.place === 1 && r.year === at.year);
      case "昨勝": return of(name).some(r => r.place === 1 && r.year === at.year - 1);
      case "昨着": case "着": { const [n, p] = name.split("="); return of(n!).some(r => r.place === Number(p) && (key === "着" || r.year === at.year - 1)); }
      case "昨負": return of(name).some(r => r.place !== 1 && r.year === at.year - 1);
      case "前勝": return last?.place === 1 && (!name || na(last) === name);
      case "前負": return !!last && last.place !== 1;
      case "前着": return last?.place === Number(name);
      case "前間": { const n = last ? (at.year - last.year) * 52 + at.week - last.week : 0, [lo, hi] = name.split("-").map(Number); return !!last && n >= lo! && n <= (hi || Infinity); }
      case "前レコード": return !!last?.record;
      case "走": return A.length + 1 === Number(name);
      case "G1": return big === Number(name);
      case "G1馬": return big > 0;
      case "芝G1": return A.some(r => r.place === 1 && g1(r) && r.surface === "turf");
      case "初": return before2(name) === 0; // そのことをした馬が、ほかにまだいない
      case "未下": return !A.some(r => r.place !== null && past(id!).some(q => q.year === r.year && q.week === r.week && q.name === r.name && (q.place ?? 99) > r.place!));
      // ここから下は、このレースの中のこと。CMは史実どおりに終わったレースだけなので、確かめなくてよい
      case "出": return !at.w || placeOf(id!) !== undefined;
      case "下": { const p = placeOf(id!), q = placeOf(x.h); return !at.w || (p !== undefined && !!q && q < (p ?? 99)); }
      case "内": { const p = placeOf(id!); return !at.w || (!!p && p <= Number(name)); }
    }
    throw new Error(`知らない条件: ${j}`);
  };
  const hit = [{ s: x.s, jo: x.jo, need: needsOf(x) }, ...(x.kae ?? []).map(k => ({ ...k, need: [] as string[] }))].find(k => k.need.every(n => happened(world, n)) && list(k.jo).every(ok));
  return hit?.s.replace(/<(戦|勝|冠|頭)>/g, (_, k: string) => String(k === "戦" ? A.length + 1 : k === "勝" ? A.filter(r => r.place === 1).length + 1 : k === "冠" ? big + 1 : MAE + before2("三冠") + 1));
}
