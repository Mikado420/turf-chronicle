// 実況の声。文と名前の音を並べて、続けて鳴らす
import type { Cue } from "../../game/captions";
import { bare } from "../../game/captions";
import { UNITS, hasVoice, partId, splitName, unitsOf, voiceId } from "../../game/voices";
import { audio, busOf, duck, forget, sample } from "./audio";
import { ownVoice } from "./names";
import { RATE, overlap, trim } from "./wave";

const FILES = "./voice/", clips = new Map<string, Promise<AudioBuffer | null>>();
const toBuffer = (a: Float32Array<ArrayBuffer>, rate: number): AudioBuffer => { const b = audio()!.createBuffer(1, Math.max(1, a.length), rate); b.copyToChannel(a, 0); return b; };
const tidy = (b: AudioBuffer | null) => (b ? toBuffer(trim(b.getChannelData(0), b.sampleRate) as Float32Array<ArrayBuffer>, b.sampleRate) : null);
/** 前後を切った音。元の音は残さない */
const cut = async (url: string) => { const b = tidy(await sample(url)); if (b) forget(url); return b; };
/** 残しておく声の数。レースが終わったら、古い物から手放す（1つ約0.15MB） */
const KEEP = 120;
const karuku = () => { forget(`${FILES}units0.mp3`, `${FILES}units1.mp3`); for (const id of clips.keys()) { if (clips.size <= KEEP) break; clips.delete(id); } };
const keep = (id: string, make: () => Promise<AudioBuffer | null>) => { let p = clips.get(id); if (p) { clips.delete(id); clips.set(id, p); } else { p = make().catch(() => null).then(b => { if (!b) clips.delete(id); return b; }); clips.set(id, p); } return p; };

const line = (text: string, hot: boolean) => keep(voiceId(text, hot), () => cut(`${FILES}${voiceId(text, hot)}.mp3`));

/** 1音ずつつないだ名前。並びは voice/make.py が作った一覧（units0/1.json）のとおり */
async function joined(name: string, hot: boolean): Promise<AudioBuffer | null> {
  const k = hot ? 1 : 0, [sheet, info] = await Promise.all([sample(`${FILES}units${k}.mp3`), fetch(`${FILES}units${k}.json`).then(r => (r.ok ? (r.json() as Promise<{ slot: number; head: number; mark: number; size: number[] }>) : null))]);
  if (!sheet || !info) return null;
  const a = sheet.getChannelData(0), R = sheet.sampleRate; let m = 0; while (m < R && Math.abs(a[m]!) < 0.4) m++; // 合図の位置で、端末ごとのずれを直す
  const shift = m >= R ? 0 : m / R - info.mark, parts = unitsOf(name).map((u, i) => {
    const at = UNITS.indexOf(u) + (i === 0 ? UNITS.length : 0), len = info.size[at];
    if (!UNITS.includes(u) || !len) return new Float32Array(Math.round(R * 0.09));
    const from = Math.round((info.head + info.slot * at + shift) * R); return a.slice(from, from + Math.round(len * R));
  });
  return toBuffer(overlap(parts, Math.round(R * 0.012)) as Float32Array<ArrayBuffer>, R);
}

/** 前半と後半をつないだ名前（架空馬） */
async function halves(name: string, hot: boolean): Promise<AudioBuffer | null> {
  const two = splitName(name); if (!two) return null;
  const [a, b] = await Promise.all(([["head", two[0]], ["tail", two[1]]] as const).map(([part, text]) => cut(`${FILES}${partId(part, text, hot)}.mp3`)));
  return a && b ? toBuffer(overlap([a.getChannelData(0), b.getChannelData(0)], Math.round(a.sampleRate * 0.03)) as Float32Array<ArrayBuffer>, a.sampleRate) : null;
}

/** 馬の名前。愛馬は端末に残した声、ほかの馬は先に作った声。架空馬は前半と後半をつなぐ。どれもなければ1音ずつ */
export async function nameClip(name: string, hot: boolean, mine: boolean): Promise<AudioBuffer | null> {
  if (!mine && hasVoice(name)) { const made = await (splitName(name) ? keep(`h${hot}${name}`, () => halves(name, hot)) : line(name, hot)); if (made) return made; }
  const own = await ownVoice(name); // 愛馬と、ほかの馬主の愛馬
  if (own) return keep(`o${hot}${name}`, async () => toBuffer(Float32Array.from(hot ? own.hot : own.mid, v => v / 32767), RATE));
  return keep(`j${hot}${name}`, () => joined(name, hot));
}

export interface Caster { at: (t: number) => void; stop: () => void; busy: () => boolean }
/** cues を時刻どおりに読む。遅れた文は飛ばし、must の文は前の声を止めてでも言う */
export function caster(cues: Cue[], name: (i: number) => string, mine: (i: number) => boolean): Caster {
  const load = (x: string | number, hot: boolean) => (typeof x === "number" ? nameClip(name(x), hot, mine(x)) : bare(x) ? line(bare(x), hot) : Promise.resolve(null));
  const ready = new Map<Cue, (AudioBuffer | null)[]>(); let live = true;
  void (async () => { for (const c of cues) { if (!live) return; const got = Promise.all(c.say.map(x => load(x, c.hot))); void got.then(b => ready.set(c, b)); if (cues.indexOf(c) % 4 === 3) await got; } })(); // 早い文から順にそろえる
  let done = -Infinity, until = 0, playing: { node: AudioBufferSourceNode; gain: GainNode }[] = [];
  const hush = () => { const c = audio(); if (!c) return; for (const p of playing) { p.gain.gain.setTargetAtTime(0, c.currentTime, 0.02); try { p.node.stop(c.currentTime + 0.1); } catch { /* もう終わっている */ } } playing = []; until = 0; };
  const speak = (cue: Cue) => {
    const c = audio(), parts = ready.get(cue); if (!c || c.state !== "running" || !parts) return;
    if (parts.some((b, k) => !b && typeof cue.say[k] === "number")) return; // 名前が欠けた文は言わない
    if (cue.must) hush(); else if (until - c.currentTime > 1) return;
    let t = Math.max(c.currentTime + 0.02, until ? until + 0.06 : 0);
    cue.say.forEach((x, k) => {
      const b = parts[k]; if (!b) return;
      const node = c.createBufferSource(), gain = c.createGain(); node.buffer = b; node.connect(gain).connect(busOf("voice"));
      if (typeof x === "string" && /^[、。]/.test(x)) t += 0.12;
      node.start(t); playing.push({ node, gain }); node.onended = () => { playing = playing.filter(p => p.node !== node); };
      t += b.duration - 0.02 + (typeof x === "string" && /[、。！]$/.test(x) && k + 1 < cue.say.length ? 0.1 : 0);
    });
    until = t;
  };
  const busy = () => { const c = audio(); return !!c && until > c.currentTime; };
  return {
    at(t) { duck(busy()); const due = cues.filter(c => c.t > done && c.t <= t); if (!due.length) return; done = t; const cue = [...due].reverse().find(c => t - c.t < (c.must ? 2 : 1)); if (cue) speak(cue); },
    stop() { live = false; hush(); duck(false); karuku(); },
    busy,
  };
}

/** 名付けたあとの試し聴き */
export async function tryName(name: string): Promise<void> {
  const c = audio(); if (!c) return; void c.resume();
  const parts = await Promise.all([line("外から", true), nameClip(name, true, true), line("が来た！", true)]); let t = c.currentTime + 0.05;
  for (const b of parts) if (b) { const n = c.createBufferSource(); n.buffer = b; n.connect(busOf("voice")); n.start(t); t += b.duration - 0.02; }
}
