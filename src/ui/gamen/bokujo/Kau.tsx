// 幼駒を買う：左で牧場（と史実の馬）を選び、右の一覧から選ぶ。2歳は名付けてから、若い馬は確かめてから
import { useState } from "react";
import { CONFIG } from "../../../config";
import { coltView, offerView, shijitsuView, stableView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { free, slotsOf } from "../../../game/owner";
import { IRO, tariru } from "../../../game/teitetsu";
import type { Iru } from "../../../game/types";
import { Chijimu } from "../../Chijimu";
import { dispatch, useStore } from "../../store";
import { IruMark, iruText, TeiMoti } from "../../Teitetsu";
import { Nazuke } from "../Nazuke";
import { BOKU_TABS, bokuTab, Confirm, num, owner, Sei, type Ask, type BP } from "./parts";
import { Kao, Waku } from "./Seisan";

const RANCH = CONFIG.bokujo.ranch, SHI = -1;
const toshi = (age: number): string => (age ? `${age}歳` : "当歳");
const nyukyu = (year: number, age: number): string => (age ? "来年の6月に入厩" : `${year + 2}年の6月に入厩`);

export function Kau({ world, left, go }: BP) {
  const me = owner(world), offers = offerView(world), shi = shijitsuView(world), colts = coltView(world), ready = monthAt(world.week) >= 6;
  useStore();
  // はじめは、いま買える馬のいる牧場を開く
  const [at, setAt] = useState(() => { const x = offers.find(o => o.price <= free(me) && tariru(me, o.iru)); return x?.ranch ?? RANCH.length - 1; });
  const [sel, setSel] = useState(""), [naming, setNaming] = useState(false), [ask, setAsk] = useState<Ask | null>(null);
  const full = stableView(world).length + colts.filter(c => c.name && c.year <= world.year).length >= slotsOf(me), crowded = colts.length + (me.plans?.length ?? 0) >= CONFIG.bokujo.colts;
  const list = offers.filter(o => o.ranch === at), x = at === SHI ? undefined : list.find(o => o.id === sel) ?? list[0], y = at === SHI ? shi.find(o => o.id === sel) ?? shi.find(o => o.moshi) ?? shi[0] : undefined;
  const pay = (price: number, iru?: Iru): string => (free(me) < price ? "メダルが足りません" : !tariru(me, iru) ? `${IRO[iru![0]]}の蹄鉄が足りません` : "");
  const why = x ? (x.age === 2 && full ? "厩舎がいっぱいです。1頭引退させると買えます" : x.age < 2 && crowded ? "これ以上は待たせられません" : pay(x.price, x.iru))
    : y ? (me.moshi ? "" : me.kaiYear === world.year ? "史実馬は1年に1頭までです" : crowded ? "これ以上は待たせられません" : pay(y.price, y.iru)) : "";
  const buy = () => {
    if (x?.age === 2) return setNaming(true);
    if (x) setAsk({ text: <><b>{x.label}を{num(x.price)}枚{iruText(x.iru)}で買う</b><span className="f12 g">{nyukyu(world.year, x.age)}。名前は入厩のときに付けます</span></>, ok: "買う", run: () => dispatch({ type: "buy", offer: x.index, name: "" }) });
    else if (y) setAsk({ text: <><b>{y.name}に申し込む（{num(y.price)}枚{iruText(y.iru)}）</b><span className="f12 g">月の終わりに決まります。外れたら、お金も蹄鉄も戻ります</span></>, ok: "申し込む", run: () => dispatch({ type: "moshi", id: y.id }) });
  };
  if (naming && x) return <Nazuke horse={`${x.label}　${x.sex}`} medals={me.medals} price={x.price} used={n => Object.values(world.horses).some(h => h.name === n) || colts.some(c => c.name === n)}
    onBack={() => setNaming(false)} onDone={name => { setNaming(false); dispatch({ type: "buy", offer: x.index, name }); if (ready) go("nyukyu"); }} />;
  const pick = (n: number) => { setAt(n); setSel(""); };
  const G = { gridTemplateColumns: "28px 168px 124px 34px minmax(0, 1fr) 60px" }, S = { gridTemplateColumns: "28px 32px 176px 146px minmax(0, 1fr) 60px" };
  return (
    <Waku title="牧場" head={<TeiMoti world={world} />} tabs={BOKU_TABS} tab={1} onTab={bokuTab(go)} onBack={() => go("top")} left={left} medals={me.medals}
      why={why || (x ? <><span>母 {x.dam || "不明"}（{x.rec || "不明"}）　母の父 {x.bms || "不明"}</span><span>牧場長　{x.opinion}</span></> : y ? (me.moshi ? `${me.moshi.name}に申し込んでいます。月の終わりに決まります` : `母 ${y.dam || "不明"}　重なったら、月の終わりに抽選`) : "")}
      foot={x ? <button type="button" className="aka" disabled={!!why} onClick={buy}>買う　{num(x.price)}枚{iruText(x.iru)}</button>
        : me.moshi ? <button type="button" onClick={() => dispatch({ type: "moshi", id: "" })}>申し込みをやめる</button>
          : y && <button type="button" className="aka" disabled={!!why} onClick={buy}>申し込む　{num(y.price)}枚{iruText(y.iru)}</button>}>
      <div className="u-bo">
        <button type="button" className={`si${at === SHI ? " on" : ""}`} aria-pressed={at === SHI} onClick={() => pick(SHI)}><span><b>史実の馬</b><small>本物の{shi.some(s => !s.age) ? "当歳と1歳" : "1歳"}。1年に1頭まで</small></span><em><b className="n">{shi.length}</b>頭</em></button>
        {RANCH.map((r, i) => <button type="button" key={r.name} className={at === i ? "on" : ""} aria-pressed={at === i} onClick={() => pick(i)}><span><b>{r.name}</b><small>{r.say}</small></span><em><b className="n">{offers.filter(o => o.ranch === i).length}</b>頭</em></button>)}
      </div>
      <div className="k-kami">
        {at === SHI ? <>
          <div className="u-r th" style={S}><span /><span>査定</span><span>馬</span><span>父</span><span>いる蹄鉄</span><span className="ne">値段</span></div>
          <div className="k-suberu" key="shi">{shi.map(o => (
            <button type="button" key={o.id} className={`u-r${o === y ? " on" : ""}`} style={S} aria-pressed={o === y} onClick={() => setSel(o.id)}>
              <Kao keiro={o.coatName} w={28} h={34} /><i className={`u-dan d${o.dan}`}>{IRO[o.dan]}</i><Chijimu><b>{o.name}</b> <small>{toshi(o.age)}</small> <Sei s={o.sex} /></Chijimu><Chijimu>{o.sire || "不明"}</Chijimu>
              {o.moshi ? <span className="u-fu" style={{ background: "#c8262e", width: 68 }}>申込み中</span> : <IruMark iru={o.iru} ok={tariru(me, o.iru)} />}<b className="n ne">{num(o.price)}</b>
            </button>))}
            {!shi.length && <p className="k-none">いまは、買える史実馬がいません</p>}</div>
        </> : <>
          <div className="u-r th" style={G}><span /><span>馬</span><span>父</span><span>向き</span><span>いる蹄鉄</span><span className="ne">値段</span></div>
          <div className="k-suberu" key={at}>{list.map(o => (
            <button type="button" key={o.id} className={`u-r${o === x ? " on" : ""}`} style={G} aria-pressed={o === x} onClick={() => setSel(o.id)}>
              <Kao keiro={o.coatName} w={28} h={34} /><Chijimu><b>{o.dam || o.label}の{toshi(o.age)}</b> <Sei s={o.sex} /></Chijimu><Chijimu><b>{o.sire}</b></Chijimu><u className={`k-ba ${o.muki === "ダ" ? "d" : "t"}`}>{o.muki}</u>
              <IruMark iru={o.iru} ok={tariru(me, o.iru)} /><b className="n ne">{num(o.price)}</b>
            </button>))}</div>
        </>}
      </div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}
