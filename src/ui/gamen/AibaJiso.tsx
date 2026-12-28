// 次走。おすすめから選ぶ形と、開催日程から選ぶ全面の形
import { useState } from "react";
import { nextRows, picks, type Pick } from "../../game/stable";
import { Fuda, Gamen, Ita, Tile } from "../bu";
import type { Ctx } from "./Aiba";
import { nextOf } from "./Aiba";
import { Chk, Head, Red, Row, Sub, dayLabel, surfaceName } from "./aiba-bu";

const Grade = ({ g }: { g: string }) => (/^(G|Jpn)/.test(g) ? <Fuda grade={g} /> : null);

export function Jiso({ world, horse, draft, keep, go }: Ctx) {
  const rows = nextRows(world, horse.id), now = nextOf(world, horse.id, draft);
  const list = now && !rows.some(r => r.race.id === now.race.id) ? [{ ...now, reason: "開催日程から選んだレース" }, ...rows].slice(0, 3) : rows.map(r => ({ ...r }));
  const [picked, setPicked] = useState(now?.race.id);
  return (
    <>
      <Head t="次に走るレース" onClose={() => go("home")} />
      {!list.length && <Ita x={470} y={96} w={374} h={40} line={0} className="anote"><span className="f12">出られるレースがありません</span></Ita>}
      {list.map((r, i) => {
        const on = r.race.id === picked;
        return (
          <Row key={r.race.id} on={on} x={470} y={92 + i * 76} w={330} h={66} className="acard" onClick={() => setPicked(r.race.id)}>
            <span className="aline"><b className="f16">{r.race.name}</b><Grade g={r.race.grade} /></span>
            <span className="f12">{dayLabel(r.week)}　{r.race.course} {surfaceName(r.race.surface)}{r.race.distance}m</span>
            <span className="f12">{"reason" in r ? r.reason : ""}</span>
            {on && i === 0 && <Tile iro="#1d232b" className="aosu"><span className="f12 t">おすすめ</span></Tile>}
          </Row>
        );
      })}
      {list.map((r, i) => <Chk key={r.race.id} on={r.race.id === picked} x={454} y={109 + i * 76} />)}
      <Sub x={470} w={150} onClick={() => go("nittei")}><span className="f13 t">開催日程から選ぶ</span></Sub>
      <Red x={630} w={214} onClick={() => { keep({ next: picked }); go("home"); }} disabled={!picked}>決める</Red>
    </>
  );
}

/** 7週ぶんの出られるレース。芝とダートで分ける */
export function Nittei({ world, horse, draft, keep, go, medals, left }: Ctx & { medals: number; left: number }) {
  const all = picks(world, horse.id), now = nextOf(world, horse.id, draft);
  const [dirt, setDirt] = useState(now?.race.surface === "dirt");
  const [picked, setPicked] = useState(now?.race.id);
  const list = all.filter(p => (p.race.surface === "dirt") === dirt);
  const col = (ahead: number): Pick[] => list.filter(p => p.ahead === ahead).sort((a, b) => Number(b.recommended) - Number(a.recommended));
  const first = all.length ? Math.min(...all.map(p => p.ahead)) : 1;
  const [shown, setShown] = useState<Record<number, number>>({});
  const sel = list.find(p => p.race.id === picked);
  return (
    <Gamen bg="./gamen/bgb_aiba.jpg" kurai title="次走を選ぶ" titleW={190} onBack={() => go("next")} medals={medals} left={left}>
      {(["芝", "ダート"] as const).map((t, i) => <Row key={t} on={dirt === (i === 1)} x={204 + i * 68} y={17} w={62} h={30} className="asub" onClick={() => setDirt(i === 1)}><span className="f13">{t}</span></Row>)}
      {Array.from({ length: 7 }, (_, i) => {
        const x = 44 + i * 108.6, a = first + i, cards = col(a), from = (shown[a] ?? 0) % Math.max(1, cards.length);
        const view = [...cards.slice(from), ...cards.slice(0, from)].slice(0, 2);
        return (
          <div key={a}>
            <Ita x={x} y={60} w={104} h={28} line={0} className="asub"><span className="f12 t">{dayLabel(((world.week - 1 + a) % 52) + 1)}</span></Ita>
            {!cards.length && <Ita x={x} y={96} w={104} h={30} line={0} className="asub"><span className="f12 g">なし</span></Ita>}
            {view.map((p, k) => (
              <Row key={p.race.id} on={p.race.id === picked} x={x} y={96 + k * 106} w={104} h={98} className="adate" onClick={() => setPicked(p.race.id)}>
                <span className="aline"><Grade g={p.race.grade} />{p.recommended && <Tile iro="#1d232b" className="aosu"><span className="f12 t">おすすめ</span></Tile>}</span>
                <b className="f13">{p.race.name}</b>
                <span className="f12">{p.race.course} {p.race.distance}</span>
              </Row>
            ))}
            {cards.length > 2 && <Sub x={x} y={300} w={104} h={18} onClick={() => setShown({ ...shown, [a]: from + 2 >= cards.length ? 0 : from + 2 })}><span className="f12 t">ほか{cards.length - 2}</span></Sub>}
          </div>
        );
      })}
      {sel && (
        <Ita x={44} y={320} w={524} h={54} line={0} className="adetail">
          <span className="aline"><b className="f16 t">{sel.race.name}</b><Grade g={sel.race.grade} /><span className="f12">1着 {sel.race.prize1.toLocaleString()}枚　{sel.gap === undefined ? "" : `前走から中${sel.gap}週　`}{sel.hasRight ? "優先出走権あり" : "出られる見込み"}</span></span>
          <span className="f12 g">{sel.warn ? "疲れが残りそうです。ケガに気をつけてください。" : `厩舎から　${sel.text}`}{sel.trial ? `　${sel.trial.top}着以内で${sel.trial.name}の優先出走権` : ""}</span>
        </Ita>
      )}
      <Red x={586} y={325} w={258} onClick={() => { keep({ next: picked }); go("home"); }} disabled={!sel}>次走にする</Red>
    </Gamen>
  );
}
