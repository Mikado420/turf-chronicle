// ニュースの読み物：友達どうしの対決、馬主の順位、2歳・3歳の番付、記録、きょうだい・親子、名勝負（docs/kimari/6）
import { frame, RACES } from "../core/calendar";
import type { Horse, RunRecord } from "../core/types";
import { nameOfHorse } from "./bokujo-gamen";
import { cornersOf, crown, crownName, erabu, graded, gradeScore, gradeText, mae, ownerName, ran, same, sec, secGap, sexAge, styleOf, surf, tally, top, who, winsOf, type Fude, type Item } from "./fude";
import { jockeyName } from "./hito";
import { ban, itsu } from "./kiji";
import { coatOf } from "./keiro";
import { monthAt } from "./koyomi";
import type { LastWeek } from "./news";
import type { NewsRow, WeekRace, World } from "./types";

const placeT = (r: RunRecord) => (r.status === "ok" && r.place ? `${r.place}着` : "中止");
/** 表に入る長さのレース名 */
const ryaku = (n: string) => n.replace("フューチュリティS", "FS").replace("ジュベナイルF", "JF").replace("マイルチャンピオンシップ", "マイルCS").replace("ジュニアグランプリ", "JG").replace("チャンピオンシップ", "CS").replace("レディスクラシック", "Lクラシック").slice(0, 8);
const STYLE = { nige: "逃げ切り", mae: "好位から", naka: "中団から", ushiro: "後方から" };
const run3 = (h: Horse) => ran(h).slice(-3).reverse().map(r => (r.status === "ok" && r.place ? String(r.place) : "中")).join("-") || "－";
/** 前に出した記事と同じ話かどうか（残っている12号まで） */
const told = (world: World, cat: string, word: string) => (world.news ?? []).some(x => x.articles.some(a => a.cat === cat && a.title.includes(word)));

// ---- 友達どうしの対決：違う馬主の愛馬が、今週同じレースに出る
export function taiketsu(world: World, f: Fude): Item[] {
  return world.races.flatMap((w): Item[] => {
    const own = w.entries.flatMap((e, i) => { const h = world.horses[e.horseId]; return h?.kind === "player" && h.ownerId ? [{ i, h, o: ownerName(world, h.ownerId) }] : []; });
    if (new Set(own.map(x => x.h.ownerId)).size < 2) return [];
    const [a, b] = [own[0]!, own.find(x => x.h.ownerId !== own[0]!.h.ownerId)!], r = w.race, met = mae(a.h, b.h), year = world.year;
    const line = (x: (typeof own)[number]) => { const all = ran(x.h), l = all.at(-1), big = winsOf(x.h).filter(graded).length; return `${x.o}さんの${x.h.name}（${sexAge(x.h, year)}）は${tally(all)}${big ? `、重賞${big}勝` : ""}。${l ? `前走は${l.name}で${placeT(l)}だった。` : ""}`; };
    return [{ key: `v-${r.id}`, cat: "対決", title: met ? f("vT", [`${a.h.name}と${b.h.name}、${met.a.name}以来の再戦へ`, `${r.name}で再び激突　${a.h.name}と${b.h.name}`]) : f("vT2", [`${r.name}で${a.o}さんと${b.o}さんの愛馬が激突`, `${a.h.name}と${b.h.name}が${r.name}で初対決`]), sub: `${r.name}　${gradeText(r.grade)}`.replace(/maiden|c\d/, ""),
      body: [f("vL", [`今週の${r.name}（${r.course}・${surf(r.surface)}${r.distance}m）で、${[...new Set(own.map(x => x.o))].join("さんと")}さんの愛馬がぶつかる。`, `友達の愛馬どうしが、${r.name}（${r.course}・${surf(r.surface)}${r.distance}m）で顔を合わせる。`]) + (met ? `前に戦ったのは${itsu(year, met.a)}${met.a.name}。${a.h.name}が${placeT(met.a)}、${b.h.name}が${placeT(met.b)}だった。` : "二頭が同じ重賞を走るのは、これが初めてになる。"),
        own.slice(0, 4).map(line).join(""), met ? `${met.a.place! < met.b.place! ? b.o : a.o}さんは雪辱を、${met.a.place! < met.b.place! ? a.o : b.o}さんは再び先着を狙う。${f("vF", ["どちらの勝負服が前でゴールするのか。", "今度はどちらが笑うのか。", "この対戦の続きが、今週決まる。"])}` : f("vE", ["先にゴールするのはどちらの勝負服か。馬券と合わせて楽しみたい一戦だ。", "勝てば、しばらくは自慢できる。負けられない理由のあるレースになる。"])],
      rows: own.slice(0, 5).map((x): NewsRow => ["", x.i + 1, frame(x.i + 1, w.entries.length), x.h.name, run3(x.h), "", tally(ran(x.h)), x.o.slice(0, 8)]), head: ["", "番", "", "馬", "近3走", "", "成績", "馬主"], coat: coatOf(a.h), pic: "aiba", score: 90 + (graded(r) ? 6 : 0) }];
  });
}

// ---- 馬主の順位（月に1回）
export function umanushi(world: World, year: number, f: Fude): Item[] {
  if (world.owners.length < 2) return [];
  const v = world.owners.map(o => {
    const rs = Object.values(world.horses).filter(h => h.ownerId === o.id && h.kind === "player").flatMap(h => ran(h).filter(r => r.year === year).map(r => ({ h, r }))), w = rs.filter(x => x.r.place === 1), g = w.filter(x => graded(x.r)).sort((a, b) => gradeScore(b.r.grade) - gradeScore(a.r.grade));
    return { o, n: rs.length, w, g, pt: g.length * 1000 + w.length * 10 + rs.length / 100 };
  }).sort((a, b) => b.pt - a.pt), [a, b] = v as [(typeof v)[number], (typeof v)[number]];
  if (!a.w.length) return [];
  const now = Math.max(...v.flatMap(x => Object.values(world.horses).filter(h => h.ownerId === x.o.id).flatMap(h => ran(h).filter(r => r.year === year).map(r => r.week))), 0), recent = v.flatMap(x => x.g.map(y => ({ ...y, o: x.o }))).filter(x => x.r.week > now - 5);
  const rank = (x: (typeof v)[number]) => 1 + v.filter(y => y.g.length > x.g.length || (y.g.length === x.g.length && y.w.length > x.w.length)).length, tie = rank(b) === 1, best = a.g[0], none = v.filter(x => !x.w.length);
  return [{ key: "ownerrank", cat: "馬主", sub: `${year}年ここまで`, pic: "kiroku", score: 57, title: tie ? `馬主の順位　${a.o.name}さんと${b.o.name}さんが並んで首位` : `${a.o.name}さんが${a.g.length ? `重賞${a.g.length}勝` : `${a.w.length}勝`}で首位　${b.w.length ? `追うのは${b.o.name}さん` : "一歩リード"}`,
    body: [`${f("uL", [`${year}年の馬主の順位をまとめた。`, "今月も、馬主の順位を見ていきたい。", `友達どうしの馬主争い、${year}年ここまでの形はこうなった。`])}${tie ? `${a.o.name}さんと${b.o.name}さんが、${a.g.length ? `重賞${a.g.length}勝、` : ""}合計${a.w.length}勝で並んでいる。` : `首位は${a.o.name}さん。${a.g.length ? `重賞${a.g.length}勝を含む${a.w.length}勝を挙げている。` : `${a.w.length}勝を挙げている。`}`}`,
      recent.length ? `この1か月では、${recent.slice(0, 3).map(x => `${x.o.name}さんの${x.h.name}が${x.r.name}`).join("、")}を勝った。` : f("uR", ["この1か月は、誰も重賞に手が届いていない。", "この1か月、重賞を勝った人はいなかった。"]),
      best ? `${tie ? `${a.o.name}さんの勝利で光るのは` : "支えているのは"}${best.h.name}の${best.r.name}（${gradeText(best.r.grade)}）。${a.g.length > 1 ? `ほかに${a.g.slice(1, 4).map(x => `${x.h.name}の${x.r.name}`).join("、")}もある。` : ""}` : "まだ重賞の勝ち馬は出ていない。最初の1つを誰がつかむかで、順位は大きく動く。",
      b.w.length ? `${tie ? "" : `2位は${b.o.name}さんで${b.g.length ? `重賞${b.g.length}勝、` : ""}合計${b.w.length}勝。`}${b.g[0] ? `${b.g[0].h.name}が${b.g[0].r.name}を勝った。` : ""}${a.g.length - b.g.length <= 1 ? f("uE1", ["重賞を1つ勝てば、順位はすぐに入れ替わる。", "差は小さく、来月には順番が変わっているかもしれない。"]) : f("uE2", ["ここからの追い上げに期待したい。", "大きいレースが続く時期に、差を詰められるか。"])}` : none.length ? `${none.map(x => `${x.o.name}さん`).slice(0, 3).join("、")}は、今年の初勝利を待っている。` : ""].filter(Boolean),
    rows: v.slice(0, 5).map((x): NewsRow => [`${rank(x)}`, 0, 0, x.o.name, `${x.g.length}`, "", `${x.w.length}`, `${x.n}戦`]), head: ["位", "", "", "馬主", "重賞", "", "勝利", "出走"] }];
}

// ---- 2歳・3歳の番付（月に1回）
const pt = (r: RunRecord) => gradeScore(r.grade) * (r.place === 1 ? 1 : r.place === 2 ? 0.4 : r.place === 3 ? 0.25 : 0) * (graded(r) ? 1 : 0.5);
export function banzuke(world: World, last: LastWeek, f: Fude): Item[] {
  const m = monthAt(last.week), S = world.shiryo!, order = [9, 11, 12].includes(m) ? [2, 3] : m === 8 || m === 10 ? [3, 2] : [3];
  for (const age of order) {
    const born = last.year - age, all = Object.values(world.horses).filter(h => !h.retired && !h.fixedAge && h.birthYear === born).map(h => ({ h, p: ran(h).reduce((s, r) => s + pt(r), 0) })).filter(x => winsOf(x.h).some(graded)).sort((a, b) => b.p - a.p || (a.h.id < b.h.id ? -1 : 1)), v = all.slice(0, 5).map(x => x.h);
    if (v.length < 3) continue;
    const was = S.ban?.[born], names = v.map(h => h.name);
    if (was && was.join() === names.join()) continue; // 動きがなければ、別の話題にゆずる
    S.ban = { ...(S.ban ?? {}), [born]: names }; for (const k of Object.keys(S.ban)) if (+k < last.year - 3) delete S.ban[k];
    const a = v[0]!, b = v[1]!, kati = winsOf(a).filter(graded).sort((x, y) => gradeScore(y.grade) - gradeScore(x.grade) || (y.year - x.year) * 52 + y.week - x.week), key = kati[0]!, perfect = v.filter(h => ran(h).length >= 2 && ran(h).every(r => r.place === 1)), up = was && names[0] !== was[0], fresh = was ? v.filter(h => !was.includes(h.name)) : [], own = v.filter(h => h.kind === "player");
    // この年の、その世代の重賞を誰が勝ったか
    const only = RACES.filter(r => r.age === `${age}` && r.sex !== "female" && graded(r) && r.week <= last.week && r.week > last.week - 12).flatMap(r => { const h = Object.values(world.horses).find(x => x.records.some(q => q.raceId === r.id && q.year === last.year && q.place === 1)); return h ? [{ r, h }] : []; }), girls = only.length >= 3 && only.every(x => x.h.sex === "female");
    const next = RACES.filter(r => r.age === `${age}` && (r.grade === "G1") && r.week > last.week).sort((x, y) => x.week - y.week)[0];
    const lead = erabu(f, [
      girls && { tag: "z-hin", p: 80, t: `${only.at(-1)!.r.name}を${only.at(-1)!.h.name}が制し、最近の${age}歳重賞は${only.length}戦続けて牝馬の勝利となった。` },
      up && { tag: "z-up", p: 70, t: `${age}歳の番付で、1位が入れ替わった。前回${was!.includes(a.name) ? `${was!.indexOf(a.name) + 1}位` : "圏外"}だった${a.name}が、トップに立っている。` },
      perfect.length >= 1 && { tag: "z-mu", p: 60, t: `${age}歳世代には、まだ負けていない馬が${perfect.length === 1 ? "いる" : `${perfect.length}頭いる`}。${perfect.slice(0, 2).map(h => h.name).join("と")}だ。` },
      fresh.length > 0 && { tag: "z-new", p: 50, t: `${fresh.map(h => h.name).slice(0, 2).join("と")}が、${age}歳の番付に新しく入ってきた。` },
      { tag: "z-x", p: 30, t: f("z", [`${m}月までの成績をもとに、${age}歳馬の上位5頭を選んだ。`, `${age}歳世代の勢力図を、重賞の成績から並べてみた。`]) },
    ], 1)[0]!.t;
    const w1 = cornersOf(key).length ? { nige: "逃げ切り", mae: "好位からの抜け出し", naka: "中団からの差し切り", ushiro: "後方からの追い込み" }[styleOf(cornersOf(key), key.field ?? 16)] : "";
    return [{ key: `z-${age}`, cat: "番付", sub: `${last.year}年${m}月`, title: girls ? `${age}歳重賞、${only.length}戦続けて牝馬が勝つ　1位は${a.name}` : up ? `${a.name}が${age}歳の1位に浮上　2位は${b.name}` : fresh.length ? f("zF", [`${fresh[0]!.name}が${age}歳の番付入り　1位は${a.name}`, `${age}歳の番付に${fresh[0]!.name}　首位${a.name}を追う`]) : was ? `${a.name}が${age}歳の1位を守る　2位は${b.name}` : f("zT", [`${age}歳の番付　1位は${a.name}、2位に${b.name}`, `${age}歳の主役は${a.name}　追う${b.name}`]), coat: coatOf(a), pic: "kiroku", score: 63 + (own.length ? 8 : 0),
      body: [lead, `${was && !up ? f("zK", ["1位は変わらず", "先頭を守ったのは"]) : "1位の"}${who(world, a)}${was && !up ? `で、${tally(ran(a))}` : `は${tally(ran(a))}`}。${key.year === last.year ? "" : "昨年の"}${key.name}では${w1 ? `${w1}で` : ""}${key.beat ? `2着に${secGap(key.beat)}差をつけた。` : "勝利を挙げた。"}${kati.length >= 2 ? `重賞はすでに${kati.length}勝している。` : ""}2位の${b.name}は${tally(ran(b))}で、${winsOf(b).filter(graded).at(-1)!.name}の勝ち馬だ。`,
        `${own.length ? `${own.map(h => `${who(world, h)}が${v.indexOf(h) + 1}位`).join("、")}に入った。` : ""}${v[2]!.name}、${v[3] ? `${v[3].name}` : ""}${v[4] ? `、${v[4].name}` : ""}も差はない。${next && next.week - last.week > 10 ? f("zE3", ["大きいレースが戻ってくるのは、もう少し先。この間にどれだけ力をつけるかで、順位は変わってくる。", "しばらくは力をためる時期。休み明けの勢力図は、まだ誰にも読めない。"]) : next ? f("zE", [`次の大きな目標は${next.week - last.week}週後の${next.name}。順位が動くのは、これからだ。`, `${next.name}まで、あと${next.week - last.week}週。ここから名前が出てくる馬もいるだろう。`]) : f("zE2", ["これからは、年上の馬との戦いも本格的になる。", "世代の代表として、年上の強豪にどこまで通用するか。"])}`.replace("、も差はない", "も差はない")],
      rows: v.map((h, i): NewsRow => { const g = winsOf(h).filter(graded).sort((x, y) => gradeScore(y.grade) - gradeScore(x.grade))[0]!; return [`${i + 1}`, 0, 0, h.name, tally(ran(h)), "", h.sex === "female" ? "牝" : "牡", ryaku(g.name)]; }), head: ["位", "", "", "馬", "成績", "", "性", "おもな勝ち"] }];
  }
  return [];
}

// ---- 記録
export function kiroku(world: World, last: LastWeek, f: Fude): Item[] {
  const S = world.shiryo!, out: Item[] = [], done = new Set<string>();
  for (const w of last.races) {
    const i = w.result?.place.indexOf(1) ?? -1, h = i >= 0 ? world.horses[w.entries[i]!.horseId] : undefined, id = i >= 0 ? w.entries[i]!.jockey : undefined;
    if (!h || !graded(w.race)) continue;
    const a = ran(h), big = winsOf(h).filter(graded), r = a.at(-1)!;
    let s = 0; while (s < a.length && a[a.length - 1 - s]!.place === 1) s++;
    const base = { coat: coatOf(h), pic: "kiroku" }, table = (list: RunRecord[]): NewsRow[] => list.slice(-5).reverse().map(x => [`${x.year === last.year && x.week === last.week ? "今回" : x.year}`, 0, 0, x.name, `${x.distance}m`, "", gradeText(x.grade).replace(/maiden|c\d/, ""), x.pop ? `${x.pop}人気` : ""]);
    const head = ["", "", "", "レース", "距離", "", "格", ""];
    if (s >= 5) {
      const v = a.slice(-s), gs = v.filter(graded).length, ds = v.map(x => x.distance), lo = Math.min(...ds), hi = Math.max(...ds);
      out.push({ ...base, key: `s-${h.id}`, cat: "記録", sub: "連勝記録", title: f("sT", [`${h.name}の連勝が${s}に　負けたのは${a.at(-s - 1) ? `${a.at(-s - 1)!.name}が最後` : "一度もなし"}`, `${h.name}、止まらない${s}連勝`]), score: 60 + s * 2, keep: s >= 7, rows: table(v), head,
        body: [`${r.name}の勝利で、${who(world, h)}の連勝は${s}まで伸びた。${a.length === s ? "デビューから一度も負けていない。" : `最後に敗れたのは${itsu(last.year, a.at(-s - 1)!)}${a.at(-s - 1)!.name}で、そのときは${placeT(a.at(-s - 1)!)}だった。`}`, `${s}連勝のうち${gs}つが重賞。${lo === hi ? `すべて${lo}mで挙げている。` : hi - lo >= 600 ? `${lo}mから${hi}mまで、距離を選ばずに勝っているところに強さがある。` : `距離は${lo}mから${hi}mの間に集まっている。`}`, f("sE", ["どこまで続くのか。次の相手も、この記録を止めにくる。", "勝ち続けるほど、周りの目は厳しくなる。次の一戦が楽しみだ。"])] });
    }
    const rep = winsOf(h).filter(x => x.raceId === w.race.id);
    if (rep.length >= 2 && rep.at(-2)!.year === last.year - 1) {
      const p = rep.at(-2)!, tate = (x: RunRecord) => (cornersOf(x).length ? `4コーナー${ban(cornersOf(x).at(-1)!)}から` : "");
      out.push({ ...base, key: `y-${h.id}`, cat: "記録", sub: "連覇", title: `${w.race.name}${rep.length >= 3 ? `を${rep.length}度目の制覇` : "を2年続けて制覇"}　${h.name}の勝ち方をくらべる`, score: 58, rows: table(rep), head,
        body: [`${who(world, h)}が、${w.race.name}を2年続けて勝った。同じ馬の2つの勝利をくらべてみる。`, `昨年は${p.pop ? `${p.pop}番人気で、` : ""}${tate(p)}${p.beat !== undefined ? `2着に${secGap(p.beat)}差。` : "勝利。"}今年は${tate(r)}${r.beat !== undefined ? `${secGap(r.beat)}差をつけた。` : "押し切った。"}最後の600mは、昨年が${p.last3f ? sec(p.last3f) : "記録なし"}、今年が${sec(r.last3f)}だった。`, `この1年の成績は${tally(a.filter(x => (x.year - p.year) * 52 + x.week - p.week > 0))}。${f("yE", ["来年も同じ舞台に戻ってくるなら、3年続けての勝利がかかる。", "得意の舞台がある馬は強い。来年の今ごろも、名前を見ることになるかもしれない。"])}`] });
    }
    if (big.length >= 5 && big.length % 5 === 0) out.push({ ...base, key: `g-${h.id}`, cat: "記録", sub: "重賞の勝ち数", title: `${h.name}が重賞${big.length}勝に到達`, score: 59 + big.length, rows: table(big), head,
      body: [`${who(world, h)}が${r.name}を勝ち、重賞の勝ち星が${big.length}になった。最初に重賞を勝ったのは${big[0]!.year}年の${big[0]!.name}だった。`, `${big.filter(top).length ? `そのうち${big.filter(top).length}つは、いちばん格の高いレース。` : "いちばん格の高いレースでの勝利は、まだない。残る目標はそこになる。"}通算では${tally(a)}。`] });
    const n = id ? S.jockey[id] ?? 0 : 0;
    if (id && !done.has(id) && (n >= 5 && n % 5 === 0)) {
      done.add(id);
      const name = jockeyName(id), v = Object.entries(S.jockey).sort((x, y) => y[1] - x[1] || (x[0] < y[0] ? -1 : 1)), above = v.filter(x => x[1] > n), next = above.at(-1);
      out.push({ key: `j-${id}`, cat: "記録", title: `${name}騎手が今年の重賞${n}勝目　${above.length ? `首位まであと${above[0]![1] - n}勝` : "勝ち数でトップ"}`, sub: `${last.year}年の重賞`, pic: "kishu", score: 50 + n / 2, body: [`${name}騎手が${w.race.name}を${h.name}で勝ち、今年の重賞は${n}勝になった。`, above.length ? `今年の勝ち数では${above.length + 1}番目。すぐ上には${jockeyName(next![0])}騎手が${next![1]}勝でいる。` : `今年の勝ち数ではいちばん多い。${v[1] && v[1][0] !== id ? `2番目の${jockeyName(v[1][0])}騎手とは${n - v[1][1]}勝の差がある。` : ""}`], rows: v.slice(0, 5).map(([k, x]): NewsRow => [`${1 + v.filter(y => y[1] > x).length}`, 0, 0, jockeyName(k), `${x}`, "", "", "勝"]), head: ["位", "", "", "騎手", "重賞", "", "", ""] });
    }
  }
  return out;
}

// ---- きょうだい・親子：今週走る馬の、家族の話
export function kazoku(world: World, f: Fude): Item[] {
  const all = Object.values(world.horses), out: Item[] = [], ok = (r: RunRecord) => r.place === 1 && graded(r);
  for (const w of world.races) for (const e of w.entries) {
    const h = world.horses[e.horseId]; if (!h || told(world, "血統", h.name)) continue;
    const r = w.race, me = ran(h), best = winsOf(h).filter(graded);
    const sib = h.damId ? all.filter(x => x !== h && x.damId === h.damId && x.records.some(ok)).sort((a, b) => winsOf(b).filter(graded).length - winsOf(a).filter(graded).length)[0] : undefined;
    const par = ([["父", h.sireId], ["母", h.damId]] as const).flatMap(([k, id]) => { const x = id ? world.horses[id] : undefined; return x && x.records.some(ok) ? [{ k, x }] : []; }), dream = par.find(p => p.x.records.some(q => q.raceId === r.id)), p = dream ?? par[0];
    const line = `今週は${r.name}（${r.course}・${surf(r.surface)}${r.distance}m）に出てくる。`, mine = `${h.name}は${tally(me)}${best.length ? `、重賞${best.length}勝` : ""}。`;
    if (p) {
      const q = p.x.records.filter(z => z.raceId === r.id && z.place).sort((a, b) => a.place! - b.place!)[0], pw = winsOf(p.x).filter(graded).sort((a, b) => gradeScore(b.grade) - gradeScore(a.grade));
      out.push({ key: `f-${h.id}`, cat: "血統", sub: `${r.name}　親子の話`, coat: coatOf(h), pic: "makiba", score: (q?.place === 1 ? 72 : q ? 64 : 50) + (h.kind === "player" ? 14 : 0) + (me.length ? 0 : 6), title: q ? (q.place === 1 ? `${p.k}${p.x.name}も勝った${r.name}に${h.name}が挑む` : `${p.k}が届かなかった${r.name}へ　${p.x.name}の子${h.name}`) : me.length ? `${p.k}は${crown(p.x) || `重賞${pw.length}勝の`}${p.x.name}　${h.name}が${r.name}へ` : `${p.x.name}の子${h.name}がデビュー`,
        body: [`${who(world, h)}（${sexAge(h, world.year)}）の${p.k}は、${pw[0]!.name}などを勝った${p.x.name}。${line}`, q ? `${p.x.name}は${q.year}年の${r.name}で${q.place}着。${q.place === 1 ? "親子での制覇がかかる一戦になる。" : `${p.k}が逃したタイトルを、子がつかみにいく。`}` : `${p.x.name}は重賞を${pw.length}勝し、${pw.slice(0, 3).map(x => x.name).join("、")}を手にした。その力をどこまで受け継いでいるか。`, `${me.length ? mine : ""}${f("fE", ["血統の物語に、新しい1ページが加わるかもしれない。", "親を知っている人ほど、応援したくなる1頭だ。"])}`] });
    } else if (sib && (graded(r) || h.kind === "player")) {
      const older = sib.birthYear < h.birthYear, rel = older ? (sib.sex === "female" ? "姉" : "兄") : sib.sex === "female" ? "妹" : "弟", i = h.sex === "female" ? (older ? "妹" : "姉") : older ? "弟" : "兄", sg = winsOf(sib).filter(graded).sort((a, b) => gradeScore(b.grade) - gradeScore(a.grade)), dam = nameOfHorse(world, h.damId);
      out.push({ key: `f-${h.id}`, cat: "血統", sub: `${r.name}　きょうだいの話`, coat: coatOf(h), pic: "makiba", score: 48 + sg.length * 2 + (h.kind === "player" ? 16 : 0), title: `${crown(sib) || `重賞${sg.length}勝馬`}${sib.name}の${i}${h.name}　${r.name}に挑む`,
        body: [`${who(world, h)}（${sexAge(h, world.year)}）には、${sg[0]!.name}を勝った${rel}の${sib.name}がいる。${dam ? `母は${dam}。` : ""}${line}`, `${sib.name}の重賞は${sg.slice(0, 3).map(x => x.name).join("、")}${sg.length > 3 ? "など" : ""}の${sg.length}勝。${mine}${best.length ? (best.length >= sg.length ? "きょうだいそろって、大きな舞台で結果を出している。" : `${rel}の背中を追っている。`) : `${rel}に続く重賞制覇がかかる。`}`, f("fE2", [`同じ母から生まれた馬が、違う走りを見せるのも競馬の面白さだ。`, `${rel}と似ているところ、違うところを探しながら見たい。`])] });
    }
  }
  return out.sort((a, b) => b.score - a.score);
}

// ---- 名勝負：先週のレースの、昔の回（月に2回）
export function meishobu(world: World, last: LastWeek, f: Fude): Item[] {
  const cand = last.races.flatMap((w: WeekRace) => {
    const i = w.result?.place.indexOf(1) ?? -1, now = i >= 0 ? world.horses[w.entries[i]!.horseId] : undefined;
    if (!now || !graded(w.race)) return [];
    return Object.values(world.horses).flatMap(h => h.records.filter(r => r.raceId === w.race.id && r.place === 1 && r.year < last.year && r.year >= last.year - 3 && cornersOf(r).length && r.beat !== undefined).flatMap(r => {
      if (h === now) return [];
      const after = ran(h).filter(x => (x.year - r.year) * 52 + x.week - r.week > 0), big = after.filter(x => x.place === 1 && graded(x)), g1 = big.filter(top), y = last.year - r.year;
      return [{ w, now, h, r, after, big, g1, y, p: g1.length * 14 + big.length * 4 + (r.beat! < 0.1 ? 14 : r.beat! > 0.8 ? 10 : 0) + ((r.pop ?? 0) >= 6 ? 12 : 0) + (top(r) ? 14 : 0) + (h.kind === "player" ? 25 : 0) - y * 3 }];
    }));
  }).filter(x => !told(world, "名勝負", `${x.y}年前の${x.r.name}`)).sort((a, b) => b.p - a.p)[0];
  if (!cand) return [];
  const { h, r, after, big, g1, y, now } = cand, nr = now.records.find(q => same(q, { ...r, year: last.year, week: last.week })) ?? ran(now).at(-1)!, c = cornersOf(r), st = styleOf(c, r.field ?? 16);
  const run2 = Object.values(world.horses).find(x => x !== h && x.records.some(q => same(q, r) && q.place === 2));
  const san = ["皐月賞", "日本ダービー", "菊花賞"].every(n => winsOf(h).some(q => q.name === n)) && after.some(q => q.name === "菊花賞" && q.place === 1);
  return [{ key: `m-${r.raceId}`, cat: "名勝負", sub: `${r.year}年の${r.name}`, coat: coatOf(h), pic: r.surface === "turf" ? "turf2" : "dirt2", score: 52 + Math.min(18, cand.p / 4), title: `${y}年前の${r.name}　${san ? `${h.name}は、ここから三冠へ` : g1.length ? `${h.name}は、ここから${g1[0]!.name}へ` : r.beat! < 0.1 && run2 ? `${h.name}と${run2.name}の大接戦` : (r.pop ?? 0) >= 6 ? `${r.pop}番人気${h.name}の大仕事` : `${h.name}が見せた${STYLE[st].replace("から", "からの勝利")}`}`,
    body: [`${r.year}年${monthAt(r.week)}月、${r.course}。${r.field ? `${r.field}頭で争われた` : ""}${r.name}で、${r.pop ? `${r.pop}番人気の` : ""}${crownName(world, h, r)}が${{ nige: "先頭を譲らないまま", mae: `${ban(c.at(-1)!)}で直線を向き`, naka: `4コーナー${c.at(-1)}番手から`, ushiro: `4コーナー${c.at(-1)}番手という後ろの位置から` }[st]}${st === "mae" ? "、抜け出した" : "勝ち切った"}。${run2 ? `2着の${run2.name}との差は${secGap(r.beat!)}${r.beat! < 0.05 ? "もの" : ""}だった。`.replace("わずかなもの", "わずか") : `2着とは${secGap(r.beat!)}差だった。`}`,
      after.length ? `${h.name}はその後、${big.length ? `${big.slice(0, 3).map(x => x.name).join("、")}${big.length > 3 ? "など重賞を" + big.length + "勝。" : "を勝った。"}${san ? "三冠馬として、歴史に名前を残している。" : ""}` : `重賞の勝ち星には届いていない。${after.length}戦して、いちばん良い着順は${Math.min(...after.map(x => x.place ?? 99))}着。`}${h.retired ? "今はもう、現役を退いている。" : ""}` : "その勝利を最後に、ターフを離れている。",
      `それから${y}年。今年の${r.name}は、${crownName(world, now, nr)}が${nr.beat !== undefined ? `${secGap(nr.beat)}差で` : ""}勝った。${nr.beat !== undefined && Math.abs(nr.beat - r.beat!) >= 0.3 && nr.beat > r.beat! ? f("mE1", [`着差だけなら、${y}年前の勝ち馬を上回っている。`, "着差をくらべれば、今年のほうが大きい。"]) : g1.length ? `${h.name}と同じ道を歩めるか。ここからの走りに注目したい。` : f("mE2", ["この勝利が、どんな物語の始まりになるのか。", "数年後、この1勝がどう語られるのかも楽しみだ。", "同じレースでも、勝ち方は年ごとに違う。だから面白い。", `${h.name}の名前を思い出しながら、新しい勝ち馬の次の走りを待ちたい。`])}`],
    rows: ([[r, h], [nr, now]] as const).map(([q, x]): NewsRow => [`${q.year}`, 0, 0, x.name, q.beat !== undefined ? q.beat.toFixed(1) : "", "", q.last3f ? q.last3f.toFixed(1) : "", q.pop ? `${q.pop}人気` : ""]), head: ["年", "", "", "勝ち馬", "着差", "", "上がり", ""] }];
}
