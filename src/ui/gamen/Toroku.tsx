// 登録：馬主名（8文字）と勝負服（柄6と色8）。選ぶと左の輪の勝負服が変わる
import { useEffect, useRef, useState } from "react";
import type { Owner } from "../../game/types";
import { Aka, Gamen, Gin, Ita, Wa } from "../bu";
import { fuku } from "../bu/e";
import { COLORS, PATTERNS } from "../Silk";

const PATTERN_NAMES = ["無地", "横縞", "たすき", "縦縞", "水玉", "上半分"];
const COLOR_NAMES = ["白", "黒", "赤", "青", "黄", "緑", "桃", "紫"];

/** 輪の中に大きく出す勝負服 */
function Silk({ silk }: { silk: Owner["silk"] }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = ref.current!, g = c.getContext("2d")!;
    g.clearRect(0, 0, c.width, c.height);
    fuku(g, c.width / 2, c.height / 2, c.width / 27, [COLORS[silk.base]!, COLORS[silk.accent]!], silk.pattern);
  }, [silk.pattern, silk.base, silk.accent]);
  return <canvas ref={ref} width={390} height={330} className="a" style={{ left: 141, top: 141, width: 130, height: 110 }} />;
}

/** 初めに出す勝負服。ほかの人が使っていれば、柄と色を順にずらして空いている物にする */
function first(used: Owner["silk"][]): Owner["silk"] {
  for (let i = 0; i < PATTERNS * COLORS.length ** 2; i++) {
    const s = { pattern: (2 + Math.floor(i / 64)) % PATTERNS, base: (3 + i) % 8, accent: (4 + i + Math.floor(i / 8)) % 8 };
    if (s.base !== s.accent && !used.some(u => u.pattern === s.pattern && u.base === s.base && u.accent === s.accent)) return s;
  }
  return { pattern: 2, base: 3, accent: 4 };
}

export function Toroku({ used = [], onBack, onDone }: { used?: Owner["silk"][]; onBack: () => void; onDone: (name: string, silk: Owner["silk"]) => Promise<void> }) {
  const [name, setName] = useState("");
  const [silk, setSilk] = useState(() => first(used));
  const [busy, setBusy] = useState(false), [no, setNo] = useState("");
  const done = () => {
    setBusy(true); setNo(""); // 史実のデータを読み、競馬界を作るので、表示を変えてから始める
    setTimeout(() => void onDone(name.trim(), silk).catch((e: unknown) => { setNo(e instanceof Error ? e.message : String(e)); setBusy(false); }), 30);
  };
  const colors = (key: "base" | "accent", label: string, y: number) => (
    <>
      <Ita x={456} y={y} w={388} h={24} line={0} style={{ paddingLeft: 16 }}><span className="f12">{label}</span></Ita>
      {COLORS.map((c, i) => <Wa key={c} x={470 + i * 41.4} y={y + 29} r={36} iro={c} m={silk[key] === i ? "sel" : undefined} style={silk[key] === i ? { scale: "1.14", zIndex: 2 } : undefined} label={`${label} ${COLOR_NAMES[i]}`} onClick={() => setSilk(s => ({ ...s, [key]: i }))} />)}
    </>
  );
  return (
    <Gamen bg="./gamen/bg_umanushi.jpg" title="馬主になる" titleW={190} onBack={busy ? undefined : onBack}>
      <Wa x={121} y={111} r={170} m="kin" iro="#242a35" />
      <Silk silk={silk} />

      <Ita x={456} y={14} w={388} h={24} line={0} style={{ paddingLeft: 16 }}><span className="f12">馬主名</span></Ita>
      <Gin x={470} y={40} w={330} h={42} style={{ padding: "0 14px" }}>
        <input className="f20" aria-label="馬主名" value={name} maxLength={8} placeholder="8文字まで" onChange={e => setName(e.target.value)} />
        <span className="f12 sp" style={{ color: "#3c4652" }}>{name.length} / 8文字</span>
      </Gin>

      <Ita x={456} y={92} w={388} h={24} line={0} style={{ paddingLeft: 16 }}><span className="f12">勝負服の柄</span></Ita>
      {Array.from({ length: PATTERNS }, (_, i) => {
        const p = { x: 470 + i * 56, y: 120, w: 50, h: 48, fuku: i, fukuIro: [COLORS[silk.base]!, COLORS[silk.accent]!] as [string, string], label: PATTERN_NAMES[i], onClick: () => setSilk(s => ({ ...s, pattern: i })) };
        return silk.pattern === i ? <Gin key={`g${i}`} {...p} /> : <Ita key={`k${i}`} {...p} />;
      })}

      {colors("base", "地の色", 178)}
      {colors("accent", "柄の色", 254)}

      <Aka x={470} y={332} w={374} h={44} disabled={!name.trim() || busy} onClick={done}>{busy ? "競馬界を作っています…" : "これで登録する"}</Aka>
      {no && <Ita x={44} y={332} w={410} h={44} m="aka" style={{ padding: "0 16px" }}><span className="f12" role="alert">{no}</span></Ita>}
    </Gamen>
  );
}
