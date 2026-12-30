// 相性の印（★◎○▲△）。大きさはそろえ、色は印だけ、細い縁
import { memo } from "react";
import type { HaigoView } from "../../miru";

type A = HaigoView["mark"];
export const AISHO: [A, string][] = [["★", "決め手が3つ以上"], ["◎", "決め手が2つ"], ["○", "決め手が1つ"], ["▲", "決め手なし"], ["△", "血が近すぎる。体が弱い"]];
const IRO: Record<Exclude<A, "★">, [string, string, string]> = { "◎": ["#c4141f", "#a30d17", "#5c0309"], "○": ["#e8761a", "#b8500a", "#6e2c02"], "▲": ["#1f66bd", "#174b8f", "#08244d"], "△": ["#8245a8", "#65308a", "#36114f"] }; // 印の色、縁の上と下
const NIJI: [number, string][] = [[0, "#e3202b"], [0.2, "#ea3a22"], [0.36, "#f58a17"], [0.5, "#f5c518"], [0.63, "#3fb053"], [0.78, "#2478da"], [1, "#8b3bc0"]];
const P = (r: number, a: number, cy: number): string => `${(16 + r * Math.cos((a * Math.PI) / 180)).toFixed(2)} ${(cy + r * Math.sin((a * Math.PI) / 180)).toFixed(2)}`;
const HOSHI = `M${Array.from({ length: 10 }, (_, i) => P(i % 2 ? 5.4 : 13, -90 + 36 * i, 16.9)).join("L")}Z`;
const tri = (r: number) => `M${[-90, 30, 150].map(a => P(r, a, 19.2)).join("L")}Z`;

export const Aisho = memo(function Aisho({ m, s = 28 }: { m: A; s?: number }) {
  const [c, e0, e1] = m === "★" ? ["url(#ai-niji)", "#c08a14", "#6b4300"] : IRO[m], id = `ai-${m.codePointAt(0)!.toString(16)}`, e = `url(#${id})`;
  const ring = (r: number, w: number) => <><circle cx="16" cy="16" r={r} fill="none" stroke={e} strokeWidth={w} /><circle cx="16" cy="16" r={r} fill="none" stroke={c} strokeWidth={w - 1.4} /></>;
  return (
    <svg className="k-ai" viewBox="0 0 32 32" width={s} height={s} role="img" aria-label={m}>
      <defs>
        <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="16" y1="3" x2="16" y2="29"><stop offset="0" stopColor={e0} /><stop offset="1" stopColor={e1} /></linearGradient>
        {m === "★" && <linearGradient id="ai-niji" gradientUnits="userSpaceOnUse" x1="6" y1="8" x2="25" y2="26">{NIJI.map(([o, x]) => <stop key={o} offset={o} stopColor={x} />)}</linearGradient>}
      </defs>
      {m === "★" ? <path d={HOSHI} fill={c} stroke={e} strokeWidth="1.1" strokeLinejoin="round" />
        : m === "◎" ? <>{ring(11.1, 3.7)}{ring(4.9, 3.3)}</> : m === "○" ? ring(11.1, 3.7)
        : m === "▲" ? <path d={tri(13.9)} fill={c} stroke={e} strokeWidth="1.1" strokeLinejoin="round" />
        : <path d={tri(13.9) + tri(7.4)} fill={c} fillRule="evenodd" stroke={e} strokeWidth="1" strokeLinejoin="round" />}
    </svg>
  );
});
