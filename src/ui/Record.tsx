// 年の終わりの記録
import { yearRecord } from "../game/record";
import type { Phase, World } from "../game/types";
import { yearLabel } from "./format";
import { dispatch } from "./store";

const PHASE: Record<Phase, string> = { prep: "準備と予想", vote: "観戦の選択", race: "レース", result: "結果" };
const span = (sec: number): string => {
  const s = Math.round(sec), h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60);
  return h ? `${h}時間${m}分` : m ? `${m}分${s % 60}秒` : `${s}秒`;
};
const percent = (v: number | null): string => (v === null ? "—" : `${Math.round(v * 100)}%`);
const head = { fontSize: 12.5, fontWeight: 700, margin: "0 0 3px" } as const;

export function Record({ world, year }: { world: World; year: number }) {
  const r = yearRecord(world, year);
  const line = (label: string, value: string) => <div key={label} className="sum"><span>{label}</span><b>{value}</b></div>;
  const groups = [["GⅠのある週", r.g1], ["GⅠのない週", r.other]] as const;
  return (
    <div className="ph s10">
      <div className="A" style={{ height: 36, gap: 12 }}>
        <div className="w"><span className="on">{yearLabel(year)}の記録</span></div>
      </div>
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, bottom: 0, display: "grid", gridTemplateColumns: "280px 1fr 220px" }}>
        <div className="scroll" style={{ padding: "8px 14px 8px var(--L)", borderRight: "1px solid #ccc" }}>
          <div style={head}>合計時間</div>
          <div style={{ fontSize: 30, fontWeight: 700, lineHeight: "38px" }}>{span(r.total)}</div>
          {r.phases.map(p => line(PHASE[p.phase], span(p.sec)))}
          {groups.map(([label, g]) => (
            <div key={label} style={{ marginTop: 8 }}>
              <div style={head}>{label}（{g.weeks}週）</div>
              {line("1週の時間", span(g.sec))}
              {line("1週に賭けた枚数", `${Math.round(g.bet).toLocaleString()}枚`)}
            </div>
          ))}
        </div>
        <div className="scroll" style={{ padding: "8px 14px", borderRight: "1px solid #ccc" }}>
          {line("的中率", percent(r.hitRate))}
          {line("回収率", percent(r.returnRate))}
          <div style={{ ...head, marginTop: 10 }}>愛馬の成績</div>
          {r.horses.map(h => (
            <div key={h.id} style={{ borderBottom: "1px solid #ddd", padding: "4px 0", fontSize: 12.5, lineHeight: "18px" }}>
              <b style={{ fontSize: 14 }}>{h.name}</b>{h.retired && <small style={{ marginLeft: 6 }}>引退</small>}
              <div>今年 {h.runs}戦{h.wins}勝　通算 {h.totalRuns}戦{h.totalWins}勝　獲得{h.earnings.toLocaleString()}枚</div>
            </div>
          ))}
        </div>
        <div style={{ position: "relative", minHeight: 0 }}>
          <div className="scroll" style={{ position: "absolute", left: 14, right: "var(--R)", top: 8, bottom: 48 }}>
            <div style={head}>月ごとの感想</div>
            {r.moods.length ? <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", columnGap: 10 }}>{r.moods.map(m => line(`${m.month}月`, m.mood))}</div> : <div style={{ fontSize: 12.5 }}>回答はありません</div>}
          </div>
          <button className="btn rd" style={{ position: "absolute", left: 14, width: "calc(100% - 14px - var(--R))", bottom: 9, height: 33 }} onClick={() => dispatch({ type: "recordSeen" })}>{yearLabel(year + 1)}へ</button>
        </div>
      </div>
    </div>
  );
}
