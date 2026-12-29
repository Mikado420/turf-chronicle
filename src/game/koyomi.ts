// 名馬の暦。史実の日程（saigen・nittei）と戦績（senreki）を、ゲームの年と週に直す
import { CONFIG } from "../config";
import { monthOf, raceById, RACES, racesOfWeek } from "../core/calendar";
import type { Horse, RunRecord } from "../core/types";
import nitteiData from "../data/nittei.json";
import { MEIBA, toHorse, type Meiba, type Saigen, type SaigenHorse, type Senreki, type yearLoader } from "./data";
import { award } from "./imyo";
import { absWeek } from "./seed";
import type { World } from "./types";

const K = CONFIG.koyomi;
const GUESTS = new Set(MEIBA.filter(m => m.guest).map(m => m.id));
const NITTEI = nitteiData as unknown as Record<string, [string, number][]>;

// ---- 年ごとのファイルの置き場。画面は loadYear で先に読み、テストと道具は readBy で読み方を渡す
const held = new Map<string, unknown>(), plans = new Map<number, Plan>();
let reader: ((path: string) => unknown) | undefined;
export function readBy(f: (path: string) => unknown): void { reader = f; }
function file<T>(path: string): T {
  if (!held.has(path)) {
    if (!reader) throw new Error("史実のデータを読めていません");
    held.set(path, reader(path));
  }
  return held.get(path) as T;
}
const SHOTAI = "senreki/shotai.json", saigenPath = (y: number) => `saigen/${y}.json`, senrekiPath = (b: number) => `senreki/${b}.json`;

/** ゲームの年は通しで数える（2023年の次は2024）。ここで何周目の何年かに直す */
export function calendarOf(year: number): { lap: number; year: number } {
  const lap = Math.floor((year - K.first) / K.lap);
  return { lap: lap + 1, year: year - lap * K.lap };
}
/** その年に走る世代。周が2つ重なる年は、新しい周が先 */
function lapsOf(year: number): { shift: number; year: number }[] {
  const now = calendarOf(year), shift = year - now.year, out = [{ shift, year: now.year }];
  if (now.lap > 1 && now.year + K.lap <= K.last) out.push({ shift: shift - K.lap, year: now.year + K.lap });
  return out;
}
const bornIn = new Map<number, Meiba[]>();
function bornOf(year: number): Meiba[] {
  if (!bornIn.size) for (const m of MEIBA) if (!m.guest) bornIn.set(m.born, [...(bornIn.get(m.born) ?? []), m]);
  return bornIn.get(year) ?? [];
}
/** 2〜9歳の世代の生まれ年 */
const births = (year: number): number[] => Array.from({ length: 8 }, (_, i) => year - 9 + i).filter(b => bornOf(b).length);
const pathsOf = (year: number): string[] => [SHOTAI, ...lapsOf(year).flatMap(l => [saigenPath(l.year), ...births(l.year).map(senrekiPath)])];
export const hasYear = (year: number): boolean => !!reader || pathsOf(year).every(p => held.has(p));
/** その年に要るファイルを読んでおく */
export async function loadYear(from: ReturnType<typeof yearLoader>, year: number): Promise<void> {
  held.set(SHOTAI, await from.shotai());
  await Promise.all(lapsOf(year).flatMap(l => [
    from.saigen(l.year).then(x => held.set(saigenPath(l.year), x)),
    ...births(l.year).map(b => from.senreki(b).then(x => held.set(senrekiPath(b), x))),
  ]));
}

// ---- 週と月
export const monthAt = (week: number): number => { for (let w = week; w >= 1; w--) { const r = racesOfWeek(w)[0]; if (r) return monthOf(r); } return 1; };
const weeksIn = new Map<number, number[]>();
/** 実際の月日を、ゲームの週に直す */
export function weekOf(month: number, day: number): number {
  if (!weeksIn.size) for (let w = 1; w <= 52; w++) weeksIn.set(monthAt(w), [...(weeksIn.get(monthAt(w)) ?? []), w]);
  const list = weeksIn.get(month)!;
  return list[Math.min(list.length - 1, Math.floor(((day - 1) / 31) * list.length))]!;
}

// ---- 戦績の1行
const HOME = ["札幌", "函館", "福島", "新潟", "東京", "府中", "中山", "中京", "京都", "阪神", "小倉", "大井", "川崎", "船橋", "浦和", "園田", "姫路", "名古屋", "笠松", "金沢", "盛岡", "水沢", "高知", "佐賀", "門別", "旭川", "帯広", "岩見沢", "北見", "三条", "上山", "宇都宮", "足利", "高崎", "荒尾", "中津", "福山", "益田", "紀三井寺", "春木"];
type Row = Senreki[string][number];
const text = (v: Row[number] | undefined): string => String(v ?? "").normalize("NFKC").trim();
const isAbroad = (row: Row): boolean => { const place = text(row[3]); return !!place && !HOME.some(x => place.includes(x)); };
const gradeOf = (v: Row[number] | undefined): string => text(v).replace(/^(?:JRA)?(G|Jpn)(III|II|I)$/, (_, g: string, n: string) => g + n.length);
function statusOf(v: Row[number] | undefined): Pick<RunRecord, "place" | "status"> {
  const t = text(v), n = parseInt(t, 10);
  if (n > 0) return { place: n, status: "ok" };
  return { place: null, status: /取/.test(t) ? "scratch" : /除/.test(t) ? "exclude" : /落/.test(t) ? "fall" : "stop" };
}
/** 史実の1走。raceId は空にして、ゲームで走ったレースと分ける */
function recordOf(row: Row, year: number, week: number): RunRecord {
  const num = (i: number) => (Number.isFinite(Number(row[i])) ? Number(row[i]) : 0);
  const place = text(row[3]), going = ["良", "稍", "重", "不"].findIndex(g => text(row[8]).startsWith(g)), status = statusOf(row[11]);
  return {
    raceId: "", name: text(row[4]), grade: gradeOf(row[5]), year, week, surface: text(row[6]).includes("ダ") ? "dirt" : "turf", distance: num(7), ...status, margin: Math.max(0, num(12)), corners: [], last3f: num(14), last3fRank: 0,
    course: place === "府中" ? "東京" : place, ...(going >= 0 && { going }), ...(num(9) && { field: num(9) }), ...(num(10) && { pop: num(10) }), ...(status.place === 1 && { beat: Math.abs(num(12)) }),
  };
}
const dateOf = (row: Row): number => Number(row[1]) * 100 + Number(row[2]);

// ---- 1年分の日程
export interface Past { id: string; record: RunRecord; abroad: boolean }
export interface Trip { place: string; from: number; to: number }
export interface Plan {
  races: Map<string, { ids: string[]; n?: number; past?: { key: string; H: SaigenHorse[]; tm?: number; going?: number } }>; // 名馬の出走、史実の頭数、再現の材料（key="1999有馬記念"。周が重なる年は新しい周）
  past: Map<number, Past[]>;                         // 週ごとの、走らせずに戦績へ書く分
  trips: Map<string, Trip[]>; last: Map<string, number>; // 海外にいる週と、この年で引退する馬の最後の週
  dates: Map<string, number>;                        // 招待馬|レース → 月日
  loose: number;                                     // 戦績に同じ日の行がない出走の数（データの検査用）
}
interface Run { race: string; week: number; date?: number }

export function planOf(year: number): Plan {
  const old = plans.get(year);
  if (old) return old;
  const plan: Plan = { races: new Map(), past: new Map(), trips: new Map(), last: new Map(), dates: new Map(), loose: 0 };
  for (const lap of lapsOf(year)) {
    const runs = new Map<string, Run[]>();
    const enter = (id: string, race: string, date?: number) => {
      const r = raceById(race)!, slot = plan.races.get(race)!;
      if (slot.ids.length >= r.max) return; // 周が重なって入りきらない分
      slot.ids.push(id);
      runs.set(id, [...(runs.get(id) ?? []), { race, week: r.week, ...(date && { date }) }]);
      if (date) plan.dates.set(`${id}|${race}`, date);
    };
    for (const s of file<Saigen[]>(saigenPath(lap.year))) {
      if (!plan.races.has(s.race)) plan.races.set(s.race, { ids: [], n: s.n, past: { key: lap.year + s.name, H: s.H, tm: s.tm, going: s.R.going } });
      for (const h of s.H) if (h.id) enter(h.id, s.race, s.md[0] * 100 + s.md[1]);
    }
    for (const [key, list] of Object.entries(NITTEI)) {
      const [y, name] = key.split("|");
      if (Number(y) !== lap.year) continue;
      const race = raceById(name!) ?? RACES.find(r => r.name === name);
      if (!race) throw new Error(`nittei のレースがありません：${key}`);
      if (!plan.races.has(race.id)) plan.races.set(race.id, { ids: [], past: { key: lap.year + race.name, H: list.map(([id, o]) => ({ id, o }) as SaigenHorse) } });
      for (const [id] of list) enter(id, race.id);
    }
    for (const b of births(lap.year)) {
      const book = file<Senreki>(senrekiPath(b));
      for (const m of bornOf(b)) addHorse(plan, m.id, book[m.id] ?? [], runs.get(m.id) ?? [], lap.year, year);
    }
  }
  plans.set(year, plan);
  return plan;
}

/** 1頭の1年：出走しない行を週に置き、海外にいる週と引退の週を決める */
function addHorse(plan: Plan, id: string, all: Row[], runs: Run[], from: number, year: number): void {
  const rows = all.filter(r => Number(r[0]) === from).sort((a, b) => dateOf(a) - dateOf(b)), left: Row[] = [], used = new Set<Run>();
  for (const row of rows) {
    const hit = isAbroad(row) ? undefined : runs.find(r => r.date === dateOf(row) && !used.has(r));
    if (hit) used.add(hit); else left.push(row);
  }
  for (const run of runs) if (!used.has(run)) { // 日付のない出走（nittei）は、名前か月で当てる
    const race = raceById(run.race)!, home = left.filter(r => !isAbroad(r));
    const row = home.find(r => text(r[4]) === text(race.name)) ?? (run.date ? undefined : home.find(r => Math.abs(Number(r[1]) - monthOf(race)) <= 1 && /^(G|Jpn)/.test(gradeOf(r[5]))));
    if (row) { left.splice(left.indexOf(row), 1); run.date ??= dateOf(row); } else { plan.loose++; run.date ??= monthOf(race) * 100 + 15; }
  }
  const events: { week: number; place?: string }[] = runs.map(r => ({ week: r.week }));
  // 今と時期が大きく違うレース（7月の高松宮杯など）は、前後の順番を決めるのに使わない
  const busy = new Set(runs.map(r => r.week)), steady = runs.filter(r => Math.abs(weekOf(Math.floor(r.date! / 100), r.date! % 100) - r.week) <= K.shiftWeeks);
  let prev = 0;
  for (const row of left) {
    // 前後の出走と順番が入れ替わらない、いちばん近い空いた週に置く
    const date = dateOf(row), near = weekOf(Number(row[1]), Number(row[2]));
    const lo = Math.max(prev, ...steady.filter(r => r.date! < date).map(r => r.week)), hi = Math.min(53, ...steady.filter(r => r.date! > date).map(r => r.week));
    const free = Array.from({ length: 52 }, (_, i) => i + 1).filter(w => !busy.has(w)).sort((x, y) => Math.abs(x - near) - Math.abs(y - near) || x - y);
    const week = prev = free.find(w => lo < w && w < hi) ?? free[0]!;
    busy.add(week);
    const abroad = isAbroad(row);
    plan.past.set(week, [...(plan.past.get(week) ?? []), { id, record: recordOf(row, year, week), abroad }]);
    events.push({ week, ...(abroad && { place: text(row[3]) }) });
  }
  events.sort((a, b) => a.week - b.week);
  const trips: Trip[] = events.flatMap((e, i) => {
    if (!e.place) return [];
    const prev = events[i - 1], next = events[i + 1];
    const stay = next?.place && next.week - e.week <= K.trip.stay;
    return [{ place: e.place, from: Math.max(1, prev ? Math.min(e.week, prev.week + 1) : 1, e.week - K.trip.before), to: stay ? next.week : Math.max(e.week, Math.min(52, e.week + K.trip.after, next ? next.week - 1 : 52)) }];
  });
  if (trips.length) plan.trips.set(id, trips);
  if (Math.max(from * +!!runs.length, 0, ...all.map(r => Number(r[0]))) <= from) plan.last.set(id, Math.max(0, ...events.map(e => e.week)));
}

/** 名馬の生涯の戦績（異名の検査に使う） */
export function careerOf(m: Meiba): Horse {
  const rows = file<Senreki>(m.guest ? SHOTAI : senrekiPath(m.born))[m.id] ?? [];
  const records = [...rows].sort((x, y) => Number(x[0]) - Number(y[0]) || dateOf(x) - dateOf(y)).map(r => recordOf(r, Number(r[0]), weekOf(Number(r[1]), Number(r[2]))));
  return { ...toHorse(m), records, retired: true };
}

/** その年に入る名馬。first＝世界の始まり。2周目の1年目も同じ（2〜9歳の全頭と、それまでの戦績） */
export function arrivals(year: number, first = false): Horse[] {
  return lapsOf(year).flatMap(lap => births(lap.year).filter(b => first || lap.year === K.first || lap.year - b === 2).flatMap(b => {
    const book = file<Senreki>(senrekiPath(b));
    return bornOf(b).flatMap(m => {
      const rows = book[m.id] ?? [], past = rows.filter(r => Number(r[0]) < lap.year);
      if (past.length && past.length === rows.length) return []; // もう引退している
      const records = past.sort((x, y) => Number(x[0]) - Number(y[0]) || dateOf(x) - dateOf(y)).map(r => recordOf(r, Number(r[0]) + lap.shift, weekOf(Number(r[1]), Number(r[2]))));
      return [moved(m, lap.shift, records, year)];
    });
  }));
}
function moved(m: Meiba, shift: number, records: RunRecord[], year: number): Horse {
  const h = toHorse(m), last = records[records.length - 1];
  h.birthYear += shift;
  if (h.breed) h.breed = { from: h.breed.from + shift, to: h.breed.to && h.breed.to + shift };
  const moved: Horse = { ...h, records, lastRun: last ? absWeek(last) : absWeek({ year, week: 1 }) - 52 };
  award(undefined, moved);
  return moved;
}

/** 週の始め：海外にいる名馬に印を付け、招待馬を日本で走る週だけ入れる */
export function openWeek(world: World): void {
  const plan = planOf(world.year), { week } = world, lap = calendarOf(world.year);
  for (const h of Object.values(world.horses)) if (h.kind === "legend") {
    if (GUESTS.has(h.id)) { // 前に来たときの成績は残しておく
      (world.guests ??= {})[h.id] = h.records.filter(r => r.raceId);
      delete world.horses[h.id];
      continue;
    }
    const trip = plan.trips.get(h.id)?.find(t => t.from <= week && week <= t.to);
    if (trip) h.abroad = { place: trip.place, until: absWeek({ year: world.year, week: trip.to }) }; else delete h.abroad;
  }
  for (const race of racesOfWeek(week)) for (const id of plan.races.get(race.id)?.ids ?? []) if (GUESTS.has(id)) {
    const m = MEIBA.find(x => x.id === id)!, shift = world.year - lap.year, date = plan.dates.get(`${id}|${race.id}`) ?? 1300;
    const past = (file<Senreki>(SHOTAI)[id] ?? []).filter(r => Number(r[0]) < lap.year || (Number(r[0]) === lap.year && dateOf(r) < date)).map(r => recordOf(r, Number(r[0]) + shift, weekOf(Number(r[1]), Number(r[2]))));
    const runs = (world.guests?.[id] ?? []).filter(r => r.year >= m.born + shift);
    world.horses[id] = moved(m, shift, [...past, ...runs].sort((a, b) => absWeek(a) - absWeek(b)), world.year);
  }
}

/** 週の終わり：走らせないレースを戦績に書き、最後の出走を終えた名馬を引退させる */
export function closeKoyomi(world: World): void {
  const plan = planOf(world.year), abs = absWeek(world);
  for (const { id, record, abroad } of plan.past.get(world.week) ?? []) {
    const h = world.horses[id];
    if (!h) continue;
    h.records.push({ ...record });
    award(world, h);
    if (record.status !== "scratch" && record.status !== "exclude") h.lastRun = abs;
    if (abroad && record.place === 1 && record.grade === "G1" && world.owners.length) (world.pending ??= []).push({ horseId: id, kind: "abroad", name: h.name, race: record.name });
  }
  for (const h of Object.values(world.horses)) if (h.kind === "legend" && (plan.last.get(h.id) ?? 99) <= world.week) h.retired = true;
}
