type P3 = [number, number, number];
export interface BashoHorse { i: number; x: number; z: number; yaw: number; v?: number; ph?: number; sz?: number; look?: number; no?: number; age?: number; coat?: string; born?: string }
export interface BashoShot { where: "boku" | "kyu" | "seri"; season?: number; lot?: { no: string; a: string; b: string }; horses?: BashoHorse[]; lead?: [number, number, number?, object?][]; people?: object[]; cam: P3; at: P3; w: number; near?: number; dof?: string; tuft?: number; tS?: number }
export function shot(o: BashoShot): void;
export function bare(on: boolean): void;
