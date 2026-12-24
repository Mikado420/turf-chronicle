// 3Dの舞台の読み込みと、見方の設定。3Dを使うときだけ、部品をあとから読む
import type { Stage, StageHorse } from "../race3d/stage";
import { mix } from "../game/seed";
import type { EntryView } from "../game/view";
import type { Owner } from "../game/types";
import { frame } from "./format";
import { COLORS } from "./Silk";

let stage: Promise<Stage> | null = null;
export function stage3d(): Promise<Stage> {
  void import("./race-fonts.css");
  stage ??= import("../race3d/stage").then(m => m.Stage.load()).then(s => { s.canvas.addEventListener("webglcontextlost", () => { stage = null; }); return s; });
  stage.catch(() => { stage = null; });
  return stage;
}

const KEY = "turf-view", params = new URLSearchParams(location.search);
export const want3d = (): boolean => {
  if (params.get("view")) return params.get("view") !== "2d";
  try { return localStorage.getItem(KEY) !== "2d"; } catch { return true; }
};
export const keep3d = (on: boolean): void => { try { localStorage.setItem(KEY, on ? "3d" : "2d"); } catch { /* 保存できなくても続ける */ } };

export const CAPS = ["#f4f4f4", "#151515", "#d8303a", "#1f4fc4", "#f2cb1d", "#1f8a45", "#ef8420", "#f08fb4"];
const SILKS = [...COLORS, "#5bb8e0", "#7b1f2b", "#e8622a", "#1c8f8a"];
export interface Silks { pattern: number; base: string; accent: string }

/** 勝負服。愛馬は馬主のもの、ほかは馬ごとに決まる架空の柄 */
export function silkOf(e: EntryView, owner: Owner | undefined): Silks {
  if (e.horse.mine && owner) return { pattern: owner.silk.pattern, base: COLORS[owner.silk.base]!, accent: COLORS[owner.silk.accent]! };
  const m = mix(e.horse.id, "silk"), a = m % SILKS.length, b = (a + 1 + ((m >>> 8) % (SILKS.length - 1))) % SILKS.length;
  return { pattern: (m >>> 16) % 6, base: SILKS[a]!, accent: SILKS[b]! };
}

export function stageHorse(e: EntryView, size: number, owner: Owner | undefined): StageHorse {
  const k = silkOf(e, owner), m = mix(e.horse.id, "mark"), sock = (i: number) => ((m >>> (i * 3)) & 3) === 0 ? 0.16 + ((m >>> (12 + i)) & 3) * 0.05 : 0;
  return { no: e.n, name: e.horse.name, coat: e.horse.coatName, cap: CAPS[frame(e.n, size) - 1]!, silk: [k.base, k.accent, k.pattern], star: (m >>> 20) & 1, stripe: (m >>> 21) % 4 === 0 ? 0.014 : 0, socks: [sock(0), sock(1), sock(2), sock(3)] };
}
