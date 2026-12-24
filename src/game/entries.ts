import { CONFIG } from "../config";
import { carried, eligible, entryOrder, monthOf, pickGoing, racesOfWeek, rank } from "../core/calendar";
import { statsNow, toRunner, total } from "../core/horse";
import { normal, odds, scratches } from "../core/sim";
import type { Horse, Race } from "../core/types";
import lines from "../data/lines.json";
import { legendAges, makeFictional } from "./rivals";
import { absWeek, mix, pickIndex, seeded, shuffle } from "./seed";
import type { Entry, OddsTable, WeekRace, World } from "./types";

const C = CONFIG.rivals;
type R = () => number;
const G1 = 1;

export const fits = (h: Horse, race: Race) =>
  h.aptitude[race.surface] >= C.fit && race.distance >= h.aptitude.minDistance && race.distance <= h.aptitude.maxDistance;

/** ライバルが今週出られる状態か（間隔・休養・疲れ） */
const ready = (h: Horse, abs: number) =>
  !h.retired && abs - h.lastRun >= C.minGap && h.restUntil <= abs && h.fatigue <= C.maxFatigue;

/** 名馬なら、年齢条件に合う年齢。どれも合わなければ undefined */
const legendAge = (h: Horse, race: Race, year: number) => legendAges(h).find(a => eligible({ ...h, fixedAge: a }, race, year));
const runsIn = (h: Horse, year: number) => h.records.filter(r => r.year === year && r.status !== "scratch" && r.status !== "exclude").length;

/** 出られる年齢（若い順）。その性別の馬を仮に置いて確かめる */
function agesFor(race: Race, year: number, sample: Horse): number[] {
  const sex = race.sex === "female" ? "female" : "male";
  return [2, 3, 4, 5].filter(a => eligible({ ...sample, kind: "fictional", fixedAge: undefined, sex, birthYear: year - a }, race, year));
}
/** 出走馬の総合力の平均。若い馬だけのレースは、その時期の補正を足す */
function targetLevel(race: Race, ages: number[], week: number): number {
  const age = Math.max(...ages) + (week - 1) / 52;
  return CONFIG.classLevel[race.grade]! + (CONFIG.youngAdjust.find(a => age < a[0])?.[1] ?? 0);
}

function hintsFor(horses: Horse[], r: R): Entry["hint"][] {
  const H = CONFIG.hint, [lo, hi] = H.count as [number, number];
  const kindOf = (h: Horse) => h.fatigue >= H.tired ? "tired" : h.wave >= H.wave ? "good" : h.wave <= -H.wave ? "bad" : "neutral";
  const order = shuffle(horses.map((_, i) => i), r).sort((a, b) => +(kindOf(horses[a]!) === "neutral") - +(kindOf(horses[b]!) === "neutral"));
  const out: Entry["hint"][] = horses.map(() => undefined), said = new Set<string>();
  for (const i of order.slice(0, lo + Math.floor(r() * (hi - lo + 1)))) {
    const kind = kindOf(horses[i]!), rest = lines.hint[kind].filter(t => !said.has(t)), text = rest[Math.floor(r() * rest.length)];
    if (text) { said.add(text); out[i] = { kind, text }; }
  }
  return out;
}

function planRace(world: World, race: Race, taken: Set<string>, index: number): WeekRace {
  const abs = absWeek(world), { year, week } = world, seed = mix(world.seed, abs, race.id), r = seeded(seed, "plan");
  const grade = rank(race.grade), top = grade === G1, all = Object.values(world.horses).filter(h => !taken.has(h.id));
  const size = top ? race.max : Math.round(race.max * (C.fieldFill + (1 - C.fieldFill) * r()));
  const field: Horse[] = [], ages = agesFor(race, year, all[0]!), target = targetLevel(race, ages, week);
  const add = (h: Horse) => { field.push(h); taken.add(h.id); };

  all.filter(h => h.kind === "player" && h.nextRace === race.id && !h.retired && h.restUntil <= abs && eligible(h, race, year))
    .sort(entryOrder(race)).slice(0, Math.floor(race.max / 2)).forEach(add);

  // 名馬。優先出走権のある馬は「出ようとする割合」を見ずに先に選ぶ
  const cap = Math.floor(size * C.legendShare[grade]!);
  let legends = 0;
  const addLegend = (h: Horse) => {
    if (legends >= cap || field.length >= size || taken.has(h.id)) return;
    h.fixedAge = legendAge(h, race, year)!; legends++; add(h);
  };
  const rivals = all.filter(h => h.kind !== "player" && ready(h, abs) && fits(h, race));
  const runLimit = C.legendRunsPerYear - (week <= C.legendReserve.until ? C.legendReserve.runs : 0);
  const stars = shuffle(rivals.filter(h => h.kind === "legend" && runsIn(h, year) < runLimit && legendAge(h, race, year) !== undefined), r);
  const others = rivals.filter(h => h.kind === "fictional" && eligible(h, race, year));
  const hasRight = (h: Horse) => h.rights.includes(race.id);
  stars.filter(hasRight).forEach(addLegend);
  for (const h of others.filter(hasRight).sort(entryOrder(race))) if (field.length < size) add(h);
  for (const h of stars) if (r() < C.legendTry[grade]!) addLegend(h);

  // 架空馬。総合力が格の平均に近いほど選ばれやすい
  const pool = others.filter(h => !taken.has(h.id));
  const near = pool.map(h => Math.exp(-(((total(statsNow(h, year, week)) - target) / CONFIG.fieldSd) ** 2) / 2) + 1e-9);
  while (field.length < size && pool.length) { const i = pickIndex(near, r); add(pool[i]!); pool.splice(i, 1); near.splice(i, 1); }

  if (field.length < C.minField) {
    const used = new Set(Object.values(world.horses).map(h => h.name));
    for (let k = 0; field.length < Math.min(C.minField, race.max); k++) {
      const h = makeFictional({
        age: ages[Math.floor(r() * ages.length)]!, id: `x${abs}-${index}-${k}`, used, year, surface: race.surface, distance: race.distance,
        level: top ? C.fillLevel : CONFIG.classLevel[race.grade]!, sex: race.sex === "female" ? "female" : race.sex === "maleFemale" ? "male" : undefined,
      }, r);
      h.lastRun = abs - 52; world.horses[h.id] = h; add(h);
    }
  }

  shuffle(field, r); // 枠順の抽選
  const est = field.map(h => total(statsNow(h, year, week))), avg = est.reduce((a, b) => a + b, 0) / est.length;
  const g1Wins = (h: Horse) => h.records.filter(x => x.place === 1 && rank(x.grade) === G1).length;
  const hints = hintsFor(field, r);
  const entries = field.map((h, i): Entry => ({ horseId: h.id, weight: carried(h, race, year, est[i]!, avg, g1Wins(h)), ...(hints[i] && { hint: hints[i] }) }));
  const out = scratches(field.length, mix(seed, "scratch")).filter(x => CONFIG.legendAccidents || field[x.i]!.kind !== "legend");
  const [from, to] = CONFIG.scratchNotice as [number, number];
  return {
    race, seed, entries, going: pickGoing(monthOf(race), seeded(world.seed, abs, race.course, "going")), scratchAt: Math.round(from + r() * (to - from)),
    scratched: out.filter(x => x.type === "scratch").map(x => x.i), excluded: out.filter(x => x.type === "exclude").map(x => x.i),
  };
}

/** 今週の重賞の出走馬を決めて world.races と world.bias に入れる */
export function planWeek(world: World): WeekRace[] {
  const taken = new Set<string>(), r = seeded(world.seed, absWeek(world), "bias");
  world.races = racesOfWeek(world.week).map((race, i) => planRace(world, race, taken, i));
  world.bias = Object.fromEntries(world.races.flatMap(w => w.entries.map(e => [e.horseId, normal(r) * CONFIG.biasSd])));
  return world.races;
}

/** 倍率。取消があれば、抜いた後の表も作る。win などの位置は元の馬番のまま（抜けた馬は 0） */
export function computeOdds(w: WeekRace, world: World): { odds: OddsTable; oddsAfterScratch?: OddsTable } {
  const table = (out: number[]): OddsTable => {
    const alive = w.entries.map((_, i) => i).filter(i => !out.includes(i)), n = w.entries.length;
    const runners = alive.map(i => toRunner(world.horses[w.entries[i]!.horseId]!, w.race, world.year, world.week, w.entries[i]!.weight));
    const o = odds(runners, { ...w.race, going: w.going }, mix(w.seed, "odds"), { samples: CONFIG.odds.samples, bias: alive.map(i => world.bias[w.entries[i]!.horseId] ?? 0) });
    const spread = (v: number[]) => { const a: number[] = Array(n).fill(0); alive.forEach((i, k) => (a[i] = v[k]!)); return a; };
    const pop = alive.map((_, k) => k).sort((a, b) => o.win[a]! - o.win[b]! || a - b), ranks: number[] = [];
    pop.forEach((k, at) => (ranks[k] = at + 1));
    const quinella = Object.fromEntries(Object.entries(o.quinella).map(([k, v]) => [k.split("-").map(x => alive[+x]!).join("-"), v]));
    return { places: o.places, win: spread(o.win), place: spread(o.place), quinella, pop: spread(ranks) };
  };
  return { odds: table([]), ...(w.scratched.length ? { oddsAfterScratch: table(w.scratched) } : {}) };
}
