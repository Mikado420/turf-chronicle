// 幼駒を買う：上の札で牧場（と史実の馬）を選び、表で比べて選ぶ。2歳は名付けてから、若い馬は確かめてから
import { useState } from "react";
import { CONFIG } from "../../../config";
import { coltView, offerView, shijitsuView, stableView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { free, slotsOf } from "../../../game/owner";
import { IRO, tariru } from "../../../game/teitetsu";
import type { Iru } from "../../../game/types";
import { dispatch, useStore } from "../../store";
import { iruText, TeiMoti } from "../../Teitetsu";
import { Nazuke } from "../Nazuke";
import { BOKU_TABS, bokuTab, Confirm, num, owner, type Ask, type BP } from "./parts";
import { Waku } from "./Seisan";
import { Batai, Dan2, Muki, MUKI_TH, Ne, Satei, Uma2 } from "./Uri";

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
  const G = { gridTemplateColumns: "38px 172px 130px 32px 140px 50px 46px 46px minmax(0, 1fr)" };
  const th = (shi: boolean) => <div className="u-r th" style={G}><span /><span>馬・父</span><span>{shi ? "母・母の父" : "母の成績"}</span><span>{shi ? "査定" : "馬体"}</span>{MUKI_TH}<span className="ne">値段</span></div>;
  return (
    <Waku title="牧場" head={<TeiMoti world={world} />} tabs={BOKU_TABS} tab={1} onTab={bokuTab(go)} onBack={() => go("top")} left={left} medals={me.medals} narabi
      why={why || (x ? <><span>牧場長　{x.opinion}</span><span>{x.age === 2 ? (ready ? "すぐ入厩できる" : "今年の6月に入厩") : nyukyu(world.year, x.age)}</span></> : y ? (me.moshi ? `${me.moshi.name}に申し込んでいます。月の終わりに決まります` : <><span>重なったら、月の終わりに抽選</span><span>{nyukyu(world.year, y.age)}</span></>) : "")}
      foot={x ? <button type="button" className="aka" disabled={!!why} onClick={buy}>買う　{num(x.price)}枚{iruText(x.iru)}</button>
        : me.moshi ? <button type="button" onClick={() => dispatch({ type: "moshi", id: "" })}>申し込みをやめる</button>
          : y && <button type="button" className="aka" disabled={!!why} onClick={buy}>申し込む　{num(y.price)}枚{iruText(y.iru)}</button>}>
      <div className="k-migi">
        <div className="u-chips">
          <button type="button" className={at === SHI ? "on" : ""} aria-pressed={at === SHI} onClick={() => pick(SHI)}>史実の馬<small>1年に1頭まで</small></button>
          {RANCH.map((r, i) => <button type="button" key={r.name} className={at === i ? "on" : ""} aria-pressed={at === i} onClick={() => pick(i)}>{r.name}<small>{r.say}</small></button>)}
        </div>
        <div className="u-hyo">
          {th(at === SHI)}
          <div className="k-suberu" key={at}>
            {at === SHI ? shi.map(o => (
              <button type="button" key={o.id} className={`u-r${o === y ? " on" : ""}`} style={G} aria-pressed={o === y} onClick={() => setSel(o.id)}>
                <Uma2 coat={o.coatName} name={o.name} after={` ${toshi(o.age)}`} sei={o.sex} sub={`父 ${o.sire || "不明"}`} /><Dan2 a={o.dam || "不明"} b={`母の父 ${o.bms || "不明"}`} /><Satei dan={o.dan} /><Muki m={o.miru} />
                {o.moshi ? <span className="u-fu" style={{ background: "#c8262e", justifySelf: "end" }}>申込み中</span> : <Ne n={o.price} iru={o.iru} ok={tariru(me, o.iru)} />}
              </button>))
              : list.map(o => (
                <button type="button" key={o.id} className={`u-r${o === x ? " on" : ""}`} style={G} aria-pressed={o === x} onClick={() => setSel(o.id)}>
                  <Uma2 coat={o.coatName} name={`${o.dam || o.sire}の${toshi(o.age)}`} sei={o.sex} sub={`父 ${o.sire}`} /><Dan2 a={o.rec || "不明"} b={`母の父 ${o.bms || "不明"}`} /><Batai g={o.miru!.grade} /><Muki m={o.miru!} /><Ne n={o.price} iru={o.iru} ok={tariru(me, o.iru)} />
                </button>))}
            {at === SHI && !shi.length && <p className="k-none">いまは、買える史実馬がいません</p>}
          </div>
        </div>
      </div>
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Waku>
  );
}
