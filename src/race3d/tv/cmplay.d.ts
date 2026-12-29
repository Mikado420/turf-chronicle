import type { Race } from "../../core/types";
import type { CmCut } from "../../game/cm";
import type { Info, Rider } from "./index";
export interface CmFilm { race: Race; month: number; horses: Rider[]; stars: number[]; ba: { race: Race; month: number; going: number; mate?: number }[][]; cuts: CmCut[]; info: Pick<Info, "kai" | "full"> }
export class CmPlay { constructor(o: CmFilm & { px: number }); show(t: number, dt: number): void; close(): void }
