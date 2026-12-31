// 横に長い並び（予想の画面の上のレース）。指でもマウスでも横に動かせる：ホイール、つかんで引く
import { useEffect, useRef, type ReactNode } from "react";

/** at=選んでいる物の番号。替わったときだけ、見える所まで動かす */
export function Yoko({ className, at, children }: { className: string; at: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null), ima = useRef(at), jibun = useRef(false); ima.current = at; // jibun=選んだあと、自分で横に動かした
  const yoseru = () => { // 画面ごと動かさないように、この箱の中だけを動かす
    const e = box.current, x = e?.children[ima.current] as HTMLElement | undefined; if (!e || !x) return;
    const a = x.offsetLeft - (e.children[0] as HTMLElement).offsetLeft, b = a + x.offsetWidth;
    if (a < e.scrollLeft) e.scrollLeft = a; else if (b > e.scrollLeft + e.clientWidth) e.scrollLeft = b - e.clientWidth;
  };
  useEffect(() => { jibun.current = false; yoseru(); }, [at]);
  useEffect(() => {
    const e = box.current!; let from: { x: number; left: number; id: number } | null = null, ugoita = false;
    const wheel = (v: WheelEvent) => { // 縦のホイールでも横へ
      if (e.scrollWidth <= e.clientWidth) return;
      const d = Math.abs(v.deltaX) > Math.abs(v.deltaY) ? v.deltaX : v.deltaY; v.preventDefault(); jibun.current = true; e.scrollLeft += d * (v.deltaMode === 1 ? 24 : 1);
    };
    const down = (v: PointerEvent) => { ugoita = false; jibun.current = true; if (v.pointerType === "mouse" && v.button === 0) from = { x: v.clientX, left: e.scrollLeft, id: v.pointerId }; }; // 指は、もとの動きにまかせる
    const move = (v: PointerEvent) => {
      if (!from || v.pointerId !== from.id) return;
      const d = (v.clientX - from.x) * (e.offsetWidth / e.getBoundingClientRect().width || 1);
      if (Math.abs(d) > 5) ugoita = true;
      if (ugoita) e.scrollLeft = from.left - d;
    };
    const up = () => { from = null; };
    const click = (v: MouseEvent) => { if (ugoita) { v.preventDefault(); v.stopPropagation(); ugoita = false; } }; // 引いたあとの1回は、押したことにしない
    const size = new ResizeObserver(() => { if (!jibun.current) yoseru(); }); size.observe(e);
    e.addEventListener("wheel", wheel, { passive: false }); e.addEventListener("pointerdown", down); e.addEventListener("click", click, true);
    window.addEventListener("pointermove", move); window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { size.disconnect(); e.removeEventListener("wheel", wheel); e.removeEventListener("pointerdown", down); e.removeEventListener("click", click, true); window.removeEventListener("pointermove", move); window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, []);
  return <div className={className} ref={box}>{children}</div>;
}
