// 効果音（木と紙）。押せる物はすべて、押した物に合う音を鳴らす。音のファイルは se/（作り方は tools/oto.py。同じ名前で置きかえれば差し替わる）
import type { Net } from "../tsunagu";
import { GAIN, soundConfig } from "./audio";

export type Oto = "osu" | "kimeru" | "modoru" | "mekuru" | "shirushi" | "kau" | "dame" | "ok" | "zenin" | "nokori" | "byo" | "seri" | "rakusatsu" | "atari" | "kachi" | "imyo";
const URLS = import.meta.glob<string>("./se/*.mp3", { eager: true, import: "default", query: "?url" });
/** 用意してある音の名前 */
export const ARU = Object.keys(URLS).map(p => /(\w+)\.mp3$/.exec(p)![1]!).sort();
const LOUD = 0.8;

// レースや曲の出口は「途切れにくさ」が先で、少し遅れて鳴る。効果音は指に合わせたいので、出口を分ける
let ctx: AudioContext | undefined, out: GainNode;
const ready = new Map<string, { buf: AudioBuffer; from: number }>();
/** 頭の無音の長さ（秒）。mp3 は頭に少し無音が付く */
const head = (b: AudioBuffer): number => { const d = b.getChannelData(0); let i = 0; while (i < d.length && Math.abs(d[i]!) < 0.004) i++; return Math.max(0, i / b.sampleRate - 0.001); };

/** 起動のあとで1回。音を読んでおき、押す所すべてに音を付ける */
export function startOto(): void {
  if (typeof AudioContext === "undefined") return;
  try { ctx = new AudioContext({ latencyHint: "interactive" }); } catch { return; }
  const c = ctx; out = c.createGain(); out.connect(c.destination);
  for (const [path, url] of Object.entries(URLS)) void fetch(url).then(r => r.arrayBuffer()).then(a => c.decodeAudioData(a)).then(buf => ready.set(/(\w+)\.mp3$/.exec(path)![1]!, { buf, from: head(buf) })).catch(() => { /* 読めない音は鳴らさない */ });
  document.addEventListener("click", e => { const b = button(e.target); if (b && !("oshi" in b.dataset)) tap(b); }, true); // oshi の付いた物は、指を離したときに useOshi が鳴らす
  document.addEventListener("pointerdown", e => { const b = button(e.target); if (b?.matches(":disabled")) oto("dame"); }, true);
  document.addEventListener("visibilitychange", () => { if (document.hidden) void c.suspend().catch(() => {}); else if (woke) void c.resume().catch(() => {}); });
}
const button = (t: EventTarget | null): HTMLElement | null => (t instanceof Element ? t.closest<HTMLElement>("button, [role=button]") : null);

let woke = false; // 一度でも触ったか。スマホは、触ったときにしか音を始められない
export function oto(name: Oto, after = 0): void {
  const s = soundConfig(), x = ready.get(name);
  if (!ctx || !x || s.mute || !s.se || document.hidden) return;
  if (ctx.state !== "running") { if (!woke) return; void ctx.resume().catch(() => {}); }
  const q = ctx.createBufferSource(); q.buffer = x.buf; q.connect(out); out.gain.value = (GAIN[s.se] ?? 1) * LOUD;
  q.start(ctx.currentTime + after, x.from);
}
/** 押した物に合う音を鳴らす */
export function tap(e: HTMLElement): void {
  woke = true;
  const name = otoOf({ oto: e.dataset.oto, cls: e.className, text: (e.getAttribute("aria-label") ?? e.textContent ?? "").trim(), back: !!e.querySelector(".bk") });
  if (name) oto(name);
}

const MODORU = /^(やめる|戻る|閉じる|取り消す|とじる|降りる|下げる|[×‹]|-\d+)$|(から|へ|に|を)戻る$|^OKを取り消す$/, KAU = /^(買う|売る|手放す|建てる|広げる|種付けする|印どおりに買う|買い目に入れる)$/;
/** 音の決め方。data-oto で名指しした物が先、次に言葉、最後に見た目（赤と金のボタンは決定、板の切り替えは紙） */
export function otoOf(b: { oto?: string; cls: string; text: string; back?: boolean }): Oto | null {
  if (b.oto) return b.oto === "none" ? null : (b.oto as Oto);
  if (b.back || MODORU.test(b.text)) return "modoru";
  if (KAU.test(b.text)) return "kau";
  if (/\bb-(aka|kin)\b/.test(b.cls)) return "kimeru";
  if (/\b(y-tab|y-type|kk-row|y-only|osu2)\b/.test(b.cls)) return "mekuru";
  return "osu";
}

/** つながりの前の状態と比べて、鳴らす音 */
export function netOto(a: Net | undefined, b: Net | undefined): Oto | null {
  if (!a || !b || a.phase !== "prep") return null;
  const on = (n: Net) => (n.others ?? []).filter(o => !o.miru), oks = (n: Net) => on(n).filter(o => o.ok).length;
  if (b.phase !== "prep") return on(a).length || a.done ? "zenin" : null; // 準備が終わって、締め切りへ進んだ
  if ((b.done && !a.done) || (a.week === b.week && oks(b) > oks(a))) return "ok";
  return null;
}
