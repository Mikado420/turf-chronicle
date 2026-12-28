# 決定した題字「金箔」。レース名を渡すと、字の大きさと行を自動で組む
import cv2,numpy as np,functools,json
from PIL import Image,ImageDraw,ImageFont
FT='/home/claude/work/cm/font/';KM='zen-old-mincho';W,H=1280,592;X0=44;WMAX=556;BASE=H-88
EN={'フェブラリーS':'FEBRUARY STAKES','高松宮記念':'TAKAMATSUNOMIYA KINEN','大阪杯':'OSAKA HAI','川崎記念':'KAWASAKI KINEN','桜花賞':'OKA SHO','皐月賞':'SATSUKI SHO','羽田盃':'HANEDA HAI','天皇賞（春）':'TENNO SHO SPRING','かしわ記念':'KASHIWA KINEN','NHKマイルC':'NHK MILE CUP','ヴィクトリアマイル':'VICTORIA MILE','オークス':'JAPANESE OAKS','日本ダービー':'JAPANESE DERBY','安田記念':'YASUDA KINEN','東京ダービー':'TOKYO DERBY','宝塚記念':'TAKARAZUKA KINEN','さきたま杯':'SAKITAMA HAI','帝王賞':'TEIO SHO','スプリンターズS':'SPRINTERS STAKES','ジャパンダートクラシック':'JAPAN DIRT CLASSIC','マイルCS南部杯':'NAMBU HAI','秋華賞':'SHUKA SHO','菊花賞':'KIKUKA SHO','天皇賞（秋）':'TENNO SHO AUTUMN','JBCクラシック':'JBC CLASSIC','JBCスプリント':'JBC SPRINT','JBCレディスクラシック':'JBC LADIES CLASSIC','エリザベス女王杯':'QUEEN ELIZABETH II CUP','マイルチャンピオンシップ':'MILE CHAMPIONSHIP','ジャパンC':'JAPAN CUP','チャンピオンズC':'CHAMPIONS CUP','阪神ジュベナイルF':'HANSHIN JUVENILE FILLIES','全日本2歳優駿':'ZEN-NIPPON NISAI YUSHUN','朝日杯フューチュリティS':'ASAHI HAI FUTURITY','ホープフルS':'HOPEFUL STAKES','有馬記念':'ARIMA KINEN','東京大賞典':'TOKYO DAISHOTEN'}
BR={'ヴィクトリアマイル':'ヴィクトリア|マイル','ジャパンダートクラシック':'ジャパンダート|クラシック','マイルCS南部杯':'マイルCS|南部杯','NHKマイルC':'NHK|マイルC','JBCクラシック':'JBC|クラシック','JBCスプリント':'JBC|スプリント','JBCレディスクラシック':'JBCレディス|クラシック','エリザベス女王杯':'エリザベス|女王杯','マイルチャンピオンシップ':'マイル|チャンピオンシップ','阪神ジュベナイルF':'阪神|ジュベナイルF','全日本2歳優駿':'全日本|2歳優駿','朝日杯フューチュリティS':'朝日杯|フューチュリティS'}
KJ={'有馬記念':(.852,1,.761,.932)}   # 見本で決まった字の大きさ
@functools.lru_cache(None)
def F(n,s):return ImageFont.truetype(FT+n+'.ttf',s)
kj=lambda c:'\u4e00'<=c<='\u9fff'
def fac(s):      # 字ごとの大きさの比：漢字は大小をつけ、かなは少し小さく、頭の字は大きく
    if s in KJ:return KJ[s]
    k=sum(map(kj,s));P={1:(1,),2:(.92,1),3:(.90,1,.90),4:(.86,1,.78,.93),5:(.86,1,.88,.76,.92)}.get(k,(.9,1));o=[];i=0;prev=None
    if s.endswith('記念') and k==3:P=(.98,.78,.93)
    if s=='記念' or (s.endswith('記念') and k==2):P=(.86,1)
    for c in s:
        if kj(c) and prev!='（':o.append(P[min(i,len(P)-1)]);i+=1
        elif c in'（）' or prev=='（':o.append(.46)
        elif c.isascii():o.append(.90)
        else:o.append(.95 if prev is None and k==0 else .80)
        prev=c
    return tuple(o)
def adv(c,z):      # 字送り。小さいかな・長音・英数字は詰める
    f=F('zen-old-mincho-latin' if c.isascii() else KM,200);w=f.getlength(c)/200
    if c.isascii():return w*z+.03*z
    if c in'ァィゥェォャュョッ':w=.80
    elif c in'（）':w=.50
    elif c=='ー':w=.92
    elif not kj(c):w=.93
    else:w=.972
    return w*z
def fit(s,cap):fs=fac(s);u=sum(adv(c,z) for c,z in zip(s,fs));return min(cap,WMAX/u),fs,u
def mask(L,ss=2):      # L=[(字,フォント,大きさ,左,下)]。2倍の大きさで描く
    im=Image.new('L',(W*ss//2+160,H*ss),0);d=ImageDraw.Draw(im)
    for c,f,s,x,b in L:
        ft=F(f,round(s*ss));t=Image.new('L',im.size,0)
        ImageDraw.Draw(t).text((x*ss,(b-s*1.0)*ss),c,font=ft,fill=255,anchor='la' if 0 else None);im=Image.fromarray(np.maximum(np.array(im),np.array(t)))
    return np.array(im)
def put(c,f,s,x,b,cw):    # 字の枠（em）の中で、横はまん中、下は em の下端にそろえる
    ft=F(f,1000);bb=ft.getbbox(c,anchor='ls');w=(bb[2]-bb[0])/1000*s
    if c.isascii():y=b-.085*s;xx=x+.01*s
    else:y=b-.12*s;xx=x+(cw-ft.getlength(c)/1000*s)/2
    if c=='（':xx=x+cw-s
    if c=='）':xx=x
    return (c,f,s,xx,y)
def layout(name):
    ls=BR.get(name,name).split('|');o=[];right=0
    if len(ls)==1:sz=[fit(ls[0],162)]
    else:sz=[fit(ls[0],112),fit(ls[1],112)]
    b=BASE
    for s,(z,fs,u) in reversed(list(zip(ls,sz))):
        x=X0-4;i=0
        for c,q in zip(s,fs):
            a=adv(c,q)*z;lat=c.isascii();dy=(max(fs)-.46)*z*.02 if q==.46 else 0;o.append(put(c,'zen-old-mincho-latin' if lat else KM,q*z,x,b-dy,a));x+=a
        right=max(right,x);b-=max(fs)*z*1.02
    return o,right
def draw(L,ss=2):
    a=np.zeros((H*ss,W*ss),np.uint8)
    for c,f,s,x,y in L:
        t=Image.new('L',(int(s*ss*1.4)+20,int(s*ss*1.6)+20));ImageDraw.Draw(t).text((10,s*ss*1.2),c,font=F(f,round(s*ss)),fill=255,anchor='ls');t=np.array(t);X=int(round(x*ss))-10;Y=int(round(y*ss-s*ss*1.2));h,w=t.shape;x1,y1,x2,y2=max(X,0),max(Y,0),min(X+w,W*ss),min(Y+h,H*ss)
        a[y1:y2,x1:x2]=np.maximum(a[y1:y2,x1:x2],t[y1-Y:y2-Y,x1-X:x2-X])
    return a
RN=np.random.default_rng(7);_n=lambda h,w:cv2.resize(RN.random((h,w)).astype(np.float32),(W*2,H*2),interpolation=cv2.INTER_CUBIC)
N1=cv2.GaussianBlur(RN.random((H*2,W*2)).astype(np.float32),(0,0),1.3);N1=(N1-N1.mean())/N1.std();N2=_n(H//30,W//30);N3=_n(H//4,W//30);yy,xx=np.mgrid[0:H*2,0:W*2].astype(np.float32)/2
RMP=[(0,(8,22,46)),(.28,(24,70,124)),(.52,(66,140,200)),(.74,(128,206,246)),(.90,(196,240,255)),(1,(244,254,255))];LUT=np.stack([np.interp(np.arange(256)/255,[a for a,_ in RMP],[b[i] for _,b in RMP]) for i in range(3)],-1).astype(np.uint8)[:,None,:]
def gold(m,bev):      # 縁を丸めた金。2倍で作って縮める
    d=cv2.distanceTransform((m>127).astype(np.uint8),cv2.DIST_L2,5)/2;h=np.sqrt(np.clip(1-(1-np.clip(d/bev,0,1))**2,0,1))*bev;h=cv2.GaussianBlur(h,(0,0),1.5)+N1*.02;gx,gy=cv2.Sobel(h,cv2.CV_32F,1,0,ksize=3)/4,cv2.Sobel(h,cv2.CV_32F,0,1,ksize=3)/4;nz=1/np.sqrt(gx*gx+gy*gy+1)
    v=.50+.62*gy*nz+.34*gx*nz+.18*np.sin(yy*.050+xx*.006+N2*1.2)+.02*N1+.05*(N3-.5);g=cv2.LUT(cv2.merge([(np.clip(v,0,1)*255).astype(np.uint8)]*3),LUT);return cv2.resize(g,(W,H),interpolation=cv2.INTER_AREA)
def sp(s,f,z,x,b,gap):
    o=[];ft=F(f,1000)
    for c in s:
        if c!=' ':o.append((c,f,z,x,b))
        x+=(ft.getlength(c)/1000 if c!=' ' else .34)*z+gap
    return o,x-gap
@functools.lru_cache(4)
def make(name,grade='GI'):    # 題字の材料一式
    L,right=layout(name);z=max(q[2] for q in L);m2=draw(L);M=cv2.resize(m2,(W,H),interpolation=cv2.INTER_AREA);G=gold(m2,max(3.0,6*z/160))
    e=EN[name];gw=sp(grade,'cinzel',34,0,0,3)[1];gap=12.;lim=WMAX-gw-34
    while sp(e,'cinzel',24,0,0,gap)[1]>lim and gap>2:gap-=.5
    ez=24*min(1,lim/sp(e,'cinzel',24,0,0,gap)[1]);a,x=sp(e,'cinzel',ez,X0+2,H-37,gap);R=max(right-4,x+34+gw);b,_=sp(grade,'cinzel',34,R-gw,H-35,3);s2=draw(a+b);S=cv2.resize(s2,(W,H),interpolation=cv2.INTER_AREA);GS=cv2.add(gold(s2,2.0),(20,20,20,0))
    top=int(min(q[4]-q[2] for q in L));q4=lambda a,s:cv2.resize(cv2.GaussianBlur(cv2.resize(a,(W//4,H//4),interpolation=cv2.INTER_AREA),(0,0),s/4),(W,H))
    return dict(M=M,G=G,S=S,GS=GS,R=int(R),top=top,sh=cv2.max(cv2.multiply(q4(M,16),1,scale=.75),cv2.multiply(cv2.GaussianBlur(M,(0,0),2.2),1,scale=.9)),gl=q4(M,22))
E_=lambda t:1-(1-min(max(t,0),1))**3
XX=np.arange(W,dtype=np.float32)[None];YY=np.arange(H,dtype=np.float32)[:,None]
def mix(im,col,a):    # im=im*(1-a)+col*a（どちらも8ビット）
    a=cv2.merge([a]*3) if a.ndim==2 else a;return cv2.add(cv2.multiply(im,255-a,scale=1/255),cv2.multiply(col,a,scale=1/255))
def title(im,name,grade,u):    # u＝スローに入ってからの秒
    if u<=0:return im
    T=make(name,grade);x2=min(W,T['R']+90);y1=max(0,T['top']-60);r=im[y1:,:x2].copy();c=lambda a:a[y1:,:x2];a=min(1,u/.10);z=1.10-.10*E_(u/.5)+.008*u;cx,cy=T['R']/2,H-140;A=np.float32([[z,0,(1-z)*cx],[0,z,(1-z)*(cy)]]);wp=lambda q:c(cv2.warpAffine(q,A,(W,H),flags=cv2.INTER_LINEAR))
    r=mix(r,np.zeros_like(r),cv2.multiply(wp(T['sh']),1,scale=a));m,g,gl=wp(T['M']),wp(T['G']),wp(T['gl']);hot=max(0,1-u/.55);g=cv2.addWeighted(g,1-hot,np.full_like(g,255),hot,0)
    if u>.55 and u<2.4:
        s=np.exp(-(((XX[:,:x2]+YY[y1:]*.45)-(-150+1300*E_((u-.55)/1.6)))/46)**2);s8=(s*255).astype(np.uint8);sw=cv2.merge([cv2.multiply(s8,1,scale=k) for k in(.47,.67,.75)]);g=cv2.add(g,sw);bl=cv2.multiply(gl,s8,scale=.9/255)
    else:bl=None
    r=mix(r,g,cv2.multiply(m,1,scale=a));k=hot*1.5+.10;r=cv2.add(r,cv2.merge([cv2.multiply(gl,1,scale=k*q) for q in(.35,.63,.90)]))
    if bl is not None:r=cv2.add(r,cv2.merge([cv2.multiply(bl,1,scale=q) for q in(.35,.63,.90)]))
    w=X0+(T['R']-X0)*E_((u-.35)/.7)
    if w>X0+1:yl=H-71-y1;q=r[yl:yl+2,X0:int(w)];q[:]=(q*.05+np.float32([120,200,240])*.95).astype(np.uint8)
    b=E_((u-.7)/.6)
    if b>0:B=np.float32([[1,0,0],[0,1,6*(1-b)]]);r=mix(r,c(cv2.warpAffine(T['GS'],B,(W,H))),cv2.multiply(c(cv2.warpAffine(T['S'],B,(W,H))),1,scale=b))
    im=im.copy();im[y1:,:x2]=r;return im
def dark(im,u):      # スローに入ったら、映像を落ち着かせる
    if u<=0:return im
    d=E_(u/.4);y=cv2.cvtColor(cv2.cvtColor(im,cv2.COLOR_BGR2GRAY),cv2.COLOR_GRAY2BGR);im=cv2.addWeighted(im,1-d+d*.66*.60,y,d*.34*.60,0)
    return cv2.convertScaleAbs(im,alpha=1+1.0*(1-u/.13)) if u<.13 else im
RACE=[(r['name'],'GI' if r['grade']=='G1' else 'JpnI') for r in json.load(open('/home/claude/work/cm/src/data/races.json')) if r['grade'] in('G1','Jpn1')]
