import type { Rep, Info, Rider } from "./index";
export interface Mae { S: { id: string; name: string; t: number; dur: number; /** 下に出る名札。i=馬、a〜b=出ている秒 */ hud?: { type: string; i?: number; a: number; b: number } }[]; dur: number; fan: number; fanLen: number; song: string }
export function build(rep: Rep, horses: Rider[], info: Info): Mae;
export function paint(m: Mae, t: number, dt: number): void;
export function leave(): void;
export function karaniuru(): void;
export const walkersOn: (v: boolean) => void;
