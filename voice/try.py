# tts.quest を、ゲームのページと同じ条件（Origin）で試す
import json, time, urllib.parse, urllib.request, urllib.error
O = {"Origin": "https://mikado420.github.io", "User-Agent": "Mozilla/5.0 turf-chronicle test"}
def get(u):
    t = time.time()
    try: r = urllib.request.urlopen(urllib.request.Request(u, headers=O), timeout=60)
    except urllib.error.HTTPError as e: r = e
    return r.status, {k.lower(): v for k, v in r.headers.items()}, r.read(), time.time() - t
for sid in (11, 39):
    t0 = time.time()
    while True:
        s, h, b, d = get("https://api.tts.quest/v3/voicevox/synthesis?speaker=%d&text=%s" % (sid, urllib.parse.quote("ドウロヒョウシキ"))); print("結果", sid, s, "cors", h.get("access-control-allow-origin"), "%.1f秒" % d, b[:300], flush=True)
        if s != 429: break
        time.sleep(min(60, json.loads(b).get("retryAfter", 5)) + 1)
    j = json.loads(b)
    while True:
        s, h, b, d = get(j["audioStatusUrl"]); st = json.loads(b)
        if st.get("isAudioReady") or st.get("isAudioError") or time.time() - t0 > 240: break
        time.sleep(1)
    print("結果 状態", s, "cors", h.get("access-control-allow-origin"), b[:300], "ここまで%.1f秒" % (time.time() - t0), flush=True)
    for k in ("mp3DownloadUrl", "wavDownloadUrl"):
        s, h, b, d = get(j[k]); print("結果", k, s, "cors", h.get("access-control-allow-origin"), h.get("content-type"), h.get("cache-control"), len(b), "%.1f秒" % d, flush=True)
        open("/tmp/out/quest-%d.%s" % (sid, k[:3]), "wb").write(b)
