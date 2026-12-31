// 音の出口。実況・歓声・足音・音楽の4つの音量と、端末ごとの設定
import { useSyncExternalStore } from "react";
import { CONFIG } from "../../config";

export type Bus = "voice" | "crowd" | "hoof" | "music";
export interface SoundConfig { se: number; voice: number; crowd: number; hoof: number; mute: boolean; names: boolean; music: number; quality: "auto" | "light" | "high"; jikkyo: "both" | "text" | "voice" } // 音量は 0〜3、se=効果音（出口は oto.ts）、names=愛馬の名前の声を作るか、quality=3D中継の画質、jikkyo=実況の出し方（声のスイッチを入れたときだけ選べる）
export const showsText = (s: SoundConfig): boolean => !CONFIG.koe || s.jikkyo !== "voice";
export const playsVoice = (s: SoundConfig): boolean => CONFIG.koe && s.jikkyo !== "text";
const KEY = "turf-sound", FIRST: SoundConfig = { se: 2, voice: 3, crowd: 2, hoof: 2, mute: false, names: true, music: 2, quality: "auto", jikkyo: "both" };
/** 切・小・中・大 の大きさ */
export const GAIN = [0, 0.35, 0.65, 1];

let config: SoundConfig = FIRST;
try { config = { ...FIRST, ...JSON.parse(localStorage.getItem(KEY) ?? "{}") }; } catch { /* 読めなければ、はじめの設定 */ }
const listeners = new Set<() => void>();
export const soundConfig = (): SoundConfig => config;
export const useSound = (): SoundConfig => useSyncExternalStore(f => { listeners.add(f); return () => void listeners.delete(f); }, () => config);

let ctx: AudioContext | undefined, master: GainNode, under: GainNode;
const bus = {} as Record<Bus, GainNode>;
const apply = () => { if (!ctx) return; const t = ctx.currentTime; for (const b of ["voice", "crowd", "hoof", "music"] as const) bus[b].gain.setTargetAtTime(GAIN[config[b]] ?? 1, t, 0.05); master.gain.setTargetAtTime(config.mute ? 0 : 1, t, 0.03); };

export function setSound(patch: Partial<SoundConfig>): void {
  config = { ...config, ...patch };
  try { localStorage.setItem(KEY, JSON.stringify(config)); } catch { /* この起動の間だけ効く */ }
  apply(); for (const f of listeners) f();
}

/** 音の土台。使えない端末では undefined（音なしで遊べる） */
export function audio(): AudioContext | undefined {
  if (ctx || typeof AudioContext === "undefined") return ctx;
  try { ctx = new AudioContext({ latencyHint: "playback" }); } catch { return undefined; }
  master = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); // 重なったときに割れないようにする
  comp.threshold.value = -10; comp.ratio.value = 6; comp.attack.value = 0.004; comp.release.value = 0.2;
  const last = ctx.createGain(); last.gain.value = 0.6; // 圧縮で持ち上がる分を戻し、最大でも割れない大きさにする
  master.connect(comp).connect(last).connect(ctx.destination);
  under = ctx.createGain(); under.connect(master); // 歓声と足音は、実況が話している間だけ下げる
  const front = ctx.createGain(); front.gain.value = CONFIG.oto.voice; front.connect(master);
  for (const b of ["voice", "crowd", "hoof", "music"] as const) { bus[b] = ctx.createGain(); bus[b].connect(b === "voice" ? front : b === "music" ? master : under); }
  apply();
  return ctx;
}
export const busOf = (b: Bus): GainNode => bus[b];
let low = false;
/** 実況が話している間だけ、歓声と足音を下げる */
export function duck(on: boolean): void { if (!ctx || on === low) return; low = on; under.gain.setTargetAtTime(on ? CONFIG.oto.duck : 1, ctx.currentTime, on ? 0.08 : 0.45); }

/** スマホでは、画面を触ったときにしか音を始められない。閉じている間は止める */
export function wakeOnTouch(): void {
  const wake = () => { const c = audio(); if (c && c.state !== "running" && !document.hidden) void c.resume().catch(() => {}); };
  for (const e of ["pointerup", "touchend", "keydown"]) window.addEventListener(e, wake, { passive: true });
  document.addEventListener("visibilitychange", () => { if (!ctx) return; if (document.hidden) void ctx.suspend().catch(() => {}); else wake(); });
}

const files = new Map<string, Promise<AudioBuffer | null>>();
/** 音のファイルを読む。なければ null */
export function sample(url: string): Promise<AudioBuffer | null> {
  const old = files.get(url); if (old) return old;
  const p = (async () => {
    const c = audio(); if (!c) return null;
    const r = await fetch(url); if (r.status === 404) return null; if (!r.ok) throw new Error(String(r.status));
    return await c.decodeAudioData(await r.arrayBuffer());
  })().catch(() => { files.delete(url); return null; }); // 通信の失敗は、次にもう一度試す
  files.set(url, p);
  return p;
}
/** ほどいた音を手放す（音はほどくと元の10〜30倍の大きさになる。次に使うときは読み直す） */
export function forget(...urls: string[]): void { for (const u of urls) files.delete(u); }
