// CMの題字。金の明朝、英語名、格。動きは docs/mihon/keisan/comp11.py と同じ式。u＝スローに入ってからの秒
import type { Title } from "./cmTitle";

const cl = (x: number) => Math.min(1, Math.max(0, x)), E = (x: number) => 1 - (1 - cl(x)) ** 3;
const GOLD: [number, string][] = [[0, "rgb(255,254,244)"], [.1, "rgb(255,240,196)"], [.26, "rgb(246,206,128)"], [.48, "rgb(200,140,66)"], [.72, "rgb(124,70,24)"], [1, "rgb(46,22,8)"]];

const Kin = ({ id }: { id: string }) => <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">{GOLD.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>;
/** 二つ名。題字と同じ金で、名札の上に出す（comp9.py の niku・nick） */
export function Futatsuna({ text, u, out }: { text: string; u: number; out: number }) {
  if (u <= 0) return null;
  const cs = [...text], f = cs.map((c, i) => (i % 2 ? 1 : .94) * (/[一-龥々]/.test(c) ? 1 : .8)), sum = f.reduce((a, b) => a + b, 0), size = Math.min(62, 440 / sum), hot = Math.max(0, 1 - u / .45); let x = 30;
  const at = cs.map((c, i) => { const w = f[i]! * size, m = x + w / 2; x += w; return { c, w, m }; }), z = 1.12 - .12 * E(u / .4) + .004 * u;
  const row = (fill: string, extra: object = {}) => at.map((g, i) => <text key={i} x={g.m} y={287} fontSize={g.w} textAnchor="middle" fill={fill} {...extra}>{g.c}</text>);
  return (
    <svg className="daiji fu" viewBox="0 0 844 390" style={{ opacity: Math.min(1, u / .1) * cl(out / .15) }}>
      <defs><Kin id="cmKin2" /></defs>
      <g transform={`translate(0 264) scale(${z}) translate(0 -264)`}><g>{row("#140a04", { stroke: "#140a04", strokeWidth: 4, strokeLinejoin: "round" })}</g><g>{row("url(#cmKin2)", { stroke: "rgb(255,232,176)", strokeWidth: .5 })}</g>{hot > 0 && <g opacity={hot}>{row("#fffdf2")}</g>}</g>
    </svg>
  );
}

export function CmDaiji({ title, u }: { title: Title; u: number }) {
  if (u <= 0) return null;
  const { glyphs, en, grade, line, right } = title, hot = Math.max(0, 1 - u / .55), sweep = u > .55 && u < 2.4 ? (-150 + 1300 * E((u - .55) / 1.6)) * .659 : null, e = E((u - .7) / .6), x0 = en.x;
  const row = (fill: string, extra: object = {}) => glyphs.map((g, i) => <text key={i} x={g.x} y={g.y} fontSize={g.size} textAnchor={g.anchor} fill={fill} {...extra}>{g.c}</text>);
  return (
    <svg className="daiji" viewBox="0 0 844 390" style={{ opacity: Math.min(1, u / .1) }}>
      <defs>
        <Kin id="cmKin" />
        {sweep !== null && <linearGradient id="cmHikari" gradientUnits="userSpaceOnUse" x1={sweep - 30} y1="300" x2={sweep + 30} y2="327"><stop offset="0" stopColor="#fff" stopOpacity="0" /><stop offset=".5" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>}
      </defs>
      <g transform={`translate(${x0} ${line}) scale(${1.1 - .1 * E(u / .5) + .008 * Math.min(u, 5)}) translate(${-x0} ${-line})`}>
        <g>{row("#1a0c04", { stroke: "#1a0c04", strokeWidth: 5, strokeLinejoin: "round" })}</g>
        <g>{row("url(#cmKin)", { stroke: "rgb(255,232,176)", strokeWidth: .7 })}</g>
        {hot > 0 && <g opacity={hot}>{row("#fffdf2")}</g>}
        {sweep !== null && <g>{row("url(#cmHikari)")}</g>}
      </g>
      <rect x={x0} y={line} width={Math.max(0, right - x0) * E((u - .35) / .7)} height="1.6" fill="rgb(240,200,120)" />
      <g opacity={e} transform={`translate(0 ${6 * (1 - e)})`} fill="rgb(250,226,170)" stroke="#140a04" strokeWidth="2.4" style={{ paintOrder: "stroke" }}>
        {en.text && <text x={en.x} y={en.y} fontSize={en.size} textLength={en.w} lengthAdjust="spacingAndGlyphs">{en.text}</text>}
        <text x={grade.x} y={grade.y} fontSize={grade.size} textLength={grade.w} lengthAdjust="spacingAndGlyphs">{grade.text}</text>
      </g>
    </svg>
  );
}
