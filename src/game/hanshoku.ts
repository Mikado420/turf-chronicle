// 種牡馬と繁殖牝馬：使える年、種付け料と借り賃、子出し、抽選、愛馬の繁殖期間（kimari 4）
import { CONFIG } from "../config";
import { healthStep } from "../core/ikusei";
import type { Horse } from "../core/types";
import { HINBA, kinOf, MEIBA, SHUBOBA, type Hinba, type Meiba, type Shuboba } from "./data";
import { count, g1Count, gr } from "./imyo/kata";
import { koseiOf, lookupOf, MEIBA_BY_ID, yomi } from "./kettou";
import { calendarOf } from "./koyomi";
import { pickIndex, seeded } from "./seed";
import type { FoalNote, Iru, World } from "./types";

/** 史実の幼駒の段（0〜6）。値段と蹄鉄が決まる */
export const komaDan = (level: number): number => CONFIG.satei.koma.filter(x => level >= x).length;
/** 牝馬の査定の段。0銅 1銀 2金 3虹 */
export const danOf = (level: number): number => CONFIG.satei.dan.filter(x => level >= x).length;

const H = CONFIG.haigo, B = H.breed, LAP = CONFIG.koyomi.lap;
export const damId = (h: Hinba): string => h.id ?? `d:${h.name}`;
const HINBA_BY_ID = new Map(HINBA.map(h => [damId(h), h]));
export const hinbaOf = (id: string): Hinba | undefined => HINBA_BY_ID.get(id);
const MALES = new Map(MEIBA.filter(m => m.sex === "male").map(m => [m.name, m.id]));
const studId = (s: Shuboba): string => MALES.get(s.name) ?? `s:${s.name}`;
const FIXED = new Map<string, Shuboba>([...SHUBOBA.kaigai, ...SHUBOBA.nihon].map(s => [studId(s), s]));

// ---- 子の成績
/** 史実の子：親の id → 子。foals=1 はGⅠ馬 */
const CHILDREN = new Map<string, Map<Meiba, boolean>>();
const child = (parent: string | undefined, m: Meiba, g1: boolean) => { if (parent) CHILDREN.set(parent, (CHILDREN.get(parent) ?? new Map<Meiba, boolean>()).set(m, g1)); };
for (const m of MEIBA) { const k = kinOf(m.id); child(k?.sireId, m, m.g1eq > 0); child(k?.damId, m, m.g1eq > 0); }
{
  const byName = new Map(MEIBA.map(m => [m.name, m]));
  for (const h of HINBA) for (const [name, g1] of Object.entries(h.foals ?? {})) {
    const m = byName.get(name);
    if (m && m.id !== h.id && (!h.born || h.born < m.born)) child(damId(h), m, g1 === 1);
  }
}
const LINKED = new Set<string>([...CHILDREN.values()].flatMap(c => [...c.keys()].map(m => m.id)).concat(HINBA.flatMap(h => h.id ?? [])));

const winsOf = (h: Horse) => h.records.filter(r => r.place === 1);
const noteOf = (h: Horse): FoalNote => ({ id: h.id, born: h.birthYear, ...(h.sireId && { sireId: h.sireId }), ...(h.damId && { damId: h.damId }), g: count(winsOf(h), gr), g1: g1Count(winsOf(h)) });
/** 競馬界から外す馬の勝ち数を残す（親や牝系の実績に使う馬だけ） */
export function keepNote(world: World, h: Horse): void {
  if (h.sireId || h.damId || LINKED.has(h.id)) (world.foals ??= {})[`${h.id}|${h.birthYear}`] = noteOf(h);
}

/** 今の年に重なる周の、史実とのずれ（年）。新しい周が先 */
const shiftsOf = (year: number): number[] => { const now = year - calendarOf(year).year; return now > 0 ? [now, now - LAP] : [now]; };

export interface FoalBook { of: (parent: string, first?: number) => FoalNote[]; self: (id: string) => FoalNote | undefined; all: FoalNote[] }
/** これまでの子の成績をまとめる。ゲームに出なかった古い名馬は、史実どおりに勝ったとみなす */
export function foalBook(world: World): FoalBook {
  const notes = new Map<string, FoalNote>(Object.entries(world.foals ?? {})), byParent = new Map<string, Set<FoalNote>>(), last = new Map<string, FoalNote>();
  for (const h of Object.values(world.horses)) notes.set(`${h.id}|${h.birthYear}`, noteOf(h));
  const past = (m: Meiba, shift: number, g1: boolean): FoalNote | undefined => {
    const key = `${m.id}|${m.born + shift}`, old = notes.get(key);
    if (old || m.born + shift + H.oldFoal > world.year || world.kai?.[key]) return old;
    const kin = kinOf(m.id), n: FoalNote = { id: m.id, born: m.born + shift, ...(kin?.sireId && { sireId: kin.sireId }), ...(kin?.damId && { damId: kin.damId }), g: 1, g1: g1 ? Math.max(1, m.g1eq) : 0 };
    return notes.set(key, n), n;
  };
  const add = (parent: string | undefined, n: FoalNote) => { if (parent) byParent.set(parent, (byParent.get(parent) ?? new Set<FoalNote>()).add(n)); };
  for (const shift of shiftsOf(world.year)) for (const [parent, kids] of CHILDREN) for (const [m, g1] of kids) { const n = past(m, shift, g1); if (n) add(parent, n); }
  for (const n of notes.values()) {
    add(n.sireId, n); add(n.damId, n);
    if (n.born > (last.get(n.id)?.born ?? -Infinity)) last.set(n.id, n);
  }
  return {
    // first=その周で繁殖に上がった年。同じ馬の、ほかの周の子は数えない
    of: (parent, first) => [...(byParent.get(parent) ?? [])].filter(n => first === undefined || (n.born > first - 15 && n.born <= first - 15 + LAP)),
    self: id => { const m = MEIBA_BY_ID.get(id); return last.get(id) ?? (m && past(m, shiftsOf(world.year).at(-1)!, m.g1eq > 0)); },
    all: [...notes.values()],
  };
}

// ---- 使える年
interface Span { from: number; to: number }
/** 史実の使える年を、今の周の年に直す。使えない年なら undefined。to=0 は今も現役で、牡25歳・牝20歳まで */
function spanAt(year: number, from: number, to: number, born: number | undefined, limit: number): Span | undefined {
  const end = to || (born === undefined ? from + limit : born + limit);
  return shiftsOf(year).map(s => ({ from: from + s, to: end + s })).find(s => s.from <= year && year <= s.to);
}

// ---- 種牡馬
export interface Stallion { id: string; name: string; kind: "名馬" | "海外" | "日本" | "愛馬"; fee: number; ownerId?: string; from: number; to: number | null }
/** 成績で決まる、始まりの種付け料 */
export const feeOf = (g: number, g1: number): number => (g1 ? H.fee.g1[Math.min(g1, H.fee.g1.length) - 1]! : g ? H.fee.graded : H.fee.none);
/** 始まりの種付け料。父の成績の点にも使う。海外と日本の種牡馬は決まった料 */
export function firstFee(world: World, id: string): number {
  const m = MEIBA_BY_ID.get(id), h = world.horses[id];
  if (FIXED.has(id)) return FIXED.get(id)!.fee;
  if (m) return m.fee ?? feeOf(1, m.g1eq);
  return h ? feeOf(count(winsOf(h), gr), g1Count(winsOf(h))) : H.fee.none;
}
/** 子がGⅠ馬になるたびに上がる */
const raised = (first: number, foals: FoalNote[]): number => Math.max(first, Math.min(H.fee.max, first + H.fee.step * count(foals, n => n.g1 > 0)));

/** 今年使える種牡馬と種付け料 */
export function stallions(world: World, book = foalBook(world)): Stallion[] {
  const { year } = world, out: Stallion[] = [];
  for (const h of Object.values(world.horses)) if (h.kind === "player" && h.road === "stud" && h.breed && h.breed.from <= year && (h.breed.to === null || year <= h.breed.to))
    out.push({ id: h.id, name: h.name, kind: "愛馬", fee: raised(firstFee(world, h.id), book.of(h.id)), ...(h.ownerId && { ownerId: h.ownerId }), ...h.breed });
  for (const m of MEIBA) if (m.sex === "male" && m.breed && !FIXED.has(m.id)) {
    const span = spanAt(year, m.breed[0], m.breed[1], m.born, B.male.age);
    if (span && !world.kai?.[`${m.id}|${m.born + span.from - m.breed[0]}`]) out.push({ id: m.id, name: m.name, kind: "名馬", fee: raised(firstFee(world, m.id), book.of(m.id, span.from)), ...span });
  }
  for (const [kind, list] of [["海外", SHUBOBA.kaigai], ["日本", SHUBOBA.nihon]] as const) for (const s of list) {
    const span = spanAt(year, s.from, s.to, undefined, B.male.age);
    if (span) out.push({ id: studId(s), name: s.name, kind, fee: s.fee, ...span });
  }
  return out;
}

// ---- 借りる牝馬
export interface Mare { id: string; name: string; tag: "名牝" | "名馬" | "繁殖"; /** 査定の段（0銅 1銀 2金 3虹） */ dan: number; iru: Iru; rent: number; g1: string[]; from: number; to: number; /** 父の名前と、子に伝わりやすい力 */ sire: string; up: string[] }
/** 借りる牝馬の査定。走った馬は自分の能力、ほかの母は、これまでに重賞を勝った子の中でいちばん強い馬の能力（勝つ前は銅） */
export function hinbaDan(id: string, book: FoalBook): number {
  const m = MEIBA_BY_ID.get(id);
  return danOf(m ? m.level : Math.max(0, ...book.of(id).filter(n => n.g > 0).map(n => MEIBA_BY_ID.get(n.id)?.level ?? 0)));
}
/** 母の父として、子に伝わりやすい力（2つまで） */
export const tsutawaru = (world: World, sireId: string): string[] => (koseiOf(world, sireId)?.up ?? []).slice(0, 2).map(k => ({ speed: "スピード", stamina: "スタミナ", burst: "瞬発力", guts: "根性", power: "パワー" })[k]);
/** 今年借りられる牝馬。子が重賞を勝つまでは「名牝」と出さない。g1=GⅠを勝った子の名前 */
export function mares(world: World, book = foalBook(world)): Mare[] {
  return HINBA.flatMap(h => {
    const m = h.id ? MEIBA_BY_ID.get(h.id) : undefined, from = h.from ?? m?.breed?.[0], to = h.to ?? m?.breed?.[1] ?? 0;
    const span = from === undefined ? undefined : spanAt(world.year, from, to, h.born ?? m?.born, B.female.age);
    if (!span) return [];
    const id = damId(h), kids = book.of(id, span.from), won = kids.some(n => n.g > 0), dan = danOf(m ? m.level : Math.max(0, ...kids.filter(n => n.g > 0).map(n => MEIBA_BY_ID.get(n.id)?.level ?? 0)));
    if (m && world.kai?.[`${m.id}|${m.born + span.from - from!}`]) return []; // 馬主が買った馬
    const g1 = kids.filter(n => n.g1 > 0).map(n => MEIBA_BY_ID.get(n.id)?.name ?? world.horses[n.id]?.name ?? "").filter(Boolean);
    const sireId = lookupOf(world)(id)?.sireId;
    return [{ id, name: h.name, sire: sireId ? yomi(lookupOf(world)(sireId)?.name ?? "") : "", up: sireId ? tsutawaru(world, sireId) : [], tag: won && h.meihin ? "名牝" : h.kind === "meiba" ? "名馬" : "繁殖", dan, iru: CONFIG.satei.rentIru[dan]!, rent: CONFIG.satei.rent[dan]!, g1, ...span }];
  });
}
/** 1頭につき1年に1人。希望が重なったら抽選。taken=もう借りられている牝馬。返すのは 牝馬 → 馬主 */
export function drawRents(world: World, wishes: { owner: string; dam: string }[], taken: Iterable<string> = []): Record<string, string> {
  const gone = new Set(taken), by = new Map<string, Set<string>>(), out: Record<string, string> = {};
  for (const w of wishes) if (!gone.has(w.dam)) by.set(w.dam, (by.get(w.dam) ?? new Set<string>()).add(w.owner));
  for (const [dam, owners] of by) { const list = [...owners].sort(); out[dam] = list[Math.floor(seeded(world.seed, world.year, "rent", dam)() * list.length)]!; }
  return out;
}

// ---- 子出し（隠す。画面に渡さない）
/** 子出しの段 1低い〜5とても高い */
export function kodashiOf(world: World, id: string): number {
  const fixed = FIXED.get(id)?.kodashi ?? HINBA_BY_ID.get(id)?.kodashi ?? (MEIBA_BY_ID.has(id) ? SHUBOBA.kodashi[id] ?? 3 : 0), r = seeded(world.seed, "kodashi", id);
  if (!fixed) return 1 + pickIndex(H.kodashiRandom, r);
  if (!MEIBA_BY_ID.has(id) || FIXED.has(id) || r() >= H.kodashiShift) return fixed;
  return Math.min(5, Math.max(1, fixed + (r() < 0.5 ? -1 : 1)));
}

// ---- 愛馬の繁殖期間
/** 繁殖 n 年目を終えたところで終わる割合 */
export function endRate(sex: Horse["sex"], health: number, n: number): number {
  return n < B.least ? 0 : Math.min(1, B[sex === "female" ? "female" : "male"].base[healthStep(health)]! * (1 + B.grow * (n - B.least)));
}
/** 年が変わったときに呼ぶ。去年までで終わった愛馬は、今年から使えない */
export function endBreeding(world: World): void {
  const last = world.year - 1;
  for (const h of Object.values(world.horses)) {
    if (h.kind !== "player" || !h.breed || h.breed.to !== null || h.breed.from > last) continue;
    const limit = B[h.sex === "female" ? "female" : "male"].age;
    if (last - h.birthYear < limit && seeded(world.seed, last, "breed", h.id)() >= endRate(h.sex, h.health, last - h.breed.from + 1)) continue;
    h.breed = { ...h.breed, to: last };
    const owner = world.owners.find(o => o.id === h.ownerId);
    if (owner) owner.mares = owner.mares.filter(id => id !== h.id);
  }
}
