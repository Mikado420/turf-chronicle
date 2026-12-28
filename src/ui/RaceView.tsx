// レースの観戦。見ると選んだレースを順に再生し、GⅠは最後。3Dが使えない端末では2Dにする
import { useEffect, useMemo, useRef, useState } from "react";
import "./race.css";
import { monthOf } from "../core/calendar";
import type { Bet } from "../core/types";
import { ownerAt } from "../game/owner";
import type { World, WeekRace } from "../game/types";
import { captions } from "../game/captions";
import { positions, replay, segments, smooth, stoppedAt, type Replay } from "../game/replay";
import { weekView, type RaceView as View } from "../game/view";
import type { Frame, Shot, Stage } from "../race3d/stage";
import { Hud, outOf } from "./Broadcast";
import { CANVAS, draw, drawPack } from "./course";
import { frame } from "./format";
import { Flat } from "./RaceFlat";
import { keep3d, silkOf, stage3d, stageHorse, want3d } from "./stage3d";
import { setSound, soundConfig, useSound } from "./sound/audio";
import { ambience } from "./sound/race";
import { caster } from "./sound/voice";
import { dispatch } from "./store";

const top = (g: string) => Number(g === "G1" || g === "Jpn1");
/** 開発中の確認用。at=レースの秒で止める */
export interface RaceStart { at?: number; cam?: Pick }

export function RaceView({ world, start = {} }: { world: World; start?: RaceStart }) {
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
  return <One key={i} world={world} week={world.races[i]!} view={views[i]!} bets={ownerAt(world).bets[world.races[i]!.race.id] ?? []} used={used.current} at={start.at} first={start.cam} skip={finish} on3d={on3d} turn={(v, save) => { setOn3d(v); if (save) keep3d(v); }} next={() => (k + 1 < queue.length ? setK(k + 1) : finish())} />;
}

type Pick = "auto" | "me" | "jk" | "sky";
const CAMS: [Pick, string][] = [["auto", "中継"], ["me", "愛馬"], ["jk", "騎手"], ["sky", "空から"]];
const WAIT = 2.5; // 発走前に、ゲートの中を見せる秒

/** 中継のカメラの切り替え。発走→スタンドから→向正面で近くから→スタンドから→勝ち馬 */
function director(r: Replay, t: number, lead: number): Shot {
  const win = r.order.find(i => r.status[i] === "ok"), X = r.D - lead;
  if (win !== undefined && t > r.time[win]! + 1.6) return "win";
  if (t < 4.8) return "gate";
  const back = X - (r.D - r.corner3); // 3コーナーまでの残り
  return back > 40 && back < 190 && t > 12 ? "low" : "tv";
}

interface OneProps { world: World; week: WeekRace; view: View; bets: Bet[]; used: Record<string, string>; at?: number; first?: Pick; on3d: boolean; turn: (on: boolean, save: boolean) => void; next: () => void; skip: () => void }

function One({ world, week, view, bets, used, at, first, on3d, turn, next, skip }: OneProps) {
  const r = useMemo(() => replay(week)!, [week]);
  const size = view.entries.length, name = (i: number) => view.entries[i]!.horse.name;
  const mine0 = view.entries.findIndex(e => e.horse.mine);
  const cues = useMemo(() => captions(r, week.seed, { name, race: week.race.name, mine: mine0 < 0 ? undefined : mine0 }, used), [r]);
  const dots = useMemo(() => view.entries.map(e => ({ n: e.n, frame: frame(e.n, size), mine: e.horse.mine })), [view]);
  const silks = useMemo(() => view.entries.map(e => silkOf(e, ownerAt(world))), [view]);
  const parts = useMemo(() => segments(r, week.watch === "full" ? "full" : "digest"), [r]);
  const [t, setT] = useState(at ?? (on3d ? -WAIT : 0)); // 文字の更新は1秒に10回まで
  const [over, setOver] = useState(false);
  const [cam, setCam] = useState<Pick>(first ?? "auto");
  const [stage, setStage] = useState<Stage | null>(null);
  const clock = useRef(at ?? (on3d ? -WAIT : 0)), camRef = useRef(cam), film = useRef<HTMLDivElement>(null), flat = useRef<HTMLCanvasElement>(null), pack = useRef<HTMLCanvasElement>(null), shown = useRef(-9);
  camRef.current = cam;
  const mine = view.entries.findIndex(e => e.horse.mine), honmei = view.entries.findIndex(e => e.mark === "◎"), sel = [mine, honmei, bets[0]?.horses[0] ?? -1, r.order[0]!].find(i => i >= 0 && r.alive.includes(i))!;

  // 音：時計に合わせて、実況・歓声・足音を鳴らす
  const { mute } = useSound(), noise = useRef<{ voice: ReturnType<typeof caster>; air: ReturnType<typeof ambience> } | null>(null);
  const goal = useMemo(() => Math.min(r.end, ...r.order.filter(i => r.status[i] === "ok").map(i => r.time[i]!)), [r]);
  useEffect(() => {
    if (at !== undefined) return;
    const voice = caster(cues, name, i => view.entries[i]!.horse.mine), air = ambience({ dirt: week.race.surface === "dirt", big: top(week.race.grade) ? 1.15 : 0.9 });
    noise.current = { voice, air };
    return () => { noise.current = null; voice.stop(); air.stop(); };
  }, [r]);
  const hear = (c: number, ear: string, p: { s: number[]; v: number[] }) => {
    const n = noise.current; if (!n) return;
    const lead = Math.max(...r.alive.map(i => p.s[i]!)), run = r.alive.filter(i => p.v[i]! > 0);
    n.voice.at(c); n.air.at({ t: c, remain: Math.max(0, r.D - lead), end: goal, ear, speed: c < 0 || !run.length ? 0 : run.reduce((a, i) => a + p.v[i]!, 0) / run.length, talking: n.voice.busy() });
  };

  /** 時計を dt 秒進める。ダイジェストでは、次の区間へ飛ぶ */
  const advance = (dt: number) => {
    let c = clock.current + dt;
    const k = parts.findIndex(([a, b]) => clock.current < b && clock.current >= Math.min(a, a === 0 ? -WAIT : a));
    if (k >= 0 && k + 1 < parts.length && c >= parts[k]![1]) c = parts[k + 1]![0];
    clock.current = c;
    if (Math.abs(c - shown.current) >= 0.1) { shown.current = c; setT(Math.min(c, r.end)); if (c >= r.end) setOver(true); }
    return c;
  };
  const look = (c: number): Frame => {
    const p = smooth(r, c), lead = Math.max(...r.alive.filter(i => stoppedAt(r, i, c) === null).map(i => p.s[i]!), 0);
    const g = pack.current?.getContext("2d"); if (g) { g.setTransform(2, 0, 0, 2, 0, 0); drawPack(g, r, c, p, dots); }
    const shot = camRef.current === "auto" ? director(r, c, lead) : camRef.current;
    hear(c, shot, p);
    return { ...p, out: outOf(r, c), shot };
  };

  // 3D：舞台を借りて、レースを組み立ててから時計を動かす
  useEffect(() => {
    if (!on3d) return;
    let live = true, st: Stage | null = null;
    document.body.dataset.wait = "1";
    stage3d().then(s => {
      if (!live) return;
      st = s; s.onLost = s.onSlow = () => turn(false, false); // 描けなくなったとき、いちばん粗くしても遅いときは2Dにする
      s.setRace({ race: view.race, month: monthOf(view.race), going: view.going, horses: view.entries.map((e, i) => (r.alive.includes(i) ? stageHorse(e, size, ownerAt(world)) : null)), sel });
      s.canvas.className = "film"; film.current!.replaceChildren(s.canvas);
      const px = () => (film.current!.getBoundingClientRect().width / CANVAS.w) * devicePixelRatio;
      const q = soundConfig().quality; s.fixed = q === "light" ? 6 : q === "high" ? 0 : undefined; if (s.fixed !== undefined) s.level(s.fixed);
      s.setPixels(px()); s.warm(look(clock.current));
      if (at !== undefined) { s.step(0, look(at)); s.step(1 / 60, look(at + 1 / 60)); setStage(s); setTimeout(() => { s.step(0, look(at)); delete document.body.dataset.wait; }, 60); return; }
      setStage(s); delete document.body.dataset.wait;
      s.start(dt => { if (!live || !film.current) return null; s.setPixels(px()); return look(advance(dt)); });
    }).catch(e => { if (import.meta.env.DEV) console.error(e); delete document.body.dataset.wait; if (live) turn(false, false); });
    return () => { live = false; delete document.body.dataset.wait; st?.stop(); };
  }, [on3d, r]);

  // 2D：3Dを使わないとき
  useEffect(() => {
    if (on3d) return;
    clock.current = Math.max(0, clock.current); let id = 0, last = 0;
    const tick = (now: number) => {
      const c = at ?? advance(last ? Math.min(0.25, (now - last) / 1000) : 0); last = now;
      const g = flat.current?.getContext("2d"); if (g) { g.setTransform(2, 0, 0, 2, 0, 0); draw(g, r, Math.min(c, r.end), dots); }
      if (at === undefined) hear(c, "flat", smooth(r, c));
      if (at === undefined) id = requestAnimationFrame(tick);
    };
    id = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(id);
  }, [on3d, r]);
  useEffect(() => { if (!over) return; const id = setTimeout(next, 6000); return () => clearTimeout(id); }, [over]);

  const notice = [
    ...(t < 6 ? [...week.scratched.map(i => `取消　${i + 1}番 ${name(i)}`), ...week.excluded.map(i => `除外　${i + 1}番 ${name(i)}`)] : []),
    ...(over && week.result!.inquiry ? [week.result!.inquiry.demoted ? "審議　着順が変わりました" : "審議　着順のとおり確定"] : []),
    ...r.alive.filter(i => stoppedAt(r, i, t) !== null).map(i => `中止　${i + 1}番 ${name(i)}`),
  ];
  const cue = [...cues].reverse().find(c => c.t <= t && t - c.t < 8)?.text;
  if (!on3d) return <Flat r={r} t={t} over={over} view={view} week={week} bets={bets} dots={dots} notice={notice} cue={cue} canvas={flat} next={next} skip={skip} to3d={() => turn(true, true)} />;
  const now = positions(r, Math.max(0, t)), v = t < 0 ? now.s.map(() => 0) : smooth(r, t).v;
  return (
    <div className="live">
      <div ref={film} />
      {stage && <Hud week={week} view={view} bets={bets} r={r} t={t} over={over} s={now.s} v={v} silks={silks} cue={cue} notice={notice} pack={pack} />}
      {!stage && <div className="wait">{view.race.course}競馬場を準備しています<button className="btn wh" style={{ height: 36, width: 160, background: "#fff", margin: "auto" }} onClick={() => turn(false, false)}>2Dで見る</button></div>}
      <div className="tools">
        {stage && !over && CAMS.filter(([id]) => id !== "me" || sel !== undefined).map(([id, label]) => <button key={id} className={cam === id ? "on" : ""} onClick={() => setCam(id)}>{id === "me" && mine !== sel ? `${sel + 1}番` : label}</button>)}
        {stage && !over && <button onClick={() => turn(false, true)}>2D</button>}
        <button aria-pressed={!mute} onClick={() => setSound({ mute: !mute })}>{mute ? "音を出す" : "音を消す"}</button>
        <button onClick={skip}>結果へ</button>
      </div>
      {over && <button className="btn rd" style={{ position: "absolute", right: 14, bottom: 14, width: 130, height: 36, textShadow: "none" }} onClick={next}>次へ</button>}
    </div>
  );
}
