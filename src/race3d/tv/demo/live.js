// 中継のカメラを、動画にせず、そのまま動かして確かめるページ
window.LIVEPLAY = true;
const $ = i => document.getElementById(i), big = $("big"), NAME = { gate0: "発走", main1: "1周目の直線", c1: "1コーナー", hi: "2コーナー", wide: "引き", split: "向正面", c4: "4コーナー", main2: "直線", sub: "ゴール前", front: "ゴール後" };
const FINE = 3; let I = null, t = 0, on = false, rate = 1, last = 0, prev = -1, px = 1.4, slowN = 0, fastN = 0, cur = "k", AU = null, TEN = null, going = 0, M = null, MAE = null, PRE = 0, wasPre = false;
const files = {}, get = n => files[n] ??= fetch(`./rep_${n}.json`).then(r => r.json());
big.textContent = "読み込み中…";
try {
  await import("../chukei.js"); $("v").prepend(document.querySelector("body > canvas")); await Promise.race([Promise.all([["700 20px \"Noto Sans JP\"", "芝ダート良右左頭競走月週タイムハナアタマクビ単勝京都東京中山阪神新潟大井川崎"], ["900 20px \"Noto Serif JP\"", "エリザベス女王杯ジャパンカップ有馬記念桜花賞アイビスサマーダッシュ高松宮東大典川崎Ⅰ"], ["700 20px \"Barlow Condensed\"", "0123"]].map(([f, x]) => document.fonts.load(f, x))), new Promise(r => setTimeout(r, 4000))]).catch(() => {});
  const PR = Math.min(2, devicePixelRatio || 1); px = Math.min(1.5, Math.max(1, $("v").clientWidth * PR / 844));
  async function open(n) {
    pause(); cur = n; big.hidden = false; big.textContent = "準備中…"; const d = await get(n); await new Promise(r => setTimeout(r, 30));
    if (cur !== n) return; window.CK.baba = going; load(d.rep, d.horses, { month: d.month ?? 11, time: d.sky, px, fine: FINE }); (TEN ??= await import("../tenki.js")).weather(window.CK.st, d.rep.race, d.month ?? 11, going); if (!going && d.sky) { window.CK.st.time = d.sky; window.CK.st.setTime(); } band(d.band, d.info); I = info(); MAE ??= await import("../mae.js"); window.CK.mob = MAE.walkersOn; M = MAE.build(d.rep, d.horses, d.info); PRE = M.dur; I.end = Math.min(I.n - 2, Math.round((I.T + 1 + 15) * I.fps));
    $("seek").min = -Math.round(PRE * 60); $("seek").max = I.end; const seen = new Set(); $("pre").replaceChildren(...M.S.filter(q => q.name).map(q => { const b = document.createElement("button"); b.textContent = q.name; b.onclick = () => { seek(q.t - PRE - 1); play(); }; return b; })); $("marks").replaceChildren(...I.marks.filter(m => !seen.has(m[0]) && seen.add(m[0]) && m[0] !== "wide").map(([k, s]) => { const b = document.createElement("button"); b.textContent = NAME[k]; b.onclick = () => { seek(Math.max(0, s) + (k === "sub" ? -1 : .1)); play(); }; return b; }));
    const g = document.createElement("button"); g.textContent = "残り5秒"; g.onclick = () => { seek(I.T - 5); play(); }; $("marks").append(g);
    document.querySelectorAll("[data-r]").forEach(b => b.setAttribute("aria-pressed", b.dataset.r === n)); seek(-PRE - 1); modosu(); big.textContent = "▶ 再生する";
  }
  const show = (dt, warm = 0) => { if (t < -1) { wasPre = true; const q = t + 1 + PRE; for (let k = warm ? 2 : 0; k >= 0; k--) MAE.paint(M, Math.max(0, q), dt); prev = -1; $("seek").value = Math.round((t + 1) * 60); $("t").textContent = `前 ${q / 60 | 0}:${(q % 60).toFixed(1).padStart(4, "0")}`; return -1; }
    if (wasPre) { wasPre = false; MAE.leave(); warm = 2; } const i = Math.min(I.end, Math.max(0, Math.round((t + 1) * I.fps))); if (i !== prev || warm) paint(i, dt, warm); prev = i; $("seek").value = i; const T = Math.max(0, t); $("t").textContent = `${T / 60 | 0}:${(T % 60).toFixed(1).padStart(4, "0")}`; return i; };
  function seek(s) { t = s; prev = -1; show(1 / 60, 2); last = 0; if (I && !going2) kaku(); }
  function play() { if (!I) return; if (Math.round((t + 1) * I.fps) >= I.end) seek(-PRE - 1); on = true; last = 0; big.hidden = true; $("play").textContent = "止める"; $("play").setAttribute("aria-pressed", true); sound(); requestAnimationFrame(tick); }
  function pause() { on = false; $("play").textContent = "再生"; $("play").setAttribute("aria-pressed", false); AU?.x.suspend(); }
  // 発走前を飛ばす：見ている全員が押すと、枠入りの終わり（発走の約4秒前）へ進む。押し直すと取り消し
  const OK = { me: false, A: false, B: false }, go = $("go"); let solo = false, going2 = false; const dare = () => solo ? ["me"] : ["me", "A", "B"], mae = () => t < -7.2;
  function kaku() {
    const all = dare().every(k => OK[k]); go.hidden = !I || !(mae() || going2); go.dataset.s = going2 || all ? "go" : OK.me ? "wait" : ""; const w = dare().filter(k => !OK[k]).map(k => "友達" + k);
    go.innerHTML = (solo ? "" : `<i>${dare().map(k => `<u class="${OK[k] ? "y" : ""}">${k === "me" ? "自" : k}</u>`).join("")}</i>`) + (going2 || all ? "発走へ進みます" : OK.me ? w.join("・") + "を待っています" : "発走へ") + (OK.me ? "" : "<b>▶▶</b>");
    go.setAttribute("aria-label", going2 ? "発走へ進みます" : OK.me ? "発走へ進むのをやめる" : "発走へ進む"); go.setAttribute("aria-pressed", OK.me); document.querySelectorAll("[data-f]").forEach(b => { b.setAttribute("aria-pressed", OK[b.dataset.f]); b.disabled = solo; });
  }
  function modosu() { OK.me = OK.A = OK.B = false; going2 = false; $("ma").classList.remove("on"); kaku(); }
  async function osu(k) {
    if (!mae() || going2) return; OK[k] = !OK[k]; if (!dare().every(q => OK[q])) return kaku(); going2 = true; kaku(); const X = AU?.x, v = AU?.o.gain, c = cur;
    await new Promise(r => setTimeout(r, 450)); $("ma").classList.add("on"); if (v) v.setTargetAtTime(0, X.currentTime, .1); await new Promise(r => setTimeout(r, 380));
    if (cur !== c || t >= -5.2) { v?.setTargetAtTime(.9, X.currentTime, .1); return modosu(); } seek(-5.2); modosu(); if (v) v.setTargetAtTime(.9, X.currentTime, .15); if (!on) play();
  }
  go.onclick = () => osu("me"); document.querySelectorAll("[data-f]").forEach(b => b.onclick = () => osu(b.dataset.f)); $("solo").onclick = e => { solo = !solo; e.currentTarget.setAttribute("aria-pressed", solo); modosu(); };
  document.querySelectorAll("[data-g]").forEach(b => b.onclick = () => { going = +b.dataset.g; document.querySelectorAll("[data-g]").forEach(q => q.setAttribute("aria-pressed", q === b)); const s = t, was = on; open(cur).then(() => { seek(s); kaku(); if (was) play(); else big.hidden = s > -PRE - .9; }).catch(fail); });
  let raf = 0; function tick(now) { if (!on || raf === now) return; raf = now; const ms = last ? now - last : 16; last = now; const dt = Math.min(.1, ms / 1000) * rate; t += dt; const i = show(dt); mix(dt); if (go.hidden === (mae() || going2)) kaku();
    // 重い端末では、絵を少し粗くして、なめらかさを優先する
    if (ms > 36) { fastN = 0; if (++slowN > 20 && px > .75) { px = Math.max(.75, px * .82); pix(px); slowN = 0; } } else { slowN = Math.max(0, slowN - .5); }
    if (i >= I.end) return pause(); requestAnimationFrame(tick); }
  async function sound() { try { if (!AU) { const X = new (window.AudioContext || window.webkitAudioContext)(), o = X.createGain(); o.gain.value = .9; o.connect(X.destination); AU = { x: X, g: {}, b: {}, o }; for (const n of ["murmur", "turf", "roar", "gate", "fanfare_w", "fanfare_e"]) fetch(`./${n}.mp3`).then(r => r.arrayBuffer()).then(b => new Promise((a, z) => X.decodeAudioData(b, a, z))).then(b => { AU.b[n] = b; if (n === "gate" || n[0] === "f") return; const s = X.createBufferSource(), g = X.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(o); s.start(); AU.g[n] = g; }).catch(() => {}); } await AU.x.resume(); } catch { AU = null; } }
  let gt = -9; function mix() { if (!AU) return; if (t >= -1 && AU.fan) { AU.fan.stop(); AU.fan = null; } if (t < -1) { const z = t + 1 + PRE, n = M.S.findLast(q => q.t <= z)?.id, fz = z - M.fan; if (fz >= 0 && fz < M.fanLen - .1) { if (AU.b[M.song] && (!AU.fan || AU.fr !== rate || Math.abs(AU.x.currentTime - AU.f0 - (fz - AU.fz) / rate) > .12)) { AU.fan?.stop(); const s = AU.x.createBufferSource(); s.buffer = AU.b[M.song]; s.playbackRate.value = rate; s.connect(AU.o); s.start(0, fz); AU.fan = s; AU.f0 = AU.x.currentTime; AU.fz = fz; AU.fr = rate; } } else if (AU.fan) { AU.fan.stop(); AU.fan = null; } const set = (n, v) => AU.g[n]?.gain.setTargetAtTime(v, AU.x.currentTime, .3); set("murmur", n === "intro" ? .34 : .5); set("turf", 0); set("roar", n === "entry" ? .22 : n === "starter" ? .06 : n === "fan" ? (fz > 19.3 ? .95 : .10) : n === "gate" ? .32 : 0); gt = -9; return; } const m = k => I.marks.find(q => q[0] === k)?.[1] ?? 1e9, c0 = m("c1"), c1 = Math.min(m("wide"), m("hi")), st = m("main2"), T = I.T, set = (n, v) => AU.g[n]?.gain.setTargetAtTime(v, AU.x.currentTime, .15);
    set("murmur", .3); set("turf", t < .3 ? 0 : t > c0 && t < c1 ? 1 : t > T + 2.6 ? .45 : t < c0 ? .32 : .22);
    set("roar", t < 12 ? .1 + .25 * Math.max(0, Math.min(1, t / 10)) : t < c0 ? .35 : t < st ? .05 : Math.min(1, .15 + .85 * (t - st) / (T - st)) * (t > T + 4 ? .65 : 1));
    if (gt < 0 && t >= 0 && t < .4 && AU.b.gate) { const s = AU.x.createBufferSource(); s.buffer = AU.b.gate; s.connect(AU.o); s.start(); } gt = t; }
  big.onclick = play; $("play").onclick = () => on ? pause() : play(); $("v").addEventListener("click", e => { if (e.target.tagName === "CANVAS") on ? pause() : play(); });
  $("seek").oninput = e => { pause(); big.hidden = true; seek(e.target.value / 60 - 1); };
  $("slow").onclick = e => { rate = rate === 1 ? .4 : 1; e.currentTarget.setAttribute("aria-pressed", rate !== 1); };
  document.querySelectorAll("[data-r]").forEach(b => b.onclick = () => open(b.dataset.r).catch(fail)); document.addEventListener("visibilitychange", () => document.hidden && pause());
  window.T_ = { press: k => osu(k), solo: () => $("solo").click(), going: g => (going = g, open(cur)), mae: () => MAE, basho: () => import("../basho.js"), kekka: () => import("../kekka.js"), ku: () => window.CK.st.post._k, get, rig: (...a) => { wasPre = true; MAE.rig(...a); }, seek, dur: () => PRE, seekPre: q => seek(q - PRE - 1), song: () => M.song, pre: () => M.S.map(q => [q.id, +q.t.toFixed(1)].join(" ")).join(" / "), state: () => ({ t, px, on, fan: !!AU?.fan, fz: AU?.fz, ac: AU?.x.state, buf: Object.keys(AU?.b ?? {}).join() }) }; window.booted = false; await open("k"); window.booted = true;
} catch (e) { fail(e); }
function fail(e) { big.hidden = false; big.textContent = "この端末では表示できませんでした：" + (e?.message ?? e); console.error(e); }
