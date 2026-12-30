// サーバーにつないだときの進め方。tsushin.ts に本物の線を渡し、届いた部分から影の World を作る。store.ts だけが使う
import type { Mae } from "./douki";
import { CONFIG } from "../config";
import type { Action, Owner, Rusu, Watch, World } from "../game/types";
import { kage, type Soba } from "./kage";
import type { TomoView } from "../../server/tomo";
import { furuku, kikuAite, kikuBoku, kikuUma } from "./miru";
import { Tsushin, type LineEvents, type LineState, type Parts } from "./tsushin";

/** 組み立てのときに決めた、サーバーの場所（"." は、この画面と同じ所）。空なら端末の中だけで動く */
export const SERVER: string = (import.meta.env.VITE_SERVER as string | undefined) ?? "";

/** 画面に見せる、つながりのようす */
export interface Net {
  line: LineState;
  /** 自分の番号。-1 はまだ登録していない、undefined はまだ分からない */
  no?: number;
  code?: string;
  /** 今週は見るだけ（途中で入った、または戻ったばかり） */
  kansen: boolean;
  /** この段階で、自分は押し終えた（ほかの人を待っている） */
  done: boolean;
  /** 締め切りの計算中 */
  closing: boolean;
  /** この段階の終わり（端末の時計、ミリ秒） */
  until?: number;
  rusu: Rusu | null;
  /** 返事を待っている操作の数 */
  busy: number;
  phase?: string;
  /** 全員の今の年と週（自分の分が届く前でも分かる） */
  year?: number; week?: number;
  /** いま一緒にいる、自分でない人（友達が先）。ok=押し終えた */
  others?: { no: number; name: string; ok: boolean; /** 今週は見るだけ（OKを待たない） */ miru?: boolean }[];
  /** 投票の段階だけ：今週のレースと、いまの見方。途中でつないだときは、これだけで選ぶ */
  races?: { id: string; name: string; grade: string; watch: Watch }[];
  /** 全員の名前（番号順）と、友達の部分。登録した人だけ */
  names?: string[];
  tomo?: TomoView;
  /** 発走前を見ている人と、飛ばした人の数（レースごと） */
  mae?: Record<string, Mae>;
  /** 競りが次に進む時刻（端末の時計、ミリ秒） */
  seriUntil?: number;
}

/** OKを押してから、取り消しを受けるまで（ミリ秒） */
const OK_WAIT = 1200;
const KEY = "turf-chronicle-key", CODE = "turf-chronicle-code", TOMO = "turf-chronicle-tomo";
const read = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };
const write = (k: string, v?: string): void => { try { if (v === undefined) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch { /* 残せない端末では、開いている間だけ */ } };
const word = (bytes: number): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(bytes)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
/** この端末の合言葉。人には見せない */
function secret(): string {
  const old = read(KEY);
  if (old && /^[\w-]{43}$/.test(old)) return old;
  const key = word(32);
  return write(KEY, key), key;
}

export function tsunagu(show: (world: World | null, net: Net) => void, say: (text: string) => void, prepare: (year: number) => Promise<boolean>, hasYears: (year: number) => boolean) {
  const shotai = typeof location === "undefined" ? null : new URLSearchParams(location.search).get("tomo");
  if (shotai && /^[0-9a-f]{24}$/.test(shotai)) write(TOMO, shotai); // 招待のリンクから来た。登録が済んだら友達になる
  let soba: Soba = { watch: {}, trifecta: {} }, before: Parts = {}, last: [string, number[][]] | undefined, reading = false, owari = "", oshita: { at: string; on: boolean; t: number } | undefined; // oshita=いま押した準備OK。返事を待たずに見せる
  const line = new Tsushin({
    connect: connect, key: secret(), code: read(CODE) ?? undefined, keepCode: c => write(CODE, c), id: () => word(12), now: () => Date.now(),
    later: (sec, f) => { const id = setTimeout(f, sec * 1000); return () => clearTimeout(id); }, changed, say,
  });
  function connect(on: LineEvents) {
    const url = new URL("ws/main", new URL(SERVER.replace(/\/?$/, "/"), document.baseURI));
    url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
    const ws = new WebSocket(url);
    ws.onopen = () => on.open();
    ws.onmessage = e => on.text(String(e.data));
    ws.onclose = e => on.close(e.code);
    return { send: (text: string) => { if (ws.readyState === WebSocket.OPEN) ws.send(text); }, close: () => ws.close() };
  }

  const others = (): Net["others"] => {
    const s = line.parts.state, no = line.no, friends = line.parts.tomo?.friends ?? [];
    return s && s.on.filter(x => x !== no).sort((a, b) => Number(friends.includes(b)) - Number(friends.includes(a))).map(x => ({ no: x, name: s.owners[x]?.name ?? "", ok: s.done.includes(x), ...(s.wait.includes(x) && { miru: true }) }));
  };
  const net = (): Net => {
    const s = line.parts.state, no = line.no, tomo = line.parts.tomo;
    if (oshita && (oshita.at !== s?.at || Date.now() - oshita.t > 6000 || (no !== undefined && s.done.includes(no) === oshita.on && Date.now() - oshita.t > OK_WAIT))) oshita = undefined;
    return {
      line: line.line, ...(no !== undefined && { no }), ...(line.code && { code: line.code }), kansen: !!s && no !== undefined && no >= 0 && s.wait.includes(no), done: !!s && no !== undefined && (oshita ? oshita.on : s.done.includes(no) || owari === s.at),
      closing: s?.phase === "close", ...(s?.until !== undefined && { until: s.until - line.ahead }), rusu: line.parts.rusu ?? null, busy: line.acts.length, ...(s && { phase: s.phase, year: s.year, week: s.week }),
      ...(s && { others: others()!, names: s.owners.map(o => o.name) }), ...(tomo && { tomo }), ...(s?.mae && { mae: Object.fromEntries(Object.entries(s.mae).map(([id, m]) => [id, { ...m, ...(m.at !== undefined && { at: m.at - line.ahead }), ...(m.tobi !== undefined && { tobi: m.tobi - line.ahead }) }])) }), ...(s?.races && { races: s.races.map(r => ({ id: r.id, name: r.name, grade: r.grade, watch: soba.watch[r.id] ?? (r.watch as Watch) })) }),
      ...(s?.seri !== undefined && { seriUntil: s.seri - line.ahead }),
    };
  };
  /** 見ている3連単の倍率を聞く */
  function trifecta(raceId: string, combos: number[][]): void {
    last = [raceId, combos];
    const at = line.parts.state?.at;
    for (let i = 0; i < combos.length; i += 400) line.ask("trifecta", raceId, combos.slice(i, i + 400)).then(v => {
      if (at !== line.parts.state?.at) return;
      soba = { ...soba, trifecta: { ...soba.trifecta, [raceId]: { ...soba.trifecta[raceId], ...(v as Record<string, number>) } } };
      draw();
    }, () => {});
  }
  /** 何かが届いた。古くなった答えを聞き直してから、描き直す */
  function changed(): void {
    const p = line.parts, a = p.state, b = before.state;
    if (a?.at !== b?.at || !!p.me !== !!before.me) {
      if (a?.year !== b?.year || a?.week !== b?.week) soba = { watch: {}, trifecta: {} };
      last = undefined; furuku("all");
    } else if (p.farm !== before.farm || p.market !== before.market) furuku("boku");
    else if (p.stable !== before.stable || p.me !== before.me || p.week !== before.week) furuku("some");
    if (last && p.week !== before.week) trifecta(...last);
    before = p;
    const token = read(TOMO);
    if (token && p.tomo && line.no! >= 0) { write(TOMO); line.tomo({ op: "invite", token }); }
    draw();
  }
  /** 準備OKと、その取り消し。押したらすぐ画面に出す。OKの直後の取り消しは、続けて押した指とみなして受けない */
  function ready(on: boolean): void {
    if (!on && oshita?.on && Date.now() - oshita.t < OK_WAIT) return;
    if (line.parts.state) { oshita = { at: line.parts.state.at, on, t: Date.now() }; setTimeout(draw, 6100); }
    line.prep(on); draw();
  }
  function draw(): void {
    const s = line.parts.state;
    if (s && !hasYears(s.year)) { // 日程に史実が要る。読めたら描く
      if (!reading) { reading = true; void prepare(s.year).then(ok => { reading = false; if (ok) draw(); }); }
      return show(null, net());
    }
    if (line.parts.me && s?.phase === "prep") soba.boku = kikuBoku() ?? soba.boku;
    soba.uma = kikuUma(line.parts.week?.map(w => w.race.id) ?? []);
    show(kage(line, soba), net());
  }
  kikuAite({ ask: (name, ...args) => line.ask(name, ...args), changed: draw });

  addEventListener("pointerdown", () => line.touch());
  addEventListener("online", () => line.wake());
  addEventListener("pageshow", () => line.wake());
  document.addEventListener("visibilitychange", () => { if (!document.hidden) { line.wake(); line.touch(); } }); // 画面に戻ったら、参加中に数え直してもらう

  return {
    open: () => { line.open(); draw(); },
    trifecta,
    ready,
    seen: () => line.seen(),
    tomo: (m: Parameters<Tsushin["tomo"]>[0]) => line.tomo(m),
    join: (name: string, silk: Owner["silk"]) => line.join(name, silk),
    move: (code: string) => line.move(code),
    newCode: () => line.newCode(),
    /** 画面の1手を、サーバーへの文に直す。週を進めるのはサーバーなので、端末は「終わった」とだけ伝える */
    act(action: Action): void {
      const s = line.parts.state;
      if (net().kansen) { // 見るだけの週は何も送らない。見終わったことだけ、この端末で覚える
        if (action.type === "shown" || action.type === "next") owari = s!.at;
        else say("次の週から操作できます");
        return draw();
      }
      if (action.type === "close") ready(true);
      else if (action.type === "watch") {
        soba = { ...soba, watch: { ...soba.watch, [action.raceId]: action.watch } };
        line.vote(soba.watch); draw();
      } else if (action.type === "run") { if (s?.phase === "vote") line.done(); }
      else if (action.type === "shown") { if (s?.phase === "race") line.done(); }
      else if (action.type === "next") { if (s?.phase === "result") line.done(); }
      else if (action.type !== "newGame") line.act(action);
    },
  };
}
