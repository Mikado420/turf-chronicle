// 予想の画面。残り時間と取消の知らせもここで持つ
import { useEffect, useMemo, useState } from "react";
import { betLimit } from "../core/money";
import type { Bet } from "../core/types";
import { oddsNow } from "../game/baken";
import { STYLES, type World } from "../game/types";
import { ownerAt, prepSec } from "../game/owner";
import { waiting } from "../game/stable";
import { weekView } from "../game/view";
import { nextMark, sum } from "./bets";
import { BuyPanel, Scratched } from "./BuyPanel";
import { Detail } from "./Detail";
import { GOING, clock, directionLabel, gradeClass, gradeLabel, surfaceLabel } from "./format";
import { HorseTable } from "./HorseTable";
import { Badge, Stable, type Page } from "./Stable";
import { dispatch } from "./store";

export interface ForecastStart { race?: number; detail?: number; left?: number; page?: Page }
type Side = { kind: "buy" } | { kind: "detail"; n: number } | { kind: "scratch" };

export function Forecast({ world, weekSec, start = {} }: { world: World; weekSec: number; start?: ForecastStart }) {
  const views = useMemo(() => weekView(world), [world]);
  const [tab, setTab] = useState(start.race ?? Math.max(0, views.length - 1));
  const [side, setSide] = useState<Side>(start.detail !== undefined ? { kind: "detail", n: start.detail } : { kind: "buy" });
  const me = ownerAt(world);
  const [left, setLeft] = useState(() => start.left ?? prepSec(world));
  const [deadline] = useState(() => Date.now() + left * 1000);
  const [returned, setReturned] = useState<Record<string, Bet[]>>({});
  // 愛馬の画面は上に重ねる。馬がいなければ牧場から始める
  const [page, setPage] = useState<Page | null>(() => start.page ?? (Object.values(world.horses).some(h => h.ownerId === me.id && !h.retired) ? null : { view: "ranch" }));
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((deadline - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [deadline]);

  const view = views[tab], week = world.races[tab];
  const told = (i: number) => world.races[i]!.scratched.length > 0 && left <= world.races[i]!.scratchAt;
  const toldKey = world.races.map((_, i) => +told(i)).join("");

  // 知らせた取消は、買い目から外して枚数を戻す
  useEffect(() => {
    world.races.forEach((w, i) => {
      if (!told(i)) return;
      const bets = me.bets[w.race.id] ?? [], back = bets.filter(b => b.horses.some(h => w.scratched.includes(h)));
      if (!back.length) return;
      setReturned(r => ({ ...r, [w.race.id]: [...(r[w.race.id] ?? []), ...back] }));
      dispatch({ type: "bet", raceId: w.race.id, bets: bets.filter(b => !back.includes(b)) });
    });
  }, [toldKey, me.bets]);
  useEffect(() => { if (told(tab)) setSide({ kind: "scratch" }); else if (side.kind === "scratch") setSide({ kind: "buy" }); }, [toldKey, tab]);

  const year = Math.round((weekSec * 52) / 60);
  const stable = page && <div className="over"><Stable world={world} page={page} left={left} onPage={setPage} /></div>;
  const bar = (
    <div className="A" style={{ height: 36, gap: 12 }}>
      <div className="w">
        {views.map((v, i) => (
          <span key={v.race.id} className={i === tab ? "on" : ""} ref={e => { if (i === tab) e?.scrollIntoView({ block: "nearest", inline: "nearest" }); }} onClick={() => { setTab(i); setSide({ kind: "buy" }); }}>{v.race.name}<i className={gradeClass(v.race.grade)}>{gradeLabel(v.race.grade)}</i></span>
        ))}
      </div>
      <button style={{ marginLeft: "auto", background: "#4163cd", borderRadius: 4, padding: "3px 12px 4px", color: "#fff", whiteSpace: "nowrap" }} onClick={() => setPage({ view: "home" })}>愛馬<Badge n={waiting(world)} /></button>
      <span className="t">締切まで<b>{clock(left)}</b></span>
      {views.length <= 3 && <span className="pace">このペースなら1年<br />約{Math.floor(year / 60)}時間{year % 60}分</span>}
    </div>
  );
  const ready = () => dispatch({ type: "close" });
  if (!view || !week) {
    return <div className="ph s0">{bar}<div style={{ position: "absolute", left: 0, right: 0, top: 100, textAlign: "center" }}>今週の重賞はありません<button className="btn rd" style={{ width: 240, height: 40, margin: "16px auto" }} onClick={ready}>準備完了</button></div>{stable}</div>;
  }

  const notice = told(tab);
  const entries = view.entries.map((e, i) => {
    // 取消は知らせてから、除外は締め切りの後で出す
    const out = notice && week.scratched.includes(i), od = notice && week.oddsAfterScratch ? oddsNow(world, week) : undefined;
    return { ...e, out, ...(od && { odds: { win: od.win[i]!, place: od.place[i]!, pop: od.pop[i]! } }) };
  });
  const id = view.race.id, marks = me.marks[id] ?? {}, bets = me.bets[id] ?? [];
  const limit = betLimit(me.medals) - sum(Object.entries(me.bets).filter(([k]) => k !== id).flatMap(([, v]) => v));
  const race = view.race, styles = STYLES.map(s => ({ s, k: entries.filter(e => !e.out && e.horse.style === s).length })).filter(x => x.k || ["逃げ", "先行", "差し", "追込"].includes(x.s)).map(x => `${x.s}${x.k}`);
  const picked = side.kind === "detail" ? entries[side.n] : undefined;
  return (
    <div className="ph s0">
      {bar}
      <div className="H">
        <h1>{race.name}</h1>
        <span>{race.course}　<b className={race.surface === "turf" ? "tf" : ""}>{surfaceLabel(race.surface)}</b>{race.distance}m {directionLabel(race.direction)}　{entries.length}頭　馬場：{GOING[view.going]}</span>
        <div className="in"><span>{styles.join("　")}</span></div>
      </div>
      <div className="G">
        <HorseTable key={`t${id}`} race={race} entries={entries} onName={n => setSide({ kind: "detail", n })} onMark={n => dispatch({ type: "mark", raceId: id, n, mark: nextMark(marks, n) })} />
        {picked ? <Detail entry={picked} size={entries.length} onClose={() => setSide({ kind: "buy" })} />
          : side.kind === "scratch" ? <Scratched entries={entries} bets={bets} returned={returned[id] ?? []} onClose={() => setSide({ kind: "buy" })} />
          : <BuyPanel key={`b${id}`} raceId={id} table={view.table && notice && week.oddsAfterScratch ? oddsNow(world, week) : view.table} entries={entries} marks={marks} bets={bets} medals={me.medals} limit={limit} onBets={b => dispatch({ type: "bet", raceId: id, bets: b })} onReady={ready} />}
      </div>
      {stable}
    </div>
  );
}
