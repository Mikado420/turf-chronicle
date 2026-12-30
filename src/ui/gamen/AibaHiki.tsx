// 愛馬の引き出し：騎手、指示、馬具、スキル、休養、引退、異名
import { useState } from "react";
import { CONFIG } from "../../config";
import type { Gear, Policy, Road } from "../../core/types";
import { isFirstWeek } from "../../game/game";
import { monthAt } from "../../game/koyomi";
import { ownerAt } from "../../game/owner";
import { SKILLS } from "../../game/skill";
import type { HorseView, World } from "../../game/types";
import { kyusha, riderGoods, riders, searchRiders, skillBlocked, titlesOf, waitingView, type Rider } from "../miru";
import { useNameState } from "../sound/names";
import { tryName } from "../sound/voice";
import { dispatch } from "../store";
import { dayLabel } from "./aiba-bu";
import { Akai, Bun, Erabu, Hikidashi, Kuro } from "./aiba-wa";
import { Imyo } from "./AibaUma";
import type { View } from "./Aiba";

interface P { world: World; horse: HorseView; /** 騎手を聞くときの次走 */ jiso?: string; policy?: Policy; onPolicy: (p: Policy) => void; go: (v: View) => void; onClose: () => void }

const about = (r: Rider): string => [r.main ? "主戦" : "", r.rides ? `コンビ${r.rides}戦` : "", r.good.length ? `得意 ${r.good.slice(0, 2).join("・")}` : ""].filter(Boolean).join("　") || "厩舎のすすめ";
const Ude = ({ r }: { r: Rider }) => <span className="qude"><small>腕前</small><b className="n">{r.arm}</b><small>{r.item}</small><b className="n">{r.rank}</b></span>;

export function Kishu({ world, horse, jiso, go, onClose }: P) {
  const list = riders(world, horse.id, jiso), [picked, setPicked] = useState<string>(), at = picked ?? list?.rows.find(r => r.main)?.id ?? list?.rows[0]?.id;
  return (
    <Hikidashi t="騎手" s={list?.race} onClose={onClose} foot={<><Kuro onClick={() => go("sagasu")} disabled={!list}>ほかの騎手を探す</Kuro><Akai disabled={!at} onClick={() => { dispatch({ type: "jockey", horseId: horse.id, jockeyId: at! }); onClose(); }}>決める</Akai></>}>
      {list?.rows.map(r => <Erabu key={r.id} on={r.id === at} onClick={() => setPicked(r.id)}><span className="qfuta"><b>{r.name}</b><small>{about(r)}</small></span><Ude r={r} /></Erabu>)}
      {list?.busy.map(b => <Bun key={b.name} g="ほかの馬に乗る">{b.name}（{b.horse}）</Bun>)}
      {!list && <Bun>出るレースが決まると、騎手を選べます。</Bun>}
    </Hikidashi>
  );
}

export function Sagasu({ world, horse, jiso, go, onClose }: P) {
  const [name, setName] = useState(""), [good, setGood] = useState(""), [open, setOpen] = useState(false), [picked, setPicked] = useState<string>();
  const all = searchRiders(world, horse.id, jiso, name, good), ok = all.some(r => r.id === picked && !r.busy);
  return (
    <Hikidashi t="騎手を探す" s={`${all.length}人`} onClose={() => go("kishu")} foot={<><Kuro onClick={() => go("kishu")}>戻る</Kuro><Akai disabled={!ok} onClick={() => { dispatch({ type: "jockey", horseId: horse.id, jockeyId: picked! }); onClose(); }}>決める</Akai></>}>
      <div className="ai-sag"><input aria-label="騎手の名前" placeholder="名前で探す" value={name} onChange={e => setName(e.target.value)} /><button type="button" className={open ? "on" : ""} aria-expanded={open} onClick={() => setOpen(!open)}>得意　{good || "すべて"}</button></div>
      {open ? <div className="ai-toku">{["", ...riderGoods(world)].map(g => <button type="button" key={g || "all"} className={g === good ? "on" : ""} onClick={() => { setGood(g); setOpen(false); }}>{g || "すべて"}</button>)}</div>
        : all.slice(0, 60).map(r => <Erabu key={r.id} on={r.id === picked} onClick={() => setPicked(r.id)} disabled={!!r.busy}><span className="qfuta"><b>{r.name}</b><small>{r.busy ? `${r.busy}に乗る` : about(r)}</small></span><Ude r={r} /></Erabu>)}
      {!open && !all.length && <Bun>見つかりません</Bun>}
    </Hikidashi>
  );
}

export const POLICIES: [Policy, string, string][] = [["auto", "おまかせ", "厩舎が決める"], ["speed", "スピード重視", "スピード、瞬発力"], ["stamina", "スタミナ重視", "スタミナ、根性、パワー"], ["slow", "じっくり", "疲れをためない"], ["aim", "次走に仕上げる", "次のレースで調子が上がる"]];
/** 指示を変えられるのは月の1週目と、まだ走っていない馬 */
export const canOrder = (world: World, h: HorseView): boolean => isFirstWeek(world) || !h.records.length;

export function Shiji({ world, horse, policy, onPolicy, onClose }: P) {
  const [picked, setPicked] = useState<Policy>(policy ?? horse.policy ?? "auto"), order = canOrder(world, horse);
  return (
    <Hikidashi t={`${dayLabel(world.week).split("月")[0]}月の指示`} s={order ? "調教師への指示" : "変えられるのは月の1週目です"} onClose={onClose} foot={<Akai disabled={!order} onClick={() => { onPolicy(picked); onClose(); }}>決める</Akai>}>
      {POLICIES.map(([k, t, n]) => <Erabu key={k} on={k === picked} onClick={() => setPicked(k)} disabled={!order}><span className="qfuta"><b>{t}</b><small>{n}</small></span></Erabu>)}
    </Hikidashi>
  );
}

const GEARS: [Gear, string][] = [["メンコ", "気の荒い馬が落ち着く"], ["ブリンカー", "気が散る馬が集中する"], ["シャドーロール", "足元を気にする馬が集中する"], ["リングハミ", "もたれる馬がまっすぐ走る"]];
export function Bagu({ horse, onClose }: P) {
  const [picked, setPicked] = useState<Gear | null>(horse.gear ?? null);
  return (
    <Hikidashi t="馬具" s="着けるのは1つ" onClose={onClose} foot={<Akai disabled={picked === (horse.gear ?? null)} onClick={() => { dispatch({ type: "gear", horseId: horse.id, gear: picked }); onClose(); }}>決める</Akai>}>
      <Erabu on={picked === null} onClick={() => setPicked(null)}><span className="qfuta"><b>なし</b><small>何も着けずに走る</small></span></Erabu>
      {GEARS.map(([g, n]) => <Erabu key={g} on={picked === g} onClick={() => setPicked(g)}><span className="qfuta"><b>{g}</b><small>{n}</small></span></Erabu>)}
    </Hikidashi>
  );
}

const EFFECT: Record<keyof typeof SKILLS, string> = { burst: "瞬発力を鍛える", speed: "スピードを鍛える", stamina: "スタミナを鍛える", guts: "根性を鍛える", power: "パワーを鍛える", cure: "気性の難を直す", boost: "次の調教が伸びる", relax: "疲れを抜く", heal: "ケガの治りを早める", tune: "次走に向けて調子を上げる" };
const effectOf = (name: string): string => EFFECT[(Object.keys(SKILLS) as (keyof typeof SKILLS)[]).find(k => SKILLS[k].includes(name))!] ?? "";
export function Skill({ world, horse, onClose }: P) {
  const skills = ownerAt(world).skills, names = [...new Set(skills)].map(name => ({ name, n: skills.filter(s => s === name).length, why: skillBlocked(world, horse.id, name) }));
  const [picked, setPicked] = useState<string>(), sel = names.find(s => s.name === picked && !s.why), used = [...(world.notices ?? [])].reverse().find(n => n.kind === "skill" && n.horseId === horse.id), why = names.find(s => s.why)?.why;
  return (
    <Hikidashi t="スキル" s={`今週1つまで　${skills.length}／20個`} onClose={onClose} foot={<Akai disabled={!sel} onClick={() => { dispatch({ type: "skill", horseId: horse.id, skill: sel!.name }); setPicked(undefined); }}>{sel ? `${sel.name}を使う` : "使う"}</Akai>}>
      {horse.skillUsed ? <Bun g="厩舎から">{used?.text ?? "今週はもう使いました"}</Bun> : why && <Bun>{why}</Bun>}
      <div className="ai-sk">{names.map(s => <button type="button" key={s.name} className={s.name === picked ? "on" : ""} aria-pressed={s.name === picked} disabled={!!s.why} onClick={() => setPicked(s.name)}><b>{s.name}<i>×{s.n}</i></b><small>{effectOf(s.name)}</small></button>)}</div>
      {!names.length && <Bun>スキルを持っていません。愛馬が走るか、馬券が当たると手に入ることがあります。</Bun>}
    </Hikidashi>
  );
}

export function Kyuyo({ world, horse, onClose }: P) {
  const [weeks, setWeeks] = useState(4), paused = !!horse.paused, abs = world.year * 52 + world.week, wait = horse.restUntil ? horse.restUntil - abs : 0;
  const run = !horse.resting && world.races.find(w => w.entries.some(e => e.horseId === horse.id)), rest = (n: number) => { dispatch({ type: "rest", horseId: horse.id, weeks: n }); onClose(); };
  return (
    <Hikidashi t="休養と休止" s={paused ? "休止中" : wait > 0 ? `休み あと${wait}週` : undefined} onClose={onClose} foot={<Kuro onClick={() => { dispatch(paused ? { type: "resume", horseId: horse.id } : { type: "pause", horseId: horse.id }); onClose(); }} disabled={!paused && !!run}>{paused ? "休止から戻す" : "休止させる"}</Kuro>}>
      {horse.ask && <Bun g="厩舎から">{horse.ask.text}</Bun>}
      {horse.ask && <div className="ai-toku">{horse.ask.weeks.map(n => <button type="button" key={n} onClick={() => rest(n)}>{n ? `${n}週休ませる` : horse.ask!.kind === "leg" ? "このまま走らせる" : "休ませない"}</button>)}</div>}
      <h5>いますぐ休ませる</h5>
      <Bun>疲れを抜くための短い休みです。休みが明けてから走るレースは、予定に残ります。{run && `今週の${run.race.name}は取り消します。`}</Bun>
      <div className="ai-shu"><button type="button" aria-label="1週へらす" disabled={weeks <= 1} onClick={() => setWeeks(weeks - 1)}>－</button><b><span className="n">{weeks}</span>週</b><button type="button" aria-label="1週ふやす" disabled={weeks >= CONFIG.rest.max} onClick={() => setWeeks(weeks + 1)}>＋</button><button type="button" className="qaka" disabled={paused} onClick={() => rest(weeks)}>休ませる</button></div>
      <h5>休止</h5>
      <Bun>長く離れるときの扱いです（{CONFIG.rest.pauseMax}週まで）。年をとらず、走りません。予定は消えます。{run && `今週は${run.race.name}に出るので、来週から選べます。`}</Bun>
    </Hikidashi>
  );
}

const MICHI: Record<Road, string> = { mare: "繁殖牝馬にする", stud: "種牡馬にする", merit: "功労馬にする" };
/** 引退。行き先を選んで、もう一度確かめる。決まると、入厩を待つ馬がいれば入厩の画面へ移る */
export function Intai({ world, horse, onClose }: P) {
  const C = CONFIG.retire, roads: Road[] = horse.roads ?? ["merit"], [road, setRoad] = useState<Road>(roads[0]!), [sure, setSure] = useState(false);
  const { now, max } = kyusha(world), month = monthAt(world.week), wait = waitingView(world).filter(c => !c.name && world.year >= c.year && month >= 6).length;
  const run = !horse.resting && world.races.find(w => w.entries.some(e => e.horseId === horse.id)), from = Math.max(month <= C.breedMonth ? world.year : world.year + 1, world.year - horse.age + C.breedAge);
  const say: Record<Road, string> = { mare: `${from}年5月から種付け（いま ${ownerAt(world).mares.length}／${CONFIG.stable.mares}頭）`, stud: `${from}年5月から種付け。友達の牝馬にも使える`, merit: "牧場でのんびり暮らす。子は残さない" };
  return (
    <Hikidashi t="引退" s="現役には戻せません" onClose={onClose} foot={sure && !run ? <><Kuro onClick={() => setSure(false)}>やめる</Kuro><Akai onClick={() => dispatch({ type: "retire", horseId: horse.id, road })}>本当に引退させる</Akai></> : <Akai disabled={!!run} onClick={() => setSure(true)}>引退させる</Akai>}>
      <Bun g="これまで">{horse.starts}戦{horse.wins}勝　賞金 {horse.earnings.toLocaleString()}枚</Bun>
      <Bun g="厩舎">{now}／{max}頭 → {now - 1}／{max}頭{wait ? `　入厩を待つ馬 ${wait}頭` : ""}</Bun>
      <h5>引退したあとの道</h5>
      {roads.map(r => <Erabu key={r} on={r === road} onClick={() => { setRoad(r); setSure(false); }}><span className="qfuta"><b>{MICHI[r]}</b><small>{say[r]}</small></span></Erabu>)}
      {run && <Bun>今週は {run.race.name} に出ます。引退は来週から選べます。</Bun>}
    </Hikidashi>
  );
}

/** 実況で呼ぶ声ができているか。押すと聴ける */
function Koe({ name }: { name: string }) {
  const s = useNameState(name);
  return s === undefined ? null : <Kuro onClick={() => void tryName(name)} disabled={s === "making"}>{s === "making" ? "声を作成中" : s === "ready" ? "実況の声を聴く" : "声を聴く（仮）"}</Kuro>;
}
export function ImyoHiki({ world, horse, onClose }: P) {
  const t = titlesOf(world, horse.id), [picked, setPicked] = useState<string>(), at = picked ?? t.now, send = (name: string) => { dispatch({ type: "title", horseId: horse.id, name }); onClose(); };
  return (
    <Hikidashi t="異名" s={`${t.rows.length}／${t.total}個`} onClose={onClose} foot={<>{CONFIG.koe && <Koe name={horse.name} />}<Kuro onClick={() => send("")} disabled={!t.now}>付けない</Kuro><Akai disabled={!at || at === t.now} onClick={() => send(at!)}>付ける</Akai></>}>
      <Imyo world={world} horse={horse} picked={at} onPick={setPicked} />
    </Hikidashi>
  );
}
