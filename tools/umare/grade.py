import numpy as np
from PIL import Image,ImageFilter
rng=np.random.default_rng(7)
L=lambda n:np.asarray(Image.open(n+'.png').convert('RGB')).astype(float)/255
def sv(a,n): Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).save(n+'.png')
H,W=780,1688; Y,X=np.mgrid[0:H,0:W]
def skymask(a,h,lo,hi):
    l=a.mean(2); m=np.clip((l-lo)/(hi-lo),0,1); m*=np.clip((h-Y)/60,0,1); return np.asarray(Image.fromarray((m*255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2))).astype(float)[...,None]/255
def stars(n,big=30):
    s=np.zeros((H,W)); 
    for i in range(n):
        x,y=rng.integers(2,W-3),int(rng.random()**1.4*H*.8)+2; v=rng.random()**3*.9+.12; s[y:y+2,x:x+2]=np.maximum(s[y:y+2,x:x+2],v)
        if i<big: s+= .5*np.exp(-((X-x)**2+(Y-y)**2)/9.)
    return s[...,None]
def grad(c0,c1,c2,y0,y1):
    t=np.clip((Y-y0)/(y1-y0),0,1)[...,None]; c=[np.array(q)/255. for q in(c0,c1,c2)]; return np.where(t<.5,c[0]+(c[1]-c[0])*t*2,c[1]+(c[2]-c[1])*(t*2-1))
S=stars(900)
# 夜
a=L('v_yoru'); m=skymask(a,640,.30,.44); band=np.exp(-((Y-(120+.28*X))/110.)**2)[...,None]*np.array([.10,.12,.24])*(.6+.4*rng.random((H,W,1)))
sky=grad((5,8,26),(14,26,66),(46,70,122),0,600)+S+band; g=a*np.array([.34,.42,.70])*.75; yoru=g*(1-m)+sky*m; sv(yoru,'g_yoru')
def meteor(img,x,y,l,ang,col,w=3.2,mask=None):
    c,s=np.cos(ang),np.sin(ang); dx,dy=X-x,Y-y; u=-(dx*c+dy*s); v=-dx*s+dy*c; t=np.clip(1-u/l,0,1)*(u>-6); k=np.exp(-(v/(w*(.25+.75*t)))**2)*t**1.6+.5*np.exp(-(v/(w*5*t+.5))**2)*t**2.2; hd=np.exp(-(dx**2+dy**2)/(w*w*14))
    o=(k[...,None]*(np.array(col)*.55+.45*t[...,None]**4)+hd[...,None]*(np.array(col)*.5+.5)); return img+o*(1 if mask is None else mask)
KIN=(1.,.80,.36); GIN=(.80,.90,1.)
for n,cols in(('kin',[KIN]),('gin',[GIN]),('niji',[(1,.35,.35),(1,.75,.3),(.5,1,.45),(.4,.75,1),(.8,.5,1)])):
    b=yoru.copy(); P=[(640,330,620,3.6),(330,190,300,1.8),(1000,150,330,1.7),(1320,250,360,2.),(170,360,220,1.4),(1500,110,240,1.4),(820,90,200,1.2)]
    P=P[:3] if n=='gin' else P
    if n=='niji': P=[(640+d*16,330+d*-22,640,3) for d in range(-2,3)]+P[1:]
    for i,(x,y,l,w) in enumerate(P): b=meteor(b,x,y,l,2.55,cols[i%len(cols)],w,m)
    gl=np.exp(-(((X-1030)/420.)**2+((Y-640)/170.)**2))[...,None]*np.array(cols[0] if n!='niji' else (.9,.8,1))*.20; sv(b+gl*(.25+a),'g_hoshi_'+n)
sv(meteor(yoru.copy(),900,190,420,2.55,KIN,3,m),'g_hoshi1')
# 夜明け
a=L('v_asa0'); m=skymask(a,420,.34,.5); sky=grad((9,14,40),(30,42,92),(120,96,130),0,430)+S*.6; sv((a*np.array([.42,.46,.72])*.8)*(1-m)+sky*m,'g_asa0')
a=L('v_asa'); m=skymask(a,430,.5,.68); sx,sy=172,170
R=np.hypot(X-sx,(Y-sy)); th=np.arctan2(Y-sy,X-sx); ray=(np.clip(np.sin(th*17+1)+.6*np.sin(th*31),0,2)*np.exp(-R/620.))[...,None]
def asa(cs,sun,rc,n,arc=False):
    sky=grad(*cs,0,430)+np.exp(-(R/95.)**1.3)[...,None]*np.array(sun)*.95+np.exp(-R/430.)[...,None]*np.array(sun)*.26
    if arc:
        r=np.hypot(X-900,(Y-760)*1.0); 
        for i,c in enumerate([(1,.2,.2),(1,.55,.15),(1,.95,.25),(.3,.95,.35),(.3,.65,1),(.45,.35,1),(.8,.35,1)]): sky=sky+np.exp(-((r-(640-i*9))/8.)**2)[...,None]*np.array(c)*.17
    f=a*np.array(rc); b=f*(1-m)+np.clip(sky,0,1.1)*m; b=b+ray*np.array(sun)*.075; sv(b,n)
asa(((58,60,110),(226,132,70),(255,214,130)),(1,.86,.58),(1.12,.92,.66),'g_asa_kin'); asa(((70,92,130),(150,172,196),(226,232,236)),(.9,.95,1),(.86,.94,1.06),'g_asa_gin'); asa(((66,70,140),(236,140,120),(255,222,160)),(1,.85,.62),(1.10,.95,.80),'g_asa_niji',True)
