// 愛馬。左に馬と能力と顔、右に5行。5行の先は右だけ切り替える（日程と異名は全面）
import { useEffect, useState } from "react";
import type { Policy } from "../../core/types";
import { isFirstWeek } from "../../game/game";
import { ownerAt } from "../../game/owner";
import type { HorseView, World } from "../../game/types";
import { needsAnswer, nextRows, picks, riders, stableView } from "../miru";
import { Fuda, Gamen, Ita, Kirikae, Wa, faceOf } from "../bu";
import { dispatch } from "../store";
import { Red, Sub, dayLabel, surfaceName } from "./aiba-bu";
import { Jiso, Nittei } from "./AibaJiso";
import { Imyo, Intai, Kyuyo, Seiseki } from "./AibaKiroku";
import { Kishu, Sagasu } from "./AibaKishu";
import { Bagu, Shiji, Skill } from "./AibaSoubi";
import type { BokuView } from "./bokujo/parts";

export type View = "home" | "next" | "nittei" | "kishu" | "sagasu" | "shiji" | "bagu" | "skill" | "imyo" | "seiseki" | "kyuyo" | "intai" | "ranch";
export interface Page { view: View; horseId?: string; boku?: BokuView }
/** まだ伝えていない返事 */
export interface Draft { horseId: string; next?: string; policy?: Policy; told?: boolean }
export interface Ctx { world: World; horse: HorseView; draft: Draft; keep: (d: Partial<Draft>) => void; go: (v: View) => void }

export const POLICIES: [Policy, string, string][] = [["auto", "おまかせ", "厩舎が決める"], ["speed", "スピード重視", "スピード、瞬発力"], ["stamina", "スタミナ重視", "スタミナ、根性、パワー"], ["slow", "じっくり", "疲れをためない"], ["aim", "次走に仕上げる", "次のレースで調子が上がる"]];
/** 指示を変えられるのは月の1週目と、まだ走っていない馬 */
export const canOrder = (world: World, h: HorseView): boolean => isFirstWeek(world) || !h.records.length;

/** 返事の次走。選んでいなければ、予定かおすすめの1つめ */
export function nextOf(world: World, horseId: string, draft: Draft) {
  const rows = nextRows(world, horseId), id = draft.next ?? rows[0]?.race.id;
  return rows.find(r => r.race.id === id) ?? picks(world, horseId).find(p => p.race.id === id);
}

const RATING = [["speed", "スピード"], ["stamina", "スタミナ"], ["burst", "瞬発力"], ["guts", "根性"], ["power", "パワー"]] as const;
const point = (v = ""): number => "GFEDCBAS".indexOf(v[0] ?? "G") * 3 + (v.endsWith("+") ? 1 : v.endsWith("-") ? -1 : 0);

export function Aiba({ world, page, left, onPage, onBack }: { world: World; page: Page; left: number; onPage: (p: Page) => void; onBack: () => void }) {
  const horses = stableView(world), me = ownerAt(world);
  const horse = horses.find(h => h.id === page.horseId) ?? horses.find(h => needsAnswer(world, h.id)) ?? horses[0]!;
  const [kept, setKept] = useState<Draft>({ horseId: horse.id });
  const draft = kept.horseId === horse.id ? kept : { horseId: horse.id };
  const gone = page.view === "intai" && !!page.horseId && horse.id !== page.horseId; // 引退が決まって、厩舎からいなくなった
  useEffect(() => { if (gone) onPage({ view: "ranch" }); }, [gone]);
  const go = (view: View) => onPage({ view, horseId: horse.id });
  const ctx: Ctx = { world, horse, draft, go, keep: d => setKept({ ...draft, told: false, ...d }) };
  const top = { title: horse.name, sub: `${horse.sex}${horse.age}　${horse.starts}戦${horse.wins}勝`, titleW: 336, medals: me.medals, left };

  if (page.view === "nittei") return <Nittei {...ctx} medals={me.medals} left={left} />;
  if (page.view === "imyo") return <Imyo {...ctx} medals={me.medals} left={left} />;
  const best = Math.max(...RATING.map(([k]) => point(horse.rating?.[k])));
  const first = Math.max(0, Math.min(horses.indexOf(horse) - 5, horses.length - 6));
  return (
    <Gamen bg="./gamen/bg_aiba.jpg" onBack={page.view === "home" ? onBack : () => go("home")} {...top}>
      <Ita x={44} y={268} w={356} h={50} className="aab">
        {RATING.map(([k, label]) => (
          <span key={k}><span className="f12">{label}</span><span className={`n ${point(horse.rating?.[k]) === best ? "kin" : "gin"}`}>{horse.rating?.[k] ?? "－"}</span></span>
        ))}
      </Ita>
      {horses.slice(first, first + 6).map((h, i) => {
        const on = h.id === horse.id, r = on ? 48 : 40, face = faceOf(h.coatName);
        return (
          <Wa key={h.id} x={44 + i * 52 - (on ? 4 : 0)} y={on ? 327 : 331} r={r} im={face.im} src={face.src} m={on ? "aka" : undefined} label={h.name} onClick={() => onPage({ view: page.view, horseId: h.id })}>
            {needsAnswer(world, h.id) && <i className="no">1</i>}
          </Wa>
        );
      })}
      {page.view === "home" && <>
        <Sub x={456} w={50} onClick={() => go("seiseki")}><span className="f13 t">成績</span></Sub>
        <Sub x={510} w={50} onClick={() => go("kyuyo")}><span className="f13 t">休養</span></Sub>
        <Sub x={564} w={50} onClick={() => go("intai")}><span className="f13 t">引退</span></Sub>
      </>}
      <Kirikae id={`${page.view}-${horse.id}`}>
        {page.view === "next" ? <Jiso {...ctx} />
          : page.view === "kishu" ? <Kishu {...ctx} />
            : page.view === "sagasu" ? <Sagasu {...ctx} />
              : page.view === "shiji" ? <Shiji {...ctx} />
                : page.view === "bagu" ? <Bagu {...ctx} />
                  : page.view === "skill" ? <Skill {...ctx} />
                    : page.view === "seiseki" ? <Seiseki {...ctx} />
                      : page.view === "kyuyo" ? <Kyuyo {...ctx} />
                        : page.view === "intai" && !gone ? <Intai {...ctx} />
                          : <Five {...ctx} />}
      </Kirikae>
    </Gamen>
  );
}

/** 厩舎からの報告と5行 */
function Five({ world, horse, draft, keep, go }: Ctx) {
  const next = nextOf(world, horse.id, draft), ride = riders(world, horse.id, next?.race.id), skills = ownerAt(world).skills;
  const jockey = ride && (ride.rows.find(r => r.main) ?? ride.rows[0]);
  const order = canOrder(world, horse), policy = draft.policy ?? horse.policy ?? "auto";
  const rows: { v: View; d: "hata" | "boushi" | "tokei" | "gu" | "hoshi"; label: string; value: string; grade?: string; note?: string; off?: boolean }[] = [
    { v: "next", d: "hata", label: "次走", value: next?.race.name ?? (horse.paused ? "休止中" : "未定"), grade: next?.race.grade, note: next && `${dayLabel(next.week)}　${next.race.course} ${surfaceName(next.race.surface)}${next.race.distance}`, off: !picks(world, horse.id).length },
    { v: "kishu", d: "boushi", label: "騎手", value: jockey?.name ?? "未定", note: jockey && (jockey.rides ? `コンビ${jockey.rides}戦` : "厩舎のすすめ"), off: !ride },
    { v: "shiji", d: "tokei", label: "指示", value: POLICIES.find(p => p[0] === policy)![1], note: order ? undefined : "月の1週に変えられる", off: !order },
    { v: "bagu", d: "gu", label: "馬具", value: horse.gear ?? "なし" },
    { v: "skill", d: "hoshi", label: "スキル", value: horse.skillUsed ? "今週は使用済み" : "使わない", note: `${skills.length}つ持っている`, off: !skills.length },
  ];
  const tell = () => {
    dispatch({ type: "answer", horseId: horse.id, next: next?.race.id ?? null, ...(order && { policy }) });
    keep({ next: next?.race.id, told: true });
  };
  const report = horse.ask?.text ?? (next && "warn" in next && next.warn ? "疲れが残ったまま出ることになりそうです。ケガに気をつけてください。" : horse.report);
  return (
    <>
      <Ita x={456} y={58} w={388} h={40} line={0} className="arep" onClick={horse.ask ? () => go("kyuyo") : undefined}><span className="f12 g">厩舎から</span><span className="f12 t">{report}</span></Ita>
      {rows.map((r, i) => (
        <Ita key={r.v} x={470} y={108 + i * 42} w={330} h={34} className="arow" onClick={() => go(r.v)} disabled={r.off}>
          <span className="f12 g alabel">{r.label}</span><b className="f16 t">{r.value}</b>{r.grade && r.grade !== "OP" && /^(G|Jpn)/.test(r.grade) && <Fuda grade={r.grade} />}<span className="f12 g sp">{r.note}</span>
        </Ita>
      ))}
      {rows.map((r, i) => <Wa key={r.v} x={452} y={107 + i * 42} r={36} d={r.d} />)}
      <Red x={620} w={224} onClick={tell} disabled={draft.told}>{draft.told ? "伝えました" : "これで伝える"}</Red>
    </>
  );
}
