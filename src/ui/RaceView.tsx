// レースの観戦。見ると選んだレースを順に再生し、GⅠは最後
import { useEffect, useMemo, useRef, useState } from "react";
import type { Bet } from "../core/types";
import type { World, WeekRace } from "../game/types";
import { captions } from "../game/captions";
import { positions, replay, segments, standings, stoppedAt } from "../game/replay";
import { weekView, type RaceView as View } from "../game/view";
import { BET_LABEL } from "./bets";
import { CANVAS, draw } from "./course";
import { directionLabel, frame, gradeClass, gradeLabel, surfaceLabel } from "./format";
import { dispatch } from "./store";

const top = (g: string) => Number(g === "G1" || g === "Jpn1");
/** 開発中の確認用。at=レースの秒で止める */
export interface RaceStart { at?: number }

export function RaceView({ world, start = {} }: { world: World; start?: RaceStart }) {
  const views = useMemo(() => weekView(world), [world]);
  const [queue] = useState(() => world.races.map((_, i) => i)
    .filter(i => world.races[i]!.watch !== "skip" && world.races[i]!.input)
    .sort((a, b) => top(world.races[a]!.race.grade) - top(world.races[b]!.race.grade)));
  const [k, setK] = useState(0);
  const used = useRef<Record<string, string>>({}), done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; dispatch({ type: "shown" }); } };
  useEffect(() => { if (!queue.length) finish(); }, []);
  const i = queue[k];
  if (i === undefined) return null;
  return <One key={i} week={world.races[i]!} view={views[i]!} bets={world.bets[world.races[i]!.race.id] ?? []} used={used.current} at={start.at} skip={finish} next={() => (k + 1 < queue.length ? setK(k + 1) : finish())} />;
}

const panel = { position: "absolute", background: "#fffffff2", color: "#222", borderRadius: 4, padding: "4px 8px", fontSize: 12, lineHeight: "18px" } as const;

function One({ week, view, bets, used, at, next, skip }: { week: WeekRace; view: View; bets: Bet[]; used: Record<string, string>; at?: number; next: () => void; skip: () => void }) {
  const r = useMemo(() => replay(week)!, [week]);
  const name = (i: number) => view.entries[i]!.horse.name;
  const cues = useMemo(() => captions(r, week.seed, name, used), [r]);
  const dots = useMemo(() => view.entries.map(e => ({ n: e.n, frame: frame(e.n, view.entries.length), mine: e.horse.mine })), [view]);
  const [t, setT] = useState(at ?? 0);
  const [over, setOver] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (at !== undefined) return;
    const parts = segments(r, week.watch === "full" ? "full" : "digest"), from = performance.now();
    let id = requestAnimationFrame(function tick(now) {
      let rest = (now - from) / 1000;
      for (const [a, b] of parts) {
        if (rest < b - a) { setT(a + rest); id = requestAnimationFrame(tick); return; }
        rest -= b - a;
      }
      setT(r.end); setOver(true);
    });
    return () => cancelAnimationFrame(id);
  }, [r]);
  useEffect(() => {
    if (!over) return;
    const id = setTimeout(next, 5000);
    return () => clearTimeout(id);
  }, [over]);
  useEffect(() => { const g = canvas.current!.getContext("2d")!; g.setTransform(2, 0, 0, 2, 0, 0); draw(g, r, t, dots); }, [r, t, dots]);

  const order = standings(r, t), finished = over || t >= r.end;
  const rank = (finished ? r.order.filter(i => r.status[i] === "ok") : order).slice(0, 5);
  const cue = [...cues].reverse().find(c => c.t <= t && t - c.t < 8);
  const lead = order[0];
  const remain = lead === undefined || (t >= r.time[lead]! && r.status[lead] === "ok") ? 0 : Math.max(0, Math.ceil((r.D - positions(r, t).s[lead]!) / 10) * 10);
  const notice = [
    ...(t < 6 ? [...week.scratched.map(i => `取消　${i + 1}番 ${name(i)}`), ...week.excluded.map(i => `除外　${i + 1}番 ${name(i)}`)] : []),
    ...(finished && week.result!.inquiry ? [week.result!.inquiry.demoted ? "審議　着順が変わりました" : "審議　着順のとおり確定"] : []),
    ...r.alive.filter(i => stoppedAt(r, i, t) !== null).map(i => `中止　${i + 1}番 ${name(i)}`),
  ];
  const mine = view.entries.filter(e => e.horse.mine);

  return (
    <div className="ph rc">
      <canvas ref={canvas} width={CANVAS.w * 2} height={CANVAS.h * 2} style={{ position: "absolute", left: 0, top: 0, width: CANVAS.w, height: CANVAS.h }} />
      <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 34, display: "flex", alignItems: "center", gap: 8, padding: "0 var(--R) 0 var(--L)", background: "#13244c", color: "#fff" }}>
        <b style={{ fontSize: 15 }}>{view.race.name}</b><span className={gradeClass(view.race.grade)}>{gradeLabel(view.race.grade)}</span>
        <span style={{ fontSize: 11.5 }}>{view.race.course} {surfaceLabel(view.race.surface)}{view.race.distance}m {directionLabel(r.left ? "left" : "right")}</span>
        <b style={{ marginLeft: "auto", fontSize: 18 }}>{finished ? "確定" : remain > 0 ? `残り ${remain}m` : "ゴール"}</b>
        <button className="btn wh" style={{ width: 80, height: 25, fontSize: 12, marginLeft: 14, background: "#fff" }} onClick={skip}>結果へ</button>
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
        {mine.map(e => <div key={e.n} style={{ color: "#b07800", fontWeight: 700 }}>愛馬 {e.n}番 {e.horse.name}</div>)}
      </div>
      {notice.length > 0 && <div style={{ ...panel, left: 10, top: 40, color: "#c8323c", fontWeight: 700 }}>{notice.map(x => <div key={x}>{x}</div>)}</div>}
      {cue && <div style={{ position: "absolute", left: 40, right: 40, top: 260, height: 28, lineHeight: "28px", textAlign: "center", background: "#000b", color: "#fff", borderRadius: 4, fontSize: 15, fontWeight: 700 }}>{cue.text}</div>}
      {over && <button className="btn rd" style={{ position: "absolute", right: 12, bottom: 8, width: 120, height: 30 }} onClick={next}>次へ</button>}
    </div>
  );
}
