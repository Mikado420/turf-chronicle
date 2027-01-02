// 牧場の画面で共通の部品
import type { ReactNode } from "react";
import { monthAt } from "../../../game/koyomi";
import type { World } from "../../../game/types";
import type { Basho } from "../../../race3d/tv";
import { Aka, Gamen, Ita, type GamenProps, Wa } from "../../bu";
import type { Src } from "../../bu/kit";
import { useHaikei } from "../../haikei";
import { useStore } from "../../store";
import { Sub } from "../aiba-bu";
import "./bokujo.css";

export type BokuView = "top" | "kau" | "waka" | "nyukyu" | "hinba" | "ranch" | "meihin" | "haigo" | "shitami" | "seri" | "shisetsu" | "intai" | "kabe";
export interface BP { world: World; left: number; go: (v: BokuView, dam?: string) => void; aiba: (horseId: string, view?: "intai") => void }

/** 牧場の上の札 */
export const BOKU_TABS = ["生産", "馬を買う", "セリ", "施設"] as const;
export const bokuTab = (go: BP["go"]) => (i: number): void => go((["top", "kau", "shitami", "shisetsu"] as const)[i]!);
export const Sei = ({ s }: { s: string }) => <b className={s === "牝" ? "mesu" : "osu_"}>{s}</b>;

export const num = (n: number): string => n.toLocaleString("ja-JP");
export const owner = (world: World) => world.owners[0]!;

/** 背景の絵。毛色は、画面で見せている馬のもの */
export const useBasho = (bg: string, world: World, kind: Basho, ...coats: string[]): string => useHaikei(bg, { kind, month: monthAt(world.week), coats });

/** 画面の土台。押せなかった訳を上に出す */
export function Screen({ children, ...p }: GamenProps) {
  const { error } = useStore();
  return <Gamen {...p}>{children}{error && <Ita x={222} y={50} w={400} h={30} hot className="asub">{error}</Ita>}</Gamen>;
}

/** 押したあとに一度だけ確かめる小さい板 */
export interface Ask { text: ReactNode; ok: string; run: () => void }
export function Confirm({ ask, onClose }: { ask: Ask; onClose: () => void }) {
  return (
    <>
      <div className="kmaku" />
      <Ita x={222} y={112} w={400} h={90} line={0} className="kask">{ask.text}</Ita>
      <Sub x={222} y={214} w={150} h={44} onClick={onClose}>やめる</Sub>
      <Aka x={388} y={214} w={234} h={44} go={false} onClick={() => { onClose(); ask.run(); }}><span className="f16 t">{ask.ok}</span></Aka>
    </>
  );
}

/** 大きい数字と「枚」 */
export const Mai = ({ n, s = 21 }: { n: number; s?: number }) => <span className="kmai"><b className="n" style={{ fontSize: s }}>{num(n)}</b><i>枚</i></span>;

/** 画面の下の、顔つきの名札（上の板は小さい説明） */
export function Telop({ name, right, under, im, src }: { name: string; right?: string; under?: ReactNode; im?: string; src?: Src }) {
  return (
    <>
      {under && <Ita x={74} y={348} w={336} h={26} line={0} className="kunder">{under}</Ita>}
      <Ita x={66} y={312} w={362} h={34} className="kname"><b>{name}</b><span>{right}</span></Ita>
      <Wa x={44} y={304} r={50} im={im} src={src} />
    </>
  );
}
