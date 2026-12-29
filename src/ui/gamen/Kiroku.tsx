// 記録の画面：重賞制覇・殿堂（表彰と予想の成績は KirokuHyo.tsx）
import { useState } from "react";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { faceOf, Gamen, Ita, Kin, Wa } from "../bu";
import { motoOf } from "../kage";
import { dendoCoat, dendoList, dendoView, seiha } from "../miru";
import { Hyosho, Seiseki } from "./KirokuHyo";

export type KirokuTab = "seiha" | "dendo" | "hyosho" | "seiseki";
const TABS: [KirokuTab, string][] = [["seiha", "重賞制覇"], ["dendo", "殿堂"], ["hyosho", "表彰"], ["seiseki", "予想の成績"]];
const SEXJ = { male: "牡", female: "牝", gelding: "セ" } as const;

/** 横に並べる切り替え。選んでいるものは金 */
export function Seg({ items, on, x, y, w, h = 30, onPick, oto }: { items: [string, string][]; on: string; x: number; y: number; w: number; h?: number; onPick: (id: string) => void; oto?: "none" }) {
  return <>{items.map(([id, name], i) => {
    const p = { x: x + i * (w + 6), y, w, h, oto: oto ?? "mekuru" as const, onClick: () => onPick(id), style: { fontSize: 13, fontWeight: 700, justifyContent: "center", padding: 0 } };
    return id === on ? <Kin key={id} thin {...p}>{name}</Kin> : <Ita key={id} {...p}>{name}</Ita>;
  })}</>;
}

function Seiha({ world }: { world: World }) {
  const [level, setLevel] = useState<1 | 2 | 3>(1), [who, setWho] = useState(0);
  const races = seiha(world, ownerAt(world, who).id, level), won = races.filter(r => r.horse).length;
  // GⅠは7列で1画面。GⅡ・GⅢは数が多いので、列を増やして詰める
  const cols = races.length > 56 ? 10 : 7, step = 760 / cols, rows = Math.ceil(races.length / cols), tall = Math.min(47, 282 / rows);
  return <>
    <Ita x={664} y={14} w={180} h={36} style={{ padding: "0 12px", justifyContent: "center" }}>
      <span className="f12">勝った{["GⅠ", "GⅡ", "GⅢ"][level - 1]}</span><b className="n kin" style={{ fontSize: 30, margin: "0 6px" }}>{won}</b><span className="f12">/ {races.length}</span>
    </Ita>
    <Seg items={[["1", "GⅠ"], ["2", "GⅡ"], ["3", "GⅢ"]]} on={String(level)} x={44} y={60} w={56} h={26} onPick={v => setLevel(Number(v) as 1 | 2 | 3)} />
    {world.owners.length > 1 && !motoOf(world) && <Seg items={world.owners.map((o, i) => [String(i), i ? o.name : "自分"])} on={String(who)} x={800 - world.owners.length * 78} y={60} w={72} h={26} onPick={v => setWho(Number(v))} />}
    {races.map((r, i) => {
      const x = 44 + (i % cols) * step, y = 95 + Math.floor(i / cols) * tall, w = step - 5, h = tall - 6;
      const small = r.name.length * 12 > w - 4, two = small && level === 1; // GⅠは長い名前を2行にする。GⅡ・GⅢは高さがないので字を詰める
      const name = <span style={two ? { fontSize: 12, lineHeight: 1.05, textAlign: "center", wordBreak: "break-all", padding: "0 2px" } : { fontSize: small ? Math.max(8, (w - 4) / r.name.length) : 12, whiteSpace: "nowrap", lineHeight: 1.2 }}>{r.name}</span>;
      const style = { flexDirection: "column" as const, justifyContent: "center", alignItems: "center", padding: 0, overflow: "hidden" };
      return r.horse
        ? <Kin key={r.name} thin x={x + 1} y={y + 1} w={w - 2} h={h - 2} style={style}>{name}<b style={{ fontSize: Math.min(11.5, (w - 4) / r.horse.length), whiteSpace: "nowrap", lineHeight: 1.2 }}>{r.horse}</b></Kin>
        : <Ita key={r.name} x={x} y={y} w={w} h={h} cut={6} style={{ ...style, color: "#c3cad1" }}>{name}</Ita>;
    })}
  </>;
}

function Dendo({ world }: { world: World }) {
  const me = ownerAt(world), list = dendoList(world, me.id), [at, setAt] = useState(0);
  const horse = list[Math.min(at, list.length - 1)];
  if (!horse) return <Ita x={220} y={170} w={404} h={60} style={{ justifyContent: "center" }}>GⅠを2勝した馬が、ここに入ります</Ita>;
  const v = dendoView(world, horse), face = faceOf(dendoCoat(world, horse));
  // 輪は6頭ずつ
  const page = Math.floor(at / 6), pages = Math.ceil(list.length / 6);
  return <>
    <Ita x={44} y={62} w={380} h={52} style={{ padding: "0 18px" }}>
      <b className="t" style={{ fontSize: 24 }}>{v.name}</b><span className="f12 g sp">{v.from}〜{v.to}年　{SEXJ[v.sex]}</span>
    </Ita>
    <Wa x={66} y={126} r={120} im={face.im} src={face.src} m="kin" />
    <Ita x={204} y={130} w={220} h={110} style={{ display: "block", padding: "8px 16px" }}>
      {([["戦", v.starts], ["勝", v.wins], ["GⅠ勝", v.g1], ["賞金（枚）", horse.earnings]] as const).map(([k, n]) =>
        <div key={k} style={{ display: "flex", justifyContent: "space-between", lineHeight: "23px" }}><span className="f12 g">{k}</span><b className="n" style={{ fontSize: 18 }}>{n.toLocaleString()}</b></div>)}
    </Ita>
    {horse.title && <Ita x={204} y={252} w={220} h={46} m="kin" style={{ justifyContent: "center", padding: "0 8px" }}><b className="f16 t">{horse.title}</b></Ita>}
    <Ita x={44} y={326} w={380} h={40} style={{ padding: "0 18px" }}>
      <span className="f12 g">子ども</span><span className="sp">{v.foals}頭　うち重賞馬 {v.stakesFoals}頭</span>
    </Ita>
    <Ita x={440} y={62} w={404} h={252} style={{ display: "block", padding: "8px 16px", overflow: "auto" }}>
      <div className="f12 g">勝ったGⅠ</div>
      {v.races.map(r => <div key={r.name} style={{ display: "flex", justifyContent: "space-between", lineHeight: "30px", borderTop: "1px solid rgba(255,255,255,.2)" }}>
        <b>{r.name}</b><span className="n">{r.years.join("・")}年</span></div>)}
    </Ita>
    {pages > 1 && <Ita x={490} y={330} w={72} h={34} style={{ justifyContent: "center", padding: 0 }} onClick={() => setAt(((page + 1) % pages) * 6)}>次の6頭</Ita>}
    {list.slice(page * 6, page * 6 + 6).map((h, i) => {
      const f = faceOf(dendoCoat(world, h));
      return <Wa key={h.id} x={576 + i * 44} y={326} r={40} im={f.im} src={f.src} m={h.id === horse.id ? "aka" : undefined} label={h.name} onClick={() => setAt(page * 6 + i)} />;
    })}
  </>;
}

export function Kiroku({ world, tab: first = "seiha", onBack }: { world: World; tab?: KirokuTab; onBack: () => void }) {
  const [tab, setTab] = useState<KirokuTab>(first);
  return (
    <Gamen bg={`./gamen/${tab === "dendo" ? "bg_kekka" : tab === "hyosho" ? "bg_hyosho" : "bgb_kekka"}.jpg`} title="記録" titleW={156} onBack={onBack}>
      <Seg items={TABS} on={tab} x={170} y={17} w={86} onPick={t => setTab(t as KirokuTab)} />
      {tab === "seiha" ? <Seiha world={world} /> : tab === "dendo" ? <Dendo world={world} /> : tab === "hyosho" ? <Hyosho world={world} /> : <Seiseki world={world} />}
    </Gamen>
  );
}
