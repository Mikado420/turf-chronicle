// 中身（race-sim.js）は読まなくてよい。使い方はこの型だけで足りる
import type { SimTrait, Stats, Surface } from "../types";
export interface Runner { stats: Stats; aptitude: { turf: number; dirt: number; minDistance?: number; maxDistance?: number }; pref: number; flex?: number; fatigue: number; wave: number; weightDiff: number; bodyWeight: number; traits?: Partial<Record<SimTrait, number>> }
export interface SimRace { course: string; surface: Surface; track?: string; distance: number; going?: number }
export interface SimEvent { i: number; type: "late" | "boxed" | "bump" | "hampered" | "shoe" | "bleed" | "fib" | "stop" | "fall" | "stray" | "fade" | "pull"; t: number; s: number; by?: number }
export interface Frame { t: number; s: Float32Array; d: Float32Array; v: Float32Array; e: Float32Array } // s=進んだ距離m d=内の柵からm v=速さ e=脚の残り0〜1
export interface SimResult { order: number[]; status: ("ok" | "stop" | "fall")[]; time: number[]; last3f: number[]; pos: number[][]; laps: number[]; events: SimEvent[]; inquiry: null | { by: number; i: number; demoted: boolean; was: number }; ties: [number, number][]; trace: Frame[] | null }
export type Prepared = { readonly n: number };
export function rng(seed: number): () => number;
export function normal(r: () => number): number;
export function prepare(runners: Runner[], race: SimRace): Prepared;
/** trace=true で全馬の位置（0.5秒ごと）。acc に risk を渡すとアクシデントあり */
export function simulate(p: Prepared, seed: number, trace?: boolean, cfg?: Record<string, unknown>, acc?: false | { risk: number[] }): SimResult;
export function scratches(n: number, seed: number): { i: number; type: "scratch" | "exclude" }[];
export interface Odds { places: number; prob: number[]; probPlace: number[]; win: number[]; place: number[]; quinella: Record<string, number>; wide: Record<string, number>; trio: Record<string, number>; exacta(i: number, j: number): number; trifecta(i: number, j: number, l: number): number } // quinella の鍵は "2-5"（0から、小さい順）
/** bias＝世間のずれ（点・標準偏差1.3）。週の中で変えない */
export function odds(runners: Runner[], race: SimRace, seed: number, o?: { samples?: number; bias?: number[]; /** 強さから出した勝つ割合を受け取り、合わせたい割合を返す */ share?: (base: number[]) => number[] }): Odds;
export function course(race: SimRace): { D: number; run: number; R: number; left: boolean; corners: [number, number][]; curve: Float64Array; grade: Float64Array };
