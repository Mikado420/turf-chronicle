# 史実の勝ち時計を、名馬の戦績（時計－着差）から出して saigen の tm に入れる。距離か芝・ダートが今のレースと違う年には入れない。使い方：python3 tools/kachidokei.py
import collections, glob, json, statistics as st
V = "public/data/"; S = {}
for f in glob.glob(V + "senreki/*.json"):
    if "shotai" in f: continue
    for k, v in json.load(open(f)).items(): S[k] = {(x[0], x[1], x[2]): x for x in v}
n = ok = diff = bad = 0; going = collections.Counter()
for f in sorted(glob.glob(V + "saigen/*.json")):
    Y = int(f[-9:-5]); raw = open(f).read(); D = json.loads(raw)
    for s in D:
        n += 1; W = []; s.pop("tm", None); R = s["R"]; far = False
        for h in s["H"]:
            x = S.get(h.get("id"), {}).get((Y, *s["md"]))
            if not x: continue
            far |= x[7] != R["distance"] or (x[6] == "ダ") != (R["surface"] == "dirt")
            if x[8] and x[8][0] in "良稍重不": going["良稍重不".index(x[8][0]) == R["going"]] += 1
            if x[13] and h.get("o") and (h["o"] == 1 or h.get("mg") is not None): W.append((h["o"] != 1, x[13] - (0 if h["o"] == 1 else h["mg"])))
        if far: diff += 1; continue
        if not W: continue
        w = min(W)[1] if not min(W)[0] else st.median_low([x for _, x in W])
        speed = R["distance"] / w
        if not 14 < speed < 18.5: bad += 1; continue
        s["tm"] = round(w, 1); ok += 1
    open(f, "w").write("[\n" + ",\n".join(json.dumps(s, ensure_ascii=False, separators=(",", ":")) for s in D) + "\n]" + ("\n" if raw.endswith("\n") else ""))
print("レース", n, "勝ち時計", ok, "距離か馬場が違う", diff, "速さがおかしい", bad, "馬場が R.going と同じ", dict(going))
