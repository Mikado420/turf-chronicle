# 人の3Dを作る。リポのいちばん上で python3 tools/hito.py → src/race3d/tv/hito.json（numpy と scikit-image を使う）。x=前, y=上, z=右
import numpy as np, json, base64
from skimage.measure import marching_cubes
def smin(a,b,k): h=np.clip(.5+.5*(b-a)/np.maximum(k,1e-6),0,1); return b*(1-h)+a*h-k*h*(1-h)
def smax(a,b,k): return -smin(-a,-b,k)
def cap(p,a,b,ra,rb):
    a=np.array(a,float);b=np.array(b,float);d=b-a;h=np.clip(((p-a)@d)/(d@d),0,1);return np.linalg.norm(p-a-h[...,None]*d,axis=-1)-(ra+(rb-ra)*h)
def ell(p,c,r,n=2):
    q=np.abs((p-np.array(c))/np.array(r));k=(q**n).sum(-1)**(1/n);return (k-1)*min(r)
def tab(y,T): T=np.array(T,float);return [np.interp(y,T[:,0],T[:,i]) for i in range(1,T.shape[1])]
S=(-1,1)
def torso(p):
    y=p[...,1];a,b,x0=tab(y,[[.76,.178,.135,-.005],[.86,.186,.138,-.008],[.96,.172,.125,-.002],[1.06,.160,.112,.004],[1.18,.172,.120,.006],[1.30,.185,.126,-.002],[1.37,.184,.119,-.010],[1.41,.172,.108,-.016],[1.440,.140,.092,-.021],[1.465,.102,.077,-.023],[1.490,.066,.062,-.023],[1.53,.050,.050,-.018]])
    k=(np.abs(p[...,2]/a)**2.35+np.abs((p[...,0]-x0)/b)**2.35)**(1/2.35);d=(k-1)*np.minimum(a,b)*.9;return np.maximum(np.maximum(d,.785-y),y-1.505)
def arm(p,s):
    e=(-.015,1.145,s*.232);return smin(cap(p,(-.014,1.378,s*.166),e,.060,.047),cap(p,e,(.02,.90,s*.250),.047,.037),.02)
def jacket(p):
    t=torso(p);a=np.minimum(arm(p,-1),arm(p,1));k=.012+.05*np.clip((p[...,1]-1.28)/.10,0,1);return smin(t,a,k)
def sleeves(p): return np.minimum(arm(p,-1),arm(p,1))
def torso2(p):
    d=torso(p)
    for s in S: d=smin(d,ell(p,(-.014,1.378,s*.150),(.066,.062,.058)),.03)
    return d
def fist(p):
    d=1e9
    for s in S:
        z=s*.254;q=ell(p,(.030,.848,z),(.040,.040,.028),2.5)
        for k in range(4): q=smin(q,cap(p,(.066-.004*k,.872-.018*k,z+s*.012),(.052-.004*k,.868-.018*k,z-s*.022),.0115,.0105),.006)
        q=smin(q,cap(p,(.030,.884,z-s*.020),(.066,.862,z-s*.030),.013,.0105),.010);d=np.minimum(d,smin(q,cap(p,(.018,.92,s*.250),(.022,.875,s*.252),.028,.026),.02))
    return d
def leg(p,s):
    k=(.012,.49,s*.096);return smin(cap(p,(-.004,.885,s*.088),k,.092,.064),cap(p,k,(-.012,.07,s*.100),.064,.060),.03)
def pants(p):
    h=ell(p,(-.012,.93,0),(.120,.13,.168),2.4);d=smin(smin(leg(p,-1),leg(p,1),.018),h,.04);d=d+.024*np.clip((p[...,1]-.775)/.06,0,1);return np.maximum(np.maximum(d,.045-p[...,1]),p[...,1]-1.02)
def shoe(p):
    d=1e9
    for s in S: d=np.minimum(d,smin(ell(p,(.045,.036,s*.104),(.142,.044,.046),2.6),ell(p,(-.03,.07,s*.102),(.062,.055,.043),2.2),.03))
    return np.maximum(d,.002-p[...,1])
def hand(p):
    d=1e9
    for s in S:
        z=s*.254;q=smin(ell(p,(.026,.852,z),(.040,.050,.020)),ell(p,(.034,.795,z-s*.006),(.033,.046,.016)),.02);q=smin(q,cap(p,(.045,.872,z-s*.010),(.068,.818,z-s*.022),.014,.010),.012);d=np.minimum(d,smin(q,cap(p,(.018,.92,s*.250),(.022,.885,s*.252),.028,.027),.02))
    return d
def head(p):
    d=smin(ell(p,(-.014,1.668,0),(.095,.088,.0750),2.1),ell(p,(.020,1.622,0),(.066,.078,.0600),2.25),.040)   # 頭と顔
    d=smin(d,ell(p,(.024,1.574,0),(.056,.038,.0465),2.4),.030);d=smin(d,ell(p,(.071,1.5445,0),(.017,.0145,.021),2.2),.020)   # あご
    d=smin(d,ell(p,(.076,1.6630,0),(.014,.0085,.046)),.018)                                                               # まゆの骨
    for s in S:
        d=smin(d,ell(p,(.050,1.6205,s*.0445),(.026,.0175,.0170)),.018)                                                    # ほほ骨
        d=smax(d,-ell(p,(.1010,1.6470,s*.0325),(.0200,.0115,.0190)),.012);d=smin(d,ell(p,(.0715,1.6455,s*.0315),(.0135,.0110,.0140)),.0045)   # 目のくぼみと、まぶた
    d=smin(d,cap(p,(.080,1.6560,0),(.1000,1.6145,0),.0070,.0090),.013);d=smin(d,ell(p,(.1010,1.6105,0),(.0105,.0092,.0105)),.006)              # 鼻
    for s in S: d=smin(d,ell(p,(.0905,1.6065,s*.0118),(.0105,.0075,.0068)),.005)
    d=smin(d,ell(p,(.0740,1.5800,0),(.0190,.0200,.0290)),.012);d=smin(d,ell(p,(.0890,1.5845,0),(.0085,.0046,.0205)),.004);d=smin(d,ell(p,(.0868,1.5740,0),(.0090,.0056,.0180)),.004)  # 口もと
    d=smax(d,-ell(p,(.0990,1.5595,0),(.0150,.0060,.0260)),.010)
    n=cap(p,(-.034,1.43,0),(-.016,1.575,0),.0570,.0490);n=smax(n,-ell(p,(.052,1.505,0),(.018,.030,.012)),.012);d=smin(d,n,.022)
    for s in S:                                                                                                          # 耳
        q=p-np.array((-.010,1.6340,s*.0745));c,t=np.cos(.22),np.sin(.22);r=np.stack([q[...,0]*c+q[...,1]*t,q[...,1]*c-q[...,0]*t,q[...,2]+s*.32*q[...,0]],-1)
        e=ell(r,(0,0,s*.004),(.0175,.0315,.0072),2.2);e=smax(e,-ell(r,(.002,.003,s*.0115),(.0095,.0185,.0055)),.004);d=smin(d,e,.006)
    return d
wav=lambda p,f=1:np.sin(p[...,2]*95*f+p[...,0]*40)*np.sin(p[...,0]*62*f+1.3)
def kami(p,c,r,xs,bot,wv=.003,k=.007):
    """髪。c,r＝かたまり、xs＝高さごとの「ここより前は顔」、bot＝下の端（後ろ, 前）"""
    x,y=p[...,0],p[...,1];d=ell(p,c,r,2.15)+wv*wav(p);X=np.array(xs,float);xh=np.interp(y,X[:,0],X[:,1])
    d=smax(d,(x-xh)*.9,k);return smax(d,(bot[0]+(bot[1]-bot[0])*np.clip((x+.10)/.13,0,1)-y),k)
def hair(p):     # 短い髪（前髪あり・分け目）
    fr=-.006*np.clip(p[...,2]/.06,-1,1)+.004*np.sin(p[...,2]*150)+.34*np.abs(p[...,2]-.025)-.016
    q=p+np.stack([0*fr,fr,0*fr],-1);return kami(q,(-.017,1.6790,0),(.1055,.0985,.0830),[[1.56,-.060],[1.605,-.036],[1.628,.006],[1.660,.026],[1.684,.040],[1.6935,.30],[1.8,.30]],(1.578,1.600))
def crop(p):     # 刈り上げ・額が出る短い髪
    return kami(p,(-.017,1.6735,0),(.0995,.0915,.0795),[[1.56,-.060],[1.610,-.040],[1.632,-.004],[1.662,.020],[1.690,.040],[1.708,.050],[1.7205,.30],[1.8,.30]],(1.585,1.610),.0015,.005)
def helm(p):
    d=np.maximum(ell(p,(-.012,1.672,0),(.122,.108,.096),2.2),1.662-p[...,1]);r=np.maximum(ell(p,(-.012,1.668,0),(.126,.030,.100),2.2),np.abs(p[...,1]-1.668)-.012);b=ell(p,(.098,1.672-.0,0),(.062,.009,.072),2.2);return smin(np.minimum(d,r),b,.008)
def hat(p):
    q=p-np.array((-.012,0,0));c=np.maximum(ell(q,(0,1.70,0),(.112,.122,.090),3.2),1.69-p[...,1]);c=smax(c,-ell(q,(.01,1.832,0),(.10,.034,.024)),.02)
    for s_ in S: c=smax(c,-ell(q,(.085,1.795,s_*.062),(.040,.045,.026)),.018);y=p[...,1]-1.690-.9*p[...,2]**2+.35*np.clip(p[...,0],0,1)**2;return smin(c,np.maximum(ell(np.stack([p[...,0]+.012,y*1,p[...,2]],-1),(0,0,0),(.196,.2,.172)),np.abs(y)-.0085),.012)
def lhair(p):    # 肩にかかる髪
    x,y,z=p[...,0],p[...,1],p[...,2];a=smin(ell(p,(-.018,1.6790,0),(.1070,.0990,.0865),2.15),ell(p,(-.046,1.545,0),(.066,.150,.0930),2.6),.045)+.003*np.sin(z*170+x*60)
    fr=.004*np.sin(z*140);xh=np.interp(y+fr+.55*np.abs(z-.012)-.021,[1.38,1.52,1.60,1.66,1.688,1.698,1.8],[-.010,.004,.022,.034,.040,.30,.30]);d=smax(a,(x-xh)*.9,.007);return smax(d,1.405+.006*np.sin(z*120)-y,.012)
def tied(p):     # 後ろで結んだ髪
    d=kami(p,(-.017,1.6755,0),(.1010,.0940,.0805),[[1.56,-.060],[1.605,-.038],[1.630,-.004],[1.660,.022],[1.690,.044],[1.7105,.056],[1.7225,.30],[1.8,.30]],(1.592,1.612),.0012,.005)
    d=smin(d,ell(p,(-.122,1.672,0),(.022,.024,.022)),.010);t=1e9
    for a,b,r0,r1 in [((-.130,1.672,0),(-.150,1.62,0),.018,.027),((-.150,1.62,0),(-.140,1.54,0),.027,.021),((-.140,1.54,0),(-.128,1.47,0),.021,.007)]: t=smin(t,cap(p,a,b,r0,r1),.012) if not np.isscalar(t) else cap(p,a,b,r0,r1)
    return smin(d,t+.0025*np.sin(p[...,2]*300),.006)
def capp(p):     # つばのある帽子
    x,y,z=p[...,0],p[...,1],p[...,2];d=smax(ell(p,(-.014,1.684,0),(.112,.100,.091),2.25),1.683+.10*np.clip(-x,0,1)*.3-y,.006);d=smin(d,ell(p,(-.014,1.785,0),(.008,.005,.008)),.003)
    yy=1.690-1.5*z**2-.22*(x-.09);b=np.maximum(ell(np.stack([x,(y-yy)*1.0,z],-1),(.105,0,0),(.082,.2,.072),2.3),np.abs(y-yy)-.0050);return smin(d,b,.006)
def eri(p):      # えり（首を囲む輪。前は低く、三角に開く）
    x,y,z=p[...,0],p[...,1],p[...,2];w=np.interp(y,[1.43,1.46,1.515],[.0800,.0700,.0585]);xc=np.interp(y,[1.43,1.515],[-.026,-.024]);d=(np.sqrt((x-xc)**2*.95+z**2)-w)*.9
    d=smax(d,y-(1.5120-.24*np.clip(x+.02,0,1)),.004);d=smax(d,1.445-y,.004);return smax(d,-(np.abs(z)-.004-.62*np.clip(y-1.462,0,1))*.8-1.0*(x<.0),.003)
def tube(pts,r,n=6,closed=False):
    P=np.array(pts,float);m=len(P);V=[];N=[];F=[]
    for i in range(m):
        t=P[(i+1)%m]-P[i-1] if closed else P[min(i+1,m-1)]-P[max(i-1,0)];t=t/np.linalg.norm(t);u=np.cross(t,(.13,.2,.97));u/=np.linalg.norm(u);w=np.cross(t,u)
        for j in range(n): a=j/n*2*np.pi;q=u*np.cos(a)+w*np.sin(a);V.append(P[i]+q*r);N.append(q)
    for i in range(m if closed else m-1):
        for j in range(n): a=i*n+j;b=i*n+(j+1)%n;c=((i+1)%m)*n+j;e=((i+1)%m)*n+(j+1)%n;F+=[[a,b,e],[a,e,c]]
    return np.array(V),np.array(N),np.array(F)
def glasses(lo):
    n,k=(8,4) if lo else (20,6);L=[]
    for s in S:
        L.append(tube([(.1035-.35*(.0215*np.cos(a)*.5+.0)**2*40-.020*max(0,np.cos(a))*.6,1.6425+.0150*np.sign(np.sin(a))*abs(np.sin(a))**.75,s*(.0335+.0215*np.sign(np.cos(a))*abs(np.cos(a))**.75)) for a in np.linspace(0,2*np.pi,n,endpoint=False)],.0013,k,True))
        L.append(tube([(.0905,1.6470,s*.0550),(.075,1.6480,s*.0690),(.040,1.6490,s*.0760),(.000,1.6490,s*.0800),(-.018,1.6400,s*.0810)],.0014,k))
    L.append(tube([(.1035,1.6455,-.0120),(.1065,1.6475,0),(.1035,1.6455,.0120)],.0013,k));V=[];N=[];F=[];o=0
    for v,m,f in L: V.append(v);N.append(m);F.append(f+o);o+=len(v)
    return np.concatenate(V),np.concatenate(N),np.concatenate(F)
PARTS=[(torso2,(-.2,.75,-.26),(.2,1.55,.26)),(pants,(-.2,.02,-.22),(.2,1.05,.22)),(shoe,(-.15,-.02,-.2),(.25,.17,.2)),(hand,(-.06,.72,-.31),(.12,.98,.31)),(head,(-.16,1.41,-.12),(.15,1.79,.12)),(hair,(-.15,1.55,-.12),(.12,1.80,.12)),(helm,(-.16,1.63,-.13),(.20,1.81,.13)),(hat,(-.24,1.62,-.20),(.22,1.87,.20)),(lhair,(-.17,1.36,-.13),(.12,1.80,.13)),(fist,(-.06,.76,-.32),(.13,.98,.32)),(sleeves,(-.12,.84,-.33),(.12,1.52,.33)),(eri,(-.12,1.42,-.10),(.08,1.54,.10)),(crop,(-.14,1.55,-.11),(.11,1.80,.11)),(tied,(-.20,1.44,-.11),(.11,1.80,.11)),(capp,(-.15,1.64,-.11),(.21,1.81,.11)),(glasses,None,None)]
CODE={9:9,10:0,11:10,12:11,13:12,14:13,15:14}
B=dict(pel=0,che=1,hea=2,uaL=3,uaR=4,faL=5,faR=6,thL=7,thR=8,shL=9,shR=10,ftL=11,ftR=12)
ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def skin(i,v):
    x,y,z=v.T;n=len(v);b0=np.zeros(n,int);b1=np.zeros(n,int);w=np.zeros(n);R=z>0;pk=lambda a:np.where(R,B[a+'R'],B[a+'L'])
    if i==0:
        b0[:]=B['pel'];b1[:]=B['che'];w=ss(1.0,1.16,y);L=y<.95;b1[L]=pk('th')[L];w[L]=(ss(.93,.78,y)*.55)[L];K=(np.abs(z)>.12)&(y>1.30);b0[K]=B['che'];b1[K]=pk('ua')[K];w[K]=(ss(.135,.20,np.abs(z))*.45)[K]
    elif i==10:
        b0[:]=B['che'];b1=pk('ua');w=ss(1.475,1.375,y)*.35+ss(1.44,1.33,y)*.65;k=y<1.20;b0[k]=pk('ua')[k];b1[k]=pk('fa')[k];w[k]=ss(1.19,1.10,y)[k]
    elif i==1:
        b0[:]=B['pel'];b1=pk('th');w=ss(.97,.84,y);k=y<.70;b0[k]=pk('th')[k];b1[k]=pk('sh')[k];w[k]=ss(.55,.43,y)[k]
    elif i==2: b0=pk('ft');b1=b0.copy()
    elif i in (3,9): b0=pk('fa');b1=b0.copy()
    elif i in (4,8): b0[:]=B['hea'];b1[:]=B['che'];w=ss(1.55,1.46,y)
    elif i==11: b0[:]=B['che'];b1[:]=B['hea'];w=ss(1.47,1.53,y)*.45
    else: b0[:]=B['hea'];b1=b0.copy()
    return b0,b1,w
def mesh(scale):
    P=[];N=[];A=[];SK=[];I=[];k=0
    for i,(f,lo,hi) in enumerate(PARTS):
        
        if i==15:
            V,n,F=glasses(scale>1);b0,b1,w=skin(i,V);P.append(V);N.append(n);A.append(np.full(len(V),14));SK.append(np.stack([b0,b1,np.round(w*255)],-1));I.append(F+k);k+=len(V);print(i,'glasses',len(V));continue
        h={0:.019,1:.021,2:.015,3:.012,4:.0064,5:.0098,6:.015,7:.0115,8:.0118,9:.0090,10:.0160,11:.0060,12:.0105,13:.0105,14:.0088}[i]*scale;ax=[np.arange(a-h,b+2*h,h) for a,b in zip(lo,hi)];G=np.stack(np.meshgrid(*ax,indexing='ij'),-1);V,F,_,_=marching_cubes(f(G),0,spacing=(h,)*3);V=V+np.array([a[0] for a in ax])
        def gr(v,e=.0025): return np.stack([f(v+np.eye(3)[c]*e)-f(v-np.eye(3)[c]*e) for c in range(3)],-1)/(2*e)
        for _ in range(3): g=gr(V);V=V-f(V)[:,None]*g/np.maximum((g*g).sum(-1,keepdims=True),.25)
        n=gr(V,.0022 if i==4 else .004);n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-6);own=n
        if i in (0,10): # 肩のつなぎ目だけ、合わせた形の向きを使う
            nj=np.stack([jacket(V+np.eye(3)[c]*.004)-jacket(V-np.eye(3)[c]*.004) for c in range(3)],-1);nj/=np.maximum(np.linalg.norm(nj,axis=-1,keepdims=True),1e-6);kk=(ss(1.26,1.34,V[:,1])*ss(.022,.006,np.abs(jacket(V)))*((nj*own).sum(-1)>.2))[:,None];n=own*(1-kk)+nj*kk;n/=np.maximum(np.linalg.norm(n,axis=-1,keepdims=True),1e-6)
        a,b,c=V[F[:,0]],V[F[:,1]],V[F[:,2]];ar=np.linalg.norm(np.cross(b-a,c-a),axis=-1);F=F[ar>1e-9];fl=(np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])*own[F[:,0]]).sum(-1)<0;F[fl]=F[fl][:,[0,2,1]]
        b0,b1,w=skin(i,V);P.append(V);N.append(n);A.append(np.full(len(V),CODE.get(i,i)));SK.append(np.stack([b0,b1,np.round(w*255)],-1));I.append(F+k);k+=len(V);print(i,f.__name__,len(V),len(F))
    e=lambda a,t:base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode();P=np.concatenate(P);N=np.concatenate(N);A=np.concatenate(A);SK=np.concatenate(SK);I=np.concatenate(I)
    print('計',len(P),len(I));return dict(n=len(P),t=len(I),p=e(np.round(np.concatenate([P/2*32767,A[:,None]],-1)),'<i2'),nr=e(np.round(np.concatenate([N*127,A[:,None]*0],-1)),'i1'),s=e(np.concatenate([SK,A[:,None]],-1),'u1'),i=e(I,'<u2'))
json.dump([mesh(1),mesh(1.9)],open('src/race3d/tv/hito.json','w'));import os;print(os.path.getsize('src/race3d/tv/hito.json'))
