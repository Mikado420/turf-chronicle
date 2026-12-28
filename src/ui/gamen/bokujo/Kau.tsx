// 馬を買う。2歳は名付けてから、1歳は確かめてから
import { useState } from "react";
import { CONFIG } from "../../../config";
import { offerView, type YoungView } from "../../../game/bokujo-gamen";
import { coltView } from "../../../game/bokujo-view";
import { monthAt } from "../../../game/koyomi";
import { free, slotsOf } from "../../../game/owner";
import { marketWeeks } from "../../../game/stable";
import { stableView } from "../../../game/view";
import { Ita, Shashin } from "../../bu";
import { dispatch } from "../../store";
import { Red, Row } from "../aiba-bu";
import { Nazuke } from "../Nazuke";
import { Confirm, Mai, num, owner, Screen, type Ask, type BP } from "./parts";

const fullAge = (y: YoungView) => `${y.age}歳　${y.sex}`;

export function Kau({ world, left, go, aiba }: BP) {
  const me = owner(world), offers = offerView(world), colts = coltView(world);
  const full = stableView(world).length + colts.filter(c => c.name).length >= slotsOf(me), crowded = colts.length >= CONFIG.bokujo.colts;
  const [sel, setSel] = useState(0), [naming, setNaming] = useState(false), [ask, setAsk] = useState<Ask | null>(null);
  const x = offers[sel] ?? offers[0];
  const ready = monthAt(world.week) >= 6;
  const why = !x ? "" : x.age === 2 && full ? "厩舎に空きがありません" : x.age === 1 && crowded ? "これ以上は待たせられません" : free(me) < x.price ? "メダルが足りません" : "";
  const buy = () => {
    if (!x) return;
    if (x.age === 2) return setNaming(true);
    setAsk({ text: <><b>{x.label}を{num(x.price)}枚で買う</b><span className="f12 g">入厩は翌年の6月。名前は入厩のときに付けます</span></>, ok: "買う",
      run: () => dispatch({ type: "buy", offer: x.index, name: "" }) });
  };
  if (naming && x) return <Nazuke horse={`${x.label}　${x.sex}`} medals={me.medals} price={x.price} used={n => Object.values(world.horses).some(h => h.name === n) || colts.some(c => c.name === n)}
    onBack={() => setNaming(false)} onDone={name => { setNaming(false); dispatch({ type: "buy", offer: x.index, name }); if (ready) go("nyukyu"); }} />;
  return (
    <Screen bg="./gamen/bgb_boku.jpg" kurai title="馬を買う" sub={`次の入れ替えは${marketWeeks(world)}週後`} titleW={316} onBack={() => go("top")} medals={me.medals} left={left}>
      {offers.map((y, i) => (
        <Row key={y.id} on={i === sel} x={44 + (i % 3) * 256} y={62 + Math.floor(i / 3) * 128} w={244} h={116} className="kcard" onClick={() => setSel(i)}>
          <b>{y.label}</b><span className="f12">{y.sex}　父 {y.sire}</span><span className="f12">{y.age === 2 && ready ? "すぐ走れる" : y.age === 2 ? "6月から" : "来年6月から"}</span><Mai n={y.price} s={25} />
        </Row>
      ))}
      {offers.map((y, i) => <Shashin key={y.id} x={51 + (i % 3) * 256} y={69 + Math.floor(i / 3) * 128} w={96} h={102} keiro={y.coatName} />)}
      {x && <Ita x={44} y={324} w={512} h={50} line={0} className="kblock"><span className="f12">{x.label}　{fullAge(x)}　母父 {x.bms || "不明"}</span><span className="f12 g">{why || `牧場長から　${x.opinion}`}</span></Ita>}
      {x && <Red x={574} y={326} w={270} h={46} onClick={buy} disabled={!!why}>{num(x.price)}枚で買う</Red>}
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Screen>
  );
}
