// 記録の画面：表彰と予想の成績
import { useState } from "react";
import { yosoSeiseki } from "../miru";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { Ita, Kin, Wa } from "../bu";
import { BET_LABEL } from "../bets";

/** 右上の年の切り替え */
function Nen({ years, year, onPick }: { years: number[]; year: number; onPick: (y: number) => void }) {
  const i = years.indexOf(year);
  const arrow = (to: number, mark: string, x: number) =>
    <Ita x={x} y={14} w={40} h={36} cut={8} label={mark === "◀" ? "前の年" : "次の年"} disabled={years[to] === undefined} onClick={() => onPick(years[to]!)} style={{ justifyContent: "center", padding: 0 }}>{mark}</Ita>;
  return <>{arrow(i - 1, "◀", 664)}<Ita x={708} y={14} w={92} h={36} style={{ justifyContent: "center", padding: 0 }}><b className="n" style={{ fontSize: 20 }}>{year}</b>年</Ita>{arrow(i + 1, "▶", 804)}</>;
}

export function Hyosho({ world }: { world: World }) {
  const awards = world.awards ?? [], [pick, setYear] = useState<number>();
  const a = awards.find(x => x.year === pick) ?? awards[awards.length - 1];
  if (!a) return <Ita x={220} y={170} w={404} h={60} style={{ justifyContent: "center" }}>表彰は、1年の終わりに決まります</Ita>;
  const h = a.horse;
  const rows = [["最優秀馬主", a.owner?.name, "賞金", a.owner?.medals.toLocaleString(), "枚"], ["最優秀予想家", a.tipster?.name, "回収率", a.tipster?.rate, "%"]] as const;
  return <>
    <Nen years={awards.map(x => x.year)} year={a.year} onPick={setYear} />
    <Kin x={44} y={66} w={372} h={154} style={{ display: "block" }}>
      <img className="a" src="./gamen/nendo.png" alt="年度代表馬" style={{ left: 18, top: 8, height: 58, filter: "brightness(1.3)" }} />
      <i className="a" style={{ left: 16, right: 16, top: 68, height: 1, background: "linear-gradient(90deg,transparent,rgba(255,226,150,.8),transparent)" }} />
      <div className="a t" style={{ left: 24, top: 76, fontSize: 27 }}>{h ? h.name : "該当する馬はいません"}</div>
      {h && <div className="a" style={{ left: 24, top: 114, right: 16, fontSize: 12, lineHeight: 1.5, color: "#f0dfb4" }}>GⅠ <b className="n kin" style={{ fontSize: 20 }}>{h.g1.length}</b> 勝　{h.g1.join("　")}</div>}
    </Kin>
    {rows.map(([t, name, c, v, unit], i) => <div key={t}>
      <Ita x={60} y={238 + i * 52} w={356} h={42} m="kin" style={{ padding: "0 16px 0 36px" }}>
        <span className="f12" style={{ color: "#f3d27c", width: 86 }}>{t}</span><b className="f16 t">{name ?? "なし"}</b>
        {name && <><span className="f12 g sp">{c}</span><b className="n" style={{ fontSize: 22, marginLeft: 8 }}>{v}</b><span className="f12" style={{ marginLeft: 3 }}>{unit}</span></>}
      </Ita>
      <Wa x={44} y={238 + i * 52} r={42} m="kin" d="hai" />
    </div>)}
  </>;
}

export function Seiseki({ world }: { world: World }) {
  const me = ownerAt(world), logged = [...new Set(world.log.map(l => l.year))].sort((a, b) => a - b), years = logged.length ? logged : [world.year], [year, setYear] = useState(years[years.length - 1]!);
  const s = yosoSeiseki(world, me.id, year), max = Math.max(100, ...s.friends.map(f => f.rate ?? 0));
  const pct = (n: number | null) => n === null ? "−" : `${n}%`;
  return <>
    <Nen years={years} year={year} onPick={setYear} />
    {([["回収率", pct(s.returnRate), "kin"], ["的中率", pct(s.hitRate), ""], ["賭けたレース", String(s.races), ""]] as const).map(([t, v, c], i) =>
      <Ita key={t} x={44} y={64 + i * 104} w={176} h={96} style={{ display: "block", padding: "10px 16px" }}>
        <div className="f12 g">{t}</div><b className={`n ${c}`} style={{ fontSize: 44, lineHeight: "56px" }}>{v}</b>
      </Ita>)}
    <Ita x={232} y={64} w={300} h={304} style={{ display: "block", padding: "10px 16px" }}>
      <div className="f12 g">{world.owners.length > 1 ? "友達とくらべる" : "回収率"}</div>
      {s.friends.slice(0, 5).map((f, i) => <div key={i} style={{ marginTop: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>{i ? f.name : "自分"}</span><b className="n">{pct(f.rate)}</b></div>
        <div style={{ height: 10, background: "rgba(255,255,255,.15)" }}><div style={{ height: 10, width: `${(f.rate ?? 0) / max * 100}%`, background: i ? "#c3cad1" : "#e0b64a" }} /></div>
      </div>)}
      <div className="f12 g" style={{ marginTop: 16 }}>100% で、使った分と同じだけ戻る</div>
    </Ita>
    <Ita x={544} y={64} w={300} h={304} style={{ display: "block", padding: "10px 16px" }}>
      <div className="f12 g">高い払い戻し</div>
      {s.top.map((t, i) => <div key={i} style={{ borderTop: "1px solid rgba(255,255,255,.2)", marginTop: 8, paddingTop: 6 }}>
        <b className="n kin" style={{ fontSize: 30 }}>{t.odds.toFixed(1)}</b>倍
        <div style={{ display: "flex", justifyContent: "space-between" }}><span>{t.race}</span><span className="f12">{BET_LABEL[t.type]}</span></div>
      </div>)}
      {!s.top.length && <div style={{ marginTop: 20 }}>まだありません</div>}
    </Ita>
  </>;
}
