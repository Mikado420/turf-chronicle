// 観戦の選択。レースごとに 飛ばす・ダイジェスト・すべて見る。1週7レースでも1画面に収める
import { useEffect, useMemo, useRef, useState } from "react";
import { CONFIG } from "../../config";
import type { Watch, World } from "../../game/types";
import { Aka, Fuda, Gamen, Gin, Ita, Kin, Wa } from "../bu";
import { surfaceLabel } from "../format";
import { weekView, type RaceView } from "../miru";
import { tv } from "../stage3d";
import { useNokori } from "../otoban";
import { dispatch, useStore } from "../store";
import { Mon, nushiTachi } from "../Mon";

const CHOICES: [Watch, string][] = [["skip", "飛ばす"], ["digest", "ダイジェスト"], ["full", "すべて見る"]];
/** これより多い週は、行を詰める */
const WIDE = 4;

const mae = (v: RaceView): number => (v.nyujo ? CONFIG.kansen.maeSec : 0); // 発走前の映像
const sec = (v: RaceView): number => (v.watch === "skip" ? 0 : mae(v)) + (
  v.watch === "full" ? v.race.distance / CONFIG.kansen.mPerSec + CONFIG.kansen.fullExtraSec : v.watch === "digest" ? CONFIG.kansen.digestSec : 0);

export function Kansen({ world }: { world: World }) {
  const views = useMemo(() => weekView(world), [world]);
  const [left, setLeft] = useState<number>(CONFIG.popup.voteSec);
  const done = useRef(false), { net } = useStore(), until = net?.until; // つないでいるときの時間は、サーバーが決める
  // 選んだ物は押すたびに World へ入れる。時間が来たら、そのまま始める
  const decide = () => { if (done.current) return; done.current = true; dispatch({ type: "run" }); };
  const free = !!net && until === undefined; // つないでいて1人だけなら、期限は無い
  useEffect(() => {
    if (free) return;
    const end = until ?? Date.now() + CONFIG.popup.voteSec * 1000;
    const id = setInterval(() => { const s = Math.max(0, Math.ceil((end - Date.now()) / 1000)); setLeft(s); if (!s && !net) decide(); }, 250);
    return () => clearInterval(id);
  }, [until, free]);
  useNokori(free ? Infinity : left, !!net?.done, true);
  const seen = views.some(v => v.watch !== "skip");
  useEffect(() => { if (seen) tv().catch(() => {}); }, [seen]); // 選んでいる間に、3Dの部品を読んでおく

  const set = (raceId: string, watch: Watch) => dispatch({ type: "watch", raceId, watch });
  // 詰めるときは、大きいレースを上にする
  const rows = views.length <= WIDE ? views : [...views].reverse();
  const total = views.reduce((a, v) => a + sec(v), 0);
  const wide = views.length <= WIDE, pitch = wide ? 60 : Math.min(38, 266 / views.length);

  return (
    <Gamen bg="./gamen/bg_kansen.jpg" title="どう見る？" titleW={206}>
      {net?.others?.slice(0, 2).map((f, i) => <Ita key={f.no} x={530 + i * 90} y={21} w={84} h={22} line={0} style={{ padding: "0 4px 0 30px", fontSize: 12 }}><span className="cut">{f.name}</span></Ita>)}
      {net?.others?.slice(0, 2).map((f, i) => <Wa key={f.no} x={529 + i * 90} y={18} r={28} m={f.ok ? "ok" : undefined} d={f.ok ? "ok" : undefined} />)}
      {!free && <Ita x={712} y={14} w={132} h={36} style={{ padding: "0 44px 0 16px" }}><span className="f12 g">残り</span><b className="n kin sp" style={{ fontSize: 30 }}>{left}</b></Ita>}

      {rows.map((v, i) => {
        const big = wide ? i === views.length - 1 : /^(G|Jpn)1$/.test(v.race.grade);
        const y = (wide ? 64 : 58) + i * pitch, h = wide ? (big ? 70 : 50) : pitch - 5;
        const course = `${v.race.course} ${surfaceLabel(v.race.surface)}${v.race.distance}m`;
        const shirushi = nushiTachi(v.entries).map(e => <Mon key={e.n} h={e.horse} s={wide ? 26 : 23} />);
        const name = <b className={wide ? "f16 t cut" : `${big ? "kin" : "t"} cut`} style={wide ? undefined : { fontSize: 15, flex: "none" }}>{v.race.name}</b>;
        const body = wide ? (
          <div style={{ minWidth: 0 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, whiteSpace: "nowrap" }}>{name}<Fuda grade={v.race.grade} />{shirushi.length > 0 && <span style={{ display: "flex", gap: 5, margin: "-3px 0" }}>{shirushi}</span>}</div>
            <div className="f12 g" style={{ marginTop: 2 }}>{course}</div>
          </div>
        ) : <div style={{ width: 362, display: "flex", alignItems: "center", gap: 7, whiteSpace: "nowrap" }}>{name}<Fuda grade={v.race.grade} /><span className="f12 g cut">{shirushi.length > 2 ? v.race.course : course}</span>{shirushi.length > 0 && <span style={{ display: "flex", gap: 3, marginLeft: "auto", flex: "none" }}>{shirushi}</span>}</div>; // せまいときは、マークを右にそろえる
        const style = wide ? { padding: big ? "0 16px 0 20px" : "0 14px 0 18px" } : { padding: "0 14px 0 16px" };
        return wide && big
          ? <Kin key={v.race.id} x={44} y={y} w={756} h={h} style={style}>{body}</Kin>
          : <Ita key={v.race.id} x={44} y={y} w={756} h={h} line={wide ? undefined : .9} m={big ? "kin" : undefined} style={style}>{body}</Ita>;
      })}

      {rows.flatMap((v, i) => {
        const y = (wide ? 64 : 58) + i * pitch, big = wide && i === views.length - 1;
        return CHOICES.map(([w, label], k) => {
          const P = v.watch === w ? Gin : Ita;
          const at = wide ? { x: 442 + k * 116, y: y + ((big ? 70 : 50) - 34) / 2, w: 108, h: 34 } : { x: 430 + k * 123, y: y + (pitch - 5 - 26) / 2, w: 119, h: 26 };
          return <P key={`${v.race.id}-${w}`} {...at} line={.8} label={`${v.race.name} ${label}`} style={{ justifyContent: "center", ...(!wide && { fontSize: 12.5 }) }} onClick={() => set(v.race.id, w)}>{label}</P>;
        });
      })}

      <div className="a t" style={{ left: 62, top: 342 }}><span className="g">見る時間　約</span><b className="n" style={{ fontSize: 24, margin: "0 3px" }}>{Math.ceil(total / 60)}</b>分</div>
      <Ita x={486} y={332} w={120} h={40} style={{ justifyContent: "center" }} onClick={() => views.forEach(v => set(v.race.id, "skip"))}>全部飛ばす</Ita>
      <Aka x={618} y={330} w={226} h={44} onClick={decide}>これで見る</Aka>
    </Gamen>
  );
}
