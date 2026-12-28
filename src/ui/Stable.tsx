// 愛馬の画面。上の帯、愛馬・次走選び・詳細・牧場の切り替え
import { useState } from "react";
import { CONFIG } from "../config";
import type { Policy } from "../core/types";
import { ownerAt, slotsOf } from "../game/owner";
import { isFirstWeek } from "../game/game";
import { needsAnswer, nextRows, planned, waiting } from "../game/stable";
import type { HorseView, World } from "../game/types";
import { stableView } from "../game/view";
import { clock, gradeClass, gradeLabel, surfaceLabel, weekLabel } from "./format";
import { HorseDetail } from "./HorseDetail";
import { NextRace } from "./NextRace";
import { Ranch } from "./Ranch";
import { runsOf } from "./HorseTable";
import { useNameState } from "./sound/names";
import { tryName } from "./sound/voice";
import { dispatch } from "./store";

export interface Page { view: "home" | "pick" | "detail" | "ranch"; horseId?: string }

/** 画面の「M月K週」（年は省く） */
export const dayLabel = (week: number): string => weekLabel(CONFIG.koyomi.first, week).split(" ")[1]!;
export const GradeTag = ({ grade }: { grade: string }) => (/^(G|Jpn)/.test(grade) ? <i className={gradeClass(grade)} style={{ marginLeft: 5, fontSize: 9.5, lineHeight: "13px", padding: "0 6px", fontStyle: "normal" }}>{gradeLabel(grade)}</i> : null);
export const Badge = ({ n }: { n: number }) => (n ? <i className="bdg" style={{ marginLeft: 6, padding: "0 6px" }}>{n}</i> : null);
const POLICIES: [Policy, string][] = [["auto", "おまかせ"], ["speed", "スピード重視"], ["stamina", "スタミナ重視"], ["slow", "じっくり"], ["aim", "次走に仕上げる"]];

export function Stable({ world, page, left, onPage }: { world: World; page: Page; left: number; onPage: (p: Page | null) => void }) {
  const horses = stableView(world), me = ownerAt(world);
  const horse = horses.find(h => h.id === page.horseId) ?? horses.find(h => needsAnswer(world, h.id)) ?? horses[0];
  const view = horse ? page.view : "ranch";
  const bar = (
    <div className="A" style={{ height: 36, gap: 12 }}>
      <div className="w">
        <span onClick={() => onPage(null)}>予想</span>
        <span className="on" onClick={() => onPage({ view: "home", horseId: horse?.id })}>愛馬<Badge n={waiting(world)} /></span>
      </div>
      <span style={{ marginLeft: "auto", fontSize: 12.5, fontWeight: 500, whiteSpace: "nowrap" }}>{dayLabel(world.week)}</span>
      {view === "ranch" ? <span className="t">手持ち<b>{me.medals.toLocaleString()}枚</b></span> : <span className="t">締切まで<b>{clock(left)}</b></span>}
    </div>
  );
  if (view === "ranch" || !horse) return <div className="ph s6">{bar}<Ranch world={world} owned={horses.length} onBought={id => onPage({ view: "home", horseId: id })} /></div>;
  const open = (v: Page["view"]) => onPage({ view: v, horseId: horse.id });
  if (view === "pick") return <div className="ph s8">{bar}<NextRace key={horse.id} world={world} horse={horse} onClose={() => open("home")} /></div>;
  if (view === "detail") return <div className="ph s9">{bar}<HorseDetail world={world} horse={horse} onClose={() => open("home")} /></div>;
  return (
    <div className="ph s7">
      {bar}
      <div style={{ position: "absolute", top: 36, left: 0, right: 0, bottom: 0, display: "grid", gridTemplateColumns: "270px 1fr" }}>
        <div className="scroll" style={{ borderRight: "1px solid #ccc", background: "#fff" }}>
          {horses.map(h => {
            const plan = planned(world, h.id);
            return (
              <div key={h.id} className={`hs ${h.id === horse.id ? "on" : ""}`} onClick={() => onPage({ view: "home", horseId: h.id })}>
                <span className="im" style={{ backgroundImage: `url(./horse-${h.coat}.jpg)` }} />
                <div>
                  <a onClick={e => { e.stopPropagation(); onPage({ view: "detail", horseId: h.id }); }}>{h.name}</a>
                  <small>{h.sex}{h.age}　{runsOf(h).length}戦{h.wins}勝</small>
                  <small>{needsAnswer(world, h.id) ? <span className="bdg">返事待ち</span> : plan ? `次走　${dayLabel(plan.week)} ${plan.race.name}` : h.paused ? "休止中" : h.restUntil ? "休養中" : "次走　未定"}</small>
                  <NameVoice name={h.name} />
                </div>
              </div>
            );
          })}
          {horses.length < slotsOf(me) && <button className="btn wh" style={{ width: 160, height: 28, margin: "10px auto", fontSize: 12 }} onClick={() => open("ranch")}>牧場から迎える</button>}
        </div>
        <Report key={horse.id} world={world} horse={horse} onPick={() => open("pick")} />
      </div>
    </div>
  );
}

/** 実況で呼ぶ声ができているか。押すと聴ける */
function NameVoice({ name }: { name: string }) {
  const s = useNameState(name);
  if (s === undefined) return null;
  if (s === "making") return <small style={{ color: "#777" }}>実況の声を作っています…</small>;
  return <small><button style={{ all: "unset", cursor: "pointer", color: "#3150b8", padding: "2px 0" }} onClick={e => { e.stopPropagation(); void tryName(name); }}>▶ 実況の声を聴く{s === "ready" ? "" : "（仮の声）"}</button></small>;
}

/** 右側：調教師の報告、次走、今月の方針 */
function Report({ world, horse, onPick }: { world: World; horse: HorseView; onPick: () => void }) {
  const rows = nextRows(world, horse.id), first = isFirstWeek(world);
  const [picked, setPicked] = useState<string>();
  const [policy, setPolicy] = useState<Policy>(horse.policy ?? "auto");
  const [told, setTold] = useState(false);
  const row = rows.find(r => r.race.id === picked) ?? rows[0];
  const tell = () => {
    dispatch({ type: "answer", horseId: horse.id, next: row?.race.id ?? null, ...(first && { policy }) });
    setPicked(row?.race.id);
    setTold(true);
  };
  return (
    <div className="scroll" style={{ padding: "9px var(--R) 0 12px" }}>
      <div className="box">
        <div className="t0">調教師の報告<span>{horse.trainer}</span></div>
        <div style={{ padding: "6px 10px 7px", fontSize: 13, lineHeight: "20px" }}>{horse.report}{horse.ask && <><br />{horse.ask.text}</>}</div>
        {horse.ask && (
          <div style={{ display: "flex", gap: 6, padding: "0 10px 8px" }}>
            {horse.ask.weeks.map(n => <button key={n} className={`btn ${n ? "bl" : "wh"}`} style={{ flex: 1, height: 28, fontSize: 12 }} onClick={() => dispatch({ type: "rest", horseId: horse.id, weeks: n })}>{n ? `${n}週休ませる` : horse.ask!.kind === "leg" ? "このまま走らせる" : "休ませない"}</button>)}
          </div>
        )}
      </div>
      <div className="box" style={{ marginTop: 8 }}>
        <div className="t0" style={{ alignItems: "center", padding: "3px 4px 3px 10px" }}>
          次走　調教師のおすすめ
          <button className="btn bl" style={{ width: "auto", height: 26, fontSize: 12, fontWeight: 700, padding: "0 14px" }} onClick={onPick}>開催日程から選ぶ</button>
        </div>
        {!rows.length && <div style={{ padding: "8px 10px", fontSize: 12.5 }}>出られるレースがありません。しばらく休ませます。</div>}
        {rows.map(r => (
          <div key={r.race.id} className={`cd ${r === row ? "on" : ""}`} onClick={() => { setPicked(r.race.id); setTold(false); }}>
            <i className="o" />
            <span>{dayLabel(r.week)}</span>
            <span style={{ whiteSpace: "nowrap" }}><a>{r.race.name}</a><GradeTag grade={r.race.grade} /></span>
            <span>{surfaceLabel(r.race.surface)}{r.race.distance}</span>
            <span style={{ textAlign: "right", color: "#444", whiteSpace: "nowrap" }}>{r.reason}</span>
          </div>
        ))}
      </div>
      {row?.warn && <div className="warn">疲れが残ったまま出ることになりそうです。ケガに気をつけてください。</div>}
      {first && (
        <>
          <div style={{ margin: "6px 0 4px", fontSize: 12, fontWeight: 700 }}>{dayLabel(world.week).split("月")[0]}月の調教方針</div>
          <div className="pl">{POLICIES.map(([k, label]) => <span key={k} className={k === policy ? "on" : ""} onClick={() => { setPolicy(k); setTold(false); }}>{label}</span>)}</div>
        </>
      )}
      <button className="btn rd" style={{ height: 33, marginTop: 8 }} onClick={tell}>{told ? "伝えました" : "これで伝える"}</button>
    </div>
  );
}
