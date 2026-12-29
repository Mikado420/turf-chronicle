// CMの題字の組み方（docs/mihon/keisan/kin.py と同じ数字）。画面は使わないので、テストで幅を測れる
/** 見本は 1280×592。この画面は 844×390 */
const Z = 844 / 1280, H = 592, X0 = 44, WMAX = 556, BASE = H - 88;
/** 2行に分けるレース */
const BR: Record<string, string> = {
  ヴィクトリアマイル: "ヴィクトリア|マイル", ジャパンダートクラシック: "ジャパンダート|クラシック", マイルCS南部杯: "マイルCS|南部杯", NHKマイルC: "NHK|マイルC", JBCクラシック: "JBC|クラシック", JBCスプリント: "JBC|スプリント",
  JBCレディスクラシック: "JBCレディス|クラシック", エリザベス女王杯: "エリザベス|女王杯", マイルチャンピオンシップ: "マイル|チャンピオンシップ", 阪神ジュベナイルF: "阪神|ジュベナイルF", 全日本2歳優駿: "全日本|2歳優駿", 朝日杯フューチュリティS: "朝日杯|フューチュリティS",
};
/** 題字の下の英語名 */
export const EN: Record<string, string> = {
  フェブラリーS: "FEBRUARY STAKES", 高松宮記念: "TAKAMATSUNOMIYA KINEN", 大阪杯: "OSAKA HAI", 川崎記念: "KAWASAKI KINEN", 桜花賞: "OKA SHO", 皐月賞: "SATSUKI SHO", 羽田盃: "HANEDA HAI", "天皇賞（春）": "TENNO SHO SPRING", かしわ記念: "KASHIWA KINEN",
  NHKマイルC: "NHK MILE CUP", ヴィクトリアマイル: "VICTORIA MILE", オークス: "JAPANESE OAKS", 日本ダービー: "JAPANESE DERBY", 安田記念: "YASUDA KINEN", 東京ダービー: "TOKYO DERBY", 宝塚記念: "TAKARAZUKA KINEN", さきたま杯: "SAKITAMA HAI", 帝王賞: "TEIO SHO",
  スプリンターズS: "SPRINTERS STAKES", ジャパンダートクラシック: "JAPAN DIRT CLASSIC", マイルCS南部杯: "NAMBU HAI", 秋華賞: "SHUKA SHO", 菊花賞: "KIKUKA SHO", "天皇賞（秋）": "TENNO SHO AUTUMN", JBCクラシック: "JBC CLASSIC", JBCスプリント: "JBC SPRINT",
  JBCレディスクラシック: "JBC LADIES CLASSIC", エリザベス女王杯: "QUEEN ELIZABETH II CUP", マイルチャンピオンシップ: "MILE CHAMPIONSHIP", ジャパンC: "JAPAN CUP", チャンピオンズC: "CHAMPIONS CUP", 阪神ジュベナイルF: "HANSHIN JUVENILE FILLIES",
  全日本2歳優駿: "ZEN-NIPPON NISAI YUSHUN", 朝日杯フューチュリティS: "ASAHI HAI FUTURITY", ホープフルS: "HOPEFUL STAKES", 有馬記念: "ARIMA KINEN", 東京大賞典: "TOKYO DAISHOTEN",
};
const KJ: Record<string, number[]> = { 有馬記念: [.852, 1, .761, .932] };
const kanji = (c: string) => /[一-龥]/.test(c), ascii = (c: string) => /[\x20-\x7e]/.test(c);

/** 字ごとの大きさ。漢字は大小をつけ、かなは小さめ */
export function sizes(s: string): number[] {
  const ks = [...s].filter(kanji), k = ks.length, kinen = s.endsWith("記念");
  const P = KJ[s] ?? (kinen && k === 3 ? [.98, .78, .93] : s === "記念" || (kinen && k === 2) ? [.86, 1] : k === 1 ? [1] : k === 2 ? [.92, 1] : k === 3 ? [.9, 1, .9] : k === 4 ? [.86, 1, .78, .93] : k === 5 ? [.86, 1, .88, .76, .92] : [.9, 1]);
  let i = 0; const cs = [...s];
  return cs.map((c, n) => {
    if ("（）".includes(c) || cs[n - 1] === "（") return .46;
    if (kanji(c)) return P[Math.min(i++, P.length - 1)]!;
    return ascii(c) ? .9 : k === 0 && n === 0 ? .95 : .8;
  });
}
/** 英数字の幅。書体が変わってもはみ出さないよう、太い明朝の広めの値 */
export const wide = (c: string) => (/[MW]/.test(c) ? 1 : /[IJ1]/.test(c) ? .56 : c === " " ? .3 : c === "-" ? .4 : /[0-9]/.test(c) ? .62 : /[EFLPSTZ]/.test(c) ? .72 : .84);
const adv = (c: string) => (ascii(c) ? wide(c) + .03 : /[ァィゥェォャュョッ]/.test(c) ? .8 : "（）".includes(c) ? .5 : c === "ー" ? .92 : kanji(c) ? .972 : .93);

export interface Glyph { c: string; x: number; y: number; size: number; anchor: "start" | "middle" | "end"; w: number }
export interface Title { glyphs: Glyph[]; top: number; right: number; line: number; en: { text: string; x: number; y: number; size: number; w: number; gap: number }; grade: { text: string; x: number; y: number; size: number; w: number } }
const long = (s: string, size: number, gap: number) => [...s].reduce((a, c) => a + wide(c) * size + gap, 0) - gap;

export function titleOf(name: string, grade: string): Title {
  const rows = (BR[name] ?? name).split("|"), cap = rows.length === 1 ? 162 : 112;
  const lines = rows.map(s => { const f = sizes(s), cs = [...s], sum = cs.reduce((a, c, i) => a + adv(c) * f[i]!, 0); return { cs, f, z: Math.min(cap, WMAX / sum) }; });
  const glyphs: Glyph[] = []; let b = BASE, right = 0, top = BASE;
  for (const { cs, f, z } of [...lines].reverse()) {
    const max = Math.max(...f); let x = X0 - 4;
    cs.forEach((c, i) => {
      const size = f[i]! * z, w = adv(c) * size, y = b - (f[i] === .46 ? (max - .46) * z * .02 : 0);
      const anchor = c === "（" ? "end" : c === "）" || /[ァィゥェォャュョッ]/.test(c) ? "start" : "middle";
      glyphs.push({ c, x: (anchor === "end" ? x + w : anchor === "start" ? x : x + w / 2) * Z, y: y * Z, size: size * Z, anchor, w: w * Z });
      x += w;
    });
    right = Math.max(right, x); top = Math.min(top, b - max * z * .9); b -= max * z * 1.02;
  }
  const g = grade.startsWith("Jpn") ? "JpnI" : "GI", gw = long(g, 34, 3), en = EN[name] ?? "", lim = WMAX - gw - 34;
  let gap = 12, size = 24;
  while (gap > 2 && long(en, size, gap) > lim) gap -= .5;
  const w0 = long(en, size, gap); if (w0 > lim) { size *= lim / w0; gap *= lim / w0; }
  const w = long(en, size, gap), R = Math.max(right - 4, X0 - 4 + w + 34 + gw);
  return {
    glyphs, top: top * Z, right: R * Z, line: (H - 71) * Z,
    en: { text: en, x: (X0 - 4) * Z, y: (H - 37) * Z, size: size * Z, w: w * Z, gap: gap * Z }, grade: { text: g, x: (R - gw) * Z, y: (H - 35) * Z, size: 34 * Z, w: gw * Z },
  };
}
