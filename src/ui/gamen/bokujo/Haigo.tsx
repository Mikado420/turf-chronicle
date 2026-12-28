// 配合：母を選び、◎○△と札で父を選ぶ。札を押すと訳
import { useMemo, useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, nameOfHorse } from "../../../game/bokujo-gamen";
import { mareView } from "../../../game/bokujo-view";
import { haigoView, type HaigoView } from "../../../game/haigo";
import { foalBook, mares as famous, stallions, type Stallion } from "../../../game/hanshoku";
import { lookupOf } from "../../../game/kettou";
import { monthAt } from "../../../game/koyomi";
import { free, waiting } from "../../../game/owner";
import { Gin, Ita, Shashin, Tile } from "../../bu";
import { dispatch, useStore } from "../../store";
import { Red, Row, Sub } from "../aiba-bu";
import { Confirm, Mai, num, owner, Screen, type Ask, type BP } from "./parts";

const TABS = ["おすすめ", "名馬", "海外", "友達の馬"] as const;
const SCORE: Record<string, number> = { "◎": 3, "○": 2, "△": 1 };

export function Haigo({ world, go, dam: first }: BP & { dam?: string }) {
  const me = owner(world);
  useStore();
  const book = useMemo(() => foalBook(world), [world]), studs = useMemo(() => stallions(world, book), [world, book]);
  const rented = useMemo(() => famous(world, book), [world, book]);
  // 持っている牝馬のあとに、選んで来た名牝
  const dams = [...mareView(world).map(m => ({ id: m.id, name: m.name, sub: `${m.age}歳`, rent: 0 })), ...rented.filter(m => m.id === first).map(m => ({ id: m.id, name: m.name, sub: m.tag, rent: m.rent }))];
  const [at, setAt] = useState(() => Math.max(0, dams.findIndex(d => d.id === first)));
  const [tab, setTab] = useState(0), [sel, setSel] = useState(0), [page, setPage] = useState(0), [why, setWhy] = useState(""), [ask, setAsk] = useState<Ask | null>(null);
  const dam = dams[at % Math.max(1, dams.length)];

  const list = useMemo(() => {
    if (!dam) return [] as { s: Stallion; v: HaigoView }[];
    const pool = studs.filter(s => tab === 1 ? s.kind === "名馬" : tab === 2 ? s.kind === "海外" || s.kind === "日本" : tab === 3 ? s.kind === "愛馬" && s.ownerId !== me.id : true);
    const all = pool.map(s => ({ s, v: haigoView(world, s.id, dam.id, book, studs) })).filter((x): x is { s: Stallion; v: HaigoView } => !!x.v);
    return tab === 0 ? all.sort((a, b) => (SCORE[b.v.mark] ?? 0) - (SCORE[a.v.mark] ?? 0) || (a.s.fee - b.s.fee)) : all.sort((a, b) => b.s.fee - a.s.fee);
  }, [world, book, studs, dam?.id, tab, me.id]);
  const pages = Math.max(1, Math.ceil(list.length / 5)), from = (page % pages) * 5, shown = list.slice(from, from + 5);
  const x = shown[sel] ?? shown[0];
  const reset = () => { setSel(0); setPage(0); setWhy(""); };

  const planned = !!dam && (me.plans ?? []).some(p => p.dam === dam.id && p.year === world.year);
  const cost = x && dam ? (x.s.ownerId === me.id ? 0 : x.s.fee) + dam.rent : 0;
  const stop = !dam || !x ? "相手がいません" : monthAt(world.week) !== CONFIG.bokujo.breedMonth ? `種付けは${CONFIG.bokujo.breedMonth}月です`
    : planned ? "その牝馬はもう決まっています" : waiting(me) >= CONFIG.bokujo.colts ? "これ以上は待たせられません" : free(me) < cost ? "メダルが足りません" : "";
  const look = lookupOf(world), d = dam && look(dam.id);
  const sire = nameOfHorse(world, d?.sireId), bms = nameOfHorse(world, d?.damId ? look(d.damId)?.sireId : undefined);
  const cross = x?.v.cross && `${x.v.cross.name}のクロス ${x.v.cross.at}${x.v.cross.said ? `（${x.v.cross.said}）` : ""}`;
  return (
    <Screen bg="./gamen/bgb_boku.jpg" kurai title="配合" titleW={168} onBack={() => go("top")} medals={me.medals}>
      {TABS.map((t, i) => tab === i
        ? <Gin key={t} x={300 + i * 76} y={62} w={70} h={30} className="asub f12">{t}</Gin>
        : <Ita key={t} x={300 + i * 76} y={62} w={70} h={30} line={0.8} className="asub f12" onClick={() => { setTab(i); reset(); }}>{t}</Ita>)}
      <Sub x={730} y={62} w={70} h={30} disabled={pages < 2} onClick={() => { setPage((page + 1) % pages); setSel(0); setWhy(""); }}>次の5頭</Sub>
      <Ita x={44} y={62} w={236} h={312} line={0} />
      {dam && <Shashin x={52} y={70} w={220} h={128} keiro={coatOf(world, dam.id)} />}
      <Ita x={52} y={202} w={220} h={62} line={0} className="kmid">
        <span><span className="f12 g">母　</span><b className="f20">{dam?.name ?? "いません"}</b></span>
        {dam && <span className="f12">{dam.sub}　父 {sire || "不明"}　母父 {bms || "不明"}</span>}
      </Ita>
      <Sub x={52} y={268} w={220} h={36} disabled={dams.length < 2} onClick={() => { setAt(at + 1); reset(); }}>母を替える</Sub>
      {shown.map((c, i) => {
        const on = c.s.id === x?.s.id, y = 102 + i * 36;
        return (
          <Row key={c.s.id} on={on} x={300} y={y} w={500} h={31} className="kline" onClick={() => { setSel(i); setWhy(""); }}>
            <b style={{ width: 28, fontSize: c.v.mark === "○" ? 12 : 17, color: on ? "#b8161e" : "#ffd9a0" }}>{c.v.mark}</b><b style={{ width: 170 }}>{c.s.name}</b>
            <span className="sp"><Mai n={c.s.fee} /></span>
          </Row>
        );
      })}
      {shown.map((c, i) => c.v.fuda.slice(0, 2).map((f, k) => <Tile key={c.s.id + f} x={524 + k * 98} y={108 + i * 36} w={94} h={19} iro={c.s.id === x?.s.id ? "#1d232b" : "#38424e"} onClick={() => { setSel(i); setWhy(f); }}>{f}</Tile>))}
      <Ita x={300} y={286} w={500} h={44} line={0} className="kmid">
        {x && <>
          {why ? <><b>{why}</b><span className="f12 g">{[...x.v.notes, x.v.say].filter(Boolean).join("　")}</span></> : <>{cross && <span className="f12 g">{cross}</span>}<b>{x.v.say}</b></>}
        </>}
      </Ita>
      <Ita x={44} y={310} w={236} h={64} line={0} className="kmid"><span className="f12 g">{stop || "1頭につき1年に1回"}</span></Ita>
      {x && dam && <Red x={520} y={336} w={324} h={42} disabled={!!stop} onClick={() => setAsk({ text: <><b>{dam.name}に{x.s.name}を種付けする</b><span className="f12 g">{num(cost)}枚{dam.rent ? "（借り賃こみ。重なったら抽選）" : ""}</span></>, ok: "種付けする",
        run: () => dispatch({ type: "breed", sire: x.s.id, dam: dam.id }) })}>{planned ? "配合を決めました" : `この配合にする　${num(cost)}枚`}</Red>}
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Screen>
  );
}
