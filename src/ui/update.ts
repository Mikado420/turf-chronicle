// 自動更新。新しい版を裏で見つけてそろえ、区切りのよいところで切り替える
declare const __BUILT__: string;
export const BUILT = typeof __BUILT__ === "undefined" ? "開発中" : __BUILT__;

const RESUME = "turf-resume", EVERY = 10 * 60 * 1000;
let reg: ServiceWorkerRegistration | undefined, asked = 0;
let safe = false, held = false, playing = false; // 今の画面のこと
let paused = false; // 設定を開いている間
let switching = false, changed = false; // 切り替えを頼んだ／切り替わった（あとは読み直すだけ）
let saved: () => Promise<unknown> = async () => {};

/** 更新のための読み直しだったか（ゲームの途中なら、最初の画面を飛ばして戻る） */
export function resumed(): boolean {
  try { const on = sessionStorage.getItem(RESUME) === "1"; sessionStorage.removeItem(RESUME); return on; } catch { return false; }
}

/** 今なら読み直してよいか。レース中と、文字を入れている間は待つ */
const free = (): boolean => !held && !paused && !(document.activeElement instanceof HTMLInputElement) && (safe || switching || document.hidden);

const back = (): void => { try { if (playing) sessionStorage.setItem(RESUME, "1"); } catch { /* 覚えられなければ、最初の画面から */ } location.reload(); };
/** 画面を読み直して、続きから（中継を映せなくなったとき） */
export const yominaosu = (): void => void saved().then(back);

function turn(): void {
  if (!free()) return;
  if (changed) {
    changed = false;
    void saved().then(back); // 記録を書き終えてから
  } else if (reg?.waiting && navigator.serviceWorker.controller && !switching) { switching = true; reg.waiting.postMessage("switch"); } // 切り替わると controllerchange が届く
}

/** 今の画面で切り替えてよいか。hold=アプリを閉じている間も待つ（レース中など） */
export function updateGate(o: { safe: boolean; playing: boolean; hold: boolean }): void { ({ safe, playing, hold: held } = o); turn(); }

/** 設定を開いている間は、読み直さない */
export function pauseUpdates(on: boolean): void { paused = on; if (!on) turn(); }

export function check(): void {
  if (!reg || Date.now() - asked < 5000) return;
  asked = Date.now();
  reg.update().catch(() => { /* 通信がないときは、今の版のまま遊べる */ });
}

export async function startUpdates(whenSaved: () => Promise<unknown>): Promise<void> {
  saved = whenSaved;
  if (!import.meta.env.PROD || !("serviceWorker" in navigator)) return;
  let had = !!navigator.serviceWorker.controller; // 初めて入ったときは、読み直さない
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) { changed = true; turn(); } had = true; });
  try {
    reg = await navigator.serviceWorker.register("./sw.js", { updateViaCache: "none" });
  } catch { return; }
  const watch = (w: ServiceWorker | null) => w?.addEventListener("statechange", () => { if (w.state === "installed") turn(); });
  watch(reg.installing); reg.addEventListener("updatefound", () => watch(reg!.installing));
  turn(); check();
  document.addEventListener("visibilitychange", () => { if (document.hidden) turn(); else check(); });
  window.addEventListener("online", check);
  setInterval(() => { if (!document.hidden) check(); }, EVERY);
  void navigator.storage?.persist?.().catch(() => false); // 記録が端末の都合で消えにくいようにする
}
