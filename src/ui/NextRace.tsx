// 開催日程から次走を選ぶ
import { useState } from "react";
import { picks, type Pick } from "../game/stable";
import { monthAt } from "../game/week";
import type { HorseView, World } from "../game/types";
import { surfaceLabel } from "./format";
import { GradeTag, dayLabel } from "./Stable";
import { dispatch } from "./store";

const keyOf = (p: Pick) => `${p.ahead}-${p.race.id}`;
const ageText = (p: Pick) => `${p.race.age.replace("+", "歳以上")}${p.race.age.endsWith("+") ? "" : "歳"}${p.race.sex === "female" ? "牝馬" : p.race.sex === "maleFemale" ? "牡・牝" : ""}`;

export function NextRace({ world, horse, onClose }: { world: World; horse: HorseView; onClose: () => void }) {
  const list = picks(world, horse.id), best = list.find(p => p.recommended) ?? list[0];
  const [month, setMonth] = useState(() => monthAt(best?.week ?? world.week));
  const [surface, setSurface] = useState(best?.race.surface ?? "turf");
  const [key, setKey] = useState(best ? keyOf(best) : "");
  const shown = list.filter(p => monthAt(p.week) === month && p.race.surface === surface);
  const weeks = [...new Set(shown.map(p => p.ahead))];
  const sel = shown.find(p => keyOf(p) === key);
  const start = monthAt((world.week % 52) + 1);
  const months = Array.from({ length: 12 }, (_, i) => ((start - 1 + i) % 12) + 1);
  return (
    <div style={{ position: "absolute", top: 36, left: 0, right: 0, bottom: 0, display: "grid", gridTemplateColumns: "1fr 288px" }}>
      <div style={{ display: "flex", flexDirection: "column", minHeight: 0, minWidth: 0 }}>
        <div className="fl months">
          {months.map(m => <span key={m} className={m === month ? "on" : ""} onClick={() => setMonth(m)}>{m}月</span>)}
          <i style={{ flex: 1 }} />
          {(["turf", "dirt"] as const).map(s => <span key={s} className={s === surface ? "on" : ""} onClick={() => setSurface(s)}>{s === "turf" ? "芝" : "ダート"}</span>)}
        </div>
        <div className="scroll" style={{ flex: 1 }}>
          {!weeks.length && <div style={{ padding: 16, fontSize: 13, color: "#555" }}>この月に出られるレースはありません</div>}
          {weeks.map(ahead => {
            const rows = shown.filter(p => p.ahead === ahead);
            return (
              <div key={ahead} className="wk">
                <b>{dayLabel(rows[0]!.week)}</b>
                {rows.map(p => (
                  <div key={keyOf(p)} className={`rc2 ${keyOf(p) === key ? "sel" : ""}`} onClick={() => setKey(keyOf(p))}>
                    {p.recommended && <em>おすすめ</em>}
                    <a>{p.race.name}</a>
                    <small><GradeTag grade={p.race.grade} /> {p.race.course} <b style={{ color: "#222" }}>{surfaceLabel(p.race.surface)}{p.race.distance}</b></small>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      </div>
      <div style={{ position: "relative", padding: "8px var(--R) 0 12px", borderLeft: "1px solid #ccc", background: "#fff", minHeight: 0 }}>
        <div style={{ display: "flex", alignItems: "center" }}>
          <a style={{ fontSize: sel && sel.race.name.length > 9 ? 15 : 18, whiteSpace: "nowrap" }}>{sel?.race.name ?? "レースを選ぶ"}</a>
          {sel && <GradeTag grade={sel.race.grade} />}
          <button aria-label="閉じる" onClick={onClose} style={{ marginLeft: "auto", fontSize: 22, color: "#666", lineHeight: 1 }}>×</button>
        </div>
        {sel && (
          <>
            <div className="kv"><i>時期</i><b>{dayLabel(sel.week)}{sel.gap === null ? "" : `（前走から中${sel.gap}週）`}</b></div>
            <div className="kv"><i>条件</i><b>{sel.race.course} {sel.race.surface === "turf" ? "芝" : "ダート"}{sel.race.distance}m　{ageText(sel)}</b></div>
            <div className="kv"><i>1着賞金</i><b>{sel.race.prize1.toLocaleString()}枚</b></div>
            <div className="kv"><i>出走</i><b>{sel.hasRight ? "優先出走権あり" : "出られる見込み"}</b></div>
            {sel.trial && <div className="kv"><i>{sel.trial.top}着以内</i><b>{sel.trial.name}の優先出走権</b></div>}
            <div className="box" style={{ marginTop: 7 }}>
              <div className="t0">{horse.trainer}調教師のひとこと</div>
              <div style={{ padding: "5px 9px 6px", fontSize: 12, lineHeight: "18px" }}>{sel.text}</div>
            </div>
            {sel.warn && <div className="warn">疲れが残りそうです。ケガに気をつけてください。</div>}
            <button className="btn rd" style={{ position: "absolute", left: 12, right: "var(--R)", bottom: 13, height: 36, width: "auto" }}
              onClick={() => { dispatch({ type: "answer", horseId: horse.id, next: sel.race.id }); onClose(); }}>次走にする</button>
          </>
        )}
      </div>
    </div>
  );
}
