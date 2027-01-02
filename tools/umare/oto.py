# 若駒の演出の曲3つを合成する：python3 tools/umare/oto.py → public/umare/oto-1〜3.mp3
# 4.4秒（config.ts の nisshi.ba の合計）で絵が開くので、そこから広がるように作る
import numpy as np, subprocess, os
SR, A, L = 44100, 4.4, 17.0
N = int(SR * L); t = np.arange(N) / SR; rg = np.random.default_rng(3)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
class Kyoku:
    def __init__(s): s.b = np.zeros((2, N))
    def oku(s, x, at, pan=0., g=1.):
        i = int(at * SR); n = min(len(x), N - i)
        if n > 0: s.b[0, i:i+n] += x[:n] * g * np.cos((pan + 1) * np.pi / 4); s.b[1, i:i+n] += x[:n] * g * np.sin((pan + 1) * np.pi / 4)
def piano(m, d=4., v=1.):
    n = int(SR * d); u = np.arange(n) / SR; f = hz(m); x = np.zeros(n)
    for k in range(1, 9):
        fk = f * k * np.sqrt(1 + .0004 * k * k)
        if fk < 15000: x += np.sin(2 * np.pi * fk * u + k) * np.exp(-u * (.7 + .55 * k) * (f / 260) ** .5) * v ** (.25 * k) / k ** 1.5
    x *= np.minimum(1, u / .004) * np.minimum(1, (d - u) / .2); return x * v * .3
def gen(m, d, a, r, v=1., hikari=6, yure=.004):   # 弦：少しずつずれた音を重ねる
    n = int(SR * d); u = np.arange(n) / SR; x = np.zeros((2, n))
    for c in range(2):
        for q in range(4):
            vib = np.cumsum(1 + yure * np.sin(2 * np.pi * (4.7 + .3 * q) * u + q * 2 + c) + (q - 1.5) * .0022) / SR; ph = rg.random() * 6
            for k in range(1, hikari + 1): x[c] += np.sin(2 * np.pi * hz(m) * k * vib + ph * k) / k ** 1.45
    e = np.minimum(1, u / a) ** 1.5 * np.clip((d - u) / r, 0, 1) ** 1.3; return x * e * v * .05
def oku2(K, x, at):
    i = int(at * SR); n = min(x.shape[1], N - i); K.b[:, i:i+n] += x[:, :n]
def suzu(m, d=3., v=1.):
    n = int(SR * d); u = np.arange(n) / SR; f = hz(m)
    return sum(np.sin(2 * np.pi * f * r * u) * np.exp(-u * q) * g for r, q, g in ((1, 1.6, 1), (2.76, 3.4, .35), (5.4, 6, .16))) * v * .12 * np.minimum(1, u / .002)
def taiko(f=58, d=2.4, v=1.):
    n = int(SR * d); u = np.arange(n) / SR; ph = np.cumsum(f * (1 + .9 * np.exp(-u * 26))) / SR * 2 * np.pi
    no = np.convolve(rg.standard_normal(n), np.ones(40) / 40, "same") * np.exp(-u * 22); return (np.sin(ph) * np.exp(-u * 2.6) + no * .9) * v * .7
def hibiki(x, sec=2.6, mix=.3):
    n = int(SR * sec); u = np.arange(n) / SR; o = np.zeros_like(x); F = N + n
    for c in range(2):
        ir = rg.standard_normal(n) * np.exp(-u * 6.9 / sec * 1.1); ir = np.convolve(ir, np.ones(6) / 6, "same"); ir /= np.sqrt((ir ** 2).sum()); o[c] = np.fft.irfft(np.fft.rfft(x[c], F) * np.fft.rfft(ir, F), F)[:N]
    return x * (1 - mix * .4) + o * mix
def dasu(K, no, mix=.32):
    x = hibiki(K.b, mix=mix); x *= np.clip((L - t) / 3.6, 0, 1) ** 1.4; x = np.tanh(x / np.abs(x).max() * 1.25) / np.tanh(1.25) * .84
    p = f"/tmp/oto-{no}.wav"; import wave
    with wave.open(p, "wb") as w: w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x.T * 32767).astype("<i2").tobytes())
    here = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../public/umare", f"oto-{no}.mp3"); subprocess.run(["ffmpeg", "-y", "-v", "error", "-i", p, "-b:a", "96k", here], check=True)
    r = lambda a, b: np.sqrt((x[:, int(a*SR):int(b*SR)] ** 2).mean()); print(no, "静か", round(r(1, 4), 3), "開く", round(r(A, A + 2), 3), "後", round(r(9, 11), 3), os.path.getsize(here) // 1024, "KB")
def wa(K, ms, at, d, a=.9, r=2.2, v=1., h=6):
    for m in ms: oku2(K, gen(m, d, a, r, v, h), at)
# 1 静か（ニ長調）：ピアノの点と、開いてからの弦と鈴
K = Kyoku(); wa(K, (50, 57), 0, 5, 1.6, 1.2, .55, 3)
for m, at in ((78, .2), (81, .95), (76, 1.7), (74, 2.45), (69, 3.2), (73, 3.8)): K.oku(piano(m, 4, .5), at, (m - 75) / 20)
for i, (ba, c) in enumerate((((38, 50), (57, 62, 66, 73)), ((43, 50), (59, 62, 66, 71)), ((40, 52), (59, 62, 67, 71)), ((38, 50), (57, 62, 66, 74)))):
    at = A + i * 2.9; wa(K, ba, at, 4, .25, 1.3, .9, 4); wa(K, c, at, 4, .5, 1.4, .8)
    for j, m in enumerate(c + (c[1] + 12,)): K.oku(piano(m + 12 if j > 1 else m, 4.5, .62), at + j * .36, (j - 2) * .2)
for m, at in ((86, A), (93, A + .18), (90, A + .36), (86, A + 2.9), (91, A + 5.8), (93, A + 8.7)): K.oku(suzu(m, 3, .5), at, .4)
dasu(K, 1, .42)
# 2 力強い（ニ短調→変ロ→ハ→ニ長調）：低い弦がせり上がり、太鼓で開く
K = Kyoku(); wa(K, (38, 45), 0, 5, 2.6, .7, .9, 8); wa(K, (62,), 1.2, 3.6, 2.6, .5, .6, 8); wa(K, (65, 69), 2.4, 2.4, 1.9, .4, .6, 8)
for at, v in ((.1, .35), (1.3, .35), (2.5, .5), (3.1, .4), (3.7, .6), (4.0, .5), (4.2, .6)): K.oku(taiko(52, 1.6, v), at)
for i, (ba, c, me) in enumerate((((26, 38, 45), (62, 65, 69, 74), 81), ((34, 46), (62, 65, 70, 77), 82), ((36, 43), (64, 67, 72, 76), 79), ((26, 38, 45), (62, 66, 69, 74), 86))):
    at = A + i * 2.5; d = 3.2 if i < 3 else 5.2; K.oku(taiko(46, 2.6, 1.1 if i in (0, 3) else .7), at); K.oku(taiko(60, 1.4, .4), at + 1.25); K.oku(taiko(60, 1.2, .35), at + 1.88)
    wa(K, ba, at, d, .07, .9, 1.25, 9); wa(K, c, at, d, .12, 1, 1., 9); wa(K, (me,), at, d, .2, 1, .9, 7); wa(K, (me - 12,), at, d, .2, 1, .7, 7)
dasu(K, 2, .34)
# 3 あたたかい（ト長調）：ゆれるピアノと、歌う弦
K = Kyoku()
for i, m in enumerate((55, 62, 67, 71, 74, 71, 67, 62)): K.oku(piano(m, 3.5, .5), .1 + i * .52, (m - 66) / 24)
wa(K, (43, 55), 1, 3.8, 1.6, .8, .5, 3)
UTA = ((74, 0, 1.6), (79, 1.25, 2.2), (78, 2.8, 1), (76, 3.4, 2), (74, 5.0, 1.4), (76, 6.2, 1), (79, 6.8, 2), (83, 8.2, 1.6), (79, 9.3, 3.2))
for m, at, d in UTA: wa(K, (m,), A + at, d + .5, .18, .6, 1.25, 6); wa(K, (m - 12,), A + at, d + .5, .25, .6, .5, 5)
for i, r in enumerate(((43, 59, 62, 67), (48, 60, 64, 67), (50, 60, 62, 66), (43, 59, 62, 67))):
    at = A + i * 2.5; wa(K, r, at, 3.4, .3, 1.1, .62, 4)
    for j, k in enumerate((0, 1, 2, 3, 2, 1)): K.oku(piano(r[k] + (12 if k and j > 2 else 0), 3, .58), at + j * .416, (k - 1.5) * .25)
dasu(K, 3, .34)
