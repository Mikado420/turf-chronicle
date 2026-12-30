// 能力の段の文字（F〜S）。低いほど冷たく、高いほど熱い色で、上が明るく下が濃い。Sだけ横に流れる虹。縁の太さは全部同じ。まだ分からない段（kari）は中が白い
const IRO: Record<string, [string, string, string]> = { // 上の色、下の色、縁
  F: ["#a9b8c7", "#5f7388", "#3f4f60"], E: ["#6fa0ee", "#28549f", "#1a3868"], D: ["#45c6dc", "#0f7488", "#0a4c5a"], C: ["#66cf83", "#1f7d3e", "#125029"], B: ["#ffc84a", "#cf7f08", "#7d4d00"], A: ["#ff7a55", "#bb2a12", "#7a1a08"], S: ["", "", "#1b1236"],
};
const NIJI = ["#ff2f4e", "#ff9a1f", "#ffd92e", "#35c45a", "#2a8cff", "#9a45f5"];
export function Dan({ j, s, kari }: { j: string; s: number; kari?: boolean }) {
  const [a, b, f] = IRO[j] ?? IRO.F!, S = j === "S", iro = S ? NIJI : [a, b], id = `ai-dan-${j}`, c = `url(#${id})`;
  const ji = { x: 9.3, y: 25.8, textAnchor: "middle", fontFamily: "BC, MP", fontWeight: 600, fontSize: 30, strokeLinejoin: "round" } as const;
  return (
    <svg className="ai-dan" viewBox="0 0 18.6 30" width={s * 0.62} height={s} aria-hidden="true">
      <defs><linearGradient id={id} gradientUnits="userSpaceOnUse" {...(S ? { x1: 1.9, y1: 9, x2: 16.7, y2: 21 } : { x1: 0, y1: 4.5, x2: 0, y2: 26 })}>{iro.map((x, i) => <stop key={x} offset={i / (iro.length - 1)} stopColor={x} />)}</linearGradient></defs>
      <text {...ji} fill="none" stroke={f} strokeWidth={kari ? 3.2 : 3}>{j}</text>
      <text {...ji} {...(kari ? { fill: "#eef1f3", stroke: c, strokeWidth: 1.8 } : { fill: c })}>{j}</text>
    </svg>
  );
}
