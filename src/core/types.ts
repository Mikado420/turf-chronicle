export type Surface = "turf" | "dirt";
export type Sex = "male" | "female" | "gelding";
export type Policy = "speed" | "stamina" | "slow" | "aim";
export type StatKey = "speed" | "stamina" | "burst" | "guts" | "power";
export type TraitKey = "gate" | "temper" | "nimble" | "hand" | "wet" | "pack";
export type Stats = Record<StatKey, number>;
export interface Race { id: string; name: string; grade: string; week: number; label: string; course: string; surface: Surface; track: string; distance: number; direction: string; max: number; age: string; sex: "any" | "female" | "maleFemale"; weight: "allowance" | "age" | "fixed" | "handicap"; prize1: number; trial?: { race: string; top: number } }
export type Note = "late" | "boxed" | "bump" | "hampered" | "shoe" | "bleed" | "fib" | "demoted";
export interface RunRecord { raceId: string; name: string; grade: string; year: number; week: number; surface: Surface; distance: number; place: number | null; status: "ok" | "stop" | "fall" | "exclude" | "scratch"; margin: number; corners: number[]; last3f: number; last3fRank: number; note?: Note }
export interface Horse {
  id: string; name: string; kind: "player" | "legend" | "fictional"; ownerId?: string; sex: Sex;
  birthYear: number;              // 年齢 = 今の年 - birthYear
  fixedAge?: number;              // 名馬は年をとらない
  peak: Stats;                    // 全盛期の能力（隠す）
  growth: "early" | "normal" | "late"; trained: number;
  traits: Record<TraitKey, number>; traitsKnown: TraitKey[]; // 個性（隠す）と、走って分かった分
  aptitude: { turf: number; dirt: number; minDistance: number; maxDistance: number };
  pref: number;                   // 前へ行く好み 3逃げ〜0追込。4は大逃げ
  flex?: number;                  // 1＝自在先行・自在差し（となりの位置でもある程度走れる）、2＝自在（どの位置でも得意不得意なし）
  body: number; bodyDiff: number; fatigue: number; wave: number; lastRun: number; // lastRun は通しの週
  restUntil: number; bleedCount: number; earnings: number; rights: string[]; records: RunRecord[];
  price?: number; policy?: Policy; nextRace?: string; noAccident?: boolean; retired?: boolean;
}
export interface Bet { type: "win" | "place" | "quinella"; horses: number[]; amount: number } // horses は 0 からの番号
