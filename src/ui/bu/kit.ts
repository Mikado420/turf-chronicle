// 板・金属の線・輪・金の枠の描き方（見本の bu.js のまま。式を変えない）
export type G2 = CanvasRenderingContext2D;
export type Metal = readonly string[];
export type Src = readonly [number, number, number, number];
type Stops = readonly (readonly [number, string])[];
type Points = readonly (readonly [number, number])[];

export const W = 844, H = 390;
export const RING = {
  gin: ["#ffffff", "#7d858d", "#d5dade", "#4b5157"], aka: ["#ffd0c4", "#b3241c", "#ff6a50", "#6b0f0c"],
  kin: ["#fff6cf", "#b98a30", "#f4dc92", "#74511a"], sel: ["#ffffff", "#ffffff", "#ffffff", "#dfe5ea"],
} as const;
export const WAKU = ["", "#f4f5f6", "#1b1c1f", "#c61f27", "#1c4db0", "#f0ce1c", "#136b36", "#ec7d1a", "#ee8fb4"];
export const GRADE: Record<string, string> = { 1: "#1d45ad", 2: "#b51d25", 3: "#156a30" };
const TONE = { kuro: ["rgba(44,48,56,.90)", "rgba(20,22,27,.93)", "rgba(6,7,10,.95)", "rgba(24,27,33,.93)"], aka: ["#e2402f", "#b81d17", "#8c0f0e", "#b3231a"] } as const;

export const canvas = (w: number, h: number): HTMLCanvasElement => { const c = document.createElement("canvas"); c.width = w; c.height = h; return c; };
export const pen = (c: HTMLCanvasElement): G2 => c.getContext("2d")!;

/** すりガラスの奥の景色。iPhoneでも同じに見えるよう、縮めて広げてぼかす */
function blur(bg: CanvasImageSource): HTMLCanvasElement {
  const bl = canvas(W, H), b = pen(bl);
  let p = bg;
  for (const [w, h] of [[422, 195], [180, 83], [76, 35], [180, 83]] as const) {
    const t = canvas(w, h), q = pen(t);
    q.imageSmoothingQuality = "high"; q.drawImage(p, 0, 0, w, h); p = t;
  }
  b.imageSmoothingQuality = "high"; b.drawImage(p, 0, 0, W, H);
  return bl;
}
/** 板の細かなざらつき */
function noise(): HTMLCanvasElement {
  const nz = canvas(256, 256), c = pen(nz), d = c.createImageData(256, 256);
  let s = 5;
  for (let i = 0; i < d.data.length; i += 4) { s = s * 16807 % 2147483647; const v = s % 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 13; }
  c.putImageData(d, 0, 0);
  return nz;
}

export type Kit = ReturnType<typeof kit>;
/** 背景1枚ぶんの描く道具。K は1pxを何点で描くか */
export function kit(bg: CanvasImageSource, K: number) {
  let g = pen(canvas(1, 1));
  const bl = blur(bg), nz = noise();
  const stops = (q: CanvasGradient, L: Stops) => { L.forEach(([a, c]) => q.addColorStop(a, c)); return q; };
  const lin = (x0: number, y0: number, x1: number, y1: number, L: Stops) => stops(g.createLinearGradient(x0, y0, x1, y1), L);
  const grain = () => g.createPattern(nz, "repeat")!;
  const path = (L: Points) => { g.beginPath(); L.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); };
  const shadow = (c: string, b: number, y: number) => { g.shadowColor = c; g.shadowBlur = b * K; g.shadowOffsetY = y * K; };

  /** 板。形は、右端を斜めに切った四角。tone：kuro 黒漆／aka 赤漆 */
  function bar(x: number, y: number, w: number, h: number, o: { tone?: "kuro" | "aka"; cut?: number; metal?: Metal; line?: number } = {}) {
    const cut = o.cut ?? 0, L: Points = [[x, y], [x + w, y], [x + w - cut, y + h], [x, y + h]], t = TONE[o.tone ?? "kuro"], m = o.metal ?? RING.gin, a0 = g.globalAlpha;
    g.save(); shadow("rgba(0,0,0,.55)", 15, 5); path(L); g.fillStyle = "#08090c"; g.fill(); g.restore();
    g.save(); path(L); g.clip(); g.drawImage(bl, 0, 0); g.fillStyle = lin(0, y, 0, y + h, [[0, t[0]], [.40, t[1]], [.62, t[2]], [1, t[3]]]); g.fill();
    g.globalCompositeOperation = "screen"; g.fillStyle = lin(x, y, x + w, y + h * 2.5, [[0, "rgba(255,255,255,.13)"], [.22, "rgba(255,255,255,.02)"], [.55, "rgba(255,255,255,0)"], [.70, "rgba(255,255,255,.10)"], [.74, "rgba(255,255,255,.015)"], [1, "rgba(255,255,255,.05)"]]); g.fill();
    g.fillStyle = lin(0, y, 0, y + h * .5, [[0, "rgba(255,255,255,.15)"], [1, "rgba(255,255,255,0)"]]); g.fillRect(x, y, w, h * .5);
    g.globalCompositeOperation = "overlay"; g.fillStyle = grain(); g.fillRect(x, y, w, h); g.restore();
    if (o.line === 0) return;
    const z = o.line ?? 1.3;
    for (const [Y, k] of [[y, 1], [y + h - z, .62]] as const) {
      const e = Y === y ? 0 : cut; g.globalAlpha = a0 * k;
      g.fillStyle = lin(x, 0, x + w - e, 0, [[0, m[1]!], [.12, m[2]!], [.34, m[0]!], [.58, m[1]!], [.82, m[2]!], [1, m[3]!]]); g.fillRect(x, Y, w - e, z);
    }
    g.globalAlpha = a0; g.fillStyle = "rgba(0,0,0,.5)"; g.fillRect(x, y + z, w, .7);
  }

  /** 金属の輪。中に絵か写真 */
  function ring(x: number, y: number, r: number, o: { metal?: Metal; face?: readonly [string, string, string]; img?: CanvasImageSource | null; src?: Src; draw?: (g: G2) => void } = {}) {
    const m = o.metal ?? RING.gin, disc = (k: number) => { g.beginPath(); g.arc(x, y, r * k, 0, 7); };
    g.save(); shadow("rgba(0,0,0,.6)", 9, 3); g.fillStyle = "#07080a"; disc(1); g.fill(); g.restore();
    g.fillStyle = stops(g.createConicGradient(-2.2, x, y), [[0, m[0]!], [.10, m[2]!], [.24, m[3]!], [.40, m[1]!], [.52, m[0]!], [.62, m[1]!], [.80, m[3]!], [.92, m[2]!], [1, m[0]!]]); disc(1); g.fill();
    g.fillStyle = "rgba(0,0,0,.75)"; disc(.865); g.fill();
    const F = o.face ?? ["#4a5058", "#17191d", "#050608"];
    g.fillStyle = stops(g.createRadialGradient(x - r * .3, y - r * .45, r * .1, x, y, r * .85), [[0, F[0]], [.6, F[1]], [1, F[2]]]); disc(.82); g.fill();
    g.save(); disc(.82); g.clip();
    if (o.img && o.src) g.drawImage(o.img, ...o.src, x - r * .82, y - r * .82, r * 1.64, r * 1.64);
    if (o.draw) { g.save(); g.translate(x, y); g.scale(r / 17, r / 17); o.draw(g); g.restore(); }
    g.fillStyle = stops(g.createRadialGradient(x, y - r * 1.15, r * .2, x, y - r * .9, r * 1.1), [[0, "rgba(255,255,255,.34)"], [.8, "rgba(255,255,255,.05)"], [.82, "rgba(255,255,255,0)"]]); g.fillRect(x - r, y - r, 2 * r, 2 * r); g.restore();
  }

  /** 金の枠（中継の題字の枠を、厚みのある金属に） */
  function frame(x: number, y: number, w: number, h: number, thin = false) {
    const gold = () => lin(x, y, x + w, y + h, [[0, "#fff4c8"], [.10, "#c9993a"], [.24, "#8a6220"], [.38, "#f6dd90"], [.47, "#fffbe6"], [.56, "#c08f34"], [.74, "#7d5719"], [.88, "#e9c871"], [1, "#fff0ba"]]);
    g.save(); shadow("rgba(0,0,0,.65)", 20, 7); g.fillStyle = "#0a0805"; g.fillRect(x, y, w, h); g.restore();
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.drawImage(bl, 0, 0);
    g.fillStyle = lin(x, y, x + w * .8, y + h, [[0, "rgba(62,44,18,.90)"], [.5, "rgba(26,17,8,.94)"], [1, "rgba(48,33,14,.92)"]]); g.fillRect(x, y, w, h);
    g.fillStyle = stops(g.createRadialGradient(x + w * .5, y + h * .32, 4, x + w * .5, y + h * .32, w * .5), [[0, "rgba(214,160,70,.34)"], [1, "rgba(214,160,70,0)"]]); g.fillRect(x, y, w, h);
    g.globalCompositeOperation = "overlay"; g.fillStyle = grain(); g.fillRect(x, y, w, h); g.restore();
    const box = (d: number, t: number, c: string | CanvasGradient) => { g.fillStyle = c; g.beginPath(); g.rect(x + d, y + d, w - 2 * d, h - 2 * d); g.rect(x + d + t, y + d + t, w - 2 * (d + t), h - 2 * (d + t)); g.fill("evenodd"); };
    box(-1.2, 3.6, gold()); box(-1.2, .6, "rgba(255,252,232,.75)"); box(1.8, .6, "rgba(40,24,4,.85)");
    if (!thin) { g.globalAlpha = .5; box(5.4, .7, gold()); g.globalAlpha = 1; }
    const z = thin ? .5 : 1;
    for (const [a, b, p, q] of [[x, y, 1, 1], [x + w, y, -1, 1], [x, y + h, 1, -1], [x + w, y + h, -1, -1]] as const) {
      const c = ([[-2.6, -2.6], [24, -2.6], [21, 2.6], [2.6, 2.6], [2.6, 17], [-2.6, 20]] as const).map(([u, v]) => [a + p * u * z, b + q * v * z] as const);
      g.save(); g.shadowColor = "rgba(0,0,0,.5)"; g.shadowBlur = 3 * K; path(c); g.fillStyle = lin(a - p * 3, b - q * 3, a + p * 24, b + q * 18, [[0, "#fffbe4"], [.3, "#e2b552"], [.6, "#94691f"], [1, "#f1d483"]]); g.fill(); g.restore();
      g.lineWidth = .5; g.strokeStyle = "rgba(255,255,240,.8)"; path(c); g.stroke();
    }
  }

  /** 銀の板（選んでいる物）。濃い字をのせる */
  function gin(x: number, y: number, w: number, h: number, o: { cut?: number } = {}) {
    const cut = o.cut ?? 0, L: Points = [[x, y], [x + w, y], [x + w - cut, y + h], [x, y + h]];
    g.save(); shadow("rgba(0,0,0,.6)", 12, 4); path(L); g.fillStyle = "#333"; g.fill(); g.restore();
    g.save(); path(L); g.clip(); g.fillStyle = lin(0, y, 0, y + h, [[0, "#ffffff"], [.42, "#e6eaee"], [.6, "#c9cfd6"], [1, "#eef1f4"]]); g.fill();
    g.fillStyle = lin(x, y, x + w, y + h * 2, [[0, "rgba(255,255,255,.6)"], [.3, "rgba(255,255,255,0)"], [.62, "rgba(255,255,255,.55)"], [.7, "rgba(255,255,255,0)"], [1, "rgba(120,130,140,.18)"]]); g.fill();
    g.globalCompositeOperation = "multiply"; g.globalAlpha = .7; g.fillStyle = grain(); g.fillRect(x, y, w, h); g.restore();
    g.fillStyle = "#fff"; g.fillRect(x, y, w, 1); g.fillStyle = "rgba(30,36,44,.55)"; g.fillRect(x, y + h - 1, w - cut, 1);
  }

  /** 表をのせる白い板。金属の細い縁 */
  function paper(x: number, y: number, w: number, h: number) {
    g.save(); shadow("rgba(0,0,0,.6)", 18, 6); g.fillStyle = "#222"; g.fillRect(x, y, w, h); g.restore();
    g.fillStyle = lin(0, y, 0, y + h, [[0, "#fbfcfd"], [1, "#e8ebef"]]); g.fillRect(x, y, w, h);
    g.save(); g.globalCompositeOperation = "multiply"; g.globalAlpha = .55; g.fillStyle = grain(); g.fillRect(x, y, w, h); g.restore();
    g.lineWidth = 1.6; g.strokeStyle = lin(x, y, x + w, y + h, [[0, "#fff"], [.2, "#8d959d"], [.45, "#f4f6f8"], [.7, "#6b737b"], [1, "#e4e8ec"]]); g.strokeRect(x - .8, y - .8, w + 1.6, h + 1.6);
  }

  /** 小さな色の札（枠番・格・印） */
  function tile(x: number, y: number, w: number, h: number, c: string, o: { cut?: number; edge?: string | null } = {}) {
    const k = o.cut ?? 0;
    path([[x + k, y], [x + w, y], [x + w - k, y + h], [x, y + h]]);
    g.save(); shadow("rgba(0,0,0,.35)", 2, 1); g.fillStyle = c; g.fill(); g.restore();
    g.save(); g.clip(); g.fillStyle = lin(0, y, 0, y + h, [[0, "rgba(255,255,255,.20)"], [.4, "rgba(255,255,255,0)"], [.6, "rgba(0,0,0,.05)"], [1, "rgba(0,0,0,.28)"]]); g.fillRect(x, y, w, h);
    g.fillStyle = "rgba(255,255,255,.55)"; g.fillRect(x, y, w, .8); g.restore();
    if (o.edge) { g.lineWidth = .7; g.strokeStyle = o.edge; g.stroke(); }
  }

  /** 写真をはめる金属の枠 */
  function photo(x: number, y: number, w: number, h: number, im?: CanvasImageSource | null, src?: Src) {
    g.save(); shadow("rgba(0,0,0,.55)", 10, 4); g.fillStyle = "#111"; g.fillRect(x, y, w, h); g.restore();
    if (im && src) g.drawImage(im, ...src, x, y, w, h);
    g.fillStyle = lin(x, y, x + w, y + h, [[0, "rgba(255,255,255,.22)"], [.35, "rgba(255,255,255,0)"], [1, "rgba(0,0,0,.18)"]]); g.fillRect(x, y, w, h);
    g.lineWidth = 1.5; g.strokeStyle = lin(x, y, x + w, y + h, [[0, "#fff"], [.3, "#7d858d"], [.55, "#eef1f3"], [1, "#555c64"]]); g.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5);
  }

  return { K, bl, nz, on: (c: G2) => { g = c; g.imageSmoothingQuality = "high"; }, lin, bar, ring, frame, gin, paper, tile, photo };
}
