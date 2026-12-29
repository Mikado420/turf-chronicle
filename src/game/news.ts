// 競馬ニュース（docs/kimari/6）。前の週のできごとと今週の見どころから10〜14本と、注目の馬5頭を作る。記事の文は kiji.ts
// 画面に出る文なので、異名、隠す値、実在の人の言葉は入れない
import type { Horse, RunRecord } from "../core/types";
import { nameOfHorse } from "./bokujo-gamen";
import { jockeyName } from "./hito";
import { coatOf } from "./keiro";
import { dataItems, gradeScore, gradeText, nextItems, ownerName, ownItem, previewItem, ran, resultItem, winsOf, type Item } from "./kiji";
import { monthAt } from "./koyomi";
import type { Ledger, NewsArticle, NewsIssue, NewsRow, NewsStar, OddsTable, Shiryo, WeekRace, World } from "./types";

/** 締めた週の控え（endWeek が次の週を作る前に取る）。odds=払い戻しに使った倍率（レースの並び） */
export interface LastWeek { year: number; week: number; races: WeekRace[]; odds: (OddsTable | undefined)[]; ledgers: { owner: string; ledger: Ledger }[]; retired: string[] /* この週で引退した名馬 */ }

const BET_NAME = { win: "単勝", place: "複勝", quinella: "馬連", wide: "ワイド", exacta: "馬単", trio: "3連複", trifecta: "3連単" };
const KEEP = 6, MAX = 14, FULL = 3; // レースごとに覚えておく年数、1週の本数、表と全文を残す号の数
const graded = (g: string) => /^(G|Jpn)\d$/.test(g);
const weeksBetween = (a: { year: number; week: number }, b: { year: number; week: number }) => (b.year - a.year) * 52 + b.week - a.week;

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
const ranking = (count: Record<string, number>, name: (k: string) => string, unit: string): NewsRow[] => {
  const v = Object.entries(count).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, 5);
  return v.map(([k, n]) => [String(1 + v.filter(x => x[1] > n).length), 0, 0, name(k), `${n}`, "", "", unit]);
};

/** 騎手・血統・時計 */
function recordItems(world: World, last: LastWeek): Item[] {
  const S = world.shiryo!, out: Item[] = [], done = new Set<string>(), monthEnd = monthAt(world.week) !== monthAt(last.week);
  for (const w of last.races) {
    const i = w.result?.place.indexOf(1) ?? -1, id = i >= 0 ? w.entries[i]!.jockey : undefined, n = id ? S.jockey[id] ?? 0 : 0;
    if (!id || done.has(id) || !graded(w.race.grade) || !(n === 3 || (n >= 5 && n % 5 === 0))) continue;
    done.add(id);
    const name = jockeyName(id), all = Object.values(S.jockey).filter(x => x > n).length;
    out.push({ key: `j-${id}`, cat: "騎手", title: `${name}騎手、今年の重賞${n}勝目`, sub: `${last.year}年の重賞`, body: [`${name}騎手が${w.race.name}を${world.horses[w.entries[i]!.horseId]?.name ?? ""}で勝ち、今年の重賞勝ちを${n}に伸ばした。`, `今年ここまでの重賞の勝ち数では${all ? `${all + 1}番目` : "いちばん多い"}。`], rows: ranking(S.jockey, jockeyName, "勝"), head: ["位", "", "", "騎手", "重賞", "", "", ""], pic: "kishu", score: 44 + n });
  }
  const sires = ranking(S.sire, x => x, "勝");
  if (monthEnd && sires.length >= 3 && +sires[0]![4] >= 2) {
    const [a, b, c] = sires as [NewsRow, NewsRow, NewsRow];
    out.push({ key: "sire", cat: "血統", title: `父${a[3]}の子が、今年の重賞で${a[4]}勝`, sub: `${last.year}年の種牡馬`, body: [`今年の重賞の勝ち馬を父ごとに数えた。いちばん多いのは${a[3]}で${a[4]}勝。${b[3]}が${b[4]}勝、${c[3]}が${c[4]}勝で続く。`, "配合や、買う馬を選ぶときの目安になる。架空の馬は父が分からないので数えていない。"], rows: sires, head: ["位", "", "", "父", "重賞", "", "", ""], pic: "makiba", score: 42 });
  }
  return out;
}

function noticeItems(world: World): Item[] {
  return (world.notices ?? []).flatMap((n): Item[] => {
    const h = n.horseId ? world.horses[n.horseId] : undefined;
    if (!h) return [];
    const own = ownerName(world, h.ownerId), who = own ? `${own}の${h.name}` : h.name, base = { key: h.id, coat: coatOf(h) }, a = ran(h), wins = winsOf(h), big = wins.filter(r => graded(r.grade)), best = [...wins].sort((x, y) => gradeScore(y.grade) - gradeScore(x.grade))[0];
    const past = a.length ? `ここまで${a.length}戦${wins.length}勝${big.length ? `、重賞は${big.length}勝` : ""}。${best ? `${best.name}（${gradeText(best.grade)}）を勝っている。` : ""}` : "";
    if (n.kind === "abroad") return [{ ...base, cat: "海外", title: `${h.name}、海外の${n.race}を勝つ`, sub: "海外GⅠ", body: [`${h.name}が海外のGⅠ、${n.race}を勝った。日本の馬が海の向こうで大きな勝利を挙げた。`, past], pic: "kaigai", score: 120, keep: true }];
    if (n.kind === "retire") return [{ ...base, cat: "牧場", title: `${h.name}、引退`, sub: own ? `${own}さんの愛馬` : "引退", body: [`${who}が現役を引退した。通算${a.length}戦${wins.length}勝${big.length ? `、うち重賞${big.length}勝` : ""}。`, best ? `いちばん大きな勝利は${best.year}年の${best.name}（${gradeText(best.grade)}）。${h.sex === "female" ? "これからは母として牧場で過ごす。" : ""}` : "", ].filter(Boolean), pic: "makiba", score: 75, keep: true }];
    if (n.kind === "injury") return [{ ...base, cat: "愛馬", title: `${h.name}、しばらく休養`, sub: `${own}さんの愛馬`, body: [`${who}は${n.name ? `${n.name}のため、` : ""}休養に入る。復帰まで${n.weeks ?? 1}週の見込み。`, past].filter(Boolean), pic: "umaya", score: 50 }];
    if (n.kind === "trainer" && n.text) return [{ ...base, key: `t-${h.id}`, cat: "厩舎", title: `${h.name}の厩舎が変わる`, sub: `${own}さんの愛馬`, body: [`${n.text.split("。")[0]}。${who}の預け先が変わることになる。`, past].filter(Boolean), pic: "umaya", score: 45 }];
    return [];
  });
}

function hitItems(world: World, last: LastWeek): Item[] {
  const hits = last.ledgers.flatMap(({ owner, ledger }) => {
    const best = ledger.bets.flatMap(b => b.settled.map(s => ({ s, race: last.races.find(w => w.race.id === b.raceId)?.race.name ?? "" })))
      .filter(x => !x.s.refund && x.s.pay >= 1000 && x.s.pay >= x.s.bet.amount * 10).sort((a, b) => b.s.pay - a.s.pay)[0];
    if (!best) return [];
    const times = Math.round((best.s.pay / best.s.bet.amount) * 10) / 10, kind = BET_NAME[best.s.bet.type], name = ownerName(world, owner);
    return [{ key: `b-${owner}`, cat: "馬券" as const, title: `${name}さん、${kind}${times}倍を的中`, sub: best.race, body: [`${name}さんが${best.race}の${kind}を${best.s.bet.amount.toLocaleString("en-US")}枚買って当てた。倍率は${times}倍、払い戻しは${best.s.pay.toLocaleString("en-US")}枚。`, `買い目は${best.s.bet.horses.map(h => h + 1).join(best.s.bet.type === "exacta" || best.s.bet.type === "trifecta" ? "→" : "-")}番だった。`], pic: "baken", score: 54 + Math.min(40, times / 10) }];
  });
  // いちばん荒れたレース
  const wild = last.races.flatMap((w, k) => {
    const od = last.odds[k], res = w.result, a = [1, 2, 3].map(p => res?.place.indexOf(p) ?? -1);
    if (!od?.trio || a.some(i => i < 0)) return [];
    const rate = od.trio[[...a].sort((x, y) => x - y).join("-")] ?? 0;
    return rate >= 300 ? [{ w, rate, a, od }] : [];
  }).sort((x, y) => y.rate - x.rate)[0];
  if (!wild) return hits;
  const name = (i: number) => world.horses[wild.w.entries[i]!.horseId]?.name ?? "";
  return [...hits, { key: `w-${wild.w.race.id}`, cat: "馬券", title: `${wild.w.race.name}は波乱、3連複${Math.round(wild.rate).toLocaleString("en-US")}倍`, sub: `${wild.w.race.name}　${gradeText(wild.w.race.grade)}`, pic: "baken", score: 48 + Math.min(20, wild.rate / 100),
    body: [`先週いちばん荒れたのは${wild.w.race.name}。1着${name(wild.a[0]!)}（${wild.od.pop[wild.a[0]!]}番人気）、2着${name(wild.a[1]!)}（${wild.od.pop[wild.a[1]!]}番人気）、3着${name(wild.a[2]!)}（${wild.od.pop[wild.a[2]!]}番人気）で、3連複は${Math.round(wild.rate).toLocaleString("en-US")}倍になった。`, hits.some(h => h.sub === wild.w.race.name) ? "" : `1番人気の${name(wild.od.pop.indexOf(1))}は${wild.w.result!.place[wild.od.pop.indexOf(1)] ? `${wild.w.result!.place[wild.od.pop.indexOf(1)]}着だった` : "最後まで走れなかった"}。`].filter(Boolean) }];
}

/** 牧場のことと、本数が足りないときの分 */
function otherItems(world: World): Item[] {
  const out: Item[] = [];
  if (world.seri) out.push({ key: "seri", cat: "牧場", title: `今週はセリ　1歳馬${world.seri.lots.length}頭が上場`, sub: "牧場のセリ", body: [`牧場のセリに${world.seri.lots.length}頭の1歳馬が出る。上限の額を決めて、締め切りまでに入れておく。`, "下見では、馬体の評価と父・母の父、牧場長の見立てが分かる。"], pic: "seri", score: 58 });
  const n = Math.min(...world.owners.map(o => o.market.length ? Math.min(...o.market.map(m => m.price)) : Infinity));
  if (n < Infinity) out.push({ key: "market", cat: "牧場", title: `牧場の売り馬、いちばん安い馬は${n.toLocaleString("en-US")}枚`, sub: "牧場", body: ["牧場では、1歳馬と2歳馬を売っている。2歳の6月から走れるので、2歳馬を買うと早く愛馬のレースを見られる。", "売り馬は、しばらくすると入れ替わる。"], pic: "makiba", score: 6 });
  out.push({ key: "week", cat: "展望", title: `今週の重賞は${world.races.length}レース`, sub: "今週の番組", body: [`今週は${world.races.map(w => `${w.race.name}（${w.race.course}${w.race.surface === "turf" ? "芝" : "ダート"}${w.race.distance}m）`).join("、") || "重賞がない"}。`, "印と馬券は、締め切りまで直せる。"], pic: "mukou", score: 5 });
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
  const horses = Object.values(world.horses), legends = horses.filter(h => h.kind === "legend"), fast = learn(world, last), S = world.shiryo!;
  const lastRun = (h: Horse) => { const r = h.records.at(-1); return r && r.year === last.year && r.week === last.week && r.status !== "scratch" && r.status !== "exclude" ? r : undefined; };
  const results = last.races.flatMap((w, k): Item[] => {
    const i = w.result?.place.indexOf(1) ?? -1, h = i >= 0 ? world.horses[w.entries[i]!.horseId] : undefined, r = h && lastRun(h);
    if (!h || !r) return [];
    const l = look(h, r, legends), item = resultItem(world, w, last.odds[k], last.year, { ...(l.back && { back: l.months }), best: fast.has(w.race.id), ...(l.beaten && { beaten: l.beaten.name }) });
    return item ? [item] : [];
  });
  const won = new Set(last.races.flatMap(w => { const i = w.result?.place.indexOf(1) ?? -1; return i >= 0 ? [w.entries[i]!.horseId] : []; }));
  const own = horses.filter(h => h.kind === "player" && !won.has(h.id)).flatMap(h => { const r = lastRun(h); return r ? [ownItem(world, h, r, last.year)] : []; });
  // 続けて勝っている馬の記録（重賞の結果の記事とは別に、数字を並べる）
  const runs = horses.flatMap((h): Item[] => {
    const r = lastRun(h); if (!r || r.place !== 1 || !graded(r.grade)) return [];
    const l = look(h, r, legends), big = winsOf(h).filter(x => graded(x.grade));
    return l.streak >= 5 ? [{ key: `s-${h.id}`, cat: "記録", title: `${h.name}、${l.streak}連勝の足どり`, sub: "連勝", body: [`${h.name}が${r.name}で${l.streak}連勝を達成した。連勝が始まったのは${ran(h).at(-l.streak)!.year}年の${ran(h).at(-l.streak)!.name}から。`, `重賞は合わせて${big.length}勝になった。`], rows: ran(h).slice(-Math.min(5, l.streak)).reverse().map((x): NewsRow => [`${x.week === last.week && x.year === last.year ? "今回" : x.year}`, 0, 0, x.name, `${x.distance}m`, "", gradeText(x.grade).replace("クラス", ""), x.pop ? `${x.pop}人気` : ""]), head: ["", "", "", "レース", "距離", "", "格", ""], coat: coatOf(h), pic: "kiroku", score: 60 + l.streak }] : [];
  });
  const gone = last.retired.flatMap((id): Item[] => {
    const h = world.horses[id], w = h ? winsOf(h) : [], g1 = w.filter(r => r.grade === "G1" || r.grade === "Jpn1");
    return h && g1.length ? [{ key: h.id, cat: "牧場", title: `${h.name}、引退`, sub: "引退", body: [`${h.name}が現役を引退した。通算${ran(h).length}戦${w.length}勝、GⅠは${g1.length}勝。`, `${g1.slice(0, 4).map(r => `${r.year}年${r.name}`).join("、")}${g1.length > 4 ? "など" : ""}を勝った。${h.breed ? (h.sex === "female" ? "これからは繁殖牝馬になる。" : "これからは種牡馬になる。") : ""}`], coat: coatOf(h), pic: "makiba", score: 40 + g1.length * 8, keep: true }] : [];
  });
  const races = [...world.races].filter(w => graded(w.race.grade)).sort((a, b) => gradeScore(b.race.grade) - gradeScore(a.race.grade)), main = races[0];
  const previews = races.slice(0, 3).map(w => previewItem(world, w)).filter((x): x is Item => !!x), data = main ? dataItems(world, main, S, 2) : [], second = races[1] ? dataItems(world, races[1], S, 1) : [];
  const picked: Item[] = [], seen = new Set<string>();
  const take = (list: Item[], max: number) => { for (const x of [...list].sort((a, b) => b.score - a.score)) if (picked.length < max && !seen.has(x.key)) { seen.add(x.key); picked.push(x); } };
  take(own, 4); take(noticeItems(world), 7); take(results, 10); // 愛馬のことは必ず入れる
  take([...previews.slice(0, 1), ...data.slice(0, 1)], 12);
  take([...hitItems(world, last), ...gone, ...runs, ...recordItems(world, last), ...nextItems(world), ...previews.slice(1), ...otherItems(world).filter(x => x.score >= 30)], MAX);
  take([...data.slice(1), ...second], 11); take(otherItems(world), 9);
  const top = [...(world.newsTop ?? []), ...picked.filter(x => x.keep).map(({ score, title }) => ({ score, title }))].sort((a, b) => b.score - a.score).slice(0, 10);
  if (last.week >= 52) {
    picked.push({ key: "top10", cat: "記録", title: `${last.year}年の10大ニュース`, sub: "1年のまとめ", body: [`${last.year}年に、この競馬界で起きた大きな出来事を10個選んだ。`, ...top.map((t, i) => `${i + 1}　${t.title}`)], pic: "kiroku", score: 200 });
    world.newsTop = [];
  } else world.newsTop = top;
  picked.sort((a, b) => b.score - a.score);
  const next = (key: string) => world.races.find(w => w.entries.some(e => e.horseId === key))?.race.name;
  const issue: NewsIssue = {
    year: world.year, week: world.week,
    articles: picked.map(({ key, score, keep: _, ...a }): NewsArticle => ({ ...a, hot: Math.round(score), ...(next(key) && { next: next(key) }) })),
    stars: starsOf(world, last, horses, legends, world.news?.at(-1)?.stars ?? []),
  };
  // 古い号は、表を外して軽くする
  world.news = [...(world.news ?? []), issue].slice(-12).map((x, k, a) => (k >= a.length - FULL ? x : { ...x, articles: x.articles.slice(0, 8).map(({ rows: _r, head: _h, ...y }) => y) }));
}
