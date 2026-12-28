// 本体の形を、読み込んだあとで直す（本体のコードは変えない）。確認ページの圧縮後のコードから書き戻した（2026-12-28）
/** 騎手の首：えりから上の点を、胴ではなく頭の骨に付け直す（頭が動いたとき、首が切れて見えないようにする） */
export function kubi(st) {
  const ix = st.hs.gait.ix, JT = ix.jt, JH = ix.jh, ss = (a, b, x) => (x = Math.min(1, Math.max(0, (x - a) / (b - a)))) * x * (3 - 2 * x);
  for (const k of ["j0", "a1", "a2", "sh", "c1", "c2"]) {
    const A = st.hs.meshes[k]?.g?.attributes; if (!A) continue; const { aP, aSI, aSW } = A;
    for (let i = 0; i < aP.count; i++) {
      let t = 0, h = 0; for (let j = 0; j < 4; j++) { const b = aSI.array[i * 4 + j], w = aSW.array[i * 4 + j] / 255; if (b === JT) t += w; if (b === JH) h += w; } if (t + h < .9) continue;
      const x = aP.array[i * 4] / 32767 * 2.5, y = aP.array[i * 4 + 1] / 32767 * 2.5; if (Math.abs(aP.array[i * 4 + 2] / 32767 * 2.5) > .13 || y < 1.97) continue;
      const w = Math.max(h, ss(2.075, 2.15, .35 * x + .94 * y) * ss(.485, .507, x)); if (w <= h + .001) continue; const q = Math.round(w * 255); aSI.array.set([JH, JT, 0, 0], i * 4); aSW.array.set([q, 255 - q, 0, 0], i * 4);
    }
    aSI.needsUpdate = aSW.needsUpdate = true;
  }
}
/** 元の紅白のゴール柱（内と外）を地面の下へ隠す。代わりに goalita.js の板を立てる */
export function hidePost(st) { const c = st.tk.c, o = {}; for (const d of [-1.6, c.w + .75]) { c.at(0, d, o); const g = st.tk.gy(0, Math.max(0, d)); for (const m of st.tk.group.children) { const p = m.geometry?.attributes?.position; if (!p || m.geometry.attributes.iA || p.count > 4e5) continue; const L = []; let hi = -1e9; for (let i = 0; i < p.count; i++) if ((k => Math.abs(p.getX(i) - o.x) < k && Math.abs(p.getZ(i) - o.z) < k)(p.getY(i) > g + 2.2 ? 3 : .7) && p.getY(i) > g - .5) { L.push(i); hi = Math.max(hi, p.getY(i)); } if (hi < g + 3) continue; for (const i of L) p.setY(i, g - 40); p.needsUpdate = true; } } }
