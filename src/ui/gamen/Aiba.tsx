// 愛馬。一覧と予定表 → 1頭の画面（予定・成績・能力・体調・血統）→ レースを足す・路線から組む。細かい操作は右から出る引き出し
import { useEffect, useState, type Dispatch, type SetStateAction } from "react";
import type { Policy } from "../../core/types";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { needsAnswer, nextRows, stableView, type Shitagaki } from "../miru";
import { dispatch } from "../store";
import { hashireru, hazusu, jisoOf, shuOf, toY, useYotei, type Draft, type Drafts } from "./aiba-kumi";
import { AibaWaku, Akai, Kuro } from "./aiba-wa";
import { Bagu, ImyoHiki, Intai, Kishu, Kyuyo, Sagasu, Shiji, Skill, canOrder } from "./AibaHiki";
import { Ichiran } from "./AibaIchiran";
import { UmaGamen } from "./AibaUma";
import { RaceHiki, Rosen, Tasu, makase } from "./AibaYotei";
import type { BokuView } from "./bokujo/parts";

/** home=一覧、hyo=予定表、uma=1頭、race=予定の1走、tasu=レースを足す、rosen=路線から組む。ほかは引き出し */
export type View = "home" | "hyo" | "uma" | "race" | "tasu" | "rosen" | "kishu" | "sagasu" | "shiji" | "bagu" | "skill" | "imyo" | "kyuyo" | "intai" | "ranch";
export interface Page { view: View; horseId?: string; /** 1頭の画面のタブ */ tab?: number; /** 押した予定の行 */ at?: number; boku?: BokuView }

/** 画面の大きなまとまり（Junbi の Kirikae の id）。引き出しは1頭の画面の上に出る */
export const matomari = (v: View): string => (v === "home" || v === "hyo" ? "ichi" : v === "tasu" || v === "rosen" ? v : "uma");

interface AibaProps { world: World; page: Page; left: number; onPage: (p: Page) => void; onBack: () => void; kioku: [Drafts, Dispatch<SetStateAction<Drafts>>] }
export function Aiba({ world, page, left, onPage, onBack, kioku: [mae, setMae] }: AibaProps) {
  const horses = stableView(world), me = ownerAt(world), medals = me.medals, shu = shuOf(world), drafts = mae.shu === shu ? mae.d : {};
  const setDrafts = (f: (d: Drafts["d"]) => Drafts["d"]) => setMae(m => ({ shu, d: f(m.shu === shu ? m.d : {}) }));
  const mada = (id: string) => !!drafts[id]?.y || !!drafts[id]?.policy, machi = horses.filter(h => mada(h.id) || (needsAnswer(world, h.id) && !h.ask && hashireru(world, h) && !drafts[h.id]?.told)); // mada=組みかえたまま、伝えていない
  /** 次走と予定を伝える。触っていない馬は、いまの予定か厩舎のすすめのまま */
  const tell = (id: string, y?: Shitagaki) => {
    const h = horses.find(x => x.id === id)!, d = drafts[id] ?? {}, s = y ?? d.y, policy = canOrder(world, h) ? d.policy ?? h.policy ?? "auto" : undefined;
    const next = s?.next !== undefined ? s.next : h.yotei?.[0]?.id ?? nextRows(world, id)[0]?.race.id ?? null;
    dispatch({ type: "answer", horseId: id, next, ...(policy && { policy }), ...(s && { yotei: next ? s.list ?? [] : [], mato: s.mato ?? null, ...(next && s.rest && { rest: s.rest }) }) });
    setDrafts(x => ({ ...x, [id]: { told: true } }));
  };
  if (page.view === "home" || page.view === "hyo") return (
    <Ichiran world={world} horses={horses} medals={medals} left={left} yotei={page.view === "hyo"} mada={mada} machi={machi.length} onBack={onBack}
      onTab={y => onPage({ view: y ? "hyo" : "home" })} go={(horseId, view) => onPage({ view, horseId })} onTell={() => machi.forEach(h => tell(h.id))} />
  );
  const horse = horses.find(h => h.id === page.horseId) ?? horses.find(h => needsAnswer(world, h.id)) ?? horses[0]!;
  return <Ittou {...{ world, horses, horse, page, left, medals, onPage, tell }} gone={page.view === "intai" && !!page.horseId && horse.id !== page.horseId}
    draft={drafts[horse.id] ?? {}} keep={d => setDrafts(x => ({ ...x, [horse.id]: { ...x[horse.id], told: false, ...d } }))} onBack={horses.length > 1 ? () => onPage({ view: "home" }) : onBack} />;
}

type Horses = ReturnType<typeof stableView>;
interface IttouProps { world: World; horses: Horses; horse: Horses[number]; page: Page; left: number; medals: number; gone: boolean; draft: Draft; keep: (d: Partial<Draft>) => void; tell: (id: string, y?: Shitagaki) => void; onPage: (p: Page) => void; onBack: () => void }
function Ittou({ world, horses, horse, page, left, medals, gone, draft, keep, tell, onPage, onBack }: IttouProps) {
  useEffect(() => { if (gone) onPage({ view: "ranch" }); }, [gone]); // 引退が決まって、厩舎からいなくなった
  const y = useYotei(world, horse, draft), tab = page.tab ?? 0, go = (view: View, more?: Partial<Page>) => onPage({ view, horseId: horse.id, tab, ...more }), set = (s: Shitagaki) => keep({ y: s });
  const [makaseru, setMakaseru] = useState(false), osusume = makaseru ? makase(world, horse) : undefined;
  useEffect(() => { if (makaseru && osusume !== undefined) { if (osusume) set(osusume); setMakaseru(false); } }, [makaseru, osusume]);
  if (gone) return null;
  const base = { world, horse, y, set, go };
  if (page.view === "tasu") return <Tasu {...base} medals={medals} left={left} onBack={() => go("uma", { tab: 0 })} />;
  if (page.view === "rosen") return <Rosen {...base} medals={medals} left={left} onBack={() => go("uma", { tab: 0 })} />;
  const shimaru = () => go("uma"), p = { world, horse, jiso: jisoOf(world, horse, draft), policy: draft.policy, onPolicy: (policy: Policy) => keep({ policy }), go, onClose: shimaru };
  const hiki = { kishu: <Kishu {...p} />, sagasu: <Sagasu {...p} />, shiji: <Shiji {...p} />, bagu: <Bagu {...p} />, skill: <Skill {...p} />, kyuyo: <Kyuyo {...p} />, intai: <Intai {...p} />, imyo: <ImyoHiki {...p} />, race: <RaceHiki {...base} at={page.at ?? 0} onClose={shimaru} hazusu={() => { set(hazusu(y.rows, page.at ?? 0)); shimaru(); }} />, uma: undefined, home: undefined, hyo: undefined, ranch: undefined }[page.view];
  const move = (d: -1 | 1) => { const i = horses.findIndex(h => h.id === horse.id); onPage({ view: "uma", horseId: horses[(i + d + horses.length) % horses.length]!.id, tab }); };
  const need = needsAnswer(world, horse.id), kaeta = !!draft.y || (!!draft.policy && draft.policy !== horse.policy);
  return (
      <AibaWaku title="愛馬" onBack={onBack} medals={medals} left={left} hiki={hiki} foot={<>
        {tab === 0 ? <><Kuro onClick={() => go("tasu")} disabled={!hashireru(world, horse)}>＋ レースを足す</Kuro><Kuro onClick={() => go("rosen")} disabled={!hashireru(world, horse)}>路線から組む</Kuro><Kuro onClick={() => setMakaseru(true)} disabled={!hashireru(world, horse)}>厩舎に任せる</Kuro><Kuro onClick={() => keep({ y: undefined })} disabled={!draft.y}>元に戻す</Kuro></>
          : <><Kuro onClick={() => go("shiji")}>指示</Kuro><Kuro onClick={() => go("bagu")}>馬具</Kuro><Kuro onClick={() => go("skill")}>スキル</Kuro><Kuro onClick={() => go("kishu")}>騎手</Kuro><Kuro onClick={() => go("kyuyo")}>休養</Kuro><Kuro onClick={() => go("intai")}>引退</Kuro></>}
        <Akai onClick={() => tell(horse.id, draft.y && toY(y.rows))} disabled={y.machi || (draft.told ? true : !need && !kaeta)}>{draft.told ? "伝えました" : tab === 0 ? "この予定で伝える »" : "これで伝える »"}</Akai></>}>
        <UmaGamen world={world} horse={horse} y={y} tab={tab} onTab={i => onPage({ view: "uma", horseId: horse.id, tab: i })} go={v => go(v)} onRow={at => go("race", { at })} onMove={horses.length > 1 ? move : undefined} />
      </AibaWaku>
  );
}
