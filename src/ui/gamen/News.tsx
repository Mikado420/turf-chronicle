// 競馬ニュース。左に見出し、まん中に記事、右に注目の馬5頭
import { useState } from "react";
import type { NewsCat, NewsStar, World } from "../../game/types";
import { Gamen, Gin, Ita, Kami, Tile, faceOf } from "../bu";
import { clock, weekLabel } from "../format";
import { Hitokoto } from "../Hitokoto";
import { useStore } from "../store";
import "./news.css";

const TABS: [string, NewsCat[] | null][] = [["すべて", null], ["レース", ["中央", "地方", "馬券"]], ["愛馬", ["愛馬"]], ["牧場", ["牧場"]], ["騎手・調教師", ["厩舎"]]];
const COLOR: Record<NewsCat, string> = { 中央: "#1d45ad", 愛馬: "#b51d25", 地方: "#7a4a16", 馬券: "#86571a", 牧場: "#156a30", 厩舎: "#4a545f" };
const MOVE: Record<NewsStar["move"], [string, string]> = { new: ["新", "#f3d27c"], up: ["↑", "#ff9a8a"], down: ["↓", "#8fc0f5"], same: ["→", "#d3d9df"] };

export function News({ world, left, onBack }: { world: World; left: number; onBack: () => void }) {
  const issues = world.news ?? [];
  const [no, setNo] = useState(issues.length - 1), [tab, setTab] = useState(0), [at, setAt] = useState(0);
  const issue = issues[no];
  const cats = TABS[tab]![1];
  const list = (issue?.articles ?? []).filter(a => !cats || cats.includes(a.cat));
  const top = tab === 0 ? issue?.top : undefined;
  const article = list[at];
  const pic = faceOf(article?.coat ?? "鹿毛").im;
  const turn = (d: number) => { setNo(no + d); setAt(0); };
  const { net } = useStore();
  const koe = (title: string) => `n:${issue?.year}:${issue?.week}:${title}`.slice(0, 80);
  const kazu = (title: string) => net?.tomo?.koto.filter(x => x.k === koe(title)).length ?? 0;
  let tabX = 78;

  return (
    <Gamen bg="./gamen/bg_yoso.jpg">
      <Ita x={0} y={10} w={844} h={34} line={0} />
      <Ita x={0} y={10} w={70} h={40} line={0} style={{ paddingLeft: 44 }} onClick={onBack} label="戻る"><i className="bk" /></Ita>
      {TABS.map(([name], i) => {
        const w = name.length * 13.5 + 30, x = tabX;
        tabX += w + 5;
        const Board = tab === i ? Gin : Ita;
        return <Board key={name} x={x} y={7} w={w} h={40} style={{ justifyContent: "center", fontSize: 13.5 }} onClick={() => { setTab(i); setAt(0); }}>{tab === i ? <b>{name}</b> : name}</Board>;
      })}
      {left < Infinity && <Ita x={714} y={10} w={130} h={34} line={0} style={{ justifyContent: "center", gap: 8 }}><span className="f12 g">残り</span><b className="n" style={{ fontSize: 20 }}>{clock(left)}</b></Ita>}
      <Kami x={44} y={54} w={292} h={324}>
        <div className="nw">
          <div className="nw-week">
            <button type="button" disabled={no <= 0} onClick={() => turn(-1)} aria-label="前の週">‹</button>
            <span>{issue ? `${weekLabel(issue.year, issue.week)}のできごと` : "ニュース"}</span>
            <button type="button" disabled={no >= issues.length - 1} onClick={() => turn(1)} aria-label="次の週">›</button>
          </div>
          <div className="nw-list">
            {list.map((a, i) => (
              <button type="button" key={a.title + i} className={`nw-row${i === at ? " on" : ""}`} onClick={() => setAt(i)}>
                <Tile iro={COLOR[a.cat]} style={{ width: 34, height: 20, justifyContent: "center", fontSize: 12, color: "#fff", flex: "none" }}>{a.cat}</Tile>
                <b>{a.title}</b>
                {!!kazu(a.title) && <small style={{ marginLeft: "auto", flex: "none", color: "#1d45ad" }}>一言{kazu(a.title)}</small>}
              </button>
            ))}
            {!list.length && <div className="nw-none">この週の記事はありません</div>}
          </div>
        </div>
      </Kami>
      <Kami x={346} y={54} w={270} h={324}>
        {article && <div className="nw">
          <div className="nw-pic"><img src={pic} alt="" /></div>
          <div className="nw-body">
            <b className="f16">{article.title}</b>
            <p>{article.body}</p>
            {article.next && <div className="nw-next"><span>次走</span>{article.next}</div>}
            <Hitokoto key={koe(article.title)} k={koe(article.title)} />
            {top && at === 0 && <div className="nw-top"><b>10大ニュース</b>{top.map((t, i) => <div key={t + i}>{i + 1}　{t}</div>)}</div>}
          </div>
        </div>}
      </Kami>
      <Ita x={626} y={54} w={174} h={324} style={{ display: "block", padding: "9px 10px" }}>
        <b style={{ fontSize: 14, display: "block", height: 24 }}>注目の馬</b>
        {(issue?.stars ?? []).map((s, i) => (
          <div key={s.id} className="nw-star">
            <b className={`n ${i === 0 ? "kin" : "gin"}`}>{i + 1}</b>
            <span><b>{s.name}</b><small className="g">{s.reason}</small></span>
            <em style={{ color: MOVE[s.move][1] }}>{MOVE[s.move][0]}</em>
          </div>
        ))}
      </Ita>
    </Gamen>
  );
}
