// レースの環境音：歓声と足音。カメラの場所で聞こえ方を変える
import dirt from "./dirt.mp3"; import gate from "./gate.mp3"; import murmur from "./murmur.mp3"; import near from "./near.mp3"; import roar from "./roar.mp3"; import turf from "./turf.mp3";
import { audio, busOf, sample, type Bus } from "./audio";

/** くり返す区間（秒）。前後の0.2秒は、つなぎ目のための余分 */
const LOOPS: Record<string, [string, Bus, number]> = { murmur: [murmur, "crowd", 7], roar: [roar, "crowd", 7], turf: [turf, "hoof", 6], dirt: [dirt, "hoof", 6], near: [near, "hoof", 6] };
/** [歓声, 集団の足音, 目の前の足音] */
const EAR: Record<string, [number, number, number]> = { gate: [0.8, 0.5, 0], low: [0.6, 1, 0.1], tv: [1, 0.32, 0], win: [1, 0.4, 0], me: [0.65, 0.7, 0.4], jk: [0.45, 0.45, 1], sky: [0.8, 0.12, 0], flat: [1, 0.35, 0] };

/** 歓声の強さ 0〜1。直線に向くと高まり、ゴールで最大、そのあと静まる */
export function cheer(t: number, remain: number, end: number): number {
  if (t < 0) return 0.32;
  if (t > end) return Math.max(0.22, Math.min(1, 1.25 - (t - end) / 10));
  return Math.max(0.12, 0.5 * Math.exp(-t / 4), remain < 650 ? 1 - 0.85 * (remain / 650) ** 0.8 : 0);
}

export interface Now { t: number; remain: number; end: number; ear: string; speed: number; talking: boolean }
export function ambience(o: { dirt: boolean; big: number }): { at: (n: Now) => void; stop: () => void } {
  const c = audio(); if (!c) return { at() {}, stop() {} };
  const gains: Record<string, GainNode> = {}, nodes: AudioBufferSourceNode[] = []; let live = true, last = -1, opened = false, clang: AudioBuffer | null = null;
  for (const id of ["murmur", "roar", o.dirt ? "dirt" : "turf", "near"]) {
    const [url, to, len] = LOOPS[id]!, g = (gains[id] = c.createGain()); g.gain.value = 0; g.connect(busOf(to));
    void sample(url).then(b => { if (!b || !live) return; const n = c.createBufferSource(); n.buffer = b; n.loop = true; n.loopStart = 0.2; n.loopEnd = 0.2 + len; n.connect(g); n.start(0, 0.2 + Math.random() * len); nodes.push(n); });
  }
  void sample(gate).then(b => { clang = b; });
  const go = (id: string, v: number, tau = 0.25) => gains[id]?.gain.setTargetAtTime(v, c.currentTime, tau);
  return {
    at(n) {
      if (c.currentTime - last < 0.08) return; last = c.currentTime;
      if (!opened && n.t >= 0) { opened = true; if (n.t < 0.5 && clang) { const s = c.createBufferSource(), g = c.createGain(); g.gain.value = n.ear === "gate" ? 0.9 : 0.35; s.buffer = clang; s.connect(g).connect(busOf("hoof")); s.start(); } }
      const [crowd, pack, close] = EAR[n.ear] ?? EAR.tv!, L = cheer(n.t, n.remain, n.end), duck = n.talking ? 0.6 : 1, run = n.t < 0 ? 0 : Math.min(1, n.speed / 14) * (n.t > n.end ? Math.max(0, 1 - (n.t - n.end) / 6) : 1);
      go("murmur", crowd * duck * 0.45 * (1 - 0.5 * L) * o.big); go("roar", crowd * duck * 1.25 * L ** 1.5 * o.big);
      go(o.dirt ? "dirt" : "turf", pack * run * 0.8, 0.15); go("near", close * run * 0.8, 0.15);
      for (const s of nodes) if (s.buffer && s.loopEnd < 7) s.playbackRate.setTargetAtTime(Math.max(0.85, Math.min(1.1, n.speed / 17)), c.currentTime, 0.4);
    },
    stop() { live = false; for (const id in gains) go(id, 0, 0.25); setTimeout(() => { for (const n of nodes) try { n.stop(); } catch { /* 止まっている */ } for (const id in gains) gains[id]!.disconnect(); }, 1500); },
  };
}
