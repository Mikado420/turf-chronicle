// レースの観戦。見ると選んだレースを順に再生し、GⅠは最後。中継は Tv.tsx
import { useEffect, useMemo, useRef, useState } from "react";
import "./race.css";
import type { World, WeekRace } from "../game/types";
import { captions, jimaku } from "../game/captions";
import { scenesOf } from "../game/meijikkyo";
import { replay, segments, stoppedAt } from "../game/replay";
import { Machi } from "./gamen/Tsunagi";
import { tapeOf, weekView, type RaceView as View, type Tape } from "./miru";
import { playsVoice, showsText, soundConfig } from "./sound/audio";
import { caster } from "./sound/voice";
import { dispatch } from "./store";
import { Tv, type At } from "./Tv";

const top = (g: string) => Number(g === "G1" || g === "Jpn1");
/** 開発中の確認用。at=その所で止める */
export interface RaceStart { at?: At }

/** onEnd=見終わったとき。無ければ、そのまま次の段階へ進める */
export function RaceView({ world: now, start = {}, onEnd }: { world: World; start?: RaceStart; onEnd?: () => void }) {
  const [world] = useState(now); // 見ている間は、始めに届いた形のまま使う（ほかの人の変化で、中継を作り直さない）
  const views = useMemo(() => weekView(world), [world]);
  const [queue] = useState(() => world.races.map((_, i) => i)
    .filter(i => world.races[i]!.watch !== "skip" && world.races[i]!.input)
    .sort((a, b) => top(world.races[a]!.race.grade) - top(world.races[b]!.race.grade)));
  const [k, setK] = useState(0);
  const used = useRef<Record<string, string>>({}), done = useRef(false);
  const finish = () => { if (!done.current) { done.current = true; if (onEnd) onEnd(); else dispatch({ type: "shown" }); } };
  useEffect(() => { if (!queue.length) finish(); }, []);
  // 次のレースの中継も先にもらっておく。ほかの人が先へ進むと、あとからは聞けなくなる
  const tapes = useRef<Record<number, Tape | "own">>({});
  for (const q of queue.slice(k, tapes.current[queue[k]!] ? k + 2 : k + 1)) if (!tapes.current[q]) { const got = tapeOf(world, world.races[q]!); if (got) tapes.current[q] = got; }
  const i = queue[k];
  if (i === undefined) return null;
  return <Todoku key={i} world={world} week={world.races[i]!} got={tapes.current[i]} view={views[i]!} used={used.current} at={start.at} skip={finish} next={() => (k + 1 < queue.length ? setK(k + 1) : finish())} />;
}

interface OneProps { got?: Tape | "own"; world: World; week: WeekRace; view: View; used: Record<string, string>; at?: At; next: () => void; skip: () => void }

/** 中継の中身がそろってから始める。サーバーにつないでいるときは、届くまで待つ */
function Todoku(p: OneProps) {
  const { got } = p, [tape, setTape] = useState(got);
  useEffect(() => { if (!tape && got) setTape(got); }, [got]);
  const none = !!tape && tape !== "own" && !tape.replay;
  useEffect(() => { if (none) p.next(); }, [none]); // 作れなかったレースは飛ばす
  return tape && !none ? <One {...p} tape={tape} /> : <Machi text="中継を読んでいます" />;
}

function One({ world, week, view, used, at, next, skip, tape }: OneProps & { tape: Tape | "own" }) {
  const r = useMemo(() => (tape === "own" ? replay(week)! : tape.replay!), [week]);
  const name = (i: number) => view.entries[i]!.horse.name;
  const mine = view.entries.findIndex(e => e.horse.mine);
  const cues = useMemo(() => tape !== "own" ? tape.cues : captions(r, week.seed, { name, race: week.race.name, mine: mine < 0 ? undefined : mine, pop: view.entries.map(e => e.odds?.pop ?? 99), g1: !!top(week.race.grade), scenes: scenesOf(week, world) }, used), [r]);
  const parts = useMemo(() => segments(r, week.watch === "full" ? "full" : "digest"), [r]);

  // 実況の声。スイッチ（CONFIG.koe）を切っている間は作らないので、読み込みもしない
  const voice = useRef<ReturnType<typeof caster> | null>(null);
  useEffect(() => {
    if (at !== undefined || !playsVoice(soundConfig())) return;
    const v = (voice.current = caster(cues, name, i => view.entries[i]!.horse.mine));
    return () => { voice.current = null; v.stop(); };
  }, [r]);
  const sub = (c: number) => (showsText(soundConfig()) ? jimaku(cues, c) : undefined);

  const notice = (t: number, over: boolean) => [
    ...(t < 6 ? [...week.scratched.map(i => `取消　${i + 1}番 ${name(i)}`), ...week.excluded.map(i => `除外　${i + 1}番 ${name(i)}`)] : []),
    ...(over && week.result!.inquiry ? [week.result!.inquiry.demoted ? "審議　着順が変わりました" : "審議　着順のとおり確定"] : []),
    ...r.alive.filter(i => stoppedAt(r, i, t) !== null).map(i => `中止　${i + 1}番 ${name(i)}`),
  ];
  // 発走前を全部流すのは、GⅠと愛馬の出るレースだけ
  return <Tv world={world} view={view} r={r} parts={parts} long={!!top(week.race.grade) || mine >= 0} at={at} notice={notice} jimaku={sub} hear={c => voice.current?.at(c)} next={next} skip={skip} />;
}
