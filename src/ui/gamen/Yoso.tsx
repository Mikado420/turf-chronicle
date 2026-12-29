// 予想の画面（出馬表・買い目・組み合わせ）。取消の知らせもここで持つ
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { betLimit } from "../../core/money";
import type { Bet } from "../../core/types";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { oddsNow, weekView } from "../miru";
import { markMenu, sum } from "../bets";
import { Aka, Gamen, Gin, Ita, Kami, Nokori, kakuText, useFuda } from "../bu";
import type { Page } from "./Aiba";
import { dispatch } from "../store";
import { YosoHyou } from "./YosoHyou";
import { YosoKumi } from "./YosoKumi";
import { Kaime, Sengo, Torikeshi } from "./YosoMigi";
import "./yoso.css";

export interface ForecastStart { view?: "yoso" | "kaime" | "kumi"; race?: number; detail?: number; left?: number; page?: Page; news?: boolean; tomo?: boolean; kiroku?: import("./Kiroku").KirokuTab }

export function Yoso({ world, left, start = {}, onBack }: { world: World; left: number; start?: ForecastStart; onBack: () => void }) {
  const views = useMemo(() => weekView(world), [world]);
  const [tab, setTab] = useState(start.race ?? Math.max(0, views.length - 1));
  const [screen, setScreen] = useState(start.view ?? "yoso");
  const [picked, setPicked] = useState<number | undefined>(start.detail);
  const [only, setOnly] = useState(false);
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
  const me = ownerAt(world), fuda = useFuda(left);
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

  const bar = (
    <>
      <Ita x={0} y={10} w={844} h={34} line={0} />
      <button type="button" className="y-back" aria-label="戻る" onClick={screen === "kumi" ? () => setScreen("kaime") : onBack}>‹</button>
      <div className={`y-tabs${fuda ? " semai" : ""}`}>
        {views.map((v, i) => {
          const label = <>{v.race.name}<small>{kakuText(v.race.grade)}</small></>, pick = () => { setTab(i); setPicked(undefined); };
          return <span key={v.race.id} ref={e => { if (i === tab) e?.scrollIntoView({ block: "nearest", inline: "nearest" }); }}>{i === tab ? <Gin className="y-tab on" onClick={pick}>{label}</Gin> : <Ita line={0} className="y-tab" onClick={pick}>{label}</Ita>}</span>;
        })}
      </div>
      {left < Infinity && <div className="y-time"><Nokori left={left} /></div>}
    </>
  );
  if (!view || !week) {
    return (
      <Gamen bg="./gamen/bg_yoso.jpg" kurai>
        {bar}
        <Kami x={212} y={130} w={420} h={120}><p className="y-none">今週の重賞はありません</p></Kami>
        <Aka x={301} y={280} w={242} h={44} go={false} onClick={onBack}>戻る</Aka>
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
      <Gamen bg="./gamen/bg_yoso.jpg" kurai>
        {bar}
        <div ref={wall} className="y-kabe" />
        <YosoKumi key={id} raceId={id} table={table} entries={entries} marks={marks} bets={bets} medals={me.medals} limit={limit} amount={amount} onAmount={setAmount} onAdd={next => { setBets(next); setScreen("kaime"); }} />
      </Gamen>
    );
  }

  // 何も選んでいなければ、◎の馬、いなければ1番人気
  const honmei = entries.findIndex((_, i) => marks[i] === "◎"), ninki = entries.findIndex(e => e.odds?.pop === 1);
  const shown = entries[picked ?? (honmei >= 0 ? honmei : Math.max(0, ninki))]!;
  const scratch = notice && !seen[id] && week.scratched.length > 0;
  return (
    <Gamen bg="./gamen/bg_yoso.jpg" kurai>
      {bar}
      <div ref={wall} className="y-kabe" />
      <YosoHyou key={`h${id}`} race={view.race} going={view.going} entries={entries} only={only} onOnly={() => setOnly(!only)} shown={shown.n}
        onPick={n => { setPicked(n); setScreen("yoso"); if (notice) setSeen(s => ({ ...s, [id]: true })); }}
        marks={marks} onMark={(n, mark) => {
          const from = markMenu(marks, n).find(x => x.mark === mark)?.from;
          if (from !== undefined) dispatch({ type: "mark", raceId: id, n: from, mark: "" }); // ◎○▲は1頭だけなので、前の馬から移す
          dispatch({ type: "mark", raceId: id, n, mark });
        }} />
      {scratch ? <Torikeshi entries={entries} bets={bets} returned={returned[id] ?? []} onClose={() => { setSeen(s => ({ ...s, [id]: true })); setScreen("kaime"); }} />
        : screen === "kaime" ? <Kaime key={`k${id}`} entries={entries} marks={marks} bets={bets} medals={me.medals} limit={limit} amount={amount} onAmount={setAmount} onBets={setBets} onKumi={() => setScreen("kumi")} onDone={onBack} />
        : <Sengo entry={shown} size={entries.length} onKaime={() => setScreen("kaime")} />}
    </Gamen>
  );
}
