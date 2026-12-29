// 速く続けて押しても、押した場所だけが、押した順に反応するボタンの受け方。
// ふつうの click は、2本の指が重なると来なかったり、画面が変わったあとの別の物に当たったりするので、指を離したときに決める
import { tap } from "./sound/oto";
import { useRef, type MouseEvent, type PointerEvent } from "react";

const SLOP = 14, GHOST = 700; // 動いてもよい幅（px）と、あとから来る click を捨てる時間（ミリ秒）
let last = -Infinity, at = { x: -99, y: -99 }; // 最後に指で押した時刻と場所（全部のボタンで1つ）
// 押した物が消えると、あとから来る click が下の別のボタンに当たる。同じ場所にすぐ来た click は、だれにも渡さない
if (typeof document !== "undefined") document.addEventListener("click", e => {
  if (e.detail && performance.now() - last < GHOST && Math.hypot(e.clientX - at.x, e.clientY - at.y) < 2) { e.stopImmediatePropagation(); e.preventDefault(); }
}, true);

export function useOshi(press: (e: { currentTarget: HTMLElement }) => void) {
  const down = useRef<{ id: number; x: number; y: number } | null>(null);
  const go = (e: { currentTarget: HTMLElement }) => { tap(e.currentTarget); press(e); };
  return {
    "data-oshi": "",
    onPointerDown: (e: PointerEvent<HTMLElement>) => { down.current = e.button ? null : { id: e.pointerId, x: e.clientX, y: e.clientY }; },
    onPointerUp: (e: PointerEvent<HTMLElement>) => {
      const d = down.current;
      if (!d || d.id !== e.pointerId) return;
      down.current = null; last = performance.now();
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) <= SLOP) { at = { x: e.clientX, y: e.clientY }; go(e); }
    },
    onPointerCancel: () => { down.current = null; last = performance.now(); }, // 表を動かした
    onClick: (e: MouseEvent<HTMLElement>) => { if (!e.detail || performance.now() - last > GHOST) go(e); }, // キーボードや読み上げから押したとき
  };
}
