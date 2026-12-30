# 馬あり h1・馬なし h0 の2枚から、背景だけぼかした帯の絵を作る： hero.py h1.jpg h0.jpg out.jpg
import sys
from PIL import Image,ImageFilter,ImageChops
import numpy as np
from scipy import ndimage as nd
a,b=[Image.open(p).convert('RGB') for p in sys.argv[1:3]]
d=np.asarray(ImageChops.difference(a,b)).astype(float).max(2)
m=nd.binary_closing(d>12,iterations=2);l,n=nd.label(nd.binary_opening(m,iterations=2));q=nd.sum(m,l,range(1,n+1));m=l==(1+int(np.argmax(q)));f=nd.binary_fill_holes(m);m=np.where(np.arange(780)[:,None]<405,f,m)
al=np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(1.1))).astype(float)[...,None]/255
B=np.asarray(b).copy();B[425:480,1040:1100]=B[425:480,960:1020]
bg=np.asarray(Image.fromarray(B).filter(ImageFilter.GaussianBlur(4.5))).astype(float)*np.array([.86,.76,.66])
x=np.linspace(0,1,1688)[None,:,None];bg*=.72+.42*np.exp(-((x-.52)**2)/.05)
A=np.clip((np.asarray(a).astype(float)*np.array([1.14,1.07,1.0])*float(sys.argv[4])-128)*1.08+132,0,255)
Image.fromarray(np.clip(bg*(1-al)+A*al,0,255).astype('uint8')).crop((0,120,1688,560)).save(sys.argv[3],quality=86,optimize=True,progressive=True)
