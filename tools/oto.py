# 効果音（木と紙）を作る。使い方：python3 tools/oto.py（numpy・scipy・ffmpeg が要る）
# 出来た物は src/ui/sound/se/ に入る。同じ名前の mp3 を置きかえれば、自作の音にできる（頭の無音は、鳴らすときに飛ばす）
import os, subprocess
import numpy as np
from scipy.signal import butter, lfilter

R = 44100; rng = np.random.default_rng(3); OUT = os.path.join(os.path.dirname(__file__), "../src/ui/sound/se")
T = lambda s: np.arange(int(s * R)) / R
env = lambda t, a, d: np.minimum(1, t / a) * np.exp(-t / d)
bp = lambda x, lo, hi: lfilter(*butter(2, [lo / (R / 2), hi / (R / 2)], "band"), x)
lp = lambda x, f: lfilter(*butter(2, f / (R / 2)), x)
hp = lambda x, f: lfilter(*butter(2, f / (R / 2), "high"), x)
noise = lambda s: rng.standard_normal(int(s * R))

def mix(*p):
    y = np.zeros(int(max(o + len(x) / R for o, x in p) * R) + 1)
    for o, x in p: i = int(o * R); x = x[:len(y) - i]; y[i:i + len(x)] += x
    return y
def tone(f, s, d, h=((1, 1),), a=.002):
    t = T(s); return sum(g * np.sin(2 * np.pi * f * k * t) * np.exp(-t / (d / (k ** .6))) for k, g in h) * np.minimum(1, t / a)

wood = lambda f, g=1: g * (tone(f, .12, .022, ((1, 1), (2.71, .45), (5.1, .2))) + bp(noise(.12), f * 1.5, f * 4) * env(T(.12), .0005, .006) * .5)
bell = lambda f, s=.9, d=.35: tone(f, s, d, ((1, 1), (2.0, .35), (2.76, .3), (5.4, .14)))
coin = lambda f: tone(f, .35, .09, ((1, 1), (1.51, .7), (2.63, .45), (4.1, .25))) + hp(noise(.35), 5000) * env(T(.35), .0005, .01) * .4
paper = lambda s, g=1: g * bp(noise(s), 1800, 7000) * np.sin(np.pi * T(s) / s) ** 2
G, A, c, d, e, g = 783.99, 880, 1046.5, 1174.66, 1318.5, 1568; C, E = 523.25, 659.26

SE = {  # 名前：（音、大きさ）
    "osu": (wood(900), .30),                                                              # 押す
    "kimeru": (mix((0, wood(620)), (.07, wood(930))), .50),                               # 決定
    "modoru": (mix((0, wood(930)), (.06, wood(620))), .40),                               # 戻る
    "mekuru": (mix((0, paper(.13, 1.2)), (.075, wood(760, .5))), .30),                    # 欄や画面を切り替える
    "shirushi": (mix((0, wood(240, 1.4)), (0, paper(.09, 1.6))), .50),                    # 印を付ける
    "kau": (mix((0, paper(.16, 1.8)), (.15, wood(430)), (.2, coin(2300) * .35)), .55),    # 買う・建てる
    "dame": (mix((0, wood(230)), (.11, wood(210))), .45),                                 # できない
    "ok": (mix((0, wood(620)), (.06, bell(c, .7, .22) * .6)), .45),                       # 準備OK（自分・ほかの人）
    "zenin": (mix((0, bell(G) * .7), (.13, bell(c) * .8), (.26, bell(e, 1.1) * .7)), .65),# 全員OK
    "nokori": (mix((0, wood(1150)), (.13, wood(1150))), .42),                             # 残り10秒
    "byo": (wood(1150), .32),                                                             # 残り5秒から1秒ごと
    "seri": (mix((0, wood(520)), (.05, wood(780, .6))), .42),                             # 競りの値が上がる
    "rakusatsu": (mix((0, wood(300, 1.3)), (.16, wood(300, 1.3)), (.34, wood(260, 1.8)), (.36, coin(2100) * .25)), .65),  # 落札
    "atari": (mix(*[(i * .11, bell(f, 1.2) * .6) for i, f in enumerate((C, E, G, c, e, g))], *[(.55 + i * .06, coin(1900 + 170 * i) * .35) for i in range(7)]), .75),  # 的中
    "kachi": (mix((0, wood(300, 1.2)), (.12, wood(300, 1.2)), *[(.26 + o, bell(f, 1.3, .45) * v) for o, f, v in ((0, G, .7), (.13, c, .7), (.26, g, .8), (.26, e, .5))]), .70),  # 愛馬が勝った
    "imyo": (mix((0, paper(.2, 1.4)), (.16, bell(A, 1, .4) * .6), (.3, bell(e, 1.2, .5) * .6)), .55),  # 異名・特性を手に入れた
}

def room(x):
    y = np.concatenate([x, np.zeros(int(.35 * R))])
    for s, v in ((.023, .14), (.037, .11), (.061, .08), (.097, .05)): k = int(s * R); z = np.zeros_like(y); z[k:] = y[:-k]; y = y + lp(z, 4200) * v
    return y

os.makedirs(OUT, exist_ok=True)
for name, (x, loud) in SE.items():
    x = room(np.asarray(x, float)); x = x / np.abs(x).max() * loud
    end = np.nonzero(np.abs(x) > loud * .002)[0][-1] + 1; x = x[:end]; f = min(end, int(.02 * R)); x[-f:] *= np.linspace(1, 0, f)
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "s16le", "-ar", str(R), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "80k", "-map_metadata", "-1", f"{OUT}/{name}.mp3"], input=(x * 32000).astype("<i2").tobytes(), check=True)
    print(name, f"{end / R:.2f}秒", os.path.getsize(f"{OUT}/{name}.mp3"))
