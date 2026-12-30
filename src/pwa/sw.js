// ホーム画面のアプリ用。ビルドのときに tools/pwa.mjs が VERSION と FILES を入れて dist/sw.js にする。
// 新しい版は裏で全部そろえてから待ち、画面側（src/ui/update.ts）の合図で切り替わる
const VERSION = "__VERSION__", FILES = __FILES__; // FILES=最初にそろえる物。assets/ は中身が変わると名前も変わる
const SHELL = "turf-shell-" + VERSION, ASSETS = "turf-assets", VOICE = "turf-voice-2", here = p => new URL(p, self.registration.scope).href;
const fixed = p => p.startsWith("assets/"), voice = p => p.startsWith("voice/"), data = p => p.startsWith("data/"); // 実況の声は使った物だけ残す。読みを直して作り直したら、turf-voice の番号を上げる

self.addEventListener("install", e => e.waitUntil((async () => {
  const shell = await caches.open(SHELL), assets = await caches.open(ASSETS);
  const get = async url => { const r = await fetch(url, { cache: "no-store" }); if (!r.ok) throw new Error(`${url} ${r.status}`); return r.redirected ? new Response(r.body, { headers: r.headers }) : r; }; // Cloudflare は index.html を / へ転送する。転送の印が付いたままだと、次に開いたときブラウザーが拒む
  const jobs = FILES.map(p => async () => {
    const url = here(p);
    if (fixed(p)) { if (!(await assets.match(url))) await assets.put(url, await get(url)); } // 前の版と同じ物は読み直さない
    else await shell.put(url, await get(url + "?v=" + VERSION));
  });
  await Promise.all(Array.from({ length: 6 }, async () => { for (let j; (j = jobs.shift());) await j(); }));
  if (!(await shell.match(here("index.html")))) throw new Error("index.html がない");
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if ((k.startsWith("turf-shell-") && k !== SHELL) || (k.startsWith("turf-voice-") && k !== VOICE)) await caches.delete(k);
  const keep = new Set(FILES.map(here)), assets = await caches.open(ASSETS);
  for (const r of await assets.keys()) if (!keep.has(r.url) && !/\.woff2?$/.test(r.url)) await assets.delete(r);
  await self.clients.claim();
})()));

self.addEventListener("message", e => { if (e.data === "switch") self.skipWaiting(); });

self.addEventListener("fetch", e => {
  const { request } = e, url = new URL(request.url), scope = new URL(self.registration.scope);
  if (request.method !== "GET" || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;
  const path = url.pathname.slice(scope.pathname.length);
  e.respondWith((async () => {
    if (request.mode === "navigate") return (await (await caches.open(SHELL)).match(here("index.html"))) ?? fetch(request);
    const hit = await (await caches.open(fixed(path) ? ASSETS : voice(path) ? VOICE : SHELL)).match(here(path));
    if (hit) return hit;
    const r = await fetch(request);
    if (r.ok && (fixed(path) || voice(path) || data(path))) { const copy = r.clone(); e.waitUntil(caches.open(voice(path) ? VOICE : data(path) ? SHELL : ASSETS).then(c => c.put(here(path), copy))); } // 書体と年ごとのデータは、使った物だけ残す
    return r;
  })());
});
