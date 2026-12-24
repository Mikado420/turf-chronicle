// 勝負服の絵。pattern は 0〜5
import { useId } from "react";

export const COLORS = ["#ffffff", "#1f1f1f", "#cf3340", "#2b4a9b", "#f3c431", "#2f8a4c", "#e98aa8", "#7a4a9c"];
export const PATTERNS = 6;
const SHAPE = "M46 14 L70 4 Q90 16 110 4 L134 14 L172 66 L146 88 L134 72 L134 170 L46 170 L46 72 L34 88 L8 66 Z";

function Pattern({ pattern, color }: { pattern: number; color: string }) {
  if (pattern === 1) return <>{[34, 74, 114, 154].map(y => <rect key={y} x="0" y={y} width="180" height="20" fill={color} />)}</>;
  if (pattern === 2) return <path d="M30 0 L62 0 L160 180 L124 180Z" fill={color} />;
  if (pattern === 3) return <>{[52, 84, 116].map(x => <rect key={x} x={x} y="0" width="14" height="180" fill={color} />)}</>;
  if (pattern === 4) return <>{[[62, 50], [90, 76], [118, 50], [62, 102], [118, 102], [90, 128], [62, 154], [118, 154]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="9" fill={color} />)}</>;
  if (pattern === 5) return <rect x="0" y="0" width="180" height="58" fill={color} />;
  return null;
}

export function SilkArt({ pattern, base, accent, width }: { pattern: number; base: string; accent: string; width: number }) {
  const id = useId();
  return (
    <svg width={width} viewBox="0 0 180 176" style={{ display: "block" }}>
      <clipPath id={id}><path d={SHAPE} /></clipPath>
      <path d={SHAPE} fill={base} />
      <g clipPath={`url(#${id})`}><Pattern pattern={pattern} color={accent} /></g>
      <path d={SHAPE} fill="none" stroke="#0004" strokeWidth="2" />
      <path d="M46 14 L46 72 M134 14 L134 72" stroke="#0003" strokeWidth="2" />
    </svg>
  );
}
