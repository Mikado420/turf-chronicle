// 今週の結果。収支、全レースの3着まで、みんなの馬券。月の最後の週はひとこと感想を聞く
import { useState } from "react";
import { isLastWeek } from "../../game/game";
import { ownerAt } from "../../game/owner";
import type { Mood, World } from "../../game/types";
import { weekView } from "../miru";
import { Aka, Fuda, Gamen, Gin, Ita, Kami, Tile, Waku } from "../bu";
import { frame, weekLabel } from "../format";
import { dispatch } from "../store";
import { ownRuns } from "./Kekka";
import { Mon, nushiTachi } from "../Mon";
import { TeiMorau } from "../Teitetsu";
import "./kekka.css";

export const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toLocaleString("en-US")}`;
const minus = "#ffa99c";

export function Shukan({ world, onRace, onNext }: { world: World; onRace: (index: number) => void; onNext?: () => void }) {
  const [mood, setMood] = useState<Mood>();
  const views = weekView(world), me = ownerAt(world), ledger = me.ledger!, own = ownRuns(world), ask = isLastWeek(world);
  const total = ledger.after - ledger.before;
  const prizes = ledger.prize, settled = ledger.bets.flatMap(b => b.settled);
  const gross = prizes.reduce((a, p) => a + p.gross, 0), cut = prizes.reduce((a, p) => a + p.cut, 0), fee = prizes.reduce((a, p) => a + p.fee, 0);
  const bought = settled.reduce((a, s) => a + s.bet.amount, 0), back = settled.reduce((a, s) => a + s.pay, 0);
  const rows: [string, number][] = [["賞金", gross], ["騎手・調教師へ", -cut], ["預託料", -fee], ["馬券の購入", -bought], ["払い戻し", back]];
  const balance = (id: string) => ledger.bets.find(b => b.raceId === id)?.settled;
  const tickets = world.owners.map((o, i) => ({ name: i === 0 ? "自分" : o.name, n: (o.ledger?.bets ?? []).flatMap(b => b.settled).reduce((a, s) => a + s.pay - s.bet.amount, 0) }));
  const condition = world.condition.map(c => ({ name: world.horses[c.horseId]!.name, ...c }));
  return (
    <Gamen bg="./gamen/bg_yoso.jpg">
      <TeiMorau world={world} />
      <Ita x={0} y={12} w={330} h={36} cut={14} style={{ paddingLeft: 44, gap: 12 }}><b className="f20 t">今週の結果</b><span className="f12 g">{weekLabel(world.year, world.week)}</span></Ita>
      <Ita x={44} y={60} w={206} h={262} style={{ display: "block", padding: "8px 14px" }}>
        <div className="f12 g">今週の収支</div>
        <b className="gin n" style={{ display: "block", fontSize: 44, lineHeight: "52px" }}>{signed(total)}<span style={{ fontSize: 16 }}> 枚</span></b>
        {rows.filter(r => r[1] !== 0 || r[0] !== "預託料").map(([name, n]) => <div key={name} style={{ display: "flex", alignItems: "center", height: rows[2]![1] ? 29 : 34, borderTop: "1px solid rgba(255,255,255,.2)" }}>
          <span className="f12 g">{name}</span><b className="n sp" style={{ fontSize: 19, color: n < 0 ? minus : undefined }}>{signed(n)}</b></div>)}
        <div style={{ position: "absolute", left: 14, right: 14, bottom: 6, height: 36, display: "flex", alignItems: "center", borderTop: "1px solid rgba(255,255,255,.4)" }}>
          <span className="f12 g">手持ち</span><b className="n sp" style={{ fontSize: 26 }}>{ledger.after.toLocaleString("en-US")}</b><span className="f12" style={{ marginLeft: 3 }}>枚</span></div>
      </Ita>
      <Kami x={262} y={60} w={538} h={262}>
        <div className="kk-pl"><div className="kk-scroll">
          {views.map((v, i) => {
            const res = world.races[i]!.result!, bets = balance(v.race.id), n = bets?.reduce((a, s) => a + s.pay - s.bet.amount, 0);
            const run = own.find(r => r.index === i);
            const gone = (k: number) => world.races[i]!.scratched.includes(k) || world.races[i]!.excluded.includes(k), jun = (k: number) => (!gone(k) && res.status[k] === "ok" && res.place[k]) || 99;
            const top = res.order.filter(k => res.status[k] === "ok" && res.place[k] && res.place[k]! <= 3);
            return (
              <button type="button" key={v.race.id} className={`kk-row${run ? " on" : ""}`} onClick={() => onRace(i)}>
                <div className="kk-head"><b style={{ fontSize: 16 }}>{v.race.name}</b><Fuda grade={v.race.grade} />
                  {bets?.some(s => s.pay > 0 && !s.refund) && <Tile iro="#c8262e" style={{ height: 18, padding: "0 6px", fontSize: 12 }}>的中</Tile>}
                  {nushiTachi([...v.entries].sort((a, b) => jun(a.n - 1) - jun(b.n - 1))).map(e => <span key={e.n} className="kk-mon"><Mon h={e.horse} s={20} />{jun(e.n - 1) < 99 ? `${jun(e.n - 1)}着` : gone(e.n - 1) ? "取消" : "中止"}</span>)}
                  {n !== undefined && <b className="n sp" style={{ fontSize: 19, color: n < 0 ? "#23407f" : "#b8161e" }}>{signed(n)}</b>}
                  <span className={`kk-sum f12${n === undefined ? " sp" : ""}`}>›</span></div>
                <div className="kk-top3">{top.map(k => <span key={k}>{res.place[k]}着<Waku waku={frame(k + 1, v.entries.length)} n={k + 1} s={18} z={12} />{v.entries[k]!.horse.name}</span>)}</div>
              </button>
            );
          })}
          {condition.map(c => <div key={c.horseId} className="kk-row on">
            <div className="kk-head"><b style={{ fontSize: 16 }}>{c.race.name}</b><Fuda grade={c.race.grade} /></div>
            <div className="kk-top3"><span>{c.name}</span><span>{c.place ? `${c.place}着` : "中止"}</span></div>
          </div>)}
        </div></div>
      </Kami>
      {ask ? <>
        <Ita x={44} y={332} w={150} h={40} line={0} style={{ justifyContent: "center" }}><span className="f12">今月はどうだった？</span></Ita>
        {(["退屈", "ふつう", "面白い"] as const).map((m, i) => mood === m
          ? <Gin key={m} x={202 + i * 104} y={332} w={98} h={40} style={{ justifyContent: "center" }} onClick={() => setMood(undefined)}><b>{m}</b></Gin>
          : <Ita key={m} x={202 + i * 104} y={332} w={98} h={40} style={{ justifyContent: "center" }} onClick={() => setMood(m)}>{m}</Ita>)}
      </> : <Ita x={44} y={334} w={560} h={38} line={0} style={{ padding: "0 16px", gap: 16 }}>
        <span className="f12 g">今週の馬券</span>{tickets.map(t => <span key={t.name}>{t.name}<b className="n" style={{ fontSize: 19, marginLeft: 6, color: t.n < 0 ? minus : undefined }}>{signed(t.n)}</b></span>)}
      </Ita>}
      <Aka x={640} y={334} w={204} h={44} onClick={() => (onNext ? onNext() : dispatch({ type: "next", mood }))}>次の週へ</Aka>
    </Gamen>
  );
}
