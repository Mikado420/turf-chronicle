// 騎手。主戦とすすめの3人と、全員から探す形
import { useState } from "react";
import { riderGoods, riders, searchRiders, type Rider } from "../../game/aiba-view";
import { Ita, Tile } from "../bu";
import { dispatch } from "../store";
import { nextOf, type Ctx } from "./Aiba";
import { Chk, Head, Note, Red, Row, Sub } from "./aiba-bu";

/** 腕前と、この馬に合う項目の2つ */
const Power = ({ r }: { r: Rider }) => (
  <span className="apow"><span className="f12">腕前</span><span className="n f26">{r.arm}</span><span className="f12">{r.item}</span><span className="n f26">{r.rank}</span></span>
);
const about = (r: Rider): string => [r.main ? "主戦" : "すすめ", r.rides ? `コンビ${r.rides}戦` : "", r.good.length ? `得意 ${r.good.slice(0, 2).join("・")}` : ""].filter(Boolean).join("　");

export function Kishu({ world, horse, draft, go }: Ctx) {
  const next = nextOf(world, horse.id, draft), list = riders(world, horse.id, next?.race.id);
  const [picked, setPicked] = useState(list?.rows.find(r => r.main)?.id ?? list?.rows[0]?.id);
  const send = () => { if (picked) dispatch({ type: "jockey", horseId: horse.id, jockeyId: picked }); go("home"); };
  return (
    <>
      <Head t="騎手" s={list?.race} onClose={() => go("home")} />
      {list?.rows.map((r, i) => (
        <Row key={r.id} on={r.id === picked} x={470} y={94 + i * 56} w={330} h={48} className="arider" onClick={() => setPicked(r.id)}>
          <span className="acol"><b className="f16">{r.name}</b><span className="f12">{about(r)}</span></span><Power r={r} />
        </Row>
      ))}
      {list?.rows.map((r, i) => <Chk key={r.id} on={r.id === picked} x={454} y={102 + i * 56} />)}
      {!!list?.busy.length && (
        <Ita x={470} y={266} w={330} h={54} line={0} className="abusy">
          {list.busy.slice(0, 2).map(b => <span key={b.name} className="f12">ほかの馬に乗る　{b.name}（{b.horse}）</span>)}
        </Ita>
      )}
      <Sub x={470} w={150} onClick={() => go("sagasu")}><span className="f13 t">ほかの騎手を探す</span></Sub>
      <Red x={630} w={214} onClick={send} disabled={!picked}>決める</Red>
    </>
  );
}

const PER = 4;
export function Sagasu({ world, horse, draft, go }: Ctx) {
  const next = nextOf(world, horse.id, draft);
  const [name, setName] = useState(""), [good, setGood] = useState(""), [choosing, setChoosing] = useState(false);
  const [page, setPage] = useState(0), [picked, setPicked] = useState<string>();
  const all = searchRiders(world, horse.id, next?.race.id, name, good), pages = Math.max(1, Math.ceil(all.length / PER)), at = Math.min(page, pages - 1);
  const rows = all.slice(at * PER, at * PER + PER), ok = all.some(r => r.id === picked && !r.busy);
  return (
    <>
      <Head t="騎手を探す" s={`${all.length}人`} onClose={() => go("kishu")} />
      <Tile iro="#e9edf0" x={470} y={92} w={230} h={40} className="ainput">
        <input aria-label="騎手の名前" placeholder="名前で探す" value={name} onChange={e => { setName(e.target.value); setPage(0); }} />
      </Tile>
      <Row on={choosing} x={708} y={92} w={136} h={40} className="asub" onClick={() => setChoosing(!choosing)}><span className="f13">得意　{good || "すべて"}</span></Row>
      {choosing ? ["", ...riderGoods(world)].slice(0, 16).map((g, i) => (
        <Row key={g || "all"} on={g === good} x={470 + (i % 4) * 94} y={140 + Math.floor(i / 4) * 46} w={90} h={40} className="asub" onClick={() => { setGood(g); setChoosing(false); setPage(0); }}><span className="f13">{g || "すべて"}</span></Row>
      )) : rows.map((r, i) => (
        <Row key={r.id} on={r.id === picked} x={470} y={138 + i * 46} w={374} h={40} className="arider" onClick={() => setPicked(r.id)} disabled={!!r.busy}>
          <span className="acol"><b className="f13">{r.name}</b><span className="f12">{r.busy ? `${r.busy}に乗る` : about(r)}</span></span><Power r={r} />
        </Row>
      ))}
      {!choosing && !rows.length && <Note y={138}><span className="f12">見つかりません</span></Note>}
      <Sub x={470} w={66} onClick={() => setPage(at - 1)} disabled={!at}><span className="f13 t">前へ</span></Sub>
      <Sub x={544} w={66} onClick={() => setPage(at + 1)} disabled={at >= pages - 1}><span className="f13 t">次へ</span></Sub>
      <Red x={620} w={224} onClick={() => { dispatch({ type: "jockey", horseId: horse.id, jockeyId: picked! }); go("home"); }} disabled={!ok}>決める</Red>
    </>
  );
}
