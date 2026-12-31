// 部品の絵を描いて、要素の後ろに敷くキャンバスにする。大きさ・種類・見た目が同じなら使い回す
import { E, fuku, type EName } from "./e";
import { GRADE, RING, WAKU, canvas, kit, pen, type Kit, type Src } from "./kit";

export type Kind = "kuro" | "aka" | "kin" | "gin" | "paper" | "photo" | "waku" | "tag" | "tile" | "ring";
export type Kinzoku = keyof typeof RING | "ok";
/** 見た目。m 金属の色／cut 右端の斜め／line 金属の線の太さ（0で無し）／hot 左から赤い光／thin 細い金の枠／n 枠番・格・色／e 縁の色／d 輪の中の絵／im・src 写真と切り出す所／iro 輪の面の色／fuku 勝負服の柄 */
export interface Mitame { m?: Kinzoku; cut?: number; line?: number; hot?: boolean; thin?: boolean; n?: string | number; e?: string; d?: EName; im?: string; src?: Src; iro?: string; fuku?: number; fukuIro?: readonly [string, string] }
export interface Box { x: number; y: number; w: number; h: number }

export const M = 16; // 影のための余白
const MAX = 240; // 使い回す絵の数の上限

declare global { interface Window { __bu?: number } }

const images = new Map<string, Promise<HTMLImageElement>>(), done = new Map<string, HTMLImageElement>();
/** 絵を読む（同じ絵は1回だけ）。読めなければ、次に使うときにもう一度読む */
export function loadImage(url: string): Promise<HTMLImageElement> {
  let p = images.get(url);
  if (!p) {
    p = new Promise<HTMLImageElement>((ok, ng) => { const i = new Image(); i.onload = () => { done.set(url, i); ok(i); }; i.onerror = () => { images.delete(url); ng(new Error(url)); }; i.src = url; });
    images.set(url, p);
  }
  return p;
}
export const imageOf = (url?: string): HTMLImageElement | undefined => (url ? done.get(url) : undefined);

/** 1つの画面ぶんの道具と、描いた絵 */
export class Fude {
  private kit: Kit;
  private store = new Map<string, HTMLCanvasElement>();
  constructor(bg: CanvasImageSource, readonly K: number) { this.kit = kit(bg, K); }

  /** 絵を1枚もらう。同じ物があれば描かない。使われている最中なら写しを渡す */
  get(b: Kind, o: Mitame, r: Box): HTMLCanvasElement {
    // すりガラスは奥の景色が場所で変わるので、黒い板と金の枠だけは場所も見分けに入れる
    const glass = b === "kuro" || b === "aka" || b === "kin", f = (v: number) => Math.round(v * 2) / 2;
    const key = JSON.stringify([b, o, f(r.w), f(r.h), glass && [f(r.x), f(r.y)], !o.im || !!imageOf(o.im)]);
    let c = this.store.get(key);
    if (!c) {
      c = this.draw(b, o, r);
      this.store.set(key, c);
      if (this.store.size > MAX) this.store.delete(this.store.keys().next().value!);
    } else if (c.parentNode) {
      const t = canvas(c.width, c.height);
      pen(t).drawImage(c, 0, 0); t.style.cssText = c.style.cssText; t.className = c.className;
      return t;
    }
    return c;
  }

  /** 画面を離れたら捨てる */
  drop() { for (const c of [...this.store.values(), this.kit.bl, this.kit.nz]) c.width = c.height = 0; this.store.clear(); }

  private draw(b: Kind, o: Mitame, { x, y, w, h }: Box): HTMLCanvasElement {
    if (import.meta.env.DEV) window.__bu = (window.__bu ?? 0) + 1;
    const { K } = this, kt = this.kit, c = canvas((w + 2 * M) * K, (h + 2 * M) * K), g = pen(c);
    c.className = "bg"; c.style.cssText = `left:${-M}px;top:${-M}px;width:${w + 2 * M}px;height:${h + 2 * M}px`;
    g.scale(K, K); g.translate(M - x, M - y); kt.on(g);
    const metal = o.m && o.m !== "ok" ? RING[o.m] : RING.gin, cut = o.cut ?? 0, n = String(o.n ?? "");
    if (b === "kuro" || b === "aka") kt.bar(x, y, w, h, { tone: b, cut, metal: b === "aka" ? RING.kin : metal, line: o.line });
    if (b === "kuro" && o.hot) { g.fillStyle = kt.lin(x, 0, x + w * .7, 0, [[0, "rgba(226,56,40,.62)"], [1, "rgba(226,56,40,0)"]]); g.fillRect(x, y + 1.3, w, h - 2.6); }
    if (b === "kin") kt.frame(x, y, w, h, o.thin);
    if (b === "gin") kt.gin(x, y, w, h, { cut });
    if (b === "paper") kt.paper(x, y, w, h);
    if (b === "photo") kt.photo(x, y, w, h, imageOf(o.im), o.src);
    if (b === "waku") kt.tile(x, y, w, h, WAKU[+n] ?? WAKU[1]!, { edge: n === "1" ? "#8a9199" : null });
    if (b === "tag") kt.tile(x, y, w, h, GRADE[n] ?? n, { cut: 3 });
    if (b === "tile") kt.tile(x, y, w, h, n, { edge: o.e });
    if (b === "ring") kt.ring(x + w / 2, y + h / 2, w / 2, {
      metal: o.m === "ok" ? ["#eafff0", "#2f8f51", "#8fe0a8", "#0f4a26"] : metal,
      face: o.iro ? [o.iro, o.iro, o.iro] : o.m === "aka" ? ["#d8402f", "#7a130f", "#2a0504"] : o.m === "ok" ? ["#1f8a49", "#0f5a2c", "#042311"] : o.m === "kin" ? ["#7a5a22", "#2c1e0a", "#0d0803"] : undefined,
      draw: o.d && E[o.d], img: imageOf(o.im), src: o.src,
    });
    if (o.fuku !== undefined) fuku(g, x + w / 2, y + h / 2 + 1, 1.75, o.fukuIro ?? (b === "gin" ? ["#3a4552", "#f6f8f9"] : ["#8d99a6", "#f6f8f9"]), o.fuku);
    return c;
  }
}
