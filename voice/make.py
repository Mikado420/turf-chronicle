# 実況の声を VOICEVOX:玄野武宏 で作る。引数：VOICEVOX一式、出力先（前に作った物があれば、足りない物だけ作る）
import array, io, json, os, re, subprocess, sys, wave
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, UserDict, VoiceModelFile
from voicevox_core import UserDictWord

root, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
here = Path(__file__).parent; data, reading = json.loads((here / "list.json").read_text()), json.loads((here / "readings.json").read_text())
RATE, STYLE = 24000, {0: (11, 1.15, 0, 1.05), 1: (39, 1.35, .02, 1.25)}  # 道中＝ノーマル、直線＝喜び。話速・高さ・抑揚
talk, words = OpenJtalk(str(next((root / "dict").glob("open_jtalk*")))), UserDict()  # 辞書が読み間違える言葉。[書き方, 読み, 抑揚の下がる音（0＝下がらない）]
WORDS = [(*w, "COMMON_NOUN") for w in reading["dict"]] + [(*w, "PROPER_NOUN") for w in reading["meiba"]]  # meiba＝そのままだと途中で切れて読まれる名馬
for surface, yomi, accent, kind in WORDS: words.add_word(UserDictWord(surface, yomi, accent, word_type=kind, priority=9))
talk.use_user_dict(words)
synth = Synthesizer(Onnxruntime.load_once(filename=str(next((root / "onnxruntime/lib").glob("libvoicevox_onnxruntime.so*")))), talk)
for f in (4, 10):
    with VoiceModelFile.open(root / f"models/vvms/{f}.vvm") as m: synth.load_voice_model(m)

def tune(q, hot, pad=.03):
    _, q.speed_scale, q.pitch_scale, q.intonation_scale = STYLE[hot]; q.pre_phoneme_length = q.post_phoneme_length = pad
    q.output_sampling_rate, q.output_stereo = RATE, False
    return q
def pcm(q, hot):
    with wave.open(io.BytesIO(synth.synthesis(q, STYLE[hot][0], enable_interrogative_upspeak=False))) as w: return array.array("h", w.readframes(w.getnframes()))
def level(a, to=3600):  # 声のある所の大きさをそろえる
    loud = [x for x in (sum(v * v for v in a[i:i + 480]) / 480 for i in range(0, len(a) - 480, 480)) if x > 40000] or [to * to]
    g = to / (sum(loud) / len(loud)) ** .5
    return array.array("h", (int(max(-31000, min(31000, v * g))) for v in a))
def mp3(name, a, rate="48k"):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-b:a", rate, str(out / f"{name}.mp3")], input=a.tobytes()); p.check_returncode()

def spoken(kind, text):
    if kind == "race":
        t = text.removesuffix("です")
        if t in reading["text"]: t = reading["text"][t]
        else:
            for k, v in reading["expand"].items(): t = t.replace(k, v)
            t = re.sub("S$", "ステークス", t); t = re.sub("C$", "カップ", t); t = re.sub("H$", "ハンデキャップ", t); t = re.sub("F$", "フィリーズ", t); t = re.sub("T$", "トロフィー", t)
        return t + "です"
    if kind == "call" and text not in reading["call"]:  # 辞書が読み間違える言葉を、長い物から置き換える
        for k, v in sorted(reading["words"].items(), key=lambda x: -len(x[0])): text = text.replace(k, v)
        text = re.sub("^さあ(?=[^、！])", "さあ、", text).rstrip("、")  # 次の言葉とくっつくと、抑揚が崩れる
    return reading.get(kind, {}).get(text, text)
def query(text, hot):  # "kana:" で始まる読みは、抑揚まで指定した書き方
    return synth.create_audio_query_from_kana(text[5:], STYLE[hot][0]) if text.startswith("kana:") else synth.create_audio_query(text, STYLE[hot][0])
def kana(q): return "/".join("".join(m.text + ("'" if i + 1 == p.accent else "") for i, m in enumerate(p.moras)) + ("、" if p.pause_mora else "") for p in q.accent_phrases)

old = json.loads((out / "made.json").read_text()) if (out / "made.json").exists() else {}  # 前に読ませた書き方。変わった物は作り直す
def part(q, kind, n):  # 名前の前半・後半：つなぎ言葉ごと抑揚を付けてから、要る音だけを残す
    p = q.accent_phrases[0]; assert len(q.accent_phrases) == 1 and len(p.moras) == n + 3, (kind, n, len(p.moras)); p.moras = p.moras[:n] if kind == "head" else p.moras[3:]; p.accent = 1; return q
say = {l[0]: "kana:" + l[4] if len(l) > 4 else spoken(l[2], l[3]) for l in data["lines"]}
mark = {id: t + "".join(f"|{w[1]}{w[2]}" for w in WORDS if w[0] in t and not t.startswith("kana:")) for id, t in say.items()}  # 辞書を直したときも、その言葉の入る声だけ作り直す
want = {l[0] for l in data["lines"]}; made = 0; miss = []
for f in out.glob("*.mp3"):
    if not f.stem.startswith("units") and f.stem not in want: f.unlink()
log = open(out / "kana.txt", "w")  # 今回作った物の読み
with ThreadPoolExecutor(4) as pool:
    jobs = []
    for id, hot, kind, text, *more in data["lines"]:
        if (out / f"{id}.mp3").exists() and old.get(id, text) == mark[id]: continue
        try:
            q = query(say[id], hot); made += 1
            if more: q = part(q, kind, more[1])
        except Exception as e: miss.append(f"{kind} {text} {say[id]} {e}"); mark.pop(id); continue  # 1つ読めなくても、ほかは作る（画面では1音ずつの声になる）
        q = tune(q, hot, 0 if more else .03)
        if kind != "name" or hot: log.write(f"{kind}\t{text}\t{kana(q)}\n")
        jobs.append(pool.submit(mp3, id, level(pcm(q, hot))))
    for j in jobs: j.result()

# 1音ずつの声：先頭に合図の音を置き、1音ごとに同じ間隔で並べる。1音目用（低め）と、2音目から用
SLOT, HEAD, HOLD = int(.32 * RATE), int(.3 * RATE), .12
for hot in (0, 1):
    info = out / f"units{hot}.json"
    if info.exists() and json.loads(info.read_text()).get("units") == data["units"]: continue
    base = [m.pitch for t in ("アサギリロード", "ハルカゼポスト", "ミナモフラワー") for p in synth.create_accent_phrases(t, STYLE[hot][0]) for m in p.moras if m.pitch > 0]; high = sum(base) / len(base)
    a = array.array("h", [0] * (HEAD + SLOT * len(data["units"]) * 2)); size = []
    for i in range(48): a[2400 + i] = 28000 if i % 8 < 4 else -28000  # 0.1秒の所に合図
    for low in (0, 1):
        for k, u in enumerate(data["units"]):
            n = 0
            try:
                q = tune(synth.create_audio_query_from_kana(f"{u}'", STYLE[hot][0]), hot, 0); m = q.accent_phrases[0].moras[0]; m.vowel_length, m.pitch = HOLD, high - (.15 if low else 0)
                if m.consonant_length: m.consonant_length = min(m.consonant_length, .09)
                p = level(pcm(q, hot))[:SLOT - 480]; n = len(p); at = HEAD + SLOT * (k + low * len(data["units"])); a[at:at + n] = p
            except Exception as e: print("作れない音", u, e)
            size.append(round(n / RATE, 3))
    mp3(f"units{hot}", a, "64k"); info.write_text(json.dumps({"units": data["units"], "slot": SLOT / RATE, "head": HEAD / RATE, "mark": .1, "size": size}))
(out / "made.json").write_text(json.dumps(mark, ensure_ascii=False))
(out / "CREDITS.txt").write_text("VOICEVOX:玄野武宏\n"); (out / "miss.txt").write_text("\n".join(miss)); print("結果", made, "個を作った。全部で", len(want), "作れなかった", len(miss), miss[:20])
