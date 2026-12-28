// どの競馬場・距離でも使えるカメラ割り。京都2200mと東京2400mの中継を測った表（chukei.js の KY・TK）を、
// 先頭の馬がコースのどこを走っているかに合わせて並べ直す。秒はどれも実際の時計（発走から）
/** 表の一部を、秒 [a,b] から [t0,t1] へ伸び縮みさせる */
const fit = (K, a, b, t0, t1) => K.map(k => [t0 + (k[0] - a) / (b - a) * (t1 - t0), ...k.slice(1)]);
const SPL = [[0, .35, .48, .55, 0], [.04, .36, .38, .55, 0], [.09, .38, .45, .58, 0], [.15, .36, .28, .58, 0], [.24, .38, .38, .56, .13], [.35, .37, .42, .56, .35], [.46, .38, .45, .56, .5], [.57, .38, .5, .56, .63], [.68, .38, .5, .56, .73], [.79, .37, .5, .56, .82], [.90, .36, .55, .57, .94], [1, .37, .5, .58, 1]];
/** 画面の左右を反転する */
const mir = (K, on) => on ? K.map(k => [k[0], k[1], 1 - k[2], ...k.slice(3)]) : K;
/** c=コース（st,run,arc,lap,cut）, R=走りの記録, KY・TK=測った表 */
export function wari(c, R, KY, TK) {
  const lf = R.race.direction !== "right", ky = K => mir(K, lf), tk = K => mir(K, !lf); // KY は右回り、TK は左回りで測った。向正面ではスタンド前と走る向きが逆になる
  const FP = R.fps ?? 30, D = R.D, N = R.F.length, goal = Math.min(...R.time.filter(x => x)), lead = i => Math.max(...R.F[i][0]) - D, a1 = c.st - c.run, L = c.lap, seg = [], straight = D <= c.run; let i0 = FP;
  const at = s => { let i = i0; while (i < N - 1 && lead(i) < s) i++; return i / FP - 1; }; // 先頭が s に来る秒
  const S = (Q, n) => Q.seg.find(q => q[0] === n)[3], add = (id, t, cam, K, ...x) => { if (seg.length && t - seg.at(-1)[1] < 1.2) return false; seg.push([id, t, cam, K, ...x]); return true; };
  const long = c.run >= 460 && !straight, fin = straight ? -goal : -(c.run + c.arc * (long ? .87 : .36)); // 最後の組が始まる所
  const tf = straight ? Math.max(1.2, goal - 27) : Math.max(at(fin), 3); // 直線だけのレースは残り27秒から
  // ---- 発走から、最後の組まで
  let s = -D, home = c.run + c.arc * .36; const pos = x => ((x % L) + L) % L, ph = pos(s) >= L - home || pos(s) < a1 * .3; let t = 0, first = true;
  const split = (t0, t1) => { const d = t1 - t0; if (d < 3) return; const e = Math.min(1, d / 26), K = SPL.filter(k => k[4] <= e + .001 || k[0] < .2).map(k => [...k]); const z = K.at(-1)[0]; K.forEach(k => { k[0] = t0 + k[0] / z * d; }); add("split", t0, "M", tk(K), 0, 0, t0 + 1.2, d > 12 ? t1 - 1.6 : t1 + 9); };
  const pass = (t0, t1, st) => { const M = S(st ? KY : TK, "main1"); add("main1", t0, "M", st ? ky(fit(M, 0, 23.5, t0, t1)) : tk(fit(M.filter(k => k[0] >= 7), 7, 20.4, t0, t1))); };
  if (straight) { add("gate0", -2, "GT", null); add("main1", 1.2, "M", fit(S(TK, "main1"), 1.2, 20.4, 1.2, tf)); }
  else {
    if (!ph) { // 向正面や奥のポケットから：ゲートを低い所から見せ、そのまま横から追う
      add("gate0", -2, "GT", null); t = 1.2; const nx = Math.ceil((s - (L - home)) / L) * L + (L - home), t1 = Math.min(tf, at(nx)), m = Math.min(t1, 1.2 + Math.max(7, Math.min(15, (t1 - 1.2) * .42))); add("main1", t, "M", mir(fit(S(TK, "main1"), 1.2, 20.4, t, m), lf)); if (t1 - m > 4) split(m, t1); s = nx; t = t1;
    }
    while (t < tf - .5) { // 1周ごと：スタンド前 → 1コーナー → 遠景 → 向正面
      const b = Math.ceil((s + .1 - a1) / L) * L + a1, tc = at(b - a1 * .32), tw = at(b + c.arc * .37), ts = at(b + c.arc * .55), tn = Math.min(tf, at(b + c.arc + c.st + c.arc * .64));
      if (tc - t > 3) pass(t, tc, first && ph); const cc = S(KY, "c1"); add("c1", tc, "C", ky(fit(cc, 23.5, 35.5, tc, tw))); add("wide", tw, "M", tk(fit(S(TK, "wide"), 33.5, 42.3, tw, ts))); split(ts, tn); s = b + c.arc + c.st + c.arc * .64; t = tn; first = false; if (s > 0) break;
    }
  }
  // ---- 最後の組
  if (long) { const t4 = at(-(c.run + c.arc * .07)); add("c4", tf, "C4", tk(fit(S(TK, "c4"), 88.4, 111.9, tf, t4))); add("main2", t4, "MT", tk(S(TK, "main2")).map(k => [k[0] >= 144 ? goal + k[0] - 144 : t4 + (k[0] - 111.9) / 32.1 * (goal - t4), ...k.slice(1)]), .5); add("front", goal + 2.6, "F", ky(S(KY, "front")).map(k => [goal + k[0] - 135.3, ...k.slice(1)])); }
  else { const tb = goal - 8.9; if (straight) add("main2", tf, "M", ky(fit(S(KY, "main2").filter(k => k[0] >= 115), 115, 126.9, tf, tb))); else add("main2", tf, "M", ky(fit(S(KY, "main2"), 101.8, 126.9, tf, tb)), 0, seg.at(-1)?.[0] === "split" && seg.at(-1)[7] > tf ? 1 : 0); add("sub", tb, "S", ky(S(KY, "sub")).map(k => [goal + k[0] - 135.8, ...k.slice(1)])); add("front", goal + 2.1, "F", ky(S(KY, "front")).map(k => [goal + k[0] - 135.8, ...k.slice(1)])); }
  return { goal, seg, long };
}
