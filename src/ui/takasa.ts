// 画面の大きさと向き。幅はいつも844として、縦は端末に合わせて390〜600になる（9:16の端末を横に持つと475）。
// 縦に持っているスマホでは、画面ごと時計回りに90度回して、いつも横長で見せる（turn）
import { useSyncExternalStore } from "react";

const W = 844, H = 390, MAX = 600;
export interface Takasa { /** 90度回しているか */ turn: boolean; scale: number; /** 画面の縦 */ tall: number; /** 左右の、字を置かない幅 */ l: number; r: number; /** 390の画面を真ん中に置いたときの、上下の空き */ pad: number; /** 端末の画面の真ん中（px） */ cx: number; cy: number }

/** 端末の大きさから決める。w・h=端末の画面、top〜left=カメラなどで隠れる端、angle=横に持ったときの向き */
export function kimeru({ w, h, coarse, top = 0, right = 0, bottom = 0, left = 0, angle = 90, fullH = h }: { w: number; h: number; coarse: boolean; top?: number; right?: number; bottom?: number; left?: number; angle?: number; fullH?: number }): Takasa {
  const turn = coarse && h > w, yoko = turn ? h : w, tate = turn ? w : h, scale = Math.min(yoko / W, tate / H), cut = (v: number) => Math.min(48, Math.round(v / scale));
  // 回したときの左は端末の上、右は下。横に持って両側に出る端末では、持った向きで片側に決める
  const [l, r] = turn ? [top, bottom] : !left || !right ? [left, right] : angle === 270 || angle === -90 ? [0, right] : [left, 0];
  const tall = Math.max(H, Math.min(MAX, Math.floor(tate / scale)));
  return { turn, scale, tall, l: cut(l), r: cut(r), pad: (tall - H) / 2, cx: w / 2, cy: fullH / 2 };
}

let ima: Takasa = kimeru({ w: W, h: H, coarse: false }), hakari: HTMLElement | null = null, last = { w: 0, h: 0 };
const kiku = new Set<() => void>();
const typing = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName ?? "");
/** 指で拡大しても、文字入力のキーボードが出ても変わらない大きさを読む（innerWidth は変わってしまう） */
function yomu(): void {
  if (!hakari) return;
  const w = hakari.offsetWidth, h = hakari.offsetHeight; if (!w || !h) return;
  if (typing() && last.w === w && h < last.h) return; // キーボードが出ただけ
  last = { w, h };
  const s = getComputedStyle(hakari), px = (v: string) => parseFloat(v) || 0;
  const next = kimeru({ w, h, fullH: document.documentElement.clientHeight || h, coarse: matchMedia("(pointer: coarse)").matches, top: px(s.paddingTop), right: px(s.paddingRight), bottom: px(s.paddingBottom), left: px(s.paddingLeft), angle: screen.orientation?.angle ?? (window as { orientation?: number }).orientation });
  if (JSON.stringify(next) === JSON.stringify(ima)) return;
  ima = next; kiku.forEach(f => f());
}
if (typeof ResizeObserver !== "undefined" && document.body) { // 試験の中では画面が無い
  hakari = document.createElement("div"); hakari.className = "hakari"; hakari.setAttribute("aria-hidden", "true"); document.body.append(hakari);
  yomu();
  let ids: number[] = [];
  const f = () => { yomu(); ids.forEach(clearTimeout); ids = [120, 400, 1000].map(ms => window.setTimeout(yomu, ms)); }; // 向きを変えた直後は、古い大きさが返る端末がある
  new ResizeObserver(f).observe(hakari);
  for (const k of ["resize", "orientationchange", "pageshow"]) addEventListener(k, f);
  screen.orientation?.addEventListener?.("change", f);
  document.addEventListener("focusout", () => setTimeout(() => { if (!typing()) { scrollTo(0, 0); f(); } }, 60)); // キーボードのためにずれた分を戻す
  for (const k of ["gesturestart", "gesturechange"]) document.addEventListener(k, e => e.preventDefault(), { passive: false }); // 二本指の拡大（iPhone）
}

/** いまの大きさ（部品の外から読むとき） */
export const takasa = (): Takasa => ima;
export const kawattara = (f: () => void): (() => void) => { kiku.add(f); return () => { kiku.delete(f); }; };
export const useTakasa = (): Takasa => useSyncExternalStore(kawattara, takasa, takasa);

/** 端末の画面での四角を、画面（root）の中の場所と大きさに直す。回していても、左上から右と下へ数える */
export function uchi(e: Element, root: HTMLElement): { x: number; y: number; w: number; h: number; /** 画面の1が、端末の何pxか */ z: number } {
  const R = root.getBoundingClientRect(), q = e.getBoundingClientRect(), z = (ima.turn ? R.height : R.width) / root.offsetWidth || 1;
  return ima.turn ? { x: (q.top - R.top) / z, y: (R.right - q.right) / z, w: q.height / z, h: q.width / z, z } : { x: (q.left - R.left) / z, y: (q.top - R.top) / z, w: q.width / z, h: q.height / z, z };
}
/** その部品の横幅が、端末の何pxか */
export const haba = (e: HTMLElement): number => { const q = e.getBoundingClientRect(); return ima.turn ? q.height : q.width; };
