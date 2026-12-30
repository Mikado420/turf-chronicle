// 週の進め方。だれが参加中か、いつ次へ進むか。時刻（ミリ秒）は外から渡す
import { utsusu } from "../src/game/utsushi";
import { CONFIG } from "../src/config";
import { apply } from "../src/game/game";
import { hasYear } from "../src/game/koyomi";
import { prepSec } from "../src/game/owner";
import type { Watch, World } from "../src/game/types";
import { nyujoAri } from "../src/game/view";
import { closeStep, withOdds } from "../src/game/week";
import { phaseOf, told } from "./mado";
import { absent, nextWeek, waits } from "./rusu";
import type { Meta, Saved, Stage } from "./store";

const S = CONFIG.server, K = CONFIG.kansen, LONG: Record<Watch, number> = { skip: 0, digest: 1, full: 2 };
/** つながっている馬主：番号 → 最後にさわった時刻 */
export type Here = Map<number, number>;

export const stageKey = (w: World): string => `${w.year}-${w.week}-${phaseOf(w)}`;
export const newStage = (world: World, now: number): Stage => ({ at: stageKey(world), since: now, done: [], votes: {} });

/** その人が人数から外れる時刻。戻るまで外れたままなら 0、外れないなら Infinity */
function leaves(meta: Meta, here: Here, no: number, racing: boolean): number {
  const seen = here.get(no);
  if (seen === undefined) { const gone = meta.members[no]!.gone; return gone === undefined ? 0 : gone + S.stay * 1000; }
  return racing || meta.stage.done.includes(no) ? Infinity : Math.max(seen, meta.stage.since) + S.idle * 1000; // レースを見ている間と、押し終えてほかの人を待つ間は、さわらなくてよい
}
/** いなくなっていない人（次の週を待って、見ているだけの人も） */
export const iru = ({ world, meta }: Saved, here: Here, now: number): number[] => meta.members.map((_, no) => no).filter(no => now < leaves(meta, here, no, world.phase === "race" && !world.closing));
/** 参加中の馬主。切れても2分は数え、さわらない人は外す。途中で入った人は次の週から数えるが、ほかにだれもいなければ、その週から数える（止まらないように） */
export function active(saved: Saved, here: Here, now: number): number[] {
  const { world, meta } = saved, all = iru(saved, here, now);
  const full = all.filter(no => !waits(world, meta, no));
  return full.length ? full : all;
}

/** 段階の制限時間（秒）。2人以上のときだけ使う */
function limit(world: World, on: number[]): number {
  switch (phaseOf(world)) {
    case "prep": return Math.max(...on.map(no => prepSec(world, no)));
    case "vote": return CONFIG.popup.voteSec;
    case "race": return world.races.reduce((a, w) => {
      if (!w.watch || w.watch === "skip") return a;
      const mae = nyujoAri(world, w) ? K.maeSec : 0; // 発走前の映像
      return a + K.loadSec + mae + (w.watch === "full" ? w.race.distance / K.mPerSec + K.fullExtraSec : K.digestSec) + S.slack;
    }, 0);
    default: return S.result;
  }
}

/** さわらずに見ているだけでも、この段階で1度はさわったか、押し終えた人の画面が開いているか */
const watching = (stage: Stage, here: Here): boolean => [...here].some(([no, seen]) => seen > stage.since || stage.done.includes(no));
/** 人数が2人以上になったら締め切りを置く。2人以上いた週は、ほかの人が眠ったり切れたりして1人になっても、次の準備まで締め切りを使い続ける（0になったら進む）。
 *  だれも見ていない間だけ止め、戻ったら残り（少なくとも30秒）から */
export function setLimit({ world, meta: { stage } }: Saved, here: Here, on: number[], now: number): void {
  const many = !world.closing && (on.length > 1 || (on.length === 1 && !!stage.team) || (stage.until !== undefined && watching(stage, here)));
  if (on.length > 1) stage.team = true;
  if (many && !stage.many) stage.until = stage.until === undefined ? now + limit(world, on) * 1000 : Math.max(stage.until, now + S.back * 1000);
  if (many) stage.many = true; else delete stage.many;
}

/** 見る物が無いので、すぐ次へ進む段階か */
const empty = (world: World): boolean => (world.phase === "vote" && !world.races.length) || (world.phase === "race" && world.races.every(w => (w.watch ?? "skip") === "skip"));

/** 次の段階へ進んでよいか。だれも見ていなければ止まる */
export function ready({ world, meta: { stage } }: Saved, on: number[], now: number): boolean {
  if (world.closing) return false;
  if (!on.length) return !!stage.many && now >= stage.until!; // 見ているだけの人がいて、時間が来た
  return empty(world) || on.every(no => stage.done.includes(no)) || (!!stage.many && now >= stage.until!);
}

/** 投票の結果。一番多い見方、同じ数なら長いほう。愛馬が出る人が見たいなら、飛ばさない */
export function decide(world: World, raceId: string, votes: Record<number, Watch>): Watch {
  const w = world.races.find(x => x.race.id === raceId)!, all = Object.entries(votes);
  if (!all.length) return w.watch ?? "skip";
  const count = (v: Watch) => all.filter(([, x]) => x === v).length;
  const top = (["full", "digest", "skip"] as const).reduce((a, b) => (count(b) > count(a) || (count(b) === count(a) && LONG[b] > LONG[a]) ? b : a));
  const owners = new Set(w.entries.map(e => world.horses[e.horseId]?.ownerId).filter(Boolean));
  return top === "skip" && all.some(([no, x]) => x !== "skip" && owners.has(world.owners[+no]?.id)) ? "digest" : top;
}

/** 次の週へ進む前に要る年（年の終わりは、もう1年先まで） */
export const yearsFor = (world: World): number[] => [world.year, world.year + 1, ...(world.week >= 52 ? [world.year + 2] : [])].filter(y => !hasYear(y));

/** 重い仕事を1つだけ進めた、新しい競馬界を返す。することが無ければ undefined */
export function step(saved: Saved, here: Here, on: number[], now: number): World | undefined {
  const { world, meta: { stage } } = saved;
  if (world.closing) { const next = utsusu(world); closeStep(next); return next; }
  if (ready(saved, on, now)) {
    if (world.phase === "vote") {
      const next = apply(world, { type: "run" });
      for (const w of next.races) w.watch = decide(world, w.race.id, stage.votes[w.race.id] ?? {});
      return next;
    }
    if (world.phase === "race") return apply(world, { type: "shown" });
    if (world.phase === "result") return nextWeek(saved, absent(saved.meta, here, now), w => apply(w, { type: "next" }));
    const next = utsusu(world);
    closeStep(next);
    return next;
  }
  const i = on.length && world.phase === "prep" ? world.races.findIndex(w => !w.odds?.trio && w.entries.length) : -1;
  if (i < 0) return undefined;
  const next = utsusu(world);
  withOdds(next, next.races[i]!);
  return next;
}

/** 次に動く時刻。することが無ければ undefined（そのまま眠る） */
export function nextAt(saved: Saved, here: Here, on: number[], now: number): number | undefined {
  const { world, meta } = saved, { stage } = meta;
  if (world.closing || ready(saved, on, now) || (on.length && world.phase === "prep" && world.races.some(w => !w.odds?.trio && w.entries.length))) return now;
  if (!stage.many) return undefined; // 1人なら、その人が進めるまで待つ
  const left = (stage.until! - now) / 1000;
  const news = world.phase === "prep" ? world.races.filter(w => w.scratched.length && !told(w, left)).map(w => stage.until! - w.scratchAt * 1000) : [];
  const times = [stage.until!, ...news, ...on.map(no => leaves(meta, here, no, world.phase === "race"))].filter(t => Number.isFinite(t));
  return Math.max(now + 1, Math.min(...times));
}
