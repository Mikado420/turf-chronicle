// 競馬ニュース（docs/kimari/6）。前の週のできごとと今週の見どころから、話題12種類・1週6〜8本と、注目の馬5頭を作る。記事の文は kiji.ts（結果・愛馬・展望・引退）と tokushu.ts（読み物）
// 画面に出る文なので、異名、隠す値、実在の人の言葉は入れない
import type { Horse, RunRecord } from "../core/types";
import { nameOfHorse } from "./bokujo-gamen";
import { fudeOf, gradeScore, gradeText, graded as isGraded, ownerName, ran, weeksBetween, winsOf, type Fude, type Item } from "./fude";
import { intaiItem, noticeItem, ownItem, previewItem, resultItem } from "./kiji";
import { monthAt } from "./koyomi";
import { banzuke, kazoku, kiroku, meishobu, taiketsu, umanushi } from "./tokushu";
import type { Ledger, NewsArticle, NewsIssue, NewsStar, OddsTable, Shiryo, WeekRace, World } from "./types";

/** 締めた週の控え（endWeek が次の週を作る前に取る）。odds=払い戻しに使った倍率（レースの並び） */
export interface LastWeek { year: number; week: number; races: WeekRace[]; odds: (OddsTable | undefined)[]; ledgers: { owner: string; ledger: Ledger }[]; retired: string[] /* この週で引退した名馬 */ }

const BET_NAME = { win: "単勝", place: "複勝", quinella: "馬連", wide: "ワイド", exacta: "馬単", trio: "3連複", trifecta: "3連単" };
const KEEP = 6, MIN = 6, MAX = 8, FULL = 3; // レースごとに覚えておく年数、1週の本数（愛馬の記事が多い週だけ超える）、表と全文を残す号の数
const graded = (g: string) => isGraded({ grade: g });

/** その1走の、ニュースとしての中身 */
function look(h: Horse, r: RunRecord, legends: Horse[]) {
  const a = ran(h), i = a.indexOf(r), prev = a[i - 1];
  let streak = 0;
  while (i - streak >= 0 && a[i - streak]!.place === 1) streak++;
  const gap = prev ? weeksBetween(prev, r) : 0;
  const beaten = r.place === 1 ? legends.find(x => x !== h && x.records.some(q => q.year === r.year && q.week === r.week && q.name === r.name && (q.place ?? 0) > 1)) : undefined;
  return { streak, back: gap >= 12, months: Math.round(gap / 4.35), beaten };
}

/** 走った結果を、この競馬界の積み重ねに足す。返すのは、足す前とくらべていちばん速かったレース */
function learn(world: World, last: LastWeek): Set<string> {
  const S: Shiryo = (world.shiryo ??= { year: last.year, jockey: {}, sire: {}, races: {}, best: {} }), fast = new Set<string>();
  if (S.year !== last.year) Object.assign(S, { year: last.year, jockey: {}, sire: {} });
  last.races.forEach((w, k) => {
    const res = w.result, i = res?.order.find(x => res.place[x] === 1);
    if (!res || i === undefined || !graded(w.race.grade)) return;
    const e = w.entries[i]!, h = world.horses[e.horseId], t = Math.round(res.time[i]! * 10) / 10, key = `${w.race.course}${w.race.surface}${w.race.distance}`, was = S.best[key];
    if (!h) return;
    if (!was || t < was[0]) { if (was) fast.add(w.race.id); S.best[key] = [t, h.name, last.year]; }
    if (e.jockey) S.jockey[e.jockey] = (S.jockey[e.jockey] ?? 0) + 1;
    const sire = nameOfHorse(world, h.sireId);
    if (sire) S.sire[sire] = (S.sire[sire] ?? 0) + 1;
    const c = res.corners[i]!.filter(x => x > 0), n = w.entries.length, p = c.at(-1) ?? n / 2;
    S.races[w.race.id] = [...(S.races[w.race.id] ?? []), [last.year, last.odds[k]?.pop[i] ?? 0, h.name, t, c[0] === 1 && p === 1 ? "nige" : p <= Math.max(3, n * 0.3) ? "mae" : p <= n * 0.62 ? "naka" : "ushiro"] as [number, number, string, number, string]].slice(-KEEP);
  });
  return fast;
}
/** 大きな的中と、いちばん荒れたレース */
function hitItems(world: World, last: LastWeek, f: Fude): Item[] {
  const nin = (w: WeekRace, od: OddsTable | undefined, p: number) => { const i = w.result?.place.indexOf(p) ?? -1; return i < 0 ? "" : `${p}着は${od ? `${od.pop[i]}番人気の` : ""}${world.horses[w.entries[i]!.horseId]?.name ?? ""}`; };
  const hits = last.ledgers.flatMap(({ owner, ledger }) => {
    const best = ledger.bets.flatMap(b => b.settled.map(s => ({ s, id: b.raceId, race: last.races.find(w => w.race.id === b.raceId)?.race.name ?? "" })))
      .filter(x => !x.s.refund && x.s.pay >= 1000 && x.s.pay >= x.s.bet.amount * 10).sort((a, b) => b.s.pay - a.s.pay)[0];
    if (!best) return [];
    const times = Math.round((best.s.pay / best.s.bet.amount) * 10) / 10, kind = BET_NAME[best.s.bet.type], name = ownerName(world, owner), k = last.races.findIndex(w => w.race.id === best.id), w = last.races[k], N = (x: number) => x.toLocaleString("en-US");
    return [{ key: `b-${owner}`, cat: "馬券" as const, title: `${name}さんが${best.race}で${kind}${N(times)}倍を的中　${N(best.s.pay)}枚の払い戻し`, sub: best.race, body: [f("hL", [`${name}さんが${best.race}の${kind}を的中させた。${N(best.s.bet.amount)}枚が${N(times)}倍になり、${N(best.s.pay)}枚の払い戻しを受けている。`, `${best.race}で笑ったのは${name}さん。${kind}に賭けた${N(best.s.bet.amount)}枚が、${N(best.s.pay)}枚になって戻ってきた。倍率は${N(times)}倍。`]),
      `買い目は${best.s.bet.horses.map(h => h + 1).join(best.s.bet.type === "exacta" || best.s.bet.type === "trifecta" ? "→" : "-")}番。${w ? `${[1, 2, 3].map(p => nin(w, last.odds[k], p)).filter(Boolean).join("、")}という決着だった。` : ""}`,
      times >= 100 ? f("hE1", ["3桁の倍率は、めったに出会えない。しばらく語り草になりそうだ。", "人気だけを追っていては、つかめない的中だった。"]) : f("hE2", ["読みの鋭さが光る的中だった。", "この勢いのまま、次の週も当てられるか。"])], pic: "baken", score: 56 + Math.min(40, times / 10) }];
  });
  const wild = last.races.flatMap((w, k) => {
    const od = last.odds[k], res = w.result, a = [1, 2, 3].map(p => res?.place.indexOf(p) ?? -1);
    if (!od?.trio || a.some(i => i < 0)) return [];
    const rate = od.trio[[...a].sort((x, y) => x - y).join("-")] ?? 0;
    return rate >= 300 ? [{ w, rate, od }] : [];
  }).sort((x, y) => y.rate - x.rate)[0];
  if (!wild || hits.some(h => h.sub === wild.w.race.name)) return hits;
  const r = wild.w.race, fi = wild.od.pop.indexOf(1), fav = world.horses[wild.w.entries[fi]?.horseId ?? ""]?.name, fp = wild.w.result!.place[fi], rate = Math.round(wild.rate).toLocaleString("en-US"), old = (world.shiryo?.races[r.id] ?? []).filter(x => x[0] < last.year && x[1] >= 6);
  return [...hits, { key: `w-${r.id}`, cat: "馬券", title: f("wT", [`${r.name}は3連複${rate}倍の大荒れ`, `3連複${rate}倍　波乱の${r.name}`]), sub: `${r.name}　${gradeText(r.grade)}`, pic: "baken", score: 50 + Math.min(20, wild.rate / 100),
    body: [f("wL", [`先週いちばん荒れたのは${r.name}だった。${[1, 2, 3].map(p => nin(wild.w, wild.od, p)).join("、")}で決まり、3連複は${rate}倍になった。`, `${r.name}の3連複が${rate}倍をつけた。${[1, 2, 3].map(p => nin(wild.w, wild.od, p)).join("、")}という並びで、当てるのは難しい。`]), fav ? `1番人気の${fav}は${fp ? `${fp}着` : "最後まで走れず"}。${fp && fp > 3 ? f("wF", ["人気馬から買った人には、厳しい結果になった。", "人気が総崩れになると、配当は一気に跳ね上がる。", "上位人気を疑った人だけが、笑えるレースだった。"]) : "人気馬は来たのに、相手が難しかった。"}` : "", old.length ? `${old.at(-1)![0]}年にも、${old.at(-1)![1]}番人気の${old.at(-1)![2]}が勝っている。荒れやすいレースとして覚えておきたい。` : ""].filter(Boolean) }];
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
  const horses = Object.values(world.horses), legends = horses.filter(h => h.kind === "legend"), f = fudeOf(world), fast = learn(world, last);
  const lastRun = (h: Horse) => { const r = h.records.at(-1); return r && r.year === last.year && r.week === last.week && r.status !== "scratch" && r.status !== "exclude" ? r : undefined; };
  const winner = (w: WeekRace) => { const i = w.result?.place.indexOf(1) ?? -1; return i >= 0 ? w.entries[i]!.horseId : ""; };
  // 大きいレースから書く（言い回しと切り口は、先に書いた記事が先に選ぶ）
  const results = last.races.map((w, k) => ({ w, k })).filter(x => graded(x.w.race.grade)).sort((a, b) => gradeScore(b.w.race.grade) - gradeScore(a.w.race.grade)).flatMap(({ w, k }): (Item & { horse: string })[] => { const item = resultItem(world, w, last.odds[k], last.year, { best: fast.has(w.race.id) }, f); return item ? [{ ...item, horse: winner(w) }] : []; }).sort((a, b) => b.score - a.score);
  const told = new Set(results.map(x => x.horse)), out = new Set((world.notices ?? []).filter(n => n.kind === "retire").map(n => n.horseId));
  const own = horses.filter(h => h.kind === "player" && !told.has(h.id) && !out.has(h.id)).flatMap(h => { const r = lastRun(h); return r ? [{ h, r }] : []; }).sort((a, b) => (a.r.place ?? 99) - (b.r.place ?? 99)).map(({ h, r }) => ownItem(world, h, r, last.year, f));
  const notices = (world.notices ?? []).flatMap(n => noticeItem(world, n, f) ?? []);
  const gone = last.retired.flatMap((id): Item[] => { const h = world.horses[id]; return h && winsOf(h).some(r => r.grade === "G1" || r.grade === "Jpn1") ? [intaiItem(world, h, f)] : []; });
  const previews = [...world.races].filter(w => graded(w.race.grade)).sort((a, b) => gradeScore(b.race.grade) - gradeScore(a.race.grade)).slice(0, 2).map(w => previewItem(world, w, f)).filter((x): x is Item => !!x);
  // 月の1週目＝番付、3週目＝馬主の順位、2・4週目＝名勝負
  const m = monthAt(world.week); let nth = 1; while (world.week - nth >= 1 && monthAt(world.week - nth) === m) nth++;
  const tsuki = nth === 1 ? banzuke(world, last, f) : nth === 3 ? umanushi(world, last.year, f) : [], yomu = nth === 5 ? [] : tsuki.length ? tsuki : meishobu(world, last, f);
  const picked: Item[] = [], seen = new Set<string>();
  const take = (list: Item[], n: number, max: number) => { let k = 0; for (const x of [...list].sort((a, b) => b.score - a.score)) if (k < n && picked.length < max && !seen.has(x.key)) { seen.add(x.key); picked.push(x); k++; } };
  take(notices, 4, 12); take(own.filter(x => !seen.has(x.key)), 4, 12); // 愛馬のことは必ず入れる
  take(taiketsu(world, f), 1, 12); take(results.filter(x => x.score >= 100), 2, 12); take(results, 2, MAX); take(previews, 1, 12);
  take(hitItems(world, last, f), 1, MAX + 1); take(yomu, 1, MAX + 1);
  take([...gone, ...kiroku(world, last, f), ...kazoku(world, f)], 2, MAX);
  take([...results, ...previews], 9, Math.max(MIN, Math.min(MAX, picked.length + (picked.length < MIN ? 9 : 1))));
  if (picked.length < MIN) take([...kiroku(world, last, f), ...kazoku(world, f), ...meishobu(world, last, f)], MIN, MIN); // 重賞の少ない週
  const top = [...(world.newsTop ?? []), ...picked.filter(x => x.keep).map(({ score, title }) => ({ score, title }))].sort((a, b) => b.score - a.score).slice(0, 10);
  if (last.week >= 52) {
    picked.push({ key: "top10", cat: "記録", title: `${last.year}年の10大ニュース`, sub: "1年のまとめ", body: [`${last.year}年に、この競馬界で起きた大きな出来事を10個選んだ。`, ...top.map((t, i) => `${i + 1}　${t.title.replace("／", "　")}`)], pic: "kiroku", score: 200 });
    world.newsTop = [];
  } else world.newsTop = top;
  picked.sort((a, b) => b.score - a.score);
  const next = (key: string) => world.races.find(w => w.entries.some(e => e.horseId === key))?.race.name;
  const issue: NewsIssue = {
    year: world.year, week: world.week,
    articles: picked.map(({ key, score, keep: _, ...a }): NewsArticle => { const { horse: _h, ...b } = a as typeof a & { horse?: string }; return { ...b, hot: Math.round(score), ...(next(key) && { next: next(key) }) }; }),
    stars: starsOf(world, last, horses, legends, world.news?.at(-1)?.stars ?? []),
  };
  // 古い号は、表を外して軽くする
  world.news = [...(world.news ?? []), issue].slice(-12).map((x, k, a) => (k >= a.length - FULL ? x : { ...x, articles: x.articles.slice(0, 8).map(({ rows: _r, head: _h, ...y }) => y) }));
}
