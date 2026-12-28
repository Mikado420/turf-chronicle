// 競馬ニュース（docs/kimari/6）。前の週のできごとから5〜8本と、注目の馬5頭を作る。
// 画面に出る文なので、異名、隠す値、実在の人の言葉は入れない
import type { Horse, RunRecord } from "../core/types";
import { coatOf } from "./keiro";
import type { Ledger, NewsArticle, NewsCat, NewsIssue, NewsStar, WeekRace, World } from "./types";

/** 締めた週の控え（endWeek が次の週を作る前に取る） */
export interface LastWeek { year: number; week: number; races: WeekRace[]; ledgers: { owner: string; ledger: Ledger }[]; retired: string[] /* この週で引退した名馬 */ }

const SCORE: Record<string, number> = { G1: 100, Jpn1: 90, G2: 70, Jpn2: 65, G3: 55, Jpn3: 50, OP: 30, L: 30 };
const gradeScore = (g: string): number => SCORE[g] ?? 10;
const gradeText = (g: string): string => g.replace(/^(G|Jpn)(\d)$/, (_, a, n) => a + ["Ⅰ", "Ⅱ", "Ⅲ"][+n - 1]);
const BET_NAME = { win: "単勝", place: "複勝", quinella: "馬連", wide: "ワイド", exacta: "馬単", trio: "3連複", trifecta: "3連単" };

const weeksBetween = (a: { year: number; week: number }, b: { year: number; week: number }) => (b.year - a.year) * 52 + b.week - a.week;
const ran = (h: Horse) => h.records.filter(r => r.status === "ok" || r.status === "stop" || r.status === "fall");
const ownerName = (world: World, id?: string) => world.owners.find(o => o.id === id)?.name ?? "";
const placeOf = (r: RunRecord) => (r.status === "ok" && r.place ? `${r.place}着` : "競走中止");

/** その1走の、ニュースとしての中身 */
function look(h: Horse, r: RunRecord, legends: Horse[]) {
  const a = ran(h), i = a.indexOf(r), prev = a[i - 1];
  let streak = 0;
  while (i - streak >= 0 && a[i - streak]!.place === 1) streak++;
  const gap = prev ? weeksBetween(prev, r) : 0;
  const beaten = r.place === 1 ? legends.find(x => x !== h && x.records.some(q => q.year === r.year && q.week === r.week && q.name === r.name && (q.place ?? 0) > 1)) : undefined;
  return { streak, back: gap >= 12, months: Math.round(gap / 4.35), beaten };
}

interface Item extends NewsArticle { key: string; score: number; keep?: boolean /* 10大ニュースの候補 */ }

function runItem(world: World, h: Horse, r: RunRecord, legends: Horse[]): Item | null {
  const l = look(h, r, legends), own = h.kind === "player", win = r.place === 1;
  if (!own && !win && !(l.back && h.kind === "legend")) return null;
  const grade = /^(G|Jpn)/.test(r.grade) ? `（${gradeText(r.grade)}）` : "";
  const where = `${r.course ? `${r.course} ` : ""}${r.surface === "turf" ? "芝" : "ダート"}${r.distance}m`;
  const cat: NewsCat = own ? "愛馬" : r.grade.startsWith("Jpn") ? "地方" : "中央";
  const title = win
    ? l.back ? `${h.name}、復帰戦を勝つ` : l.streak >= 3 ? `${h.name}、${l.streak}連勝` : `${h.name}、${r.name}を勝つ`
    : l.back ? `${h.name}、復帰戦は${placeOf(r)}` : `${h.name}、${r.name}は${placeOf(r)}`;
  const body = [
    `${own ? `${ownerName(world, h.ownerId)}の` : ""}${h.name}が${r.name}${grade}${win ? "を勝った" : `で${placeOf(r)}だった`}。`,
    `${where}${r.field ? `、${r.field}頭立て` : ""}${r.pop ? `で${r.pop}番人気` : ""}。`,
    l.beaten ? `${l.beaten.name}を負かしている。` : l.back ? `およそ${l.months}か月ぶりの出走だった。` : win && l.streak >= 2 ? `これで${l.streak}連勝。` : "",
  ].join("");
  const score = (win ? gradeScore(r.grade) + (l.streak >= 3 ? 10 + l.streak : 0) + (l.beaten ? 15 : 0) + (l.back ? 15 : 0) : l.back ? 35 : 20) + (own ? 40 : 0);
  return { key: h.id, cat, title, body, coat: coatOf(h), score, keep: win && score >= 55 };
}

function noticeItems(world: World): Item[] {
  return (world.notices ?? []).flatMap((n): Item[] => {
    const h = n.horseId ? world.horses[n.horseId] : undefined;
    if (!h) return [];
    const who = `${ownerName(world, h.ownerId)}の${h.name}`, base = { key: h.id, coat: coatOf(h) };
    const wins = ran(h).filter(r => r.place === 1).length;
    if (n.kind === "abroad") return [{ ...base, cat: "中央", title: `${h.name}、海外の${n.race}を勝つ`, body: `${h.name}が海外のGⅠ、${n.race}を勝った。日本の馬が海の向こうで大きな勝利を挙げた。`, score: 120, keep: true }];
    if (n.kind === "retire") return [{ ...base, cat: "牧場", title: `${h.name}、引退`, body: `${who}が引退した。通算${ran(h).length}戦${wins}勝。`, score: 75, keep: true }];
    if (n.kind === "injury") return [{ ...base, cat: "愛馬", title: `${h.name}、しばらく休養`, body: `${who}は${n.name ? `${n.name}のため、` : ""}休養に入る。復帰まで${n.weeks ?? 1}週の見込み。`, score: 60 }];
    if (n.kind === "trainer" && n.text) return [{ ...base, key: `t-${h.id}`, cat: "厩舎", title: `${h.name}の厩舎が変わる`, body: `${n.text.split("。")[0]}。${who}の預け先が変わることになる。`, score: 45 }];
    return [];
  });
}

function hitItems(world: World, last: LastWeek): Item[] {
  return last.ledgers.flatMap(({ owner, ledger }) => {
    const best = ledger.bets.flatMap(b => b.settled.map(s => ({ s, race: last.races.find(w => w.race.id === b.raceId)?.race.name ?? "" })))
      .filter(x => !x.s.refund && x.s.pay >= 1000 && x.s.pay >= x.s.bet.amount * 10).sort((a, b) => b.s.pay - a.s.pay)[0];
    if (!best) return [];
    const times = Math.round((best.s.pay / best.s.bet.amount) * 10) / 10, kind = BET_NAME[best.s.bet.type], name = ownerName(world, owner);
    return [{ key: `b-${owner}`, cat: "馬券" as const, title: `${name}、${kind}${times}倍を的中`, body: `${name}が${best.race}の${kind}を当てた。払い戻しは${best.s.pay.toLocaleString("en-US")}枚。`, score: 50 + Math.min(40, times / 10) }];
  });
}

/** これからの重賞と、牧場のこと。本数が足りないときの分もここから */
function previewItems(world: World): Item[] {
  const out: Item[] = world.races.map(w => {
    const horses = w.entries.map(e => world.horses[e.horseId]!).filter(Boolean);
    const wins = (h: Horse) => ran(h).filter(r => r.place === 1).length;
    const top = [...horses].sort((a, b) => Number(b.kind === "legend") - Number(a.kind === "legend") || wins(b) - wins(a))[0];
    const { name, grade, course, surface, distance } = w.race;
    return { key: `p-${w.race.id}`, cat: grade.startsWith("Jpn") ? "地方" as const : "中央" as const, title: `今週は${name}`,
      body: `今週は${course}で${name}（${gradeText(grade)}）。${surface === "turf" ? "芝" : "ダート"}${distance}mに${w.entries.length}頭が登録した。${top && ran(top).length ? `${top.name}は${ran(top).length}戦${wins(top)}勝。` : ""}`,
      ...(top && { coat: coatOf(top) }), score: gradeScore(grade) * 0.4 };
  });
  if (world.seri) out.push({ key: "seri", cat: "牧場", title: "今週はセリが開かれる", body: `牧場のセリに${world.seri.lots.length}頭が出る。上限の額を決めて、締め切りまでに入れておく。`, score: 34 });
  for (const o of world.owners) {
    const n = o.market.length;
    if (n) out.push({ key: `m-${o.id}`, cat: "牧場", title: `牧場の売り馬は${n}頭`, body: `${o.name}が買える馬が、牧場に${n}頭いる。いちばん安い馬は${Math.min(...o.market.map(m => m.price)).toLocaleString("en-US")}枚。`, score: 5 });
  }
  out.push({ key: "week", cat: "中央", title: `今週の重賞は${world.races.length}レース`, body: `今週は${world.races.map(w => w.race.name).join("、") || "重賞がない"}。印と馬券は締め切りまで直せる。`, score: 1 });
  return out;
}

/** 注目の馬5頭。点は、大きな勝利・連勝・名馬に勝った・復帰・次走の大きさ */
function starsOf(world: World, last: LastWeek, horses: Horse[], legends: Horse[], before: NewsStar[]): NewsStar[] {
  const scored = horses.flatMap(h => {
    if (h.retired) return [];
    const next = world.races.find(w => w.entries.some(e => e.horseId === h.id))?.race;
    const r = ran(h).at(-1), age = r ? weeksBetween(r, last) : 99;
    const parts: [number, string][] = [];
    if (r && age >= 0 && age < 8) {
      const l = look(h, r, legends), fresh = 1 - age / 10;
      if (r.place === 1 && gradeScore(r.grade) >= 30) parts.push([gradeScore(r.grade) / 2 * fresh, `${r.name}を勝った`]);
      if (l.streak >= 2) parts.push([Math.min(l.streak, 8) * 8 * fresh, `${l.streak}連勝中`]);
      if (l.beaten) parts.push([22 * fresh, "名馬に勝った"]);
      if (l.back) parts.push([20 * fresh, `${l.months}か月ぶりに復帰`]);
    }
    if (next) parts.push([gradeScore(next.grade) / 4, `次走は${next.name}`]);
    const point = parts.reduce((a, p) => a + p[0], 0);
    return point ? [{ id: h.id, name: h.name, point, reason: parts.sort((a, b) => b[0] - a[0])[0]![1] }] : [];
  }).sort((a, b) => b.point - a.point || (a.id < b.id ? -1 : 1)).slice(0, 5);
  return scored.map(({ id, name, reason }, i) => {
    const was = before.findIndex(s => s.id === id);
    return { id, name, reason, move: was < 0 ? "new" : was > i ? "up" : was < i ? "down" : "same" };
  });
}

/** 次の週を作ったあとに呼ぶ。world.news に今週の号を足す */
export function makeNews(world: World, last: LastWeek): void {
  const horses = Object.values(world.horses), legends = horses.filter(h => h.kind === "legend");
  const results = horses.flatMap(h => {
    const r = h.records.at(-1);
    if (!r || r.year !== last.year || r.week !== last.week || r.status === "scratch" || r.status === "exclude") return [];
    const item = runItem(world, h, r, legends);
    return item ? [item] : [];
  });
  const gone = last.retired.flatMap((id): Item[] => {
    const h = world.horses[id];
    const g1 = h ? ran(h).filter(r => r.place === 1 && (r.grade === "G1" || r.grade === "Jpn1")).length : 0;
    return h && g1 ? [{ key: h.id, cat: "牧場", title: `${h.name}、引退`, body: `${h.name}が引退した。GⅠを${g1}勝した。`, coat: coatOf(h), score: 40 + g1 * 8, keep: true }] : [];
  });
  const picked: Item[] = [], seen = new Set<string>();
  const take = (list: Item[], max: number) => {
    for (const x of list.sort((a, b) => b.score - a.score)) if (picked.length < max && !seen.has(x.key)) { seen.add(x.key); picked.push(x); }
  };
  take([...noticeItems(world), ...results, ...gone, ...hitItems(world, last)].filter(x => x.score >= 30), 7);
  take(previewItems(world).filter(x => x.score >= 25), 8);
  take(previewItems(world), 5);
  picked.sort((a, b) => b.score - a.score);
  const next = (key: string) => world.races.find(w => w.entries.some(e => e.horseId === key))?.race.name;
  const issue: NewsIssue = {
    year: world.year, week: world.week,
    articles: picked.map(({ cat, title, body, coat, key }) => ({ cat, title, body, ...(coat && { coat }), ...(next(key) && { next: next(key) }) })),
    stars: starsOf(world, last, horses, legends, world.news?.at(-1)?.stars ?? []),
  };
  const top = [...(world.newsTop ?? []), ...picked.filter(x => x.keep).map(({ score, title }) => ({ score, title }))].sort((a, b) => b.score - a.score).slice(0, 10);
  if (last.week >= 52) { issue.top = top.map(t => t.title); world.newsTop = []; }
  else world.newsTop = top;
  world.news = [...(world.news ?? []), issue].slice(-12);
}
