// レースの結果。着順の表、払い戻し7種類、みんなの◎、審議・中止・返還の説明
import { BET_TYPES, settle, winningKeys } from "../../core/money";
import type { Bet, BetType } from "../../core/types";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { oddsNow, weekView } from "../miru";
import { Fuda, Gamen, Ita, Kami, Tile, Waku } from "../bu";
import { BET_LABEL } from "../bets";
import { GOING, frame, surfaceLabel, weekLabel } from "../format";
import { Chijimu } from "../Chijimu";
import { Mon } from "../Mon";
import "./kekka.css";

const time = (sec: number) => `${Math.floor(sec / 60)}:${(sec % 60).toFixed(1).padStart(4, "0")}`;
const COLOR: Record<BetType, string> = { win: "#34469a", place: "#a8322f", quinella: "#66457f", wide: "#1d6e6b", exacta: "#86571a", trio: "#2a6494", trifecta: "#9c4a12" };

export function KekkaRace({ world, index, onBack }: { world: World; index: number; onBack: () => void }) {
  const week = world.races[index]!, view = weekView(world)[index]!, res = week.result!, size = view.entries.length, od = oddsNow(world, week);
  const name = (i: number) => view.entries[i]!.horse.name;
  const gone = (i: number) => week.excluded.includes(i) || week.scratched.includes(i);
  const finished = res.order.filter(i => !gone(i) && res.status[i] === "ok"), stopped = res.order.filter(i => !gone(i) && res.status[i] !== "ok");
  const rows = [...finished, ...stopped, ...week.excluded, ...week.scratched];
  const settled = ownerAt(world).ledger!.bets.find(b => b.raceId === week.race.id)?.settled ?? [];
  // 払い戻しは 100枚を賭けたときの額
  const table = (Object.keys(BET_TYPES) as Bet["type"][]).map(type => [type, !od ? [] : winningKeys(type, res.place).map(k => {
    const horses = k.split("-").map(Number);
    return { horses, pay: settle([{ type, horses, amount: 100 }], res.place, od)[0]!.pay };
  })] as const);
  const honmei = world.owners.flatMap((o, no) => Object.entries(o.marks[week.race.id] ?? {}).filter(([, m]) => m === "◎").map(([n]) => ({ who: no === 0 ? "自分" : o.name, i: Number(n) })));

  const cause = (i: number) => res.events.some(e => e.i === i && e.type === "fib") ? "心臓の異常" : res.events.some(e => e.i === i && e.type === "bleed") ? "鼻出血" : res.status[i] === "fall" ? "落馬" : "競走中の異常";
  const notes: [string, string][] = [];
  const q = res.inquiry;
  if (q) notes.push(["審議", `${q.by + 1}番が${q.i + 1}番の進路を妨げ、${q.demoted ? `${res.place[q.by]}着に降着` : "着順のとおり確定"}`]);
  for (const i of stopped) notes.push(["中止", `${i + 1}番　${cause(i)}。騎手、馬とも命に別状なし`]);
  for (const i of week.excluded) notes.push(["除外", `${i + 1}番 ${name(i)}`]);
  for (const i of week.scratched) notes.push(["取消", `${i + 1}番 ${name(i)}`]);
  const back = settled.filter(s => s.refund);
  if (back.length) notes.push(["返還", `${[...new Set(back.flatMap(s => s.bet.horses.filter(gone)))].map(i => `${i + 1}番`).join("、")}を含む馬券　${back.reduce((a, s) => a + s.pay, 0)}枚（${back.map(s => BET_LABEL[s.bet.type]).join("・")}）`]);
  const chip = (i: number, s = 20) => <Waku waku={frame(i + 1, size)} n={i + 1} s={s} z={s > 20 ? 16 : 13} />;

  return (
    <Gamen bg="./gamen/bg_yoso.jpg">
      <Ita x={0} y={10} w={330} h={38} cut={14} style={{ paddingLeft: 44, gap: 12 }} onClick={onBack} label="今週の結果へ戻る"><i className="bk" /><b className="f20 t">レースの結果</b><span className="f12 g">{weekLabel(world.year, world.week)}</span></Ita>
      <Kami x={44} y={54} w={524} h={324}>
        <div className="kk-pl">
          <div style={{ display: "flex", alignItems: "center", gap: 9, height: 34, flex: "none", padding: "0 10px", whiteSpace: "nowrap" }}>
            <b className="f16">{week.race.name}</b><Fuda grade={week.race.grade} />
            <span className="kk-sum f12">{week.race.course}　{surfaceLabel(week.race.surface)}{week.race.distance}m　{GOING[week.going]}</span>
          </div>
          <div className="kk-th"><span>着</span><span>枠</span><span>印</span><span style={{ textAlign: "left" }}>馬名</span><span>騎手</span><span>タイム</span><span>着差</span><span>人気</span></div>
          <div className="kk-scroll">
            {rows.map(i => {
              const e = view.entries[i]!, ok = !gone(i) && res.status[i] === "ok", place = ok ? res.place[i]! : 0;
              return (
                <div key={i} className={`kk-tr${e.horse.mine || e.mark === "◎" ? " on" : ""}`}>
                  {place ? <b className={`kk-place n p${place < 4 ? place : 0}`}>{place}</b> : <span className="f12">{week.scratched.includes(i) ? "取消" : week.excluded.includes(i) ? "除外" : "中止"}</span>}
                  <span style={{ display: "flex", justifyContent: "center" }}>{chip(i, 25)}</span>
                  <span style={{ fontSize: e.mark === "○" ? 13.5 : 16, color: "#b8161e" }}>{e.mark}</span>
                  <span style={{ display: "flex", alignItems: "center", gap: 5, paddingRight: 2, textAlign: "left", fontSize: 13.5, fontWeight: e.horse.mine ? 700 : 500 }}><Chijimu>{e.horse.name}</Chijimu><Mon h={e.horse} s={20} /></span>
                  <span className="f12" style={{ overflow: "hidden" }}>{e.jockey ?? "－"}</span>
                  <b className="n" style={{ fontSize: 17 }}>{ok ? time(res.time[i]!) : ""}</b>
                  <span className="f12">{ok ? res.margin[i] : ""}</span>
                  <b className="n" style={{ fontSize: 18, color: e.odds && e.odds.pop < 4 ? "#b8161e" : undefined }}>{e.odds && !gone(i) ? e.odds.pop : ""}</b>
                </div>
              );
            })}
          </div>
          {notes.length > 0 && <div className="kk-note" style={{ maxHeight: 60, overflowY: "auto" }}>{notes.map(([k, t], i) => <div key={i}><b style={{ marginRight: 8 }}>{k}</b>{t}</div>)}</div>}
        </div>
      </Kami>
      <Kami x={580} y={54} w={220} h={324}>
        <div className="kk-pl">
          <div style={{ display: "flex", alignItems: "center", height: 27, flex: "none", padding: "0 10px" }}><b>払い戻し</b><span className="kk-sum f12 sp">100枚あたり</span></div>
          <div className="kk-scroll">
            {table.map(([type, lines]) => <div key={type} className="kk-pay">
              <Tile iro={COLOR[type]} style={{ width: 48, height: Math.max(1, lines.length) * 21.6, justifyContent: "center", fontSize: 12, color: "#fff", flex: "none" }}>{BET_LABEL[type]}</Tile>
              <div>{lines.map(l => <div key={l.horses.join("-")} className="line">{l.horses.map(i => <span key={i}>{chip(i)}</span>)}<b className="n sp" style={{ fontSize: 17 }}>{l.pay ? l.pay.toLocaleString("en-US") : "−"}</b></div>)}</div>
            </div>)}
            <div className="kk-pay" style={{ display: "block", padding: "6px 10px", fontSize: 12 }}>
              <span className="kk-sum">みんなの◎</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: "4px 14px", marginTop: 4 }}>
                {honmei.map(h => <span key={h.who} style={{ display: "flex", alignItems: "center", gap: 4 }}>{h.who}{chip(h.i)}{gone(h.i) || !res.place[h.i] ? "−" : `${res.place[h.i]}着`}</span>)}
                {!honmei.length && <span className="kk-sum">◎はなし</span>}
              </div>
            </div>
          </div>
        </div>
      </Kami>
    </Gamen>
  );
}
