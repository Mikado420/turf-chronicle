// セリ：下見で自分の上限を決め、競りで上乗せする
import { useEffect, useRef, useState } from "react";
import { CONFIG } from "../../../config";
import { seriView } from "../../miru";
import { free } from "../../../game/owner";
import { Aka, Ita } from "../../bu";
import { faceOf } from "../../bu/keiro";
import { oto } from "../../sound/oto";
import { dispatch, useStore } from "../../store";
import { Sub } from "../aiba-bu";
import { Chijimu } from "../../Chijimu";
import { TeiMoti } from "../../Teitetsu";
import { stepOf } from "../../../game/seri";
import { tariru, teiOf } from "../../../game/teitetsu";
import { BOKU_TABS, bokuTab, Mai, num, owner, Screen, Telop, useBasho, type BP } from "./parts";
import { Waku } from "./Seisan";
import { Kuwashiku, miruRows, zanText } from "./Kuwashiku";
import { Batai, Dan2, Muki, MUKI_TH, Ne, Uma2 } from "./Uri";

const S = CONFIG.bokujo.seri;
const closed = `セリは${S.month}月${S.weekNo}週に開かれます`;

export function Shitami({ world, left, go }: BP) {
  const me = owner(world), seri = seriView(world), lots = seri?.lots ?? [];
  useStore();
  const [sel, setSel] = useState(() => seri?.at ?? 0), [ku, setKu] = useState(false), x = lots[sel] ?? lots[0], i = x ? lots.indexOf(x) : 0;
  const locked = !x || x.own || x.done, sum = lots.reduce((n, l) => n + (l.done ? 0 : l.limit), 0), dou = lots.reduce((n, l) => n + (!l.done && l.limit && l !== x ? l.iru?.[1] ?? 0 : 0), x?.iru?.[1] ?? 0);
  const set = (max: number) => dispatch({ type: "limit", lot: i, max }), step = x ? stepOf(x.limit || x.start) * 2 : 0;
  const next = x ? (x.limit ? x.limit + step : x.start) : 0, prev = x ? (x.limit - step < x.start ? 0 : x.limit - step) : 0;
  const tei = dou <= teiOf(me)[0]!, rich = sum - (x?.limit ?? 0) + next <= free(me);
  const G = { columnGap: 8, gridTemplateColumns: "38px 166px 118px 30px 132px 46px 118px minmax(0, 1fr)" };
  return (
    <Waku title="牧場" head={<TeiMoti world={world} />} tabs={BOKU_TABS} tab={2} onTab={bokuTab(go)} onBack={() => (ku ? setKu(false) : go("top"))} left={left} medals={me.medals} narabi
      why={!x || locked ? "" : !tei ? "銅の蹄鉄が足りません" : !rich ? "手持ちが足りません" : <><span>{ku ? "落とすと、いまの値段と蹄鉄を払う" : x.opinion}</span><span>{ku ? "" : "もう一度押すと、くわしく見られる"}</span></>}
      foot={x && <>
        <span className="u-age">上限 <button type="button" aria-label="下げる" disabled={locked || !x.limit} onClick={() => set(prev)}>−</button><b className="n">{x.limit ? num(x.limit) : "なし"}</b><button type="button" aria-label="上げる" disabled={locked || !tei || !rich} onClick={() => set(next)}>＋</button></span>
        <button type="button" className="aka" onClick={() => go("seri")}>競りへ</button></>}>
      <div className="u-hyo">
        <div className="u-r th" style={G}><span /><span>馬・父</span><span>母の成績</span><span>馬体</span>{MUKI_TH}<span className="ne">始まり</span><span className="ne">自分の上限</span></div>
        <div className="k-suberu">
          {lots.map((l, n) => (
            <button type="button" key={n} className={`u-r${l === x ? " on" : ""}`} style={G} aria-pressed={l === x} onClick={() => { setSel(n); setKu(l === x); }}>
              <Uma2 coat={l.coat} name={l.label} sei={l.sex} sub={`父 ${l.sire}`} /><Dan2 a={l.rec || "－"} b={`母の父 ${l.bms || "不明"}`} /><Batai g={l.miru.grade} /><Muki m={l.miru} /><Ne n={l.start} iru={l.iru} ok={tariru(me, l.iru)} />
              <div className="ne">{l.own ? "出した馬" : l.done ? <Chijimu>{l.leader ? `${l.leader}` : "買い手なし"}</Chijimu> : l.limit ? <b className="n">{num(l.limit)}</b> : "なし"}</div>
            </button>))}
          {!seri && <p className="k-none">{closed}。1歳馬が8頭、最高級は6万枚ほどです</p>}
        </div>
        {ku && x && <Kuwashiku world={world} name={x.label} sei={x.sex} sub={x.coat} coat={x.coat} say={x.opinion} onClose={() => setKu(false)} price={x.start} tani="枚から" iru={x.iru} ok={tariru(me, x.iru)} zan={x.limit ? `自分の上限 ${num(x.limit)}枚` : zanText(free(me), x.start).replace("買うと", "始まりの値段なら")}
          itsu="来年の6月に入厩" rows={[["母の成績", <b>{x.rec || "－"}</b>], ...miruRows(x.miru, { tashika: true })]} chi={[["父", x.sire, { id: x.oya?.[0] }], ["母", x.haha, x.rec], ["母の父", x.bms, { id: x.oya?.[1] }]]} />}
      </div>
    </Waku>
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
  const can = (up: number) => !!x && !x.own && !mine && now + up <= free(me) && (!!x.limit || (seri?.lots ?? []).reduce((n, l) => n + (l === x || (!l.done && l.limit) ? l.iru?.[1] ?? 0 : 0), 0) <= teiOf(me)[0]!);
  const face = faceOf(x?.coat ?? "栗毛"), bg = useBasho("./gamen/bg_seri.jpg", world, "seri", x?.coat ?? "栗毛");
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
        {x && [x.step, x.step * 2].map((up, k) => <Aka key={up} x={454 + k * 138} y={296} w={128} h={46} go={false} disabled={!can(up)} onClick={() => dispatch({ type: "bid", up })}><Mai n={now + up} /></Aka>)}
        <Sub x={730} y={299} w={70} h={40} disabled={!x.limit} onClick={() => dispatch({ type: "bid", drop: true })}>降りる</Sub>
        <Ita x={454} y={358} w={346} h={12} line={0}><i className="kbar" style={{ width: 342 * leftRate }} /></Ita>
        <Telop name={x.label} right={`${x.sex}　馬体 ${x.miru.grade}`} under={`父 ${x.sire}　母父 ${x.bms || "不明"}`} im={face.im} src={face.src} />
      </>}
    </Screen>
  );
}
