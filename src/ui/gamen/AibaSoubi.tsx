// 指示、馬具、スキル
import { Fragment, useState } from "react";
import type { Gear, Policy } from "../../core/types";
import { skillBlocked } from "../../game/aiba-view";
import { ownerAt } from "../../game/owner";
import { SKILLS } from "../../game/skill";
import { Ita, Tile, Wa } from "../bu";
import { dispatch } from "../store";
import { POLICIES, canOrder, type Ctx } from "./Aiba";
import { Chk, Head, Note, Red, Row, Sub, dayLabel } from "./aiba-bu";

export function Shiji({ world, horse, draft, keep, go }: Ctx) {
  const [picked, setPicked] = useState<Policy>(draft.policy ?? horse.policy ?? "auto");
  const order = canOrder(world, horse);
  return (
    <>
      <Head t={`${dayLabel(world.week).split("月")[0]}月の指示`} onClose={() => go("home")} />
      {POLICIES.map(([k, label, note], i) => (
        <Row key={k} on={k === picked} x={470} y={96 + i * 45} w={330} h={37} className="arow asel" onClick={() => setPicked(k)} disabled={!order}>
          <span className="f16">{label}</span><span className="f12 sp">{note}</span>
        </Row>
      ))}
      {POLICIES.map(([k], i) => <Chk key={k} on={k === picked} x={454} y={98.5 + i * 45} />)}
      <Red y={332} onClick={() => { keep({ policy: picked }); go("home"); }} disabled={!order}>決める</Red>
    </>
  );
}

const GEARS: [Gear, string][] = [["メンコ", "気の荒い馬が落ち着く"], ["ブリンカー", "気が散る馬が集中する"], ["シャドーロール", "足元を気にする馬が集中する"], ["リングハミ", "もたれる馬がまっすぐ走る"]];

export function Bagu({ horse, go }: Ctx) {
  const [picked, setPicked] = useState<Gear | null>(horse.gear ?? null);
  return (
    <>
      <Head t="馬具" s="着けるのは1つ" onClose={() => go("home")} />
      {GEARS.map(([g, note], i) => (
        <Ita key={g} x={470} y={96 + i * 48} w={330} h={40} className="agear" onClick={() => setPicked(picked === g ? null : g)}>
          <b className="f13 t">{g}</b><span className="f12 g">{note}</span>
        </Ita>
      ))}
      {GEARS.map(([g], i) => (
        <Fragment key={g}>
          <Tile iro={picked === g ? "#136b36" : "#2a3038"} e="#8a9199" x={740} y={107 + i * 48} w={48} h={18} style={{ pointerEvents: "none" }} />
          <Wa x={738 + (picked === g ? 26 : -2)} y={102 + i * 48} r={28} m={picked === g ? "ok" : undefined} style={{ pointerEvents: "none" }} />
        </Fragment>
      ))}
      {horse.gear && picked === horse.gear && <Note y={290}><span className="f12 g">厩舎から</span><span className="f12">着けて走っています</span></Note>}
      <Red y={332} onClick={() => { dispatch({ type: "gear", horseId: horse.id, gear: picked }); go("home"); }} disabled={picked === (horse.gear ?? null)}>決める</Red>
    </>
  );
}

const EFFECT: Record<keyof typeof SKILLS, string> = { burst: "瞬発力を鍛える", speed: "スピードを鍛える", stamina: "スタミナを鍛える", guts: "根性を鍛える", power: "パワーを鍛える", cure: "気性の難を直す", boost: "次の調教が伸びる", relax: "疲れを抜く", heal: "ケガの治りを早める", tune: "次走に向けて調子を上げる" };
const effectOf = (name: string): string => EFFECT[(Object.keys(SKILLS) as (keyof typeof SKILLS)[]).find(k => SKILLS[k].includes(name))!] ?? "";
const PER = 6;

export function Skill({ world, horse, go }: Ctx) {
  const skills = ownerAt(world).skills;
  const names = [...new Set(skills)].map(name => ({ name, n: skills.filter(s => s === name).length, why: skillBlocked(world, horse.id, name) }));
  const [picked, setPicked] = useState<string>(), [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(names.length / PER)), at = Math.min(page, pages - 1);
  const sel = names.find(s => s.name === picked && !s.why);
  const used = [...(world.notices ?? [])].reverse().find(n => n.kind === "skill" && n.horseId === horse.id);
  const why = horse.skillUsed ? "" : names.find(s => s.why)?.why;
  return (
    <>
      <Head t="スキル" s={`今週1つまで　${skills.length} / 20個`} onClose={() => go("home")} />
      {names.slice(at * PER, at * PER + PER).map((s, i) => (
        <Row key={s.name} on={s.name === picked} x={470 + (i % 2) * 168} y={96 + (i >> 1) * 70} w={162} h={62} className="askill" onClick={() => setPicked(s.name)} disabled={!!s.why}>
          <b className="f13">{s.name}</b><span className="f12">{effectOf(s.name)}</span>
          <Tile iro={s.name === picked ? "#1d232b" : "#38424e"} className="acount"><span className="f12 t">{s.n}</span></Tile>
        </Row>
      ))}
      {horse.skillUsed ? <Note y={308} h={20}><span className="f12">{used?.text ? `厩舎から　${used.text}` : "今週はもう使いました"}</span></Note>
        : why && <Note y={308} h={20}><span className="f12 g">{why}</span></Note>}
      <Sub x={470} w={52} onClick={() => setPage(at - 1)} disabled={!at}><span className="f13 t">前へ</span></Sub>
      <Sub x={526} w={52} onClick={() => setPage(at + 1)} disabled={at >= pages - 1}><span className="f13 t">次へ</span></Sub>
      <Red x={582} y={330} w={262} onClick={() => { dispatch({ type: "skill", horseId: horse.id, skill: sel!.name }); setPicked(undefined); }} disabled={!sel}>{sel ? `${sel.name}を使う` : "使う"}</Red>
    </>
  );
}
