// 画面の大きさ。幅はいつも844として、縦は端末に合わせて390〜600になる（9:16の端末を横に持つと475）
import { useEffect, useMemo, useState } from "react";

const W = 844, H = 390, MAX = 600;
/** カメラなどで隠れる端の幅（実際のpx）。両側に出る端末では、持った向きで片側に決める */
function kakure(): [number, number] {
  if (typeof getComputedStyle !== "function") return [0, 0]; // テストの中では画面が無い
  const e = document.createElement("div"); e.style.cssText = "position:fixed;visibility:hidden;padding:0 env(safe-area-inset-right) 0 env(safe-area-inset-left)";
  document.body.append(e); const s = getComputedStyle(e), l = parseFloat(s.paddingLeft) || 0, r = parseFloat(s.paddingRight) || 0; e.remove();
  if (!l || !r) return [l, r];
  const angle = screen.orientation?.angle ?? (window as { orientation?: number }).orientation ?? 90;
  return angle === 270 || angle === -90 ? [0, r] : [l, 0];
}
const read = () => {
  const w = window.innerWidth || W, h = window.innerHeight || H, scale = Math.min(w / W, h / H), [l, r] = kakure(), cut = (v: number) => Math.min(48, Math.round(v / scale));
  return { portrait: h > w, scale, /** 画面の縦 */ tall: Math.max(H, Math.min(MAX, Math.floor(h / scale))), /** 左右の、字を置かない幅 */ l: cut(l), r: cut(r) };
};

export function useTakasa() {
  const [size, set] = useState(read);
  useEffect(() => {
    const f = () => set(read());
    addEventListener("resize", f); screen.orientation?.addEventListener?.("change", f);
    return () => { removeEventListener("resize", f); screen.orientation?.removeEventListener?.("change", f); };
  }, []);
  return useMemo(() => ({ ...size, /** 390の画面を真ん中に置いたときの、上下の空き */ pad: (size.tall - H) / 2 }), [size]);
}
