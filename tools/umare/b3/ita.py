# 背景の絵（マットペイント）：画面の座標で描き、遠くの板に貼る。u,v は 0〜1（v は上が0）。板は -.1〜1.1
import numpy as np, cv2
PW,PH=2916,1347
U,V=np.meshgrid(np.linspace(-.1,1.1,PW,dtype=np.float32),np.linspace(-.1,1.1,PH,dtype=np.float32)); AS=780/1688
SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def fbm(f,o=6,seed=0,sx=1.,g=.5):
    r=np.random.default_rng(seed); s=np.zeros((PH,PW),np.float32); a=1.;t=0
    for i in range(o): gw=max(3,int(f*sx*2**i)+2); gh=max(3,int(f*AS*2**i)+2); s+=a*cv2.resize(r.random((gh,gw)).astype(np.float32),(PW,PH),interpolation=cv2.INTER_CUBIC); t+=a; a*=g
    return s/t
def grad(st): h=[a for a,_ in st]; return np.stack([np.interp(V[:,0],h,[c[i] for _,c in st]) for i in range(3)],-1).astype(np.float32)[:,None]*np.ones((1,PW,1),np.float32)
px=lambda u:(np.asarray(u)+.1)/1.2*PW
py=lambda v:(np.asarray(v)+.1)/1.2*PH
def ten(im,x,y,c,s):
    """点をまとめて置いてからぼかす"""
    t=np.zeros_like(im); x=np.asarray(x);y=np.asarray(y); c=np.asarray(c,np.float32); k=(x>=0)&(x<PW-1)&(y>=0)&(y<PH-1); x,y,c=x[k],y[k],c[k]; i,j=x.astype(int),y.astype(int); fx,fy=(x-i)[:,None],(y-j)[:,None]
    for a,b,w in((0,0,(1-fx)*(1-fy)),(1,0,fx*(1-fy)),(0,1,(1-fx)*fy),(1,1,fx*fy)): np.add.at(t,(j+b,i+a),c*w)
    im+=cv2.GaussianBlur(t,(0,0),s)*(2*np.pi*s*s) if s else t; return im
def hoshi(im,n,mask,seed=1,k=1.,top=9,vh=1.1):
    """細かい星から明るい星まで。明るい星には細い光の筋"""
    r=np.random.default_rng(seed); C=np.array([(.62,.76,1.3),(.9,.95,1.15),(1.2,1.0,.78),(1.3,.82,.55)],np.float32); m=mask/mask.max()
    def toru(n): x,y=r.uniform(0,PW-1,n*7),r.uniform(0,PH-1,n*7); g=(r.random(n*7)<m[y.astype(int),x.astype(int)])&(y<py(vh)); return x[g][:n],y[g][:n]
    for N_,s,a,b in((n,.62,.05,.55),(n//6,.85,.3,1.3),(n//40,1.25,1.,3.2)): x,y=toru(N_); q=len(x); ten(im,x,y,C[r.choice(4,q,p=(.35,.4,.17,.08))]*(a+(b-a)*r.random(q)**3)[:,None]*k,s)
    x,y=toru(top)
    for a,b in zip(x,y): kirari(im,a,b,C[r.choice(3)],r.uniform(.25,.8)*k,r.uniform(9,18),1.6)
    return im
def kirari(im,x,y,c,k,L,s,kaku=(0,90),hw=1.1):
    R_=int(L*3); x0,y0=int(x)-R_,int(y)-R_; a0,b0,a1,b1=max(0,x0),max(0,y0),min(PW,x0+2*R_),min(PH,y0+2*R_)
    if a1<=a0 or b1<=b0: return
    X,Y=np.meshgrid(np.arange(a0,a1)-x,np.arange(b0,b1)-y); d=np.hypot(X,Y); g=5*np.exp(-(d/s)**2/2)+.55*np.exp(-d/(s*2.6))+.10*np.exp(-d/(L*.45))
    for t in kaku: t=np.radians(t); p=X*np.cos(t)+Y*np.sin(t); q=-X*np.sin(t)+Y*np.cos(t); g+=1.6*np.exp(-np.abs(p)/(L*.36))*np.exp(-(q/hw)**2/2)
    im[b0:b1,a0:a1]+=(g[...,None]*np.array(c)*k).astype(np.float32)
def ginga(im,u0,v0,th,w=.13,k=1.,seed=3):
    """天の川：帯・明るい芯・暗いすじ・赤い星雲"""
    t=np.radians(th); W1=fbm(3,4,seed)-.5; X,Y=(U-u0),(V-v0)*AS; d=X*np.sin(t)-Y*np.cos(t)+W1*.10; l=X*np.cos(t)+Y*np.sin(t); n=fbm(5,8,seed+1,g=.58); n2=fbm(9,8,seed+2,g=.62); core=np.exp(-(l/.34)**2)
    I=np.exp(-(d/w)**2)*(.18+1.15*SM(.36,.68,n))+np.exp(-(d/(w*.42))**2)*(.35+1.1*SM(.38,.66,n2))*(.45+.9*core); dust=SM(.49,.62,fbm(6,8,seed+5,g=.6)+.10*np.exp(-((d+.012)/(w*.28))**2)-.03)*np.exp(-(d/(w*.62))**2); I*=1-.86*dust; I=.50*(1-np.exp(-I*.62))+.10*np.exp(-(d/(w*1.9))**2)*n
    c=np.exp(-(d/(w*.6))**2)[...,None]; im+=I[...,None]*k*(np.array([.30,.42,.80])*(1-c)+np.array([.98,.72,.56])*c).astype(np.float32); r=np.random.default_rng(seed)
    for _ in range(9): q=r.normal()*.42; e=r.normal()*w*.35; a=u0+q*np.cos(t)+e*np.sin(t); b=v0+(q*np.sin(t)-e*np.cos(t))/AS; s=r.uniform(.008,.022); g=np.exp(-(((U-a)**2+((V-b)*AS)**2)/s**2))*SM(.35,.7,n2); im+=(g[...,None]*np.array([.9,.16,.34])*.55*k).astype(np.float32)
    return im,np.exp(-(d/(w*1.15))**2)*(1-.7*dust)
KEM=SM(.36,.72,fbm(4,7,77,g=.58))
def hanabi2(im,u,v,R_,c,c2=None,kind='kiku',seed=1,k=1.,n=150):
    """花火。kiku=尾を引いて先で色が変わる botan=点の玉 yanagi=金の柳 senrin=小花の群れ"""
    r=np.random.default_rng(seed); W=PW/1.2; cx,cy=px(u),py(v); R_=R_*W
    if kind=='senrin':
        for i in range(n): a=r.uniform(0,6.28); q=R_*np.sqrt(r.random()); hanabi2(im,(cx+q*np.cos(a))/PW*1.2-.1,(cy+q*np.sin(a))/PH*1.2-.1,r.uniform(.012,.020),[c,c2 or c,(1,.9,.7)][i%3],None,'botan',seed*100+i,k*.8,34)
        return im
    d=r.normal(size=(n,3)); d/=np.linalg.norm(d,axis=1)[:,None]; sp=r.uniform(.93,1.04,n)*R_; m=90; y_=kind=='yanagi'; t=np.linspace(.06 if y_ else .22,1,m); e=1-(1-t)**2.1; X=cx+d[:,:1]*sp[:,None]*e; Y=cy+d[:,1:2]*sp[:,None]*e+R_*(.62 if y_ else .07)*t**2.4; c=np.array(c,np.float32); c2=np.array(c2 if c2 is not None else c,np.float32)
    if kind!='botan':
        w=(.16+.84*t**1.6) if not y_ else (.35+.65*np.sin(t*np.pi*.85))*(.55+.9*r.random((n,m))); mix=SM(.58,.80,t)[None,:,None]; C=(c*(1-mix)+c2*mix)*np.broadcast_to(w,(n,m))[...,None]*(.6+.4*r.random((n,1,1)))
        ten(im,X.ravel(),Y.ravel(),(C*k*.85*R_/300).reshape(-1,3),1.05 if not y_ else .9)
    if not y_: ten(im,X[:,-1],Y[:,-1],np.tile((c2*.6+.4)*k*3.4,(n,1)),2.4 if kind!='botan' else 2.2); ten(im,X[:,-1],Y[:,-1],np.full((n,3),4.*k),1.2)
    if kind=='botan' and R_>60: ten(im,X[:,-9],Y[:,-9],np.tile(c*k*.5,(n,1)),2.)
    f0=np.exp(-(((U-u)*W)**2+((V-v)*AS*W)**2)/(R_*.30)**2); im+=(f0[...,None]*(c*.5+.5)*.16*k).astype(np.float32)
    g=np.exp(-(((U*W-(u*W))**2+((V*AS-v*AS)*W)**2)/(R_*1.5)**2)); im+=((g*(.35+1.3*KEM))[...,None]*c*.13*k).astype(np.float32); return im
def machi(im,vh,seed=1,h=70.,foc=1.05,n=9000):
    """丘から見下ろす町：通りにそって並ぶ灯りを、ぼけた玉で描く。vh=地平線の高さ"""
    r=np.random.default_rng(seed); P=[];C=[];S=[]; col=np.array([(1,.52,.18),(1,.66,.32),(1,.80,.55),(.80,.90,1.15),(1,.34,.16),(.45,1,.75)])
    def oku(x,z,c,s): P.append(np.c_[x,z]); C.append(c); S.append(s)
    z=150*np.exp(r.random(n)*3.1); gx=60; x=r.normal(0,1,n)*(260+.42*z)-60; st=r.random(n)<.62; x=np.where(st,np.round(x/gx)*gx+r.normal(size=n)*(3+2500/z),x); z=z*(1+r.normal(size=n)*.03); z=np.where(~st&(r.random(n)<.6),np.round(z/80)*80,z); keep=(np.sin(x*.0052+z*.0021)+np.sin(x*.0021-z*.0043)+r.normal(size=n)*.5)>-.75; x,z=x[keep],z[keep]; q=len(x); oku(x,z,col[r.choice(6,q,p=(.36,.33,.20,.11,0,0))]*(.25+1.0*r.random(q)**2.5)[:,None],r.uniform(.75,1.15,q))
    for a,b,c in((-190,160,0),(330,120,1)):  # 大通り
        t=np.linspace(0,1,170); z=160+3000*t**1.9; x=a+(b-a)*t+22*np.sin(t*3+a); oku(x+r.normal(size=170)*2,z,np.tile(col[c]*.8,(170,1)),np.full(170,1.1)); oku(x+16,z,np.tile(col[c]*.5,(170,1)),np.full(170,1.))
    P=np.concatenate(P);C=np.concatenate(C);S=np.concatenate(S); th=.10; x=P[:,0]*np.cos(th)-P[:,1]*np.sin(th)*.2; u=.5+foc*x/P[:,1]; v=vh+foc*(h/P[:,1])/AS; W=PW/1.2; o=np.argsort(-P[:,1])
    for R0,lo,hi_ in((2.6,1500,1e9),(4.2,900,1500),(7.5,560,900),(13,350,560),(21,230,350),(30,0,230)):  # 近いほど大きくぼける
        k=(P[:,1]>=lo)&(P[:,1]<hi_); t=np.zeros_like(im); ten(t,px(u[k]),py(v[k]),C[k]*S[k][:,None],0); s=int(R0*2)*2+5; yy,xx=np.mgrid[:s,:s]-s//2; d=np.hypot(xx,yy); K=(SM(R0+1.,R0-.6,d) if 0 else np.clip(R0+.6-d,0,1)*(.72+.5*(d/R0)**4)).astype(np.float32); im+=cv2.filter2D(t,-1,K)*{2.6:1.1,4.2:.62,7.5:.36,13:.20,21:.135,30:.10}[R0]
    g=np.exp(-((V-vh-.05)/.13)**2)*np.exp(-((U-.45)/.55)**2)*(.6+.8*fbm(3,5,4,sx=.6)); im+=(g[...,None]*np.array([1,.46,.17])*.26).astype(np.float32); return im
def kumo2(im,v0,v1,c,c2,cov=.5,seed=1,f=3,sx=.55,k=1.):
    """横に流れる雲。c=明るい面 c2=かげ"""
    n=fbm(f,8,seed,sx,.55); n2=fbm(f,8,seed,sx,.55); a=SM(cov,cov+.22,n)*SM(v0-.12,v0+.05,V)*SM(v1+.10,v1-.05,V)*k; s=np.roll(n,14,0)-n; l=np.clip(.45+s*7,0,1)[...,None]; im[:]=im*(1-a[...,None]*.9)+a[...,None]*(np.array(c)*l+np.array(c2)*(1-l)).astype(np.float32); return im
