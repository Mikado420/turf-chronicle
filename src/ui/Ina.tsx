// レース中に出す異名。本馬場入場は名札が出て少しあと、GⅠのゴール後は勝った馬の名前が出て少しあと。字はCMと同じ金の明朝
import { useId } from "react";
import type { RaceView } from "../game/view";
import type { World } from "../game/types";
import type { Replay } from "../game/replay";
import type { Show } from "../race3d/tv";

/** 名札・馬名が出てから異名が出るまでの秒 */
const NYUJO = 0.7, GOAL = { na: 0.5, ina: 1.3 };
const KIN: [number, string][] = [[0, "#fff3c0"], [.42, "#f2c552"], [.56, "#a86d10"], [1, "#f7dc90"]];

function Ji({ text, x, y, max, w }: { text: string; x: number; y: number; max: number; w: number }) {
  const id = useId(), z = Math.min(max, w / (text.length * 1.04)), at = { x, y, style: { fontSize: z, letterSpacing: z * 0.04 } };
  return <svg viewBox="0 0 844 390" aria-label={text}><linearGradient id={id} x2="0" y2="1">{KIN.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
    <g><text {...at} stroke="#140a04" strokeWidth={z / 9} strokeLinejoin="round" fill="#140a04">{text}</text><text {...at} fill={`url(#${id})`} stroke="#ffe8b0" strokeWidth=".5">{text}</text><text {...at} className="hikari" fill="#fffdf2">{text}</text></g></svg>;
}

/** 本馬場入場で異名を出す馬か。愛馬は「めずらしい」から、ほかは「とてもめずらしい」から（ほとんどの馬に出ると、特別に見えない） */
const deru = (e: RaceView["entries"][number]) => !!e.mae && e.mae[1] >= (e.horse.nushi ? 1 : 2);

export interface Kachi { name: string; race: string; ina: string }
/** GⅠを勝った馬。降着で着順が変わったときと、異名の無い馬は出さない */
export function kachiOf(world: World, view: RaceView): Kachi | null {
  const w = world.races.find(x => x.race.id === view.race.id), res = w?.result; if (!res || !/^(G|Jpn)1$/.test(view.race.grade) || res.inquiry?.demoted) return null;
  const e = view.entries[res.place.indexOf(1)]; return e?.horse.ina && e.horse.ina[1] >= 1 ? { name: e.horse.name, race: view.race.name, ina: e.horse.ina[0] } : null;
}

/** t 秒に出す物。goal はゴール後の表示が出ている間 */
export function inaAt(s: Show, view: RaceView, r: Replay, kachi: Kachi | null, t: number): { key: string; text?: string; kieru?: boolean; kachi?: Kachi } | null {
  if (t < -1) {
    const z = t + 1 + s.pre, S = s.M.S.filter(q => q.t <= z).at(-1), h = S?.hud; if (!S || h?.type !== "intro" || h.i === undefined) return null;
    const e = view.entries[r.alive[h.i]!], q = z - S.t; return e && deru(e) && q >= h.a + NYUJO ? { key: `n${h.i}`, text: e.mae![0], kieru: q > h.b - 0.3 } : null;
  }
  const at = s.mark("front"); if (!kachi || t < at + GOAL.na) return null;
  return { key: "goal", kachi, ...(t >= at + GOAL.ina && { text: kachi.ina }) };
}

export function InaMie({ x }: { x: NonNullable<ReturnType<typeof inaAt>> }) {
  const goal = !!x.kachi;
  return (
    <div className={`ina${x.kieru ? " kieru" : ""}`} key={x.key}>
      <i style={{ background: goal ? "linear-gradient(transparent 45%, #000c), radial-gradient(330px 120px at 190px 300px, #000a, transparent)" : "radial-gradient(330px 60px at 200px 270px, #0009, #0004 60%, transparent)" }} />
      {x.kachi && <p><small>{x.kachi.race}　制覇</small><b>{x.kachi.name}</b></p>}
      {x.text && (goal ? <Ji text={x.text} x={42} y={278} max={62} w={470} /> : <Ji text={x.text} x={70} y={284} max={42} w={420} />)}
    </div>
  );
}
