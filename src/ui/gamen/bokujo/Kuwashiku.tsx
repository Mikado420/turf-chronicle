// 売り物をもう一度押したときの、くわしい板（幼駒・史実の馬・牝馬・名牝・セリの下見で同じ）
import { useMemo, type ReactNode } from "react";
import { CONFIG } from "../../../config";
import { AISHO } from "../../../game/haigo";
import type { Iru, Miru, World } from "../../../game/types";
import { faceOf } from "../../bu/keiro";
import { Chijimu } from "../../Chijimu";
import { foalBook, haigoView, koView, stallions } from "../../miru";
import { IruMark } from "../../Teitetsu";
import { Chikara } from "./Chikara";
import { num, owner, Sei } from "./parts";
import { Batai } from "./Uri";

export type Gyo = [string, ReactNode] | false | undefined | "";
/** 血統の1行：[続柄, 名前, 下に出す言葉]。言葉が番号（{id}）なら、その馬の子の成績を調べて出す */
export type Chi = [string, string, string | { id?: string }];

export interface KuwashikuProps { world: World; name: string; sei?: string; fuda?: ReactNode; sub?: string; coat: string; say?: ReactNode; rows: Gyo[]; chi: Chi[];
  /** 相性の良い父を調べる牝馬 */ dam?: string; price: number; tani?: string; iru?: Iru; ok: boolean; zan?: string; itsu?: string; onClose: () => void }

export function Kuwashiku({ world, name, sei, fuda, sub, coat, say, rows, chi, dam, price, tani = "枚", iru, ok, zan, itsu, onClose }: KuwashikuProps) {
  return (
    <div className="u-ku">
      <div className="ku-ue"><b><Chijimu>{name}</Chijimu></b>{sei && <Sei s={sei} />}{fuda}<span>{sub}</span><button type="button" data-oto="modoru" onClick={onClose}>× 閉じる</button></div>
      <div className="ku-naka">
        <div className="ku-e"><i style={{ backgroundImage: `url(${faceOf(coat).im})` }} />{say && <p>{say}</p>}</div>
        <dl>{rows.map(x => x && <div key={x[0]}><dt>{x[0]}</dt><dd>{x[1]}</dd></div>)}</dl>
        <div className="ku-m">
          <h5>血統</h5>
          <div className="ku-chi">{chi.map(([k, n, s]) => <div key={k}><em>{k}</em><span><Chijimu><b>{n || "記録なし"}</b></Chijimu><small>{typeof s === "string" ? s : <Katsuyaku world={world} id={s.id} />}</small></span></div>)}</div>
          {dam && <Aite world={world} dam={dam} />}
        </div>
      </div>
      <div className="ku-ne"><b className="n">{num(price)}<small>{tani}</small></b>{iru && <IruMark iru={iru} ok={ok} />}<span>{zan && <i>{zan}</i>}{itsu && <i>{itsu}</i>}</span></div>
    </div>
  );
}

/** その馬の子の活躍 */
function Katsuyaku({ world, id }: { world: World; id?: string }) {
  const v = id ? koView(world, id) : undefined;
  return <>{!id ? "" : !v ? "調べています" : v.stakes ? `子の重賞馬 ${v.stakes}頭${v.g1 ? `（GⅠ馬 ${v.g1}頭）` : ""}` : "子はまだ重賞を勝っていない"}</>;
}

/** 相性の良い父（4頭まで）。つないでいるときは、サーバーに1回だけ聞く */
function Aite({ world, dam }: { world: World; dam: string }) {
  const me = owner(world), book = useMemo(() => foalBook(world), [world]), studs = stallions(world, book), first = studs[0] && haigoView(world, studs[0].id, dam, book, studs);
  const list = useMemo(() => (first ? studs.flatMap(s => { const v = haigoView(world, s.id, dam, book, studs); return v && v.mark !== "△" ? [{ s, v, mine: s.ownerId === me.id }] : []; })
    .sort((a, b) => AISHO.indexOf(a.v.mark) - AISHO.indexOf(b.v.mark) || b.v.stakes - a.v.stakes).slice(0, 4) : []), [world, dam, !!first]);
  return <><h5>相性の良い父</h5><div className="ku-ai">{list.length ? list.map(({ s, v }) => <span key={s.id}><b>{v.mark.replace("○", "〇")}</b>{s.name}</span>) : <span>調べています</span>}</div></>;
}

const SEICHO = { 早い: "3歳から強くなりそう", ふつう: "4歳の春からが本番", 遅い: "5歳からが本番" }, KARADA = { 丈夫: "続けて使える", ふつう: "", 弱い: "休みを多めに" }, KATA = { A: "良く見える", B: "ふつうに見える", C: "見劣りする" };
export const Chikaras = ({ up }: { up: string[] }) => (up.length ? <>{up.map(x => <span key={x} className="ku-tk"><Chikara x={x} s={20} />{x}</span>)}</> : <small>目立つ力はない</small>);
/** 見立ての行。batai=馬体の評価も出す（tashika=検査つきで当たりやすい） */
export const miruRows = (m: Miru, batai?: { tashika: boolean }): Gyo[] => [
  batai && ["馬体", <><Batai g={m.grade} /><small>{KATA[m.grade]}。{batai.tashika ? "検査つき" : "外れやすい"}</small></>],
  ["馬場・距離", <><u className={`k-ba ${m.muki === "ダ" ? "d" : "t"}`}>{m.muki}</u><b className="n">{m.min}〜{m.max}m</b></>],
  ["力", <Chikaras up={m.up} />], ["成長", <><b>{m.seicho}</b><small>{SEICHO[m.seicho as keyof typeof SEICHO]}</small></>], ["体", <><b>{m.karada}</b><small>{KARADA[m.karada as keyof typeof KARADA]}</small></>],
];
/** 買ったあとの残り */
export const zanText = (medals: number, price: number): string => (medals >= price ? `買うと残り ${num(medals - price)}枚` : `あと${num(price - medals)}枚足りません`);
export const UMU = `${CONFIG.haigo.breed.female.age}歳ごろまで産める`;
