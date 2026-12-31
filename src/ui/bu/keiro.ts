// 毛色で選ぶ絵。切り出す所は [左, 上, 幅, 高さ]
import type { Src } from "./kit";

export interface E1 { im: string; src: Src }
const NO: Record<string, number> = { 鹿毛: 1, 黒鹿毛: 2, 栗毛: 3, 栃栗毛: 3, 芦毛: 5, 白毛: 5, 青鹿毛: 6, 青毛: 6 };
const no = (keiro: string) => NO[keiro] ?? 1, uma = (n: number) => `./gamen/uma${n}.jpg`;

/** 顔の絵（輪と札に使う） */
export const faceOf = (keiro: string): E1 => { const n = no(keiro); return { im: uma(n), src: n < 4 ? [880, 255, 270, 270] : [880, 275, 270, 270] }; };
/** 準備の画面の、大きな絵と輪の顔。鹿毛だけは専用の絵がある */
export const ookii = (keiro: string): { bg: string; kiri?: Src; face: E1 } =>
  no(keiro) === 1 ? { bg: "./gamen/bg.jpg", face: { im: "./gamen/bg.jpg", src: [488, 205, 300, 300] } } : { bg: uma(no(keiro)), kiri: [615, 152, 1055, 487.5], face: faceOf(keiro) };
