// 愛馬の名前の声。名付けたときに外部のサービス（tts.quest）の VOICEVOX:玄野武宏 で作り、端末に残す
import { get, set } from "idb-keyval";
import { useSyncExternalStore } from "react";
import { CONFIG } from "../../config";
import { soundConfig } from "./audio";
import { RATE, faster, level, trim } from "./wave";

/** 作る場所。変えるときは、この関数だけを差し替える。speaker：11=ノーマル、39=喜び */
async function synth(text: string, speaker: number): Promise<ArrayBuffer> {
  const ask = `https://api.tts.quest/v3/voicevox/synthesis?speaker=${speaker}&text=${encodeURIComponent(text)}`;
  let job: { success: boolean; retryAfter?: number; audioStatusUrl: string; mp3DownloadUrl: string } | undefined;
  for (let k = 0; k < 8 && !job; k++) {
    const r = await fetch(ask, { signal: AbortSignal.timeout(20000) }), j = await r.json();
    if (j.success) job = j; else if (r.status === 429) await wait(Math.min(60, j.retryAfter ?? 5) + 1); else throw new Error(`tts ${r.status}`);
  }
  if (!job) throw new Error("混んでいる");
  if (!/^https:\/\/[\w-]+\.tts\.quest\//.test(job.audioStatusUrl) || !/^https:\/\/[\w-]+\.tts\.quest\//.test(job.mp3DownloadUrl)) throw new Error("知らない宛先");
  for (let k = 0; k < 60; k++) {
    const s = await (await fetch(job.audioStatusUrl, { signal: AbortSignal.timeout(20000) })).json();
    if (s.isAudioError) throw new Error("作れなかった");
    if (s.isAudioReady) { const r = await fetch(job.mp3DownloadUrl, { signal: AbortSignal.timeout(30000) }); if (!r.ok) throw new Error(`mp3 ${r.status}`); return await r.arrayBuffer(); }
    await wait(2);
  }
  throw new Error("時間切れ");
}
const wait = (sec: number) => new Promise(r => setTimeout(r, sec * 1000));

export interface NameVoice { mid: Int16Array<ArrayBuffer>; hot: Int16Array<ArrayBuffer> }
export type NameState = "ready" | "making" | "waiting" | "off";
const key = (name: string) => `voice:${name}`, state = new Map<string, NameState>(), listeners = new Set<() => void>();
const put = (name: string, s: NameState) => { state.set(name, s); for (const f of listeners) f(); };
export const useNameState = (name: string): NameState | undefined => useSyncExternalStore(f => { listeners.add(f); return () => void listeners.delete(f); }, () => state.get(name));
export const ownVoice = (name: string): Promise<NameVoice | undefined> => get<NameVoice>(key(name)).catch(() => undefined);

async function make(name: string, speaker: number, speed: number): Promise<Int16Array<ArrayBuffer>> {
  const data = await synth(name, speaker), buf = await new OfflineAudioContext(1, 1, RATE).decodeAudioData(data);
  const a = level(faster(trim(buf.getChannelData(0)), speed));
  if (a.length < RATE * 0.2) throw new Error("声が入っていない");
  return Int16Array.from(a, v => Math.round(v * 32767));
}

let running = false, later: ReturnType<typeof setTimeout> | undefined, gap = 60, wanted: string[] = [];
/** 愛馬の名前を渡すと、まだない声を裏で1つずつ作る。だめなときは間をあけて、つながったらすぐ、もう一度試す */
export async function wantNames(names: string[]): Promise<void> {
  wanted = names;
  if (!CONFIG.koe) return; // 声を止めている間は、名前を外に送らない
  if (running || typeof OfflineAudioContext === "undefined") return;
  running = true; clearTimeout(later);
  try {
    for (let k = 0; k < wanted.length; k++) {
      const name = wanted[k]!;
      if (state.get(name) === "ready") continue;
      if (await ownVoice(name)) { put(name, "ready"); continue; }
      if (!soundConfig().names) { put(name, "off"); continue; }
      put(name, "making");
      try {
        const voice: NameVoice = { mid: await make(name, 11, 1.15), hot: await make(name, 39, 1.35) };
        await set(key(name), voice); put(name, "ready"); gap = 60;
      } catch {
        put(name, "waiting"); clearTimeout(later); later = setTimeout(() => void wantNames(wanted), gap * 1000); gap = Math.min(1800, gap * 2);
      }
    }
  } finally { running = false; }
}
if (typeof window !== "undefined") window.addEventListener("online", () => { gap = 60; void wantNames(wanted); });
