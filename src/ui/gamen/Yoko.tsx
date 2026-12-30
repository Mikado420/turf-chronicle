// 横に長い並び（予想の画面の上のレース）。指でもマウスでも横に動かせる：ホイール、つかんで引く
import { useEffect, useRef, type ReactNode } from "react";

/** at=選んでいる物の番号。替わったときだけ、見える所まで動かす */
export function Yoko({ className, at, children }: { className: string; at: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), ima = useRef(at); ima.current = at;
  const yoseru = () => box.current?.children[ima.current]?.scrollIntoView({ block: "nearest", inline: "nearest" });
  useEffect(() => { yoseru(); }, [at]);
  useEffect(() => {
    const e = box.current!; let from: { x: number; left: number; id: number } | null = null, ugoita = false;
    const wheel = (v: WheelEvent) => { // 縦のホイールでも横へ
      if (e.scrollWidth <= e.clientWidth) return;
      const d = Math.abs(v.deltaX) > Math.abs(v.deltaY) ? v.deltaX : v.deltaY; v.preventDefault(); e.scrollLeft += d * (v.deltaMode === 1 ? 24 : 1);
    };
    const down = (v: PointerEvent) => { ugoita = false; if (v.pointerType === "mouse" && v.button === 0) from = { x: v.clientX, left: e.scrollLeft, id: v.pointerId }; }; // 指は、もとの動きにまかせる
    const move = (v: PointerEvent) => {
      if (!from || v.pointerId !== from.id) return;
      const d = (v.clientX - from.x) * (e.offsetWidth / e.getBoundingClientRect().width || 1);
      if (Math.abs(d) > 5) ugoita = true;
      if (ugoita) e.scrollLeft = from.left - d;
    };
    const up = () => { from = null; };
    const click = (v: MouseEvent) => { if (ugoita) { v.preventDefault(); v.stopPropagation(); ugoita = false; } }; // 引いたあとの1回は、押したことにしない
    const size = new ResizeObserver(yoseru); size.observe(e);
    e.addEventListener("wheel", wheel, { passive: false }); e.addEventListener("pointerdown", down); e.addEventListener("click", click, true);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { size.disconnect(); e.removeEventListener("wheel", wheel); e.removeEventListener("pointerdown", down); e.removeEventListener("click", click, true); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, []);
  return <div className={className} ref={box}>{children}</div>;
}
