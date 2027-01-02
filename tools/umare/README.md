# 若駒の演出の絵と曲

## 特別な演出28種（`public/umare/番号-場面[-毛色].webp`）

Python の Blender（`pip install bpy opencv-python-headless`）で描く。1種に3〜6分、メモリは1つに2〜3GB。

1. `b3/` を丸ごと `/home/claude/w/b3/` に置き、`h.tgz` を開く（馬の姿勢。台本の中の場所はここに決め打ち）
2. `python3 sc5.py a24 b6 …` → `f/番号-1〜3.png`（1場所だけ、2主役に寄る、3最後）と `m/`（主役の型と、毛の元の色）。`FAST=1` で小さく速い試し描き、`DO=2k` で場面2と型だけ
3. `python3 keiro.py a24 b6 …` → `w/` に webp。ほかの毛色の切り抜きもここで作る。`public/umare/` へ写す

場面の中身は `sc.py` `sc2.py`（元の形）と `sc4.py`（選ばれた別の案）、部品は `lib.py`（馬・草・木）`hai.py`（建物・花）`ita.py`（空や遠くの絵）。

## 曲

`python3 oto.py` → `public/umare/oto-1〜3.mp3`（1静か、2力強い、3あたたかい）

## ふつうの子の絵

`butai.ts` を `tools/_perf.ts` に置いて vite を5175で起動し、`toru.py 0 1` でゲームの3Dを撮り、`shiage.py hiru` で色を整える。
