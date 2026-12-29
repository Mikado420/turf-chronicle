// レースの観戦。見ると選んだレースを順に再生し、GⅠは最後。3Dの中継は Tv.tsx、3Dが使えない端末では2Dにする
import { useEffect, useMemo, useRef, useState } from "react";
import "./race.css";
import type { Bet } from "../core/types";
import { ownerAt } from "../game/owner";
import type { World, WeekRace } from "../game/types";
import { captions, jimaku } from "../game/captions";
import { scenesOf } from "../game/meijikkyo";
import { replay, segments, smooth, stoppedAt } from "../game/replay";
import { Machi } from "./gamen/Tsunagi";
import { tapeOf, weekView, type RaceView as View, type Tape } from "./miru";
import { draw } from "./course";
import { frame } from "./format";
import { Flat } from "./RaceFlat";
import { keep3d, want3d } from "./stage3d";
import { playsVoice, showsText, soundConfig } from "./sound/audio";
import { ambience } from "./sound/race";
import { caster } from "./sound/voice";
import { dispatch } from "./store";
import { Tv, type At } from "./Tv";

const top = (g: string) => Number(g === "G1" || g === "Jpn1");
/** 開発中の確認用。at=その所で止める */
export interface RaceStart { at?: At }

export function RaceView({ world: now, start = {} }: { world: World; start?: RaceStart }) {
  const [world] = useState(now); // 見ている間は、始めに届いた形のまま使う（ほかの人の変化で、中継を作り直さない）
  const views = useMemo(() => weekView(world), [world]);
  const [queue] = useState(() => world.races.map((_, i) => i)
    .filter(i => world.races[i]!.watch !== "skip" && world.races[i]!.input)
    .sort((a, b) => top(world.races[a]!.race.grade) - top(world.races[b]!.race.grade)));
  const [k, setK] = useState(0);
  const [on3d, setOn3d] = useState(want3d);
  const used = useRef<Record<string, string>>({}), done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; dispatch({ type: "shown" }); } };
  useEffect(() => { if (!queue.length) finish(); }, []);
  const i = queue[k];
  if (i === undefined) return null;
  return <Todoku key={i} world={world} week={world.races[i]!} view={views[i]!} bets={ownerAt(world).bets[world.races[i]!.race.id] ?? []} used={used.current} at={start.at} skip={finish} on3d={on3d} turn={(v, save) => { setOn3d(v); if (save) keep3d(v); }} next={() => (k + 1 < queue.length ? setK(k + 1) : finish())} />;
}

interface OneProps { world: World; week: WeekRace; view: View; bets: Bet[]; used: Record<string, string>; at?: At; on3d: boolean; turn: (on: boolean, save: boolean) => void; next: () => void; skip: () => void }

/** 中継の中身がそろってから始める。サーバーにつないでいるときは、届くまで待つ */
function Todoku(p: OneProps) {
  const got = tapeOf(p.world, p.week), [tape, setTape] = useState(got);
  useEffect(() => { if (!tape && got) setTape(got); }, [got]);
  const none = !!tape && tape !== "own" && !tape.replay;
  useEffect(() => { if (none) p.next(); }, [none]); // 作れなかったレースは飛ばす
  return tape && !none ? <One {...p} tape={tape} /> : <Machi text="中継を読んでいます" />;
}

function One({ world, week, view, bets, used, at, on3d, turn, next, skip, tape }: OneProps & { tape: Tape | "own" }) {
  const r = useMemo(() => (tape === "own" ? replay(week)! : tape.replay!), [week]);
  const size = view.entries.length, name = (i: number) => view.entries[i]!.horse.name;
  const mine = view.entries.findIndex(e => e.horse.mine);
  const cues = useMemo(() => tape !== "own" ? tape.cues : captions(r, week.seed, { name, race: week.race.name, mine: mine < 0 ? undefined : mine, pop: view.entries.map(e => e.odds?.pop ?? 99), g1: !!top(week.race.grade), scenes: scenesOf(week, world) }, used), [r]);
  const dots = useMemo(() => view.entries.map(e => ({ n: e.n, frame: frame(e.n, size), mine: e.horse.mine })), [view]);
  const parts = useMemo(() => segments(r, week.watch === "full" ? "full" : "digest"), [r]);
  const stop = typeof at === "number" ? Math.max(0, at) : at === undefined ? undefined : 0, clock = useRef(stop ?? 0), flat = useRef<HTMLCanvasElement>(null), shown = useRef(-9);
  const [t, setT] = useState(clock.current), [over, setOver] = useState(false); // 文字の更新は1秒に10回まで

  // 実況の声。スイッチ（CONFIG.koe）を切っている間は作らないので、読み込みもしない
  const voice = useRef<ReturnType<typeof caster> | null>(null);
  useEffect(() => {
    if (at !== undefined || !playsVoice(soundConfig())) return;
    const v = (voice.current = caster(cues, name, i => view.entries[i]!.horse.mine));
    return () => { voice.current = null; v.stop(); };
  }, [r]);
  const sub = (c: number) => (showsText(soundConfig()) ? jimaku(cues, c) : undefined);

  // 音：歓声と足音は、2Dのときだけここで鳴らす（3Dは sound/tv.ts）
  const goal = useMemo(() => Math.min(r.end, ...r.order.filter(i => r.status[i] === "ok").map(i => r.time[i]!)), [r]);

  /** 時計を dt 秒進める。ダイジェストでは、次の区間へ飛ぶ */
  const advance = (dt: number) => {
    let c = clock.current + dt;
    const k = parts.findIndex(([a, b]) => clock.current < b && clock.current >= a);
    if (k >= 0 && k + 1 < parts.length && c >= parts[k]![1]) c = parts[k + 1]![0];
    clock.current = c;
    if (Math.abs(c - shown.current) >= 0.1) { shown.current = c; setT(Math.min(c, r.end)); if (c >= r.end) setOver(true); }
    return c;
  };
  // 2D：3Dを使わないとき
  useEffect(() => {
    if (on3d) return;
    const air = at === undefined ? ambience({ dirt: week.race.surface === "dirt", big: top(week.race.grade) ? 1.15 : 0.9 }) : null; let id = 0, last = 0;
    const tick = (now: number) => {
      const c = stop ?? advance(last ? Math.min(0.25, (now - last) / 1000) : 0); last = now;
      const g = flat.current?.getContext("2d"); if (g) { g.setTransform(2, 0, 0, 2, 0, 0); draw(g, r, Math.min(c, r.end), dots); }
      if (!air) return;
      voice.current?.at(c);
      const p = smooth(r, c), run = r.alive.filter(i => p.v[i]! > 0);
      air.at({ t: c, remain: Math.max(0, r.D - Math.max(...r.alive.map(i => p.s[i]!))), end: goal, ear: "flat", talking: voice.current?.busy() ?? false, speed: run.length ? run.reduce((a, i) => a + p.v[i]!, 0) / run.length : 0 });
      id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => { cancelAnimationFrame(id); air?.stop(); };
  }, [on3d, r]);
  useEffect(() => { if (!over) return; const id = setTimeout(next, 6000); return () => clearTimeout(id); }, [over]);

  const notice = (t: number, over: boolean) => [
    ...(t < 6 ? [...week.scratched.map(i => `取消　${i + 1}番 ${name(i)}`), ...week.excluded.map(i => `除外　${i + 1}番 ${name(i)}`)] : []),
    ...(over && week.result!.inquiry ? [week.result!.inquiry.demoted ? "審議　着順が変わりました" : "審議　着順のとおり確定"] : []),
    ...r.alive.filter(i => stoppedAt(r, i, t) !== null).map(i => `中止　${i + 1}番 ${name(i)}`),
  ];
  // 発走前を全部流すのは、GⅠと愛馬の出るレースだけ
  if (on3d) return <Tv world={world} view={view} r={r} parts={parts} long={!!top(week.race.grade) || mine >= 0} at={at} notice={notice} jimaku={sub} hear={c => voice.current?.at(c)} next={next} skip={skip}
    to2d={(save, c) => { clock.current = stop ?? Math.min(r.end, Math.max(0, c)); setT(clock.current); turn(false, save); }} />;
  return <Flat r={r} t={t} over={over} view={view} week={week} bets={bets} dots={dots} notice={notice(t, over)} cue={sub(t)} canvas={flat} next={next} skip={skip} to3d={() => turn(true, true)} />;
}
