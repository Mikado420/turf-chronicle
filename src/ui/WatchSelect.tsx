// 観戦の選択。左は自分の印、右でレースごとの見方
import { useEffect, useMemo, useRef, useState } from "react";
import { CONFIG } from "../config";
import type { World, Watch } from "../game/types";
import { weekView } from "../game/view";
import { clock, frame, gradeClass, gradeLabel } from "./format";
import { stage3d, want3d } from "./stage3d";
import { dispatch } from "./store";

const MARKS = ["◎", "○", "▲", "△"] as const;
const CHOICES: [Watch, string][] = [["skip", "飛ばす"], ["digest", "ダイジェスト"], ["full", "すべて"]];
const th = { height: 28, fontSize: 17 } as const;

export function WatchSelect({ world }: { world: World }) {
  const views = useMemo(() => weekView(world), [world]);
  const [pick, setPick] = useState<Record<string, Watch>>(() => Object.fromEntries(views.map(v => [v.race.id, v.watch as Watch])));
  const [left, setLeft] = useState<number>(CONFIG.popup.voteSec);
  const latest = useRef(pick), done = useRef(false);
  latest.current = pick;
  const decide = () => {
    if (done.current) return;
    done.current = true;
    for (const [raceId, watch] of Object.entries(latest.current)) dispatch({ type: "watch", raceId, watch });
    dispatch({ type: "run" });
  };
  useEffect(() => {
    const end = Date.now() + CONFIG.popup.voteSec * 1000;
    const id = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s) decide(); }, 250);
    return () => clearInterval(id);
  }, []);
  const seen = Object.values(pick).some(w => w !== "skip");
  useEffect(() => { if (seen && want3d()) stage3d().catch(() => {}); }, [seen]); // 選んでいる間に、3Dの部品を読んでおく
  const main = views[views.length - 1];
  return (
    <div className="ph s3">
      <div className="A" style={{ height: 36, gap: 12 }}>
        <div className="w">{views.map((v, i) => <span key={v.race.id} className={i === views.length - 1 ? "on" : ""}>{v.race.name}<i className={gradeClass(v.race.grade)}>{gradeLabel(v.race.grade)}</i></span>)}</div>
        <i style={{ marginLeft: "auto" }} />
        <span className="t">投票の残り<b>{clock(left)}</b></span>
      </div>
      <div className="H"><h1>自分の印</h1><span>{main?.race.name}　締め切りました</span></div>
      <div className="G">
        <div className="scroll">
          <table><tbody>
            <tr><th style={{ ...th, fontSize: 12 }}>レース</th>{MARKS.map((m, i) => <th key={m} style={{ ...th, ...(i === 0 && { color: "#d0021b" }) }}>{i === 1 ? <span className="mk">{m}</span> : m}</th>)}</tr>
            {views.map(v => (
              <tr key={v.race.id} style={{ height: 51 }}>
                <td style={{ paddingLeft: "var(--L)", width: 150, fontWeight: 700, fontSize: 13, textAlign: "left" }}>{v.race.name}</td>
                {MARKS.map(m => <td key={m} style={{ width: 70 }}>{v.entries.filter(e => e.mark === m).map(e => <span key={e.n} className={`no w${frame(e.n, v.entries.length)}`}>{e.n}</span>)}</td>)}
              </tr>
            ))}
          </tbody></table>
        </div>
        <div className="R">
          <h2>どう見る？</h2>
          <div className="scroll" style={{ position: "absolute", left: 11, right: "var(--R)", top: 28, bottom: 52 }}>
            {views.map(v => (
              <div key={v.race.id} style={{ marginTop: 1 }}>
                <b style={{ fontSize: 12.5 }}>{v.race.name}</b><span className={gradeClass(v.race.grade)} style={{ marginLeft: 5 }}>{gradeLabel(v.race.grade)}</span>
                <div className="bg" style={{ gridTemplateColumns: "1fr 1.35fr 1fr", marginTop: 1 }}>
                  {CHOICES.map(([w, label]) => <span key={w} className={pick[v.race.id] === w ? "on" : ""} style={{ fontSize: 11.5, height: 24, lineHeight: "22px", whiteSpace: "nowrap", cursor: "pointer" }} onClick={() => setPick({ ...pick, [v.race.id]: w })}>{label}</span>)}
                </div>
              </div>
            ))}
          </div>
          <div style={{ position: "absolute", left: 11, right: "var(--R)", bottom: 14 }}><button className="btn rd" style={{ height: 36 }} onClick={decide}>決定</button></div>
        </div>
      </div>
    </div>
  );
}
