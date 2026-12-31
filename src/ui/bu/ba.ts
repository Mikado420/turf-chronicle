// 画面と部品のあいだで渡す物
import { createContext, type RefObject } from "react";
import type { Fude } from "./paint";

/** Gamen → 中の部品。fude は絵がそろうまで null */
export interface Ba { fude: Fude | null; root: RefObject<HTMLDivElement | null>; want: (im: string) => void }
export const BaCtx = createContext<Ba | null>(null);

/** Kirikae → 中の Gamen。dir 1 進む／-1 戻る、leaving 抜けていく側、enter 描き終えて出てきたとき（前と同じ背景なら true を返す） */
export interface Nagare { dir: number; leaving: boolean; join: () => void; enter: (bg: string) => boolean }
export const NagareCtx = createContext<Nagare>({ dir: 1, leaving: false, join: () => {}, enter: () => false });

/** 端末の「動きを減らす」 */
export const still = (): boolean => matchMedia("(prefers-reduced-motion:reduce)").matches;
