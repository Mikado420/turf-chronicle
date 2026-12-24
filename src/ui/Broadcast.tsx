// 中継の文字と図。向正面までは下の情報帯、直線では大きな文字だけにする（企画書10章）
import { useMemo } from "react";
import { settle } from "../core/money";
import type { Bet } from "../core/types";
import { course } from "../core/sim";
import { standings, stoppedAt, type Replay } from "../game/replay";
import type { WeekRace } from "../game/types";
import type { RaceView as View } from "../game/view";
import { BET_LABEL } from "./bets";
import { PACK, place } from "./course";
import { frame, gradeLabel } from "./format";
import { SilkArt } from "./Silk";
import type { Silks } from "./stage3d";

const jp = (m: number) => m.toLocaleString();

/** 右の小さなコース図。赤はゴールまでの残り */
function CourseMap({ r, s }: { r: Replay; s: number }) {
  const lap = 2 * r.straight + 2 * Math.PI * r.R, k = 104 / (r.straight + 2 * r.R + 30);
  const at = (x: number) => place(r, x, 0).map(v => (v * k).toFixed(1)).join(" ");
  const ring = useMemo(() => `M${Array.from({ length: 65 }, (_, i) => at((lap * i) / 64)).join("L")}Z`, [r]);
  const left = Math.max(0, r.D - s), n = Math.max(1, Math.ceil(left / 25)), [x, y] = place(r, Math.min(s, r.D), 0), [gx, gy] = place(r, r.D, 0);
  return (
    <svg width="126" height="66" viewBox="-63 -33 126 66" style={{ left: 672, bottom: 52 }}>
      <g transform="rotate(-10)" fill="none" strokeLinejoin="round">
        <path d={ring} stroke="#3f9a55" strokeWidth="8" /><path d={ring} stroke="#c8a878" strokeWidth="3" />
        {left > 0 && <path d={`M${Array.from({ length: n + 1 }, (_, i) => at(s + (left * i) / n)).join("L")}`} stroke="#ef4b43" strokeWidth="3" />}
        <path d={`M${gx * k} ${gy * k - 5}v10`} stroke="#fff" strokeWidth="2.5" />
        <circle cx={x * k} cy={y * k} r="4.2" fill="#fff" stroke="#ef4b43" strokeWidth="2.4" />
      </g>
    </svg>
  );
}

export interface HudProps { week: WeekRace; view: View; bets: Bet[]; r: Replay; t: number; over: boolean; s: number[]; v: number[]; silks: Silks[]; cue?: string; notice: string[]; pack: React.RefObject<HTMLCanvasElement | null> }

export function Hud({ week, view, bets, r, t, over, s, v, silks, cue, notice, pack }: HudProps) {
  const { race } = view, n = view.entries.length, name = (i: number) => view.entries[i]!.horse.name, order = standings(r, t), lead = order[0];
  const fin = week.result!.order.filter(i => r.status[i] === "ok"), goal = lead !== undefined && r.status[lead] === "ok" && t >= r.time[lead]!, sLead = lead === undefined ? 0 : Math.min(r.D, s[lead]!);
  const remain = goal ? 0 : Math.max(0, Math.ceil((r.D - sLead) / 10) * 10), line = sLead >= r.corner4;
  const grade = useMemo(() => course({ ...race, going: week.going }).grade, [race]);
  const surface = race.surface === "turf" ? "芝" : "ダート";

  // 左の3頭：印、愛馬、賭けた馬、人気の順にうめる
  const picks = useMemo(() => {
    const out = new Map<number, string>(), add = (i: number, tag: string) => { if (out.size < 3 && !out.has(i) && r.alive.includes(i)) out.set(i, tag); };
    view.entries.forEach((e, i) => { if (e.horse.mine) add(i, e.mark ? e.mark : "愛"); });
    for (const m of ["◎", "○", "▲", "△"]) view.entries.forEach((e, i) => { if (e.mark === m) add(i, m); });
    bets.forEach(b => b.horses.forEach(i => add(i, "買")));
    view.entries.map((e, i) => ({ i, pop: e.odds?.pop || 99 })).sort((a, b) => a.pop - b.pop).forEach(x => add(x.i, ""));
    const rank = (m: string) => ["◎", "○", "▲", "△", "愛", "買", ""].indexOf(m);
    return [...out].sort((a, b) => rank(a[1]) - rank(b[1]));
  }, [view, bets]);
  const box = (i: number) => <span className={`n w${frame(i + 1, n)}`}>{i + 1}</span>;

  // 今の順位のままなら当たる馬券
  const hits = useMemo(() => {
    if (!line || !week.odds) return [];
    const now: (number | null)[] = Array(n).fill(null); (goal && over ? fin : order).forEach((h, k) => { now[h] = k + 1; });
    const od = (week.oddsAfterScratch ?? week.odds) as unknown as Parameters<typeof settle>[2];
    return settle(bets, now, od, [...week.scratched, ...week.excluded]).filter(x => x.pay > 0 && !x.refund).map(x => x.bet);
  }, [line, order.slice(0, 3).join(), over]);
  const ticket = hits[0] ?? bets[0];

  return (
    <>
      {notice.length > 0 && <div className="news">{notice.slice(0, 4).map(x => <div key={x}>{x}</div>)}</div>}
      {t < 3 && !notice.length && <div className="card">{race.label}　{race.course}<b>{race.name}<i>{gradeLabel(race.grade)}</i></b>{surface} {jp(race.distance)}m</div>}
      {!line && t >= 0 && (
        <div className="band">
          <div className="title"><span style={{ fontSize: Math.min(14, 134 / race.name.length) }}>{race.name}</span><br /><small>― {race.course} ―</small><br /><small>残り </small><span className="num">{jp(remain)}</span><small> m</small></div>
          <div className="picks">{picks.map(([i, tag]) => <div key={i}><span>{tag}</span>{box(i)}<span style={{ paddingLeft: 3 }}><SilkArt {...silks[i]!} width={17} /></span><span className="num">{view.entries[i]!.odds?.win.toFixed(1)}</span></div>)}</div>
          <canvas ref={pack} width={PACK.w * 2} height={PACK.h * 2} style={{ left: 318, bottom: 14, width: PACK.w, height: PACK.h }} />
          <CourseMap r={r} s={sLead} />
          <div style={{ left: 652, width: 158, bottom: 12, fontSize: 11.5, textAlign: "right", lineHeight: "20px", whiteSpace: "nowrap" }}>
            <div style={{ borderBottom: "1px solid #fff9" }}>{surface} <span className="num" style={{ fontSize: 15 }}>{jp(race.distance)}</span> m</div>
            坂 <span className="num" style={{ fontSize: 15 }}>{(grade[Math.max(0, Math.round((r.D - sLead) / 10))] ?? 0).toFixed(1).replace("-0.0", "0.0")}</span> %　速さ <span className="num" style={{ fontSize: 15 }}>{lead === undefined ? "–" : (v[lead]! * 3.6).toFixed(1)}</span> km/h
          </div>
        </div>
      )}
      {line && !over && <>
        <div className="last" style={{ left: 44 }}>{goal ? "ゴール" : <>残り <span className="num">{jp(remain)}</span> m</>}</div>
        {ticket && <div className="last" style={{ right: 44 }}>{BET_LABEL[ticket.type]} <span className="num" style={{ fontSize: 21 }}>{ticket.horses.map(h => h + 1).join("-")}</span> {hits.length > 0 ? <span style={{ color: "#ffe14d" }}>的中圏内{hits.length > 1 ? ` ほか${hits.length - 1}点` : ""}</span> : <span style={{ opacity: 0.75, fontWeight: 500 }}>圏外</span>}</div>}
      </>}
      {over && <div className="goal"><b style={{ fontSize: 15 }}>確定</b>{fin.slice(0, 5).map((i, k) => <div key={i} style={view.entries[i]!.horse.mine ? { color: "#ffd84d" } : undefined}><span className="num">{k + 1}</span>{box(i)}<span style={{ paddingLeft: 8, overflow: "hidden" }}>{name(i)}</span><span className="num">{k === 0 ? `${Math.floor(r.time[i]! / 60)}:${(r.time[i]! % 60).toFixed(1).padStart(4, "0")}` : week.result!.margin[i] || ""}</span></div>)}</div>}
      {cue && !over && <div className="cue" style={line ? { bottom: 17, fontSize: cue.length > 22 ? 17 : 21 } : { bottom: 100 }}>{cue}</div>}
    </>
  );
}
export const outOf = (r: Replay, t: number): (0 | 1 | 2)[] => r.status.map((x, i) => (stoppedAt(r, i, t) === null ? 0 : x === "fall" ? 2 : 1));
