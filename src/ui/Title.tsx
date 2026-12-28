// 最初の画面と、馬主になる画面
import { useState } from "react";
import { CONFIG } from "../config";
import type { Owner, World } from "../game/types";
import { gradeClass, gradeLabel, gradedOf, weekLabel } from "./format";
import { Settings } from "./Settings";
import { COLORS, PATTERNS, SilkArt } from "./Silk";

export function Title({ world, onContinue, onStart, settings = false }: { settings?: boolean; world: World | null; onContinue: () => void; onStart: () => void }) {
  const [ask, setAsk] = useState(false);
  const [config, setConfig] = useState(settings);
  const started = !!world?.owners.length;
  return (
    <div className="ph s4" style={{ background: "#16351f url(./title.jpg) -104px 0/844px 390px no-repeat" }}>
      <div style={{ position: "absolute", left: "var(--L)", top: 18, color: "#fff", whiteSpace: "nowrap", textShadow: "0 2px 8px #000a" }}>
        <div style={{ font: "400 45px/56px 'Zen Antique', serif", letterSpacing: -1 }}>ターフクロニクル</div>
        <div style={{ display: "flex", alignItems: "center", gap: 10, font: "600 14px/20px Oswald, sans-serif", letterSpacing: 6, color: "#f0dca4", marginTop: 3 }}>TURF CHRONICLE</div>
      </div>
      <div style={{ position: "absolute", right: 0, top: 0, bottom: 0, width: 400, boxSizing: "border-box", background: "#13244c", padding: "22px var(--R) 0 20px", color: "#fff" }}>
        <div style={{ fontSize: 13 }}>いまの競馬界</div>
        <div style={{ fontSize: 34, fontWeight: 700, lineHeight: "46px" }}>{started ? weekLabel(world!.year, world!.week) : weekLabel(CONFIG.koyomi.first, 1)}</div>
        <div style={{ marginTop: 8, borderTop: "1px solid #ffffff40", padding: "9px 0 10px", fontSize: 14, lineHeight: "25px" }}>
          <div style={{ display: "grid", gridTemplateColumns: "84px 1fr" }}>
            <span style={{ color: "#c3cde8", fontSize: 13 }}>今週の重賞</span>
            <div>
              {gradedOf(started ? world!.week : 1).map(r => (
                <div key={r.id}><b>{r.name}</b><span className={gradeClass(r.grade)} style={{ fontSize: 9.5, lineHeight: "13px", padding: "0 6px", marginLeft: 6 }}>{gradeLabel(r.grade)}</span></div>
              ))}
            </div>
          </div>
        </div>
        {started && <button className="btn rd" style={{ height: 52, fontSize: 20, marginTop: 8 }} onClick={onContinue}>続きから</button>}
        <button className={started ? "btn bl" : "btn rd"} style={{ height: started ? 38 : 52, fontSize: started ? 15 : 20, marginTop: 8 }} onClick={() => (started ? setAsk(true) : onStart())}>始める</button>
        <button className="btn wh" style={{ position: "absolute", right: "var(--R)", bottom: 10, width: 90, height: 28, fontSize: 12, background: "#fff" }} onClick={() => setConfig(true)}>設定</button>
      </div>
      {config && <Settings world={world} close={() => setConfig(false)} />}
      {ask && (
        <div className="dialog"><div>
          最初から始めると、今の記録は消えます。
          <div className="two"><button className="btn wh" onClick={() => setAsk(false)}>やめる</button><button className="btn rd" onClick={onStart}>始める</button></div>
        </div></div>
      )}
    </div>
  );
}

export function NewOwner({ onDone }: { onDone: (name: string, silk: Owner["silk"]) => void }) {
  const [name, setName] = useState("");
  const [silk, setSilk] = useState({ pattern: 2, base: 3, accent: 4 });
  const [busy, setBusy] = useState(false);
  const swatches = (key: "base" | "accent") => (
    <div className="sw" style={{ marginTop: 12 }}>
      {COLORS.map((c, i) => <i key={c} style={{ background: c }} className={silk[key] === i ? "on" : ""} onClick={() => setSilk({ ...silk, [key]: i })} />)}
    </div>
  );
  const done = () => {
    setBusy(true); // 史実のデータを読み、競馬界を作るので、表示を変えてから始める
    setTimeout(() => onDone(name.trim(), silk), 30);
  };
  return (
    <div className="ph s5">
      <div className="A" style={{ height: 36, gap: 12 }}><div className="w"><span className="on">馬主になる</span></div></div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, bottom: 0, display: "grid", gridTemplateColumns: "340px 1fr" }}>
        <div style={{ padding: "16px 20px 0 var(--L)", borderRight: "1px solid #ccc" }}>
          <div className="box"><div className="t0">いまの競馬界</div><div style={{ padding: "6px 12px 8px", fontSize: 13, lineHeight: "23px" }}><b style={{ fontSize: 17 }}>{weekLabel(CONFIG.koyomi.first, 1)}</b></div></div>
          <div className="box" style={{ marginTop: 14 }}><div className="t0">最初にもらえるメダル</div>
            <div style={{ padding: "6px 12px 8px", fontSize: 13, lineHeight: "21px" }}><b style={{ fontSize: 17 }}>{CONFIG.medal.start.toLocaleString()}枚</b><br />このあと、牧場で最初の1頭を選びます。</div></div>
        </div>
        <div style={{ padding: "4px var(--R) 0 20px", position: "relative" }}>
          <b className="lb">馬主名</b>
          <input className="in" value={name} maxLength={8} placeholder="8文字まで" onChange={e => setName(e.target.value)} />
          <b className="lb">勝負服</b>
          <div style={{ display: "flex", gap: 18 }}>
            <div style={{ width: 138, flex: "none", paddingTop: 2 }}><SilkArt pattern={silk.pattern} base={COLORS[silk.base]!} accent={COLORS[silk.accent]!} width={138} /></div>
            <div>
              <div className="sw">
                {Array.from({ length: PATTERNS }, (_, i) => (
                  <button key={i} aria-label={`柄${i + 1}`} onClick={() => setSilk({ ...silk, pattern: i })} style={{ boxSizing: "border-box", border: silk.pattern === i ? "2px solid #3150b8" : "1px solid #ccc", background: silk.pattern === i ? "#e8eeff" : "none", borderRadius: 4, width: 42, height: 42, display: "grid", placeItems: "center" }}>
                    <SilkArt pattern={i} base="#8b93a5" accent="#fff" width={32} />
                  </button>
                ))}
              </div>
              {swatches("base")}
              {swatches("accent")}
            </div>
          </div>
          <button className="btn rd" style={{ position: "absolute", left: 20, right: "var(--R)", width: "auto", bottom: 12, height: 36 }} disabled={!name.trim() || busy} onClick={done}>{busy ? "競馬界を作っています…" : "馬主になる"}</button>
        </div>
      </div>
    </div>
  );
}
