// 予想の画面（出馬表・買い目・組み合わせ）。取消の知らせもここで持つ
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { betLimit } from "../../core/money";
import type { Bet, RunRecord } from "../../core/types";
import { ownerAt } from "../../game/owner";
import type { Mark, World } from "../../game/types";
import { oddsNow, weekView } from "../miru";
import { markMenu, sum } from "../bets";
import { Gamen, Nokori, kakuText } from "../bu";
import { GOING, directionLabel, surfaceLabel } from "../format";
import { useOshi } from "../oshi";
import { useTakasa } from "../takasa";
import type { Page } from "./Aiba";
import { dispatch } from "../store";
import { Ji, YosoHyou } from "./YosoHyou";
import { YosoKekka } from "./YosoKekka";
import { YosoKumi } from "./YosoKumi";
import { Kaime, Seiseki, Torikeshi } from "./YosoMigi";
import "./yoso.css";

const W = 844, BAR = 44, HIDARI = 389; // 画面の幅、上の帯の高さ、左の表の幅
export interface ForecastStart { view?: "yoso" | "kaime" | "kumi"; race?: number; detail?: number; left?: number; page?: Page; news?: boolean; tomo?: boolean; kiroku?: import("./Kiroku").KirokuTab }

export function Yoso({ world, left, start = {}, onBack }: { world: World; left: number; start?: ForecastStart; onBack: () => void }) {
  const views = useMemo(() => weekView(world), [world]);
  const [tab, setTab] = useState(start.race ?? Math.max(0, views.length - 1));
  const [screen, setScreen] = useState(start.view ?? "yoso");
  const [picked, setPicked] = useState<number | undefined>(start.detail);
  const [onlyMarked, setOnly] = useState(false), [ninki, setNinki] = useState(false), [wide, setWide] = useState(false), [kyori, setKyori] = useState(true); // 印の馬だけ・人気の順・成績表を広げる・近い距離の目印
  const [run, setRun] = useState<{ n: number; r: RunRecord } | null>(null); // 結果を見ているレースと、そのとき見ていた馬
  const { tall, l, r } = useTakasa();
  const [amount, setAmount] = useState(300);
  const [returned, setReturned] = useState<Record<string, Bet[]>>({});
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  // 画面が切り替わった直後は、続けて押した指を受けない（同じ場所に別のボタンが出るため）
  const wall = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const e = wall.current;
    if (!e) return;
    e.style.display = "block";
    const id = setTimeout(() => { e.style.display = "none"; }, 250);
    return () => clearTimeout(id);
  }, [screen === "kumi"]);
  const me = ownerAt(world);
  const view = views[tab], week = world.races[tab];
  const told = (i: number) => world.races[i]!.scratched.length > 0 && (left === Infinity || left <= world.races[i]!.scratchAt); // 期限なしのとき、届いた取消はサーバーが知らせた物
  const toldKey = world.races.map((_, i) => +told(i)).join("");

  // 知らせた取消は、買い目から外して枚数を戻す
  useEffect(() => {
    world.races.forEach((w, i) => {
      if (!told(i)) return;
      const bets = me.bets[w.race.id] ?? [], back = bets.filter(b => b.horses.some(h => w.scratched.includes(h)));
      if (!back.length) return;
      setReturned(r => ({ ...r, [w.race.id]: [...(r[w.race.id] ?? []), ...back] }));
      dispatch({ type: "bet", raceId: w.race.id, bets: bets.filter(b => !back.includes(b)) });
    });
  }, [toldKey, me.bets]);

  const race = view?.race;
  const bar = (
    <div className="y-bar" style={{ paddingLeft: l + 4, paddingRight: r + 12 }}>
      <button type="button" className="y-back" data-oto="modoru" aria-label="戻る" onClick={screen === "kumi" ? () => setScreen("kaime") : run ? () => setRun(null) : wide ? () => setWide(false) : onBack}>‹</button>
      <div className="y-tabs">
        {views.map((v, i) => <button type="button" key={v.race.id} ref={e => { if (i === tab) e?.scrollIntoView({ block: "nearest", inline: "nearest" }); }} className={i === tab ? "on" : ""} aria-pressed={i === tab} onClick={() => { setTab(i); setPicked(undefined); setRun(null); }}>{v.race.name}<small>{kakuText(v.race.grade)}</small></button>)}
      </div>
      {race && <span className="y-joken">{race.course}　<i className={race.surface}>{surfaceLabel(race.surface)}</i>{race.distance}m（{directionLabel(race.direction)}）　{view.entries.length}頭　{GOING[view.going]}</span>}
      {left < Infinity && <span className="y-time"><Nokori left={left} /></span>}
    </div>
  );
  if (!view || !week) {
    return (
      <Gamen bg="./gamen/bg_yoso.jpg" kurai full>
        {bar}
        <div className="y-kami" style={{ left: 212, top: tall / 2 - 80, width: 420, height: 160 }}><p className="y-none">今週の重賞はありません</p><div className="y-foot"><button type="button" className="aka" onClick={onBack}>戻る</button></div></div>
      </Gamen>
    );
  }

  const notice = told(tab);
  const table = notice && week.oddsAfterScratch ? oddsNow(world, week) : view.table;
  const entries = view.entries.map((e, i) => {
    // 取消は知らせてから、除外は締め切りの後で出す
    const out = notice && week.scratched.includes(i);
    return { ...e, out, ...(table && { odds: { win: table.win[i]!, place: table.place[i]!, pop: table.pop[i]! } }) };
  });
  const id = view.race.id, marks = me.marks[id] ?? {}, bets = me.bets[id] ?? [];
  const limit = betLimit(me.medals) - sum(Object.entries(me.bets).filter(([k]) => k !== id).flatMap(([, v]) => v));
  const setBets = (next: Bet[]) => dispatch({ type: "bet", raceId: id, bets: next });

  if (screen === "kumi") {
    return (
      <Gamen bg="./gamen/bg_yoso.jpg" kurai full>
        {bar}
        <div ref={wall} className="y-kabe" />
        <div className="y-naka" style={{ left: l, right: r }}><YosoKumi key={id} raceId={id} table={table} entries={entries} marks={marks} bets={bets} medals={me.medals} limit={limit} amount={amount} onAmount={setAmount} onAdd={next => { setBets(next); setScreen("kaime"); }} /></div>
      </Gamen>
    );
  }

  // 並びは馬番の順か人気の順。何も選んでいなければ、◎の馬、いなければ1番人気
  const marked = entries.filter(e => e.mark), only = onlyMarked && marked.length > 0;
  const rows = [...(only ? marked : entries)].sort((a, b) => (ninki ? (a.odds?.pop ?? 99) - (b.odds?.pop ?? 99) : 0) || a.n - b.n);
  const honmei = entries.findIndex((_, i) => marks[i] === "◎"), top = entries.findIndex(e => e.odds?.pop === 1);
  const shown = entries[picked ?? (honmei >= 0 ? honmei : Math.max(0, top))]!, at = rows.findIndex(e => e.n === shown.n);
  const scratch = notice && !seen[id] && week.scratched.length > 0, seiseki = !scratch && screen !== "kaime", hiroi = W - l - r - HIDARI >= 440, big = wide && seiseki;
  const mark = (n: number, m: Mark) => {
    const from = markMenu(marks, n).find(x => x.mark === m)?.from;
    if (from !== undefined) dispatch({ type: "mark", raceId: id, n: from, mark: "" }); // ◎○▲は1頭だけなので、前の馬から移す
    dispatch({ type: "mark", raceId: id, n, mark: m });
  };
  const near = (x: RunRecord) => x.surface === view.race.surface && Math.abs(x.distance - view.race.distance) <= 200;
  const step = (d: number) => setPicked(rows[(Math.max(0, at) + d + rows.length) % rows.length]!.n - 1);
  const kaime = <button type="button" className="aka" onClick={() => { setRun(null); setScreen("kaime"); }}>買い目を選ぶ<i /></button>;
  return (
    <Gamen bg="./gamen/bg_yoso.jpg" kurai full>
      {bar}
      <div ref={wall} className="y-kabe" />
      {!big && <div className="y-kami hidari" style={{ left: l, top: BAR, width: HIDARI, bottom: 0 }}>
        <YosoHyou key={`h${id}`} rows={rows} size={entries.length} high={tall - BAR} ninki={ninki} onNinki={() => setNinki(!ninki)} shown={shown.n} marks={marks} onMark={mark}
          onPick={n => { setPicked(n); setRun(null); setScreen("yoso"); if (notice) setSeen(s => ({ ...s, [id]: true })); }} />
      </div>}
      <div className="y-kami migi" style={{ left: big ? l : l + HIDARI, top: BAR, right: r, bottom: 0 }}>
        {scratch ? <Torikeshi entries={entries} bets={bets} returned={returned[id] ?? []} onClose={() => { setSeen(s => ({ ...s, [id]: true })); setScreen("kaime"); }} />
          : !seiseki ? <Kaime key={`k${id}`} entries={entries} marks={marks} bets={bets} medals={me.medals} limit={limit} amount={amount} onAmount={setAmount} onBets={setBets} onKumi={() => setScreen("kumi")} onDone={onBack} />
          : run && run.n === shown.n ? <YosoKekka world={world} horse={shown.horse} run={run.r} entries={entries} full={big} wide={hiroi} onClose={() => setRun(null)} />
          : <>
            <Seiseki entry={shown} size={entries.length} full={big} wide={hiroi} onFull={() => setWide(!wide)} near={kyori ? near : undefined} onRun={r => setRun({ n: shown.n, r })} />
            {big ? <div className="y-foot"><button type="button" className="gin" onClick={() => step(-1)}>‹ 前の馬</button><button type="button" className="gin" onClick={() => step(1)}>次の馬 ›</button>
              <div className="y-erabu" role="group" aria-label={`${shown.n}番の印`}>{markMenu(marks, shown.n - 1).filter(x => x.mark).map(x => <Oshirushi key={x.mark} m={x.mark} on={shown.mark === x.mark} disabled={shown.out || !!x.full} press={() => mark(shown.n - 1, shown.mark === x.mark ? "" : x.mark)} />)}</div>{kaime}</div>
              : <div className="y-foot"><button type="button" className={`gin ko${only ? " on" : ""}`} disabled={!marked.length} aria-pressed={only} onClick={() => setOnly(!onlyMarked)}>印の馬だけ</button><button type="button" className={`gin ko${kyori ? " kyori" : ""}`} aria-pressed={kyori} onClick={() => setKyori(!kyori)}><u />近い距離</button>{kaime}</div>}
          </>}
      </div>
    </Gamen>
  );
}
function Oshirushi({ m, on, disabled, press }: { m: Mark; on: boolean; disabled: boolean; press: () => void }) {
  return <button type="button" data-oto="shirushi" className={on ? "on" : ""} aria-pressed={on} aria-label={m} disabled={disabled} {...useOshi(press)}><Ji m={m} s={25} c={on ? undefined : "#8a949e"} /></button>;
}
