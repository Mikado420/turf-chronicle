# 鹿毛で描いた主役を、型で切り抜いて別の毛色にする：python3 keiro.py 番号…。f/・m/ → w/番号-場面(-毛色).webp
# m/番号-場面-iro.png は、光を抜いた元の毛の色。光の当たり方＝絵÷元の色、に新しい毛の色を掛ける
import sys,cv2,numpy as np,os
lin=lambda x:np.where(x<=.04045,x/12.92,((x+.055)/1.055)**2.4); srg=lambda x:np.where(x<=.0031308,x*12.92,1.055*np.clip(x,0,None)**(1/2.4)-.055)
W=np.array([.2126,.7152,.0722]); SM=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# 毛色：(体の色, 黒い所（脚・たてがみ・尾）の色, 場面の色への染まり方)
IRO={1:((.021,.0118,.0078),(.007,.0058,.005),.6),2:((.175,.058,.0185),(.150,.054,.020),.42),3:((.26,.262,.27),(.085,.087,.092),.8),4:((.62,.59,.55),(.64,.61,.57),.75)}
def boke(a,m,s): m=m.astype(np.float32); b=cv2.GaussianBlur((a*(m if a.ndim==2 else m[...,None])).astype(np.float32),(0,0),s); w=np.maximum(cv2.GaussianBlur(m,(0,0),s),.03); return b/(w if a.ndim==2 else w[...,None])
# 場面ごとの明るさの直し（目で見て決めた）。(番号, 毛色): 倍率
TYOSEI={('b2',4):1.55,('b11',4):1.7,('b3',4):.68,('b18',4):.66,('b18',2):.7,('b3',1):.68,('b18',1):.68}
def kaeru(im,al,k,ir,n=''):
    x=lin(im); a0=np.maximum(ir**2.2,.006); m=al>.6; La=a0@W; Lb=np.median(La[m&(La>np.percentile(La[m],45))]); body,kuro,so=IRO[k]; L=x@W
    siro=SM(.30,.50,La)*(1-SM(.15,.35,1-a0.min(-1)/a0.max(-1)))*(k<4) # 白い模様は残す
    t=SM(Lb*.28,Lb*.75,La)[...,None]; nu=np.array(kuro)*(1-t)+np.array(body)*t; nu=nu*np.clip(La/np.where(La>Lb*.5,Lb,Lb*.18),.55,1.5)[...,None]**np.where(La>Lb*.5,.6 if k<4 else .15,.6 if k==1 else .2)[...,None]; nl=nu@W
    # まわりの明るさと色
    q=max(5,int(im.shape[1]*.03)); mawari=(cv2.dilate((al>.05).astype(np.uint8),np.ones((q,q),np.uint8))>0)&(al<.05); ra=x[mawari] if mawari.sum()>50 else x[al<.05]; rl=ra@W
    if k<3:
        iro=x/np.maximum(L,1e-5)[...,None]/(a0/La[...,None]); iro=np.where(L[...,None]>2e-4,iro,1.); iro/=np.maximum(iro@W,1e-3)[...,None]; iro=boke(np.clip(iro,.5,1.9),m,3); iro=1+(iro-1)*so
    else:
        c=ra[rl>np.percentile(rl,40)].mean(0)+1e-4; d=np.clip(np.log(c[0]/c[2]),-1.3,1.3)*.5*.55; iro=np.broadcast_to(np.array([np.exp(d),1-.12*abs(d),np.exp(-d)]),x.shape)
    E=L/La; E=np.minimum(E,boke(E,m,2.5)*(1.7 if k<3 else 1.6)+.02)
    if k>2: lo=m&(La<.24); Ew=boke(E,lo,10); E=np.where(La>.24,np.maximum(E,Ew*1.02),E*.75+Ew*.25); E=np.maximum(E,Ew*.5)
    else: E=np.minimum(E,np.percentile(E[m],97)*1.3)
    Y=nl*E
    if k==2: cap=max(1.25*np.percentile(L[m],95),.05); Y=np.where(Y>cap*.6,cap*.6+cap*.6*(1-np.exp(-(Y-cap*.6)/(cap*.6))),Y)
    if k>2:
        cap=np.clip(max(2.9*np.percentile(L[m],90),.85*np.percentile(rl,75)),.44 if np.percentile(rl,75)>.10 else .10,.56)*(1 if k==4 else .42); top=np.percentile(Y[m],92); Y=Y*np.clip(cap/max(top,1e-4),.25,3.2); Y=np.where(Y>cap,cap+(.92-cap)*.5*(1-np.exp(-(Y-cap)/((.92-cap)*.5))),Y)
    Y=np.minimum(Y*TYOSEI.get((n,k),1.),.92)
    if (n,k)==('b6',4): iro=iro*np.array([.90,1.,1.16])
    n=nu/nl[...,None]*iro; n/=np.maximum(n@W,1e-4)[...,None]; o=n*Y[...,None]; o=o*(1-siro[...,None])+x*siro[...,None]; return np.clip(srg(o),0,1)
def shiage(n,b,im):
    """場面1の手直し：霧の林は霧を足し、目のアップは暗くぼかして、まぶたが開く前のようにする"""
    f=im.astype(np.float32); h,w=f.shape[:2]
    if b==1 and n in('a24','b6'): g=cv2.GaussianBlur(f,(0,0),w*.02); Y=np.linspace(0,1,h)[:,None,None]; k=.75*np.exp(-((Y-.55)/.28)**2); c=np.percentile(g.reshape(-1,3),80,axis=0); f=f*(1-k)+(g*.45+c*.55)*k
    if b==1 and n=='b7': f=cv2.GaussianBlur(f,(0,0),w*.028)*.5
    return np.clip(f,0,255).astype(np.uint8)
def rd(p,s): a=cv2.imread(p); return cv2.resize(a,s,interpolation=cv2.INTER_AREA) if a.shape[1::-1]!=s else a
if __name__=='__main__':
    os.makedirs('w',exist_ok=True)
    for n in sys.argv[1:]:
        for b in (1,2,3):
            im=cv2.imread(f'f/{n}-{b}.png'); im=shiage(n,b,im); cv2.imwrite(f'w/{n}-{b}.webp',im,[cv2.IMWRITE_WEBP_QUALITY,84 if b==3 else 78]); p=f'm/{n}-{b}.png'
            if b==1 or not os.path.exists(p): continue
            if not os.path.exists(p[:-4]+'-iro.png'): print('元の色がない',n,b); continue
            z=im.shape[1::-1]; al=cv2.GaussianBlur(rd(p,z)[...,0].astype(np.float32)/255,(0,0),.7); ir=rd(p[:-4]+'-iro.png',z)[...,::-1].astype(np.float64)/255; ir=np.clip(ir/np.maximum(al,.25)[...,None],0,1); rgb=im[...,::-1].astype(np.float64)/255
            if (al>.6).sum()<200: print('型が小さい',n,b); continue
            for k in ((1,2,4) if n[0]=='a' else (1,2,3,4)):
                o=kaeru(rgb,al,k,ir,n); q=np.dstack([o[...,::-1],al]); q[al<.02]=0; cv2.imwrite(f'w/{n}-{b}-{k}.webp',(q*255+.5).astype(np.uint8),[cv2.IMWRITE_WEBP_QUALITY,82])
