import type { Rep, Info, Rider } from "./index";
export interface Mae { S: { id: string; name: string; t: number; dur: number }[]; dur: number; fan: number; fanLen: number; song: string }
export function build(rep: Rep, horses: Rider[], info: Info): Mae;
export function paint(m: Mae, t: number, dt: number): void;
export function leave(): void;
export function karaniuru(): void;
export const walkersOn: (v: boolean) => void;
