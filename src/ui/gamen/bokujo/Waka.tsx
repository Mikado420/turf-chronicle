// 若駒：1頭ずつ、血統表と見立て。手放すか、7月のセリに出す（1歳）
import { useState } from "react";
import { kettoView, koView, kyusha, waitingView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { dispatch, useStore } from "../../store";
import { chiisai, Engi, type Ban } from "../../Engi";
import { namaeOf } from "../../Tanjo";
import { weekLabel } from "../../format";
import { Confirm, owner, type Ask, type BP } from "./parts";
import { Baba, Hyo, Tokui, Uma, Waku } from "./Seisan";

type Colt = ReturnType<typeof waitingView>[number];
const MIRU = ["血統表", "見立て", "日誌"] as const;
export const canEnter = (c: Colt, year: number, month: number): boolean => year > c.year || (year === c.year && month >= 6);
/** 次の予定 */
export const yotei = (c: Colt, year: number, month: number): string => canEnter(c, year, month) ? "入厩できる" : year >= c.year ? (month === 5 ? "来月 入厩" : "6月 入厩") : c.age === 0 ? "来年 1歳" : "来年6月 入厩";

export function Waka({ world, left, go, uma }: BP & { uma?: string }) {
  const me = owner(world), list = waitingView(world), month = monthAt(world.week);
  const [at, setAt] = useState(() => Math.max(0, list.findIndex(c => c.id === uma))), [miru, setMiru] = useState(0), [ask, setAsk] = useState<Ask | null>(null), [engi, setEngi] = useState<Ban | null>(null);
  useStore();
  const x = list[at % Math.max(1, list.length)];
  if (!x) return <Waku title="若駒" onBack={() => go("top")} left={left} medals={me.medals} narabi foot={<button type="button" onClick={() => go("kau")}>馬を買う</button>}><div className="k-kami"><p className="k-none">待っている若駒はいません</p></div></Waku>;
  const lot = world.seri?.lots.find(l => l.consignor === me.id), onSeri = !!lot && lot.horse.id === x.id, enter = canEnter(x, world.year, month);
  const waku = kyusha(world), tomaru = enter && !x.name && waku.full; // tomaru=時期は来たが、厩舎がいっぱい
  const sellable = x.age === 1 && !!world.seri && world.seri.at === 0 && !lot, name = x.name || x.label;
  const ketto = kettoView(world, x.id), dam = me.colts?.find(c => c.horse.id === x.id)?.horse.damId, kin = dam ? koView(world, dam)?.rows.filter(k => k.starts || k.name !== x.name).filter(k => k.best !== "牧場") : [];
  const steps: [string, string, boolean][] = [["当歳", "4月に誕生", x.age === 0], ["1歳", "7月 セリに出せる", x.age === 1], ["2歳", "6月から入厩", x.age >= 2], ["デビュー", "入厩のあと", false]];
  const kako = kin?.[0] && `${kin[0].sex === "牡" ? "兄" : "姉"}　${kin[0].name}　${kin[0].starts ? `${kin[0].starts}戦${kin[0].wins}勝` : "未出走"}`;
  return (
    <Waku title="若駒" tabs={MIRU} tab={miru} onTab={setMiru} onBack={() => go("top")} left={left} medals={me.medals} why={tomaru ? "厩舎がいっぱいで入厩できません" : onSeri ? "7月のセリに出しています" : x.age === 1 && !sellable ? "セリは7月2週です" : ""}
      foot={<>
        <button type="button" disabled={onSeri} onClick={() => setAsk({ text: <b>{name}を手放す</b>, ok: "手放す", run: () => { dispatch({ type: "release", id: x.id }); setAt(0); } })}>手放す</button>
        {x.age === 1 && !x.id.startsWith("kai") && <button type="button" disabled={!sellable} onClick={() => dispatch({ type: "consign", id: x.id })}>{onSeri ? "セリに出した" : "セリに出す"}</button>}
        {tomaru ? <button type="button" className="aka" onClick={() => go("nyukyu")}>厩舎を空ける</button> : enter ? <button type="button" className="aka" onClick={() => go("nyukyu")}>調教師を選んで入厩</button> : <button type="button" onClick={() => go("top")}>牧場の一覧</button>}
      </>}>
      <div className="k-hidari">
        <Uma iro={x.sex === "牡" ? "chichi" : "haha"} role={`${x.sex}${x.age ? `${x.age}歳` : "当歳"}`} note={`${x.coatName}　${list.length}頭のうち${at % list.length + 1}頭め`} name={name} keiro={x.coatName} ketto={ketto} onMove={list.length > 1 ? d => setAt((at + d + list.length) % list.length) : undefined} />
        <div className="k-fuda k-shirase">
          <div className="k1"><em>予定</em><span>{tomaru ? "厩舎の空き待ち" : yotei(x, world.year, month)}</span></div>
          {tomaru && <p className="k-ippai"><b>厩舎がいっぱい <u className="n">{waku.now}／{waku.max}</u>頭</b><small>1頭引退させると入れます{waku.ato !== undefined && <><br />賞金あと<b className="n">{waku.ato.toLocaleString()}</b>枚でも1頭増える</>}</small></p>}
          <q><small>牧場長の見立て</small>{x.opinion}</q>
          {kako && <p>{kako}</p>}
        </div>
      </div>
      <div className="k-migi">
        {miru === 0 ? <><Hyo top={ketto?.s ?? (ketto && { name: x.sire, fuda: [] })} oya="父" /><Hyo top={ketto?.d ?? (ketto && { name: "", fuda: [] })} oya="母" /></> : miru === 2 ? <Nisshi x={x} onMiru={setEngi} /> : <>
          <div className="k-kami k-mt"><h4>牧場長の見立て</h4><p className="big">「{x.opinion}」</p></div>
          <div className="k-kami k-mt"><h4>血統から見ると</h4>{ketto?.baba && <p><Tokui list={ketto.fuda} ji s={24} />　<Baba {...ketto.baba} />　{Math.max(1000, ketto.baba.min)}〜{ketto.baba.max}mが合いそうです</p>}</div>
          <div className="k-kami k-mt"><h4>これからの流れ</h4><div className="k-nagare">{steps.map(([a, b, on]) => <span key={a} className={on ? "ima" : ""}>{a}{on ? "　いま" : ""}<small>{b}</small></span>)}</div></div>
        </>}
      </div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
      {engi && <Engi again list={[engi]} onClose={() => setEngi(null)} />}
    </Waku>
  );
}

/** 牧場日誌。新しい順。押すと、そのときの絵をもう一度見られる */
function Nisshi({ x, onMiru }: { x: Colt; onMiru: (b: Ban) => void }) {
  const list = (x.nisshi ?? []).slice().reverse();
  return (
    <div className="nz">
      {list.map(p => <button type="button" key={`${p.year}-${p.week}`} data-oto="mekuru" onClick={() => onMiru({ p, name: namaeOf(x, p) })}><small>{weekLabel(p.year, p.week)}</small><span className={p.kind}><span>{p.say}</span>{p.hint && <span>{p.hint}</span>}</span><i style={chiisai(p)} /></button>)}
      {!list.length && <p>まだ何も書かれていません</p>}
    </div>
  );
}
