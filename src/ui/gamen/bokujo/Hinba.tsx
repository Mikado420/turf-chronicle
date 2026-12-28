// 繁殖牝馬：持っている・牧場で買う・名牝を借りる
import { useMemo, useState } from "react";
import { CONFIG } from "../../../config";
import { coatOf, nameOfHorse } from "../../../game/bokujo-gamen";
import { mareView, ranchMareView } from "../../../game/bokujo-view";
import { foalBook, mares as famous, type Mare } from "../../../game/hanshoku";
import { monthAt } from "../../../game/koyomi";
import { lookupOf } from "../../../game/kettou";
import { free } from "../../../game/owner";
import { mareCount } from "../../../game/seisan";
import type { World } from "../../../game/types";
import { Gin, Ita, Shashin, Tile } from "../../bu";
import { dispatch, useStore } from "../../store";
import { Red, Row, Sub } from "../aiba-bu";
import { Confirm, Mai, num, owner, Screen, type Ask, type BP } from "./parts";

const TABS = [["hinba", "持っている"], ["ranch", "牧場で買う"], ["meihin", "名牝を借りる"]] as const;
type Tab = (typeof TABS)[number][0];

/** 父と母父の名前 */
const blood = (world: World, id: string): { sire: string; bms: string } => {
  const look = lookupOf(world), x = look(id);
  return { sire: nameOfHorse(world, x?.sireId), bms: nameOfHorse(world, x?.damId ? look(x.damId)?.sireId : undefined) };
};

export function Hinba({ world, left, go, tab }: BP & { tab: Tab }) {
  const me = owner(world);
  useStore();
  const [sel, setSel] = useState(0), [ask, setAsk] = useState<Ask | null>(null);
  const pick = (v: Tab) => { setSel(0); go(v); };
  const full = mareCount(me) <= me.mares.length;
  return (
    <Screen bg="./gamen/bgb_boku.jpg" kurai title="繁殖牝馬" titleW={206} onBack={() => go("top")} medals={me.medals} left={left}>
      {TABS.map(([v, label], i) => tab === v
        ? <Gin key={v} x={218 + i * 104} y={17} w={98} h={30} className="asub">{label}</Gin>
        : <Ita key={v} x={218 + i * 104} y={17} w={98} h={30} line={0.8} className="asub" onClick={() => pick(v)}>{label}</Ita>)}
      {tab === "hinba" && <Own world={world} sel={sel} setSel={setSel} setAsk={setAsk} go={go} />}
      {tab === "ranch" && <Ranch world={world} sel={sel} setSel={setSel} full={full} />}
      {tab === "meihin" && <Meihin world={world} sel={sel} setSel={setSel} go={go} />}
      {ask && <Confirm ask={ask} onClose={() => setAsk(null)} />}
    </Screen>
  );
}

interface Body { world: World; sel: number; setSel: (n: number) => void }

function Own({ world, sel, setSel, setAsk, go }: Body & { setAsk: (a: Ask) => void; go: BP["go"] }) {
  const me = owner(world), list = mareView(world), book = useMemo(() => foalBook(world), [world]);
  const x = list[sel] ?? list[0], max = mareCount(me);
  const planned = (id: string) => (me.plans ?? []).find(p => p.dam === id && p.year === world.year);
  const note = (id: string) => planned(id) ? "今年は配合を決めた" : (me.plans ?? []).some(p => p.dam === id) ? "今年受胎" : monthAt(world.week) <= CONFIG.bokujo.breedMonth ? "配合がまだ" : "今年は空胎";
  const record = (id: string) => { const h = world.horses[id]!; return h.records.length ? `${h.records.filter(r => r.status !== "scratch" && r.status !== "exclude").length}戦${h.records.filter(r => r.place === 1).length}勝` : "出走なし"; };
  const kids = x ? book.of(x.id) : [];
  const shown = list.slice(0, 6);
  return (
    <>
      {Array.from({ length: Math.min(6, Math.max(max, shown.length)) }, (_, i) => {
        const m = shown[i], px = 44 + (i % 3) * 256, py = 62 + Math.floor(i / 3) * 128;
        if (!m) return <Ita key={i} x={px} y={py} w={244} h={116} className="asub g">{i < max ? "空き" : ""}</Ita>;
        return (
          <Row key={m.id} on={m.id === x?.id} x={px} y={py} w={244} h={116} className="kcard" onClick={() => setSel(i)}>
            <b>{m.name}</b><span className="f12">{m.age}歳　{record(m.id)}</span>
            <span className={`f12${note(m.id) === "配合がまだ" ? " hi" : ""}`}>{note(m.id)}</span><span className="f12">父 {blood(world, m.id).sire || "不明"}</span>
          </Row>
        );
      })}
      {shown.map((m, i) => <Shashin key={m.id} x={51 + (i % 3) * 256} y={69 + Math.floor(i / 3) * 128} w={96} h={102} keiro={coatOf(world, m.id)} />)}
      {!x && <Ita x={44} y={322} w={512} h={52} line={0} className="kblock">繁殖牝馬はいません</Ita>}
      {x && <Ita x={44} y={322} w={512} h={52} line={0} className="kblock">
        <span className="f12">{x.name}　父 {blood(world, x.id).sire || "不明"}　母父 {blood(world, x.id).bms || "不明"}</span>
        <span className="f12 g">産んだ子　{kids.length}頭　{!kids.length ? "" : kids.some(k => k.g > 0) ? `重賞馬 ${kids.filter(k => k.g > 0).length}頭` : "重賞はまだ"}</span>
      </Ita>}
      {x && <Sub x={574} y={328} w={96} h={42} onClick={() => go("haigo", x.id)}>配合</Sub>}
      {x && <Sub x={678} y={328} w={122} h={42} disabled={!!planned(x.id)} onClick={() => setAsk({ text: <b>{x.name}を{num(x.sell)}枚で売る</b>, ok: "売る",
        run: () => { dispatch({ type: "sellMare", id: x.id }); setSel(0); } })}>{num(x.sell)}枚で売る</Sub>}
    </>
  );
}

function Ranch({ world, sel, setSel, full }: Body & { full: boolean }) {
  const me = owner(world), list = ranchMareView(world), x = list[sel] ?? list[0];
  const why = !x ? "" : full ? "繁殖厩舎に空きがありません" : free(me) < x.price ? "メダルが足りません" : "";
  return (
    <>
      {list.slice(0, 12).map((m, i) => (
        <Row key={m.id} on={m.id === x?.id} x={44 + (i % 2) * 382} y={58 + Math.floor(i / 2) * 43} w={374} h={38} className="kline" onClick={() => setSel(i)}>
          <b style={{ width: 118 }}>{m.name}</b><span className="f12" style={{ width: 36 }}>{m.age}歳</span>
          <span style={{ fontSize: 11.5, lineHeight: "14px" }}>父 {blood(world, m.id).sire || "不明"}<br />母父 {m.bms || "不明"}</span><span className="sp"><Mai n={m.price} /></span>
        </Row>
      ))}
      {!x && <Ita x={44} y={58} w={756} h={38} className="asub">今は売っている牝馬がいません</Ita>}
      {x && <Ita x={44} y={326} w={512} h={44} line={0} className="kblock"><span>{x.name}　{x.age}歳</span>{why && <span className="f12 g">{why}</span>}</Ita>}
      {x && <Red x={574} y={326} w={270} h={46} disabled={!!why} onClick={() => { dispatch({ type: "buyMare", id: x.id }); setSel(0); }}>{num(x.price)}枚で買う</Red>}
    </>
  );
}

const best = (m: Mare): boolean => m.tag === "名牝";

function Meihin({ world, sel, setSel, go }: Body & { go: BP["go"] }) {
  const all = useMemo(() => famous(world, foalBook(world)), [world]);
  const [top, setTop] = useState(0), [order, setOrder] = useState<"price" | "best" | "rest">("price");
  const list = (order === "price" ? [...all].sort((a, b) => b.rent - a.rent) : all.filter(m => best(m) === (order === "best")));
  const page = Math.min(top, Math.max(0, Math.ceil(list.length / 5) - 1));
  const shown = list.slice(page * 5, page * 5 + 5), x = shown.find((_, i) => i === sel) ?? shown[0];
  const orders = [["price", "値段の高い順"], ["best", "名牝"], ["rest", "名馬の牝馬"]] as const;
  const detail = (m: Mare) => m.g1.length ? `子のGⅠ馬 ${m.g1.length}頭　${m.g1.slice(0, 2).join("、")}` : "自分の成績で選ばれた牝馬";
  return (
    <>
      {orders.map(([v, label], i) => order === v
        ? <Gin key={v} x={44 + i * 104} y={60} w={98} h={27} className="asub f12">{label}</Gin>
        : <Ita key={v} x={44 + i * 104} y={60} w={98} h={27} line={0.8} className="asub f12" onClick={() => { setOrder(v); setTop(0); setSel(0); }}>{label}</Ita>)}
      <Ita x={430} y={60} w={370} h={27} line={0} className="asub f12">1年に1人だけ借りられる。重なったら抽選</Ita>
      {shown.map((m, i) => (
        <Row key={m.id} on={m.id === x?.id} x={44} y={96 + i * 45} w={756} h={39} className="kline" onClick={() => setSel(i)}>
          <span style={{ width: 62 }} /><b style={{ width: 162 }}>{m.name}</b><span className="f12">{detail(m)}</span><span className="sp"><Mai n={m.rent} s={22} /></span>
        </Row>
      ))}
      {shown.map((m, i) => <Tile key={m.id} x={56} y={105 + i * 45} w={52} h={20} iro={best(m) ? "#7d5312" : "#2f4660"}>{m.tag}</Tile>)}
      {x && <Ita x={44} y={328} w={412} h={42} line={0} className="kblock"><span className="f12">{x.name}　父 {blood(world, x.id).sire || "不明"}　母父 {blood(world, x.id).bms || "不明"}</span></Ita>}
      <Sub x={464} y={328} w={66} h={42} disabled={list.length <= 5} onClick={() => { setTop((page + 1) % Math.ceil(list.length / 5)); setSel(0); }}>次へ</Sub>
      {x && <Red x={540} y={326} w={304} h={46} onClick={() => go("haigo", x.id)}>{num(x.rent)}枚で配合を組む</Red>}
    </>
  );
}
