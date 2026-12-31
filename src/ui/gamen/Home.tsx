// 週の準備。愛馬が主役で、右に行き先5つ。馬がいないあいだは、愛馬の代わりに今週の大一番を映す
import { useMemo, useState } from "react";
import { ownerAt, slotsOf } from "../../game/owner";
import { marketWeeks } from "../../game/stable";
import { TeiSho } from "../Teitetsu";
import type { HorseView, Notice, World } from "../../game/types";
import { canClose, coltView, hitRate, needsAnswer, planned, stableView, waiting, weekView, type RaceView } from "../miru";
import { Aka, Gamen, Ita, Kin, Wa, kakuText, ookii } from "../bu";
import { surfaceLabel, weekLabel } from "../format";

export type Yukisaki = "yoso" | "aiba" | "boku" | "news" | "kiroku" | "tomo" | "junbi";
export interface HomeProps { world: World; /** 残りの秒 */ left: number; /** 友達の準備 */ friends?: { name: string; ok: boolean }[]; /** 友達の画面を開ける（つないで登録した人） */ tomo?: boolean; /** 今週は見るだけ */ miru?: boolean; /** 準備OKを押した */ done?: boolean; onGo: (to: Yukisaki, horseId?: string) => void }

/** 知らせ1つを1行に */
function noticeText(world: World, n: Notice): string | null {
  const name = n.horseId ? world.horses[n.horseId]?.name : n.name;
  if (!name) return null;
  if (n.kind === "abroad") return `${name}が${n.race ?? "海外GⅠ"}を勝つ`;
  if (n.kind === "retire") return `${name}が${n.name ? `${n.name}のため` : ""}引退`;
  if (n.kind === "injury") return `${name}は${n.weeks ?? 1}週の休み`;
  if (n.kind === "trainer") return `${name}の厩舎が変わる`;
  if (n.kind === "kai") return n.text ?? "";
  if (n.kind === "skill") return "新しいスキルの知らせ";
  return null;
}
/** 1番人気の馬（倍率がまだ無ければ1番の馬） */
const favorite = (r?: RaceView): HorseView | undefined => (r?.entries.find(e => e.odds?.pop === 1) ?? r?.entries[0])?.horse;

/** 愛馬の今週の様子 */
function planText(world: World, h: HorseView): string {
  const now = world.races.find(w => w.entries.some(e => e.horseId === h.id));
  if (now) return `今週は${now.race.name}に出走`;
  if (h.paused) return "今週は出走なし　休止中";
  if (h.restUntil) return "今週は出走なし　休養中";
  const p = planned(world, h.id);
  if (p && p.week === world.week && !/^(G|Jpn)/.test(p.race.grade)) return `今週は${p.race.name}に出走`; // 先週返事をした条件戦は、今週走る
  return `今週は出走なし　次は${p ? `${weekLabel(world.year, p.week).split(" ")[1]} ${p.race.name}` : "まだ決めていない"}`;
}

export function Home({ world, left, friends = [], tomo, miru, done, onGo }: HomeProps) {
  const me = ownerAt(world), v = useMemo(() => {
    const races = weekView(world), horses = stableView(world), main = races[races.length - 1], graded = races.filter(r => /^(G|Jpn)\d$/.test(r.race.grade));
    const rate = hitRate(world, world.year), list = (world.notices ?? []).map(n => noticeText(world, n)).filter(Boolean), news = list[0], fav = favorite(main);
    return { races, horses, main, fav, others: graded.filter(r => r !== main).length, wait: waiting(world), rate, newsCount: list.length, news: news ?? (fav ? `${fav.name}が1番人気` : "今週の知らせはなし") };
  }, [world]);
  const { horses, main, fav, wait } = v, race = main?.race;
  const [at, setAt] = useState(() => Math.max(0, horses.findIndex(h => needsAnswer(world, h.id))));
  const horse = horses[Math.min(at, horses.length - 1)], big = ookii((horse ?? fav)?.coatName ?? "鹿毛");
  const [, lap = "", year = "", month = "", week = ""] = weekLabel(world.year, world.week).match(/^(.*?)(\d+)年 (\d+)月(\d+)週$/) ?? [];
  const marked = v.races.filter(r => Object.values(me.marks[r.race.id] ?? {}).some(Boolean)).length;
  const turn = (d: number) => setAt((at + d + horses.length) % horses.length);
  const colts = coltView(world), room = v.horses.length + colts.filter(c => c.name).length < slotsOf(me);
  const nameless = room ? colts.filter(c => !c.name && c.ready).length : 0; // 枠が空いていなければ、入厩できない
  const first = !miru && !canClose(world, me); // まだ1頭も持ったことがない。買わなくても、準備OKは押せる
  const rows = [
    { to: "aiba", name: "愛馬", d: "uma", hot: wait > 0, no: wait, off: false, text: !horse ? (colts.length ? "買った馬の入厩を待っています" : "まだいない") : wait > 0 ? "調教師が返事を待っています" : "変わりなし" },
    { to: "boku", name: "牧場", d: "saku", hot: first, no: nameless, off: false, text: first ? "まず1頭買うと、愛馬で遊べる" : nameless ? "名前を付けて入厩できる馬がいます" : horse ? `1歳馬と2歳馬は、あと${marketWeeks(world)}週で入れ替わる` : "馬を買える" },
    { to: "news", name: "ニュース", d: "news", hot: false, no: v.newsCount, off: !world.news?.length, text: world.news?.at(-1)?.articles[0]?.title ?? v.news },
    { to: "kiroku", name: "記録", d: "hai", hot: false, no: 0, off: false, text: v.rate === null ? "今年の的中はまだ" : <>今年の的中率　<b className="n" style={{ fontSize: 20, color: "#fff" }}>{Math.round(v.rate * 100)}</b> %</> },
  ] as const;

  return (
    <Gamen bg={big.bg} kiri={big.kiri} medals={me.medals} left={left}>
      <TeiSho world={world} />
      <Ita x={0} y={14} w={218} h={38} cut={16} style={{ paddingLeft: lap ? 14 : 44 }}>
        {lap && <span className="f12 g" style={{ marginRight: 5 }}>{lap}</span>}
        <b className="n g" style={{ fontSize: 19, marginRight: 16 }}>{year}</b>
        <b className="n gin" style={{ fontSize: 34 }}>{month}</b><span className="f16" style={{ margin: "6px 5px 0 2px" }}>月</span>
        <b className="n gin" style={{ fontSize: 34 }}>{week}</b><span className="f16" style={{ margin: "6px 0 0 2px" }}>週</span>
      </Ita>

      <Kin x={484} y={58} w={316} h={110} onClick={() => onGo("yoso")} label="予想">
        <b className="a kin min" style={{ left: 14, top: 13, width: 222, height: 44, lineHeight: "44px", fontSize: race ? Math.min(34, 218 / nameWidth(race.name)) : 20 }}>{race?.name ?? "今週は重賞なし"}</b>
        {race && <b className="a kin min" style={{ right: 20, top: 23, fontSize: 19, lineHeight: "25px" }}>{kakuText(race.grade)}</b>}
        <i className="a" style={{ left: 14, right: 14, top: 62, height: 1, background: "linear-gradient(90deg,transparent,rgba(255,226,150,.8),transparent)" }} />
        <Wa x={16} y={69} r={34} m="kin" d="maru" />
        <span className="a go" style={{ left: 60, right: 20, top: 68, height: 36, display: "flex", alignItems: "center" }}>
          <b className="t" style={{ fontSize: 23, marginRight: 14 }}>予想</b>
          <span className="f12" style={{ lineHeight: "16px", marginRight: "auto" }}>{v.others ? `ほか重賞${v.others}つ` : "今週の重賞は1つ"}<br /><span style={{ color: "#f0dfb4" }}>{marked === 0 ? "印はまだ付けていない" : marked === v.races.length ? "印は全部済み" : `印は${marked}つまで済み`}</span></span>
        </span>
      </Kin>

      {rows.map((r, i) => (
        <Ita key={r.to} x={498} y={180 + i * 36} w={302} h={29} hot={r.hot} m={r.hot ? "aka" : undefined} hidari={16} style={{ padding: "0 12px 0 28px" }} disabled={r.off} onClick={() => onGo(r.to, r.to === "aiba" ? horse?.id : undefined)}>
          <b className="t" style={{ fontSize: 17.5, marginRight: 10 }}>{r.name}</b><span className="f12 sp cut" style={{ color: r.hot ? "#fff" : "#d3d9df" }}>{r.text}</span>
        </Ita>
      ))}
      {rows.map((r, i) => <Wa key={r.to} x={482} y={177.5 + i * 36} r={34} d={r.d} m={r.hot ? "aka" : undefined}>{r.no > 0 && <i className="no">{r.no}</i>}</Wa>)}

      <Ita x={74} y={348} w={328} h={23} line={0} style={{ padding: "0 12px 0 28px" }}>
        <span className="f12 cut">{horse ? planText(world, horse) : race ? `${race.course} ${surfaceLabel(race.surface)}${race.distance}m ${main!.entries.length}頭${fav ? `　1番人気 ${fav.name}` : ""}` : "牧場で馬を買える"}</span>
      </Ita>
      <Ita x={66} y={314} w={356} h={34} hidari={22} style={{ padding: "0 14px 0 36px" }} onClick={() => onGo(horse ? "aiba" : race ? "yoso" : "boku", horse?.id)}>
        <b className="f20 t cut">{horse?.name ?? race?.name ?? "馬はまだいない"}</b>
        <span className="f12 g sp" style={horse && horses.length > 1 ? { width: 56, marginRight: 16, textAlign: "center" } : { paddingLeft: 8 }}>{horse ? (horses.length > 1 ? `${at + 1} / ${horses.length}頭` : "1頭") : race ? "今週の大一番" : ""}</span>
      </Ita>
      {horse && horses.length > 1 && ([[-1, 312, "前の馬", "hi"], [1, 384.5, "次の馬", "mi"]] as const).map(([d, x, label, c]) => (
        <button key={c} type="button" className="a osu" aria-label={label} style={{ left: x, top: 311, width: 40, height: 40, display: "grid", placeItems: "center" }} onClick={() => turn(d)}><i className={c} /></button>
      ))}
      <Wa x={44} y={306} r={50} im={big.face.im} src={big.face.src} />

      {friends.slice(0, 2).map((f, i) => <Ita key={f.name} x={490 + i * 54} y={358} w={50} h={18} line={0} style={{ justifyContent: "center", fontSize: 12 }}><span className="cut">{f.name}</span></Ita>)}
      {friends.slice(0, 2).map((f, i) => <Wa key={f.name} x={501 + i * 54} y={329} r={28} m={f.ok ? "ok" : undefined} d={f.ok ? "ok" : undefined} />)}
      {tomo && <Ita x={428} y={338} w={58} h={34} line={0} style={{ justifyContent: "center", padding: 0, fontSize: 13 }} onClick={() => onGo("tomo")}>友達</Ita>}
      <Aka x={604} y={332} w={240} h={44} disabled={miru} go={!done} oto={done ? "modoru" : tomo ? "none" : undefined} onClick={() => onGo("junbi")}>{miru ? "今週は見るだけ" : done ? "OKを取り消す" : "準備OK"}</Aka>
    </Gamen>
  );
}

/** 字の幅の目安（全角1、半角0.55）。題字を枠に収めるため */
const nameWidth = (s: string): number => [...s].reduce((a, c) => a + (/[ -~]/.test(c) ? .55 : 1), 0);
