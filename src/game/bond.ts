// 再現の回の決め方。話のつながるレース（三冠、連覇、雪辱など）は1つの組にして、まとめて1回で決める
import data from "../data/links.json";
import meijikkyo from "../data/meijikkyo.json";
import { rng } from "../core/sim";
import { mix } from "./seed";
import type { Scene } from "./captions";

/** meijikkyo.json の1行（src/data/README.md） */
export type Jo = string | string[];
export interface Meijikkyo { h: string; w: Scene["when"]; s: string; b?: string; pos?: number; f?: number; need?: string | string[]; /** 言ってよい条件 */ jo?: Jo; /** 合わないときの言い換え。上から順に試す */ kae?: { s: string; jo?: Jo }[] }
export const MEIJIKKYO = meijikkyo as unknown as Record<string, Meijikkyo[]>;
/** 前提のレース。"1999有馬記念" の形にそろえる */
export const needsOf = (x: Meijikkyo): string[] => [x.need ?? []].flat().map(n => n.replace("|", ""));
export const RATE = .7;
const home = new Map<string, string>(); for (const g of data.groups) for (const x of g) home.set(x, g[0]!);
const hash = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0)!, 16777619); return h >>> 0; };
/** そのレースを史実どおりにするか。seed は世界の種。同じ世界では、いつ聞いても同じ答えになる */
export const relive = (seed: number, race: string) => rng(seed >= 2 ** 32 ? mix(seed, "relive", home.get(race) ?? race) : (seed ^ hash(home.get(race) ?? race)) >>> 0)() < RATE;
/** 前提のレースが史実どおりに終わったか。愛馬が割り込んで崩れたときは、過去に触れる言葉だけを流さない */
export const holds = (race: string, asHistory: (race: string) => boolean) => ((data.links as Record<string, string[]>)[race] ?? []).every(asHistory);
