// 結果の中の1レース。着順の表、払い戻し、審議・中止・返還の説明
import type { ReactNode } from "react";
import { settle } from "../core/money";
import type { Bet } from "../core/types";
import { ownerAt } from "../game/owner";
import type { World, WeekRace } from "../game/types";
import type { RaceView } from "../game/view";
import { BET_LABEL } from "./bets";
import { frame, gradeClass, gradeLabel } from "./format";

const time = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`;
const head = { paddingLeft: "var(--L)" };

export function ResultRace({ world, week, view, bar, close }: { world: World; week: WeekRace; view: RaceView; bar: ReactNode; close: () => void }) {
  const res = week.result!, size = view.entries.length, od = week.oddsAfterScratch ?? week.odds;
  const name = (i: number) => view.entries[i]!.horse.name;
  const all = view.entries.map((_, i) => i);
  const gone = (i: number) => week.excluded.includes(i) || week.scratched.includes(i);
  const finished = res.order.filter(i => !gone(i) && res.status[i] === "ok"), stopped = res.order.filter(i => !gone(i) && res.status[i] !== "ok");
  const rows = [...finished, ...stopped, ...week.excluded, ...week.scratched];
  const settled = ownerAt(world).ledger!.bets.find(b => b.raceId === week.race.id)?.settled ?? [];

  // 払い戻しは 100枚を賭けたときの額
  const paid = (type: Bet["type"], sets: number[][]) => !od ? [] : sets.map(horses => ({ horses, pay: settle([{ type, horses, amount: 100 }], res.place, od as unknown as Parameters<typeof settle>[2])[0]!.pay })).filter(x => x.pay > 0);
  const table: [Bet["type"], { horses: number[]; pay: number }[]][] = [
    ["win", paid("win", finished.map(i => [i]))],
    ["place", paid("place", finished.map(i => [i]))],
    ["quinella", paid("quinella", finished.flatMap((a, k) => finished.slice(k + 1).map(b => [a, b].sort((x, y) => x - y))))],
  ];
  const hit = (type: Bet["type"]) => settled.some(s => s.bet.type === type && s.pay > 0 && !s.refund);

  const cause = (i: number) => res.events.some(e => e.i === i && e.type === "fib") ? "心臓の異常" : res.events.some(e => e.i === i && e.type === "bleed") ? "鼻出血" : res.status[i] === "fall" ? "落馬" : "競走中の異常";
  const notes: [string, string][] = [];
  const q = res.inquiry;
  if (q) notes.push(["審議", `${q.by + 1}番が${q.i + 1}番の進路を妨げ、${q.demoted ? `${res.place[q.by]}着に降着` : "着順のとおり確定"}`]);
  for (const i of stopped) notes.push(["中止", `${i + 1}番　${cause(i)}。騎手、馬とも命に別状なし`]);
  for (const i of week.excluded) notes.push(["除外", `${i + 1}番 ${name(i)}`]);
  for (const i of week.scratched) notes.push(["取消", `${i + 1}番 ${name(i)}`]);
  const back = settled.filter(s => s.refund);
  if (back.length) notes.push(["返還", `${[...new Set(back.flatMap(s => s.bet.horses.filter(gone)))].map(i => `${i + 1}番`).join("、")}を含む馬券　${back.reduce((a, s) => a + s.pay, 0)}枚（${back.map(s => BET_LABEL[s.bet.type]).join("・")}）`]);

  return (
    <div className="ph s11">
      {bar}
      <div style={{ position: "absolute", left: 0, right: 0, top: 36, bottom: 0, display: "grid", gridTemplateColumns: "1fr 372px" }}>
        <div style={{ borderRight: "1px solid #ccc", display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div style={{ display: "flex", alignItems: "center", flex: "none", height: 36, padding: "0 10px 0 var(--L)", gap: 7 }}>
            <b style={{ fontSize: 16 }}>{week.race.name}</b><span className={gradeClass(week.race.grade)}>{gradeLabel(week.race.grade)}</span>
          </div>
          <div className="scroll" style={{ flex: 1 }}>
            <table className="al">
              <thead><tr><th style={head}>着順</th><th>馬番</th><th>印</th><th style={{ textAlign: "left" }}>馬名</th><th>タイム</th><th>着差</th><th>人気</th></tr></thead>
              <tbody>
                {rows.map(i => {
                  const e = view.entries[i]!, ok = !gone(i) && res.status[i] === "ok";
                  const label = week.scratched.includes(i) ? "取消" : week.excluded.includes(i) ? "除外" : ok ? res.place[i] : "中止";
                  return (
                    <tr key={i} style={e.horse.mine ? { background: "#fffbdc" } : undefined}>
                      <td style={head}>{label}</td>
                      <td style={{ width: 36 }}><span className={`no w${frame(i + 1, size)}`}>{i + 1}</span></td>
                      <td style={{ width: 30 }}><span className={e.mark === "◎" ? "mk h" : "mk"} style={{ fontSize: 16 }}>{e.mark}</span></td>
                      <td style={{ textAlign: "left", padding: "0 7px" }}><a style={{ fontSize: 13.5 }}>{e.horse.name}</a></td>
                      <td style={{ fontWeight: 700 }}>{ok ? time(res.time[i]!) : ""}</td>
                      <td>{ok ? res.margin[i] : ""}</td>
                      <td style={{ width: 38 }}>{e.odds && !gone(i) ? e.odds.pop : ""}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        <div className="scroll" style={{ padding: "0 var(--R) 0 12px" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", height: 32 }}>
            <b style={{ fontSize: 13.5 }}>払い戻し<span style={{ fontSize: 11, fontWeight: 500, color: "#555", marginLeft: 6 }}>100枚あたり</span></b>
            <button aria-label="閉じる" style={{ fontSize: 20, color: "#666", width: 32, height: 30 }} onClick={close}>×</button>
          </div>
          <table className="py"><tbody>
            {table.map(([type, list]) => (
              <tr key={type} className={type === "win" ? "t1" : type === "place" ? "t2" : "t4"}>
                <th>{BET_LABEL[type]}</th>
                <td>{list.map(x => x.horses.map(h => h + 1).join(" - ")).join("　") || "—"}{hit(type) && <span className="hit">的中</span>}</td>
                <td style={{ width: 112 }}>{list.map(x => x.pay).join("・") || "—"}</td>
              </tr>
            ))}
          </tbody></table>
          {notes.length > 0 && (
            <div style={{ border: "1px solid #ddd", borderRadius: 3, marginTop: 9, fontSize: 12, lineHeight: "18px" }}>
              {notes.map(([label, text], k) => <div key={k} style={{ display: "flex", borderBottom: "1px solid #e3e3e3", padding: "5px 9px" }}><b style={{ width: 44, flex: "none", ...(label === "審議" && { color: "#c8323c" }) }}>{label}</b><span>{text}</span></div>)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
