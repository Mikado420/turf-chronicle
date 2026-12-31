// 留守中のできごと。戻ったときに1度だけ出す。愛馬を今戻すか、年をとらずに戻せる時期まで待つかを選ぶ
import { useState } from "react";
import { CONFIG } from "../../config";
import { absWeek } from "../../game/seed";
import type { Rusu, World } from "../../game/types";
import { Gamen, Ita } from "../bu";
import { weekLabel } from "../format";
import { dispatch, online } from "../store";
import { dayLabel, Note, Red, Sub } from "./aiba-bu";

/** 1画面に出す頭数。多いときは送る */
const PAGE = 4;
const when = (x: { year: number; week: number }) => weekLabel(x.year, x.week);

export function Rusuchu({ world, rusu, prep }: { world: World; rusu: Rusu; prep: boolean }) {
  const [horses] = useState(rusu.horses), [page, setPage] = useState(0), [asked, setAsked] = useState<string[]>([]); // 戻した馬は届く一覧から消えるので、開いたときの一覧を残す
  const rest = new Map(rusu.horses.map(h => [h.id, h])), pages = Math.ceil(horses.length / PAGE), diff = rusu.medals - rusu.was;
  const back = (id: string) => { setAsked(a => [...a, id]); dispatch({ type: "resume", horseId: id }); };
  const backWeek = (wait: number) => dayLabel(((absWeek(world) + wait - 1) % 52) + 1);
  const won = [...rusu.bids.map(b => `${b.name}を${b.price.toLocaleString()}枚で落札`), ...rusu.foals.map(f => `${f}が生まれた`)];
  return (
    <Gamen bg="./gamen/bg_aiba.jpg" title="留守中のできごと" titleW={250} medals={rusu.medals}>
      <Ita x={44} y={56} w={756} h={30} style={{ padding: "0 16px", gap: 10 }}>
        <b>{when(rusu.from)}</b><span className="f12 g">から</span><b>{when(rusu.to)}</b><span className="f12 g">に戻るまで</span><span className="f12">{rusu.weeks}週</span>
        <span className="f12 g sp">手持ち {rusu.was.toLocaleString()}枚 → {rusu.medals.toLocaleString()}枚</span><b className={`n${diff > 0 ? " kin" : ""}`}>{diff > 0 ? "+" : ""}{diff.toLocaleString()}</b>
      </Ita>

      {!horses.length && <Note x={44} y={94} w={466} h={44}><span className="f12">休止にした愛馬はいません。</span></Note>}
      {horses.slice(page * PAGE, (page + 1) * PAGE).map((first, i) => {
        const h = rest.get(first.id), y = 94 + i * 54;
        return (
          <Ita key={first.id} x={44} y={y} w={466} h={48} line={.9} style={{ padding: "0 8px 0 16px", gap: 8 }}>
            <div style={{ minWidth: 0, flex: 1, lineHeight: "18px" }}>
              <div className="cut"><b>{first.name}</b><span className="f12 g">　{first.now}歳　{h ? "休止中" : "戻しました"}{first.run && `　${first.run}`}</span></div>
              <div className="f12 cut">{!h ? "次走は「愛馬」で決めます" : !h.wait ? `いま戻すと${h.age}歳` : <><span className="kin">いま戻すと{h.age}歳になります</span>　{backWeek(h.wait)}からなら年をとりません</>}</div>
            </div>
            {h && <button className="modosu" disabled={!prep || asked.includes(first.id)} onClick={() => back(first.id)}>戻す</button>}
          </Ita>
        );
      })}
      {pages > 1 && <Sub x={410} y={312} w={100} h={26} onClick={() => setPage((page + 1) % pages)}>次の馬 {page + 1}/{pages}</Sub>}

      <Ita x={530} y={94} w={270} h={26} line={0} style={{ padding: "0 14px" }}><span className="f12 g">代理の入札と牧場</span></Ita>
      <Note x={530} y={122} w={270} h={66}><div className="f12" style={{ lineHeight: "18px" }}>{won.length ? won.slice(0, 3).map((t, i) => <div key={i} className="cut">{t}{i === 2 && won.length > 3 && `　ほか${won.length - 3}つ`}</div>) : "ありません"}</div></Note>
      <Ita x={530} y={196} w={270} h={26} line={0} style={{ padding: "0 14px" }}><span className="f12 g">話題</span></Ita>
      <Note x={530} y={224} w={270} h={84}><div className="f12" style={{ lineHeight: "18px" }}>{rusu.news.length ? rusu.news.map((t, i) => <div key={i} className="cut">{t}</div>) : "ありません"}</div></Note>

      <Note x={44} y={340} w={466} h={36}><span className="f12">{prep || !horses.length ? `戻さない馬は休止のまま（${CONFIG.rest.pauseMax}週まで）。「休養」からも戻せます` : "いまは週の途中です。準備になったら「休養」から戻せます"}</span></Note>
      <Red x={530} y={328} w={314} h={48} onClick={() => online()?.seen()}>{rest.size ? "休止のまま進む" : "進む"}</Red>
    </Gamen>
  );
}
