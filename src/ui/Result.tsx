// 結果。左に今週の収支、右にレースごとの3着まで
import { useMemo, useState } from "react";
import { ownerAt } from "../game/owner";
import { isLastWeek } from "../game/game";
import type { Mood, World } from "../game/types";
import { weekView } from "../game/view";
import { frame, gradeClass, gradeLabel, weekLabel } from "./format";
import { ResultRace } from "./ResultRace";
import { dispatch } from "./store";

export const signed = (v: number): string => (v > 0 ? "+" : v < 0 ? "−" : "±") + Math.abs(v).toLocaleString("ja-JP");
export interface ResultStart { race?: number }

export function Result({ world, start = {} }: { world: World; start?: ResultStart }) {
  const views = useMemo(() => weekView(world), [world]);
  const [open, setOpen] = useState<number | null>(start.race ?? null);
  const [mood, setMood] = useState<Mood>();
  const ask = isLastWeek(world);
  const me = ownerAt(world), ledger = me.ledger!;
  const bets = ledger.bets.flatMap(b => b.settled);
  const prizes = ledger.prize.filter(p => world.horses[p.horseId]?.ownerId === me.id);
  const total = ledger.after - ledger.before;
  const rows: [string, number][] = [
    ...prizes.map(p => [`賞金（${p.race}${p.place}着）`, p.gross] as [string, number]),
    ["調教師などの取り分", -prizes.reduce((a, p) => a + p.cut, 0)],
    ["預託料", -prizes.reduce((a, p) => a + p.fee, 0)],
    ["馬券の払い戻し", bets.reduce((a, s) => a + s.pay, 0)],
    ["馬券の購入", -bets.reduce((a, s) => a + s.bet.amount, 0)],
  ];
  const bar = (
    <div className="A" style={{ height: 36, gap: 12 }}>
      <div className="w"><span className="on">結果</span></div>
      <span style={{ marginLeft: "auto", marginRight: "var(--R)", fontSize: 12.5, fontWeight: 500 }}>{weekLabel(world.year, world.week)}</span>
    </div>
  );
  if (open !== null) return <ResultRace world={world} week={world.races[open]!} view={views[open]!} bar={bar} close={() => setOpen(null)} />;
  return (
    <div className="ph s10">
      {bar}
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, bottom: 0, display: "grid", gridTemplateColumns: "300px 1fr" }}>
        <div className="scroll" style={{ padding: "9px 14px 0 var(--L)", borderRight: "1px solid #ccc" }}>
          <div style={{ fontSize: 12.5, fontWeight: 700 }}>今週の収支</div>
          <div className={total < 0 ? "mi" : "pl2"} style={{ fontSize: 34, fontWeight: 700, lineHeight: "42px" }}>{signed(total)}<span style={{ fontSize: 14, color: "#444" }}> 枚</span></div>
          <div style={{ marginTop: 3 }}>
            {rows.filter(x => x[1] !== 0).map(([label, v], i) => <div key={i} className="sum"><span>{label}</span><b className={v < 0 ? "mi" : "pl2"}>{signed(v)}</b></div>)}
          </div>
        </div>
        <div style={{ padding: "3px var(--R) 0 12px", position: "relative", minHeight: 0 }}>
          <div className="scroll" style={{ position: "absolute", left: 12, right: "var(--R)", top: 3, bottom: ask ? 80 : 46 }}>
            {world.races.map((w, k) => {
              const view = views[k]!, res = w.result!, settled = ledger.bets.find(b => b.raceId === w.race.id)?.settled ?? [];
              const diff = settled.reduce((a, s) => a + s.pay - s.bet.amount, 0), mine = view.entries.filter(e => e.horse.mine);
              const hit = settled.filter(s => s.pay > 0 && !s.refund).length;
              return (
                <div key={w.race.id} className="rw" style={{ cursor: "pointer", ...(mine.length > 0 && { background: "#fffbdc" }) }} onClick={() => setOpen(k)}>
                  <h3>{w.race.name} <span className={gradeClass(w.race.grade)} style={{ fontSize: 9.5, lineHeight: "13px", padding: "0 6px" }}>{gradeLabel(w.race.grade)}</span>
                    {mine.map(e => <span key={e.n} style={{ fontSize: 11.5, color: "#e8590c" }}>{e.horse.name} {own(w, e.n - 1)}</span>)}</h3>
                  <div className="o3">{res.order.filter(i => res.status[i] === "ok").slice(0, 3).map(i => <span key={i}><b>{res.place[i]}着</b><span className={`no w${frame(i + 1, view.entries.length)}`}>{i + 1}</span>{view.entries[i]!.horse.name}</span>)}</div>
                  {settled.length > 0 && <div className="pm"><b className={diff < 0 ? "mi" : "pl2"}>{signed(diff)}</b>{hit ? `${hit}点 的中` : settled.every(s => s.refund) ? "返還" : "はずれ"}</div>}
                </div>
              );
            })}
          </div>
          <button className="btn rd" style={{ position: "absolute", left: 12, width: "calc(100% - 12px - var(--R))", bottom: 9, height: 31 }} onClick={() => dispatch({ type: "next", mood })}>次の週へ</button>
          {ask && (
            <div className="mood" style={{ position: "absolute", left: 12, right: "var(--R)", bottom: 46 }}>
              <span>この1か月はどうでしたか？</span>
              {(["退屈", "ふつう", "面白い"] as const).map(m => <button key={m} className={m === mood ? "on" : ""} onClick={() => setMood(m === mood ? undefined : m)}>{m}</button>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function own(w: World["races"][number], i: number): string {
  if (w.scratched.includes(i)) return "取消";
  if (w.excluded.includes(i)) return "除外";
  const place = w.result!.place[i];
  return place != null ? `${place}着` : "中止";
}
