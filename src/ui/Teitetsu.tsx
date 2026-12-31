// 蹄鉄の絵と、持っている数・交換・もらったときの板
import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CONFIG } from "../config";
import { ownerAt } from "../game/owner";
import { IRO, teiOf } from "../game/teitetsu";
import type { Iru, World } from "../game/types";
import { dispatch, useStore } from "./store";
import "./teitetsu.css";

const KATA = "M13 58 L9.5 55 C3 44 1 33 3.5 23 C7 9.5 18 2 32 2 C46 2 57 9.5 60.5 23 C63 33 61 44 54.5 55 L51 58 L41.5 58 L40.5 52 C46.5 43 48.5 35 47 27.5 C45 19.5 39.5 15.5 32 15.5 C24.5 15.5 19 19.5 17 27.5 C15.5 35 17.5 43 23.5 52 L22.5 58 Z";
const MIZO = "M15.5 49 C9.5 40 8.5 31 10.5 24 C13.5 14 21.5 8.6 32 8.6 C42.5 8.6 50.5 14 53.5 24 C55.5 31 54.5 40 48.5 49";
const ANA: [number, number, number][] = [[12.6, 44, -22], [9.7, 34, -4], [11.4, 23.5, 18], [18.4, 13.6, 48], [45.6, 13.6, -48], [52.6, 23.5, -18], [54.3, 34, 4], [51.4, 44, 22]];
/** 色ごとの、面の色（[位置, 色]）と縁 */
const TETSU: [[number, string][], string][] = [
  [[[0, "#ffd9b8"], [0.38, "#c9743a"], [0.62, "#7a3a14"], [0.8, "#c9743a"], [1, "#7a3a14"]], "#4a1f08"],
  [[[0, "#fff"], [0.38, "#b9c4ce"], [0.62, "#6c7883"], [0.8, "#b9c4ce"], [1, "#6c7883"]], "#39434c"],
  [[[0, "#fff6c8"], [0.38, "#f0b92e"], [0.62, "#a8700a"], [0.8, "#f0b92e"], [1, "#a8700a"]], "#5c3800"],
  [[[0, "#ff6b5e"], [0.2, "#ffb02e"], [0.4, "#ffe85c"], [0.58, "#4fd07a"], [0.78, "#4aa8ff"], [1, "#a56bff"]], "#2a1c3c"],
];

/** 蹄鉄。k=色（0銅 1銀 2金 3虹）、s=幅 */
export function Tei({ k, s = 21 }: { k: number; s?: number }) {
  const [men, fuchi] = TETSU[k]!, niji = k === 3, id = `tei-${k}`;
  return (
    <svg className="tei" viewBox="0 0 64 60" width={s} height={(s * 60) / 64} aria-hidden="true">
      <defs><linearGradient id={id} x1="0" y1="0" x2={niji ? 1 : 0.75} y2={niji ? 0 : 1}>{men.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}</linearGradient>
        <linearGradient id="tei-kage" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".5" /><stop offset=".45" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".35" /></linearGradient></defs>
      <path d={KATA} fill={`url(#${id})`} stroke={fuchi} strokeWidth="1.6" />{niji && <path d={KATA} fill="url(#tei-kage)" />}
      <path d={MIZO} fill="none" stroke={fuchi} strokeWidth="4.2" opacity=".48" />
      {ANA.map(([x, y, r]) => <rect key={`${x}${y}`} x={x - 1.5} y={y - 2.3} width="3" height="4.6" rx=".7" transform={`rotate(${r} ${x} ${y})`} fill={fuchi} />)}
    </svg>
  );
}

/** 要る蹄鉄。足りないときは数を赤くする */
export const IruMark = ({ iru, ok = true }: { iru?: Iru; ok?: boolean }) => (iru ? <span className={`tei-iru${ok ? "" : " ng"}`} aria-label={`${IRO[iru[0]]}の蹄鉄 ${iru[1]}個`}><Tei k={iru[0]} /><b className="n">×{iru[1]}</b></span> : <span className="tei-nashi">蹄鉄なし</span>);
/** ボタンに書く「＋銀3」 */
export const iruText = (iru?: Iru): string => (iru ? `＋${IRO[iru[0]]}${iru[1]}` : "");

const Kazu = ({ tei }: { tei: number[] }) => <>{[3, 2, 1, 0].map(k => <span key={k}><Tei k={k} s={23} /><b className="n">{tei[k]}</b></span>)}</>;

/** 上の帯に出す、持っている蹄鉄。押すと交換の板 */
export function TeiMoti({ world }: { world: World }) {
  const [open, setOpen] = useState(false), tei = teiOf(ownerAt(world)), { error } = useStore(), bt = useRef<HTMLButtonElement>(null), sc = open ? bt.current?.closest(".sc") : null;
  return (
    <>
      <button type="button" ref={bt} className="tei-moti" aria-label="蹄鉄の数と交換" onClick={() => setOpen(true)}><Kazu tei={tei} /></button>
      {sc && createPortal(<div className="tei-maku" onClick={() => setOpen(false)}>
        <div className="tei-ita" onClick={e => e.stopPropagation()}>
          <div className="tei-ue"><b>蹄鉄の交換</b><span className="tei-moti"><Kazu tei={tei} /></span><button type="button" aria-label="閉じる" className="tei-x" onClick={() => setOpen(false)}>×</button></div>
          {CONFIG.tei.kaeru.map((n, k) => (
            <div key={k} className="tei-gyo"><Tei k={k} s={36} /><b className="n">×{n}</b><i>→</i><Tei k={k + 1} s={36} /><b className="n">×1</b><small>いま {tei[k]}個</small>
              <button type="button" disabled={tei[k]! < n} onClick={() => dispatch({ type: "kaeru", k })}>交換</button></div>
          ))}
          <p className={error ? "ng" : ""}>{error || <>重賞を勝つと <b>銅 1個</b>　　GⅠを勝つと <b>銀 1個</b></>}</p>
        </div>
      </div>, sc)}
    </>
  );
}

/** 今週の重賞を勝って、蹄鉄をもらった知らせ */
export function TeiMorau({ world }: { world: World }) {
  const me = ownerAt(world), got = me.ledger?.tei ?? [], key = `${world.year}-${world.week}`, [seen, setSeen] = useState(mita);
  if (!got.length || seen === key) return null;
  const best = got.some(g => g.g1) ? 1 : 0, n = [got.filter(g => !g.g1).length, got.filter(g => g.g1).length];
  const close = () => { mita = key; setSeen(key); };
  return (
    <button type="button" className="tei-maku" aria-label="閉じる" onClick={close}>
      <span className="tei-ita morau"><Tei k={best} s={122} />
        <span><small>{got.map(g => g.race).join("、")}を勝った</small><b>{n[1] && n[0] ? `銀${n[1]}個と銅${n[0]}個` : `${best ? "銀" : "銅"}の蹄鉄${n[best]! > 1 ? `${n[best]}個` : ""}`}を手に入れた</b>
          <em>良い幼駒や牝馬を手に入れるときに使えます</em><span className="tei-moti"><Kazu tei={teiOf(me)} /></span></span></span>
    </button>
  );
}
let mita = "";
