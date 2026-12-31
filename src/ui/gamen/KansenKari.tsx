// 投票の途中でつなぎ直した人の「どう見る？」。出走馬などはまだ届かないので、レース名と見方だけで選ぶ
import { useEffect, useState } from "react";
import type { Watch } from "../../game/types";
import { Aka, Fuda, Gamen, Gin, Ita } from "../bu";
import { dispatch } from "../store";
import type { Net } from "../tsunagu";

const CHOICES: [Watch, string][] = [["skip", "飛ばす"], ["digest", "ダイジェスト"], ["full", "すべて見る"]];

export function KansenKari({ races, until }: { races: NonNullable<Net["races"]>; until?: number }) {
  const [left, setLeft] = useState(0);
  useEffect(() => { // 期限はサーバーが決める。1人だけなら、期限は無い
    if (until === undefined) return;
    const f = () => setLeft(Math.max(0, Math.ceil((until - Date.now()) / 1000))); f();
    const id = setInterval(f, 250);
    return () => clearInterval(id);
  }, [until]);
  const set = (raceId: string, watch: Watch) => dispatch({ type: "watch", raceId, watch });
  const rows = [...races].reverse(), pitch = Math.min(46, 266 / Math.max(1, races.length)), h = pitch - 6; // 大きいレースを上にする
  return (
    <Gamen bg="./gamen/bg_kansen.jpg" title="どう見る？" titleW={206}>
      {until !== undefined && <Ita x={712} y={14} w={132} h={36} style={{ padding: "0 44px 0 16px" }}><span className="f12 g">残り</span><b className="n kin sp" style={{ fontSize: 30 }}>{left}</b></Ita>}
      {rows.map((r, i) => <Ita key={r.id} x={44} y={60 + i * pitch} w={756} h={h} line={.9} style={{ padding: "0 14px 0 16px", gap: 8 }}><b className="t cut" style={{ fontSize: 15 }}>{r.name}</b><Fuda grade={r.grade} /></Ita>)}
      {rows.flatMap((r, i) => CHOICES.map(([w, label], k) => {
        const P = r.watch === w ? Gin : Ita;
        return <P key={`${r.id}-${w}`} x={430 + k * 123} y={60 + i * pitch + (h - 28) / 2} w={119} h={28} line={.8} label={`${r.name} ${label}`} style={{ justifyContent: "center", fontSize: 12.5 }} onClick={() => set(r.id, w)}>{label}</P>;
      }))}
      <Ita x={486} y={332} w={120} h={40} style={{ justifyContent: "center" }} onClick={() => races.forEach(r => set(r.id, "skip"))}>全部飛ばす</Ita>
      <Aka x={618} y={330} w={226} h={44} onClick={() => dispatch({ type: "run" })}>これで見る</Aka>
    </Gamen>
  );
}
