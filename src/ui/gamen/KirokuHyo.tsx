// 記録の画面：表彰と予想の成績
import { useState } from "react";
import { CONFIG } from "../../config";
import { yosoSeiseki } from "../miru";
import { ownerAt } from "../../game/owner";
import type { Award, World } from "../../game/types";
import { Ita } from "../bu";
import { BET_LABEL } from "../bets";
import { Chijimu, mijika } from "../Chijimu";
import { motoOf } from "../kage";
import { Medal } from "../Mon";
import { IruMark } from "../Teitetsu";

const SEXJ = { male: "牡", female: "牝", gelding: "セ" } as const;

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
  const h = a.horse, me = motoOf(world)?.no ?? 0, S = CONFIG.tei.sho;
  const mark = (n: Award["nushi"]) => n && <Medal me={n.no === me} no={n.no} name={n.name} s={20} />;
  const seirei = (sex: keyof typeof SEXJ, age?: number) => `${SEXJ[sex]}${age ?? ""}`;
  return <>
    <Nen years={awards.map(x => x.year)} year={a.year} onPick={setYear} />
    <div className="hy" style={a.bumon ? undefined : { gridTemplateColumns: "400px" }}>
      <div className="hy-l">
        <div className="hy-n">
          <img src="./gamen/nendo.png" alt="年度代表馬" />
          <div className="na">{mark(a.nushi)}<Chijimu>{h ? h.name : "該当なし"}</Chijimu></div>
          {h && <p>{seirei(h.sex, a.age)}　GⅠ {h.g1.length}勝<br />{h.g1.join("、")}</p>}
          {a.nushi && <div className="mo">{a.nushi.name}{a.seisan && "の生産馬"}<IruMark iru={[S.nendo[0], S.nendo[1] + (a.seisan ? S.nendoS[1] : 0)]} /></div>}
        </div>
        <div className="hy-m"><span>賞金1位</span><Chijimu>{a.owner?.name ?? "なし"}</Chijimu>{a.owner && <em className="n">{a.owner.medals.toLocaleString()}枚</em>}</div>
        <div className="hy-m"><span>回収率1位</span><Chijimu>{a.tipster?.name ?? "なし"}</Chijimu>{a.tipster && <em className="n">{a.tipster.rate.toLocaleString()}%</em>}</div>
      </div>
      {a.bumon && <div className="u-hyo">
        <div className="u-r th"><span>最優秀</span><span>馬</span><span>おもな勝ち</span><span style={{ textAlign: "right" }}>蹄鉄</span></div>
        {a.bumon.map(b => <div key={b.sho} className={`u-r${"id" in b && b.nushi?.no === me ? " on" : ""}`}>
          <b>{b.sho}</b>
          {"id" in b ? <><span style={{ display: "flex", alignItems: "center", gap: 5 }}>{mark(b.nushi)}<Chijimu style={{ flex: "0 1 auto", minWidth: 0, fontWeight: 700 }}>{b.name}</Chijimu><small style={{ flex: "none", color: "#46515c" }}>{seirei(b.sex, b.age)}</small></span>
            <Chijimu>{b.wins.slice(0, 3).map(mijika).join("、")}{b.wins.length > 3 ? ` ほか${b.wins.length - 3}勝` : ""}</Chijimu>
            <span style={{ display: "flex", justifyContent: "flex-end" }}>{b.nushi && <IruMark iru={[S.bumon[0], S.bumon[1] + (b.seisan ? S.bumonS[1] : 0)]} />}</span></>
            : <><span style={{ color: "#6c7883" }}>該当なし</span><span /><span /></>}
        </div>)}
      </div>}
    </div>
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
