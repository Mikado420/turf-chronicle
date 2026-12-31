// 持っている繁殖牝馬：1頭ずつ、子の成績と血統表
import { useState } from "react";
import { CONFIG } from "../../../config";
import type { World } from "../../../game/types";
import { coatOf, kettoView, koView, mareView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { dispatch, useStore } from "../../store";
import { Confirm, num, owner, type Ask, type BP } from "./parts";
import { Hyo, Ko, Uma, Waku } from "./Seisan";

const MIRU = ["子の成績", "血統表"] as const, MONTH = CONFIG.bokujo.breedMonth;

/** 今年の種付けの様子。去年の分は、4月に生まれるまで残っている */
export function tanetsuke(world: World, dam: string): { text: string; sire?: string; todo?: boolean } {
  const plans = (owner(world).plans ?? []).filter(p => p.dam === dam), now = plans.find(p => p.year === world.year), month = monthAt(world.week);
  return now ? { text: "来年4月に誕生", sire: now.name } : month < MONTH ? { text: `${MONTH}月に種付け` } : month === MONTH ? { text: `${MONTH}月のうちに`, todo: true } : { text: "今年は終わり" };
}

export function Haha({ world, left, go, uma }: BP & { uma?: string }) {
  const me = owner(world), list = mareView(world);
  useStore();
  const [at, setAt] = useState(() => Math.max(0, list.findIndex(m => m.id === uma))), [miru, setMiru] = useState(0), [ask, setAsk] = useState<Ask | null>(null);
  const x = list[at % Math.max(1, list.length)];
  if (!x) return <Waku title="繁殖牝馬" onBack={() => go("top")} left={left} medals={me.medals} narabi foot={<button type="button" className="aka" onClick={() => go("ranch")}>牝馬を買う</button>}><div className="k-kami"><p className="k-none">繁殖牝馬はいません</p></div></Waku>;
  const t = tanetsuke(world, x.id), records = world.horses[x.id]?.records ?? [], run = records.filter(r => r.status !== "scratch" && r.status !== "exclude").length, ketto = kettoView(world, x.id);
  return (
    <Waku title="繁殖牝馬" tabs={MIRU} tab={miru} onTab={setMiru} onBack={() => go("top")} left={left} medals={me.medals} why={t.sire ? "種付けをした牝馬は、今年は売れません" : ""}
      foot={<>
        <button type="button" disabled={!!t.sire} onClick={() => setAsk({ text: <b>{x.name}を{num(x.sell)}枚で売る</b>, ok: "売る", run: () => { dispatch({ type: "sellMare", id: x.id }); setAt(0); } })}>{num(x.sell)}枚で売る</button>
        <button type="button" className={t.todo ? "aka" : ""} onClick={() => go("haigo", x.id)}>{t.todo ? "相手を選ぶ" : "配合を見る"}</button>
      </>}>
      <div className="k-hidari">
        <Uma iro="haha" role="母" note={`${x.age}歳　${list.length}頭のうち${at % list.length + 1}頭め`} name={x.name} keiro={coatOf(world, x.id)} ketto={ketto} onMove={list.length > 1 ? d => setAt((at + d + list.length) % list.length) : undefined} />
        <div className="k-fuda k-shirase">
          <div className="k1"><em>種付け</em><span>{t.sire ? "相手が決まった" : t.todo ? "相手がまだ" : t.text}</span></div>
          {t.sire && <p>父　<b>{t.sire}</b></p>}
          {(t.sire || t.todo) && <p>{t.text}</p>}
          <p>現役のとき　{run ? `${run}戦${records.filter(r => r.place === 1).length}勝` : "出走なし"}</p>
        </div>
      </div>
      <div className="k-migi">{miru === 0 ? <Ko name={x.name} ko={koView(world, x.id)} chichi /> : <><Hyo top={ketto?.s} oya="父" /><Hyo top={ketto?.d ?? (ketto && { name: "", fuda: [] })} oya="母" /></>}</div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}
