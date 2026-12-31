import os,sys
src=open('grade2.py').read(); exec(src.split("# 一芸：色つき")[0]); i=src.index("# 稲妻"); j=src.index("rai('h_rai'"); exec(src[i:j])
O='/home/claude/w/v6/public/umare/'; W2=(1266,585)
def out(a,n,s=W2,q=80):
    im=a if isinstance(a,Image.Image) else Image.fromarray((np.clip(a,0,1)*255).astype('uint8')); im.convert('RGB').resize(s,Image.LANCZOS).save(O+n+'.webp',quality=q,method=6)
R=lambda n:np.asarray(Image.open(f'raw/{n}.png').convert('RGB')).astype(float)/255; V=np.array
def age(a): b=np.roll(a,-92,0); t=np.linspace(1,.25,92)[:,None,None]; b[-92:]=a[-1:]*t*.8; return b
KOKO=sys.argv[1] if len(sys.argv)>1 else 'all'
if KOKO in('all','yoru'):
    g=lambda n:np.asarray(Image.open(n+'.png')).astype(float)/255
    out(g('g_asa0'),'asa-0'); [out(g('g_asa_'+k),f'asa-{i+1}') for i,k in enumerate(('gin','kin','niji'))]; out(age(yo),'yoru'); out(g('h_yuu'),'yuhi')
    def rai2(n,k):
        rai('t_rai',(.72,.70,1),k) if k else None
        return g('t_rai')
    rng=np.random.default_rng(41); 
    a=a0*V([.42,.44,.62])*.95; cl=GF(rng.random((H//8+1,W//8+1)),(5,14)); cl=(cl-cl.min())/(cl.max()-cl.min()); cl=zoom(cl,8,order=1)[:H,:W][...,None]
    for k in range(4):
        s=np.zeros((H,W))
        if k: s=bolt(s,560,-10,420,560,5,3)
        if k>1: s=bolt(s,330,-10,170,520,4,8)
        if k>2: s=bolt(s,1120,-10,1320,430,4,12)
        q=GF(s,3)*1.2+GF(s,14)*2.2+GF(s,60)*5+GF(s,160)*7; col=V((.72,.70,1) if k<2 else (.95,.86,.72) if k==2 else (.82,.72,1)); sky=grad((14,13,30),(34,34,62),(66,70,100),0,600)*(.45+.95*cl)+q[...,None]*col*.75+s[...,None]
        out(age(a*(1-M)*(1+GF(s,160)[...,None]*9)+sky*M),f'rai-{k}')
    r=np.hypot(X-520,Y-262); d=GF((r<116).astype(float),1.4)[...,None]; tx=zoom(GF(rng.random((H//6+1,W//6+1)),(3,3)),6,order=1)[:H,:W]; tx=((tx-tx.mean())/tx.std())[...,None]; rim=np.exp(-(((X-1080)/420.)**2+((Y-560)/150.)**2))[...,None]
    for k,c in enumerate(((.80,.88,1),(1,.88,.56),(1,.97,.90))):
        c=V(c); hl=(np.exp(-np.clip(r-114,0,None)/110.)*.42)[...,None]*c
        if k==2:
            for i,q in enumerate([(1,.35,.35),(1,.7,.3),(1,.95,.4),(.4,1,.5),(.4,.7,1),(.75,.5,1)]): hl=hl+np.exp(-((r-(215-i*11))/9.)**2)[...,None]*V(q)*.34
        out(age(yo*.92*(1-d*M)+d*(.84+.05*tx)*c*M+hl*M*(1-d)+a0*rim*c*.35),f'tsuki-{k+1}')
    # 日誌の小さな絵
    b=yo.copy(); 
    for x,y,l,w in [(560,360,760,7),(330,190,300,4),(1080,140,320,4)]: b=meteor(b,x,y,l,2.55,(.75,.88,1),w,M)
    out(age(b),'hoshi',(366,169)); out(age(np.asarray(Image.open('h_kan.png')).astype(float)/255),'kanmuri',(366,169))
if KOKO!='yoru':
    TON={'sakura':([1.10,1.0,1.02],[.05,.02,.04]),'soba':([1.10,1.06,1.0],0),'genki':([1.10,1.06,1.0],0),'ottori':([1.20,1.01,.85],0),'yowai':([.92,.97,1.04],.01),'aki':([1.12,1.05,.96],0),'haru':([1.10,1.06,1.0],0),'sento':([1.12,1.02,.90],0),'kogarashi':([1.14,1.04,.89],0),'ame':([.64,.71,.82],0),'natsu':([1.10,1.04,.95],0),'yuki':([.96,1.0,1.07],0),'nakama':([1.13,1.06,.97],0),'ushiro':([1.13,1.06,.97],0),'osoi':([1.07,1.02,.97],0),'fuyu':([.98,1.01,1.05],0)}
    for f in sorted(os.listdir('raw')):
        n=f[:-4]; k=n.split('-')[0]
        if os.path.exists(O+n+'.webp') or os.path.getsize('raw/'+f)<1000: continue
        try: a=R(n)
        except Exception: continue
        m,p=TON[k]; a=a*V(m)+(V(p) if p else 0)
        if k=='kogarashi':
            A=a; w=np.zeros_like(A)
            for z in range(24): w+=np.roll(A,(z-12)*4,1)
            e=np.clip((np.hypot((X-1090)/620.,(Y-420)/330.)-.72)/.35,0,1)[...,None]; a=A*(1-e)+w/24*e
        out(a,n)
