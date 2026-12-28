// 若駒：待っている馬。手放すか、7月のセリに出す（1歳）
import { useState } from "react";
import { waitingView } from "../../../game/bokujo-gamen";
import { monthAt } from "../../../game/koyomi";
import { faceOf } from "../../bu/keiro";
import { dispatch, useStore } from "../../store";
import { Red, Row, Sub } from "../aiba-bu";
import { Confirm, owner, Screen, Telop, useBasho, type Ask, type BP } from "./parts";

export function Waka({ world, left, go }: BP) {
  const me = owner(world), list = waitingView(world), month = monthAt(world.week);
  const [sel, setSel] = useState(0), [ask, setAsk] = useState<Ask | null>(null);
  useStore();
  const x = list[sel] ?? list[0];
  const canEnter = (c: typeof list[number]) => world.year >= c.year && month >= 6;
  const when = (c: typeof list[number]) => canEnter(c) ? "入厩できる" : world.year >= c.year ? (month === 5 ? "来月入厩" : "6月に入厩") : c.age === 0 ? "4月に生まれた" : "来年6月に入厩";
  const lot = world.seri?.lots.find(l => l.consignor === me.id);
  const onSeri = !!lot && lot.horse.id === x?.id;
  const sellable = !!x && x.age === 1 && !!world.seri && world.seri.at === 0 && !lot;
  const face = x && faceOf(x.coatName);
  const bg = useBasho("./gamen/bg_waka.jpg", world, "waka", x?.coatName ?? "鹿毛");
  return (
    <Screen bg={bg} title="若駒" titleW={168} onBack={() => go("top")} medals={me.medals} left={left}>
      {list.slice(0, 5).map((c, i) => (
        <Row key={c.id} on={c.id === x?.id} x={470} y={58 + i * 53} w={330} h={45} className="kline" onClick={() => setSel(i)}>
          <b>{c.name || c.label}</b><span className="f12">{c.sex}　父 {c.sire}</span><span className="sp f12">{when(c)}</span>
        </Row>
      ))}
      {!x && <Row on={false} x={470} y={58} w={330} h={45} className="kline">待っている若駒はいません</Row>}
      {x && <Telop name={x.name || x.label} right={`${x.sex}　${x.coatName}`} under={x.opinion} im={face?.im} src={face?.src} />}
      {x && canEnter(x) && <Red x={470} y={330} w={190} h={44} onClick={() => go("nyukyu")}>入厩へ</Red>}
      {x && !canEnter(x) && <Sub x={470} w={190} disabled={!sellable} onClick={() => dispatch({ type: "consign", id: x.id })}>{onSeri ? "セリに出した" : "7月のセリに出す"}</Sub>}
      {x && <Sub x={670} w={130} disabled={onSeri} onClick={() => setAsk({ text: <b>{x.name || x.label}を手放す</b>, ok: "手放す", run: () => { dispatch({ type: "release", id: x.id }); setSel(0); } })}>手放す</Sub>}
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Screen>
  );
}
