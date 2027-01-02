// その人に見せてよい分だけを作る。通信に出す物は、必ずここか ask.ts を通す
import { coltView, mareView, ranchMareView, seriView } from "../src/game/bokujo-view";
import { atoView, kabeView } from "../src/game/nisshi";
import { nameOfHorse, offerView, retiredView, shijitsuView, trainerChoice, waitingView } from "../src/game/bokujo-gamen";
import { cmLeft } from "../src/game/cm";
import { canClose, free, prepSec, slotsOf } from "../src/game/owner";
import { needsAnswer, waiting } from "../src/game/stable";
import { teiOf } from "../src/game/teitetsu";
import type { OddsTable, WeekRace, World } from "../src/game/types";
import { marketView, stableView, weekView } from "../src/game/view";
import { rusuOf, waits } from "./rusu";
import type { Meta } from "./store";

/** 決して送らない項目の名前。見せる形にはもともと入らないが、もし入っても文字にするときに落とす */
const SECRET = new Set(["peak", "growth", "trained", "health", "healthYoung", "temper", "traits", "fatigue", "wave", "kodashi", "drill", "tendon", "boost", "tune", "asked", "taught", "hurt", "fate", "input", "asHistory", "runners", "risk", "cpu", "seed", "salt"]);
export const text = (value: unknown): string => JSON.stringify(value, (key, v: unknown) => (SECRET.has(key) ? undefined : v));

/** 今の段階の名前。締め切りの計算中は close */
export const phaseOf = (world: World) => (world.closing ? "close" as const : world.phase);
/** 見せる形を配ってよいか。締め切りから投票までは、もう結果が決まっているので配らない */
export const open = (world: World): boolean => { const p = phaseOf(world); return p !== "close" && p !== "vote"; };
/** レースのあと（結果を見せてよい） */
export const over = (world: World): boolean => !world.closing && (world.phase === "race" || world.phase === "result");
/** 準備の残り時間で知らせる取消。残りが分からない（1人の）ときは知らせない */
export const told = (w: WeekRace, left: number | undefined): boolean => left !== undefined && w.scratched.length > 0 && left <= w.scratchAt;

/** 全員に同じ、進行のようす。on=参加中の馬主の番号 */
export function state(world: World, meta: Meta, on: number[], now: number) {
  const { stage } = meta, phase = phaseOf(world), left = stage.until === undefined || phase !== "prep" ? undefined : (stage.until - now) / 1000;
  return {
    year: world.year, week: world.week, phase, at: stage.at, ...(stage.many && { until: stage.until }) /* 1人のときは期限を使わない */, done: stage.done, on,
    owners: world.owners.map(o => ({ name: o.name, silk: o.silk })), wait: on.length ? meta.members.map((_, no) => no).filter(no => waits(world, meta, no) && !on.includes(no)) : [],
    ...(phase === "vote" && { races: world.races.map(w => ({ id: w.race.id, name: w.race.name, grade: w.race.grade, watch: w.watch ?? "skip", votes: stage.votes[w.race.id] ?? {} })) }),
    ...(phase === "prep" && { scratched: Object.fromEntries(world.races.filter(w => told(w, left)).map(w => [w.race.id, w.scratched])) }),
  };
}
export type State = ReturnType<typeof state> & { /** 競りが次に進む時刻 */ seri?: number; /** 発走前を見ている人と、飛ばした人の数 */ mae?: Record<string, { n: number; on: number; /** 最初の人が見始めた時刻 */ at?: number }> };

/** 倍率の表。3連単は、自分の買い目と当たりの組だけ（ほかの人の買い目が分かるため） */
function ownTable(world: World, w: WeekRace, table: OddsTable, no: number): OddsTable {
  const keys = new Set((world.owners[no]?.bets[w.race.id] ?? []).filter(b => b.type === "trifecta").map(b => b.horses.join("-")));
  if (over(world) && w.result) keys.add(w.result.order.slice(0, 3).join("-"));
  return { ...table, trifecta: Object.fromEntries(Object.entries(table.trifecta ?? {}).filter(([k]) => keys.has(k))) };
}

/** 今週のレース。結果はレースの段階から */
const week = (world: World, no: number) => weekView(world, no).map((v, i) => {
  const w = world.races[i]!, late = over(world);
  return { ...v, ...(v.table && { table: ownTable(world, w, v.table, no) }), ...(late && { result: w.result, scratched: w.scratched, excluded: w.excluded }) };
});

/** 今週の報告。自分の馬、自分あて、持ち主のいない馬（名馬）だけ */
const notices = (world: World, no: number) => (world.notices ?? []).filter(n => {
  const me = world.owners[no]!.id, owner = n.owner ?? (n.horseId && world.horses[n.horseId]?.ownerId);
  return !owner || owner === me;
}).map(({ owner: _, ...n }) => ({ ...n, horse: nameOfHorse(world, n.horseId) }));

/** 結果の画面に並べる、全員の馬券の収支と◎ */
const friends = (world: World) => world.owners.map((o, no) => ({
  no, sum: (o.ledger?.bets ?? []).flatMap(b => b.settled).reduce((a, s) => a + s.pay - s.bet.amount, 0),
  best: Object.fromEntries(Object.entries(o.marks).flatMap(([race, m]) => { const i = Object.keys(m).find(k => m[+k] === "◎"); return i === undefined ? [] : [[race, +i]]; })),
}));

/** 1人分。no=-1 は観戦だけの人 */
export function mado(world: World, meta: Meta, no: number) {
  const all = { week: week(world, no), seri: seriView(world, no) ?? null, news: { issues: world.news ?? [], top: world.newsTop ?? [] }, awards: world.awards ?? [], friends: world.phase === "result" ? friends(world) : [] };
  const o = world.owners[no];
  if (!o) return all;
  const stable = stableView(world, no);
  return {
    ...all, stable,
    me: {
      no, id: o.id, name: o.name, silk: o.silk, medals: o.medals, free: free(o), earned: o.earned, slots: slotsOf(o), skills: o.skills, facilities: o.facilities, keep: o.keep, marks: o.marks, bets: o.bets, rosen: o.rosen ?? [],
      canClose: canClose(world, o), tei: teiOf(o), kaiYear: o.kaiYear ?? 0, moshi: o.moshi?.name ?? "", prepSec: prepSec(world, no), waiting: waiting(world, no), needs: stable.filter(h => needsAnswer(world, h.id)).map(h => h.id), cmLeft: cmLeft(world, no).map(w => w.race.id),
      ...(meta.members[no]?.record !== undefined && { recordSeen: meta.members[no]!.record }),
    },
    market: { list: marketView(world, no), offers: offerView(world, no), shijitsu: shijitsuView(world, no) },
    farm: { colts: coltView(world, no), waiting: waitingView(world, no), ato: atoView(world, no), kabe: kabeView(world, no), mares: mareView(world, no), ranchMares: ranchMareView(world, no), retired: retiredView(world, no), plans: o.plans ?? [], trainers: trainerChoice(world, no) },
    notices: notices(world, no), rusu: rusuOf(world, meta, no),
    ledger: over(world) ? o.ledger ?? null : null,
    condition: over(world) ? world.condition.filter(c => world.horses[c.horseId]?.ownerId === o.id).map(c => ({ ...c, horse: nameOfHorse(world, c.horseId) })) : [],
  };
}
/** 登録した人の全部の部分。観戦だけの人には me・stable・market などが無い */
export type Mado = Extract<ReturnType<typeof mado>, { me: unknown }>;
