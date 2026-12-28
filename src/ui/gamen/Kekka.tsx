// 愛馬の結果（愛馬が出た週だけ）。1頭ずつ、着順と受け取る賞金、手に入れた異名・特性・スキル
import { useState } from "react";
import { ownerAt } from "../../game/owner";
import type { World } from "../../game/types";
import { horseView } from "../../game/view";
import { Aka, Fuda, Gamen, Ita, Tile, Wa, ookii } from "../bu";
import { GOING, surfaceLabel } from "../format";
import { monthOf } from "../../core/calendar";
import { useHaikei } from "../haikei";
import { stageHorse } from "../stage3d";
import { dispatch } from "../store";

/** 今週走った愛馬。index=重賞の位置（条件戦は -1） */
export function ownRuns(world: World) {
  const me = ownerAt(world), mine = (id: string) => world.horses[id]?.ownerId === me.id;
  const graded = world.races.flatMap((w, index) => w.entries.flatMap((e, i) => (mine(e.horseId) ? [{
    index, id: e.horseId, race: w.race, going: w.going, n: i + 1, size: w.entries.length,
    place: w.scratched.includes(i) ? "取消" : w.excluded.includes(i) ? "除外" : w.result!.status[i] !== "ok" ? "中止" : w.result!.place[i]!,
  }] : [])));
  return [...graded, ...world.condition.map(c => ({ index: -1, id: c.horseId, race: c.race, going: 0, n: 1, size: 8, place: c.place || "中止" }))];
}

const ROW = { padding: "0 16px", gap: 10 } as const;
const label = (text: string) => <span className="f12 g" style={{ width: 90, flex: "none" }}>{text}</span>;

export function Kekka({ world, onRace, onNext }: { world: World; onRace: (index: number) => void; onNext: () => void }) {
  const [at, setAt] = useState(0), runs = ownRuns(world), run = runs[at]!;
  const me = ownerAt(world), ledger = me.ledger!, horse = world.horses[run.id]!, v = horseView(world, horse, false, 0);
  const pay = ledger.prize.filter(p => p.horseId === run.id), net = pay.reduce((a, p) => a + p.net, 0), fee = pay.reduce((a, p) => a + p.fee, 0);
  const got = (ledger.got ?? []).filter(g => g.horseId === run.id), titles = got.flatMap(g => g.titles).slice(-2), learned = got.flatMap(g => g.learned);
  const big = ookii(v.coatName), bg = useHaikei("./gamen/bg_kekka.jpg", { kind: "kekka", race: run.race, month: monthOf(run.race), going: run.going, horse: stageHorse({ n: run.n, horse: v }, run.size, me) });
  return (
    <Gamen bg={bg}>
      <Ita x={0} y={18} w={372} h={38} cut={14} style={{ padding: "0 18px 0 44px", gap: 8 }}><b className="f20 t" style={{ whiteSpace: "nowrap" }}>{run.race.name}</b><Fuda grade={run.race.grade} /></Ita>
      <Ita x={0} y={58} w={240} h={22} line={0} style={{ paddingLeft: 44 }}><span className="f12" style={{ whiteSpace: "nowrap" }}>{run.race.course}　{surfaceLabel(run.race.surface)}{run.race.distance}m　{GOING[run.going]}</span></Ita>
      {run.place === 1 ? <>
        <img src="./gamen/ichi.png" alt="1" style={{ position: "absolute", left: 40, top: 80, height: 102 }} />
        <img src="./gamen/chaku.png" alt="着" style={{ position: "absolute", left: 104, top: 100, height: 76, filter: "brightness(1.25)" }} />
      </> : <b className="a gin n" style={{ left: 50, top: 86, fontSize: typeof run.place === "number" ? 88 : 56, lineHeight: "92px" }}>{run.place}{typeof run.place === "number" && <span style={{ fontSize: 44 }}>着</span>}</b>}
      <Ita x={66} y={186} w={340} h={34} style={{ padding: "0 14px 0 30px", gap: 12 }}><b className="f16" style={{ whiteSpace: "nowrap" }}>{v.name}</b><span className="f12 g sp">{v.sex}{v.age}　{v.starts}戦{v.wins}勝</span></Ita>
      <Wa x={44} y={178} r={50} im={big.face.im} src={big.face.src} />
      <Ita x={82} y={230} w={340} h={40} style={ROW}>{label("受け取る賞金")}<b className="gin n" style={{ fontSize: 26 }}>{net.toLocaleString("en-US")}</b><span className="f12">枚</span>{fee > 0 && <span className="f12 g sp">預託料 −{fee}</span>}</Ita>
      <Ita x={82} y={274} w={340} h={44} style={{ padding: "0 4px 0 16px", gap: 6 }}>
        {label("異名・特性")}
        {titles.map(name => <span key={name} style={{ display: "flex", alignItems: "center", gap: 3 }}>
          <b className="kin f12" style={{ whiteSpace: "nowrap" }}>{name}</b>
          <Tile iro="#57616d" style={{ width: titles.length > 1 ? 40 : 58, height: 40, justifyContent: "center", fontSize: 12 }} label={`${name}を付ける`} disabled={horse.title === name} onClick={() => dispatch({ type: "title", horseId: run.id, name })}>{horse.title === name ? "付けた" : "付ける"}</Tile>
        </span>)}
        {learned.length > 0 && <span className="f12">{learned.join("、")}</span>}
        {!titles.length && !learned.length && <span className="f12 g">なし</span>}
      </Ita>
      <Ita x={82} y={322} w={340} h={40} style={ROW}>{label("スキル")}{ledger.skills?.length ? <b className="f16">{ledger.skills.join("、")}</b> : <span className="f12 g">なし</span>}</Ita>
      <Ita x={474} y={332} w={126} h={44} style={{ justifyContent: "center" }} disabled={run.index < 0} onClick={() => onRace(run.index)}><span className={run.index < 0 ? "g" : ""}>レースの結果</span></Ita>
      <Aka x={612} y={330} w={232} h={44} onClick={() => (at + 1 < runs.length ? setAt(at + 1) : onNext())}>次へ</Aka>
    </Gamen>
  );
}
