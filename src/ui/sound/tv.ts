// 中継の音：ざわめき・歓声・足音・ファンファーレ・ゲート。大きさの決め方は src/race3d/tv/demo/live.js と同じ
import type { Show } from "../../race3d/tv";
import { audio, busOf, forget, sample, type Bus } from "./audio";

const LOOP: Record<string, Bus> = { murmur: "crowd", roar: "crowd", turf: "hoof" };
const url = (n: string) => `./tv/${n}.mp3`;

export function tvSound(s: Show): { at: () => void; dark: (on: boolean) => void; stop: () => void } {
  const x = audio(); if (!x) return { at() {}, dark() {}, stop() {} };
  const g: Record<string, GainNode> = {}, all: Partial<Record<Bus, GainNode>> = {}, loops: AudioBufferSourceNode[] = []; let live = true, song: AudioBuffer | null = null, clang: AudioBuffer | null = null;
  for (const b of ["crowd", "hoof"] as const) { all[b] = x.createGain(); all[b].gain.value = 0.9; all[b].connect(busOf(b)); }
  for (const n in LOOP) {
    g[n] = x.createGain(); g[n].gain.value = 0; g[n].connect(all[LOOP[n]!]!);
    void sample(url(n)).then(b => { if (!b || !live) return; const q = x.createBufferSource(); q.buffer = b; q.loop = true; q.connect(g[n]!); q.start(); loops.push(q); });
  }
  void sample(url(s.M.song)).then(b => { song = b; }); void sample(url("gate")).then(b => { clang = b; });
  const set = (n: string, v: number, tau: number) => g[n]?.gain.setTargetAtTime(v, x.currentTime, tau), one = (b: AudioBuffer, from = 0) => { const q = x.createBufferSource(); q.buffer = b; q.connect(all.crowd!); q.start(0, from); return q; };
  let fan: AudioBufferSourceNode | null = null, f0 = 0, fz0 = 0, gt = -9; const hush = () => { fan?.stop(); fan = null; };
  const c0 = s.mark("c1"), c1 = Math.min(s.mark("wide"), s.mark("hi")), st = s.mark("main2"), T = s.T;
  return {
    at() {
      const t = s.t;
      if (t < -1) {
        const n = s.scene, fz = t + 1 + s.pre - s.M.fan;
        if (fz >= 0 && fz < s.M.fanLen - 0.1) { if (song && (!fan || Math.abs(x.currentTime - f0 - (fz - fz0)) > 0.12)) { hush(); fan = one(song, fz); f0 = x.currentTime; fz0 = fz; } } else hush();
        set("murmur", n === "intro" ? 0.34 : 0.5, 0.3); set("turf", 0, 0.3); set("roar", n === "entry" ? 0.22 : n === "starter" ? 0.06 : n === "fan" ? (fz > 19.3 ? 0.95 : 0.1) : n === "gate" ? 0.32 : 0, 0.3); gt = -9; return;
      }
      hush(); set("murmur", 0.3, 0.15); set("turf", t < 0.3 ? 0 : t > c0 && t < c1 ? 1 : t > T + 2.6 ? 0.45 : t < c0 ? 0.32 : 0.22, 0.15);
      set("roar", t < 12 ? 0.1 + 0.25 * Math.max(0, Math.min(1, t / 10)) : t < c0 ? 0.35 : t < st ? 0.05 : Math.min(1, 0.15 + (0.85 * (t - st)) / (T - st)) * (t > T + 4 ? 0.65 : 1), 0.15);
      if (gt < 0 && t >= 0 && t < 0.4 && clang) one(clang); gt = t;
    },
    dark(on) { for (const b of Object.values(all)) b.gain.setTargetAtTime(on ? 0 : 0.9, x.currentTime, on ? 0.1 : 0.15); },
    stop() { live = false; hush(); forget(url(s.M.song)); this.dark(true); setTimeout(() => { for (const q of loops) try { q.stop(); } catch { /* 止まっている */ } for (const b of Object.values(all)) b.disconnect(); }, 900); },
  };
}
