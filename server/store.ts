// 競馬界を小さな組に分けて置く。中身が変わった組だけを書く（無料枠は書く回数に上限がある）
import type { Horse } from "../src/core/types";
import { mix } from "../src/game/seed";
import type { Away, Owner, PlayLog, Watch, WeekRace, World } from "../src/game/types";

/** 組を置く場所。write は全部まとめて1回で終わるか、何も起きないかのどちらか */
export interface Kv { all(): Iterable<[string, string]>; write(put: [string, string][], del: string[]): void }

/** 馬主1人の、競馬界の外の記録。並びは owners と同じ。鍵とコードは SHA-256 だけ。wait=途中で入った週（年-週）、away=留守の記録 */
export interface Member { key: string; code: string; gone?: number; acts: [id: string, error: string][]; record?: number; wait?: string; away?: Away; /** 自分が登録した友達、招待の印、一言（どこへ → 言葉）、参加停止 */ tomo?: number[]; shotai?: string; koto?: Record<string, string>; stop?: boolean }
export interface Stage { at: string; since: number; until?: number; many?: boolean; /** この週に2人以上いた。次の準備まで続ける */ team?: boolean; done: number[]; votes: Record<string, Record<number, Watch>>; /** 発走前を見ている人（true=飛ばした） */ mae?: Record<string, Record<number, boolean>> ; /** レースごとに、最初の人が見始めた時刻 */ hajime?: Record<string, { at: number }>}
export interface Meta {
  salt: string; stage: Stage; members: Member[]; day?: string; restored?: string; /** 当て終えた手直し（hosei.ts） */ hosei?: string[]; /** 手持ちを減らす前の枚数（馬主ごと） */ mae?: Record<string, number>;
  tsuho?: { from: number; no: number; at: number; text: string }[];
  /** 引き継ぎの間違いと、登録の回数。鍵は塩を付けた住所の SHA-256 */
  tries: Record<string, { n: number; until: number }>; joins: Record<string, { day: string; n: number }>;
}
export interface Saved { world: World; meta: Meta }

const HERDS = 32, PART = 500_000; // PART=1つの組の文字の上限（1行2MBまでなので、日本語でも収まる長さ）
type Put = Map<string, string>;

/** 組を1つずつ渡す。全部を同時に抱えない */
function split({ world, meta }: Saved, out: (key: string, text: string) => void): void {
  const { horses, owners, races, log, foals, news, kekka, ...base } = world, { members, ...rest } = meta;
  const add = (key: string, value: unknown) => {
    const text = JSON.stringify(value);
    for (let i = 0; i * PART < text.length; i++) out(`${key}~${i}`, text.slice(i * PART, (i + 1) * PART));
  };
  const herds: Record<string, Horse>[] = Array.from({ length: HERDS }, () => ({}));
  for (const [id, h] of Object.entries(horses)) herds[mix(0, id) % HERDS]![id] = h;
  herds.forEach((h, i) => add(`h/${i}`, h));
  add("ids", Object.keys(horses)); // 並びは計算の結果に効くので、元の順に戻せるようにする
  add("size", [owners.length, races.length, members.length]);
  owners.forEach((o, i) => add(`o/${i}`, o));
  races.forEach((r, i) => add(`r/${i}`, r));
  members.forEach((m, i) => add(`p/${i}`, m));
  const years = new Map<number, PlayLog[]>();
  for (const l of log) years.set(l.year, [...(years.get(l.year) ?? []), l]);
  for (const [y, l] of years) add(`l/${y}`, l);
  if (foals) add("foals", foals);
  if (news) add("news", news);
  for (const [k, v] of Object.entries(kekka ?? {})) add(`k/${k}`, v); // レースの結果は週ごと
  add("base", base);
  add("meta", rest);
}

function join(parts: Put): Saved | null {
  if (!parts.has("base~0")) return null;
  const read = <T>(key: string): T | undefined => {
    let text = "";
    for (let i = 0; parts.has(`${key}~${i}`); i++) text += parts.get(`${key}~${i}`);
    return text ? (JSON.parse(text) as T) : undefined;
  };
  const list = <T>(kind: string, n: number): T[] => Array.from({ length: n }, (_, i) => read<T>(`${kind}/${i}`)!);
  const all: Record<string, Horse> = Object.assign({}, ...list<Record<string, Horse>>("h", HERDS));
  const [owners, races, members] = read<[number, number, number]>("size")!;
  const years = [...new Set([...parts.keys()].filter(k => k.startsWith("l/")).map(k => +k.slice(2).split("~")[0]!))].sort((a, b) => a - b);
  const foals = read<World["foals"]>("foals"), news = read<World["news"]>("news");
  const weeks = [...parts.keys()].filter(k => k.startsWith("k/") && k.endsWith("~0")).map(k => k.slice(2, -2)).sort((a, b) => { const [y, w] = a.split("-").map(Number), [z, v] = b.split("-").map(Number); return y! - z! || w! - v!; });
  return {
    world: {
      ...read<World>("base")!, horses: Object.fromEntries(read<string[]>("ids")!.map(id => [id, all[id]!])), owners: list<Owner>("o", owners), races: list<WeekRace>("r", races),
      log: years.flatMap(y => read<PlayLog[]>(`l/${y}`)!), ...(foals && { foals }), ...(news && { news }), ...(weeks.length && { kekka: Object.fromEntries(weeks.map(k => [k, read<string>(`k/${k}`)!])) }),
    },
    meta: { ...read<Meta>("meta")!, members: list<Member>("p", members) },
  };
}

/** 中身が変わったか見分けるしるし（長さと、2通りの32ビット） */
function shirushi(v: string): string {
  let a = 2166136261, b = 0x41c6ce57;
  for (let i = 0; i < v.length; i++) { const n = v.charCodeAt(i); a = Math.imul(a ^ n, 16777619); b = Math.imul(b ^ n, 1597334677) ^ (b >>> 15); }
  return `${v.length}.${a >>> 0}.${b >>> 0}`;
}

export class Store {
  private old = new Map<string, string>(); // 書いてある組のしるし。中身は持たない
  constructor(private kv: Kv) {}
  load(): Saved | null {
    const parts: Put = new Map(this.kv.all());
    this.old = new Map([...parts].map(([k, v]) => [k, shirushi(v)]));
    return join(parts);
  }
  /** 変わった組だけを書く。書いた組の数を返す */
  save(saved: Saved): number {
    const now = new Map<string, string>(), put: [string, string][] = [];
    split(saved, (k, v) => { const s = shirushi(v); now.set(k, s); if (this.old.get(k) !== s) put.push([k, v]); });
    const del = [...this.old.keys()].filter(k => !now.has(k));
    if (put.length || del.length) this.kv.write(put, del);
    this.old = now;
    return put.length + del.length;
  }
}
