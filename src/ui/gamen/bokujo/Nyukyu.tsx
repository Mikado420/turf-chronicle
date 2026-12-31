// 入厩：名前と調教師を決める。牧場長のすすめ3人と、ほかの調教師
import { useState } from "react";
import { kyusha, stableView, trainerCards, trainerChoice, waitingView, type TrainerView } from "../../miru";
import { monthAt } from "../../../game/koyomi";
import { Gin, Ita, Wa } from "../../bu";
import { faceOf } from "../../bu/keiro";
import { dispatch, useStore } from "../../store";
import { Chk, Red, Row, Sub } from "../aiba-bu";
import { owner, Screen, Telop, useBasho, type BP } from "./parts";

const NAME = /^[ァ-ヴー]{2,9}$/;

export function Nyukyu({ world, left, go, aiba }: BP) {
  const me = owner(world);
  useStore();
  const waiting = waitingView(world).filter(c => !c.name && world.year >= c.year && monthAt(world.week) >= 6);
  const stable = trainerChoice(world);
  const [sel, setSel] = useState(0), [name, setName] = useState(""), [picked, setPicked] = useState(""), [page, setPage] = useState(-1);
  const list = [
    ...waiting.map(c => ({ id: c.id, label: c.label, sex: c.sex, coatName: c.coatName, sire: c.sire, age: c.age, named: "" })),
    ...stable.map(h => ({ id: h.id, label: h.name, sex: h.sex, coatName: h.coatName, sire: h.sire ?? "", age: h.age, named: h.name })),
  ];
  const x = list[sel % Math.max(1, list.length)];
  const waku = kyusha(world), full = !!x && !x.named && waku.full, uma = stableView(world), from = Math.max(0, page) * 3, kouho = full ? uma.slice(from, from + 3) : []; // kouho=空けるために引退させる馬
  const cards = x && trainerCards(world, x.id);
  const all = cards?.all ?? [], rec = cards?.rec ?? [];
  const chosen = picked || cards?.current || rec[0]?.id || "";
  const shown: TrainerView[] = page < 0 ? (rec.some(t => t.id === chosen) ? rec : [...rec.slice(0, 2), ...all.filter(t => t.id === chosen)]) : all.slice(page * 3, page * 3 + 3);
  const used = !!name && Object.values(world.horses).some(h => h.name === name);
  const ok = !!x && !full && (!!x.named || (NAME.test(name) && !used));
  const enter = () => {
    if (!x) return;
    if (!x.named) dispatch({ type: "name", id: x.id, name });
    if (chosen) dispatch({ type: "trainer", horseId: x.id, trainerId: chosen });
    aiba(x.id);
  };
  const face = x && faceOf(x.coatName);
  const next = () => { setSel(sel + 1); setName(""); setPicked(""); setPage(-1); };
  const bg = useBasho("./gamen/bg_nyukyu.jpg", world, "nyukyu", x?.coatName ?? "鹿毛");
  return (
    <Screen bg={bg} title="入厩" sub={x?.label} titleW={268} onBack={() => go("top")} medals={me.medals} left={left}>
      {!x && <Ita x={456} y={54} w={388} h={45} className="asub">入厩を待つ馬はいません</Ita>}
      {x && <>
        <Ita x={456} y={54} w={388} h={24} line={0} className="kline f12">{x.named ? "名前は決まっています" : full ? `いまは入厩できません　${waku.ato === undefined ? "" : `賞金あと${waku.ato.toLocaleString()}枚で1頭増える`}` : used ? "その名前は使われています" : "名前（カタカナ2〜9文字）"}</Ita>
        {full ? <Ita x={470} y={81} w={374} h={44} hot className="arow"><b className="f16">厩舎がいっぱい</b><b className="n" style={{ fontSize: 26 }}>{waku.now}／{waku.max}頭</b></Ita> : <Gin x={470} y={81} w={330} h={44} className="kinput">
          <input value={x.named || name} readOnly={!!x.named} maxLength={9} placeholder="名前" onChange={e => setName(e.target.value)} />
          <span className="f12">{(x.named || name).length} / 9文字</span>
        </Gin>}
        <Ita x={456} y={134} w={388} h={24} line={0} className="kline f12"><span>{full ? "空けるなら、どの馬を引退させる？" : "預ける調教師"}</span><span className="sp g">{full ? "" : page < 0 ? "牧場長のすすめ" : `${page + 1} / ${Math.ceil(all.length / 3)}`}</span></Ita>
        {kouho.map((h, i) => (
          <Row key={h.id} on={false} x={470} y={164 + i * 53} w={330} h={45} className="arow" onClick={() => aiba(h.id, "intai")}>
            <span className="acol"><b className="f16">{h.name}</b><span className="f12">{h.sex}{h.age}　{h.starts}戦{h.wins}勝　{h.earnings.toLocaleString()}枚</span></span><span className="sp f13" style={{ color: "#ffb3a8" }}>引退へ ›</span>
          </Row>
        ))}
        {kouho.map((h, i) => { const f = faceOf(h.coatName); return <Wa key={h.id} x={450} y={166 + i * 53} r={40} im={f.im} src={f.src} />; })}
        {!full && shown.map((t, i) => (
          <Row key={t.id} on={t.id === chosen} x={470} y={164 + i * 53} w={330} h={45} className="arow" onClick={() => setPicked(t.id)}>
            <b className="f16" style={{ width: 92 }}>{t.name}</b><span className="f12">得意　{t.good.join("・") || "なし"}</span><span className="sp f12">腕前 <b className="n" style={{ fontSize: 25 }}>{t.rank}</b></span>
          </Row>
        ))}
        {!full && shown.map((t, i) => <Chk key={t.id} on={t.id === chosen} x={454} y={170.5 + i * 53} />)}
        <Telop name={x.label} right={`${x.sex}　${x.coatName}`} under={`父 ${x.sire}`} im={face?.im} src={face?.src} />
        {list.length > 1 && <Wa x={400} y={312} r={34} d="tasu" onClick={next} label="次の馬" />}
        {full && uma.length > 3 && <Sub x={470} w={130} onClick={() => setPage(from + 3 >= uma.length ? 0 : Math.max(0, page) + 1)}>ほかの馬</Sub>}
        {!full && <Sub x={470} w={130} onClick={() => setPage(page + 1 >= Math.ceil(all.length / 3) ? -1 : page + 1)}>{page < 0 ? "ほかの調教師" : "次の3人"}</Sub>}
        {!full && <Red x={610} y={330} w={234} h={44} disabled={!ok} onClick={enter}>{x.named ? "この調教師にする" : "入厩させる"}</Red>}
      </>}
    </Screen>
  );
}
