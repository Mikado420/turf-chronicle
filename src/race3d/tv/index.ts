// 3D中継の入口。部品（chukei.js・mae.js など）は window でつながっているので、外からはここだけを使う
import type { Race } from "../../core/types";
import type { TvRace } from "../../game/chukei";
import type { Stage, StageHorse } from "../stage";
import { keep, sweep, type Node3d } from "./katazuke";
import type { Haikei } from "./haikei";
import type { Mae } from "./mae";
import type { CmFilm, CmPlay } from "./cmplay";

export type { Basho, Haikei } from "./haikei";
export type Rep = TvRace;
export type Rider = StageHorse;
export interface Info { en: string; no: string; mark: number; full?: string; kai?: number }
export type TvStage = Stage & { sc: Node3d; H: object[]; time: string; px: number; canvas: HTMLCanvasElement; tk: { sweep(r: object): void }; setTime(): void; r: { info: { memory: { geometries: number; textures: number } } } };
interface Mark { n: number; fps: number; T: number; marks: [string, number, number][] }
interface Ck { st: TvStage; out: HTMLCanvasElement; baba: number; mado(on: boolean): void; yasumu(): void; mob: (on: boolean) => void; crew: unknown; obi: number; me?: Me }
/** レース中の主な絵のカメラ。m＝世界から画面、top＝上に別の絵が出ている高さ、fade＝前の場面が残っている濃さ、w＝映っている横幅（m） */
interface Me { m: { elements: number[] }; /** 上の細い絵（全頭）のカメラ */ t?: { elements: number[] }; top: number; fade: number; on: boolean; w: number }
declare global {
  interface Window {
    LIVEPLAY: boolean; FDIR: string; CK: Ck;
    load(rep: Rep, horses: Rider[], o: { month: number; px: number; fine: number }): void;
    band(hs: object[], o: Info): void; info(): Mark; paint(i: number, dt: number, warm?: number): void; pix(px: number): void;
  }
}
export type Quality = "auto" | "light" | "high";
export interface OpenOptions { rep: Rep; horses: Rider[]; info: Info; race: Race; month: number; going: number; quality: Quality; width: number; /** 描けなくなった（端末が3Dを取り上げた） */ onLost: () => void }

const FINE = 3, PX = 1.5, LIGHT = 7; // LIGHT＝影・陰・もやを描かない段階（stage.js の LV）
/** 毎秒60コマより細かくは描かない（120コマの画面で、描く量が2倍になるのを防ぐ）。10ミリ秒たっていなければ描かない */
const KOMA = 10;
/** 画面に出す入れ物。3Dの絵をじかに置き、その上に帯を描く透明な紙を重ねる（CMは紙を使わない） */
function mado(kami: boolean): HTMLDivElement {
  const { st, out } = window.CK, box = document.createElement("div");
  for (const c of kami ? [st.canvas, out] : [st.canvas]) { c.removeAttribute("class"); c.style.cssText = "position:absolute;left:0;top:0;width:844px;height:390px;display:block"; box.append(c); }
  window.CK.mado(true); return box;
}
/** 閉じたあとの片づけ。大きな描き込み先と絵を、次に使うときまで手放す */
function yasumu(P: Parts) { const { CK } = window; CK.mado(false); sweep(CK.st.sc); CK.st.tk.sweep(CK.st.r); P.mae.karaniuru(); CK.yasumu(); }
type Parts = { mae: typeof import("./mae"); tenki: typeof import("./tenki") };
let parts: Promise<Parts> | null = null, dead = false, onLost: (() => void) | null = null, now: { close(): void } | null = null, opened = false;

/** 部品を読む。1回だけ */
export function ready(): Promise<Parts> {
  if (dead) return Promise.reject(new Error("3Dを描けなくなった"));
  return (parts ??= (async () => {
    window.LIVEPLAY = true; window.FDIR = "./tv/f/";
    await import("./chukei.js"); const { CK } = window; CK.out.remove();
    CK.st.canvas.addEventListener("webglcontextlost", () => { dead = true; onLost?.(); });
    return { tenki: await import("./tenki.js"), mae: await import("./mae.js") };
  })());
}

/** 1つのレースの中継。t はレースの秒（発走が0。発走前は負） */
export class Show {
  readonly canvas = mado(true); readonly pre: number; readonly end: number; readonly T: number;
  /** 枠入りが始まる秒と、飛ばしたときに進む秒 */
  readonly gate: number; readonly near = -5.2; t: number;
  private I = window.info(); private was = false; private prev = -1; private tame = 0; private px: number; private slow = 0; private cut = false; private closed = false;
  constructor(private P: Parts, readonly M: Mae, private o: OpenOptions, px: number) {
    this.px = px; this.pre = M.dur; this.T = this.I.T; this.end = Math.min(this.I.n - 2, Math.round((this.T + 16) * this.I.fps)) / this.I.fps - 1; this.t = -this.pre - 1;
    this.gate = (M.S.find(q => q.id === "gate")?.t ?? 0) - this.pre - 1;
    if (o.quality === "light") this.lighten();
  }
  /** 今の場面の名前（発走前は mae.js、レース中は chukei.js の場面） */
  get scene(): string { const z = this.t + 1 + this.pre; return this.t < -1 ? this.M.S.filter(q => q.t <= z).at(-1)?.id ?? "" : this.I.marks.filter(q => q[1] <= this.t).at(-1)?.[0] ?? ""; }
  /** 下の情報の帯の上端（画面の高さ390のうち）。出ていなければ0 */
  get band(): number { return window.CK.obi; }
  /** k 番目の馬の騎手の頭の上（画面844×390の中の位置と、馬の高さ）。映っていなければ null */
  atama(k: number): { x: number; y: number; h: number } | null {
    const M = window.CK.me, p = window.CK.st.H[k] as { x: number; y: number; z: number; yaw: number } | undefined;
    if (!M || !p || !M.on || M.fade > 0.3 || this.t < -1 || p.x > 9e4) return null;
    const X = p.x + Math.cos(p.yaw) * 0.6, Z = p.z - Math.sin(p.yaw) * 0.6; // 頭は、馬の真ん中より少し前
    const see = (e: number[], y0: number, top: number, low: number) => {
      const at = (y: number) => { const w = e[3]! * X + e[7]! * y + e[11]! * Z + e[15]!; return w <= 0.1 ? null : [((e[0]! * X + e[4]! * y + e[8]! * Z + e[12]!) / w + 1) * 422, (1 - (e[1]! * X + e[5]! * y + e[9]! * Z + e[13]!) / w) * 195 + y0] as const; };
      const a = at(p.y + 2.5), b = at(p.y); return !a || !b || a[0] < 8 || a[0] > 836 || a[1] < top || a[1] > low ? null : { x: a[0], y: a[1], h: b[1] - a[1] };
    };
    // 2分割の間は、下の絵に映っていなければ、上の細い絵（画面の36%の所から切り出した物）の馬に付ける
    return see(M.m.elements, 0, M.top ? M.top + 4 : 24, 380) ?? (M.top > 90 && M.t ? see(M.t.elements, M.top - 97.5 - 140.4, 22, M.top) : null);
  }
  mark(id: string): number { return this.I.marks.find(q => q[0] === id)?.[1] ?? 1e9; }
  /** 影・陰・もやを描かない */
  private lighten() { this.cut = true; window.CK.st.level(LIGHT); this.px = 1.05; window.pix(this.px); this.prev = -1; }
  private show(dt: number, warm = 0) {
    if (this.t < -1) { this.was = true; const q = this.t + 1 + this.pre; for (let k = warm ? 2 : 0; k >= 0; k--) this.P.mae.paint(this.M, Math.max(0, q), dt); this.prev = -1; return; }
    if (this.was) { this.was = false; this.P.mae.leave(); warm = 2; }
    const i = Math.round(Math.min(this.end + 1, this.t + 1) * this.I.fps); if (i !== this.prev || warm) window.paint(i, dt, warm); this.prev = i;
  }
  /** その秒へ移る（場面が切り替わったことにして描く） */
  seek(t: number) { if (this.closed) return; this.t = t; this.prev = -1; this.show(1 / 60, 2); }
  /** 1コマ進める。ms は前のコマからの時間 */
  step(ms: number) {
    if (this.closed) return; this.t = Math.min(this.end, this.t + Math.min(0.5, ms / 1000)); // 重い端末でも、時計は実際の時間どおりに進める
    this.tame += ms; if (this.tame < KOMA && this.t < this.end) return; const d = this.tame; this.tame = 0; this.karuku(d); this.show(Math.min(0.1, d / 1000));
  }
  /** 重い端末で、描く前に絵の細かさを下げる（描いたあとに変えると、そのコマが消える） */
  private karuku(ms: number) {
    if (this.o.quality === "high" || ms > 500) return;
    // 重い端末：絵を粗くする → 毎秒20コマに届かなければ影・陰・もやを切る → それでもだめなら、いちばん粗い絵で続ける
    const low = !this.cut && this.px > 0.75;
    if (ms <= (low ? 36 : 50)) { this.slow = Math.max(0, this.slow - 0.5); return; }
    if (++this.slow <= (this.cut ? 60 : 20)) return;
    this.slow = 0; if (low) { this.px = Math.max(0.75, this.px * 0.82); window.pix(this.px); this.prev = -1; } else if (!this.cut) this.lighten(); else if (this.px > 0.55) { this.px = Math.max(0.55, this.px * 0.8); window.pix(this.px); this.prev = -1; }
  }
  /** やめて片づける */
  close() {
    if (this.closed) return; this.closed = true; if (now === this) { now = null; onLost = null; }
    if (!dead) { keep(window.CK.st.sc); this.P.mae.leave(); } window.CK.crew = null; this.canvas.remove(); if (!dead) yasumu(this.P);
  }
  get memory() { const { geometries, textures } = window.CK.st.r.info.memory; return { geometries, textures }; }
}

export async function open(o: OpenOptions): Promise<Show> {
  const P = await ready(), { CK } = window; now?.close(); keep(CK.st.sc); P.mae.leave();
  const px = o.quality === "light" ? 1.05 : o.quality === "high" ? Math.min(1.5, Math.max(1.2, o.width / 844)) : Math.min(1.5, Math.max(1, o.width / 844));
  CK.baba = o.going; window.load(o.rep, o.horses, { month: o.month, px, fine: FINE }); P.tenki.weather(CK.st, o.race, o.month, o.going);
  window.band(o.rep.H.map((h, i) => ({ no: h.no, odds: h.odds, silk: o.horses[i]!.silk })), o.info);
  CK.mob = P.mae.walkersOn; const s = new Show(P, P.mae.build(o.rep, o.horses, o.info), o, px); sweep(CK.st.sc); CK.st.tk.sweep(CK.st.r); now = s; opened = true; onLost = o.onLost; return s;
}

/** レースのCM。t は始まりからの秒 */
export class CmShow {
  readonly canvas = mado(false); t = 0; private tame = 0; private slow = 0; private closed = false;
  constructor(private P: Parts, private play: CmPlay, readonly end: number, private o: { quality: Quality; onSlow: () => void }, private px: number) {}
  seek(t: number) { if (this.closed) return; this.t = t; this.play.show(t, 0); }
  step(ms: number) {
    if (this.closed) return; const dt = Math.min(0.4, ms / 1000); this.t = Math.min(this.end, this.t + dt); // 競馬場を替えるコマは長いので、曲から遅れないよう多めに進める
    this.tame += ms; if (this.tame < KOMA && this.t < this.end) return; const d = this.tame; this.tame = 0; this.karuku(d); if (!this.closed) this.play.show(this.t, Math.min(0.1, d / 1000));
  }
  private karuku(ms: number) {
    if (this.o.quality === "high" || ms > 500) return;
    // 重い端末：絵を粗くする → それでもだめなら、絵と字だけの版
    const low = this.px > 0.75; if (ms <= (low ? 36 : 50)) { this.slow = Math.max(0, this.slow - 0.5); return; }
    if (++this.slow <= 20) return; this.slow = 0; if (low) { this.px = Math.max(0.75, this.px * 0.82); window.CK.st.setPixels(this.px); } else this.o.onSlow();
  }
  close() {
    if (this.closed) return; this.closed = true; if (now === this) { now = null; onLost = null; }
    if (!dead) { this.play.close(); keep(window.CK.st.sc); this.P.mae.leave(); } this.canvas.remove(); if (!dead) yasumu(this.P);
  }
}
export async function openCm(o: CmFilm & { quality: Quality; width: number; onSlow: () => void }): Promise<CmShow> {
  const P = await ready(), { CK } = window, { CmPlay } = await import("./cmplay"); now?.close(); keep(CK.st.sc); P.mae.leave();
  const px = o.quality === "high" ? Math.min(1.5, Math.max(1.2, o.width / 844)) : Math.min(1.5, Math.max(1, o.width / 844));
  CK.baba = 0;
  const s = new CmShow(P, new CmPlay({ ...o, px }), o.cuts.at(-1)!.b, o, px); sweep(CK.st.sc); CK.st.tk.sweep(CK.st.r); now = s; opened = true; onLost = o.onSlow; return s;
}

/** 画面の背景を1枚描いて、絵の場所（blob:）を返す。中継の途中と、まだ1回も中継を開いていないとき（部品がそろわない）は null */
export async function haikei(o: Haikei): Promise<string | null> {
  if (!parts || !opened || dead || now) return null;
  const P = await parts, { CK } = window, { prepare } = await import("./haikei");
  if (now || dead) return null;
  keep(CK.st.sc); P.mae.leave(); const draw = await prepare(o, CK.st, PX);
  if (now || dead) return null; // 読んでいる間に中継が始まった
  CK.out.width = 844 * PX; CK.out.height = 390 * PX;
  try { draw(); } finally { P.mae.leave(); sweep(CK.st.sc); CK.st.tk.sweep(CK.st.r); }
  const blob = await new Promise<Blob | null>(f => CK.out.toBlob(f, "image/jpeg", 0.9));
  if (!now && !dead) yasumu(P);
  return blob && URL.createObjectURL(blob);
}
