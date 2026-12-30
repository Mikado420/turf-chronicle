// 能力の段の文字（F〜S）。低いほど冷たく、高いほど熱い色。Sだけ横に流れる虹。まだ分からない段（kari）は輪郭だけ
const IRO: Record<string, [string, string]> = {
  F: ["#7f93a8", "#3f4f60"], E: ["#3f74c4", "#1a3868"], D: ["#1f9fb8", "#0a4c5a"], C: ["#3aa65a", "#125029"], B: ["#eaa21c", "#7d4d00"], A: ["#e0482a", "#7a1a08"], S: ["url(#ai-niji)", "#241a40"],
};
const NIJI = ["#ff2f4e", "#ff9a1f", "#ffd92e", "#35c45a", "#2a8cff", "#9a45f5"];
export function Dan({ j, s, kari }: { j: string; s: number; kari?: boolean }) {
  const [c, f] = IRO[j] ?? IRO.F!, S = j === "S";
  return (
    <svg className="ai-dan" viewBox="0 0 18.6 30" width={s * 0.62} height={s} aria-hidden="true">
      {S && <defs><linearGradient id="ai-niji" gradientUnits="userSpaceOnUse" x1="1.9" y1="9" x2="16.7" y2="21">{NIJI.map((x, i) => <stop key={x} offset={i / 5} stopColor={x} />)}</linearGradient></defs>}
      <text x="9.3" y="25.8" textAnchor="middle" fontFamily="BC, MP" fontWeight="600" fontSize="30" strokeLinejoin="round" {...(kari ? { fill: "none", stroke: c, strokeWidth: S ? 1.9 : 1.5 } : { fill: c, stroke: f, strokeWidth: S ? 3 : 2.6, paintOrder: "stroke" })}>{j}</text>
    </svg>
  );
}
