// セリ：下見で自分の上限を決め、競りで上乗せする
import { useEffect, useRef, useState } from "react";
import { CONFIG } from "../../../config";
import { seriView } from "../../miru";
import { free } from "../../../game/owner";
import { Aka, Ita, Wa } from "../../bu";
import { faceOf } from "../../bu/keiro";
import { oto } from "../../sound/oto";
import { dispatch, useStore } from "../../store";
import { Red, Row, Sub } from "../aiba-bu";
import { Mai, num, owner, Screen, Telop, useBasho, type BP } from "./parts";

const S = CONFIG.bokujo.seri;
const closed = `セリは${S.month}月${S.weekNo}週に開かれます`;

export function Shitami({ world, left, go }: BP) {
  const me = owner(world), seri = seriView(world);
  useStore();
  const [sel, setSel] = useState(() => seri?.at ?? 0);
  const x = seri?.lots[sel] ?? seri?.lots[0];
  const i = x ? seri!.lots.indexOf(x) : 0;
  const locked = !x || x.own || x.done;
  const sum = seri?.lots.reduce((n, l) => n + (l.done ? 0 : l.limit), 0) ?? 0;
  const set = (max: number) => dispatch({ type: "limit", lot: i, max });
  const next = x ? (x.limit ? x.limit + S.step * 2 : x.start) : 0;
  const prev = x ? (x.limit - S.step * 2 < x.start ? 0 : x.limit - S.step * 2) : 0;
  const bg = useBasho("./gamen/bg_shitami.jpg", world, "shitami", "鹿毛", "栗毛", "黒鹿毛");
  return (
    <Screen bg={bg} kurai title="セリの下見" sub={seri ? `1歳馬 ${seri.lots.length}頭` : undefined} titleW={252} onBack={() => go("top")} medals={me.medals} left={left}>
      {!seri && <Ita x={222} y={170} w={400} h={45} className="asub">{closed}</Ita>}
      {seri && <Ita x={44} y={58} w={400} h={22} line={0} className="kline f12"><span style={{ width: 172 }}>馬</span><span>始まり</span><span className="sp">自分の上限</span></Ita>}
      {seri?.lots.map((l, n) => (
        <Row key={n} on={n === i} x={44} y={84 + n * 36.4} w={400} h={32} className="kline" onClick={() => setSel(n)}>
          <b className="n" style={{ width: 14, fontSize: 18 }}>{n + 1}</b><b style={{ width: 156, fontSize: 13 }}>{l.label}</b><span className="f12" style={{ width: 20 }}>{l.sex}</span>
          <b className="n" style={{ width: 48, fontSize: 18 }}>{num(l.start)}</b><span className="sp">{l.own ? "出した馬" : l.done ? "終了" : l.limit ? <Mai n={l.limit} /> : "なし"}</span>
        </Row>
      ))}
      {x && <>
        <Ita x={462} y={196} w={338} h={122} line={0} className="kblock">
          <b style={{ fontSize: 18 }}>{x.label}</b><span className="f12">{x.sex}　父 {x.sire}　母父 {x.bms || "不明"}</span>
          <span className="f12">馬体の評価 <b style={{ fontSize: 22 }}>{x.grade}</b>　{x.cross.length ? `クロス ${x.cross.join("、")}` : "クロス なし"}</span>
          <span className="f12 g">牧場長から　{x.opinion}</span>
        </Ita>
        <Ita x={462} y={330} w={190} h={44} line={0} className="kmid"><span><span className="f12">上限 </span>{x.limit ? <Mai n={x.limit} s={26} /> : "なし"}</span></Ita>
        <Wa x={448} y={332} r={40} d="hiku" label="下げる" disabled={locked || !x.limit} onClick={() => set(prev)} />
        <Wa x={620} y={332} r={40} d="tasu" label="上げる" disabled={locked || sum - x.limit + next > free(me)} onClick={() => set(next)} />
        <Red x={670} y={330} w={174} h={44} onClick={() => go("seri")}>競りへ</Red>
      </>}
    </Screen>
  );
}

export function Seri({ world, left, go }: BP) {
  const me = owner(world), seri = seriView(world);
  const until = useStore().net?.seriUntil; // つないでいるときの残り時間は、サーバーの時計
  const x = seri?.lots[seri.at], at = seri?.at ?? 0;
  const [tick, setTick] = useState(0);
  const price = x?.price ?? 0;
  // 値段か馬が変わるたびに数え直し、0になれば1回進める
  useEffect(() => {
    if (!x) return;
    setTick(0);
    const id = setInterval(() => setTick(t => t + 1), 100);
    return () => clearInterval(id);
  }, [at, price, !!x]);
  const over = until === undefined ? tick >= S.stepSec * 10 : tick >= 10 && Date.now() >= until; // 返事がなければ、1秒ごとに送り直す
  useEffect(() => { if (x && over) { setTick(0); dispatch({ type: "bid" }); } }, [tick]);
  // 値が上がった音（自分が競ったときは、押した音だけ）と、木づちの音
  const was = useRef({ at, price });
  useEffect(() => {
    const a = was.current; was.current = { at, price };
    if (!seri) return;
    if (at !== a.at) { if (seri.lots[at - 1]?.leader) oto("rakusatsu"); } else if (price > a.price && x?.leader !== me.name) oto("seri");
  }, [at, price]);
  const last = seri?.lots[at - 1];
  const now = price || x?.start || 0;
  const mine = !!x && x.leader === me.name;
  const leftRate = Math.max(0, Math.min(1, until === undefined ? 1 - tick / (S.stepSec * 10) : (until - Date.now()) / (S.stepSec * 1000)));
  const can = (up: number) => !!x && !x.own && !mine && now + up <= free(me);
  const face = faceOf("栗毛"), bg = useBasho("./gamen/bg_seri.jpg", world, "seri", "栗毛");
  return (
    <Screen bg={bg} title="セリ" sub={x ? `${at + 1}番 / ${seri!.lots.length}頭` : undefined} titleW={236} onBack={() => go("shitami")} medals={me.medals} left={left}>
      {!x && <Ita x={222} y={170} w={400} h={45} className="asub">{seri ? "今年のセリは終わりました" : closed}</Ita>}
      {x && <>
        <Ita x={454} y={62} w={346} h={100} line={0} className="kmid">
          <div className="knedan"><span>{price ? "いまの値段" : "始まりの値段"}</span><Mai n={now} s={50} /></div>
          {x.leader && <span className="f12">{x.leader}がいちばん</span>}
        </Ita>
        <Ita x={454} y={172} w={346} h={32} className="kline"><b>{me.name}</b><span className="sp f12">{x.own ? "自分の出した馬" : x.limit ? (now >= x.limit && !mine ? "上限に届きました" : `上限 ${num(x.limit)}枚`) : "降りています"}</span></Ita>
        {last && <Ita x={454} y={210} w={346} h={32} line={0} className="kline f12"><span>{at}番　{last.leader ? `${last.leader}が${num(last.price)}枚で落札` : "買い手なし"}</span></Ita>}
        {S.raise.map((up, k) => <Aka key={up} x={454 + k * 138} y={296} w={128} h={46} go={false} disabled={!can(up)} onClick={() => dispatch({ type: "bid", up })}><Mai n={now + up} /></Aka>)}
        <Sub x={730} y={299} w={70} h={40} disabled={!x.limit} onClick={() => dispatch({ type: "bid", drop: true })}>降りる</Sub>
        <Ita x={454} y={358} w={346} h={12} line={0}><i className="kbar" style={{ width: 342 * leftRate }} /></Ita>
        <Telop name={x.label} right={`${x.sex}　馬体 ${x.grade}`} under={`父 ${x.sire}　母父 ${x.bms || "不明"}`} im={face.im} src={face.src} />
      </>}
    </Screen>
  );
}
