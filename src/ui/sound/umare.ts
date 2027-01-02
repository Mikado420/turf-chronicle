// 若駒の演出の曲。public/umare/oto-1〜3.mp3（作り方は tools/umare/oto.py）。頭は静かで、絵が開く所から広がる。途中で押されたら、そこへ飛ぶ
import { CONFIG } from "../../config";
import { audio, busOf, forget, sample } from "./audio";

export interface UmareOto { hajime(t: number): void; hiraku(t: number): void; owaru(): void }
export function umareOto(n: 1 | 2 | 3): UmareOto {
  const c = audio(), url = `./umare/oto-${n}.mp3`; if (!c) return { hajime() {}, hiraku() {}, owaru() {} };
  let now: { src: AudioBufferSourceNode; gain: GainNode } | null = null, dead = false, zero = -1;
  const all = sample(url);
  const kesu = (sec: number) => { const a = now; now = null; if (!a) return; a.gain.gain.setTargetAtTime(0, c.currentTime, sec / 3); setTimeout(() => { try { a.src.stop(); } catch { /* もう止まっている */ } a.gain.disconnect(); }, sec * 1000); };
  const nagasu = (t: number) => { zero = c.currentTime - t; void all.then(b => { const at = c.currentTime - zero; if (dead || !b || c.state !== "running" || Math.abs(at - t) > 2 || at >= b.duration) return; kesu(.25); const src = c.createBufferSource(), gain = c.createGain(); src.buffer = b; gain.gain.value = CONFIG.nisshi.vol; src.connect(gain).connect(busOf("music")); src.start(0, at); now = { src, gain }; }); };
  return { hajime: nagasu, hiraku(t) { if (zero >= 0 && c.currentTime - zero < t) nagasu(t); }, owaru() { if (dead) return; dead = true; forget(url); kesu(.9); } };
}
