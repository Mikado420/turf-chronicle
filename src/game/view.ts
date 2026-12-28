// 画面に渡す形。隠す値（能力、個性、調子、疲れ、成長）はここで言葉と評価に変える
import coats from "../data/coats.json";
import lines from "../data/lines.json";
import names from "../data/names.json";
import { raceById, wins } from "../core/calendar";
import { rating, statsNow, styleOf, traitValues } from "../core/horse";
import type { Horse, Race } from "../core/types";
import { ASHI_AFTER, KEGA, KYUSHI, KYUYO, say, taishitsuText, tsukareText } from "./kotoba";
import { choices, type Reason } from "./next";
import { ME } from "./owner";
import { absWeek, mix } from "./seed";
import { ageNow, clockOf, roadsOf, sodanOf } from "./sewa";
import type { Entry, HorseView, Mark, OddsTable, Offer, World } from "./types";

// 毛色。名馬は実際の色、ほかは実際の割合に近い抽選
const COAT_RATE: [string, number][] = [["鹿毛", 0.47], ["栗毛", 0.72], ["黒鹿毛", 0.86], ["青鹿毛", 0.915], ["青毛", 0.925], ["栃栗毛", 0.93], ["芦毛", 1]];
export function coatOf(h: Horse): string {
  const u = (mix(h.id, "coat") % 10007) / 10007;
  return (h.kind === "legend" && (coats as Record<string, string>)[h.name]) || COAT_RATE.find(c => u < c[1])![0];
}

type Text = string | string[];
const pick = (v: Text, ...seed: (string | number)[]): string => (Array.isArray(v) ? v[(mix(...seed) >>> 0) % v.length]! : v);
const SEX = { male: "牡", female: "牝", gelding: "セ" } as const;

/** 調教師の様子の報告。疲れは言葉だけで伝える */
function report(world: World, h: Horse): string {
  const abs = absWeek(world), wait = h.restUntil - abs, L = lines.report;
  if (h.paused) return say(KYUSHI, h.id, abs);
  if (wait > 0) return (h.hurt ? say(KEGA, h.id, abs).replace("{k}", h.hurt.type) : h.resting ? say(KYUYO, h.id, abs) : pick(L.rest, h.id, abs)).replace("{w}", String(wait));
  const last = h.records[h.records.length - 1], recent = last && (world.year - last.year) * 52 + world.week - last.week === 1;
  const note = recent ? (last.status === "stop" || last.status === "fall" ? last.status : last.place === 1 ? "won" : last.note && last.note in L ? (last.note as keyof typeof L) : last.place && last.place > 5 ? "lost" : null) : null;
  return (note ? pick(L[note], h.id, abs, "last") : "") + tsukareText(world, h) + (h.leg && !sodanOf(world, h) ? say(ASHI_AFTER, h.id, abs) : "") + taishitsuText(world, h);
}

/** 持ち馬と牧場の馬だけ full にする（評価と様子を付ける）。no=見る人の番号 */
export function horseView(world: World, h: Horse, full = false, no = ME): HorseView {
  const starts = h.records.filter(r => r.status !== "scratch" && r.status !== "exclude").length;
  const mine = !!h.ownerId && world.owners[no]?.id === h.ownerId;
  const view: HorseView = {
    id: h.id, name: h.name, sex: SEX[h.sex], age: ageNow(world, h), style: styleOf(h), body: h.body, bodyDiff: h.bodyDiff,
    coat: coatOf(h) === "芦毛" || coatOf(h) === "白毛" ? 3 : /[黒青]/.test(coatOf(h)) ? 2 : 1, coatName: coatOf(h), records: h.records.map(r => ({ ...r })), starts, wins: wins(h), earnings: h.earnings, mine,
  };
  if (!full && !mine) return view;
  const s = statsNow(h, ...clockOf(world, h));
  view.rating = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, rating(v, starts, mix(h.id, k))])) as NonNullable<HorseView["rating"]>;
  const force = traitValues(h);
  view.known = h.traitsKnown.map(key => ({ key, text: pick(lines.trait[key][((force[key] ?? 0) > 0) !== (key === "temper") ? 0 : 1]!, h.id, key) }));
  if (mine) {
    view.trainer = names.trainer[(mix(h.id, "trainer") >>> 0) % names.trainer.length]!;
    view.report = report(world, h);
    view.policy = h.policy;
    view.price = h.price;
    view.sire = world.owners.find(o => o.id === h.ownerId)?.sires?.[h.id];
    if (h.nextRace) view.next = raceById(h.nextRace)?.name;
    if (h.restUntil > absWeek(world)) view.restUntil = h.restUntil;
    view.gear = h.gear; view.resting = !!h.resting; view.paused = !!h.paused; view.skillUsed = h.skillWeek === absWeek(world);
    view.ask = sodanOf(world, h) ?? undefined;
    view.roads = roadsOf(world, h);
    view.opinion = recommend(world, h.id)[0]?.text ?? pick(lines.next.rest, h.id, absWeek(world));
  }
  return view;
}

export interface Recommend { race: Race; ahead: number; text: string }
const line = (reason: Reason, race: Race, ...seed: (string | number)[]) => pick(lines.next[reason], ...seed).replace("{g}", (race.trial && raceById(race.trial.race)?.name) || race.name);

/** おすすめの次走（3つ） */
export function recommend(world: World, horseId: string, count = 3): Recommend[] {
  const h = world.horses[horseId]!;
  return choices(world, h).slice(0, count).map(c => ({ race: c.race, ahead: c.ahead, text: line(c.reason, c.race, horseId, c.race.id) }));
}

/** 開催日程から選ぶときの一覧（早い順） */
export const schedule = (world: World, horseId: string): { race: Race; ahead: number }[] =>
  choices(world, world.horses[horseId]!).map(c => ({ race: c.race, ahead: c.ahead })).sort((a, b) => a.ahead - b.ahead);

export interface EntryView { n: number; horse: HorseView; weight: number; hint?: Entry["hint"]; mark: Mark; out: boolean; odds?: { win: number; place: number; pop: number } }
export interface RaceView { race: Race; going: number; watch: string; places?: number; quinella?: OddsTable["quinella"]; entries: EntryView[] }

export function weekView(world: World, no = ME): RaceView[] {
  return world.races.map(w => {
    // 取消は締め切りの後で知らせる
    const late = world.phase === "race" || world.phase === "result", od = (late && w.oddsAfterScratch) || w.odds;
    return {
      race: w.race, going: w.going, watch: w.watch ?? "skip", places: od?.places, quinella: od?.quinella,
      entries: w.entries.map((e, i) => ({
        n: i + 1, horse: horseView(world, world.horses[e.horseId]!, false, no), weight: e.weight, hint: e.hint, mark: world.owners[no]?.marks[w.race.id]?.[i] ?? "",
        out: late && (w.excluded.includes(i) || w.scratched.includes(i)), ...(od && { odds: { win: od.win[i]!, place: od.place[i]!, pop: od.pop[i]! } }),
      })),
    };
  });
}

export const marketView = (world: World, no = ME): HorseView[] => (world.owners[no]?.market ?? []).map((x: Offer) => ({ ...horseView(world, x.horse, true, no), price: x.price, sire: x.sire, opinion: x.comment }));

export const stableView = (world: World, no = ME): HorseView[] => Object.values(world.horses).filter(h => h.ownerId && h.ownerId === world.owners[no]?.id && !h.retired).map(h => horseView(world, h, true, no));
