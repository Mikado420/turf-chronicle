// CMの曲。public/tv/cm.mp3 があれば流す（なければ音なし）。一言の間は小さくこもらせ、題字のスローで戻す
import { CONFIG } from "../../config";
import { audio, busOf, forget, sample } from "./audio";

export interface CmMusic { at(t: number, soft: boolean): void; stop(): void }
export function cmMusic(): CmMusic {
  const c = audio(), [FULL, SOFT] = CONFIG.cm.vol as [number, number]; let buf: AudioBuffer | null = null, src: AudioBufferSourceNode | null = null, zero = 0, dead = false, was: boolean | null = null;
  if (!c) return { at() {}, stop() {} };
  const low = c.createBiquadFilter(), gain = c.createGain(); low.type = "lowpass"; low.frequency.value = 18000; gain.gain.value = FULL; low.connect(gain).connect(busOf("music"));
  void sample("./tv/cm.mp3").then(b => { if (!dead) buf = b; });
  const quiet = () => { if (!src) return; try { src.stop(); } catch { /* もう止まっている */ } src.disconnect(); src = null; };
  return {
    at(t, soft) {
      if (dead || !buf || c.state !== "running") return;
      if (soft !== was) { was = soft; low.frequency.setTargetAtTime(soft ? 700 : 18000, c.currentTime, 0.12); gain.gain.setTargetAtTime(soft ? SOFT : FULL, c.currentTime, 0.12); }
      if (src && Math.abs(c.currentTime - zero - t) < 0.25) return; // 絵とずれたら合わせ直す
      quiet(); if (t >= buf.duration) return;
      src = c.createBufferSource(); src.buffer = buf; src.connect(low); src.start(0, t); zero = c.currentTime - t;
    },
    stop() { if (dead) return; dead = true; forget("./tv/cm.mp3"); gain.gain.setTargetAtTime(0, c.currentTime, 0.12); setTimeout(() => { quiet(); gain.disconnect(); }, 600); },
  };
}
