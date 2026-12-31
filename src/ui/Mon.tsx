// 出走馬のしるし：馬主のマーク（馬の頭。自分は赤、ほかの馬主は1人ずつ色が決まっている）と、「名馬」「史実」の札
import { useId } from "react";
import type { HorseView } from "../game/types";
import { UMA } from "./bu/atama";
import "./mon.css";

/** 上・中・下・影 */
type Iro = [string, string, string, string];
const AKA: Iro = ["#ff6a63", "#d3202a", "#8c0d16", "#4e050b"];
/** 馬主の番号ごとの色。だれが見ても同じ人は同じ色（自分だけは赤） */
const HITO: Iro[] = [["#ffb45e", "#e07a12", "#94480a", "#4a2203"], ["#6fa6ff", "#1f58d6", "#0f3392", "#061845"], ["#5fd08a", "#14894a", "#0a552c", "#032b15"], ["#c790ff", "#7c35c4", "#4d1a85", "#260a45"], ["#6fdbe6", "#138a9c", "#0a5866", "#032b33"], ["#ff9ccb", "#d23c86", "#8c1c55", "#450a28"]];
const GIN: [number, string][] = [[0, "#fff"], [.3, "#c9d1d8"], [.5, "#7d8893"], [.72, "#e3e8ec"], [1, "#66717c"]];
const Dan = ({ id, st }: { id: string; st: [number, string][] }) => <linearGradient id={id} x2="0" y2="1">{st.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>;

/** 馬の頭のマーク。me=自分、no=馬主の番号 */
export function Medal({ me, no, name, s }: { me?: boolean; no: number; name: string; s: number }) {
  const id = useId(), R = me ? AKA : HITO[no % HITO.length]!, url = (k: string) => `url(#${id}${k})`;
  return (
    <svg className="mon" width={s} height={s} viewBox="0 0 40 40" role="img" aria-label={me ? "自分の馬" : `${name}の馬`}>
      <Dan id={`${id}m`} st={GIN} /><Dan id={`${id}e`} st={[[0, R[0]], [.45, R[1]], [1, R[2]]]} /><Dan id={`${id}h`} st={[[0, "#fff"], [.55, "#f6f8fa"], [1, "#c3ccd5"]]} />
      <circle cx="20" cy="20" r="20" fill="#0009" /><circle cx="20" cy="20" r="19.4" fill={url("m")} /><circle cx="20" cy="20" r="17.4" fill={R[3]} /><circle cx="20" cy="20" r="16.9" fill={url("e")} />
      <path d="M7.4 14.6A13.8 13.8 0 0 1 32.6 14.6" fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.1" strokeLinecap="round" />
      <path d={UMA} transform="translate(20.6 21.8) scale(1.12)" fill={R[3]} opacity=".75" /><path d={UMA} transform="translate(20 20.5) scale(1.12)" fill={url("h")} />
    </svg>
  );
}
/** 「名馬」（GⅠを勝った史実馬）と「史実」の札。o=大きい形 */
export const GiFuda = ({ gi, o }: { gi: "名馬" | "史実"; o?: boolean }) => <span className={`gi${gi === "名馬" ? " mei" : ""}${o ? " oo" : ""}`}>{gi}</span>;

type Uma = Pick<HorseView, "mine" | "nushi" | "gi">;
/** 馬1頭のしるし。馬主のいる馬はマーク、史実馬は札、架空の馬は無し */
export const Mon = ({ h, s, o }: { h: Uma; s: number; o?: boolean }) => (h.nushi ? <Medal me={h.mine} no={h.nushi.no} name={h.nushi.name} s={s} /> : h.gi ? <GiFuda gi={h.gi} o={o} /> : null);

/** そのレースに出る馬主の馬。1人1つで、自分が先 */
export function nushiTachi<T extends { horse: Uma }>(entries: T[]): T[] {
  const seen = new Set<number>();
  return entries.filter(e => e.horse.nushi).sort((a, b) => +b.horse.mine - +a.horse.mine || a.horse.nushi!.no - b.horse.nushi!.no).filter(e => !seen.has(e.horse.nushi!.no) && seen.add(e.horse.nushi!.no));
}
