// 売り物の表のます目：馬、見立て、値段（幼駒・牝馬・セリで同じ）
import type { ReactNode } from "react";
import { IRO } from "../../../game/teitetsu";
import type { Iru, Miru } from "../../../game/types";
import { Chijimu } from "../../Chijimu";
import { IruMark } from "../../Teitetsu";
import { Chikara } from "./Chikara";
import { num, Sei } from "./parts";
import { Kao } from "./Seisan";

/** 2段のます目。上が太い字、下が小さい字 */
export const Dan2 = ({ a, b }: { a: ReactNode; b?: ReactNode }) => <div><Chijimu><b>{a}</b></Chijimu>{b !== undefined && b !== "" && <small><Chijimu>{b}</Chijimu></small>}</div>;
export const Uma2 = ({ coat, name, sei, after, sub }: { coat: string; name: string; sei?: string; after?: ReactNode; sub: ReactNode }) => <><Kao keiro={coat} w={38} h={40} /><div><Chijimu><b>{name}</b>{after}{sei && <> <Sei s={sei} /></>}</Chijimu><small><Chijimu>{sub}</Chijimu></small></div></>;
export const Tsuyosa = ({ up }: { up: string[] }) => <span className="u-tk">{up.length ? up.map(x => <Chikara key={x} x={x} s={21} />) : "－"}</span>;
export const Satei = ({ dan }: { dan: number }) => <i className={`u-dan d${dan}`}>{IRO[dan]}</i>;
export const Batai = ({ g }: { g: Miru["grade"] }) => <i className={`u-g n ${g}`}>{g}</i>;
/** 向く馬場と距離、力、成長、丈夫さ */
export const Muki = ({ m }: { m: Miru }) => <><span className="u-ky"><u className={`k-ba ${m.muki === "ダ" ? "d" : "t"}`}>{m.muki}</u><b className="n">{m.min}〜{m.max}</b></span><Tsuyosa up={m.up} /><span>{m.seicho}</span><span>{m.karada}</span></>;
export const MUKI_TH = <><span>馬場・距離</span><span>力</span><span>成長</span><span>体</span></>;
export const Ne = ({ n, iru, ok }: { n: number; iru?: Iru; ok: boolean }) => <div className="ne"><b className="n">{num(n)}</b><IruMark iru={iru} ok={ok} /></div>;
/** 母の実績（★1〜5） */
export const Hoshi = ({ n }: { n: number }) => <span className="u-ho" aria-label={`母の実績 5段のうち${n}`}><b>{"★".repeat(n)}</b>{"★".repeat(5 - n)}</span>;
