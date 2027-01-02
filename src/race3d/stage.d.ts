import type { Race } from "../core/types";
export type Shot = "gate" | "tv" | "low" | "win" | "me" | "jk" | "sky";
export interface StageHorse { no: number; name: string; coat: string; cap: string; silk: [string, string, number]; star?: number; stripe?: number; /** 鼻の白 */ hana?: number; /** 模様のゆらぎ（0〜1） */ kata?: number; socks?: number[] }
export interface Frame { s: number[]; d: number[]; v: number[]; out: (0 | 1 | 2)[]; shot: Shot }
export class Stage {
  static load(): Promise<Stage>;
  canvas: HTMLCanvasElement; lost?: boolean; onLost?: () => void; onSlow?: () => void; fps?: number; lv: number;
  setRace(o: { race: Race; month: number; going: number; horses: (StageHorse | null)[]; sel: number }): void;
  setPixels(px: number): void;
  /** 画質を決めて固定する。undefined は自動 */
  fixed?: number; level(n: number): void;
  warm(f: Frame): void;
  step(dt: number, f: Frame): void;
  start(next: (dt: number) => Frame | null): void;
  stop(): void;
}
