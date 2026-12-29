// サーバーにつないだときだけ出す物：待つ画面、別の端末に移ったときの画面、上の細い帯
import { useEffect, useState } from "react";
import { Aka, Gamen, Ita } from "../bu";
import { online } from "../store";
import type { Net } from "../tsunagu";

const PHASE: Record<string, string> = { close: "締め切って、倍率を決めています", vote: "観戦の選択をしています", race: "レースの最中です", result: "次の週へ進んでいます" };

/** 届くのを待つ間の画面 */
export function Machi({ text }: { text: string }) {
  return (
    <Gamen bg="./gamen/bg_kansen.jpg">
      <Ita x={222} y={164} w={400} h={56} style={{ justifyContent: "center" }}><span className="f16 t">{text}</span></Ita>
    </Gamen>
  );
}
/** つながっていないとき、ほかの人を待っているときの一言 */
export const machiText = (net: Net): string => (net.line === "on" ? (net.phase && PHASE[net.phase]) || "競馬界を読んでいます" : "つないでいます…");

/** 別の端末でつないだ、または断られた。自動ではつなぎ直さない（2台で取り合わないように） */
export function Tomari({ net }: { net: Net }) {
  const taken = net.line === "taken";
  return (
    <Gamen bg="./gamen/bg_kansen.jpg">
      <Ita x={192} y={118} w={460} h={84} style={{ display: "block", padding: "16px 24px", lineHeight: "26px" }}>
        <b className="f16">{taken ? "別の端末でつながりました" : "サーバーにつなげませんでした"}</b>
        <div className="f12 g">{taken ? "続きは、あとからつないだ端末で遊べます" : "時間をおいて、もう一度つないでください"}</div>
      </Ita>
      <Aka x={302} y={226} w={240} h={48} onClick={() => online()?.open()}><span className="f16 t">この端末でつなぐ</span></Aka>
    </Gamen>
  );
}

/** 上の細い帯。切れている印、途中から入った人の観戦、ほかの人を待っている印 */
export function Obi({ net }: { net: Net }) {
  const [late, setLate] = useState(false), off = net.line !== "on";
  useEffect(() => { // 一瞬の途切れでは出さない
    if (!off) return setLate(false);
    const id = setTimeout(() => setLate(true), 1000);
    return () => clearTimeout(id);
  }, [off]);
  if (off) return late ? <div className="obi kire" role="status">つながっていません。つなぎ直しています…</div> : null;
  if (net.closing) return <div className="obi" role="status">{PHASE.close}</div>;
  if (net.kansen) return <div className="obi" role="status">今週は観戦です。次の週から操作できます</div>;
  if (!net.done) return null;
  return <div className="obi" role="status">ほかの人を待っています{net.phase === "prep" && <button onClick={() => online()?.ready(false)}>取り消す</button>}</div>;
}
