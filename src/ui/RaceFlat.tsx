// 2Dの観戦画面。3Dが使えない端末と、2Dを選んだとき
import type { RefObject } from "react";
import type { Bet } from "../core/types";
import { positions, standings, stoppedAt, type Replay } from "../game/replay";
import type { WeekRace } from "../game/types";
import type { RaceView as View } from "../game/view";
import { BET_LABEL } from "./bets";
import { CANVAS, type Dot } from "./course";
import { setSound, useSound } from "./sound/audio";
import { directionLabel, gradeClass, gradeLabel, surfaceLabel } from "./format";

const panel = { position: "absolute", background: "#fffffff2", color: "#222", borderRadius: 4, padding: "4px 8px", fontSize: 12, lineHeight: "18px" } as const;
interface Props { r: Replay; t: number; over: boolean; view: View; week: WeekRace; bets: Bet[]; dots: Dot[]; notice: string[]; cue?: string; canvas: RefObject<HTMLCanvasElement | null>; next: () => void; skip: () => void; to3d: () => void }

export function Flat({ r, t, over, view, week, bets, dots, notice, cue, canvas, next, skip, to3d }: Props) {
  const { mute } = useSound();
  const name = (i: number) => view.entries[i]!.horse.name, order = standings(r, t), finished = over || t >= r.end;
  const rank = (finished ? week.result!.order.filter(i => r.status[i] === "ok") : order).slice(0, 5), lead = order.find(i => stoppedAt(r, i, t) === null);
  const remain = lead === undefined || (t >= r.time[lead]! && r.status[lead] === "ok") ? 0 : Math.max(0, Math.ceil((r.D - positions(r, t).s[lead]!) / 10) * 10);
  return (
    <div className="ph rc">
      <canvas ref={canvas} width={CANVAS.w * 2} height={CANVAS.h * 2} style={{ position: "absolute", left: 0, top: 0, width: CANVAS.w, height: CANVAS.h }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 34, display: "flex", alignItems: "center", gap: 8, padding: "0 var(--R) 0 var(--L)", background: "#13244c", color: "#fff" }}>
        <b style={{ fontSize: 15 }}>{view.race.name}</b><span className={gradeClass(view.race.grade)}>{gradeLabel(view.race.grade)}</span>
        <span style={{ fontSize: 11.5 }}>{view.race.course} {surfaceLabel(view.race.surface)}{view.race.distance}m {directionLabel(r.left ? "left" : "right")}</span>
        <b style={{ marginLeft: "auto", fontSize: 18 }}>{finished ? "確定" : remain > 0 ? `残り ${remain}m` : "ゴール"}</b>
        {!finished && <button className="btn wh" style={{ width: 60, height: 25, fontSize: 12, marginLeft: 14, background: "#fff" }} onClick={to3d}>3D</button>}
        <button className="btn wh" style={{ width: 80, height: 25, fontSize: 12, background: "#fff", marginLeft: finished ? 14 : 0 }} onClick={() => setSound({ mute: !mute })}>{mute ? "音を出す" : "音を消す"}</button>
        <button className="btn wh" style={{ width: 80, height: 25, fontSize: 12, background: "#fff" }} onClick={skip}>結果へ</button>
      </div>
      <div style={{ ...panel, right: 10, top: 40, width: 200 }}>
        {rank.map((i, p) => (
          <div key={i} style={{ display: "flex", gap: 6, height: 21, alignItems: "center", ...(view.entries[i]!.horse.mine && { background: "#fffbdc" }) }}>
            <b style={{ width: 26 }}>{p + 1}{finished ? "着" : "位"}</b><span className={`no w${dots[i]!.frame}`}>{i + 1}</span><span style={{ whiteSpace: "nowrap", overflow: "hidden" }}>{name(i)}</span>
          </div>
        ))}
      </div>
      <div style={{ ...panel, right: 10, top: 156, width: 200, maxHeight: 92, overflow: "auto" }}>
        <b>自分の馬券</b>
        {bets.length === 0 && <div style={{ color: "#777" }}>なし</div>}
        {bets.map((b, i) => <div key={i} style={{ display: "flex", justifyContent: "space-between" }}><span>{BET_LABEL[b.type]} {b.horses.map(h => h + 1).join("-")}</span><span>{b.amount}枚</span></div>)}
        {view.entries.filter(e => e.horse.mine).map(e => <div key={e.n} style={{ color: "#b07800", fontWeight: 700 }}>愛馬 {e.n}番 {e.horse.name}</div>)}
      </div>
      {notice.length > 0 && <div style={{ ...panel, left: 10, top: 40, color: "#c8323c", fontWeight: 700 }}>{notice.map(x => <div key={x}>{x}</div>)}</div>}
      {cue && <div style={{ position: "absolute", left: 40, right: 40, top: 260, height: 28, lineHeight: "28px", textAlign: "center", background: "#000b", color: "#fff", borderRadius: 4, fontSize: 15, fontWeight: 700 }}>{cue}</div>}
      {over && <button className="btn rd" style={{ position: "absolute", right: 12, bottom: 8, width: 120, height: 30 }} onClick={next}>次へ</button>}
    </div>
  );
}
