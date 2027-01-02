# 背景の部品：厩舎・サイロ・針葉樹・スタンド・観客・馬群・花畑など。sc2 の道具を使う
from sc2 import *
import sc2
def oku(fn,x,z,yaw=0,k=1.,y=0):
    """原点で作った物を、向きと大きさを変えて置く"""
    b=set(D.objects); fn(); bpy.context.view_layer.update(); M=Matrix.Translation(V3(x,y,z))@Matrix.Rotation(math.radians(yaw),4,'Z')@Matrix.Scale(k,4)
    for o in D.objects:
        if o not in b: o.matrix_world=M@o.matrix_world
AKA,MID,AO,KURO=(.25,.05,.032),(.045,.11,.075),(.05,.09,.16),(.07,.065,.065)
def kyusha(L=22,akari=0,yuki=0,roof=AKA,wall=(.80,.75,.66)):
    w=mura(mat('kabe3',ro=.85),2,tuple(a*.78 for a in wall),wall); d=mura(mat('koshi',ro=.8),3,(.09,.05,.028),(.17,.10,.055)); r=mura(mat('yane3',ro=.55),3,tuple(a*.7 for a in roof),tuple(min(1,a*1.2) for a in roof)); s=mat('waku',(.86,.85,.82),.6); m=mat('mado3',(.02,.03,.04),.12,spec=.8,**(dict(em=akari,ec=(1,.60,.24)) if akari else {})); H=L/2
    box(-H,H,0,2.9,-3.5,3.5,w,.02); box(-H-.03,H+.03,0,1.05,-3.54,3.54,d,.01); mesh('tsuma',[(-H,2.9,3.5),(-H,2.9,-3.5),(-H,5.1,0),(H,2.9,3.5),(H,2.9,-3.5),(H,5.1,0)],[(0,1,2),(3,5,4)],w,False)
    def yane_(h,t,m_,e=0): mesh('yane3',[(-H-.7-e,2.62+h,4.4+e),(H+.7+e,2.62+h,4.4+e),(H+.7+e,5.25+h,0),(-H-.7-e,5.25+h,0),(H+.7+e,2.62+h,-4.4-e),(-H-.7-e,2.62+h,-4.4-e)]+[(-H-.7-e,2.62+h-t,4.4+e),(H+.7+e,2.62+h-t,4.4+e),(H+.7+e,5.25+h-t,0),(-H-.7-e,5.25+h-t,0),(H+.7+e,2.62+h-t,-4.4-e),(-H-.7-e,2.62+h-t,-4.4-e)],[(0,1,2,3),(3,2,4,5),(0,6,7,1),(1,7,8,2),(2,8,10,4),(0,3,9,6),(3,5,11,9),(4,10,11,5)],m_,False)
    yane_(0,.14,r); yuki and yane_(.30,.30,mat('yuki4',(.88,.91,.96),.7),.06)
    for x in np.arange(-H+1.7,H-1,2.6):
        if abs(x)<1.7: continue
        box(x-.58,x+.58,1.32,2.30,3.48,3.55,s,.01); box(x-.48,x+.48,1.40,2.22,3.53,3.57,m,0); box(x-.025,x+.025,1.40,2.22,3.56,3.585,s,0); box(x-.48,x+.48,1.79,1.84,3.56,3.585,s,0)
    box(-1.45,1.45,0,2.62,3.5,3.60,d,.01)
    for x in(-.72,.72):
        for c in(-.66,.66): box(x+c-.045,x+c+.045,.05,2.6,3.59,3.64,s,0)
        for h in(.10,1.30,2.55): box(x-.70,x+.70,h-.045,h+.045,3.59,3.64,s,0)
    for x in((-H*.5,H*.5) if L>14 else (0,)): box(x-.65,x+.65,4.9,6.0,-.65,.65,w,.01); mesh('tou',[(x-.95,5.95,.95),(x+.95,5.95,.95),(x+.95,5.95,-.95),(x-.95,5.95,-.95),(x,6.95,0)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mat('yuki4',(.88,.91,.96),.7) if yuki else r,False)
    akari and lamp((0,3.0,5.2),18*akari,(1,.62,.28),.15)
def saro(c=(.62,.66,.70),yuki=0,h=9):
    m=mura(mat('saro',ro=.4,metal=.2),2,tuple(a*.75 for a in c),c); lathe([(1.7,0),(1.7,h-1.5),(1.45,h-.75),(.85,h-.15),(.001,h)],m,40); [lathe([(1.74,y),(1.77,y+.05),(1.74,y+.10)],m,40) for y in np.arange(.9,h-1.5,1.25)]; yuki and lathe([(1.5,h-.62),(.9,h+.03),(.001,h+.22)],mat('yuki4',(.88,.91,.96),.7),40)
def boku(x,z,akari=0,yuki=0,roof=AKA,y=0,flip=1,k=1.,ki_=None,hf=None):
    """牧場の家なみ：厩舎2棟・サイロ・家・木・柵・小道"""
    q=lambda a,b:(x+flip*a*k,z+b*k); y_=lambda a,b:y+(hf(*q(a,b)) if hf else 0)
    oku(lambda:kyusha(22,akari,yuki,roof),*q(0,0),flip*16,k,y_(0,0)); oku(lambda:kyusha(16,akari,yuki,roof),*q(19,-13),flip*-22,k,y_(19,-13)); oku(lambda:kyusha(9,akari,yuki,KURO,(.72,.66,.55)),*q(-20,-7),flip*30,k,y_(-20,-7)); [oku(lambda:saro(yuki=yuki,h=h),*q(a,b),0,k,y_(a,b)) for a,b,h in((13.6,-4,9.5),(17.6,-5,8))]
    T=ki_ or [ki(140+i,8) for i in range(2)]; mori(T,[q(a,b) for a,b in((-13,-9),(-27,-4),(27,-9),(8,-16),(-8,-18),(33,-16),(-34,-12),(1,-22),(22,-24),(-22,-20))],int(abs(x)+3),(.9*k,1.5*k),hf or (lambda a,b:y))
    m=ki_kui() if not yuki else ki_kui(); saku(*(sorted((q(-34,0)[0],q(30,0)[0]))),z+9*k,m,hf=hf or (lambda a,b:y),step=3)
def sugi(seed,h=9,yuki=1,c=((.012,.030,.018),(.030,.062,.034))):
    """針葉樹（雪つき）"""
    r=np.random.default_rng(seed); mi=mat('miki3',(.06,.04,.028),.95); g=mura(mat('ha3',ro=.9),8,*c); s=mat('yuki5',(.84,.89,.96),.75); O=[]; V_=[];F=[];VS=[];FS=[]; O.append(tube([(0,0,0),(0,h*.98,0)],[h*.018,h*.003],mi)); n=34
    for l in range(n):
        t=(l+.5)/n; R_=(1-t)**.85*h*.235*r.uniform(.86,1.12)+.05; y=h*(.07+.92*t)
        nb=int(15-6*t)
        for b in range(nb):
            a=6.283*b/nb+l*2.4+r.normal()*.28; rr=R_*r.uniform(.60,1.22); dr=r.uniform(.28,.62); y2=y+r.normal()*h*.008; dx,dz=math.cos(a),math.sin(a)
            for W,yo,VV,FF in((1.,0,V_,F),)+(((.92,.10,VS,FS),) if yuki and r.random()<.80 else ()):
                k=len(VV)
                for j in range(5): q=j/4; w=rr*.20*W*(math.sin(math.pi*(q*.80+.16))**.8)*r.uniform(.75,1.2)*(1 if j<4 else .15); px=dx*rr*q*(1 if W==1 else .94); pz=dz*rr*q*(1 if W==1 else .94); py=y2-rr*dr*q**1.25+yo*(1-q*.35)*h/9; VV+=[(px-dz*w,py-w*.45,pz+dx*w),(px,py,pz),(px+dz*w,py-w*.45,pz-dx*w)]
                FF+=[(k+3*j+e,k+3*j+e+1,k+3*j+e+4,k+3*j+e+3) for j in range(4) for e in(0,1)]
                for q in(.38,.60,.80):
                    for sd in(-1,1):
                        ln=rr*.36*(1.15-q*.6)*r.uniform(.7,1.2); ux,uz=dx*.72-dz*sd*.72,dz*.72+dx*sd*.72; bx,by,bz=dx*rr*q,y2-rr*dr*q**1.25+yo*(1-q*.35)*h/9,dz*rr*q; ww=ln*.20*W; k2=len(VV); VV+=[(bx-uz*ww,by,bz+ux*ww),(bx+uz*ww,by,bz-ux*ww),(bx+ux*ln*.6+uz*ww,by-ln*.25,bz+uz*ln*.6-ux*ww),(bx+ux*ln,by-ln*.52,bz+uz*ln),(bx+ux*ln*.6-uz*ww,by-ln*.25,bz+uz*ln*.6+ux*ww)]; FF.append((k2,k2+1,k2+2,k2+3,k2+4))
    O.append(mesh('sugi',V_,F,g,False)); yuki and O.append(mesh('sugiy',VS,FS,s,True)); return O
def okuki(T,P,s=(.75,1.35),hf=lambda x,z:0,seed=1):
    """木の束 T（物の並び）を場所 P にコピーして置く"""
    r=random.Random(seed)
    for x,z in P:
        k=r.uniform(*s); M=Matrix.Translation(V3(x,hf(x,z)-.05,z))@Matrix.Rotation(r.uniform(0,6.28),4,'Z')@Matrix.Scale(k,4)
        for o in T[r.randrange(len(T))]: q=o.copy(); bpy.context.scene.collection.objects.link(q); q.matrix_world=M
    for t in T:
        for o in t: o.hide_render=True
def sugimori(z0,z1,x0=-45,x1=45,n=70,yuki=1,h=9,hf=lambda x,z:0,seed=1,aki=0,s=(.75,1.4),c=None):
    r=np.random.default_rng(seed); T=[sugi(seed*7+i,h,yuki,**(dict(c=c) if c else {})) for i in range(3)]; P=[]
    for _ in range(n*3):
        x,z=r.uniform(x0,x1),r.uniform(z1,z0)
        if abs(x)>aki and all((x-a)**2+(z-b)**2>3 for a,b in P): P.append((x,z))
        if len(P)>=n: break
    okuki(T,P,s,hf,seed)
def roll(P,hf=lambda x,z:0,yuki=0):
    """干し草のロール"""
    m=mura(mat('roll',ro=.95),9,(.22,.15,.055),(.46,.34,.14),bump=.8,bs=60,dist=.02)
    for i,(x,z) in enumerate(P): o=lathe([(.001,.62),(.60,.62),(.68,.56),(.70,0),(.68,-.56),(.60,-.62),(.001,-.62)],m,40); o.matrix_world=Matrix.Translation(V3(x,hf(x,z)+.66,z))@Matrix.Rotation(i*1.1+.3,4,'Z')@Matrix.Rotation(math.pi/2,4,'X')
def gun(P,hf=lambda x,z:0,fur=0,mg=()):
    """遠くの馬。P=(年齢,走り,番号,x,z,向き,毛色)"""
    for i,p in enumerate(P): sc2.sc_uma(p,0,(0,hf(p[3],p[4])-.02,0),fur=fur,hair=.55,sub=1,seed=i,sh=dict(star=i%2),mage=([('neck1',52,0),('neck2',12,0),('head',-22,0)] if i%3==mg else []) if p[1]!='g' else [])
FUKU=((.55,.52,.48),(.10,.10,.13),(.35,.08,.06),(.08,.14,.30),(.50,.40,.22),(.16,.20,.15))
def hitobito(X,Y,Z,seed=1,bou=.35,k=1.):
    """立ち見の人びと（遠くの見えかた）"""
    X,Y,Z=map(np.asarray,(X,Y,Z)); n=len(X); r=np.random.default_rng(seed); w=r.integers(0,6,n); h=r.uniform(.93,1.06,n)*k; hd=mat('kao3',(.42,.25,.17),.7); ka=mat('kami3',(.03,.025,.02),.8); bo=mat('bou3',(.60,.55,.45),.9)
    for i in range(6): q=w==i; q.any() and tsubu('hito',np.r_[np.c_[X[q],Y[q]+1.12*h[q],Z[q]],np.c_[X[q]-.215*h[q],Y[q]+1.08*h[q],Z[q]+.03],np.c_[X[q]+.215*h[q],Y[q]+1.08*h[q],Z[q]+.03],np.c_[X[q],Y[q]+1.36*h[q],Z[q]]],np.r_[np.c_[.17*h[q],.36*h[q],.13*h[q]],np.c_[.062*h[q],.30*h[q],.075*h[q]],np.c_[.062*h[q],.30*h[q],.075*h[q]],np.c_[.215*h[q],.075*h[q],.10*h[q]]],mat('fuku3',FUKU[i],.95))
    tsubu('hito',np.c_[X,Y+1.60*h,Z],np.c_[.092*h,.122*h,.10*h],hd); tsubu('hito',np.r_[np.c_[X-.085,Y+.40*h,Z],np.c_[X+.085,Y+.40*h,Z]],np.tile(np.c_[.072*h,.42*h,.085*h],(2,1)),mat('zubon',(.07,.07,.09),.95)); tsubu('hito',np.c_[X,Y+1.45*h,Z],np.c_[.05*h,.07*h,.05*h],hd); q=r.random(n)<bou; q.any() and tsubu('hito',np.c_[X[q],Y[q]+1.69*h[q],Z[q]],np.c_[.17*h[q],.05*h[q],.17*h[q]],bo); q=~q; tsubu('hito',np.c_[X[q],Y[q]+1.63*h[q],Z[q]-.015],np.c_[.10*h[q],.11*h[q],.105*h[q]],ka)
def sutando(L=110,dan=16,yane=True,mokuzo=False,man=.88):
    """満員のスタンド"""
    c=mura(mat('kon',ro=.85),1,(.36,.35,.34),(.52,.51,.49)) if not mokuzo else mura(mat('kon',ro=.85),3,(.16,.10,.06),(.30,.20,.12)); w=mat('shiro3',(.80,.79,.76),.6); H=L/2; r=np.random.default_rng(5); X=[];Y=[];Z=[]
    for i in range(dan): y=1.1+i*.62; box(-H,H,0,y,-i*.92-.92,-i*.92,c,0); x=np.arange(-H+.4,H-.4,.56); x=x[(r.random(len(x))<man)&(np.abs((x+H)%18-9)<8.3)]; X.append(x+r.normal(size=len(x))*.07); Y.append(np.full(len(x),y)-.05); Z.append(np.full(len(x),-i*.92-.45)+r.normal(size=len(x))*.08)
    hitobito(np.concatenate(X),np.concatenate(Y),np.concatenate(Z),2,.55 if mokuzo else .15); D_=dan*.92; T_=1.1+dan*.62
    box(-H,H,0,T_+5.5,-D_-1.2,-D_-.4,c,0); [box(-H,H,T_+1.4+j*1.9,T_+2.7+j*1.9,-D_-.42,-D_-.36,mat('garasu',(.05,.07,.09),.08,spec=.9),0) for j in(0,1)]
    if yane: box(-H-2,H+2,T_+5.6,T_+6.1,-D_-3,-D_*.25,w,.05); [tube([(x,T_-1.5,-D_+1),(x,T_+5.6,-D_*.45)],.16,w) for x in np.arange(-H+5,H,9)]
    for i,x in enumerate(np.arange(-H+4,H,12)): tube([(x,T_+6,-D_*.5),(x,T_+10.5,-D_*.5)],.05,w); mesh('hata',[(x,T_+10.4-.5*(j%2)*0-(.95 if s else 0),-D_*.5+.18*math.sin(j*1.3+i)) if 0 else (x+j*.34,T_+10.4-(.95 if s else 0)-.05*j,-D_*.5+.16*math.sin(j*1.3+i)) for s in(0,1) for j in range(6)],[(j,j+1,j+7,j+6) for j in range(5)],mat('hata',((.55,.06,.05),(.85,.84,.80),(.06,.14,.36))[i%3],.8))
def halon(x,z,t='1'):
    w=mat('shiro3',(.85,.84,.82),.5); a=mat('aka3',(.60,.05,.04),.5); box(x-.10,x+.10,0,3.2,z-.10,z+.10,w,.01); [box(x-.105,x+.105,h,h+.4,z-.105,z+.105,a,.01) for h in(.4,1.2,2.0)]; lathe([(.001,.06),(.42,.05),(.42,-.05),(.001,-.06)],w,40).matrix_world=Matrix.Translation(V3(x,3.5,z))@Matrix.Rotation(math.pi/2,4,'X')
def hana2(hf,x0,x1,z0,z1,n,C,h=.16,s=.020,seed=1):
    """花畑：1つの花を花びら5枚と芯で"""
    r=np.random.default_rng(seed); x,z=r.uniform(x0,x1,n),z1-(z1-z0)*r.random(n)**1.3; y=np.array([hf(a,b) for a,b in zip(x,z)])+h*r.uniform(.65,1.25,n); w=r.integers(0,len(C),n); k=s*r.uniform(.8,1.3,n)*(1+.035*np.abs(z))
    for i,c in enumerate(C):
        q=w==i; m=mat('hana2',c,.6,sheen=.1); P=[];S=[]
        for j in range(5): a=j*1.2566+x[q]; P.append(np.c_[x[q]+np.cos(a)*k[q]*.62,y[q],z[q]+np.sin(a)*k[q]*.62]); S.append(np.c_[k[q]*.58,k[q]*.20,k[q]*.58])
        q.any() and tsubu('hana2',np.concatenate(P),np.concatenate(S),m)
    tsubu('hana2',np.c_[x,y+k*.14,z],np.c_[k*.28,k*.20,k*.28],mat('shibe',(.85,.60,.08),.7))
SAK=((.58,.33,.38),(.90,.70,.74))
def sakura(P,seed=1,h=7,hf=lambda x,z:0,num=30000,s=(.85,1.25)): mori([ki(160+seed*3+i,h,SAK,num) for i in range(2)],P,seed,s,hf)
def hanabira(n,x0,x1,z0,z1,y1=3.,c=(.95,.74,.78),seed=1,s=.0075): r=np.random.default_rng(seed); k=s*r.uniform(.6,1.3,n); tsubu('hira',np.c_[r.uniform(x0,x1,n),.05+y1*r.random(n),r.uniform(z0,z1,n)],np.c_[k*r.uniform(.5,1.2,n),k*r.uniform(.25,.9,n),k*r.uniform(.5,1.2,n)],mat('hira',c,.7))
def tori(P,y,k=.5,c=(.05,.05,.07)):
    """遠くの鳥の群れ"""
    m=mat('tori',c,.9)
    for i,(x,dy,z) in enumerate(P): t=(-.3,.1,.5,.8)[i%4]; mesh('tori',[(x-.5*k,y+dy,z),(x+.5*k,y+dy,z),(x+.1*k,y+dy+t*k*.7,z+1.1*k),(x+.1*k,y+dy+t*k*.7,z-1.1*k),(x-.15*k,y+dy,z)],[(4,1,2),(4,1,3)],m,False)
def tatsu(name,deg,mg,c0=None,**k):
    """うしろ脚で立ち上がる。体をおこし、うしろのひづめを地面に合わせる"""
    i0=len(OB); uma(name,mage=mg,**k); new=OB[i0:]; B,_,_=hone(name,0); B=B.copy(); [mageru(B,*q) for q in mg]; jt=lambda n:B[BI[n]][:,:3]@np.array(J['bones'][BI[n]][2])+B[BI[n]][:,3]; hip=(jt('femL')+jt('femR'))/2; ps=math.radians(name[5]); R0=Matrix.Translation(V3(*hip))@Matrix.Rotation(math.radians(deg),4,Vector((math.sin(ps),-math.cos(ps),0)))@Matrix.Translation(-Vector(V3(*hip))); lo=min((R0@Vector(V3(*(jt(h)-np.array([0,.05,0])))))[2] for h in('hhooL','hhooR')); M=Matrix.Translation((0,0,-lo+.03))@R0
    for o in new: o.matrix_world=M@o.matrix_world
    return M
MAE=[('humL',-22,0),('foreL',-38,0),('fcanL',88,0),('fpasL',30,0),('humR',-8,0),('foreR',-26,0),('fcanR',70,0),('fpasR',30,0)]
def hitomi_hikaru(name,mage=(),c=(1,.34,.02),k=.5,r=.0215,i=0,mv=(0,0,0),oku_=.1035):
    """瞳孔だけが光る：こげ茶の目玉に、横長の光る瞳"""
    medama(name,mage,i,mv,r,.07,oku_); o=bpy.context.scene.camera.location; co=np.array([o.x,o.z,-o.y]); m=mat('hitomi3',(0,0,0),em=k,ec=c); lw=N(m,'LayerWeight'); lw.inputs[0].default_value=.5; mr=N(m,'MapRange'); mr.inputs[1].default_value=.05; mr.inputs[2].default_value=.75; mr.inputs[3].default_value=k*1.5; mr.inputs[4].default_value=k*.12; L(m,lw.outputs['Facing'],mr.inputs[0]); L(m,mr.outputs[0],B_(m).inputs['Emission Strength'])
    for s in(-1,1):
        p=atama(name,1.255,1.822,s*(oku_-r),i,mage,mv); u=atama(name,1.255,1.822,s*.3,i,mage,mv)-p; u/=np.linalg.norm(u); d=co-p; d/=np.linalg.norm(d)
        if u@d<.15: continue
        n=u*.45+d*.75; n/=np.linalg.norm(n); up=np.array([0,1.,0]); h=np.cross(up,n); h/=np.linalg.norm(h); w=np.cross(n,h); q=p+n*r*.80; B=Matrix([[h[0],w[0],n[0],0],[-h[2],-w[2],-n[2],0],[h[1],w[1],n[1],0],[0,0,0,1]]); b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=4,radius=1,matrix=Matrix.Translation(V3(*q))@B@Matrix.Diagonal((r*.46,r*.40,r*.24,1))); me=D.meshes.new('hitomi3'); b.to_mesh(me); b.free(); me.shade_smooth(); obj('hitomi3',me,m)
def inazuma(im,u,v,u1,v1,seed=1,k=1.,w=2.2,eda=3):
    """稲光"""
    r=np.random.default_rng(seed); P=[np.array([IT.px(u),IT.py(v)],float),np.array([IT.px(u1),IT.py(v1)],float)]; d=.20
    for _ in range(8):
        Q=[P[0]]
        for a,b in zip(P,P[1:]): L_=b-a; Q+=[(a+b)/2+np.array([-L_[1],L_[0]])*r.normal()*d,b]
        P=Q; d*=.92
    P=np.array(P); X=np.concatenate([np.linspace(a,b,6) for a,b in zip(P,P[1:])]); C=np.tile(np.array([.72,.80,1.25])*k,(len(X),1)); IT.ten(im,X[:,0],X[:,1],C*1.6,w); IT.ten(im,X[:,0],X[:,1],C*.030,w*6); IT.ten(im,X[::3,0],X[::3,1],C[::3]*.0035,w*38)
    for i in range(eda): j=int(len(P)*r.uniform(.15,.7)); a=P[j]; inazuma(im,a[0]/IT.PW*1.2-.1,a[1]/IT.PH*1.2-.1,a[0]/IT.PW*1.2-.1+r.normal()*.13,a[1]/IT.PH*1.2-.1+r.uniform(.10,.28),seed*10+i,k*.42,w*.62,0)
    return im
def hibana(p,n,v=.9,seed=1,c=(1,.50,.12),k=9,s=.0022):
    """ぶつかった所から飛びちる火花：短い光の線"""
    r=np.random.default_rng(seed); a=r.normal(size=(n,3)); a[:,2]*=.45; a/=np.linalg.norm(a,axis=1)[:,None]; q0=v*r.random(n)**1.3*.75+.04; ln=v*r.uniform(.05,.28,n); m=5; t=np.linspace(0,1,m); q=q0[:,None]+ln[:,None]*t; P=np.array(p)[None,None]+a[:,None]*q[...,None]; P[...,1]-=.32*q**2; hc=D.hair_curves.new('hibana'); hc.add_curves([m]*n); P=P.reshape(-1,3); hc.points.foreach_set('position',np.c_[P[:,0],-P[:,2],P[:,1]].ravel()); hc.points.foreach_set('radius',(s*r.uniform(.5,1.3,n)[:,None]*(.25+.75*t)).ravel()); o=D.objects.new('hibana',hc); bpy.context.scene.collection.objects.link(o); hc.materials.append(mat('hibana',(0,0,0),em=k,ec=c)); o.visible_shadow=False
