// 予定を組む：行を押した先（1つのレース）、レースを足す、路線から組む
import { useState } from "react";
import type { HorseView, World } from "../../game/types";
import { ownerAt } from "../../game/owner";
import { Chijimu } from "../Chijimu";
import { omakase, outlook, picks, riders, rosenView, shutsuba, stableView, yoteiView, type Pick, type RosenView, type ShutsubaUma, type YoteiRow } from "../miru";
import { dispatch } from "../store";
import { useTakasa } from "../takasa";
import { dayLabel } from "./aiba-bu";
import { ireru, toY, yasumi, type Yotei } from "./aiba-kumi";
import { AibaWaku, Akai, Hi, Hikidashi, Kaku, Kuro, Kyori, Mato, Shirushi, courseLong, courseText, kyoriOf } from "./aiba-wa";
import type { Kumi, Shitagaki } from "../miru";
import { AiteList, AiteUma } from "./AibaAite";
import type { View } from "./Aiba";

const AU = { "◎": "ぴったり合う", "〇": "合いそう", "△": "少し合わない", "×": "合わない" } as const;
const YASUMI = [0, 2, 4, 6];
interface Base { world: World; horse: HorseView; y: Yotei; set: (s: Shitagaki) => void; go: (v: View) => void }

/** 予定の1走。間隔・合い具合を見て、休養と目標を決める */
export function RaceHiki({ world, horse: h, y, at, set, go, onClose, hazusu }: Base & { at: number; onClose: () => void; hazusu: () => void }) {
  const x = y.rows[at], [men, setMen] = useState(0), [uma, setUma] = useState<ShutsubaUma | null>(null), aite = x && !x.joken ? shutsuba(world, x.race.id, x.ahead) : undefined;
  if (!x) return null;
  if (uma) return <Hikidashi t={<Chijimu>{uma.name}</Chijimu>} s={uma.ato ? `このあと ${uma.ato}` : ""} onClose={onClose} foot={<><Kuro onClick={() => setUma(null)}>‹ 出走予定馬</Kuro><span className="qhosoku">レースを押すと、結果が見られます</span></>}><AiteUma world={world} x={uma} /></Hikidashi>;
  const kyori = kyoriOf(outlook(world, h.id)), room = at ? x.gap ?? 0 : x.ahead, lock = !at && y.konshu, now = !at && h.resting ? x.rest : 0; // now=もう始まっている休み
  const rests = [...new Set([...YASUMI, x.rest])].sort((a, b) => a - b), nori = !at ? riders(world, h.id, x.race.id)?.rows.find(r => r.main)?.name : undefined;
  const mato = () => set(toY(y.rows, x.mato ? null : x.race.id));
  return (
    <Hikidashi t={<><Chijimu>{x.race.name}</Chijimu><Kaku g={x.race.grade} />{x.mato && <Mato />}</>} s={dayLabel(x.week)} onClose={onClose}
      foot={<><Kuro onClick={() => go("kishu")} disabled={at > 0}>騎手を選ぶ</Kuro><Kuro onClick={mato} disabled={x.joken}>{x.mato ? "目標をやめる" : "目標にする"}</Kuro><button type="button" className="ai-b qaka" disabled={lock} onClick={hazusu}>予定から外す</button></>}>
      <div className="ai-men">{["レース", x.joken ? "出走馬" : aite?.kimari ? "出走馬" : "出走予定馬"].map((t, i) => <button type="button" key={i} className={men === i ? "on" : ""} aria-pressed={men === i} onClick={() => setMen(i)}>{t}{i === 1 && aite && <> <b className="n">{aite.rows.length}</b>頭</>}</button>)}</div>
      {men === 1 ? x.joken ? <p className="ai-kara">条件戦の相手は、走る週に決まります</p> : <AiteList v={aite} onUma={setUma} /> : <div className="ai-ra">
        <p><small>コース</small><b>{courseLong(x.race)}</b></p>
        <div className="qky"><p><small>距離</small><Shirushi a={x.au} /><b className={`qau ${x.au === "◎" || x.au === "〇" ? "qyo" : "qwa"}`}>{AU[x.au]}</b></p>{kyori && <Kyori min={kyori[0]} max={kyori[1]} at={x.race.distance} />}</div>
        <p><small>間隔</small>{x.gap === null ? <b>初めてのレース</b> : <b>中{x.gap}週</b>}<span className={x.warn ? "qwa" : "qyo"}>{x.warn ? "疲れが残りそう" : "疲れは残らない見込み"}</span></p>
        <p><small>1着</small><b className="n">{x.race.prize1.toLocaleString("en-US")}</b>枚<span>{[x.race.age.endsWith("+") ? `${x.race.age[0]}歳以上` : `${x.race.age}歳だけ`, x.race.sex === "female" && "牝馬だけ", x.right && "優先出走権あり"].filter(Boolean).join("・")}</span></p>
        <p><small>騎手</small><b>{at ? "次走になったら選べます" : nori ?? "まだ決まっていません"}</b></p>
        <div className="qyasu"><small>{at ? "前のレースのあとの休養" : "いまからの休養"}</small><span>{rests.map(n => <button type="button" key={n} className={n === x.rest ? "on" : ""} aria-pressed={n === x.rest} disabled={n > room || lock || n < now} onClick={() => set(yasumi(y.rows, at, n))}>{n ? `${n}週` : "なし"}</button>)}</span></div>
      </div>}
    </Hikidashi>
  );
}

const NARABI = [["週の順", (a: Pick, b: Pick) => a.ahead - b.ahead], ["格の順", (a: Pick, b: Pick) => kakuNo(a.race.grade) - kakuNo(b.race.grade) || a.ahead - b.ahead], ["賞金順", (a: Pick, b: Pick) => b.race.prize1 - a.race.prize1 || a.ahead - b.ahead]] as const;
const kakuNo = (g: string): number => +(/^(?:G|Jpn)([123])$/.exec(g)?.[1] ?? 9);

export function Tasu({ world, horse: h, y, set, go, medals, left, onBack }: Base & { medals: number; left: number; onBack: () => void }) {
  const { l, r } = useTakasa(), all = picks(world, h.id), text = outlook(world, h.id), dirt0 = text.includes("ダート向き");
  const [jun, setJun] = useState(0), [baba, setBaba] = useState<"turf" | "dirt" | "">(text.includes("芝もダートも") ? "" : dirt0 ? "dirt" : "turf"), [au, setAu] = useState(true), [ju, setJu] = useState(false), [at, setAt] = useState<string>();
  const list = all.filter(p => (!baba || p.race.surface === baba) && (!au || p.au === "◎" || p.au === "〇") && (!ju || kakuNo(p.race.grade) < 9)).sort(NARABI[jun]![1]);
  const sel = all.find(p => p.race.id === at), aru = new Set(y.rows.map(x => x.race.id)), kari = sel && ireru(y.rows, { id: sel.race.id, ahead: sel.ahead, joken: sel.joken }), mi = kari && yoteiView(world, h.id, kari)?.rows.find(x => x.race.id === at);
  const hoka = stableView(world).filter(x => x.id !== h.id), mae = (p: Pick): number | null => { const b = y.rows.filter(x => x.ahead < p.ahead && !(x.joken && p.joken)).at(-1); return b ? p.ahead - b.ahead - 1 : p.gap; };
  const lock = (p: Pick) => y.konshu && p.joken; // 今週走る馬は、来週の条件戦を先に入れられない
  const blank = sel && y.rows.filter(x => x.ahead < sel.ahead && !(x.joken && sel.joken)).length;
  return (
    <AibaWaku title={`${h.name}　レースを足す`} onBack={onBack} medals={medals} left={left} foot={<>
      <span className="ai-memo qnaga">{sel ? <><b><Chijimu>{sel.race.name}</Chijimu></b><small>{mi?.warn ? "このままだと疲れが残りそうです。前に休養を入れられます。" : `厩舎から　${sel.text}`}</small></> : "レースを選んでください"}</span>
      <Akai disabled={!sel || aru.has(sel.race.id)} onClick={() => { set(kari!); go("uma"); }}>{sel && y.rows.some(x => x.ahead === sel.ahead && x.race.id !== at) ? "入れ替える »" : "予定に入れる »"}</Akai></>}>
      <div className="ai-tasu" style={{ paddingLeft: Math.max(8, l), paddingRight: Math.max(8, r) }}>
        <div className="qima ai-kami"><h4>いまの予定</h4>
          <div className="ai-suberu">
            {y.rows.map((x, i) => [i === blank && <Koko key="k" p={sel!} />, y.rows[i]!.ahead === sel?.ahead ? null : <p key={x.race.id}><span><Hi t={dayLabel(x.week)} /><Kaku g={x.race.grade} /></span><Chijimu>{x.race.name}</Chijimu></p>])}
            {sel && blank === y.rows.length && <Koko p={sel} />}
            {!y.rows.length && !sel && <p>まだありません</p>}
          </div>
          <footer><small>合う条件</small><b>{text.includes("芝もダートも") ? "芝・ダート" : dirt0 ? "ダート" : "芝"}　{kyoriOf(text)?.join("〜")}m</b></footer>
        </div>
        <div className="qmigi">
          <div className="qshibo">
            <span>{NARABI.map(([t], i) => <button type="button" key={t} className={i === jun ? "on" : ""} aria-pressed={i === jun} onClick={() => setJun(i)}>{t}</button>)}</span>
            <span>{([["turf", "芝"], ["dirt", "ダート"]] as const).map(([k, t]) => <button type="button" key={k} className={baba === k ? "on" : ""} aria-pressed={baba === k} onClick={() => setBaba(baba === k ? "" : k)}>{t}</button>)}</span>
            <span><button type="button" className={au ? "on" : ""} aria-pressed={au} onClick={() => setAu(!au)}>合うものだけ</button><button type="button" className={ju ? "on" : ""} aria-pressed={ju} onClick={() => setJu(!ju)}>重賞だけ</button></span>
            <em>{list.length}レース</em>
          </div>
          <div className="ai-kami">
            <div className="ai-ta5 th"><span>週</span><span>レース</span><span>コース</span><span>合う</span><span>間隔</span><span>1着</span><span /></div>
            <div className="ai-suberu">
              {list.map(p => {
                const g = mae(p), dare = hoka.filter(x => x.yotei?.some(k => k.id === p.race.id && k.ahead === p.ahead)), done = aru.has(p.race.id);
                return (
                  <button type="button" key={p.race.id} className={`ai-ta5${p.race.id === at ? " on" : ""}`} aria-pressed={p.race.id === at} disabled={done || lock(p)} onClick={() => setAt(p.race.id === at ? undefined : p.race.id)}>
                    <Hi t={dayLabel(p.week)} />
                    <span className="qna"><span><Kaku g={p.race.grade} /><Chijimu>{p.race.name}</Chijimu></span>{(p.hasRight || p.trial || dare.length > 0) && <small className={dare.length ? "qwa" : ""}>{dare.length ? `${dare.map(x => x.name).join("・")}も出る予定` : p.hasRight ? "優先出走権あり" : `${p.trial!.top}着以内で${p.trial!.name}へ`}</small>}</span>
                    <span>{courseText(p.race)}</span><Shirushi a={p.au} /><span>{g === null ? "初出走" : `中${g}週`}</span><b className="n">{p.race.prize1.toLocaleString("en-US")}</b><i className="ai-ck">{p.race.id === at || done ? "✓" : ""}</i>
                  </button>
                );
              })}
              {!list.length && <p className="ai-kara">{all.length ? "条件に合うレースがありません。絞り込みを外してみてください。" : h.paused ? "休止中です" : "読み込んでいます"}</p>}
            </div>
          </div>
        </div>
      </div>
    </AibaWaku>
  );
}
const Koko = ({ p }: { p: Pick }) => <p className="qkoko"><span><Hi t={dayLabel(p.week)} /><Kaku g={p.race.grade} /></span><Chijimu>{p.race.name}</Chijimu><small>ここに入る</small></p>;

export function Rosen({ world, horse: h, y, set, go, medals, left, onBack }: Base & { medals: number; left: number; onBack: () => void }) {
  const { l, r } = useTakasa(), list = rosenView(world, h.id), [ban, setBan] = useState<string>(), sel = list.find(x => x.ban === ban) ?? list[0], mine = ownerAt(world).rosen ?? [];
  const d: Shitagaki | undefined = sel && { next: sel.next, ...(sel.rest && { rest: sel.rest }), list: sel.list, mato: sel.list.at(-1)?.id ?? null }, v = d && yoteiView(world, h.id, d);
  const ju = y.rows.filter(x => !x.joken), nuke = v ? y.rows.filter(x => !y.susume && !v.rows.some(k => k.race.id === x.race.id)).map(x => x.race.name) : [];
  return (
    <AibaWaku title={`${h.name}　路線から組む`} onBack={onBack} medals={medals} left={left} foot={<>
      <Kuro disabled={ju.length < 2 || mine.length >= 3} onClick={() => dispatch({ type: "rosen", name: `${(ju.find(x => x.mato) ?? ju.at(-1)!).race.name}への道`.slice(0, 20), ids: ju.map(x => x.race.id) })}>いまの予定を路線に残す</Kuro>
      {sel?.ban.startsWith("o") && <Kuro onClick={() => { dispatch({ type: "rosen", drop: +sel.ban.slice(1) }); setBan(undefined); }}>この路線を消す</Kuro>}
      <Akai disabled={!v?.rows.length} onClick={() => { set(d!); go("uma"); }}>この路線で組む »</Akai></>}>
      <div className="ai-rosen" style={{ paddingLeft: Math.max(8, l), paddingRight: Math.max(8, r) }}>
        <div className="ai-kami"><h4>路線<small>この馬に合う順</small></h4><div className="ai-suberu">
          {list.map(x => <button type="button" key={x.ban} className={x.ban === sel?.ban ? "on" : ""} aria-pressed={x.ban === sel?.ban} onClick={() => setBan(x.ban)}><Shirushi a={x.au} /><span><b>{x.name}</b><small>{x.note}</small></span></button>)}
          {!list.length && <p className="ai-kara">{h.paused ? "休止中です" : "出られる重賞がありません。まず1勝をめざしましょう。"}</p>}
        </div></div>
        <div className="ai-kami"><h4>{sel?.name ?? "路線"}<small>休養は、疲れに合わせて自動で入ります</small></h4><div className="ai-suberu">
          {v?.rows.map((x, i) => (
            <div key={x.race.id} className="qr">
              {(i > 0 || !!x.rest) && <div className="qma">{i ? <b className="n">中{x.gap}週</b> : <b>いまから</b>}{x.rest ? <span className="ai-kyu">休養 {x.rest}週</span> : <small>厩舎で調整</small>}{x.warn && <em>疲れが残りそう</em>}</div>}
              <div className="qho"><Hi t={dayLabel(x.week)} /><span><span><Chijimu>{x.race.name}</Chijimu><Kaku g={x.race.grade} />{x.mato && <Mato />}</span><small>{courseLong(x.race)}</small></span><Shirushi a={x.au} /></div>
            </div>
          ))}
        </div>{sel && <footer><small>変わるところ</small><span>{nuke.length ? `${nuke.join("・")}が予定から外れます` : "いまの予定から外れるレースはありません"}</span></footer>}</div>
      </div>
    </AibaWaku>
  );
}

/** 厩舎に任せる形。届いていなければ undefined */
export const makase = (world: World, h: HorseView): Shitagaki | null | undefined => { const o = omakase(world, h.id); return o ? { next: o.next, ...(o.rest && { rest: o.rest }), list: o.list as Kumi[], mato: null } : o; };
export type { RosenView, YoteiRow };
