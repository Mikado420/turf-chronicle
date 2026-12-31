exec(open('grade.py').read().split("asa(((58,60,110)")[0])
from PIL import ImageDraw
from scipy.ndimage import gaussian_filter as GF, zoom
yo=np.asarray(Image.open('g_yoru.png')).astype(float)/255; a0=L('v_yoru'); M=skymask(a0,640,.30,.44)
# 一芸：色つきの流れ星
AB={'speed':(1,.82,.2),'stamina':(.3,1,.55),'burst':(.35,.7,1),'guts':(1,.5,.25),'power':(.75,.45,1)}
for k,c in AB.items():
    b=yo.copy()
    for x,y,l,w in [(560,360,760,4.6),(330,190,260,1.6),(1080,140,280,1.6)]: b=meteor(b,x,y,l,2.55,c,w,M)
    sv(b+np.exp(-(((X-1030)/420.)**2+((Y-640)/170.)**2))[...,None]*np.array(c)*.12,'h_hoshi_'+k)
# 稲妻
def bolt(img,x0,y0,x1,y1,w,seed):
    r=np.random.default_rng(seed); pt=[(x0,y0),(x1,y1)]
    for d in range(7):
        q=[pt[0]]
        for p,n in zip(pt,pt[1:]): l=np.hypot(n[0]-p[0],n[1]-p[1]); q+= [((p[0]+n[0])/2+r.normal()*l*.13,(p[1]+n[1])/2+r.normal()*l*.05),n]
        pt=q
    im=Image.new('F',(W,H),0); d=ImageDraw.Draw(im); d.line(pt,fill=1.,width=w,joint='curve')
    if w>3:
        for k in (30,55,80): 
            p=pt[k]; q=[p]; 
            for _ in range(14): q.append((q[-1][0]+r.normal()*13+(1 if k%2 else -1)*13,q[-1][1]+r.random()*20))
            d.line(q,fill=.6,width=2)
    return img+np.asarray(im)
def rai(n,col,k):
    a=a0*np.array([.42,.44,.62])*.95; cl=GF(rng.random((H//8+1,W//8+1)),(5,14)); cl=(cl-cl.min())/(cl.max()-cl.min()); cl=zoom(cl,8,order=1)[:H,:W][...,None]
    s=np.zeros((H,W)); s=bolt(s,560,-10,420,520,5,3); 
    if k>1: s=bolt(s,330,-10,170,480,4,8)
    if k>2: s=bolt(s,150,-10,230,500,4,12)
    g=GF(s,3)*1.2+GF(s,14)*2.2+GF(s,60)*5+GF(s,160)*7
    sky=grad((14,13,30),(34,34,62),(66,70,100),0,600)*(.45+.95*cl)+g[...,None]*np.array(col)*.75+s[...,None]
    sv(a*(1-M)*(1+GF(s,160)[...,None]*9)+sky*M,n)
rai('h_rai',(.72,.70,1),2)
# 満月
def tsuki(n,col):
    r=np.hypot(X-520,Y-215); d=GF((r<120).astype(float),1.4); tx=zoom(GF(rng.random((H//6+1,W//6+1)),(3,3)),6,order=1)[:H,:W]; tx=(tx-tx.mean())/tx.std()
    b=yo*.92+ (d*(.90+.045*tx))[...,None]*np.array(col)*M*.98+ (np.exp(-np.clip(r-118,0,None)/110.)*.42)[...,None]*np.array(col)*M*(1-d[...,None]); rim=np.exp(-(((X-1080)/420.)**2+((Y-560)/150.)**2))[...,None]
    sv(b+a0*rim*np.array(col)*.35,n)
tsuki('h_tsuki',(1,.95,.78))
# 冠の星座
def kan(n,col,k):
    b=yo.copy(); im=Image.new('F',(W,H),0); d=ImageDraw.Draw(im); P=[(330,400),(300,215),(410,305),(500,150),(590,305),(700,215),(670,400)]; d.line(P+[P[0]],fill=.5,width=2); s=np.asarray(im).copy(); s=GF(s,.8)
    for x,y in P: r2=(X-x)**2+(Y-y)**2; s=s+np.exp(-r2/26.)*1.4+np.exp(-r2/420.)*.55+np.exp(-np.abs(X-x)/22.)*np.exp(-((Y-y)/1.6)**2)*.8+np.exp(-np.abs(Y-y)/22.)*np.exp(-((X-x)/1.6)**2)*.8
    if col is None: h=np.clip((X-280)/440.,0,1); C=np.stack([np.interp(h,[0,.25,.5,.75,1],q) for q in([1,1,.6,.45,.85],[.5,.85,1,.8,.6],[.5,.4,.55,1,1])],-1)
    else: C=np.array(col)
    g=GF(s,40)[...,None]
    sv(b+(s[...,None]*(C*.75+.25)+g*C*1.3)*M,n)
kan('h_kan_gin',(.85,.93,1),1); kan('h_kan',(1,.83,.42),2); kan('h_kan_niji',None,3)
# 桜吹雪
def chiru(a,n,cols,num,seed,size=(7,20),blur=.4,tail=0):
    r=np.random.default_rng(seed); im=Image.fromarray((np.clip(a,0,1)*255).astype('uint8')).convert('RGBA')
    for i in range(num):
        z=r.random()**2.2; s=size[0]+(size[1]-size[0])*z; c=cols[r.integers(len(cols))]; o=Image.new('RGBA',(int(s*3),int(s*3)),c+(0,)); d=ImageDraw.Draw(o); d.ellipse([s,s*1.15,s*2,s*1.15+s*(.35+.4*r.random())],fill=c+(int(150+105*r.random()),)); o=o.rotate(r.random()*360,resample=Image.BICUBIC,fillcolor=c+(0,))
        pass
        im.alpha_composite(o,(int(r.integers(0,W-int(s*3))),int(r.integers(0,H-int(s*3)))))
    im.convert('RGB').save(n+'.png')
a=L('v_uma'); chiru(a*np.array([1.10,1.0,1.02])+np.array([.05,.02,.04]),'h_sakura',[(255,214,226),(250,190,208),(255,235,240)],330,5)
# 1歳
a=L('w_sen'); b=a*np.array([1.10,1.0,.88])*1.05; sv(b,'h_sen')
sx,sy=150,60; R=np.hypot(X-sx,Y-sy); sun=(np.exp(-(R/110.)**1.3)*.9+np.exp(-R/650.)*.42)[...,None]
sv(a*np.array([1.22,.98,.66])*.98+sun*np.array([1,.8,.42]),'h_sen_kin'); sv(a*np.array([.92,1.0,1.10])*.98+np.array([.02,.03,.05]),'h_sen_gin')
m=skymask(a,330,.42,.55); sky=grad((92,104,170),(230,160,170),(255,222,186),0,300)
r=np.hypot(X-900,(Y-880)); 
for i,c in enumerate([(1,.2,.2),(1,.55,.15),(1,.95,.25),(.3,.95,.35),(.3,.65,1),(.45,.35,1),(.8,.35,1)]): sky=sky+np.exp(-((r-(800-i*11))/10.)**2)[...,None]*np.array(c)*.20
sv(a*np.array([1.14,.97,.86])*(1-m)+sky*m,'h_sen_niji')
a=L('w_yuu'); sv(np.clip(a-.12,0,1)*np.array([1.14,.80,.56])*1.12,'h_yuu')
a=L('w_batai'); sv((a**1.05)*np.array([1.06,1.0,.92])*1.05,'h_batai')
a=L('w_yuki'); chiru(a*np.array([.96,1.0,1.07]),'h_yuki',[(255,255,255)],420,9,(4,13)); 
b=np.asarray(Image.open('h_yuki.png')).astype(float)/255; r=GF(rng.random((H//10+1,W//10+1)),(3,6)); r=zoom((r-r.min())/(r.max()-r.min()),10,order=1)[:H,:W]; br=(np.exp(-(((X-690)/95.)**2+((Y-400)/46.)**2))*(.35+.75*r))[...,None]; sv(b*(1-br*.75)+br*.75,'h_yuki')
a=L('w_ame'); r=rng.random((H,W)); r=(r>.9985).astype(float); im=np.zeros((H,W)); 
for k in range(46): im=np.maximum(im,np.roll(np.roll(r,k,0),-int(k*.22),1)*(1-abs(k-23)/30))
sp=np.zeros((H,W)); 
for _ in range(240): 
    x=rng.normal(960,150); y=rng.normal(705,16); sp+=np.exp(-((X-x)**2+(Y-y)**2)/(2+10*rng.random()))*rng.random() if abs(x-960)<330 else 0
sv(a*np.array([.72,.80,.92])*.88+GF(im,.7)[...,None]*.24+sp[...,None]*.5,'h_ame')
a=L('w_ha')*np.array([1.10,1.0,.86])*1.04
chiru(a,'h_ha',[(232,120,36),(214,82,30),(240,176,52),(180,60,26)],190,21,(9,26)); A=np.asarray(Image.open('h_ha.png')).astype(float); w=np.zeros_like(A)
for k in range(24): w+=np.roll(A,(k-12)*4,1)
w/=24; e=np.maximum(np.clip((np.hypot((X-1090)/620.,(Y-420)/330.)-.72)/.35,0,1),0)[...,None]; Image.fromarray(np.clip(A*(1-e)+w*e,0,255).astype('uint8')).save('h_ha.png')
