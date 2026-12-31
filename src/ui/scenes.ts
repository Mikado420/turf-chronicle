// 開発中の確認用。仮の進み具合を作る（保存はしない）
import { RACES } from "../core/calendar";
import { ownerAt } from "../game/owner";
import { apply, isFirstWeek, newWorld } from "../game/game";
import { absWeek } from "../game/seed";
import { coatOf } from "../game/keiro";
import { weekOf } from "../game/koyomi";
import { autoWeek } from "../game/run";
import { monthAt, withOdds } from "../game/week";
import type { World } from "../game/types";
import { planWeek } from "../game/entries";
import { assignJockeys, recommendJockeys } from "../game/hito";
import { IMYO } from "../game/data";
import { nextRows } from "../game/stable";
import { omakase } from "../game/yotei";
import { autoYear } from "./auto";
import { BOKUJO, bokujoWorld } from "./scenes-bokujo";
import { kirokuWorld } from "./scenes-kiroku";
import { netOf } from "./scenes-net";
import type { Net } from "./tsunagu";
import type { KirokuTab } from "./gamen/Kiroku";
import type { Page, View } from "./gamen/Aiba";
import type { ForecastStart } from "./gamen/Yoso";
import type { RaceStart } from "./RaceView";
import type { ResultStart } from "./Result";
import type { CmStart } from "./Cm";

interface Scene { screen: "title" | "owner" | "game"; world: World | null; start?: ForecastStart; race?: RaceStart; result?: ResultStart; cm?: CmStart; settings?: boolean | "hikitsugi"; net?: Net }

/** 見本と同じ名前の愛馬が1頭いる状態。同じ名前の架空馬がいたら、そちらを変えておく */
function firstWeek(): World {
  const rivals = newWorld(1);
  for (let i = 0; i < 52; i++) autoWeek(rivals); // 近走のある馬を並べるため、1年進めておく
  const world = apply(rivals, { type: "newGame", name: "みかど", silk: SILK }), name = "アサギリロード";
  for (const h of Object.values(world.horses)) if (h.name === name) h.name = "アサギリコード";
  world.week = weekOf(6, 1); // 2歳がその場で入厩できる月
  planWeek(world);
  return apply(world, { type: "buy", offer: ownerAt(world).market.findIndex(x => world.year - x.horse.birthYear === 2 && x.price <= 3000), name });
}

/** 重賞が多く、18頭立てのGⅠがある週で、愛馬が出ている状態 */
function raceWeek(at?: number): { world: World; own: number } {
  const world = firstWeek();
  const count = (week: number) => RACES.filter(r => r.week === week).length;
  const big = RACES.filter(r => r.grade === "G1" && r.max === 18).sort((a, b) => count(b.week) - count(a.week) || a.week - b.week)[0]!;
  world.week = at ?? big.week;
  planWeek(world);
  world.races.forEach(w => withOdds(world, w));
  const main = world.races[world.races.length - 1]!, own = 6;
  const horse = Object.values(world.horses).find(h => h.ownerId === ownerAt(world).id)!;
  horse.records = world.horses[main.entries[own]!.horseId]!.records;
  main.entries[own] = { horseId: horse.id, weight: main.entries[own]!.weight };
  assignJockeys(world, main); // 入れ替えた愛馬にも騎手を付ける
  return { world, own };
}

const SILK = { pattern: 2, base: 3, accent: 4 };

/** ?shirushi=1：友達の馬・名馬・史実馬・異名が混ざった状態（しるしの見え方の確認用） */
function shirushi(world: World) {
  const me = ownerAt(world); ["sakachan", "米津検死", "レジあいす"].forEach((name, k) => world.owners.push({ ...structuredClone(me), id: `o-t${k}`, name, silk: { pattern: k, base: k + 1, accent: 4 } }));
  const kachi = (h: World["horses"][string], race: string) => { h.records = [...h.records, { ...h.records.at(-1)!, year: world.year - 1, week: 40, name: race, grade: "G1", place: 1, margin: 0 }]; };
  world.races.forEach((w, r) => {
    const put = (i: number, f: (h: World["horses"][string]) => void) => { const h = world.horses[w.entries[i]?.horseId ?? ""]; if (h && h.kind !== "player") f(h); };
    const last = r === world.races.length - 1;
    [1, 3, 11].forEach((i, k) => { if (last || k === r % 3 || (r === 1 && k)) put(i, h => { h.kind = "player"; h.ownerId = `o-t${k}`; h.title = ["春秋のグランプリ王", "重賞三連勝の主役", "春の電撃王"][k]!; }); });
    put(2, h => { h.kind = "legend"; h.name = "トウショウボーイ"; kachi(h, "有馬記念"); h.title = "一年を支配した王"; }); put(4, h => { h.kind = "legend"; h.name = "グリーングラス"; delete h.title; });
    put(7, h => { h.title = "千八の仕事人"; });
  });
}

/** 6月の最初の週に、何度か走った愛馬がいる状態 */
function stableWeek(): { world: World; horseId: string } {
  const world = firstWeek();
  while (monthAt(world.week) !== 6 || !isFirstWeek(world)) world.week++;
  const own = Object.values(world.horses).find(h => h.ownerId === ownerAt(world).id)!;
  const runs = (h: typeof own) => h.records.filter(r => r.status === "ok").length;
  const model = Object.values(world.horses).find(h => h.kind === "fictional" && !h.retired && world.year - h.birthYear === 3 && runs(h) >= 4 && h.records.some(r => r.place === 1))!;
  Object.assign(own, { birthYear: model.birthYear, sex: model.sex, aptitude: model.aptitude, peak: model.peak, records: model.records, earnings: model.earnings, traitsKnown: ["gate"], fatigue: 20, lastRun: absWeek(world) - 3 });
  planWeek(world);
  world.races.forEach(w => withOdds(world, w));
  return { world, horseId: own.id };
}

/** 愛馬が3頭（毛色ちがい）いて、1頭は次走が決まっている状態。準備の画面の◀▶を確かめるため */
function threeHorses(): World {
  const { world, horseId } = stableWeek(), me = ownerAt(world).id, coats = new Set([coatOf(world.horses[horseId]!)]), entered = new Set(world.races.flatMap(w => w.entries.map(e => e.horseId)));
  const more = Object.values(world.horses).filter(h => h.kind === "fictional" && !h.retired && !h.ownerId && !entered.has(h.id) && h.records.length > 2 && !coats.has(coatOf(h)) && coats.add(coatOf(h))).slice(0, 2);
  for (const h of more) h.ownerId = me;
  if (more[0]) more[0].nextRace = RACES.find(r => r.week === world.week + 3 && /^G/.test(r.grade))?.id;
  return world;
}

const STABLE: Record<string, View | Omit<Page, "horseId">> = {
  "愛馬": "uma", "愛馬-成績": { view: "uma", tab: 1 }, "愛馬-能力": { view: "uma", tab: 2 }, "愛馬-体調": { view: "uma", tab: 3 }, "愛馬-血統": { view: "uma", tab: 4 }, "愛馬-一覧": "home", "愛馬-予定表": "hyo", "愛馬-レース": { view: "race", at: 1 }, "愛馬-足す": "tasu", "愛馬-路線": "rosen",
  "愛馬-騎手": "kishu", "愛馬-指示": "shiji", "愛馬-馬具": "bagu", "愛馬-スキル": "skill", "愛馬-異名": "imyo", "愛馬-休養": "kyuyo", "愛馬-引退": "intai", "愛馬-騎手を探す": "sagasu",
};

const KIROKU: Record<string, KirokuTab> = { "記録": "seiha", "記録-殿堂": "dendo", "記録-表彰": "hyosho", "記録-予想": "seiseki" };

/** 愛馬3頭に、スキルと異名と馬具と主戦を持たせた状態 */
function aibaWorld(): { world: World; horseId: string } {
  const world = threeHorses(), o = ownerAt(world), own = Object.values(world.horses).find(h => h.ownerId === o.id && h.traitsKnown.includes("gate"))!;
  o.skills = ["坂路 強め", "ウッド 馬なり", "馬の温泉", "にんじん", "にんじん", "ゲート練習", "勝負仕上げ"];
  own.titles = [0, 1, 2, 3].flatMap(r => IMYO.filter(x => x.rare === r).slice(0, 2).map(x => x.name));
  own.title = own.titles[2];
  own.gear = "シャドーロール";
  own.jockeyId = recommendJockeys(world, own, nextRows(world, own.id)[0]!.race)[0]?.id;
  // 2頭は先まで組んである。1頭は、まだ何も決まっていない
  const other = Object.values(world.horses).find(h => h.ownerId === o.id && h.id !== own.id && !!h.records.length);
  let w = world;
  for (const h of [own, ...(other ? [other] : [])]) { const p = omakase(w, h.id); if (p) w = apply(w, { type: "answer", horseId: h.id, next: p.next, yotei: p.list, rest: p.rest, mato: p.list.at(-1)?.id ?? null }); }
  w.answered = [];
  return { world: w, horseId: own.id };
}

/** 1年ぶんを進めると撮影が待てないので、8週ぶんの記録をくり返して52週にする */
function sampleYear(): World {
  const world = autoYear(1, 8), base = world.log;
  world.log = Array.from({ length: 52 }, (_, i) => ({ ...base[i % base.length]!, week: i + 1 }));
  return sampleLog(world);
}

/** 時計の代わりに、秒と月の感想を決まった値で入れる */
function sampleLog(world: World): World {
  const moods = ["面白い", "ふつう", "面白い", "退屈"] as const;
  world.log.forEach((l, i) => {
    l.sec = { prep: l.g1 ? 110 + (i % 7) * 5 : 35 + (i % 5) * 3, vote: 5, race: l.g1 ? 124 : 70, result: 18 + (i % 4) * 2 };
    if (i === 51 || monthAt(l.week + 1) !== monthAt(l.week)) l.mood = moods[monthAt(l.week) % 4]!;
  });
  return world;
}

export function openScene(name: string): Scene | null {
  if (name === "最初") return { screen: "title", world: null };
  if (name === "登録") return { screen: "owner", world: null };
  if (name === "名付け") {
    const world = apply(newWorld(1), { type: "newGame", name: "みかど", silk: SILK });
    world.week = weekOf(6, 1);
    planWeek(world);
    const me = ownerAt(world), x = me.market[0]!;
    me.colts = [{ horse: { ...x.horse, name: "" }, price: x.price, sire: x.sire, year: world.year }]; // 入厩を待つ、名前のない若駒
    return { screen: "game", world, start: { left: 130, page: { view: "ranch" } } };
  }
  const tab = KIROKU[name];
  if (tab) return { screen: "game", world: kirokuWorld(aibaWorld().world, sampleYear().log), start: { left: 130, kiroku: tab } };
  if (name === "設定") return { screen: "title", world: sampleLog(autoYear(1, 8)), settings: true };
  const net = netOf(name, threeHorses);
  if (net) return net;
  const view = STABLE[name];
  if (view) {
    const { world, horseId } = aibaWorld();
    return { screen: "game", world, start: { left: 130, page: { ...(typeof view === "string" ? { view } : view), horseId } } };
  }
  if (name === "誕生") { const world = bokujoWorld("top", SILK); world.week = weekOf(4, 1); planWeek(world); return { screen: "game", world }; } // ?engi=yoake.2 で、演出を選んで見る（ui/Tanjo.tsx）
  if (name === "準備") return { screen: "game", world: threeHorses() };
  const boku = BOKUJO[name.replace("-いっぱい", "")];
  if (boku) return { screen: "game", world: bokujoWorld(boku, SILK, name.endsWith("-いっぱい")), start: { left: 130, page: { view: "ranch", boku } } };
  if (name === "準備-馬なし") {
    const world = apply(newWorld(1), { type: "newGame", name: "みかど", silk: SILK });
    planWeek(world);
    world.races.forEach(w => withOdds(world, w));
    return { screen: "game", world };
  }
  if (!["CM", "予想", "予想-買い目", "予想-組み合わせ", "予想-取消", "観戦の選択", "観戦の選択-7レース", ...Object.keys(TV), "結果-愛馬", "結果", "結果-レース", "ニュース"].includes(name)) return null;
  const count = (week: number) => RACES.filter(r => r.week === week).length;
  // 観戦の選択は、見本と同じ4レースの週と、いちばんレースが多い週
  const picked = name === "観戦の選択" ? RACES.find(r => r.grade === "G1" && r.max === 18 && count(r.week) === 4)?.week
    : name === "観戦の選択-7レース" ? RACES.reduce((a, b) => (count(b.week) > count(a.week) ? b : a)).week : undefined;
  const only = new URLSearchParams(location.search).get("race"), wk = only ? RACES.find(r => r.id === only)?.week ?? 0 : Number(new URLSearchParams(location.search).get("week")), { world, own } = raceWeek(wk || picked);
  if (only) world.races = world.races.filter(w => w.race.id === only); // ?race=番号 で、見たいレースだけにする
  if (new URLSearchParams(location.search).get("shirushi")) shirushi(world);
  const main = world.races[world.races.length - 1]!, id = main.race.id;
  main.scratched = []; main.excluded = [];
  if (name === "CM") { // ?at=秒 で止める。?light=1 は絵と字だけの版
    const q = new URLSearchParams(location.search), at = q.get("at"); world.races = [main];
    return { screen: "game", world, cm: { ...(at !== null && { at: Number(at) || 0 }), light: q.get("light") === "1" } };
  }
  const third = Math.min(10, main.entries.length - 1);
  ownerAt(world).marks[id] = { [own]: "○", 2: "◎", [third]: "▲", 0: "△" };
  if (name === "予想") return { screen: "game", world, start: { detail: 4 } };
  const bet = (type: "win" | "quinella", horses: number[]) => ({ type, horses, amount: 100 });
  ownerAt(world).bets[id] = [bet("win", [2]), bet("quinella", [2, own]), bet("quinella", [2, third])];
  if (name === "予想-買い目") return { screen: "game", world, start: { view: "kaime" } };
  if (name === "予想-組み合わせ") return { screen: "game", world, start: { view: "kumi" } };
  if (name !== "予想-取消") return afterClose(name, world);
  ownerAt(world).bets[id] = [bet("win", [2]), bet("quinella", [2, own]), bet("quinella", [2, 3])];
  main.scratched = [3];
  main.scratchAt = 140;
  delete main.oddsAfterScratch;
  main.odds = undefined;
  withOdds(world, main);
  return { screen: "game", world, start: { left: 140 } };
}

/** 異名を手に入れた週の見え方を確かめるため、愛馬に異名を1つ持たせる */
function sampleTitle(world: World) {
  const me = ownerAt(world), horse = Object.values(world.horses).find(h => h.ownerId === me.id)!;
  horse.titles = ["府中の主"];
  me.ledger!.got = [{ horseId: horse.id, titles: horse.titles, learned: [] }];
}

/** 中継の画面と、止める所・馬場 */
const TV: Record<string, { at?: string; going?: number }> = { レース: {}, "中継-発走前": { at: "entry" }, "中継-レース": { at: "50" }, "中継-ゴール": { at: "goal" }, "中継-雨": { at: "30", going: 3 } };

/** 締め切りより後の画面。レースは ?at=秒 か場面の名前で、止める位置を変えられる */
function afterClose(name: string, world: World): Scene {
  let w = apply(world, { type: "close" });
  if (name.startsWith("観戦の選択")) return { screen: "game", world: w };
  // レースの確認は、愛馬の出るGⅠから
  const tv = TV[name], q = new URLSearchParams(location.search);
  if (tv) for (const x of w.races.slice(0, -1)) w = apply(w, { type: "watch", raceId: x.race.id, watch: "skip" });
  if (tv?.going !== undefined) w.races.at(-1)!.going = tv.going;
  w = apply(w, { type: "run" });
  if (tv) {
    const v = q.get("at") ?? tv.at;
    return { screen: "game", world: w, race: v === undefined ? {} : { at: v !== "" && Number.isFinite(Number(v)) ? Number(v) : v } };
  }
  w = apply(w, { type: "shown" });
  if (name === "ニュース") return { screen: "game", world: apply(w, { type: "next" }), start: { left: 130, news: true } };
  if (name === "結果-愛馬") sampleTitle(w);
  if (new URLSearchParams(location.search).has("tei")) { const me = ownerAt(w); me.tei = [4, 2, 0, 0]; me.ledger!.tei = [{ race: "桜花賞", g1: true }, ...(new URLSearchParams(location.search).get("tei") === "waza" ? [{ race: "秋華賞", g1: true }, { race: "エンドレスガーデンが牝馬三冠を達成", g1: true, iru: [2, 5] as [number, number] }, { race: "エンドレスガーデンが1年でGⅠを3勝", g1: true, iru: [1, 5] as [number, number] }] : [])]; } // 蹄鉄をもらった知らせの確認用
  return { screen: "game", world: w, result: name === "結果-レース" ? { race: w.races.length - 1 } : name === "結果" ? { page: "week" } : {} };
}
