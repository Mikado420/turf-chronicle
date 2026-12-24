# 実況の聴き比べの見本を作る。引数：VOICEVOX一式のフォルダ、出力先
import io, subprocess, sys, wave
from pathlib import Path
from voicevox_core.blocking import Onnxruntime, OpenJtalk, Synthesizer, VoiceModelFile

root, out = Path(sys.argv[1]), Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
RATE = 24000
# 場面ごとの style と、話速・高さ・抑揚
VOICES = {
    "ryusei": {"mid": (13, 1.15, 0, 1.05), "straight": (81, 1.35, .02, 1.25), "goal": (81, 1.3, .04, 1.4)},   # 青山龍星 ノーマル→熱血
    "no7": {"mid": (30, 1.15, 0, 1.05), "straight": (30, 1.35, .05, 1.4), "goal": (30, 1.3, .08, 1.6)},         # No.7 アナウンス
    "takehiro": {"mid": (11, 1.15, 0, 1.05), "straight": (39, 1.35, .02, 1.25), "goal": (39, 1.3, .04, 1.4)},  # 玄野武宏 ノーマル→喜び
    "tsurugi": {"mid": (94, 1.15, 0, 1.05), "straight": (94, 1.35, .05, 1.4), "goal": (94, 1.3, .08, 1.6)},    # 中部つるぎ ノーマル
}
LINES = {
    "mid": "向こう正面に入りました。先頭はシラナミハーモニー、1馬身のリード。2番手にハルカゼポスト、その内に3番、トワイライトロード。",
    "straight": "さあ最後の直線！先頭はシラナミハーモニー！外からハルカゼポスト！ハルカゼポストが伸びてきた！残り200！",
    "goal": "並んだ、並んだ！ハルカゼポスト、交わした！ハルカゼポスト、先頭でゴールイン！",
}
SPOKEN = "道路標識"  # 名前ごと作るときは、抑揚が正しくなる書き方で読ませる
NAME, BEFORE, AFTER = "ドウロヒョウシキ", "外から", "が伸びてきた！"

synth = Synthesizer(Onnxruntime.load_once(filename=str(next((root / "onnxruntime/lib").glob("libvoicevox_onnxruntime.so*")))), OpenJtalk(str(next((root / "dict").glob("open_jtalk*")))))
for f in sorted((root / "models/vvms").glob("*.vvm")):
    with VoiceModelFile.open(f) as m: synth.load_voice_model(m)

def pcm(wav: bytes) -> bytes:
    with wave.open(io.BytesIO(wav)) as w:
        assert (w.getframerate(), w.getnchannels(), w.getsampwidth()) == (RATE, 1, 2)
        return w.readframes(w.getnframes())

def tune(q, how, pre=.05, post=.1):
    _, q.speed_scale, q.pitch_scale, q.intonation_scale = how; q.pre_phoneme_length, q.post_phoneme_length = pre, post
    q.output_sampling_rate, q.output_stereo = RATE, False
    return q

def say(text, how, **kw): return pcm(synth.synthesis(tune(synth.create_audio_query(text, how[0]), how, **kw), how[0]))

def save(name, data):
    p = subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "s16le", "-ar", str(RATE), "-ac", "1", "-i", "-", "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100", "-b:a", "96k", str(out / f"{name}.mp3")], input=data)
    p.check_returncode(); print(name, round(len(data) / 2 / RATE, 1), "秒")

def overlap(parts, ms=12):
    import array
    n, out = RATE * ms // 1000, array.array("h")
    for p in parts:
        a = array.array("h", p)
        if not out: out = a; continue
        for i in range(n): out[-n + i] = int(out[-n + i] * (1 - i / n) + a[i] * i / n)
        out.extend(a[n:])
    return out.tobytes()

MORAS = []
for c in NAME: MORAS[-1:] = [MORAS[-1] + c] if MORAS and c in "ャュョァィゥェォ" else MORAS[-1:] + [c]

def kana(text, sid): return "/".join("".join(m.text + ("'" if i + 1 == ph.accent else "") for i, m in enumerate(ph.moras)) + ("、" if ph.pause_mora else "") for ph in synth.create_audio_query(text, sid).accent_phrases)
for t in [*LINES.values(), BEFORE + SPOKEN + AFTER]: print("読み", kana(t, 13), "秒")

for who, how in VOICES.items():
    for scene, text in LINES.items(): save(f"{who}-{scene}", say(text, how[scene]))
    h = how["straight"]
    save(f"{who}-name-whole", say(f"{BEFORE}{SPOKEN}{AFTER}", h))  # 名前ごと作った場合（理想）
    # 1音ずつ：長さと高さをそろえて作り、少し重ねてつなぐ（1音目だけ低くする）
    pitches = [m.pitch for ph in synth.create_audio_query(SPOKEN, h[0]).accent_phrases for m in ph.moras if m.pitch > 0]
    high = sum(pitches) / len(pitches); parts = []
    for k, m in enumerate(MORAS):
        q = tune(synth.create_audio_query_from_kana(f"{m}'", h[0]), h, pre=0, post=0); mora = q.accent_phrases[0].moras[0]
        mora.vowel_length = .12; mora.pitch = high - (.15 if k == 0 else 0)
        if mora.consonant_length: mora.consonant_length = min(mora.consonant_length, .09)
        parts.append(pcm(synth.synthesis(q, h[0], enable_interrogative_upspeak=False)))
    joined = overlap(parts)
    save(f"{who}-name-joined", say(BEFORE, h, post=.02) + joined + say(AFTER, h, pre=.02))  # 1音ずつ作ってつないだ場合
