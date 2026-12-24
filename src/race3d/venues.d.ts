import type { Race } from "../core/types";
export interface Venue { key: string; name: string; sub: string; D: number; lap: number; run: number; st: number; dir: 1 | -1; w: number; chute: number }
export function venue(race: Race): Venue;
export function timeOf(race: Race, month: number, going: number): "noon" | "dusk" | "cloudy" | "night";
