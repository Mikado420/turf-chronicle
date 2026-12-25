import type { Runner } from "../core/sim";
// 画面と計算をつなぐ約束。変えるときは、使っている所をすべて直してから NOTES.md に書く
import type { Bet, Horse, Policy, Race, RunRecord, TraitKey } from "../core/types"; import type { Settled } from "../core/money"; import type { SimEvent } from "../core/sim";
export type Phase = "prep" | "vote" | "race" | "result";
export type Watch = "skip" | "digest" | "full";
export type Mark = "◎" | "○" | "▲" | "△" | "";
export interface Owner { id: string; name: string; silk: { pattern: number; base: number; accent: number }; medals: number; keep: Record<string, number>; slots: number; sires?: Record<string, string>; market: Offer[] } // keep=馬ごとの、たまった預託料
export interface Offer { horse: Horse; price: number; comment: string; sire: string }
export interface Entry { horseId: string; weight: number; hint?: { kind: "tired" | "good" | "bad" | "neutral"; text: string } } // 番号は配列の位置（馬番＝位置＋1）
export interface OddsTable { places: number; win: number[]; place: number[]; quinella: Record<string, number>; pop: number[] } // pop=人気順
export interface RaceResult { order: number[]; place: (number | null)[]; time: number[]; margin: string[]; last3f: number[]; last3fRank: number[]; corners: number[][]; status: ("ok" | "stop" | "fall")[]; events: SimEvent[]; inquiry: null | { by: number; i: number; demoted: boolean; was: number }; ties: [number, number][] }
export interface WeekRace { race: Race; going: number; seed: number; entries: Entry[]; scratched: number[]; scratchAt: number; excluded: number[]; odds?: OddsTable; oddsAfterScratch?: OddsTable; result?: RaceResult; watch?: Watch; input?: RaceInput } // scratchAt=残り何秒で知らせるか、input=観戦の再生に使う走る前の値（画面には出さない）
export interface RaceInput { runners: Runner[]; risk: number[] }
export interface Ledger { prize: { horseId: string; race: string; place: number; gross: number; cut: number; fee: number; net: number }[]; bets: { raceId: string; settled: Settled[] }[]; allowance: number; topUp: number; before: number; after: number }
export interface World { version: 1; seed: number; year: number; week: number; phase: Phase; horses: Record<string, Horse>; owners: Owner[]; races: WeekRace[]; bias: Record<string, number>; marks: Record<string, Record<number, Mark>>; bets: Record<string, Bet[]>; answered: string[]; ledger?: Ledger; log: PlayLog[]; condition: { horseId: string; race: Race; place: number; margin: number }[]; notices?: Notice[]; pending?: Notice[]; traitRuns?: Record<string, Partial<Record<TraitKey, number>>>; sec?: PlayLog["sec"]; seenRecord?: number } // notices=今週の報告、pending=次の週の分、traitRuns=個性が効く条件で走った回数 // marks・bets の鍵は raceId
export interface Notice { horseId: string; kind: "injury" | "retire"; weeks?: number }
export interface PlayLog { year: number; week: number; sec: Partial<Record<Phase, number>>; bet: number; points: number; watch: Record<string, Watch>; answered: boolean; mood?: Mood; pay?: number; hits?: number; refunds?: number; g1?: boolean } // sec=段階ごとの秒、bet=賭けた枚数、pay=払い戻し（返還を含む）、refunds=返還の点数
export type Mood = "退屈" | "ふつう" | "面白い"
/** 走り方。大逃げと自在は名馬だけ */
export const STYLES = ["大逃げ", "逃げ", "自在先行", "先行", "自在", "自在差し", "差し", "追込"] as const;
export type Style = typeof STYLES[number];
/** 画面に渡してよい馬の情報。peak・traits・wave・fatigue・growth は決して入れない */
export interface HorseView { id: string; name: string; sex: string; age: number; style: Style; body: number; bodyDiff: number; coat: 1 | 2 | 3; coatName: string; records: RunRecord[]; starts: number; wins: number; earnings: number; mine: boolean; rating?: Record<"speed" | "stamina" | "burst" | "guts" | "power", string>; known?: { key: TraitKey; text: string }[]; report?: string; opinion?: string; policy?: Policy; next?: string; restUntil?: number; price?: number; sire?: string; trainer?: string }
export type Action = { sec?: number } & ({ type: "newGame"; name: string; silk: Owner["silk"] } | { type: "buy"; offer: number; name: string } | { type: "mark"; raceId: string; n: number; mark: Mark } | { type: "bet"; raceId: string; bets: Bet[] } | { type: "answer"; horseId: string; next: string | null; policy?: Policy } | { type: "close" } | { type: "watch"; raceId: string; watch: Watch } | { type: "run" } | { type: "shown" } | { type: "next"; mood?: Mood } | { type: "recordSeen" });
