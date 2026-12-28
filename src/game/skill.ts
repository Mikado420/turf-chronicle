// スキル：10種×3段階の30個。手に入れ方と使い方。数字は config.ts の skill
import { CONFIG } from "../config";
import { traitValues } from "../core/horse";
import { addDrill } from "../core/ikusei";
import { wake } from "../core/kega";
import { BAD_TRAITS, type Horse, type StatKey } from "../core/types";
import { absWeek, pickIndex, seeded } from "./seed";
import { entered, need } from "./sewa";
import type { Owner, World } from "./types";

const S = CONFIG.skill;
type Kind = StatKey | "cure" | "boost" | "relax" | "heal" | "tune";
const drill = (at: string): string[] => ["馬なり", "強め", "一杯"].map(x => `${at} ${x}`);
/** 種類ごとの名前（下位・中位・上位） */
export const SKILLS: Record<Kind, string[]> = {
  burst: drill("坂路"), speed: drill("芝"), stamina: drill("ウッド"), guts: drill("併せ馬"), power: drill("ダート"),
  cure: ["ゲート練習", "スクーリング", "馴致"], boost: ["飼葉", "にんじん", "りんご"], relax: ["マッサージ", "酸素カプセル", "馬の温泉"],
  heal: ["アイシング", "プール調教", "再生医療"], tune: ["1週前追い切り", "最終追い切り", "勝負仕上げ"],
};
const KINDS = Object.keys(SKILLS) as Kind[];

/** 今週手に入れたスキル：愛馬の出走（着順で変わる）と、的中したレースごと。持てる数を超えた分は入らない */
export function winSkills(world: World, o: Owner): string[] {
  const r = seeded(world.seed, absWeek(world), "skill", o.id), out: string[] = [];
  const draw = (rate: number) => { if (r() < rate) out.push(SKILLS[KINDS[Math.floor(r() * KINDS.length)]!][pickIndex(S.tier, r)]!); };
  for (const h of Object.values(world.horses)) {
    if (h.ownerId !== o.id) continue;
    for (const x of h.records) if (x.year === world.year && x.week === world.week && x.status !== "scratch" && x.status !== "exclude" && h.lastRun === absWeek(world)) draw(S.run[x.place === 1 ? 2 : x.place && x.place <= 3 ? 1 : 0]!);
  }
  for (const b of o.ledger!.bets) if (b.settled.some(s => s.pay > 0 && !s.refund)) draw(S.hit);
  return out.slice(0, Math.max(0, CONFIG.stable.skills - o.skills.length));
}

/** 1つ使う。1頭に週1つ。返すのは調教師の言葉 */
export function useSkill(world: World, o: Owner, h: Horse, name: string): string {
  const abs = absWeek(world), at = o.skills.indexOf(name), kind = KINDS.find(k => SKILLS[k].includes(name));
  need(at >= 0 && kind, "そのスキルは持っていません");
  need(!h.paused, "休止中です");
  need(h.skillWeek !== abs, "スキルは1頭に週1つです");
  const said = effect(world, h, kind!, SKILLS[kind!].indexOf(name), abs);
  h.skillWeek = abs;
  o.skills.splice(at, 1);
  return said;
}

function effect(world: World, h: Horse, kind: Kind, tier: number, abs: number): string {
  const busy = h.restUntil > abs;
  switch (kind) {
    case "cure": {
      const bad = h.traits.filter(t => (BAD_TRAITS as readonly string[]).includes(t)), r = seeded(world.seed, abs, "cure", h.id);
      if (!bad.length || r() >= S.cure[tier]!) return "変わった様子は、まだありません。"; // 苦手がないことも伝えない
      const gone = bad[Math.floor(r() * bad.length)]!;
      h.traits = h.traits.filter(t => t !== gone);
      const force = traitValues(h);
      h.traitsKnown = h.traitsKnown.filter(k => force[k]);
      return "苦手をひとつ、克服したようです。";
    }
    case "boost":
      need(!busy, "休んでいる間は調教できません");
      h.boost = Math.max(h.boost ?? 1, S.boost[tier]!);
      return "よく食べています。調教に身が入りそうです。";
    case "relax":
      need(!entered(world, h), "今週は出走します");
      h.fatigue = Math.max(Math.min(CONFIG.ikusei.floor, h.fatigue), h.fatigue * (1 - S.relax[tier]!));
      h.restUntil = Math.max(h.restUntil, abs + 1); // その週は出走できない
      return "体がほぐれて、すっきりした様子です。";
    case "heal": {
      need(h.hurt && busy, "ケガはしていません");
      const hurt = h.hurt!, done = hurt.healed ?? 0, cut = Math.min(S.heal[tier]!, Math.floor(hurt.weeks * S.healMax) - done, h.restUntil - abs);
      need(cut > 0, "これ以上は短くなりません");
      hurt.healed = done + cut;
      h.restUntil -= cut;
      wake(h, abs);
      return "治りが早まりそうです。";
    }
    case "tune":
      h.tune = Math.max(h.tune ?? 0, S.tune[tier]!);
      return "次のレースに向けて、気配が上がってきました。";
    default: {
      need(!busy, "休んでいる間は調教できません");
      const before = h.drill?.[kind] ?? 0;
      addDrill(h, kind, S.train[tier]!);
      need((h.drill?.[kind] ?? 0) > before, "これ以上は伸びません");
      return "いい動きでした。力がつきそうです。";
    }
  }
}
