// 競馬ニュース（案2）。入口＝大きな記事・2つの記事・新着の一覧・注目の馬。押すと、記事だけの画面になる
import { useState } from "react";
import type { NewsArticle, NewsCat, NewsStar, World } from "../../game/types";
import { Gamen, Ita, Kami, Nokori, Tile, Gin, Waku, faceOf, useFuda } from "../bu";
import { weekLabel } from "../format";
import { Hitokoto } from "../Hitokoto";
import { useStore } from "../store";
import "./news.css";

const TABS: [string, NewsCat[] | null][] = [["すべて", null], ["レース", ["結果", "馬券", "海外", "中央", "地方"]], ["展望", ["展望", "対決", "データ", "次走"]], ["愛馬", ["愛馬", "引退", "牧場", "厩舎"]], ["番付", ["番付", "馬主", "騎手"]], ["読み物", ["記録", "血統", "名勝負"]]];
const COLOR: Record<NewsCat, string> = { 結果: "#1d45ad", 展望: "#5b3a9b", データ: "#0f6f7c", 次走: "#2f5f8f", 愛馬: "#b51d25", 馬券: "#86571a", 騎手: "#4a545f", 血統: "#7d5312", 牧場: "#156a30", 記録: "#8a2f5f", 海外: "#1f6f9c", 引退: "#4a545f", 対決: "#b8480f", 馬主: "#0f6f7c", 番付: "#156a30", 名勝負: "#5a4632", 厩舎: "#4a545f", 中央: "#1d45ad", 地方: "#7a4a16" };
const MOVE: Record<NewsStar["move"], [string, string]> = { new: ["新", "#f3d27c"], up: ["↑", "#ff9a8a"], down: ["↓", "#8fc0f5"], same: ["→", "#d3d9df"] };
// 絵の名前 → ファイルと、見せる所。無い名前は、馬の毛色の絵
const PIC: Record<string, [string, string?]> = { umaya: ["./gamen/bg_nyukyu.jpg", "10% 40%"], makiba: ["./gamen/bg_boku.jpg", "20% 40%"], seri: ["./gamen/bg_seri.jpg", "0% 40%"], kiroku: ["./gamen/bg_hyosho.jpg", "100% 30%"], kishu: ["./gamen/bg_umanushi.jpg", "0% 10%"], kaigai: ["./gamen/bg_title.jpg", "30% 60%"] };
for (const n of ["turf1", "turf2", "turf3", "dirt1", "dirt2", "dirt3", "mukou", "mukoud", "baken", "data"]) PIC[n] = [`./news/${n}.jpg`];
const picOf = (a: NewsArticle) => { const [url, at = "50% 50%"] = PIC[a.pic ?? ""] ?? [faceOf(a.coat ?? "鹿毛").im, "72% 30%"]; return { backgroundImage: `url(${url})`, backgroundPosition: at }; };
const bodyOf = (a: NewsArticle): string[] => (typeof a.body === "string" ? [a.body] : a.body);

const Cat = ({ a }: { a: NewsArticle }) => <Tile iro={COLOR[a.cat]} style={{ height: 18, padding: "0 7px", fontSize: 11.5, color: "#fff", flex: "none" }}>{a.cat}</Tile>;

export function News({ world, left, onBack }: { world: World; left: number; onBack: () => void }) {
  const issues = world.news ?? [];
  const [no, setNo] = useState(issues.length - 1), [tab, setTab] = useState(0), [open, setOpen] = useState<NewsArticle | null>(null);
  const issue = issues[no], cats = TABS[tab]![1], list = (issue?.articles ?? []).filter(a => !cats || cats.includes(a.cat));
  const { net } = useStore(), fuda = useFuda(left);
  const koe = (title: string) => `n:${issue?.year}:${issue?.week}:${title}`.slice(0, 80), kazu = (title: string) => net?.tomo?.koto.filter(x => x.k === koe(title)).length ?? 0;
  const turn = (d: number) => { setNo(no + d); setOpen(null); };
  // 大きな記事はいちばん上。下の2つは、できるだけ違う種類から
  const big = list[0], two = big ? [...list.slice(1).filter((a, i, l) => a.cat !== big.cat && l.findIndex(x => x.cat === a.cat) === i), ...list.slice(1)].filter((a, i, l) => l.indexOf(a) === i).slice(0, 2) : [];
  const rest = list.filter(a => a !== big && !two.includes(a));
  let tabX = 78;
  const row = (a: NewsArticle, i: number) => (
    <button type="button" key={a.title + i} className="nw-row" data-oto="mekuru" onClick={() => setOpen(a)}>
      <Cat a={a} /><b>{a.title}</b>
      <small>{kazu(a.title) > 0 ? <i>一言{kazu(a.title)}</i> : (a.hot ?? 0) >= 70 ? <s>注目</s> : null}</small>
    </button>
  );
  const at = open ? list.indexOf(open) : -1;
  return (
    <Gamen bg="./gamen/bg_yoso.jpg" kurai>
      <Ita x={0} y={10} w={844} h={34} line={0} />
      <Ita x={0} y={10} w={70} h={40} line={0} style={{ paddingLeft: 44 }} onClick={open ? () => setOpen(null) : onBack} label="戻る"><i className="bk" /></Ita>
      {TABS.map(([name], i) => {
        const w = name.length * 13.5 + 26, x = tabX;
        tabX += w + 4;
        const Board = tab === i ? Gin : Ita;
        return <Board key={name} x={x} y={8} w={w} h={38} oto="mekuru" style={{ justifyContent: "center", fontSize: 13.5, padding: 0 }} onClick={() => { setTab(i); setOpen(null); }}>{tab === i ? <b>{name}</b> : name}</Board>;
      })}
      {left < Infinity && (fuda ? <div className="y-time nw-time"><Nokori left={left} /></div> : <Ita x={690} y={10} w={154} h={34} line={0} style={{ paddingRight: 44 }}><Nokori left={left} /></Ita>)}

      {open ? <>
        <Kami key={`k${open.title}`} x={44} y={54} w={446} h={324}>
          <div className="nw nw-kiji">
            <div className="nw-sub"><Cat a={open} /><span>{issue && weekLabel(issue.year, issue.week)}{open.sub && `　${open.sub}`}</span></div>
            <h1>{open.sub ? open.title.replace(/／.*$/, "") : open.title}</h1>
            {bodyOf(open).map((t, i) => <p key={i}>{t}</p>)}
          </div>
        </Kami>
        <Kami key={`h${open.title}`} x={500} y={54} w={300} h={324}>
          <div className="nw nw-hyo">
            <div className={`nw-pic${open.rows ? "" : " oo"}`} style={picOf(open)} />
            <div className="nw-migi">
              {open.rows && <table>
                {open.head && <thead><tr>{open.head.map((t, i) => (i === 1 && !open.rows![0]![1] ? null : i === 2 ? null : <th key={i}>{t}</th>))}</tr></thead>}
                <tbody>{open.rows.map((r, i) => <tr key={i}><td className="n">{r[0]}</td>{r[1] > 0 && <td><Waku waku={r[2]} n={r[1]} s={20} z={14} /></td>}<td className="na">{r[3]}</td><td className="n">{r[4]}</td><td>{r[5]}</td><td className={/^[\d.]+$/.test(r[6]) ? "n" : ""}>{r[6]}</td><td>{r[7]}</td></tr>)}</tbody>
              </table>}
              {open.pay && <div className="nw-pay"><span>払い戻し</span>{open.pay.map(p => <span key={p.name}>{p.name}<b>{p.rate}</b></span>)}</div>}
              {open.next && <div className="nw-next"><span>次走</span>{open.next}</div>}
              <Hitokoto key={koe(open.title)} k={koe(open.title)} />
              {at >= 0 && list.length > 1 && <button type="button" className="nw-tsugi" data-oto="mekuru" onClick={() => setOpen(list[(at + 1) % list.length]!)}><span>次の記事</span>{list[(at + 1) % list.length]!.title}</button>}
            </div>
          </div>
        </Kami>
      </> : <>
        {big ? <button type="button" key={`b${big.title}`} className="nw-big osu" data-oto="mekuru" style={picOf(big)} onClick={() => setOpen(big)}><span className="nw-kage"><span className="nw-sub"><Cat a={big} /><span>{big.sub}</span></span><b>{big.title.replace(/／.*$/, "")}</b></span></button>
          : <Kami x={44} y={54} w={404} h={226}><p className="nw-none">この週の記事はありません</p></Kami>}
        {two.map((a, i) => <button type="button" key={a.title} className="nw-ko osu" data-oto="mekuru" style={{ left: 44 + i * 206 }} onClick={() => setOpen(a)}><i style={picOf(a)} /><span><Cat a={a} /><b>{a.title.split("　")[0]}</b></span></button>)}
        <Kami x={458} y={54} w={342} h={208}>
          <div className="nw">
            <div className="nw-week">
              <button type="button" disabled={no <= 0} onClick={() => turn(-1)} aria-label="前の週">‹</button>
              <span>{issue ? weekLabel(issue.year, issue.week) : "ニュース"}　{list.length}本</span>
              <button type="button" disabled={no >= issues.length - 1} onClick={() => turn(1)} aria-label="次の週">›</button>
            </div>
            <div className="nw-list">{rest.map(row)}{!rest.length && <p className="nw-none">ほかの記事はありません</p>}</div>
          </div>
        </Kami>
        <Ita x={458} y={270} w={342} h={108} style={{ display: "block", padding: "5px 12px" }}>
          <div className="nw-stars"><div className="f12">注目の馬<span className="g">　前の週とくらべて</span></div>
            {(issue?.stars ?? []).map((s, i) => <div key={s.id}><b className={`n ${i === 0 ? "kin" : "gin"}`}>{i + 1}</b><b>{s.name}</b><small className="g">{s.reason}</small><em style={{ color: MOVE[s.move][1] }}>{MOVE[s.move][0]}</em></div>)}
          </div>
        </Ita>
      </>}
    </Gamen>
  );
}
