// 異名（全面）、成績、休養
import { useState } from "react";
import type { RunRecord } from "../../core/types";
import { isOverseas, titlesOf } from "../../game/aiba-view";
import { outlook } from "../../game/stable";
import { CONFIG } from "../../config";
import { Fuda, Gamen, Ita, Kami, Tile, Wa } from "../bu";
import { useNameState } from "../sound/names";
import { tryName } from "../sound/voice";
import { dispatch } from "../store";
import type { Ctx } from "./Aiba";
import { Head, Note, Red, Row, Sub } from "./aiba-bu";

const PER = 7;
const Pager = ({ x, y, w, at, pages, set }: { x: number; y: number; w: number; at: number; pages: number; set: (n: number) => void }) => (
  <>
    <Sub x={x} y={y} w={w} onClick={() => set(at - 1)} disabled={!at}><span className="f13 t">前へ</span></Sub>
    <Sub x={x + w + 8} y={y} w={w} onClick={() => set(at + 1)} disabled={at >= pages - 1}><span className="f13 t">次へ</span></Sub>
  </>
);

/** めずらしさは輪の色（灰・青・金・赤） */
const IRO = ["#8a9199", "#2f6fbf", "#c79a2e", "#c0392b"];

export function Imyo({ world, horse, go, medals, left }: Ctx & { medals: number; left: number }) {
  const t = titlesOf(world, horse.id);
  const [picked, setPicked] = useState(t.now), [page, setPage] = useState(0);
  const pages = Math.max(1, Math.ceil(t.rows.length / PER)), at = Math.min(page, pages - 1);
  const send = (name: string) => { dispatch({ type: "title", horseId: horse.id, name }); go("seiseki"); };
  return (
    <Gamen bg="./gamen/bg_imyo.jpg" title={horse.name} titleW={268} onBack={() => go("seiseki")} medals={medals} left={left}>
      <Head t="異名" s={`${t.rows.length} / ${t.total}個`} onClose={() => go("seiseki")} />
      {!t.rows.length && <Note y={96}><span className="f12">まだ異名はありません</span></Note>}
      {t.rows.slice(at * PER, at * PER + PER).map((r, i) => (
        <Row key={r.name} on={r.name === picked} x={470} y={92 + i * 34} w={330} h={30} className="arow atitle" onClick={() => setPicked(r.name)}>
          <b className="f13">{r.name}</b><span className="f12 sp">{r.cond}</span>
        </Row>
      ))}
      {t.rows.slice(at * PER, at * PER + PER).map((r, i) => <Wa key={r.name} x={458} y={94 + i * 34} r={26} iro={IRO[r.rare]} m={r.name === picked ? "kin" : undefined} />)}
      <Ita x={44} y={270} w={110} h={24} line={0} className="asub"><span className="f12">いまの異名</span></Ita>
      <div className="abig kin min">{t.now ?? "なし"}</div>
      {pages > 1 && <Pager x={340} y={334} w={56} at={at} pages={pages} set={setPage} />}
      <Sub x={470} y={334} w={110} h={38} onClick={() => send("")} disabled={!t.now}><span className="f13 t">付けない</span></Sub>
      <Red x={592} y={332} w={252} h={42} onClick={() => send(picked!)} disabled={!picked || picked === t.now}>これを付ける</Red>
    </Gamen>
  );
}

const resultText = (r: RunRecord): string => (r.status !== "ok" ? "中止" : r.place !== 1 ? `${r.margin.toFixed(1)}秒差` : r.margin ? `${Math.abs(r.margin).toFixed(1)}秒差で勝ち` : "勝ち");
/** 主な戦績（重賞の3着以内） */
const main = (r: RunRecord): boolean => /^(G|Jpn)/.test(r.grade) && r.status === "ok" && r.place! <= 3;

export function Seiseki({ world, horse, go }: Ctx) {
  const rows = [...horse.records].reverse(), pages = Math.max(1, Math.ceil(rows.length / 5));
  const [page, setPage] = useState(0), at = Math.min(page, pages - 1);
  return (
    <>
      <Head t="成績" s={`${horse.earnings.toLocaleString()}枚`} onClose={() => go("home")} />
      <Note y={90} h={50}>
        <span className="f12">{horse.sire ? `父 ${horse.sire}　` : ""}{outlook(world, horse.id)}</span>
        {!!horse.known?.length && <span className="f12 g">走って分かったこと　{horse.known.map(k => k.text).join("　")}</span>}
      </Note>
      <Kami x={470} y={144} w={374} h={180} className="apaper">
        {!rows.length && <p className="f12">まだ走っていません</p>}
        {rows.slice(at * 5, at * 5 + 5).map(r => (
          <div key={`${r.year}-${r.week}-${r.raceId}`} className="f12 aentry">
            <b className="aplace">{r.status === "ok" ? `${r.place}着` : "－"}</b>
            <span className="aname">{r.name}{/^(G|Jpn)/.test(r.grade) && <Fuda grade={r.grade} />}{isOverseas(r.course) && <Tile iro="#1d4f8f" className="amark"><span className="f12 t">海外</span></Tile>}{main(r) && <Tile iro="#8a6a12" className="amark"><span className="f12 t">主</span></Tile>}</span>
            <span>{r.year}年　{resultText(r)}</span>
          </div>
        ))}
      </Kami>
      <Pager x={470} y={332} w={56} at={at} pages={pages} set={setPage} />
      {CONFIG.koe && <NameVoice name={horse.name} />}
      <Sub x={724} w={120} onClick={() => go("imyo")}><span className="f13 t">異名を選ぶ</span></Sub>
    </>
  );
}

/** 実況で呼ぶ声ができているか。押すと聴ける */
function NameVoice({ name }: { name: string }) {
  const s = useNameState(name);
  if (s === undefined) return null;
  return <Sub x={598} w={120} onClick={() => void tryName(name)} disabled={s === "making"}><span className="f12 t">{s === "making" ? "声を作成中" : s === "ready" ? "実況の声を聴く" : "声を聴く（仮）"}</span></Sub>;
}

export function Kyuyo({ world, horse, go }: Ctx) {
  const [weeks, setWeeks] = useState(4);
  const resting = !!horse.restUntil, paused = !!horse.paused;
  const rest = (n: number) => { dispatch({ type: "rest", horseId: horse.id, weeks: n }); go("home"); };
  return (
    <>
      <Head t="休養" s={paused ? "休止中" : resting ? "休養中" : undefined} onClose={() => go("home")} />
      {horse.ask ? (
        <>
          <Note y={92} h={50}><span className="f12 g">厩舎から</span><span className="f12">{horse.ask.text}</span></Note>
          {horse.ask.weeks.map((n, i) => <Sub key={n} x={470 + i * (374 / horse.ask!.weeks.length)} y={146} w={374 / horse.ask!.weeks.length - 6} onClick={() => rest(n)}><span className="f13 t">{n ? `${n}週休ませる` : horse.ask!.kind === "leg" ? "このまま走らせる" : "休ませない"}</span></Sub>)}
        </>
      ) : <Note y={92} h={50}><span className="f12">休養は疲れを抜くための短い休みです（{CONFIG.rest.max}週まで）。休んでいる間は走りません。</span></Note>}
      <Sub x={470} y={198} w={50} onClick={() => setWeeks(Math.max(1, weeks - 1))} disabled={weeks <= 1}><span className="f16 t">－</span></Sub>
      <Ita x={526} y={198} w={90} h={40} line={0} className="asub"><span className="f16 t">{weeks}週</span></Ita>
      <Sub x={622} y={198} w={50} onClick={() => setWeeks(Math.min(CONFIG.rest.max, weeks + 1))} disabled={weeks >= CONFIG.rest.max}><span className="f16 t">＋</span></Sub>
      <Sub x={678} y={198} w={166} onClick={() => rest(weeks)} disabled={paused}><span className="f13 t">休養させる</span></Sub>
      <Note y={250} h={50}><span className="f12">休止は長く離れるときの扱いです（{CONFIG.rest.pauseMax}週まで）。出走せず、戻すまで次走は決まりません。</span></Note>
      <Red y={320} onClick={() => { dispatch(paused ? { type: "resume", horseId: horse.id } : { type: "pause", horseId: horse.id }); go("home"); }}>{paused ? "休止から戻す" : "休止させる"}</Red>
    </>
  );
}
