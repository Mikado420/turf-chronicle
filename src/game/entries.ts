import { CONFIG } from "../config";
import { carried, eligible, entryOrder, monthOf, pickGoing, racesOfWeek, rank } from "../core/calendar";
import { statsNow, total } from "../core/horse";
import { runnerOf } from "./tokusei";
import { hasFever } from "../core/kega";
import { normal, odds, scratches, type Odds } from "../core/sim";
import type { Horse, Race } from "../core/types";
import lines from "../data/lines.json";
import { MEIBA } from "./data";
import { legendRiders, playerRiders } from "./hito";
import { openWeek, planOf } from "./koyomi";
import { fillPast } from "./kako";
import { renameAll } from "./namae";
import { hyokaOf } from "./hyoka";
import { ninkiOf } from "./ninki";
import { awayFrom, fillRiders, placesOf } from "./noriyaku";
import { makeFictional } from "./rivals";
import { absWeek, mix, seeded, shuffle } from "./seed";
import type { Entry, OddsTable, WeekRace, World } from "./types";

const C = CONFIG.rivals;
type R = () => number;
const G1 = 1;

export const fits = (h: Horse, race: Race) =>
  h.aptitude[race.surface] >= C.fit && race.distance >= h.aptitude.minDistance && race.distance <= h.aptitude.maxDistance;

/** ライバルが今週出られる状態か（間隔・休養・疲れ） */
const ready = (h: Horse, abs: number) =>
  !h.retired && abs - h.lastRun >= C.minGap && h.restUntil <= abs && h.fatigue <= C.maxFatigue;

/** 出られる年齢（若い順）。その性別の馬を仮に置いて確かめる */
function agesFor(race: Race, year: number, sample: Horse): number[] {
  const sex = race.sex === "female" ? "female" : "male";
  return [2, 3, 4, 5].filter(a => eligible({ ...sample, kind: "fictional", fixedAge: undefined, sex, birthYear: year - a }, race, year));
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

function planRace(world: World, race: Race, taken: Set<string>, index: number): { made: WeekRace; riders: string[] } {
  const abs = absWeek(world), { year, week } = world, seed = mix(world.seed, abs, race.id), r = seeded(seed, "plan");
  const all = Object.values(world.horses).filter(h => !taken.has(h.id)), ages = agesFor(race, year, all[0]!), history = planOf(year).races.get(race.id);
  const field: Horse[] = [], add = (h: Horse) => { field.push(h); taken.add(h.id); };

  // 名馬は史実の日程だけ。年齢や間隔は見ない
  for (const id of history?.ids ?? []) { const h = world.horses[id]; if (h && !h.retired && !taken.has(id)) add(h); }

  // 愛馬は、残りの枠のうちレースの半分まで
  all.filter(h => h.kind === "player" && h.nextRace === race.id && !h.retired && !h.paused && h.restUntil <= abs && eligible(h, race, year))
    .sort(entryOrder(race)).slice(0, Math.min(Math.floor(race.max / 2), race.max - field.length)).forEach(add);
  const riders = field.filter(h => h.kind === "player").map(h => h.id); // 騎手は、この順に決まる

  // 名馬の史実の着順に届く頭数（愛馬のほかに）。再現の回かどうかが頭数から分からないように、いつも同じに数える
  const guests = field.filter(h => h.kind === "player").length, lowest = Math.max(0, ...(history?.past?.H ?? []).filter(h => field.some(x => x.id === h.id)).map(h => h.o || 0));
  const least = Math.min(race.max, Math.max(C.minField, lowest + guests));

  // 架空馬で、史実の頭数まで埋める。優先出走権のある馬が先
  const usual = rank(race.grade) === G1 ? race.max : Math.round(race.max * (C.fieldFill + (1 - C.fieldFill) * r()));
  const size = Math.min(race.max, Math.max(least, history?.n ?? usual));
  const others = all.filter(h => h.kind === "fictional" && ready(h, abs) && fits(h, race) && eligible(h, race, year)), right = (h: Horse) => +h.rights.includes(race.id);
  // 優先出走権のある馬のあとは、格に見合う強さの馬から埋める（GⅠは強い順、GⅡ・GⅢは少し下から）。強い馬が下の格へ回ることも、その逆もある
  const free = others.filter(h => !right(h)).map(h => ({ h, v: total(statsNow(h, year, week)) + normal(r) * C.pickNoise })).sort((a, b) => b.v - a.v).map(x => x.h), need = size - field.length;
  const skip = Math.max(0, Math.min(free.length - need, Math.round(free.length * (C.pickFrom[rank(race.grade)] ?? 0)))), order = [...free.slice(skip), ...free.slice(0, skip).reverse()];
  for (const h of [...shuffle(others.filter(right), r).sort(entryOrder(race)), ...order]) if (field.length < size) add(h);

  // 出られる馬が足りない（春の3歳牝馬など）ときは、その場で足す
  if (field.length < size) {
    const used = new Set([...Object.values(world.horses), ...MEIBA].map(h => h.name));
    for (let k = 0; field.length < size; k++) {
      const h = makeFictional({
        age: ages[Math.floor(r() * ages.length)]!, id: `x${abs}-${index}-${k}`, used, year, surface: race.surface, distance: race.distance,
        sex: race.sex === "female" ? "female" : race.sex === "maleFemale" ? "male" : undefined,
      }, r);
      h.lastRun = abs - 52; world.horses[h.id] = h; add(h);
    }
  }

  fillPast(world, field); // 架空馬の過去の戦績
  shuffle(field, r); // 枠順の抽選
  const est = field.map(h => total(statsNow(h, year, week))), avg = est.reduce((a, b) => a + b, 0) / est.length;
  const g1Wins = (h: Horse) => h.records.filter(x => x.place === 1 && abs - absWeek(x) <= 52 && /^(G|Jpn)1$/.test(x.grade)).length;
  const hints = hintsFor(field, r);
  const entries = field.map((h, i): Entry => ({ horseId: h.id, weight: carried(h, race, year, est[i]!, avg, g1Wins(h)), ...(hints[i] && { hint: hints[i] }) }));
  const out = scratches(field.length, mix(seed, "scratch")).filter(x => CONFIG.legendAccidents || field[x.i]!.kind !== "legend").slice(0, Math.max(0, field.length - guests - lowest)); // 取消で、史実の着順に届かなくしない
  const [from, to] = CONFIG.scratchNotice as [number, number];
  // 愛馬の取消は熱発だけ（除外はほかの馬と同じ）
  const own = (i: number) => field[i]!.kind === "player", excluded = out.filter(x => x.type === "exclude").map(x => x.i), fever = seeded(seed, "fever");
  const scratched = [...out.filter(x => x.type === "scratch" && !own(x.i)).map(x => x.i), ...field.map((_, i) => i).filter(i => own(i) && hasFever(fever) && !excluded.includes(i))];
  const made: WeekRace = {
    race, seed, entries, going: history?.past?.going ?? pickGoing(monthOf(race), seeded(world.seed, abs, race.course, "going")), // 史実のあるレースは、実際の馬場
    scratchAt: Math.round(from + r() * (to - from)),
    scratched, excluded,
  };
  legendRiders(world, made, history?.past?.H ?? []);
  return { made, riders };
}

/** 今週の重賞の出走馬を決めて world.races と world.bias に入れる */
export function planWeek(world: World): WeekRace[] {
  renameAll(world); // 前の作り方の名前が残っている競馬界は、ここで1回だけ付け替える
  openWeek(world);
  const taken = new Set<string>(), r = seeded(world.seed, absWeek(world), "bias");
  const plans = racesOfWeek(world.week).map((race, i) => planRace(world, race, taken, i));
  world.races = plans.map(p => p.made);
  for (const { made, riders } of plans) playerRiders(world, made, riders, awayFrom(placesOf(world), made.race.course)); // 名馬の騎手が全部決まってから
  fillRiders(world);
  world.bias = Object.fromEntries(world.races.flatMap(w => w.entries.map(e => [e.horseId, normal(r) * CONFIG.biasSd])));
  return world.races;
}

// 3連単の倍率をあとから出すために、計算した結果を少しだけ取っておく
const models = new Map<string, { o: Odds; alive: number[] }>(), votes = new Map<string, number[]>(); // votes=全馬の票の割合
const modelKey = (w: WeekRace, world: World, out: number[]) => `${world.seed}-${world.year}-${world.week}-${w.race.id}-${out.join()}`;

function model(w: WeekRace, world: World, out: number[]): { o: Odds; alive: number[] } {
  const alive = w.entries.map((_, i) => i).filter(i => !out.includes(i));
  const runners = alive.map(i => runnerOf(world, w, i));
  // 戦績を主に評価を決め、史実の人気が分かる名馬はそれに合わせる。取消のあとは、残った馬の割合で割り直す
  const hyoka = hyokaOf(w, world), ninki = ninkiOf(w, world), key = modelKey(w, world, []);
  if (out.length && !votes.has(key)) model(w, world, []);
  const share = (base: number[]): number[] => {
    if (out.length) { const v = votes.get(key)!, all = alive.reduce((a, i) => a + v[i]!, 0); return alive.map(i => v[i]! / all); }
    const own = hyoka(base), v = ninki ? ninki(own) : own; if (votes.size >= 20) votes.clear(); votes.set(key, v); return v;
  };
  const o = odds(runners, { ...w.race, going: w.going }, mix(w.seed, "odds"), { samples: CONFIG.odds.samples, bias: alive.map(i => world.bias[w.entries[i]!.horseId] ?? 0), share });
  if (models.size >= 20) models.clear();
  models.set(modelKey(w, world, out), { o, alive });
  return { o, alive };
}

/** 3連単の倍率。買った組と見ている組（元の馬番、0から）だけ返す */
export function trifectaOdds(w: WeekRace, world: World, combos: number[][], scratched = false): Record<string, number> {
  const out = scratched ? w.scratched : [], { o, alive } = models.get(modelKey(w, world, out)) ?? model(w, world, out);
  return Object.fromEntries(combos.flatMap(h => {
    const [i, j, l] = h.map(x => alive.indexOf(x)) as [number, number, number];
    return i >= 0 && j >= 0 && l >= 0 ? [[h.join("-"), o.trifecta(i, j, l)]] : [];
  }));
}

/** 倍率。取消があれば、抜いた後の表も作る。win などの位置は元の馬番のまま（抜けた馬は 0） */
export function computeOdds(w: WeekRace, world: World): { odds: OddsTable; oddsAfterScratch?: OddsTable } {
  const table = (out: number[]): OddsTable => {
    const { o, alive } = model(w, world, out), n = w.entries.length;
    const spread = (v: number[]) => { const a: number[] = Array(n).fill(0); alive.forEach((i, k) => (a[i] = v[k]!)); return a; };
    const pop = alive.map((_, k) => k).sort((a, b) => o.win[a]! - o.win[b]! || a - b), ranks: number[] = [];
    pop.forEach((k, at) => (ranks[k] = at + 1));
    const remap = (t: Record<string, number>) => Object.fromEntries(Object.entries(t).map(([k, v]) => [k.split("-").map(x => alive[+x]!).join("-"), v]));
    const exacta = Object.fromEntries(alive.flatMap((a, i) => alive.flatMap((b, j) => (i === j ? [] : [[`${a}-${b}`, o.exacta(i, j)]]))));
    return { places: o.places, win: spread(o.win), place: spread(o.place), quinella: remap(o.quinella), wide: remap(o.wide), exacta, trio: remap(o.trio), trifecta: {}, pop: spread(ranks) };
  };
  return { odds: table([]), ...(w.scratched.length ? { oddsAfterScratch: table(w.scratched) } : {}) };
}
