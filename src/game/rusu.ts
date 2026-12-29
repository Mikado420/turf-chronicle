// 留守：週の始めにいない馬主の愛馬を自動で休止にし、戻ったときに「留守中のできごと」を作る
import { CONFIG } from "../config";
import { rank } from "../core/calendar";
import type { Horse } from "../core/types";
import { nameOfHorse } from "./bokujo-gamen";
import { mine } from "./owner";
import { absWeek } from "./seed";
import { ageNow, clockOf, comeback, entered, stopClock } from "./sewa";
import type { Away, Owner, Rusu, World } from "./types";
import { horseView } from "./view";

const dateOf = (abs: number) => ({ year: Math.floor((abs - 1) / 52), week: ((abs - 1) % 52) + 1 });
const absOf = (x: { year: number; week: number }): number => x.year * 52 + x.week;

/** いない間、止めた馬がひとりでに戻らないようにする。自分で止めた馬は、次の週の分だけ延ばす */
function freeze(world: World, o: Owner, away: Away): void {
  const abs = absWeek(world);
  for (const h of mine(world, o)) {
    if (h.paused) h.paused.to = Math.max(h.paused.to, abs + (away.stopped.includes(h.id) ? CONFIG.rest.pauseMax : 2));
    else if (world.phase === "result" || !entered(world, h)) { stopClock(h, abs); away.stopped = [...away.stopped, h.id]; }
  }
}
/** 次の週へ進む直前に呼ぶ（world を書き換える）。last=続いている留守の記録 */
export function leaveOut(world: World, no: number, last?: Away): Away {
  const o = world.owners[no]!, abs = absWeek(world);
  const away: Away = { ...(last ?? { from: abs, medals: o.medals, stopped: [], had: [...mine(world, o).map(h => h.id), ...(o.colts ?? []).map(c => c.horse.id)] }), to: abs + 1 };
  o.away = true;
  freeze(world, o, away);
  return away;
}
/** 次の週が始まった直後に呼ぶ。始めに入厩した若駒も止める */
export function stayOut(world: World, no: number, last: Away): Away {
  const away = { ...last };
  freeze(world, world.owners[no]!, away);
  return away;
}

/** 話題。友達の愛馬のGⅠ・JpnⅠの3着以内、年末の表彰、一番大きな的中の順に4件まで */
function topics(world: World, me: Owner, away: Away): string[] {
  const inside = (x: { year: number; week: number }) => absOf(x) >= away.from && absOf(x) <= away.to;
  const others = new Map(world.owners.filter(o => o !== me).map(o => [o.id, o.name]));
  const runs = Object.values(world.horses).filter(h => h.ownerId && others.has(h.ownerId))
    .flatMap(h => h.records.filter(r => inside(r) && rank(r.grade) === 1 && r.status === "ok" && r.place !== null && r.place <= 3).map(r => ({ h, r })))
    .sort((a, b) => a.r.place! - b.r.place! || absOf(b.r) - absOf(a.r));
  const seen = new Set<Horse>(), list: string[] = [];
  for (const { h, r } of runs) if (!seen.has(h)) { seen.add(h); list.push(`${others.get(h.ownerId!)}さんの${h.name}が${r.name}で${r.place === 1 ? "優勝" : `${r.place}着`}`); }
  const awards = (world.awards ?? []).filter(a => inside({ year: a.year, week: 52 })).reverse()
    .flatMap(a => [a.horse && `年度代表馬は${a.horse.name}`, a.owner && a.owner.name !== me.name && `最優秀馬主は${a.owner.name}さん`]).filter(x => !!x) as string[];
  const hit = world.log.filter(l => inside(l) && others.has(l.owner)).flatMap(l => (l.top ?? []).map(t => ({ who: others.get(l.owner)!, ...t }))).sort((a, b) => b.odds - a.odds)[0];
  return [...list.slice(0, 3), ...awards.slice(0, 2), ...(hit ? [`${hit.who}さんが${hit.race}で${hit.odds.toFixed(1)}倍を的中`] : [])].slice(0, 4);
}

/** 戻った人に見せる形 */
export function rusuView(world: World, no: number, away: Away): Rusu {
  const me = world.owners[no]!, abs = absWeek(world), had = new Set(away.had), colts = (me.colts ?? []).filter(c => !had.has(c.horse.id));
  const label = (h: Horse, sire: string) => h.name || `${nameOfHorse(world, h.damId) || sire}の仔`;
  return {
    from: dateOf(away.from), to: dateOf(away.to), weeks: away.to - away.from, medals: me.medals, was: away.medals,
    horses: mine(world, me).filter(h => h.paused).map(h => {
      const last = h.records.find(r => absOf(r) === away.from && r.status !== "exclude" && r.status !== "scratch"), [year] = clockOf(world, h);
      const run = last && (last.place === null ? `${last.name}に出走` : `${last.name}で${last.place}着`);
      return { id: h.id, name: h.name, now: h.fixedAge ?? year - h.birthYear, ...(h.fixedAge === undefined ? comeback(h, abs) : { age: ageNow(world, h), wait: 0 }), coat: horseView(world, h, true, no).coatName, auto: away.stopped.includes(h.id), ...(run && { run }) };
    }),
    bids: colts.filter(c => c.price > 0).map(c => ({ name: label(c.horse, c.sire), price: c.price })),
    foals: colts.filter(c => !c.price).map(c => label(c.horse, c.sire)),
    news: topics(world, me, away),
  };
}
