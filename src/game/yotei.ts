// 愛馬の予定：次走（Horse.nextRace）のあとに走るレースと、間の休養を1年先まで入れておく。
// 週の始まりに、走り終えた・出られなくなった分を外し、先頭を次走に移す。出られなくなったレースは kuzure に残して馬主に知らせる
import { CONFIG } from "../config";
import { conditionRaces, eligible, raceById, rank } from "../core/calendar";
import { stepWeek } from "../core/horse";
import { tire, tsukareStep } from "../core/ikusei";
import { wake } from "../core/kega";
import type { Horse, Race, Yotei } from "../core/types";
import { choices, type Choice } from "./next";
import { ROSEN } from "./rosen";
import { absWeek } from "./seed";
import { entered, need } from "./sewa";
import type { World } from "./types";

const Y = CONFIG.yotei;
export const isCondition = (id: string): boolean => conditionRaces().some(r => r.id === id);
const yearOf = (abs: number): number => Math.floor((abs - 1) / 52);
const weekOf = (abs: number): number => ((abs - 1) % 52) + 1;
/** prev より後で、いちばん早いその週 */
const after = (prev: number, week: number): number => prev + 1 + ((week - weekOf(prev + 1) + 52) % 52);

/** 決まっている次走の、通しの週。条件戦は、返事をした週の次の週に走る。今週走り終えた重賞は、次走から外れている */
export function nextAbs(world: World, h: Horse, id = h.nextRace): number | null {
  const race = id ? raceById(id) : undefined, abs = absWeek(world);
  if (!race) return null;
  if (isCondition(race.id)) return id === h.nextRace ? abs + +world.answered.includes(h.id) : abs + 1;
  return abs + ((race.week - world.week + 52) % 52);
}

const clean = (h: Horse): void => { if (!h.yotei?.length) delete h.yotei; if (h.mato && h.mato !== h.nextRace && !h.yotei?.some(y => y.id === h.mato)) delete h.mato; };
/** 予定を全部消す（引退・休止・手放したとき） */
export function kesu(h: Horse): void { delete h.yotei; delete h.mato; delete h.kuzure; }

function yasumi(h: Horse, abs: number, weeks: number): void {
  if (weeks <= 0) return;
  h.resting = true;
  h.restUntil = Math.max(h.restUntil, abs + weeks);
}

/** 今週の出走馬が決まったあと。枠に入れなかった馬の次走を外して知らせ、次の予定へ移す */
export function morenaoshi(world: World, h: Horse): void {
  const id = h.nextRace;
  if (!id || h.retired || h.paused || isCondition(id) || entered(world, h) || !world.races.some(w => w.race.id === id)) return;
  delete h.nextRace;
  (h.kuzure ??= []).push({ id, why: "waku" });
  susumeYotei(world, h);
}

/** 週の始まりに、予定を1つ進める */
export function susumeYotei(world: World, h: Horse): void {
  const abs = absWeek(world);
  if (h.kuzure) { h.kuzure = h.kuzure.filter(k => k.why !== "kyuyo"); if (!h.kuzure.length) delete h.kuzure; } // 馬主が休ませて外れた分は、その週だけ見せる
  if (h.retired || h.paused || (!h.nextRace && !h.yotei?.length)) return;
  const dame = (id: string, at: number): "kega" | "joken" | null => {
    const race = raceById(id);
    return h.restUntil > at ? "kega" : !race || !eligible(h, race, yearOf(at)) ? "joken" : null;
  };
  const lost = (id: string, why: "kega" | "joken") => { const race = raceById(id); if (race) (h.kuzure ??= []).push({ id, why }); };
  if (h.nextRace && !isCondition(h.nextRace) && h.yotei) { // 予定を組んだ馬だけ、早めに知らせる
    const why = dame(h.nextRace, nextAbs(world, h)!);
    if (why) { lost(h.nextRace, why); delete h.nextRace; }
  }
  while (!h.nextRace && h.yotei?.length) {
    const y = h.yotei.shift()!, why = y.abs < abs ? "joken" : dame(y.id, y.abs);
    if (why) { lost(y.id, why); continue; }
    h.nextRace = y.id;
    yasumi(h, abs, Math.min(y.rest ?? 0, y.abs - abs));
  }
  clean(h);
}

export interface Kumi { id: string; rest?: number }
/** 馬主が組んだ予定を入れる。次走を決めたあとに呼ぶ */
export function kumu(world: World, h: Horse, list: Kumi[], rest = 0, mato?: string | null): void {
  const abs = absWeek(world), first = nextAbs(world, h);
  need(list.length <= Y.max - 1, `予定は${Y.max}走までです`);
  need(first !== null || !list.length, "先に次走を決めてください");
  let prev = first ?? abs;
  const out: Yotei[] = list.map(k => {
    const race = raceById(k.id);
    need(race && !isCondition(k.id), "そのレースは予定に入れられません");
    const at = after(prev, race!.week), n = k.rest ?? 0;
    need(at <= abs + 52, "予定は1年先までです");
    need(eligible(h, race!, yearOf(at)), `${race!.name}には出られません`);
    need(n >= 0 && n <= at - prev - 1, "休養が、レースの間に入りません");
    prev = at;
    return { id: k.id, abs: at, ...(n && { rest: n }) };
  });
  if (rest) {
    need(first !== null && !entered(world, h) && rest <= first - abs, "休養が、次走までに入りません");
    yasumi(h, abs, rest);
  }
  if (out.length) h.yotei = out; else delete h.yotei;
  if (mato) h.mato = mato; else if (mato === null) delete h.mato;
  delete h.kuzure;
  clean(h);
}

// ---- 見せる形
/** この馬に合うか。◎〜×。調教師の見立ての文（芝とダートの向き、合う距離）と同じ物だけで決める */
export type Au = "◎" | "〇" | "△" | "×";
export function auOf(h: Horse, race: Race): Au {
  const a = h.aptitude, best = Math.max(a.turf, a.dirt), like = a[race.surface] >= best;
  const off = Math.max(0, a.minDistance - race.distance, race.distance - a.maxDistance);
  return like ? (off === 0 ? "◎" : off <= 200 ? "〇" : off <= 400 ? "△" : "×") : off === 0 ? "△" : "×";
}

export interface YoteiRow { race: Race; week: number; ahead: number; /** 前のレースとの間の週（中N週）。初めてのレースは null */ gap: number | null; /** 前に入れた休養 */ rest: number; au: Au; warn: boolean; /** 優先出走権がある */ right: boolean; mato: boolean; joken: boolean }
export interface YoteiView { rows: YoteiRow[]; /** 今週出走する（次走は変えられない） */ konshu: boolean }
/** 端末で組みかけの予定。next=次走、rest=次走の前の休養（まだ伝えていない分） */
export interface Shitagaki { next?: string | null; rest?: number; list?: Kumi[]; mato?: string | null }

/** 予定の並び。通しの週を付けて返す（出られない物、1年を超える物は落とす） */
function narabe(world: World, h: Horse, d: Shitagaki): { id: string; at: number; rest: number }[] {
  if (!h.nextRace && h.yotei?.length && d.next === undefined) h = { ...h, nextRace: h.yotei[0]!.id, yotei: h.yotei.slice(1) }; // 走り終えてから次の週までと、休ませた直後
  const abs = absWeek(world), id = d.next === undefined ? h.nextRace : d.next ?? undefined, first = nextAbs(world, h, id);
  if (!id || first === null) return [];
  const resting = h.resting && !h.hurt ? Math.max(0, h.restUntil - abs) : 0;
  const out = [{ id, at: first, rest: d.rest ?? (resting <= first - abs ? resting : 0) }];
  const list: Kumi[] = d.list ?? (d.next === undefined || d.next === h.nextRace ? h.yotei ?? [] : (h.yotei ?? []).filter(y => y.abs > first));
  for (const k of list) {
    const race = raceById(k.id), prev = out[out.length - 1]!.at;
    if (!race || isCondition(k.id)) continue;
    const at = after(prev, race.week);
    if (at > abs + 52 || !eligible(h, race, yearOf(at))) continue;
    out.push({ id: k.id, at, rest: Math.min(k.rest ?? 0, at - prev - 1) });
  }
  return out;
}

/** 予定どおりに走ったら、それぞれのレースのころに疲れが残りそうか */
function tsukare(world: World, h: Horse, plan: { id: string; at: number; rest: number }[]): boolean[] {
  const abs = absWeek(world), c: Horse = { ...h, aptitude: { ...h.aptitude } }, out: boolean[] = [];
  let now = abs;
  for (const [i, p] of plan.entries()) {
    if (i || p.rest) { const n = i ? p.rest : Math.max(p.rest, 0); if (n > 0) { c.resting = true; c.restUntil = Math.max(c.restUntil, now + (i ? 1 : 0) + n); } }
    while (now < p.at) { now++; stepWeek(c, now, () => 0.5); wake(c, now); }
    out.push(tsukareStep(c.fatigue) >= 2);
    const race = raceById(p.id)!;
    tire(c, now, { g1: rank(race.grade) === 1, distance: race.distance, trip: CONFIG.ikusei.far.includes(race.course) ? 1 : 0 });
    c.lastRun = now;
  }
  return out;
}

const started = (h: Horse): boolean => h.records.some(r => r.status !== "scratch" && r.status !== "exclude");

export function yoteiView(world: World, id: string, d: Shitagaki = {}): YoteiView {
  const h = world.horses[id]!, abs = absWeek(world), plan = narabe(world, h, d), warn = tsukare(world, h, plan), mato = d.mato === undefined ? h.mato : d.mato;
  return {
    konshu: entered(world, h) || (!!h.nextRace && isCondition(h.nextRace) && !world.answered.includes(h.id)),
    rows: plan.map((p, i) => {
      const race = raceById(p.id)!;
      return { race: { ...race, week: weekOf(p.at) }, week: weekOf(p.at), ahead: p.at - abs, gap: i ? p.at - plan[i - 1]!.at - 1 : started(h) ? Math.max(0, p.at - h.lastRun - 1) : null, rest: p.rest, au: auOf(h, race), warn: warn[i]!, right: h.rights.includes(p.id), mato: mato === p.id, joken: isCondition(p.id) };
    }),
  };
}

/** 全頭の一覧と予定表に使う短い形 */
export interface YoteiKun { id: string; name: string; grade: string; course: string; surface: Race["surface"]; distance: number; week: number; ahead: number; rest: number; mato: boolean }
export function yoteiKun(world: World, h: Horse): YoteiKun[] {
  return narabe(world, h, {}).map(p => { const r = raceById(p.id)!; return { id: r.id, name: r.name, grade: r.grade, course: r.course, surface: r.surface, distance: r.distance, week: weekOf(p.at), ahead: p.at - absWeek(world), rest: p.rest, mato: h.mato === p.id }; });
}
const WHY = { kega: "休みが明けていません", joken: "出る条件に合わなくなりました", waku: "登録が多く、出走枠に入れませんでした（優先出走権と獲得賞金の順）", kyuyo: "休養と重なりました" } as const;
/** 出られなくなったレースの知らせ */
export const kuzureView = (h: Horse): { name: string; why: string }[] => (h.kuzure ?? []).flatMap(k => { const r = raceById(k.id); return r ? [{ name: r.name, why: WHY[k.why] }] : []; });

// ---- 路線と、おまかせ
/** 間に入れる休養。疲れが残りそうなら、残らなくなるいちばん短い週にする */
function jidoRest(world: World, h: Horse, plan: { id: string; at: number; rest: number }[]): void {
  for (let i = 0; i < plan.length; i++) for (const n of Y.rests) {
    const room = i ? plan[i]!.at - plan[i - 1]!.at - 1 : entered(world, h) ? 0 : plan[i]!.at - absWeek(world);
    if (n > room) break;
    plan[i]!.rest = n;
    if (!tsukare(world, h, plan.slice(0, i + 1))[i]) break;
  }
}
const kumiOf = (plan: { id: string; rest: number }[]): Kumi[] => plan.map(p => ({ id: p.id, ...(p.rest && { rest: p.rest }) }));

export interface RosenView { ban: string; name: string; note: string; au: Au | ""; /** 走れるレース。先頭が次走になるときは next に入る */ next: string; rest: number; list: Kumi[] }
const RANK: Record<Au, number> = { "◎": 3, "〇": 2, "△": 1, "×": 0 };

/** 次走を残したまま、names の順に走れる物を並べる */
function kumiai(world: World, h: Horse, all: Choice[], ids: string[]): { next: string; rest: number; list: Kumi[] } | null {
  const abs = absWeek(world), now = h.nextRace, first = nextAbs(world, h);
  const got = ids.flatMap(id => { const c = all.filter(x => x.race.id === id).sort((a, b) => a.ahead - b.ahead)[0]; return c ? [{ id, at: abs + c.ahead, rest: 0 }] : []; }).sort((a, b) => a.at - b.at);
  if (!got.length) return null;
  const head = now && first !== null && first < got[0]!.at && now !== got[0]!.id ? [{ id: now, at: first, rest: 0 }] : [];
  const plan = [...head, ...got].slice(0, Y.max);
  jidoRest(world, h, plan);
  return { next: plan[0]!.id, rest: plan[0]!.rest, list: kumiOf(plan.slice(1)) };
}

/** 選べる路線。この馬に合う順。最後に、馬主が残した路線 */
export function rosenView(world: World, id: string, no = 0): RosenView[] {
  const h = world.horses[id]!, all = choices(world, h), byName = new Map(all.map(c => [c.race.name, c.race.id]));
  const make = (ban: string, name: string, note: string, ids: string[]): RosenView[] => {
    const k = kumiai(world, h, all, ids);
    if (!k) return [];
    const rows = ids.flatMap(x => { const r = raceById(x); return r && all.some(c => c.race.id === x) ? [RANK[auOf(h, r)]] : []; }), v = rows.reduce((a, b) => a + b, 0) / rows.length;
    return [{ ban, name, note, au: v >= 2.5 ? "◎" : v >= 1.6 ? "〇" : v >= 0.8 ? "△" : "×", ...k }];
  };
  const list = ROSEN.flatMap(r => make(r.name, r.name, r.note, r.races.flatMap(n => byName.get(n) ?? []))).filter(r => r.list.length || r.next !== h.nextRace);
  const own = (world.owners[no]?.rosen ?? []).flatMap((r, i) => make(`o${i}`, r.name, "自分で残した路線", r.ids).map(x => ({ ...x, au: x.au })));
  return [...list.sort((a, b) => RANK[b.au as Au] - RANK[a.au as Au] || b.list.length - a.list.length), ...own];
}

/** 厩舎に任せる：次走のあと、間をあけながら、いちばん合うレースを足していく */
export function omakase(world: World, id: string): { next: string; rest: number; list: Kumi[] } | null {
  const h = world.horses[id]!, all = choices(world, h), abs = absWeek(world), first = nextAbs(world, h), top = all[0];
  if (!top && first === null) return null;
  const plan = [h.nextRace && first !== null ? { id: h.nextRace, at: first, rest: 0 } : { id: top!.race.id, at: abs + top!.ahead, rest: 0 }];
  for (let i = 1; i < Y.auto; i++) {
    const prev = plan[i - 1]!.at - abs;
    const can = all.filter(x => !isCondition(x.race.id) && x.ahead - prev >= Y.gap[0]! && x.ahead <= Y.ahead && RANK[auOf(h, x.race)] >= 2), near = can.filter(x => x.ahead - prev <= Y.gap[1]!);
    const first = Math.min(...can.map(x => x.ahead)), c = (near.length ? near : can.filter(x => x.ahead === first)).sort((a, b) => (a.score - a.ahead * 0.25) - (b.score - b.ahead * 0.25) || a.ahead - b.ahead)[0]; // 手頃な間隔に無ければ、次にある物まで待つ
    if (!c) break;
    plan.push({ id: c.race.id, at: abs + c.ahead, rest: 0 });
  }
  jidoRest(world, h, plan);
  return { next: plan[0]!.id, rest: plan[0]!.rest, list: kumiOf(plan.slice(1)) };
}

/** 路線を残す・消す */
export function nokosu(o: { rosen?: { name: string; ids: string[] }[] }, name: string, ids: string[]): void {
  need(ids.length > 1 && ids.length <= Y.max && ids.every(id => raceById(id) && !isCondition(id)), "重賞が2つ以上いります");
  need(name.trim(), "名前がありません");
  need((o.rosen ?? []).length < Y.keep, `残せる路線は${Y.keep}つまでです`);
  o.rosen = [...(o.rosen ?? []), { name: name.trim(), ids }];
}
