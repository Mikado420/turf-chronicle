# 28場面（2回目）。寄り・斜め・低いカメラにし、向きを散らす
import sys,time; sys.path.insert(0,'/home/claude/w/b3'); import sc,lib; from sc import *
from bpy_extras.object_utils import world_to_camera_view as w2c
def yozora(stops,k=1.,ama=None,add=None,seed=1,n=2600,hk=1.,ymin=.06,sz=1.):
    def fn(x,y,z):
        a=sora_grad(y,stops)
        if ama: a=a+amano(x,y,z,*ama[0],**ama[1])*np.clip(y*6,0,1)[...,None]
        return a+add(x,y,z) if add else a
    w=sora_img(fn,k=k); n and hoshi3(n,hk,seed,ymin,sz=sz); return w
sc_uma,sc_kishu,sc_hojo,sc_maya=uma,kishu,hojo,None; UM=[];HO=[];OB=[]
JI=[None]; OBU=[]
def uma(*a,**k):
    if len(UM)==JI[0] and isinstance(a[0],tuple): a=((*a[0][:6],'鹿毛'),*a[1:])  # 主役は鹿毛で描き、あとで毛色を変える
    b=set(D.objects); o=sc_uma(*a,**k); UM.append(o[0]); q=[x for x in D.objects if x not in b]; OBU.append(q); OB.extend(q); return o
def kishu(n,iro=None):
    b=set(D.objects); h0=lib.hone
    if iro is not None:
        def h(a,i=0): B,p,o=h0(a,i); p=p.copy(); [p[7+j].__setitem__(slice(0,3),[((int(SILK[iro][j][1+2*q:3+2*q],16)/255)**2.2) for q in range(3)]) for j in range(3)]; return B,p,o
        lib.hone=h
    try: sc_kishu(n)
    finally: lib.hone=h0
    OB.extend(x for x in D.objects if x not in b)
def hojo(*a,**k): o=sc_hojo(*a,**k); HO.append(o); return o
def gamen(u,v,d):
    """画面の横u・縦v（左上が0）、カメラから d の所にある点（ゲームの座標）"""
    o=bpy.context.scene.camera; c=o.data; bpy.context.view_layer.update(); p=o.matrix_world@Vector(((u-.5+c.shift_x)*36/c.lens*d,((.5-v)*780/1688+c.shift_y)*36/c.lens*d,-d)); return (p.x,p.z,-p.y)
def waku(obs):
    bpy.context.view_layer.update(); S=bpy.context.scene; Q=[]
    for o in obs: n=len(o.data.vertices); v=np.zeros(n*3); o.data.vertices.foreach_get('co',v); v=v.reshape(-1,3)[::max(1,n//3000)]; Q.append(np.array([w2c(S,S.camera,o.matrix_world@Vector(p))[:] for p in v]))
    Q=np.concatenate(Q); return Q[:,0],1-Q[:,1]
def awase(obs,box_):
    """主役が枠（左,右,上,下）に全部入るように、画角と中心をずらす"""
    c=bpy.context.scene.camera.data; l,r_,t,b=box_
    for _ in range(3):
        x,y=waku(obs); s_=max((x.max()-x.min())/(r_-l),(y.max()-y.min())/(b-t),1.); c.lens/=s_*(1.005 if s_>1 else 1); x,y=waku(obs); dx=max(0,l-x.min())-max(0,x.max()-r_); dy=max(0,t-y.min())-max(0,y.max()-b); c.shift_x-=dx; c.shift_y+=dy*780/1688
    x,y=waku(obs); return [round(float(v),2) for v in(x.min(),x.max(),y.min(),y.max())]
def akarusa(obs,me,name):
    """小さく描いて馬の明るさを測り、補助の光を合わせる"""
    S=bpy.context.scene; co=D.collections.new('uma'); [co.objects.link(o) for o in OB]; [setattr(h.light_linking,'receiver_collection',co) for h in HO+FU]; p0,s0=S.render.resolution_percentage,S.cycles.samples; S.render.resolution_percentage,S.cycles.samples=10,4; L_=[]
    import glob,json as js; kf=W3+f'h/ho_{name}.json'; c_=[kf]+sorted(glob.glob(W3+f"h/ho_{name.split('_')[0]}_*.json"))
    for q in c_:  # 前に合わせた明るさがあれば、そこから始める
        if os.path.exists(q):
            e=js.load(open(q))
            if e['n']==len(HO) and e['me']==me: [setattr(h.data,'energy',v) for h,v in zip(HO,e['e'])]; break
    for _ in range(4):
        S.render.filepath=W3+f'o/t_{name}.png'; bpy.ops.render.render(write_still=True); a=np.asarray(PI.open(S.render.filepath).convert('RGB')).astype(float)/255; x,y=waku(obs); k=(x>0)&(x<1)&(y>0)&(y<1); g=a[(y[k]*a.shape[0]).astype(int),(x[k]*a.shape[1]).astype(int)].mean(1); m=float(np.median(g)); L_.append(round(m,2))
        if abs(m-me)<.03: break
        for h in HO: h.data.energy*=min(5,max(.3,((me+.01)/(m+.01))**1.7))
    js.dump(dict(n=len(HO),me=me,e=[h.data.energy for h in HO]),open(kf,'w'))
    S.render.resolution_percentage,S.cycles.samples=p0,s0; return L_
_cam=cam
def cam(ps,at,w,dof=None,*a,**k): _cam(tuple(map(float,ps)),tuple(map(float,at)),w,None if dof is None else tuple(map(float,dof)),*a,**k)
_b=bmesh.new(); bmesh.ops.create_icosphere(_b,subdivisions=1,radius=1); _V=np.array([v.co[:] for v in _b.verts]); _F=np.array([[v.index for v in f.verts] for f in _b.faces]); _b.free()
def tsubu(name,C,S,m):
    """小さな粒をまとめて置く（速い）。C=場所（y上）、S=大きさ (n,3)"""
    C=np.asarray(C,float); S=np.asarray(S,float); n=len(C); V=(_V[None]*S[:,None,[0,2,1]])+np.c_[C[:,0],-C[:,2],C[:,1]][:,None]; F=(_F[None]+np.arange(n)[:,None,None]*len(_V)).reshape(-1,3); me=D.meshes.new(name); me.vertices.add(n*len(_V)); me.vertices.foreach_set('co',V.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,3)); me.update(); return obj(name,me,m)
sc.tsubu=tsubu
def tobi(hf,P,n,c,s=(.003,.012),v=.5,seed=1,em=0,ec=None,d=(0,0),name='tobi',shape=1.):
    """足もとから飛ぶ粒。P=[(x,z)]、d=飛ぶ向き"""
    if not P: return
    r=np.random.default_rng(seed); C=[];S=[]
    for x,z in P:
        t=r.random(n); C.append(np.c_[x+d[0]*t*v*2+r.normal(size=n)*.06*(1+t*2),hf(x,z)+np.maximum(0,t*1.7-t*t*1.6)*v*r.uniform(.2,1.2,n)+.02,z+d[1]*t*v*2+r.normal(size=n)*.06*(1+t*2)]); R0=s[0]+(s[1]-s[0])*r.random(n)**3; S.append(np.c_[R0*(shape*r.uniform(.6,1.4,n) if shape>1 else r.uniform(.7,1.3,n)),R0,R0*(shape*r.uniform(.3,1.,n) if shape>1 else 1)])
    return tsubu(name,np.concatenate(C),np.concatenate(S),mat(name,c,.95,**(dict(em=em,ec=ec or c) if em else {})))
def ashi(name,i=0,mv=(0,0,0),lim=.3):
    """地面に近いひづめの場所"""
    B,_,_=hone(name,i); O=[]
    for l in('fhooL','fhooR','hhooL','hhooR'): M=B[BI[l]]; p=M[:,:3]@np.array(J['bones'][BI[l]][2])+M[:,3]+np.array(mv); p[1]<lim and O.append((p[0],p[2]))
    return O
def heimen(z0,x0,x1,zf,m,y=0): return mesh('men',[(x0,y,z0),(x1,y,z0),(x1,y,zf),(x0,y,zf)],[(0,1,2,3)],m,False)
def tsuki(d,r,k=7,seed=3,c=(1,.95,.84),crescent=None): pass
def a1():
    cam((-.3,1.55,3.0),(-.35,1.20,-5),7.0,(.2,1.1,-5),4); yozora([(-.2,(.004,.006,.012)),(0,(.022,.022,.036)),(.10,(.012,.017,.040)),(1,(.003,.006,.018))],1.2,seed=3,n=1500,hk=.8)
    def hf(x,z): e=max(0,-(z+7.2)); return F_(x,z)*(1 if e<4 else .4)-min(24,e*.28)+(0 if z>-420 else (-z-420)*.02)
    jime(tsuchi(),-420,420,-900,6,220,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-6,6,-10.5,2.4,320000,.12,kaze=.5); yama(-900,120,(.012,.015,.030),4,-1400,1400,kasu=(.026,.024,.036)); yama(-780,62,(.007,.009,.020),9,-1300,1300,kasu=(.022,.018,.026))
    kabe=mura(mat('kabe',ro=.8),3,(.10,.09,.08),(.22,.20,.17)); yane=mat('yane',(.035,.04,.05),.6); mado=mat('mado',(1,.66,.30),em=7,ec=(1,.56,.20)); H=[]
    for t in range(3): a=box(-4,4,-1,3,-3,3,kabe,0); b=mesh('y',[(-4.6,2.9,-3.6),(4.6,2.9,-3.6),(4.6,2.9,3.6),(-4.6,2.9,3.6),(-4.6,5,0),(4.6,5,0)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],yane,False); H.append([a,b]+[box(x,x+1.1,.9,2.0,3.0,3.06,mado,0) for x in((-3,1.8),(-1.2,),(.6,))[t]])
    for _ in range(900):
        t=R.random()**1.4; z=-95-600*t; x=R.gauss(-60-20*t,90+190*t)
        if math.sin(x*.031+z*.017)+math.sin(x*.013-z*.023)>.75: continue
        y=hf(x,z); a=R.uniform(-.5,.5)
        for o in H[R.randrange(3)]: q=o.copy(); bpy.context.scene.collection.objects.link(q); q.matrix_world=Matrix.Translation(V3(x,y,z))@Matrix.Rotation(a,4,'Z')@Matrix.Scale(1.15,4)
    for h in H:
        for o in h: o.hide_render=True
    for cl,(nn,c,e) in enumerate(((7,(1,.58,.22),26),(3,(1,.80,.56),30),(2,(.75,.88,1),22))):
        bm=bmesh.new()
        for r_ in range(nn):
            x0,x1,z0,z1=R.uniform(-240,-20),R.uniform(0,230),R.uniform(-110,-260),R.uniform(-290,-700)
            for i in range(40): t=i/39; x=x0+(x1-x0)*t+14*math.sin(t*9+r_); z=z0+(z1-z0)*t; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.16+.00062*-z,matrix=Matrix.Translation(V3(x,hf(x,z)+6,z)))
        me=D.meshes.new('li'); bm.to_mesh(me); bm.free(); obj('li',me,mat('li',(0,0,0),em=e,ec=c))
    m=('A','s',0,.75,-5.5,158,'鹿毛'); f=('F','s',1,-.75,-4.7,148,'鹿毛'); uma(m,hair=1.2,sh=dict(star=1)); uma(f,sh=dict(star=1)); area((-1.5,1.2,-13),(0,1.2,-5),1500,(1,.58,.26),9,1.5); area((3.5,4.5,-10),(0,1.3,-5),700,(.5,.66,1),3); hojo((0,1.1,-5),62,(.58,.70,1)); expo(.75); return dict(th=.6,k=(.3,.35),vig=.22)
def a2():
    cam((0,.62,2.6),(0,1.25,-6),7.4,(.1,1.4,-3.6),2.2); d=(.10,.055,-1); w=world([(-1,(.05,.03,.02)),(0,(1.4,.60,.24)),(.07,(1.0,.42,.26)),(.2,(.36,.24,.38)),(1,(.06,.10,.30))],.85); kumo(w,(1.6,.66,.36),(.30,.16,.26),.7,.45,.68,2); hi(w,d,(1,.62,.28),70,.7,.9994); sun(d,13,(1,.56,.24),1); sun((-.55,.5,.7),1.3,(.66,.74,1),20); hf=lambda x,z:F_(x,z)
    jime(tsuchi((.05,.028,.014),(.11,.065,.032)),-90,90,-160,5); kusa(hf,-6,6,-8,1.8,230000,.10,((.09,.10,.02),(.24,.20,.05),(.45,.32,.12))); kusa(hf,-50,50,-90,-8,60000,.16,((.10,.10,.02),(.24,.20,.05),(.45,.32,.12)),w=.005); C=['鹿毛','栗毛','黒鹿毛','鹿毛','栃栗毛','芦毛','鹿毛','栗毛','青鹿毛','鹿毛','栗毛','黒鹿毛','鹿毛']
    L_=[(-.15,-3.4,0),(-1.65,-4.2,3),(1.45,-4.5,5),(-.85,-5.9,6),(.75,-6.3,2),(-2.9,-5.8,7),(2.75,-6.1,1),(-1.9,-7.6,4),(1.9,-7.9,3),(0,-8.3,5),(-3.9,-8.2,0),(3.9,-8.4,6),(-2.7,-9.9,2)]
    for i,(x,z,k) in enumerate(L_): n=('A','g',k,x,z,-90+x*3.0+R.uniform(-4,4),C[i]); uma(n,fur=(150000 if i<3 else 16000),hair=1. if i<3 else .5,sh=dict(star=i%2,stripe=.016*(i%3==0),socks=[.2*(i%4==0),0,.2*(i%3==1),0]),seed=i+1); tobi(hf,ashi(n,lim=.5),40 if i<3 else 12,(.10,.055,.028),(.004,.022),.55,i+1,d=(0,-1))
    kiri(.11,(1,.70,.42),2.6,.60,bx=(-22,22,-.1,3.6,-30,-4.9)); bpy.context.scene.cycles.samples=min(60,bpy.context.scene.cycles.samples); expo(.05); return dict(th=.75,k=(.28,.34))
def a3_():
    cam((1.9,1.75,2.6),(-.55,.98,-5),7.0,(-.5,1.1,-4.9),2.8); w=world([(-1,(.55,.68,.92)),(0,(1.05,.94,.84)),(.10,(.34,.62,1.0)),(.5,(.12,.34,.82)),(1,(.05,.19,.62))],.85); kumo(w,(1.5,1.46,1.4),(.55,.66,.88),.62,.58,.74,5); sun((-.80,.24,-.42),8.5,(1,.84,.62),.7); sun((.3,.5,.8),1.0,(.70,.82,1),12)
    P=[(x,-4.75+s) for i,x in enumerate(np.arange(-.15,7,.31)) for s in((.12 if i%2 else -.12),)]+[(x,-5.75+(.17 if i%2 else -.17)) for i,x in enumerate(np.arange(1.15,8,.50))]; P=[(x-max(0,x-1.5)*.0,z+max(0,x-.5)**1.6*.16) for x,z in P]; f=ashiato(P,.085,.13); hf=lambda x,z:F_(x,z,.16,.30)+f(x,z); jime(yukimat(),-70,70,-140,6,200,.16,.30).location.z-=.03; jime(yukimat(),-6.5,7,-8.5,2.2,1000,0,.3,hf); kirakira(lambda x,z:hf(x,z)+.006,-6,6,-9,1.8,1500,10,.0022); T=[ki(i,8,((.50,.56,.60),(.80,.84,.90)),16000) for i in(3,4,5)]; mori(T,[(x+R.uniform(-1,1),-30-R.uniform(0,24)) for x in np.arange(-44,40,2.8)],3); P_=ki_kui(); saku(-26,26,-12,P_,hf=lambda x,z:F_(x,z,.16,.30)); ym=mat('kasa',(.9,.93,.98),.6)
    yama(-460,50,(.36,.50,.76),8,kasu=(.86,.88,.94)); g=lambda x,z:F_(x,z,.16,.3)
    m=('A','w',1,.55,-5.75,186,'鹿毛'); f2=('F','w',1,-.75,-4.75,182,'栗毛'); uma(m,0,(0,g(.55,-5.75)-.05,0),sh=dict(star=1),hair=1.2); uma(f2,0,(0,g(-.75,-4.75)-.05,0),sh=dict(star=1,stripe=.014)); hojo((0,1,-5),130,(.85,.92,1)); expo(-.55); return dict(th=.93,k=(.16,.18),vig=.1)
def hakucho(p,px,t,yaw,m,mk):
    """白鳥（2回目）。羽を重ねて、すき間をなくす"""
    c,s=math.cos(yaw),math.sin(yaw); W_=lambda x,y,z:(p[0]+(x*c-z*s)*px,p[1]+y*px,p[2]+(x*s+z*c)*px); n=16; v=[]; P=[(-1.46,-.03,.012),(-1.40,-.02,.040),(-1.30,.0,.058),(-1.2,0,.052),(-1.08,-.015,.040),(-.85,-.035,.045),(-.6,-.03,.066),(-.42,-.01,.115),(-.2,0,.175),(.05,-.01,.190),(.3,.0,.145),(.5,.02,.07),(.74,.03,.010)]
    for x,y,r in P: v+=[W_(x,y+math.sin(2*math.pi*j/n)*r,math.cos(2*math.pi*j/n)*r*(1 if r<.1 else 1.12)) for j in range(n)]
    o=mesh('h',v,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(P)-1) for j in range(n)],m); q=o.modifiers.new('s','SUBSURF'); q.render_levels=1; mesh('k',[W_(-1.58,-.05,0),W_(-1.42,.015,.028),W_(-1.42,.015,-.028),W_(-1.42,-.055,0)],[(0,1,2),(0,1,3),(0,2,3)],mk,False)
    for sd in(1,-1):
        def hone_(u): sp=.14+1.42*u; an=t*(.42+.50*u); return (-.24-.10*math.sin(u*2.6)+.34*u*u,.07+sp*math.sin(an*.9)+.05*math.sin(u*3.1),sd*sp*math.cos(an*.9))
        v=[];f=[]; nu=22  # 羽の付け根の、厚みのある面
        for i in range(nu+1):
            u=i/nu; a=hone_(u); w=.30*(1-.45*u); v+=[W_(a[0]-.02,a[1],a[2]),W_(a[0]+w*.3,a[1]+.030*(1-u),a[2]),W_(a[0]+w*.7,a[1]+.018*(1-u),a[2]),W_(a[0]+w,a[1]-.008,a[2]),W_(a[0]+w*.4,a[1]-.020,a[2])]
        f=[(5*i+j,5*i+(j+1)%5,5*i+5+(j+1)%5,5*i+5+j) for i in range(nu) for j in range(5)]; mesh('ue',v,f,m)
        for i in range(30):  # 風切り羽：重なりあう長い羽
            u=i/29; a=hone_(u); b=hone_(min(1,u+.03)); l=(.50-.06*u)*(1+.16*max(0,u-.55)); k=max(0,u-.50)/.5; dx,dz=math.cos(k*1.15),math.sin(k*1.15)*sd; w=.040; v=[]; side=(-dz,dx)
            for q_,ww in((0,.8),(.3,1),(.6,1),(.85,.8),(1,.18)): x=a[0]+.06+dx*l*q_; z=a[2]+dz*l*q_; y=a[1]-.010-.030*q_*q_+.0045*(i%2)+.05*t*q_*-.5; v+=[W_(x-side[0]*w*ww,y-.006,z-side[1]*w*ww),W_(x,y+.004,z),W_(x+side[0]*w*ww,y-.006,z+side[1]*w*ww)]
            mesh('ha',v,[(3*j+e,3*j+e+1,3*j+e+4,3*j+e+3) for j in range(4) for e in(0,1)],m)
def shiroi():
    m=mat('shiro',(.95,.94,.92),.62); tr=N(m,'BsdfTranslucent'); tr.inputs[0].default_value=(1,.84,.72,1); mx=N(m,'MixShader'); mx.inputs[0].default_value=.34; L(m,B_(m).outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]); return m
def a4():
    cam((-.2,.72,1.2),(-.35,1.62,-5),5.6,(.9,1.0,-4.9),3.2); w=world([(-1,(.06,.05,.08)),(0,(1.3,.68,.42)),(.08,(.98,.52,.46)),(.25,(.34,.34,.62)),(1,(.06,.11,.36))],1.); kumo(w,(1.35,.72,.60),(.36,.28,.44),.55,.52,.74,8,.7); d=(-.55,.07,-.9); hi(w,d,(1,.66,.38),55,.5); sun(d,9,(1,.62,.36),1); sun((-.5,.45,.7),1.5,(.74,.78,1),18)
    hf=lambda x,z:F_(x,z)-min(14,max(0,-(z+8))*.20); jime(tsuchi(),-260,260,-620,3,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-5,5,-10,.6,300000,.12); yama(-640,70,(.20,.16,.30),12,kasu=(.98,.58,.46)); yama(-470,30,(.11,.09,.17),15,kasu=(.55,.34,.34)); T=[ki(20+i,8) for i in range(2)]; mori(T,[(R.gauss(0,90),-120-R.uniform(0,150)) for _ in range(90)],4,(.8,1.6),hf)
    def ato(): m=shiroi(); mk=mat('kuchi',(.10,.05,.01),.4); [hakucho(gamen(.12+i*.068,.07+[.10,.05,0,.04,.08,.125,.17][i],15+abs(i-2)*.6),.52,[.9,.2,-.5,.75,-.2,.5,.95][i],.05,m,mk) for i in range(7)]
    uma(('F','s',2,.95,-4.9,141,'鹿毛'),mage=[('neck1',-14,0),('head',-38,0)],sh=dict(star=1),hair=1.3,fur=420000); hojo((.9,1.,-4.9),16,(.86,.86,1)); expo(.1); return dict(ato=ato,th=.84,k=(.22,.24),vig=.15)
def a6():
    cam((0,1.15,3.4),(0,.52,-5),7.4,(0,1.1,-5.2),4.5,up=.03); yozora([(-.3,(.008,.013,.030)),(0,(.11,.15,.27)),(.10,(.045,.070,.155)),(.45,(.012,.022,.065)),(1,(.005,.010,.036))],1.3,(((.52,.62,.36),),dict(k=.75,w=.15)),seed=5,n=7000,hk=2.2,ymin=.015); mi=mat('mizu',(.45,.55,.72),.008,spec=1.); B_(mi).inputs['Metallic'].default_value=1; q=N(mi,'TexNoise',i_Scale=1.0,i_Detail=2); tc=N(mi,'NewGeometry'); L(mi,tc.outputs['Position'],q.inputs['Vector']); b=N(mi,'Bump',i_Strength=.020,i_Distance=.05); L(mi,q.outputs[0],b.inputs['Height']); L(mi,b.outputs[0],B_(mi).inputs['Normal']); heimen(20,-400,400,-420,mi); yama(-420,13,(.010,.016,.034),21); T=[ki(25+i,7) for i in range(2)]; mori(T,[(x+R.uniform(-3,3),-190-R.uniform(0,60)) for x in np.arange(-190,190,7)],4,(.8,1.5))
    r=np.random.default_rng(2)
    for _ in range(46): x,z=r.uniform(-7,7),r.uniform(-11,.5); (abs(x)>1.9) and kusa(lambda a,b:-.03,x-.14,x+.14,z-.1,z+.1,40,.20,seed=int(r.integers(1e6)),kaze=0)
    uma(('A','s',1,.75,-5.5,172,'鹿毛'),hair=1.1,sh=dict(star=1)); uma(('F','s',1,-.72,-4.9,20,'鹿毛'),sh=dict(star=1),mage=[('neck1',-10,0)]); area((-3,5,-13),(0,1,-5),1200,(.60,.76,1),5); area((5,3,-9),(0,1,-5),170,(.55,.72,1),3); hojo((0,1,-5),85,(.62,.74,1)); expo(.95); return dict(th=.6,k=(.28,.28))
def maboroshi(name,i=0,mv=(0,0,0),c=(1,.60,.18),k=3.,nori=True,n=500,mi=.10):
    """光でできた馬（2回目）。ふちが強く光り、毛も光の筋"""
    B,pal,o=hone(name,i); m=D.materials.new('mabo'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); out=N(m,'OutputMaterial'); em=N(m,'Emission'); em.inputs[0].default_value=col(c); tr=N(m,'BsdfTransparent'); lw=N(m,'LayerWeight'); lw.inputs[0].default_value=.5; mx=N(m,'MixShader'); p=N(m,'Math',operation='POWER'); p.inputs[1].default_value=2.4; L(m,lw.outputs['Facing'],p.inputs[0]); a=N(m,'MapRange'); a.inputs[3].default_value=mi; a.inputs[4].default_value=.85; L(m,p.outputs[0],a.inputs[0]); L(m,a.outputs[0],mx.inputs[0]); s=N(m,'MapRange'); s.inputs[3].default_value=.35*k; s.inputs[4].default_value=2.6*k; L(m,p.outputs[0],s.inputs[0]); L(m,s.outputs[0],em.inputs[1]); L(m,tr.outputs[0],mx.inputs[1]); L(m,em.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],out.inputs[0])
    for q in(('body0','jock0') if nori else('body0',)):
        u=MS[q]; P=skin(u,B)+np.array(mv); ob=mesh(q,P.tolist(),u['f'].tolist(),m); w=ob.modifiers.new('w','WELD'); w.merge_threshold=.0006; z=ob.modifiers.new('s','SUBSURF'); z.render_levels=z.levels=2
        if q=='body0': im=N(m,'NormalMap'); im.inputs[0].default_value=0
    h=ke(B,pal,mv,1.,3,1 if name[1]=='g' else 0); h.data.materials.clear(); h.data.materials.append(mat('kehi',(0,0,0),em=k*1.1,ec=c)); r=np.random.default_rng(4); P=skin(MS['body0'],B)+np.array(mv); bm=bmesh.new(); f=B[BI['spine']][:,0]; f=f/np.linalg.norm(f)
    for _ in range(n): q=P[r.integers(len(P))]-f*abs(r.normal())*(.9 if name[1]=='g' else .12)+r.normal(size=3)*.06; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.002+.005*r.random()**3,matrix=Matrix.Translation(V3(*q)))
    me=D.meshes.new('hi'); bm.to_mesh(me); bm.free(); obj('hi',me,mat('hi',(0,0,0),em=k*5,ec=c))
YK=[(-1,(.05,.05,.05)),(0,(1.0,.52,.28)),(.09,(.62,.42,.44)),(.30,(.20,.26,.50)),(1,(.06,.12,.36))]
def a7():
    cam((1.9,.80,1.6),(-.55,1.18,-5),6.6,(.55,1.0,-4.3),2.4); nohara(YK,((1.15,.72,.50),(.34,.28,.40),.6,.46,.70,4),(-.62,.16,.55),3.6,(1,.66,.38),num=340000); yama(-430,70,(.16,.18,.30),31,kasu=(.80,.48,.34)); f=('K','g',2,.45,-4.0,186,'鹿毛'); uma(f,sh=dict(star=1,stripe=.014),fur=400000); tobi(lambda x,z:0,ashi(f),90,(.10,.13,.04),(.003,.010),.45,2,d=(1,0),shape=2.5); maboroshi(('R','g',1,-.55,-6.3,184,'鹿毛'),k=1.6,mi=.14); area((-.6,1.9,-5.4),(.5,.9,-4.0),60,(1,.62,.22),1.6); hojo((.3,1,-4.3),26,(1,.90,.80)); expo(-.15); return dict(th=.72,k=(.35,.36),vig=.25)
def a9():
    lib.KE_=.55; n=('F','s',1,0,-5,-140,'鹿毛'); mg=[('neck1',-6,0)]; f=atama(n,1.235,1.79,0,mage=mg); cam((f[0]-.25,f[1]-.02,f[2]+1.5),(f[0]-.20,f[1]-.02,f[2]),1.28,atama(n,1.24,1.80,.08,mage=mg),2.4,up=.03); yozora([(-.3,(.010,.014,.03)),(0,(.12,.14,.26)),(.15,(.045,.066,.16)),(1,(.006,.013,.05))],1.,seed=8,n=900,hk=.5)
    bm=bmesh.new(); c0=np.array(gamen(.17,.27,16)); rr=1.15; N_=64; o=[]; 
    for i in range(N_+1): a=-math.pi/2+math.pi*i/N_; o.append((rr*math.cos(a),rr*math.sin(a),rr*.52*math.cos(a)))
    v=[];
    for x,y,x2 in o: q=lambda u,w:(c0[0]+(u*math.cos(.5)-w*math.sin(.5)),c0[1]+(u*math.sin(.5)+w*math.cos(.5)),c0[2]); v+=[q(-x,y),q(-x2,y)]
    t=mesh('tsuki',v,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(N_)],mura(mat('ts',(0,0,0),em=3.2,ec=(1,.93,.78)),3,(0,0,0),(0,0,0)),False); t.visible_diffuse=False
    uma(n,sh=dict(star=-1.45),fur=620000,sub=3,hair=1.1,mage=mg); me_hikari(n,mg,r=.0034); hojo(f,9,(.84,.90,1),(-1.3,.7,1.6),.6); area((f[0]+1.3,f[1]+.7,f[2]-1.2),f,15,(.58,.74,1),.8); area((f[0]+.5,f[1]+.1,f[2]+1.6),f,1.6,(1,.92,.84),.5); expo(1.1); return dict(th=.78,k=(.22,.24),vig=.2)
def a10():
    cam((-.5,.95,2.6),(-.6,1.45,-5),6.8,(.2,1.1,-5.2),3.4); yozora([(-.3,(.010,.008,.018)),(0,(.050,.030,.062)),(.16,(.022,.018,.050)),(.5,(.010,.014,.045)),(1,(.005,.009,.034))],1.25,add=lambda x,y,z:orora(x,y,z,.20,.56),seed=12,n=3000,hk=.9); P=[(x,-5.5+(.17 if i%2 else -.17)+(x-.9)*.10) for i,x in enumerate(np.arange(1.5,8,.5))]+[(x,-4.75+(.11 if i%2 else -.11)+(x)*.12) for i,x in enumerate(np.arange(-.2,8,.33))]; f=ashiato(P,.085,.12); g=lambda x,z:F_(x,z,.16,.3); hf=lambda x,z:g(x,z)+f(x,z); jime(yukimat(),-120,120,-240,5,330,.16,.3).location.z-=.03; jime(yukimat(),-6,7,-9,1.6,900,0,.3,hf); kirakira(lambda x,z:hf(x,z)+.006,-6,6,-10,1.5,700,5,.0022,c=(1,.62,.66))
    m=mura(mat('yamayuki',(.7,.75,.85),.8),.05,(.06,.06,.08),(.80,.84,.92),coord='Object',lo=.30,hi=.48,bump=.3,bs=.4,dist=2); n=420; Xs=np.linspace(-620,620,n); Zs=np.linspace(-250,-560,90); v=[(x,max(0,(1-abs(z+430)/190))*(44*(.45+.75*(noise.ridged_multi_fractal(Vector((x/190,z/190,4)),1,2.1,8,1,2)*.45)))-2,z) for z in Zs for x in Xs]; mesh('ym',v,[(i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j) for i in range(89) for j in range(n-1)],m); T=[ki(50+i,9,karete=True) for i in range(3)]; mori(T,[(x+R.uniform(-2,2),-60-R.uniform(0,50)) for x in np.arange(-70,70,3.4)],6)
    uma(('A','s',0,.95,-5.5,188,'鹿毛'),0,(0,g(.95,-5.5)-.05,0),hair=1.2,mage=[('neck1',-10,0)],sh=dict(star=1)); uma(('F','s',2,-.55,-4.75,196,'鹿毛'),0,(0,g(-.55,-4.75)-.05,0),mage=[('neck1',-22,0),('head',-8,0)]); area((-6,9,-15),(0,1,-5),110,(1,.16,.20),8); area((6,7,-13),(0,1,-5),200,(1,.24,.34),6); hojo((0,1,-5),85,(.66,.76,1)); sun((.35,.6,.6),.55,(.42,.62,1),3); expo(.5); return dict(th=.74,k=(.28,.34),vig=.22)
def hana(x,z,y,R_,tilt,yaw,M,seed,ha=True):
    """福寿草（2回目）。花びらは面を分けて薄く丸く、葉は羽のように切れこむ"""
    r=random.Random(seed); mt=Matrix.Translation(V3(x,y,z))@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(tilt,4,'X')
    for ring,(n,l,w,up) in enumerate(((10,1.0,.40,.20),(10,.95,.39,.38),(8,.80,.37,.62),(6,.62,.33,.90))):
        for i in range(n):
            a=2*math.pi*(i+ring*.5)/n+r.gauss(0,.05); L_=R_*l*r.uniform(.94,1.05); v=[]; u_=up+r.gauss(0,.06); tw=r.gauss(0,.12)
            for j in range(13):
                t=j/12; s=.07*R_+L_*(t*math.cos(u_)-.06*t*t*math.sin(u_)); h=L_*(math.sin(u_)*t+.16*t*t-.20*t**4); ww=R_*w*.5*(math.sin(math.pi*min(1,t*.80+.10))**.62)*(1 if j<11 else (.80 if j<12 else .42))
                for q in np.linspace(-1,1,9): py=q*ww; pz=h+R_*.075*q*q*(1-t*.2)+R_*.008*math.cos(q*14)*t+tw*py; v.append(tuple(mt@Vector((s*math.cos(a)-py*math.sin(a),s*math.sin(a)+py*math.cos(a),pz+ring*.006*R_))))
            me=D.meshes.new('hb'); me.from_pydata(v,[],[(j*9+k,j*9+k+1,j*9+k+10,j*9+k+9) for j in range(12) for k in range(8)]); me.shade_smooth(); obj('hb',me,M[0])
    bm=bmesh.new(); hc=[]
    for i in range(150): a=r.uniform(0,6.28); q=R_*.26*math.sqrt(r.random()); h=R_*(.22+.12*r.random()-.10*(q/R_/.26)**2); p=mt@Vector((q*math.cos(a),q*math.sin(a),h)); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=R_*.019,matrix=Matrix.Translation(p)@Matrix.Scale(1.6,4,Vector((0,0,1)))); hc.append([mt@Vector((q*.5*math.cos(a),q*.5*math.sin(a),0)),p])
    bmesh.ops.create_icosphere(bm,subdivisions=3,radius=R_*.10,matrix=mt@Matrix.Translation((0,0,R_*.16))); me=D.meshes.new('ob'); bm.to_mesh(me); bm.free(); me.shade_smooth(); obj('ob',me,M[1])
    if ha:
        V=[];F=[]
        for i in range(13):  # 羽のような葉
            a=i/13*6.283+r.gauss(0,.15); l=R_*r.uniform(1.0,1.5); o=Vector(V3(x,y-R_*.42,z)); d=Vector((math.cos(a),math.sin(a),0)); sd=Vector((-d.y,d.x,0))
            for j in range(3,15):
                t=j/14; c=o+d*l*t+Vector((0,0,l*(.42*t-.55*t*t)))
                for s in(-1,1):
                    for b in range(3): ln=l*.24*(1-t*.75)*(1-.22*b); dr=(sd*s*(1-.18*b)+d*(.55+.35*b)).normalized(); e=c+dr*ln+Vector((0,0,ln*(.15-.1*b))); wv=dr.cross(Vector((0,0,1))).normalized()*l*.011; k=len(V); V+=[tuple(c-wv*.5),tuple(c+wv*.5),tuple(c+(e-c)*.55+wv),tuple(e),tuple(c+(e-c)*.55-wv)]; F.append((k,k+1,k+2,k+3,k+4))
        me=D.meshes.new('ha'); me.from_pydata(V,[],F); obj('ha',me,M[2]); tube([(x,y-R_*1.3,z),(x+R_*.02,y-R_*.6,z),(x,y+.01,z)],R_*.075,M[2])
def a12():
    cam((.05,.30,1.0),(.02,.44,-5),4.0,(-.55,.30,-1.05),5.0,up=.075); w=world([(-1,(.55,.66,.88)),(0,(1.05,.94,.82)),(.15,(.56,.76,1.0)),(1,(.14,.36,.85))],.85); hi(w,(-.5,.35,-.8),(1,.9,.7),14,.25); sun((-.6,.38,-.45),7,(1,.86,.64),1.0); sun((-.2,.6,.8),1.5,(.82,.9,1),15); F2=[(-.30,-1.00,.105,.90,.05),(.10,-1.45,.085,.75,-.3),(-.70,-1.75,.085,.70,.5),(.40,-1.25,.055,.6,-.6)]; g=lambda x,z:F_(x,z,.07,.5)
    def hf(x,z): q=min(math.hypot(x-a,z-b)/(r*1.5) for a,b,r,*_ in F2); return g(x,z)+.03-.09*(1-min(1,max(0,(q-.5)/.6)))+.012*math.exp(-((q-1.25)/.2)**2)
    jime(yukimat(),-40,40,-90,1.2,80,.07,.5); jime(yukimat(),-2.4,2.4,-4.8,.1,700,0,.5,lambda x,z:hf(x,z)+.004*noise.noise(Vector((x*26,z*26,1)))+.0015*noise.noise(Vector((x*90,z*90,1)))); kirakira(lambda x,z:hf(x,z)+.003,-2,2,-4,-.2,700,12,.0008)
    M=[mat('hb',(.94,.56,.012),.30,sheen=.2,coat=.25),mat('ob',(.80,.46,.02),.7),mat('ha',(.075,.16,.022),.5)]; m=M[0]; tr=N(m,'BsdfTranslucent'); tr.inputs[0].default_value=(1,.62,.02,1); mx=N(m,'MixShader'); mx.inputs[0].default_value=.32; L(m,B_(m).outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]); [hana(a,b,hf(a,b)+r_*(1.75 if i==0 else 1.7),r_,t,y,M,i+3) for i,(a,b,r_,t,y) in enumerate(F2)]
    uma(('F','s',1,1.05,-6.4,-142,'栗毛'),0,(0,g(.95,-5.6)-.04,0),fur=260000,sh=dict(star=1),mage=[('neck1',10,0)]); T=[ki(60+i,8,((.50,.56,.58),(.78,.82,.86)),12000) for i in range(2)]; mori(T,[(x,-26-R.uniform(0,10)) for x in np.arange(-26,26,3)],7); saku(-20,20,-12,ki_kui()); hojo((.8,.8,-6),15,(1,.97,.92),(-.5,1.2,2.5),1.5); expo(-.35); return dict(th=.93,k=(.15,.16),vig=.1)
def me_hikari(name,mage=(),i=0,mv=(0,0,0),r=.0028,k=7):
    for s in(-1,1): tsubu('hl',[atama(name,1.262,1.832,s*.1035,i,mage,mv)],[[r]*3],mat('hl',(0,0,0),em=k,ec=(1,.97,.92)))
def medama(name,mage=(),i=0,mv=(0,0,0),r=.0195,hl=.16,oku=.1045):
    """黒くつやのある目玉と、小さな光"""
    o=bpy.context.scene.camera.location
    for s in(-1,1):
        p=atama(name,1.255,1.822,s*(oku-r),i,mage,mv); u=atama(name,1.255,1.822,s*.188,i,mage,mv)-p; u/=np.linalg.norm(u); d=np.array([o.x,o.z,-o.y])-p; d/=np.linalg.norm(d); h=u*.55+d*.75+np.array([0,.45,0]); h/=np.linalg.norm(h)
        for n,q,R_,m in(('me',p,r,mat('kuromе',(.012,.006,.003),.06,spec=.8)),('hl',p+h*r*.97,r*hl,mat('hl',(0,0,0),em=3,ec=(1,.97,.92)))): b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=4,radius=R_,matrix=Matrix.Translation(V3(*q))); me=D.meshes.new(n); b.to_mesh(me); b.free(); me.shade_smooth(); obj(n,me,m)
def hikaru_me(name,mage=(),c=(1,.50,.10),k=2.2,i=0,mv=(0,0,0),r=.0195):
    """暗がりで光る目：黒い目玉の奥が、やわらかく光る"""
    medama(name,mage,i,mv,r); m=mat('mek',(.006,.004,.003),.06,spec=.8,em=1,ec=c); w=N(m,'LayerWeight'); w.inputs[0].default_value=.5; f=N(m,'Math',operation='SUBTRACT'); f.inputs[0].default_value=1; L(m,w.outputs['Facing'],f.inputs[1]); q=N(m,'Math',operation='POWER'); q.inputs[1].default_value=6.; L(m,f.outputs[0],q.inputs[0]); t=N(m,'Math',operation='MULTIPLY'); t.inputs[1].default_value=k; L(m,q.outputs[0],t.inputs[0]); L(m,t.outputs[0],B_(m).inputs['Emission Strength'])
    for o in D.objects:
        if o.name.split('.')[0]=='me' and o.data.materials and o.data.materials[0].name.startswith('kuro'): o.data.materials.clear(); o.data.materials.append(m)
def a17():
    m=('A','s',0,-.95,-5.5,-52,'鹿毛'); f=('F','s',1,.60,-4.55,-120,'鹿毛'); mg=[('neck1',16,0),('head',-2,0)]; fg=[('neck1',-8,0)]; a=atama(m,1.25,1.72,0,mage=mg); b=atama(f,1.25,1.72,0,mage=fg); c=(a+b)/2; cam((c[0]-.05,c[1]+.02,c[2]+3.0),(c[0]-.02,c[1]-.02,c[2]),2.35,(b[0],b[1],b[2]+.05),3.5,up=.03); world([(-1,(.002,.002,.003)),(1,(.010,.012,.018))],1.); umaya(-4,4,-7.4); wara(lambda x,z:0,-3,3,-7,-3,26000)
    it=mura(mat('to2',ro=.6),3,(.11,.062,.030),(.19,.115,.058),bump=.2,dist=.004); [box(-3.2,-.02,1.16-h-.155,1.16-h,-4.50,-4.45,it,.008) for h in np.arange(.06,1.1,.165)]; box(-3.2,.02,1.11,1.17,-4.54,-4.42,it,.012); box(-.06,.06,-.1,1.9,-4.56,-4.44,it,.012); area((-1.2,2.3,-2.2),(-1.2,.9,-4.5),16,(1,.74,.50),1.2)
    uma(m,sub=3,fur=420000,hair=.7,mage=mg); uma(f,sub=3,fur=420000,mage=fg); hikaru_me(m,mg,c=(1,.36,.04),k=.26); hikaru_me(f,fg,c=(1,.36,.04),k=.15,r=.0140); area((2.8,2.0,-3.2),c,3,(1,.55,.26),1.6); area((-2.9,1.9,-3.4),c,2,(.42,.60,1),1.6); hojo(c,10,(.80,.82,.95),(-.6,1.2,3.4),1.4); expo(.75); return dict(th=.66,k=(.35,.35),vig=.35)
def a20():
    cam((-3.4,.70,1.2),(-.25,1.38,-5),5.6,(-.9,1.5,-4.4),2.2); hf=nohara(YU,((1.3,1.15,.95),(.55,.56,.66),.6,.46,.70,14),(-.62,.34,.60),5.5,(1,.82,.58),sak=None,mor=True,seed=3,num=300000); sun((.6,.25,-.8),4,(1,.72,.44),1); m=mat('shiro',(.85,.85,.84),.35); z=-8.4; tube([(-30,1.12,z),(30,1.12,z)],.055,m); [tube([(x,0,z+.25),(x,.8,z+.12),(x,1.1,z)],.035,m) for x in np.arange(-28,29,2.2)]
    a=('R','g',0,-.05,-4.4,183,'栗毛'); b=('R','g',1,-.55,-5.75,182,'芦毛'); uma(a,sh=dict(star=1,stripe=.016,socks=[0,0,.2,0]),fur=340000); kishu(a,3); uma(b,fur=260000); kishu(b,0); [tobi(hf,ashi(n,lim=.5),170,(.16,.12,.06),(.003,.016),.7,i+1,d=(1,0),shape=2) for i,n in enumerate((a,b))]; hojo((-.6,1.2,-5),45,(1,.94,.86),(-4,1.6,5)); expo(.05); return dict(th=.82,sepia=1.,vig=.55,grain=.022)
def a22():
    cam((.2,.55,1.0),(.35,2.02,-5),6.0,(-.95,1.0,-5),5); C=dir_((.24,.50,-.9)); e1=dir_(np.cross([0,1,0],C)); e2=np.cross(C,e1); a0=.38; sp=.060; u=lambda p,q:C+e1*(-(p*math.cos(a0)-q*math.sin(a0)))*sp+e2*((p*math.sin(a0)+q*math.cos(a0)))*sp
    yozora([(-.3,(.010,.012,.03)),(0,(.12,.10,.17)),(.06,(.085,.095,.20)),(.22,(.050,.075,.20)),(1,(.006,.015,.060))],1.1,(((.9,.15,.45),),dict(k=.10)),seed=21,n=2600,hk=.22,ymin=.10)
    def ato():
        for p,q,r_,e,c in((-1,.25,14,150,(.74,.87,1.25)),(0,0,14,150,(.74,.87,1.25)),(1,-.25,14,150,(.74,.87,1.25)),(-1.5,-3.0,10,22,(1.3,.66,.36)),(2.0,-2.6,7,13,(.8,.9,1.2)),(-1.9,2.7,7,13,(.8,.9,1.2)),(1.5,3.0,10,22,(.7,.84,1.3))): v=gamen(.70+p*.056,.225+q*.055,4000); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=r_*.8,matrix=Matrix.Translation(V3(*v))); me=D.meshes.new('mi'); bm.to_mesh(me); bm.free(); o=obj('mi',me,mat('mi',(0,0,0),em=e,ec=c)); o.visible_diffuse=False
    hf=lambda x,z:F_(x,z)-min(16,max(0,-(z+8))*.18); jime(tsuchi(),-260,260,-620,3,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-5,5,-10,.5,300000,.12); yama(-620,80,(.040,.044,.095),14,kasu=(.24,.17,.21)); yama(-450,34,(.018,.020,.048),19,kasu=(.09,.075,.12)); T=[ki(30+i,8) for i in range(2)]; mori(T,[(R.gauss(0,100),-130-R.uniform(0,150)) for _ in range(110)],4,(.8,1.6),hf); uma(('F','s',0,-.95,-5,38,'鹿毛'),mage=[('neck1',-14,0),('head',-42,0)],hair=1.3,fur=420000,sh=dict(star=1)); area((4,6,-10),(-1,1.1,-5),420,(.64,.80,1),4); hojo((-1,1.,-5),40,(.62,.74,1)); area((-5,1.2,-9),(-1,1,-5),110,(1,.62,.52),4,1); expo(.8); return dict(ato=ato,th=.62,k=(.4,.36))
def a23():
    f=('F','s',1,-1.05,-4.9,-4,'青毛'); m=('G','s',0,1.35,-5.2,184,'白毛'); mg=[('neck1',34,0),('neck2',8,0),('head',-20,0)]; fg=[('neck1',-10,0)]; b=atama(f,1.42,1.53,0,mage=fg)
    G=min(np.arange(0,60,1.),key=lambda g0:abs(atama(m,1.42,1.53,0,mage=[('neck1',g0,0),('neck2',4,0),('head',-g0*.55,0)])[1]-b[1]-.03)); mg=[('neck1',G,0),('neck2',4,0),('head',-G*.55,0)]; a=atama(m,1.42,1.53,0,mage=mg); dv=b-a+np.array([.10,0,0]); mv=(dv[0],0,dv[2]); mid=b; cam((mid[0]-.9,1.10,-1.0),(mid[0]+.18,1.02,-5),3.9,(mid[0],mid[1],mid[2]+.05),2.6)
    nohara([(-1,(.1,.1,.1)),(0,(1.15,.92,.66)),(.12,(.64,.76,.95)),(.5,(.18,.40,.86)),(1,(.10,.26,.66))],((1.5,1.35,1.2),(.62,.66,.80),.7,.50,.70,3),(-.75,.26,.15),6,(1,.80,.54),seed=4,sak=-10.5,num=300000,hk=(-.62,.30,-.9)); sun((.5,.35,-.75),3.2,(1,.82,.58),1); mg[0]=(mg[0][0]+math.degrees(math.atan2(a[1]-b[1],.95)),0) if 0 else mg[0]; uma(m,0,mv,hair=1.1,fur=420000,mage=mg,tint=(.80,.79,.78)); uma(f,tint=(.9,.9,.95),fur=420000,mage=fg,hair=1.2); hojo(mid,7,(1,.96,.9),(-.8,1.4,3),1.5); expo(-.35); return dict(th=.92,k=(.18,.2),vig=.14)
def a24():
    n=('K','g',3,-.05,-3.7,-122,'栗毛'); cam((-.1,.72,1.4),(0,1.02,-5),5.6,(-.3,1.0,-3.4),2.2); world([(-1,(.3,.32,.33)),(0,(.95,.98,1.0)),(1,(.85,.92,1.0))],.62); sun((.45,.42,-.78),9,(1,.93,.78),2.5); sun((-.7,.4,.5),1.2,(.9,.95,1),10); hf=lambda x,z:F_(x,z); jime(tsuchi(),-60,60,-90,4); kusa(hf,-6,6,-9,1.2,340000,.12); kusa(hf,-25,25,-36,-8,90000,.16,w=.004); saku(-16,16,-10,ki_kui(),hf=hf); T=[ki(70+i,8) for i in range(3)]; mori(T,[(x,-16-R.uniform(0,9)) for x in np.arange(-18,18,3.2)],8); uma(('A','w',2,1.9,-8.2,-128,'鹿毛'),fur=80000); uma(n,sh=dict(star=1,stripe=.016),fur=460000); tobi(hf,ashi(n,lim=.45),190,(.60,.66,.66),(.0010,.0045),.55,3,d=(.5,-.9)); tobi(hf,ashi(n,lim=.45),60,(.07,.09,.03),(.003,.010),.5,5,d=(.5,-.9),shape=3); kiri(.16,(1,1,1),5.0,.35,bx=(-30,30,-.2,8,-44,-4.3)); kiri(.10,(1,1,1),.9,.35,'fog2',bx=(-6,6,-.05,.9,-4.25,-2.2)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); expo(.1); return dict(th=.93,k=(.18,.25),vig=.1)
def a25():
    n=('K','g',2,-.95,-3.9,-146,'栗毛'); m=('A','g',1,1.35,-6.0,-150,'鹿毛'); cam((-.7,.62,1.5),(.05,1.12,-5),6.0,(-1.0,1.,-3.7),2.4); hf=nohara([(-1,(.1,.12,.08)),(0,(.95,.98,.98)),(.12,(.44,.72,1.05)),(.5,(.10,.35,.92)),(1,(.05,.21,.70))],((1.6,1.55,1.5),(.66,.74,.88),.62,.52,.68,6),(-.72,.42,.35),8.5,(1,.87,.64),seed=5,gr=((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)),mor=((.045,.11,.015),(.14,.26,.04)),hk=(-.5,.8,-.6)); tanpopo(hf,2400,-6,6,-16,.9); tanpopo(hf,60,-1.9,1.9,-.6,.75,7); yama(-430,75,(.20,.34,.50),41,kasu=(.72,.86,.95)); sun((.6,.4,-.7),3.0,(1,.92,.76),2); uma(m,fur=260000,sh=dict(star=1)); uma(n,sh=dict(star=1,stripe=.014),fur=440000); [tobi(hf,ashi(q,lim=.4),70,(.10,.18,.04),(.002,.009),.4,i+1,d=(.8,-.5),shape=3) for i,q in enumerate((n,m))]; hojo((0,1,-4.5),20,(1,1,1)); expo(-.15); return dict(th=.92,k=(.16,.18),vig=.1)
def a26():
    f=('F','s',1,-1.0,-5,2,'黒鹿毛'); g_=('F','s',2,1.0,-4.9,178,'栗毛'); fg=[]; gg=[]; a=atama(f,1.42,1.53,0,mage=fg); b=atama(g_,1.42,1.53,0,mage=gg); mv=(a[0]-b[0]+.135,0,a[2]-b[2]); cam((a[0]-.35,1.02,-1.5),(a[0]+.05,.92,-5),3.5,(a[0],a[1],a[2]),3.,up=.05); world([(-1,(.01,.008,.006)),(1,(.022,.020,.020))],1.); k=umaya(-5,5,-7.4); wara(lambda x,z:.02,-5,5,-7.3,.5,120000,.24); wara(lambda x,z:.05,-5,5,-7.3,-6.4,30000,.24,3); g=mat('kane',(.10,.09,.08),.35,metal=1); lx,ly,lz=gamen(.5,.125,4.9); tube([(lx,ly+1.3,lz),(lx,ly+.15,lz)],.008,g); lathe([(.02,.20),(.055,.19),(.15,.10),(.16,.085),(.155,.085)],g,loc=(lx,ly-.03,lz)); bu=bmesh.new(); bmesh.ops.create_icosphere(bu,subdivisions=3,radius=.055); me=D.meshes.new('b'); bu.to_mesh(me); bu.free(); q=obj('b',me,mat('b',(1,.7,.35),em=9,ec=(1,.62,.26))); q.location=V3(lx,ly,lz); q.visible_diffuse=False; lamp((lx,ly-.06,lz),48,(1,.64,.32),.06); hojo(a,30,(1,.76,.52),(-.5,1.5,3),1.2); area((-3.4,1.8,-3.4),a,10,(.5,.64,1),1.2)
    for s in(-1,1):
        for y in(.25,.55,.85,1.15): box(s*2.6-.9,s*2.6+.9,y,y+.13,-7.2,-7.15,k,.01)
        tube([(s*3.0,1.9,-7.1),(s*3.02,1.75,-7.05),(s*3.0,1.45,-7.05),(s*2.94,1.25,-7.05)],.012,mat('nawa',(.35,.26,.14),.9))
    uma(g_,0,mv,sh=dict(star=1),hair=.8,mage=gg,fur=440000); uma(f,mage=fg,fur=440000,hair=.8); me_hikari(f,fg); me_hikari(g_,gg,0,mv); expo(.15); return dict(th=.78,k=(.28,.3),vig=.3)
def b1():
    n=('Y','s',1,.95,-5,163,'鹿毛'); cam((-.5,.62,1.2),(-.15,1.80,-5),6.2,atama(n,1.2,1.8,0),4); yozora([(-.3,(.006,.007,.014)),(0,(.060,.052,.085)),(.2,(.022,.024,.055)),(1,(.005,.008,.026))],1.,seed=31,n=260,hk=.3); hf=lambda x,z:F_(x,z)-min(24,max(0,-(z+7.5))*.24); jime(tsuchi(),-300,300,-700,3,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-5,5,-10,.8,300000,.13); yama(-700,60,(.012,.013,.026),33); li=bmesh.new(); r=np.random.default_rng(5)
    for _ in range(420): t=r.random()**1.5; z=-110-420*t; x=r.normal(-60,110+90*t); bmesh.ops.create_icosphere(li,subdivisions=1,radius=.16-.0006*z,matrix=Matrix.Translation(V3(x,hf(x,z)+3,z)))
    me=D.meshes.new('li'); li.to_mesh(me); li.free(); obj('li',me,mat('li',(0,0,0),em=14,ec=(1,.60,.28))); ato=lambda:(hanabi(gamen(.25,.36,172),26,(1,.24,.12),1,260,26,(1,.70,.22)), hanabi(gamen(.55,.20,225),19,(1,.60,.18),2,190,24), hanabi(gamen(.07,.22,260),24,(.24,.42,1),3,190,24), hanabi(gamen(.90,.20,260),17,(.24,1,.48),4,150,22))
    uma(n,hair=1.3,mage=[('neck1',-10,0),('head',-30,0)],fur=440000,sh=dict(star=1)); area((-5,7,-11),(.9,1.5,-5),620,(1,.40,.20),4); area((5,8,-12),(.9,1.5,-5),260,(1,.70,.34),4); area((-5.5,2.5,1.5),(.9,1.4,-5),120,(1,.56,.36),2.5); hojo((.9,1.3,-5),50,(1,.66,.50)); expo(.45); return dict(ato=ato,th=.66,k=(.34,.42))
def hanabi(p,R_,c,seed,n=150,tail=18,c2=None):
    r=np.random.default_rng(seed); X=[];W_=[];C=[]
    for i in range(n): v=r.normal(size=3); v/=np.linalg.norm(v); s=R_*r.uniform(.92,1.05)*(1 if c2 is None or i%2 else .56); t=np.linspace(.22,1,tail); X.append(np.array(p)+v*s*(1-(1-t)**2)[:,None]-np.array([0,1,0])*(R_*.16*t**2)[:,None]); W_.append((.10+.55*((t-.2)/.8)**1.5+.9*(np.arange(tail)==tail-1))*R_*.0026); C.append(np.array(c if (c2 is None or i%2) else c2))
    hc=D.hair_curves.new('hanabi'); hc.add_curves([tail]*n); P=np.concatenate(X); hc.points.foreach_set('position',np.c_[P[:,0],-P[:,2],P[:,1]].ravel()); hc.points.foreach_set('radius',np.concatenate(W_)); at=hc.attributes.new('iro','FLOAT_COLOR','CURVE'); at.data.foreach_set('color',np.c_[np.array(C),np.ones(n)].ravel()); o=D.objects.new('hanabi',hc); bpy.context.scene.collection.objects.link(o); m=mat('hanabi',(0,0,0)); q=N(m,'Attribute',attribute_name='iro'); L(m,q.outputs[0],B_(m).inputs['Emission Color']); h=N(m,'HairInfo'); mr=N(m,'MapRange'); mr.inputs[3].default_value=.8; mr.inputs[4].default_value=9; L(m,h.outputs['Intercept'],mr.inputs[0]); L(m,mr.outputs[0],B_(m).inputs['Emission Strength']); hc.materials.append(m)
def b2():
    cam((0,15.0,-5.35),(0,0,-5.6),14.6,up=.045); world([(-1,(.5,.6,.8)),(0,(.9,.84,.80)),(1,(.30,.50,.95))],.75); sun((.70,.42,-.40),6.5,(1,.84,.62),.8); r=np.random.default_rng(3); cx,cz,R_=0,-5.6,2.45; P=[];A=[]
    for lap in range(5):
        ph=r.uniform(0,6); rr=R_+r.normal()*.14
        for i in range(44): a=ph+2*np.pi*i/44+r.normal()*.02; q=rr+(.12 if i%2 else -.12)+r.normal()*.05; P.append((cx+q*math.cos(a),cz+q*math.sin(a))); A.append(a-np.pi/2+r.normal()*.1)
    for i in range(9): P.append((cx+R_+.3+i*.62,cz-.5-i*.18+(.12 if i%2 else -.12))); A.append(np.pi)
    P=np.array(P);A=np.array(A); n=1900; X=np.linspace(-8,8,n); Z=np.linspace(-1.2,-10.2,int(n*9/16)); XX,ZZ=np.meshgrid(X,Z); H_=.10*(nz3((XX,ZZ,XX*0),.22,3,4)-.5)*3; from scipy.spatial import cKDTree; d,ix=cKDTree(P).query(np.c_[XX.ravel(),ZZ.ravel()],k=1,workers=2); ix=ix.reshape(XX.shape); dx,dz=XX-P[ix,0],ZZ-P[ix,1]; c,s=np.cos(A[ix]),np.sin(A[ix]); u=dx*c+dz*s; v=-dx*s+dz*c; rad=np.hypot(u/.098,v/.074); inn=np.hypot((u+.060)/.085,v/.030); rr=np.hypot(XX-cx,ZZ-cz); tr=np.exp(-((rr-R_)/.36)**4); H_-=.05*tr*(.45+.55*nz3((XX,ZZ,XX*0),2.2,5,3)); H_-=.090*(1-SM(.82,1.12,rad))*(1-.80*(1-SM(.7,1.1,inn))); H_+=.030*np.exp(-((rad-1.38)/.22)**2)*(.4+1.0*nz3((XX,ZZ,XX*0),5,8,2)); H_+=.035*np.exp(-((np.abs(rr-R_)-.46)/.10)**2)*(.5+nz3((XX,ZZ,XX*0),2,18,2)); H_+=.010*nz3((XX,ZZ,XX*0),7,9,4)
    m=D.meshes.new('y'); k=len(Z); V=np.c_[XX.ravel(),-ZZ.ravel(),H_.ravel()]; i=np.arange((k-1)*n).reshape(k-1,n)[:,:-1].ravel(); F=np.c_[i,i+1,i+n+1,i+n]; m.vertices.add(len(V)); m.vertices.foreach_set('co',V.ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index',F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(0,F.size,4)); m.update(); m.validate(); m.shade_smooth(); obj('y',m,yukimat()); hx,hz=cx+(R_-.25)*math.cos(.6),cz+(R_-.25)*math.sin(.6); h0=float(np.median(H_[(np.abs(XX-hx)<.5)&(np.abs(ZZ-hz)<.5)])); uma(('Y','w',1,hx,hz,-math.degrees(.6)-90+180,'栗毛'),0,(0,h0-.03,0),fur=260000,sh=dict(star=1)); expo(-.4); return dict(th=.94,k=(.1,.1),vig=.14)
def b3():
    sc.R.seed(3); n=('Y','g',1,-.75,-4.4,184,'鹿毛'); cam((-3.3,.95,1.6),(-.25,1.42,-5),6.4,(-1.2,1.3,-4.3),2.8); w=world([(-1,(.03,.03,.05)),(0,(1.05,.46,.26)),(.09,(.62,.30,.34)),(.28,(.16,.17,.40)),(1,(.025,.045,.17))],.9); kumo(w,(1.0,.42,.34),(.15,.12,.24),.6,.46,.70,9,.9); hf=lambda x,z:F_(x,z); jime(tsuchi(),-90,90,-160,4.5); kusa(hf,-7,9,-10.4,1.8,380000,.12,kaze=.7); kusa(hf,-50,50,-80,-15,120000,.18,w=.005); r=np.random.default_rng(2); n_=9000; q=r.uniform(.03,.07,n_); tsubu('ba',np.c_[r.uniform(-9,16,n_),.10+.12*r.random(n_),-12.9+r.uniform(-1.5,1.5,n_)],np.c_[q,q*r.uniform(.6,1.3,n_),q],mura(mat('ba',ro=.95),6,(.08,.07,.065),(.24,.21,.19))); rl=mat('rail',(.30,.20,.15),.35,metal=.8); [box(-40,60,.24,.40,z-.035,z+.035,rl,.01) for z in(-12.35,-13.42)]; mk=ki_kui(); [box(x-.11,x+.11,.14,.25,-14.1,-11.7,mk,.015) for x in np.arange(-9,16,.6)]
    kisha(-4.4,14,-12.9,.40); area((1,2.3,-11.2),(-.5,1.3,-4.4),620,(1,.60,.28),9,1.0); area((-5.5,1.9,-10.5),(-1,1.2,-4.4),130,(1,.68,.38),1.2); sun((-.6,.16,-.7),2.0,(1,.50,.30),2); [tube([(x,0,-16.5),(x,7.5,-16.5)],.10,mk) for x in(-9,2,13,24)]; se=mat('sen',(.01,.01,.01)); [tube([(-9+11*i+11*t,7.1-.55*math.sin(math.pi*t),-16.5+q) for t in np.linspace(0,1,9)],.012,se) for i in(-1,0,1,2) for q in(0,.5)]; yama(-430,60,(.10,.07,.16),43,kasu=(.72,.34,.26)); uma(n,sh=dict(star=1,stripe=.016),fur=440000); tobi(hf,ashi(n,lim=.45),200,(.09,.11,.04),(.002,.010),.5,2,d=(1,0),shape=3); hojo((-1,1.2,-4.4),60,(.90,.80,.86),(-3.5,2.2,4.5)); expo(.3); return dict(th=.72,k=(.28,.32),vig=.22)
def kisha(x0,x1,z,y0):
    """1両の気動車（2回目）。窓の中の明るさをおさえ、台車を作る"""
    a=mat('aka',(.34,.030,.022),.30,coat=.6); c=mat('kuri',(.60,.50,.34),.34,coat=.4); k=mat('kuro',(.02,.02,.022),.6); g=mat('gin',(.42,.43,.45),.35,metal=.9); te=mat('tetsu',(.05,.048,.046),.55,metal=.5); mado=mat('mado',(0,0,0),em=1.05,ec=(1,.64,.30)); gl=mat('gara',(.9,.95,1),.03,trans=1.,ior=1.08); ne=mura(mat('ne',ro=.7),2,(.14,.14,.15),(.26,.25,.25)); h0,h1=y0+.95,y0+3.45; f=z+1.45
    box(x0,x1,h0,h0+.92,z-1.4,f,a,.03); box(x0,x1,h0+.92,h0+1.02,z-1.4,f+.012,c,.01); box(x0,x1,h0+1.80,h1-.10,z-1.4,f,c,.03); box(x0,x0+.10,h0,h1-.1,z-1.4,f,a,.02); n=int((x1-x0-1.2)/1.18); se=mat('isu',(.05,.10,.26),.9); hi_=mat('hito',(.06,.04,.035),.9); box(x0+.1,x1-.1,h0+1.0,h0+1.9,z-1.30,z-1.28,mado,0); box(x0+.1,x1-.1,h0+1.78,h0+1.80,z-.6,z-.2,mat('tou',(0,0,0),em=10,ec=(1,.72,.40)),0)
    for i in range(n+1): x=x0+.6+i*1.18; box(x-.13,x+.13,h0+1.0,h0+1.82,f-.06,f,c,.01)
    for i in range(n):
        x=x0+.6+i*1.18; box(x+.13,x+1.05,h0+1.02,h0+1.80,f-.05,f-.045,gl,0); [box(x+u,x+u+.03,h0+1.0,h0+1.80,f-.045,f-.005,g,0) for u in(.13,.575,1.02)]; box(x+.13,x+1.05,h0+1.40,h0+1.43,f-.045,f-.005,g,0); box(x+.15,x+.35,h0+.95,h0+1.35,f-.75,f-.2,se,.03)
        if sc.R.random()<.55: q=x+sc.R.uniform(.45,.8); lathe([(.001,.24),(.06,.22),(.095,.13),(.085,.04),(.05,0)],hi_,20,(q,h0+1.28,f-.45)); lathe([(.05,.30),(.16,.22),(.20,.0),(.20,-.1)],hi_,20,(q,h0+1.0,f-.45))
    nn=14; v=[]
    for x in(x0,x1): v+=[(x,h1-.12+.42*math.sin(math.pi*j/nn)**.8,z-1.45+2.9*(1-math.cos(math.pi*j/nn))/2) for j in range(nn+1)]
    mesh('yane',v,[(j,j+1,nn+2+j,nn+1+j) for j in range(nn)]+[tuple(range(nn+1))],ne); [box(x-.5,x+.5,h1+.24,h1+.42,z-.5,z+.5,ne,.05) for x in np.arange(x0+2,x1,3.2)]; box(x0+.2,x1-.2,y0+.62,h0,z-1.1,f-.3,k,.04)
    for w0 in(-1.15,.15): box(x0-.02,x0+.02,h0+1.02,h0+1.85,z+w0,z+w0+.95,gl,.0); box(x0-.01,x0+.01,h0+1.02,h0+1.85,z+w0,z+w0+.95,mado,0)
    for zz in(-1.05,.95): o=lathe([(.001,.03),(.10,.03),(.12,0)],mat('mae',(0,0,0),em=16,ec=(1,.90,.68)),24); o.matrix_world=Matrix.Translation(V3(x0-.03,h0+.55,z+zz))@Matrix.Rotation(-math.pi/2,4,'Y')
    for bx in np.arange(x0+2.2,x1,6.5):
        box(bx-1.45,bx+1.45,y0+.40,y0+.58,f-.32,f-.20,te,.03); [box(bx+o-.14,bx+o+.14,y0+.26,y0+.60,f-.24,f-.12,te,.02) for o in(-.95,.95)]; [tube([(bx+o,y0+.55,f-.16),(bx+o,y0+.80,f-.16)],.06,te) for o in(-.35,.35)]
        for o in(-.95,.95): w=lathe([(.001,.03),(.10,.035),(.13,.01),(.30,.0),(.34,.035),(.43,.035),(.43,-.04),(.46,-.045),(.46,-.07),(.001,-.07)],te,48); w.matrix_world=Matrix.Translation(V3(bx+o,y0+.43,f-.34))@Matrix.Rotation(math.pi/2,4,'X')
    for x in np.arange(x0+1.2,x1,2.4): lamp((x,h0+1.6,z-.1),12,(1,.66,.34),.3)
def b5():
    o=('R','g',3,-1.25,-6.1,182,'黒鹿毛'); y=('Y','g',0,.35,-4.5,182,'栗毛'); cam((-4.2,1.15,1.0),(-.45,1.34,-5),6.0,(-.4,1.3,-4.7),2.8); nohara(YU,((1.35,1.1,.86),(.52,.50,.60),.6,.46,.70,24),(-.50,.24,.72),5.5,(1,.74,.46),seed=7,sak=None,mor=AKI,gr=((.07,.10,.016),(.17,.20,.04),(.40,.33,.12)),num=340000); sun((.65,.28,-.7),4.5,(1,.68,.40),1); dk=mura(mat('suna',ro=1),3,(.20,.14,.09),(.36,.27,.18),bump=.5); jime(dk,-40,40,-9,-5.20,300,.03,2.).location.z+=.07; saku(-24,24,-8.0,ki_kui(),(.42,.82,1.18),2.6); yama(-430,70,(.24,.26,.38),45,kasu=(.95,.70,.50)); uma(o,fur=260000,sh=dict(star=1)); kishu(o); uma(y,sh=dict(star=1,stripe=.018,hana=.02),fur=440000); tobi(lambda x,z:.05,ashi(o,lim=.5),260,(.32,.24,.16),(.003,.014),.7,4,d=(1,0)); tobi(lambda x,z:0,ashi(y,lim=.45),110,(.13,.12,.04),(.002,.010),.5,2,d=(1,0),shape=3); hojo((-.5,1.2,-5),45,(1,.95,.88),(-4,2,5)); expo(.05); return dict(th=.84,k=(.24,.26),vig=.15)
def shika(name,mv,k=1.,mage=()):
    """鹿（2回目）。姿勢は馬の骨組みから借り、体・首・頭・脚・尾を鹿の比率で作り直す"""
    B,_,_=hone(name,0); B=B.copy(); [mageru(B,*q) for q in mage]; jt=lambda n:B[BI[n]][:,:3]@np.array(J['bones'][BI[n]][2])+B[BI[n]][:,3]; sp=B[BI['spine']]; f=sp[:,0]/np.linalg.norm(sp[:,0]); f[1]=0; f/=np.linalg.norm(f); up=np.array([0,1.,0]); sd=np.cross(f,up); o=jt('spine')*[1,0,1]; T=lambda p:tuple(np.array(mv)+(p-o)*k+o*0+np.array([o[0],0,o[2]])*0+np.array([0,0,0])) if 0 else tuple(np.array(mv)+np.array([(p-o)[0]*k,p[1]*k,(p-o)[2]*k]))
    ke_=mura(mat('shikak',ro=.8,sheen=.2),6,(.090,.052,.028),(.20,.125,.070),bump=.6,bs=90,dist=.006); koi=mat('koi',(.035,.022,.014),.7); shi=mat('shi',(.62,.56,.48),.9)
    def nagare(P,m,n=28,name='karada'):
        """P=[(中心, 上下の太さ, 左右の太さ)] をつないだ胴"""
        P=[(np.array(c,float),a,b) for c,a,b in P]; Q=[]; 
        for i in range(len(P)-1):
            for t in np.linspace(0,1,5)[:-1]: p0,p1,p2,p3=P[max(i-1,0)],P[i],P[i+1],P[min(i+2,len(P)-1)]; h=lambda a,b,c,d:.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t**3); Q.append((h(p0[0],p1[0],p2[0],p3[0]),h(p0[1],p1[1],p2[1],p3[1]),h(p0[2],p1[2],p2[2],p3[2])))
        Q.append(P[-1]); v=[]
        for i,(c,a,b) in enumerate(Q): d=Q[min(i+1,len(Q)-1)][0]-Q[max(i-1,0)][0]; d/=np.linalg.norm(d)+1e-9; s=sd-d*(sd@d); s/=np.linalg.norm(s); u=np.cross(s,d); v+=[T(c+u*a*math.sin(q)+s*b*math.cos(q)) for q in np.linspace(0,2*math.pi,n,endpoint=False)]
        ob=mesh(name,v,[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(Q)-1) for j in range(n)]+[tuple(range(n)),tuple(range((len(Q)-1)*n,len(Q)*n))],m); return ob
    w=jt('spine')+up*-.05; H=w+f*.62+up*.42; chest=w+f*.40-up*.10; rump=w-f*.56+up*.02
    nagare([(rump-f*.20+up*.00,.05,.05),(rump-f*.12,.20,.15),(rump+f*.10,.235,.18),(w-f*.18-up*.02,.225,.185),(w+f*.10-up*.05,.245,.19),(chest,.255,.18),(chest+f*.16+up*.12,.235,.155),(chest+f*.28+up*.30,.190,.128),(H-f*.06-up*.02,.158,.108),(H+f*.00+up*.14,.105,.080),(H+f*.04+up*.20,.06,.055)],ke_)
    hd=H+f*.02+up*.17; fw=f*.95-up*.22+sd*.10; fw/=np.linalg.norm(fw); hu=np.cross(sd,fw)*1.; hu=hu if hu[1]>0 else -hu; nagare([(hd-fw*.10,.075,.060),(hd,.088,.070),(hd+fw*.08,.085,.070),(hd+fw*.17-hu*.012,.066,.050),(hd+fw*.26-hu*.022,.047,.037),(hd+fw*.32-hu*.026,.040,.035),(hd+fw*.345-hu*.028,.020,.022)],ke_,name='atama'); nagare([(hd+fw*.318-hu*.018,.022,.022),(hd+fw*.352-hu*.020,.018,.020),(hd+fw*.362-hu*.022,.006,.008)],koi,name='hana')
    for s in(-1,1):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=.0165*k,matrix=Matrix.Translation(V3(*T(hd+fw*.075+hu*.030+sd*s*.062)))); me=D.meshes.new('m'); bm.to_mesh(me); bm.free(); obj('m',me,mat('m',(.008,.005,.004),.04,spec=.8)); e0=hd-fw*.03+hu*.05+sd*s*.055; d=sd*s*.86+hu*.40-fw*.28; d/=np.linalg.norm(d); wv=np.cross(d,fw); wv/=np.linalg.norm(wv); v=[];
        for t in np.linspace(0,1,9): ww=.048*math.sin(math.pi*min(1,t*.86+.12))**.8; v+=[T(e0+d*.175*t+wv*ww*g-fw*(.018*(1-g*g))) for g in(-1,-.5,0,.5,1)]
        ob=mesh('mimi',v,[(5*i+j,5*i+j+1,5*i+j+6,5*i+j+5) for i in range(8) for j in range(4)],ke_); q=ob.modifiers.new('a','SOLIDIFY'); q.thickness=.006
        tn=D.materials.get('tsuno') or mura(mat('tsuno',ro=.55),14,(.13,.085,.05),(.40,.31,.22),bump=.6,bs=50,dist=.005); b0=hd+hu*.075+sd*s*.032; L_=[b0,b0+hu*.10-fw*.07+sd*s*.09,b0+hu*.26-fw*.16+sd*s*.22,b0+hu*.46-fw*.17+sd*s*.31,b0+hu*.64-fw*.08+sd*s*.33,b0+hu*.78+fw*.03+sd*s*.29]; tube([T(p) for p in L_],[.021*k,.019*k,.017*k,.014*k,.010*k,.003*k],tn)
        for i,d,l in((1,fw*.95+hu*.35+sd*s*.1,.22),(2,fw*.55+hu*.85+sd*s*.15,.20),(3,fw*.75+hu*.75,.24),(4,-fw*.5+hu*.85+sd*s*.35,.19)): d=d/np.linalg.norm(d); p=L_[i]; tube([T(p),T(p+d*l*.35),T(p+d*l*.75+hu*.02),T(p+d*l+hu*.055)],[.014*k,.012*k,.009*k,.002*k],tn)
    for L4,top in((('foreL','fcanL','fpasL','fhooL'),1),(('foreR','fcanR','fpasR','fhooR'),1),(('tibL','hcanL','hpasL','hhooL'),0),(('tibR','hcanR','hpasR','hhooR'),0)):
        Pj=[jt(n) for n in L4]; c=(lambda p:p-sd*((p-o)@sd)*.34); Pj=[c(p) for p in Pj]; up_=(chest+sd*np.sign((Pj[0]-o)@sd)*.10-up*.06) if top else (rump+f*.06+sd*np.sign((Pj[0]-o)@sd)*.10-up*.04); e=Pj[3]*[1,0,1]+up*.05; nagare([(up_,.17 if not top else .13,.085),((up_+Pj[0])/2,.125 if not top else .085,.062),(Pj[0],.060,.042),((Pj[0]+Pj[1])/2,.036,.027),(Pj[1],.036,.028),((Pj[1]+Pj[2])/2,.021,.017),(Pj[2],.024,.020),(e+(Pj[2]-e)*.35,.022,.019)],ke_,18,'ashi'); nagare([(e+(Pj[2]-e)*.35,.024,.021),(e-up*.005+f*.012,.030,.024),(e-up*.048+f*.022,.034,.026)],koi,18,'hizume')
    nagare([(rump-f*.185+up*.07,.05,.045),(rump-f*.235+up*.02,.045,.04),(rump-f*.245-up*.07,.012,.012)],shi,name='o')
    # 首の長い毛
    r=np.random.default_rng(3); hc=D.hair_curves.new('tate'); m_=1500; hc.add_curves([4]*m_); X=[]
    for _ in range(m_): t=r.random(); a=r.uniform(0,6.28); c0=chest+f*.16+up*.10+(H-(chest+f*.16+up*.10))*t; rr_=.20-.07*t; p=c0+(sd*math.cos(a)*.8+f*math.sin(a)*.9)*rr_*.92; d=-up*.9+f*.1*math.sin(a)+sd*.1*math.cos(a)+r.normal(size=3)*.12; X+=[T(p+d*.06*q) for q in(0,.35,.7,1)]
    X=np.array(X); hc.points.foreach_set('position',np.c_[X[:,0],-X[:,2],X[:,1]].ravel()); hc.points.foreach_set('radius',np.tile([.0016,.0014,.0010,.0002],m_)); ob=D.objects.new('tate',hc); bpy.context.scene.collection.objects.link(ob); hc.materials.append(mat('tatek',(.15,.092,.050),.7))
def b6():
    n=('Y','s',1,1.15,-4.8,186,'鹿毛'); cam((-.55,.92,1.5),(-.35,1.36,-5),6.0,(.3,1.4,-4.8),2.8); world([(-1,(.12,.14,.13)),(0,(.72,.80,.76)),(1,(.55,.66,.68))],.50); sun((-.55,.50,-.62),9,(1,.88,.62),2.0); hf=lambda x,z:F_(x,z,.07); jime(mura(mat('ochiba',ro=1),4,(.05,.032,.016),(.14,.085,.035)),-50,50,-70,4,200,.07); kusa(hf,-6,6,-10,1.4,130000,.10,((.06,.09,.02),(.20,.17,.06),(.42,.28,.12))); wara(hf,-6,6,-11,1.4,30000,.05,5,((.28,.10,.02),(.60,.30,.06))); m=mura(mat('miki2',ro=.95),3,(.05,.040,.032),(.17,.14,.11),bump=.9,bs=7,dist=.05); r=np.random.default_rng(4)
    for i in range(70):
        z=-8-34*r.random(); x=r.uniform(-16,16)
        if z>-10.5 and -3.6<x<2.8: continue
        w_=r.uniform(.10,.24); tube([(x,-.2,z),(x+r.normal()*.1,2.5,z),(x+r.normal()*.25,6,z),(x+r.normal()*.4,11,z)],[w_*1.25,w_,w_*.85,w_*.6],m)
        for _ in range(4): y=r.uniform(2.6,7); a=r.uniform(0,6.3); l=r.uniform(.6,1.8); tube([(x,y,z),(x+math.cos(a)*l*.5,y+.1*l,z+math.sin(a)*l*.5),(x+math.cos(a)*l,y+.35*l,z+math.sin(a)*l)],[w_*.3,w_*.2,.008],m)
    T=[ki(80+i,7,AKI,16000) for i in range(3)]; mori(T,[(x,-15-R.uniform(0,16)) for x in np.arange(-18,18,3)],9); shika(('A','s',0,0,-5,-14,'鹿毛'),(-2.15,0,-5.35),.80); uma(n,sh=dict(star=1),mage=[('neck1',-4,0),('head',4,0)],fur=440000); kiri(.075,(1,.97,.86),5.5,.55,bx=(-26,26,-.2,9,-46,-6.6)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); area((3.4,3.2,-8.5),(1,1.4,-4.8),150,(1,.88,.66),2); hojo((-.3,1.2,-5),85,(.94,1,.98),(-2,2.2,5)); expo(.15); return dict(th=.88,k=(.2,.28),vig=.2)
def b8():
    l=('Y','s',1,-1.34,-5.6,-44,'栃栗毛'); r_=('Y','s',1,1.22,-5.6,-120,'鹿毛'); ml=[('neck1',-2,0),('head',2,0)]; mr=[('neck1',4,0),('head',0,0)]; a=atama(l,1.40,1.50,0,mage=ml); b=atama(r_,1.40,1.50,0,mage=mr); l=l[:4]+(l[4]+float(b[2]-a[2]),)+l[5:]; a=atama(l,1.40,1.50,0,mage=ml); y=min(a[1],b[1])-.05; zt=min(a[2],b[2])-.34; c=(atama(l,1.24,1.8,0,mage=ml)+atama(r_,1.24,1.8,0,mage=mr))/2; cam((c[0],c[1]-.02,c[2]+3.3),(c[0],y+.20,c[2]),3.15,atama(l,1.24,1.8,0,mage=ml),4.5,up=.02); world([(-1,(.02,.014,.01)),(1,(.06,.05,.044))],1.); umaya(-5,5,-8.6); it=mura(mat('to',ro=.5),3,(.16,.088,.040),(.27,.16,.078),bump=.15,dist=.004)
    box(c[0]-.10,c[0]+.10,-.1,4,zt-.22,zt-.03,it,.015)
    for i in range(9): box(-4,4,y-.17-i*.165,y-.012-i*.165,zt,zt+.045,it,.008)
    box(-4,4,y-.01,y+.05,zt-.03,zt+.075,it,.012); [box(x-.045,x+.045,-.1,y-.015,zt+.045,zt+.070,it,.01) for x in(-1.9,0,1.9)]; ao=mat('ao',(.030,.13,.27),.34,coat=.3); ak=mat('ak',(.36,.10,.03),.36,coat=.3); hr=mat('hari',(.55,.55,.55),.3,metal=1); g=mat('kane',(.25,.24,.23),.35,metal=1); oke(a[0]-.50,y-.36,zt+.26,ao,hr); oke(c[0]+.06,y-.36,zt+.26,ak,hr); wara(lambda x,z:y+.055,-.6,.9,zt-.02,zt+.06,700,.07,4); wara(lambda x,zz:0,-4,4,-8.3,-3,40000)
    bm=bmesh.new(); rn=np.random.default_rng(3)
    for _ in range(90): bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.0042,matrix=Matrix.Translation(V3(rn.uniform(-.5,.7),y+.058,zt+rn.uniform(-.02,.06)))@Matrix.Scale(1.9,4,Vector((1,0,0))))
    me=D.meshes.new('mugi'); bm.to_mesh(me); bm.free(); obj('mugi',me,mat('mugi',(.62,.42,.15),.5)); uma(l,sub=3,fur=480000,mage=ml,sh=dict(star=.55),hair=.22); medama(l,ml); medama(r_,mr); uma(r_,sub=3,fur=460000,mage=mr,hair=.55,sh={}); area((-2.4,2.9,c[2]+1.7),c,6,(1,.82,.58),1.6); lamp((0,2.7,-7.6),26,(1,.66,.36),.25); area((.3,2.7,c[2]+3),(0,y-.4,zt),60,(1,.84,.64),1.5); area((2.6,2.5,c[2]-1.6),c,4,(1,.60,.30),1.4); hojo(c,60,(1,.94,.86),(.3,.5,3.2),2.6); expo(.15); return dict(th=.86,k=(.2,.22),vig=.25)
def b10():
    n=('Y','g',1,-.95,-4.0,-62,'鹿毛'); cam((-.5,.62,1.3),(.05,1.24,-5),6.2,(-.9,1.3,-3.6),2.4); hf=nohara(YU,((1.35,1.15,.92),(.55,.54,.64),.6,.46,.70,34),(-.70,.26,.42),5.5,(1,.80,.52),seed=9,sak=None,num=340000); sun((.55,.28,-.8),5,(1,.72,.44),1); yama(-430,80,(.24,.30,.42),47,kasu=(.95,.76,.56)); C=['栗毛','黒鹿毛','鹿毛','芦毛','栃栗毛','青鹿毛','鹿毛','栗毛']; L_=[(-2.3,-6.6,4),(.35,-7.0,6),(-3.7,-8.3,2),(-1.0,-8.8,0),(1.5,-9.0,3),(-5.1,-10,5),(3.0,-10.6,1),(.2,-11,7)]; uma(n,sh=dict(star=1,stripe=.016),fur=440000); [uma(('Y','g',k,x,z,-72+R.uniform(-4,4),C[i]),fur=50000 if i<3 else 16000,hair=.6,seed=i+2,sh=dict(star=i%2)) for i,(x,z,k) in enumerate(L_)]; tobi(hf,ashi(n,lim=.45),90,(.12,.12,.045),(.002,.009),.5,2,d=(.4,-.9),shape=3); maboroshi(('F','s',1,1.55,-4.2,-150,'鹿毛'),0,(0,.06,0),(.26,.55,1),1.5,False,160,.20); area((1.5,1.4,-3.0),(1.5,0,-3.6),22,(.36,.62,1),1.); hojo((-.8,1.2,-4),22,(1,.95,.9)); expo(0); return dict(th=.82,k=(.26,.3),vig=.16)
def b11():
    n=('Y','g',2,.10,-4.6,-2,'栗毛'); sc.tsubu=tsubu; sc.cam=lambda *a,**k:cam((.9,.62,1.9),(.1,1.05,-5),6.0,(.5,1.1,-4.5),2.8); sc.uma=lambda *a,**k:uma(n,wet=.35,sh=dict(star=1),fur=360000); sc.keri=lambda *a,**k:None; sc.hone=lambda *a,**k:hone(n,0); sc.ASHIX=-1
    g=sc.b11(); tobi(lambda x,z:.0,ashi(n,lim=.45),520,(.24,.16,.11),(.002,.012),.6,3,d=(-1,0)); tobi(lambda x,z:.0,ashi(n,lim=.45),700,(.9,.9,.9),(.0015,.007),.75,7,d=(-1,0),em=.3,ec=(1,.75,.5)); hojo((.1,1.1,-4.6),42,(1,.90,.82)); expo(.05); return g
def b18():
    n=('Y','w',1,-.25,-4.3,-116,'栗毛'); cam((-.1,.66,1.3),(.1,1.28,-5),6.0,(-.4,1.35,-4.0),2.6); d=(-.045,.095,-1); w=world([(-1,(.05,.04,.04)),(0,(1.4,.72,.36)),(.08,(1.0,.52,.38)),(.25,(.34,.32,.54)),(1,(.07,.12,.36))],.9); kumo(w,(1.5,.78,.52),(.34,.24,.34),.6,.46,.70,15); hi(w,d,(1,.66,.34),60,.6); sun(d,11,(1,.62,.32),1); sun((-.6,.4,.65),2.6,(.80,.84,1),14); hf=lambda x,z:F_(x,z,.06); jime(tsuchi(),-90,90,-170,4.5,200,.06); kusa(hf,-6,6,-10,1.4,360000,.13); kusa(hf,-50,50,-90,-9,160000,.18,w=.004); T=[ki(90+i,8) for i in range(3)]; mori(T,[(x,-44-R.uniform(0,20)) for x in np.arange(-50,50,3)],11); C=['鹿毛','黒鹿毛','芦毛','鹿毛','栃栗毛','青鹿毛','栗毛','鹿毛']; uma(n,sh=dict(star=1,stripe=.018),fur=440000,hair=1.2); [uma(('Y','w',(i*3)%8,-3.2+i*.95+(i%2)*.3,-7.0-(i*5%3)*.9-abs(i-3)*.2,-116+R.uniform(-5,5),C[i]),fur=30000,hair=.7,seed=i+2,sh=dict(star=i%2)) for i in range(8)]; kiri(.07,(1,.80,.60),3.0,.6,bx=(-30,30,-.2,5,-44,-6.0)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); hojo((-.2,1.3,-4.3),32,(.90,.92,1)); expo(.05); return dict(th=.8,k=(.26,.32),vig=.18)
def b19():
    m=('W','g',1,0,-4.4,-3,'鹿毛'); m=('A','g',1,-.15,-4.4,-3,'鹿毛'); k=('K','g',1,1.75,-6.3,-3,'栗毛'); cam((2.9,.95,1.5),(.05,1.15,-5),6.3,(.6,1.2,-4.6),2.8); nohara(YU,((1.35,1.1,.86),(.52,.50,.60),.6,.46,.70,44),(.55,.26,.62),5.5,(1,.74,.46),seed=11,sak=None,num=340000); sun((-.6,.55,-.55),5,(1,.68,.38),1); saku(-24.15,23.85,-5.6,ki_kui(),(.25,.52),4.0); yama(-430,75,(.22,.27,.42),51,kasu=(.95,.68,.48)); uma(m,sh=dict(star=1),fur=440000,hair=.5); uma(k,sh=dict(star=1),fur=260000); [tobi(lambda x,z:0,ashi(q,lim=.45),90,(.12,.12,.045),(.002,.010),.5,i+2,d=(-1,0),shape=3) for i,q in enumerate((m,k))]; hojo((.2,1.2,-5),42,(1,.95,.88),(3.5,2,5)); [setattr(o,'visible_shadow',False) for o in D.objects if o.name.startswith(('kui','yoko'))]; expo(.05); return dict(th=.83,k=(.25,.27),vig=.16)
def b24():
    n=('Y','g',5,0,-4.7,-14,'栗毛'); cam((1.5,.70,2.4),(.05,1.0,-5),6.6,(.6,1.5,-4.5),3.2,up=.01); hf=nohara([(-1,(.1,.12,.08)),(0,(.98,1.0,1.0)),(.12,(.46,.74,1.05)),(.5,(.10,.35,.92)),(1,(.05,.21,.70))],((1.6,1.56,1.5),(.68,.76,.88),.7,.48,.64,9),(-.55,.5,.5),7.5,(1,.90,.70),seed=12,gr=((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)),mor=((.045,.11,.015),(.14,.26,.04)),hk=(-.5,.8,-.6)); tanpopo(hf,500,-7,7,-18,1.0); yama(-430,80,(.20,.34,.48),53,kasu=(.72,.86,.95)); sun((.5,.45,-.7),3,(1,.94,.80),2); m=ki_kui(); ak=m; x0=.30
    for z in(-3.0,-7.4): box(x0-.06,x0+.06,-.1,1.25,z-.06,z+.06,m,.012); box(x0-.35,x0+.35,0,.10,z-.07,z+.07,m,.012)
    for h in(.22,.48,.72): tube([(x0,h,-3.0),(x0,h-.008,-5.0),(x0,h,-7.4)],.045,m)
    uma(n,0,(0,.84,0),sh=dict(star=1,stripe=.016,socks=[0,0,.2,0]),mage=[('neck1',-4,0),('foreL',-26,0),('fcanL',80,0),('foreR',-20,0),('fcanR',72,0)],fur=440000); tobi(hf,[(-1.7,-4.6),(-1.9,-4.8)],90,(.10,.14,.04),(.003,.010),.45,3,d=(-.6,0),shape=3); hojo((.1,1.6,-4.7),38,(1,1,1)); expo(-.15); return dict(th=.9,k=(.18,.2),vig=.1)
def b7():
    o=sc.b7; g=o(); return g
# ==== 書き込みを受けた作り直し（背景は絵、馬は逆光の3D） ====
import ita as IT
def ita(im,dist=3000,k=1.,sp=None):
    """描いた背景を、画面にぴったり合う遠くの板に貼る"""
    h,w=im.shape[:2]; g=D.images.new('ita',w,h,float_buffer=True,is_data=False); g.colorspace_settings.name='Linear Rec.709'; g.pixels.foreach_set(np.concatenate([im[::-1],np.ones((h,w,1),np.float32)],-1).astype(np.float32).ravel()); g.update(); g.pack()
    o=mesh('ita',[gamen(-.1,1.1,dist),gamen(1.1,1.1,dist),gamen(1.1,-.1,dist),gamen(-.1,-.1,dist),gamen(1.1,-1.3,dist),gamen(-.1,-1.3,dist)],[(0,1,2,3),(3,2,4,5)],None,False); uv=o.data.uv_layers.new(name='uv'); uv.data.foreach_set('uv',[0,0,1,0,1,1,0,1,0,1,1,1,1,0,0,0]); m=mat('ita',(0,0,0)); t=m.node_tree; b=B_(m); e=N(m,'Emission'); x=N(m,'TexImage'); x.image=g; L(m,x.outputs[0],e.inputs[0]); e.inputs[1].default_value=k; L(m,e.outputs[0],t.nodes['Material Output'].inputs[0]); m.cycles.emission_sampling='NONE'; o.data.materials.append(m); o.visible_diffuse=False; o.visible_shadow=False; return o
FU=[]
YO=((.010,.020,.020),(.028,.042,.044),(.060,.072,.078))
def fuchi(at,e,c,d,w=1.6):
    """うしろからの縁の光（馬だけに当てる）"""
    o=area((at[0]+d[0],at[1]+d[1],at[2]+d[2]),at,e,c,w); FU.append(o); return o
def okisa(obs,s_,x,z):
    for o in obs: o.scale=(s_,)*3; o.location=(x*(1-s_),-z*(1-s_),0)
def nagasu(d):
    """馬を追いかけるカメラ：背景だけが横に流れる"""
    S=bpy.context.scene
    for o in list({*OB})+[S.camera]:
        x=o.location.x
        for f,v in((0,-d),(2,d)): o.location.x=x+v; o.keyframe_insert('location',index=0,frame=f)
        o.location.x=x
        for c in o.animation_data.action.layers[0].strips[0].channelbags[0].fcurves:
            for p in c.keyframe_points: p.interpolation='LINEAR'
    S.frame_set(1); S.render.use_motion_blur=True; S.render.motion_blur_shutter=.5
def chihei():
    """地平線の画面の高さ"""
    c=bpy.context.scene.camera; bpy.context.view_layer.update(); d=c.matrix_world.to_quaternion()@Vector((0,0,-1)); q=c.location+Vector((d.x,d.y,0)).normalized()*1e5; return 1-w2c(bpy.context.scene,c,q)[1]
def mizu(P,x0=-9,x1=9,z0=1.5,z1=-15,c=(.70,.78,.88),a=.0045,nami=.0012,ro=.006,far=-500,y=0):
    """鏡の水面。P=ひづめの場所。そこから輪が広がる"""
    nx,nz=900,820; X,Z=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(z0,z1,nz)); H_=nami*(nz3((X,Z*1.6,X*0),1.1,3,3)-.5)*2+nami*.5*(nz3((X,Z*2.,X*0),4.2,5,2)-.5)*2
    for i,(hx,hz) in enumerate(P): q=np.hypot(X-hx,Z-hz); H_+=a*np.sin(q*30-i*1.7)*np.exp(-q/.55)*SM(.02,.10,q)
    e=np.minimum(np.minimum(X-x0,x1-X)/1.5,np.minimum(z0-Z,Z-z1)/2.5).clip(0,1); H_=H_*e+y; me=D.meshes.new('mizu'); V_=np.c_[X.ravel(),-Z.ravel(),H_.ravel()]; i=np.arange((nz-1)*nx).reshape(nz-1,nx)[:,:-1].ravel(); F=np.c_[i,i+1,i+nx+1,i+nx]; me.vertices.add(len(V_)); me.vertices.foreach_set('co',V_.ravel()); me.loops.add(F.size); me.loops.foreach_set('vertex_index',F.ravel()); me.polygons.add(len(F)); me.polygons.foreach_set('loop_start',np.arange(0,F.size,4)); me.update(); me.validate(); me.shade_smooth()
    m=mat('mizu',c,ro,metal=1); o=obj('mizu',me,m); m2=mat('mizu2',c,ro,metal=1); heimen(z1,-900,900,far,m2,y-.0005); heimen(z0,x1,900,z1,m2,y-.0005); heimen(z0,-900,x0,z1,m2,y-.0005); return o
def a1():
    cam((-.3,1.70,3.0),(-.35,1.30,-5),7.2,(0,1.1,-5),5.6); world([(-1,(.010,.008,.010)),(0,(.030,.022,.026)),(1,(.006,.010,.030))],1.)
    def ato(): h=chihei(); im=IT.grad([(-.1,(.0025,.005,.022)),(h-.28,(.008,.014,.048)),(h-.06,(.035,.036,.070)),(h,(.13,.075,.060)),(h+.03,(.022,.016,.018)),(1.1,(.004,.004,.008))]); IT.hoshi(im,12000,np.where(IT.V<h-.03,np.clip((h-IT.V)*3,.1,1),0),4,.55,top=5,vh=h-.05); r=IT.fbm(5,7,9,sx=1.)[300]; r2=IT.fbm(9,7,19,sx=1.)[300]; q=np.zeros_like(im); IT.machi(q,h+.004,h=78,foc=1.1,n=15000); e9=IT.U+.10*(IT.fbm(5,5,91)-.5)+.25*(IT.V-h); k9=np.maximum(IT.SM(.94,.54,e9),.10*(IT.fbm(60,3,92)>.52))*(.80+.35*np.exp(-((e9-.60)/.055)**2)); q*=k9[...,None]; e=h-.030-.10*(r-.38); e2=h-.006-.05*(r2-.38); im*=IT.SM(.002,-.002,IT.V-e[None])[...,None]*1.+0; im+=(IT.SM(-.002,.002,IT.V-e[None])[...,None]*np.array([.018,.018,.032])).astype(np.float32); im=im*IT.SM(.002,-.002,IT.V-e2[None])[...,None]+(IT.SM(-.002,.002,IT.V-e2[None])[...,None]*np.array([.009,.008,.014])).astype(np.float32); im+=q*.9; ita(im.astype(np.float32))
    def hf(x,z): return F_(x,z)*1.2-max(0,-(z+6.6))*.55
    jime(tsuchi((.030,.075,.010),(.07,.14,.022)),-60,60,-40,6,220,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-6,6,-7.6,2.4,360000,.14,YO,kaze=.5)
    uma(('A','s',0,.62,-5.5,150,'鹿毛'),hair=1.2,mage=[('neck1',12,0)]); uma(('F','s',1,-.80,-4.9,142,'鹿毛'),hair=1.2); area((-3.2,1.2,-11),(0,1.0,-5),420,(1,.50,.20),7,1.6); area((0,5,-3),(0,0,-5),60,(.45,.60,1),5); fuchi((0,1.3,-5),420,(1,.48,.17),(-3.0,.9,-3.6)); fuchi((0,1.3,-5),150,(.48,.62,1),(3.2,1.2,-3.4)); fuchi((0,1.3,-5),110,(.60,.70,1),(.2,3.4,-2.6)); hojo((0,1.1,-5),40,(.50,.62,1),(3.8,1.8,2.6)); expo(.75); return dict(ato=ato,th=.58,k=(.30,.36),vig=.28)
def a3():
    g=a3_(); m=mat('yuki3',(.95,.96,1),.8,em=1.15,ec=(1,.97,.93)); r=np.random.default_rng(6); n=1300; z=np.where(r.random(n)<.95,r.uniform(-20,-6.8,n),r.uniform(-2.6,1.4,n)); d=2.6-z; P=np.c_[1.0+(r.random(n)-.5)*d*1.25-.10*d,.05+r.random(n)**.9*d*.62,z]; q=r.choice([.0045,.0075,.0115],n,p=(.55,.30,.15))*np.where(z>-3,.62,1+.045*d); tsubu('yuki3',P,np.c_[q,q*.9,q],m); fuchi((0,1.2,-5),260,(1,.95,.86),(2.6,2.4,-3.0)); fuchi((0,1.2,-5),700,(1,.93,.78),(-3.0,2.2,-2.8)); return g
def a6():
    cam((0,.42,3.4),(0,.42,-5),7.4,(0,.9,-5.2),5.6,up=.0); world([(-1,(.01,.015,.03)),(0,(.10,.14,.26)),(1,(.012,.022,.060))],.8); m=('A','s',1,.62,-5.5,168,'鹿毛'); f=('F','s',1,-1.22,-4.9,24,'鹿毛')
    def ato(): h=chihei(); im=IT.grad([(-.1,(.003,.007,.030)),(h-.30,(.010,.022,.075)),(h-.10,(.040,.080,.165)),(h-.015,(.16,.19,.24)),(h,(.23,.20,.19)),(1.1,(.01,.01,.02))]); im,b=IT.ginga(im,.50,h-.34,-76,.105,1.25,seed=11); IT.hoshi(im,26000,(.22+b)*np.clip((h-IT.V)*5,.12,1),7,1.15,top=9,vh=h-.01); r=IT.fbm(4,8,31)[200]; e=h-.012-.075*np.clip(r-.36,0,1)*2; im=im*IT.SM(.0015,-.0015,IT.V-e[None])[...,None]+(IT.SM(-.0015,.0015,IT.V-e[None])[...,None]*np.array([.010,.015,.030])).astype(np.float32); ita(im.astype(np.float32))
    mizu(ashi(m,lim=.4)+ashi(f,lim=.4),z0=3.3,z1=-13,a=.0060,nami=.0016,c=(.74,.82,.94),far=-2950); r=np.random.default_rng(2)
    for _ in range(30): x,z=r.choice([-1,1])*r.uniform(2.6,6.5),r.uniform(-9,-1); kusa(lambda a,b:-.03,x-.16,x+.16,z-.1,z+.1,34,.26,seed=int(r.integers(1e6)),kaze=.1)
    uma(m,0,(0,-.03,0),hair=1.1); uma(f,0,(0,-.03,0),mage=[('neck1',-8,0)]); area((-2.5,3.2,-12),(0,1,-5),1500,(.55,.74,1),5); area((4,2.4,-10),(0,1,-5),900,(.60,.70,1),3); fuchi((0,1.2,-5),330,(.55,.76,1),(-3.0,1.6,-3.4)); fuchi((0,1.2,-5),330,(.55,.76,1),(3.0,1.8,-3.2)); fuchi((0,1.2,-5),160,(.65,.80,1),(0,3.4,-2.4)); hojo((0,1,-5),40,(.55,.68,1),(-3.8,1.6,2.8)); expo(.85); return dict(ato=ato,th=.62,k=(.26,.26),vig=.2)
def a9():
    lib.KE_=.55; n=('F','s',1,0,-5,-116,'黒鹿毛'); mg=[('neck1',-10,0),('head',-4,0)]; f=atama(n,1.20,1.74,0,mage=mg); cam((f[0]-.15,f[1]-.10,f[2]+2.7),(f[0]-.52,f[1]-.06,f[2]),2.45,atama(n,1.24,1.80,.08,mage=mg),2.8,up=.03); world([(-1,(.004,.006,.012)),(0,(.030,.040,.085)),(1,(.010,.018,.050))],.9)
    def ato():
        im=IT.grad([(-.1,(.004,.010,.040)),(.45,(.014,.034,.100)),(.9,(.050,.085,.170)),(1.1,(.06,.09,.16))]); IT.hoshi(im,15000,np.clip(1.1-IT.V,.1,1),8,.8,top=6); W=IT.PW/1.2; u,v,R_=.235,.36,.118; X,Y=(IT.U-u),(IT.V-v)*IT.AS; d=np.hypot(X,Y); nz=np.sqrt(np.clip(1-(d/R_)**2,0,1)); a=math.radians(28); s_=(X*math.cos(a)+Y*math.sin(a))/R_; lit=np.clip(s_*.94-nz*.42,0,1)**.55; M=IT.SM(.0012,-.0008,d-R_); t=.62+.55*IT.fbm(22,6,5,g=.6)-.45*IT.SM(.52,.64,IT.fbm(9,5,15)); im=im*(1-M[...,None])+M[...,None]*(np.array([.018,.030,.066])*(.5+t[...,None])+lit[...,None]*t[...,None]*np.array([2.3,2.1,1.7])); h=np.exp(-(np.hypot(X-.060,Y-.02)/.16)**1.3); im+=h[...,None]*np.array([.10,.12,.18]); im=im.astype(np.float32)
        c=IT.fbm(3,8,41,.5,.56); k=IT.SM(.48,.74,c)*np.clip(.35+1.1*np.exp(-((IT.V-.66)/.20)**2)+.5*np.exp(-((IT.V-.02)/.12)**2)-.35,0,1); lt=.10+1.3*np.exp(-(np.hypot(X-.05,Y*1.3)/.26)**1.5); im=im*(1-.72*k[...,None])+(k*lt)[...,None]*np.array([.50,.58,.78]); ita(im.astype(np.float32))
    uma(n,sh=dict(star=-2.3),fur=620000,sub=3,hair=1.15,mage=mg); medama(n,mg,r=.0175,hl=.10,oku=.0975); hojo(f,60,(.80,.87,1),(-2.2,1.0,2.4),1.8); hojo(f,16,(.86,.88,1),(2.6,.3,2.2),2.); fuchi(f,300,(.66,.82,1),(-2.0,1.0,-1.9),.8); fuchi(f,120,(.45,.62,1),(2.1,.8,-1.8),.8); expo(.95); return dict(ato=ato,th=.74,k=(.24,.28),vig=.25)
def a22():
    cam((.1,.50,1.2),(.1,.95,-5),6.4,(-.9,1.0,-5),5.6); world([(-1,(.006,.008,.015)),(0,(.060,.065,.12)),(1,(.010,.018,.055))],.9); S3=[(.575,.235),(.665,.190),(.755,.145)]
    def ato():
        h=chihei(); im=IT.grad([(-.1,(.0025,.006,.030)),(h-.45,(.007,.018,.070)),(h-.16,(.030,.065,.160)),(h-.03,(.19,.17,.24)),(h+.01,(.42,.25,.20)),(1.1,(.2,.12,.1))]); im,b=IT.ginga(im,.97,.25,-62,.085,.75,seed=23); IT.hoshi(im,20000,(.20+b)*np.clip((h-IT.V)*3,.05,1),21,.75,top=0,vh=h-.02)
        for u,v,c,k,l in((.70,.455,(1.3,.62,.34),1.0,26),(.585,-.03,(.7,.86,1.3),1.1,28),(.52,.40,(.75,.88,1.25),.6,18),(.80,.33,(.8,.9,1.2),.55,18)): IT.kirari(im,IT.px(u),IT.py(v),c,k,l,2.6)
        for u,v in S3: IT.kirari(im,IT.px(u),IT.py(v),(.80,.92,1.25),3.2*(1.25 if u>.64 and u<.70 else 1.),52,4.8,(0,90),1.3); IT.kirari(im,IT.px(u),IT.py(v),(.80,.92,1.25),.8,48,3.,(45,135),1.1)
        for i,(y,am,c) in enumerate(((.060,.17,(.075,.090,.175)),(.030,.12,(.040,.050,.110)),(.0,.08,(.020,.027,.066)))): r=IT.fbm(4+2*i,9,51+i,g=.52)[400]; e=h+.02-y-am*np.clip(r-.40,-.2,1)*1.6; k=IT.SM(-.0012,.0012,IT.V-e[None]); g=np.exp(-np.clip(IT.V-e[None],0,1)/.10); im=im*(1-k[...,None])+k[...,None]*(np.array(c)*g[...,None]+np.array([.17,.16,.25])*(1-g[...,None])*(.55+.7*IT.fbm(3,7,61+i,.5))[...,None])
        ita(im.astype(np.float32))
    def hf(x,z): return F_(x,z)*1.2+.16*math.exp(-((x+.9)/1.7)**2)-max(0,-(z+6.3))*.7-max(0,x-1.2)*.16
    jime(tsuchi((.030,.075,.010),(.07,.14,.022)),-60,60,-40,5,260,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-6,6,-7.2,1.,340000,.13,YO,kaze=.6); uma(('F','s',0,-.95,-5,30,'鹿毛'),0,(0,.12,0),mage=[('neck1',-14,0),('head',-40,0)],hair=1.3,fur=420000); area((4.5,3.6,-9),(-1,1.2,-5),160,(.60,.78,1),2.5); fuchi((-.9,1.2,-5),360,(.60,.80,1),(2.8,1.9,-2.8)); fuchi((-.9,1.2,-5),300,(1,.58,.42),(-3.0,.5,-3.0)); hojo((-.9,1.,-5),26,(.58,.72,1),(3.4,2.2,2.6)); expo(.75); return dict(ato=ato,th=.66,k=(.30,.26),vig=.24)
def b1():
    n=('Y','s',1,1.25,-5,158,'鹿毛'); cam((-.3,.55,2.0),(-.3,.55,-5),6.6,atama(n,1.2,1.8,0),5.6,up=0); world([(-1,(.012,.008,.008)),(0,(.060,.034,.030)),(1,(.030,.018,.024))],1.)
    def ato():
        h=chihei(); im=IT.grad([(-.1,(.0015,.002,.008)),(h-.3,(.004,.005,.016)),(h,(.018,.015,.028)),(1.1,(.002,.002,.004))]); IT.hanabi2(im,.40,.235,.150,(1,.66,.24),(1,.16,.07),'kiku',1,1.25,260); IT.hanabi2(im,.115,.30,.088,(.95,.95,1),(.20,.42,1),'kiku',2,.85,180); IT.hanabi2(im,.645,.10,.098,(1,.62,.22),None,'yanagi',3,1.15,170); IT.hanabi2(im,.90,.24,.070,(1,.80,.5),(.22,.95,.50),'kiku',4,.65,150); IT.hanabi2(im,.235,.47,.050,(1,.5,.6),(.95,.25,.65),'senrin',5,.55,15); IT.hanabi2(im,.53,.43,.045,(1,.7,.3),(1,.8,.45),'senrin',6,.5,13)
        for u,v in((.40,.40),(.645,.30)): t=np.linspace(0,1,260); IT.ten(im,IT.px(u+.006*np.sin(t*5)+0*t),IT.py(v+(h-v)*t),(np.array([1,.6,.28])*.25*(1-t[:,None])**1.5),1.6)
        r=IT.fbm(5,8,71)[300]; e=h-.022-.07*np.clip(r-.36,0,1); k=IT.SM(-.0012,.0012,IT.V-e[None])[...,None]; im=im*(1-k)+k*np.array([.006,.005,.009]); q=np.random.default_rng(4); x=q.normal(.4,.34,260); IT.ten(im,IT.px(x),IT.py(h-.004-.010*q.random(260)**2),np.array([(1,.55,.22),(1,.75,.45),(.8,.9,1.1)])[q.choice(3,260,p=(.6,.3,.1))]*q.uniform(.3,1.6,260)[:,None],1.5); ita(im.astype(np.float32),k=1.35)
    hf=lambda x,z:F_(x,z)*.8+.02-max(0,-(z+6.3+.35*math.sin(x*1.3)+.2*math.sin(x*3.1)))*.45; jime(tsuchi((.030,.075,.010),(.07,.14,.022)),-60,60,-12,5,240,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-6,6,-7.0,1.2,340000,.14,YO,kaze=.4); mi=mat('mizu',(.66,.64,.66),.035,metal=1); q=N(mi,'TexNoise',i_Scale=.9,i_Detail=3); tc=N(mi,'NewGeometry'); L(mi,tc.outputs['Position'],q.inputs['Vector']); b=N(mi,'Bump',i_Strength=.32,i_Distance=.05); L(mi,q.outputs[0],b.inputs['Height']); L(mi,b.outputs[0],B_(mi).inputs['Normal']); heimen(-5.5,-900,900,-2950,mi,-.10)
    uma(n,hair=1.3,mage=[('neck1',-20,0),('head',-36,0)],fur=440000); area((-3.5,5.5,-12),(1.2,.4,-5),520,(1,.46,.20),4); fuchi((1.2,1.4,-5),420,(1,.50,.20),(-2.8,2.2,-3.0)); fuchi((1.2,1.4,-5),300,(1,.40,.16),(2.9,1.6,-2.9)); fuchi((1.2,1.4,-5),90,(.45,.62,1),(3.2,.8,1.4)); hojo((1.2,1.3,-5),30,(1,.62,.40),(-4.2,2.4,1.6)); expo(.55); return dict(ato=ato,th=.66,k=(.36,.40),vig=.22)
def b3():
    sc.R.seed(3); n=('Y','g',1,-.55,-4.4,184,'鹿毛'); cam((-.9,.80,2.4),(-.45,1.20,-5),7.7,(-.6,1.3,-4.3),3.2); w=world([(-1,(.03,.03,.05)),(0,(1.35,.58,.26)),(.06,(.95,.40,.30)),(.20,(.34,.24,.42)),(.45,(.09,.11,.30)),(1,(.025,.045,.17))],.95); kumo(w,(1.35,.50,.34),(.20,.14,.26),.6,.46,.70,9,.9); hi(w,(-.34,.045,-.94),(1,.60,.26),60,.7); sun((-.34,.14,-.93),6.,(1,.66,.44),1.); hf=lambda x,z:F_(x,z); jime(tsuchi((.030,.075,.010),(.07,.14,.022)),-90,90,-101,4.5); kusa(hf,-6,6,-11,1.8,380000,.12,kaze=.7); kusa(hf,-60,60,-98,-11,260000,.18,w=.007); saku(-40,40,-19,ki_kui(),hf=hf)
    do=mura(mat('dote',ro=1),.6,(.020,.026,.010),(.060,.064,.024)); mesh('dote',[(-260,-.1,-92),(260,-.1,-92),(260,5.0,-101),(-260,5.0,-101),(260,5.0,-109),(-260,5.0,-109)],[(0,1,2,3),(3,2,4,5)],do,False); kusa(lambda x,z:min(5.0,(-92-z)*.556),-64,64,-101.4,-92,110000,.34,w=.016); r=np.random.default_rng(2); K=ki_kui(); se=mat('sen',(.01,.01,.01))
    for x in np.arange(-90,91,15): tube([(x,5,-107.5),(x,12.6,-107.5)],.15,K); tube([(x-.9,11.9,-107.5),(x+.9,11.9,-107.5)],.07,K)
    [tube([(x+15*t,11.8-.5*math.sin(math.pi*t),-107.5+q) for t in np.linspace(0,1,9)],.034,se) for x in np.arange(-90,76,15) for q in(-.4,.4)]
    b0=set(D.objects)
    for i in range(3): kisha(-50+i*16.6,-33.8+i*16.6,-104.4,5.0)
    bpy.context.view_layer.update(); M4=Matrix.Translation(V3(-50,5,-104.4))@Matrix.Scale(1.45,4)@Matrix.Translation(-Vector(V3(-50,5,-104.4)))
    for o in D.objects:
        if o not in b0: o.matrix_world=M4@o.matrix_world
    for m in D.materials:
        if m.name.split('.')[0]=='mado': B_(m).inputs['Emission Strength'].default_value=8
    T=[ki(20+i,8) for i in range(2)]; mori(T,[(x+R.uniform(-3,3),-135-R.uniform(0,50)) for x in np.arange(-115,116,8)],6,(.8,1.5)); yama(-520,74,(.10,.07,.15),43,kasu=(.80,.36,.24)); uma(n,sh=dict(star=1,stripe=.016),fur=440000); tobi(hf,ashi(n,lim=.45),240,(.12,.12,.04),(.002,.010),.5,2,d=(1,0),shape=3); fuchi((-.6,1.3,-4.4),330,(1,.70,.44),(-2.8,1.6,-2.8)); fuchi((-.6,1.3,-4.4),260,(1,.66,.42),(2.8,1.9,-2.8)); hojo((-.6,1.2,-4.4),60,(.92,.90,1),(-3.6,2.2,2.2)); nagasu(.30); expo(.25); return dict(th=.74,k=(.28,.30),vig=.2)
def atode(n,f):
    import cv2; p=W3+f'o/{n}.png'; a=cv2.imread(p)[...,::-1].astype(np.float32)/255; cv2.imwrite(p,(np.clip(f(a),0,1)*255).astype('uint8')[...,::-1])
def iki(im,P,s=1.):
    """白い息"""
    import cv2; h,w=im.shape[:2]; n=cv2.resize(IT.fbm(14,6,3,g=.6),(w,h)); Y,X=np.mgrid[0:h,0:w]
    for(u,v,d,k) in P:
        for j in range(7): t=j/6; x=(u+d*(.006+.060*t))*w; y=(v+.012+.018*t)*h; r=(.007+.022*t)*w; im=im+(np.exp(-((X-x)**2+((Y-y)*1.5)**2)/r**2)*np.clip((n-.34)*3.4,0,1)*(1-t*.75)*.34*k)[...,None]*np.array([1,.97,.90],np.float32)
    return im
def b6():
    a=('A','s',1,-1.42,-5.0,-3,'青鹿毛'); n=('Y','s',0,1.26,-4.9,183,'鹿毛'); ma=[('neck1',-2,0),('head',4,0)]; mn=[('neck1',0,0),('head',-2,0)]; p=atama(a,1.42,1.53,0,mage=ma); q=atama(n,1.42,1.53,0,mage=mn); mv=(float(p[0]-q[0]+.66),-.035,0); cam((-.1,.72,1.6),(-.05,1.34,-5),5.5,(0,1.5,-4.9),3.2); world([(-1,(.10,.11,.10)),(0,(.72,.72,.60)),(1,(.50,.58,.56))],.42); sun((-.20,.52,-.80),12,(1,.84,.55),1.6); hf=lambda x,z:F_(x,z,.07); jime(mura(mat('ochiba',ro=1),4,(.05,.032,.016),(.14,.085,.035)),-50,50,-70,4,200,.07); kusa(hf,-6,6,-10,1.4,260000,.12,((.06,.09,.02),(.20,.17,.06),(.42,.28,.12))); wara(hf,-6,6,-11,1.4,30000,.05,5,((.28,.10,.02),(.60,.30,.06))); m=mura(mat('miki2',ro=.95),3,(.035,.028,.022),(.12,.10,.08),bump=.9,bs=7,dist=.05); r=np.random.default_rng(4)
    for i in range(64):
        z=-9-34*r.random(); x=r.uniform(-16,16)
        if abs(x-.3)<1.2+.05*-z and z>-30: continue
        w_=r.uniform(.12,.28); tube([(x,-.2,z),(x+r.normal()*.1,2.5,z),(x+r.normal()*.25,6,z),(x+r.normal()*.4,11,z)],[w_*1.25,w_,w_*.85,w_*.6],m)
        for _ in range(4): y=r.uniform(2.6,7); t=r.uniform(0,6.3); l=r.uniform(.6,1.8); tube([(x,y,z),(x+math.cos(t)*l*.5,y+.1*l,z+math.sin(t)*l*.5),(x+math.cos(t)*l,y+.35*l,z+math.sin(t)*l)],[w_*.3,w_*.2,.008],m)
    T=[ki(80+i,7,AKI,16000) for i in range(3)]; mori(T,[(x,-16-R.uniform(0,16)) for x in np.arange(-18,18,3) ],9); uma(a,0,(0,-.035,0),mage=ma,fur=420000,hair=1.2); okisa(OB,1.13,-1.42,-5.0); k0=len(OB); uma(n,0,mv,sh=dict(star=1),mage=mn,fur=440000,hair=1.1); okisa(OB[k0:],.95,1.26+mv[0],-4.9); kiri(.085,(1,.94,.78),5.5,.6,bx=(-26,26,-.2,9,-46,-6.4)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); area((.5,3.6,-9),(0,1.4,-5),330,(1,.86,.60),2.5); fuchi((-1.2,1.5,-5),300,(1,.86,.62),(-1.6,2.4,-2.8)); fuchi((1.6,1.5,-5),300,(1,.86,.62),(1.4,2.4,-2.8)); hojo((0,1.2,-5),60,(.92,1,.97),(-3.6,2.4,2.6))
    def ato(): w=lambda p,m,mv_=(0,0,0):w2c(bpy.context.scene,bpy.context.scene.camera,Vector(V3(*atama(p,1.45,1.50,0,mage=m,mv=mv_)))); A,B2=w(a,ma),w(n,mn,mv); g['post']=lambda im:iki(im,[(A[0],1-A[1],1,.0),(B2[0],1-B2[1],-1,.0)])
    g=dict(ato=ato,th=.86,k=(.22,.30),vig=.24); expo(.15); return g
def b10():
    n=('Y','g',1,-1.15,-4.0,-142,'鹿毛'); cam((-.4,.60,1.6),(0,1.20,-5),6.6,(-1.1,1.3,-3.8),2.6); hf=nohara(YU,((1.35,1.10,.84),(.55,.52,.62),.6,.46,.70,34),(.55,.24,-.80),8.5,(1,.70,.38),seed=9,sak=None,num=340000,hk=(.72,.26,-.66)); sun((-.6,.45,.55),7.5,(1,.88,.74),4); yama(-430,80,(.24,.28,.42),47,kasu=(1.0,.74,.50)); C=['栗毛','黒鹿毛','鹿毛','芦毛','栃栗毛','青鹿毛','鹿毛','栗毛','黒鹿毛']; L_=[(2.0,-9.4,4),(4.0,-10.4,6),(.7,-11.6,2),(2.9,-12.9,0),(5.4,-12.6,3),(1.4,-14.9,5),(4.2,-15.6,1),(6.8,-15.2,7),(-.4,-14.2,6)]; uma(n,sh=dict(star=1,stripe=.016),fur=440000); [uma(('Y','g',k,x,z,-142+R.uniform(-4,4),C[i]),fur=26000,hair=.6,seed=i+2,sh=dict(star=i%2)) for i,(x,z,k) in enumerate(L_)]; tobi(hf,ashi(n,lim=.45),130,(.14,.13,.05),(.002,.010),.55,2,d=(.7,-.7),shape=3); kiri(.10,(1,.78,.50),2.0,.6,bx=(-24,24,-.1,2.6,-34,-7.6)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); fuchi((-1.1,1.4,-4),330,(1,.76,.44),(2.8,1.8,-2.6)); fuchi((-1.1,1.4,-4),200,(1,.80,.50),(-2.6,2.2,-2.6)); hojo((-1.1,1.2,-4),26,(1,.95,.9),(-3.6,1.8,3.2)); expo(0); return dict(th=.80,k=(.26,.30),vig=.18)
def b24():
    n=('Y','g',2,.1,-3.7,-24,'栗毛'); cam((.1,.80,2.4),(.1,.80,-5),6.6,(.2,1.4,-4.8),5.6,up=0); w=world([(-1,(.1,.12,.08)),(0,(.90,1.0,1.06)),(.10,(.42,.72,1.10)),(.45,(.085,.33,.95)),(1,(.04,.19,.70))],.85); kumo(w,(1.75,1.70,1.62),(.66,.74,.88),.85,.50,.64,9,1.); sun((-.50,.52,.42),8.5,(1,.91,.74),.8); hi(w,(.35,.35,-.86),(1,.95,.85),12,.25)
    def ike(x,z): d=max(.3,2.4-z); return max(abs(x-.1)/(.335*d),(-4.0-z)/5.2)+.07*math.sin(x*1.9+z*1.3)+.04*math.sin(x*4.1-z*3)
    hf=lambda x,z:F_(x,z)*.7+.03-.22*(1-min(1,max(0,(ike(x,z)-.90)/.22))); jime(tsuchi((.030,.075,.010),(.07,.14,.022)),-80,80,-130,3,420,f=lambda x,z:hf(x,z)-F_(x,z)); K=((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)); yk=lambda x,z:ike(x,z)>1.02
    kusa(hf,-9,9,-17,-4,330000,.12,K); kusa(hf,-5.5,5.5,-4,1.5,330000,.12,K,seed=5)
    kusa(hf,-40,40,-60,-15,150000,.17,K,w=.005); mizu([(-1.25,-4.20),(-1.5,-4.35)],-7.5,7.5,2.3,-11.5,c=(.80,.86,.92),a=.010,nami=.0022,far=-11.6,y=-.045); T=[ki(40+i,8,((.045,.11,.015),(.14,.26,.04))) for i in range(3)]; mori(T,[(x+R.uniform(-2,2),-120-R.uniform(0,40)) for x in np.arange(-110,110,9)],8,(.6,1.0)); yama(-430,17,(.20,.34,.50),53,kasu=(.72,.86,.96)); uma(n,0,(0,.60,0),sh=dict(star=1,stripe=.016,socks=[0,0,.2,0]),hair=1.5,mage=[('neck1',-6,0)],fur=440000); ps=math.radians(-24); RM=Matrix.Translation(V3(.1,1.4,-3.7))@Matrix.Rotation(math.radians(13),4,Vector((math.sin(ps),-math.cos(ps),0)))@Matrix.Translation(-Vector(V3(.1,1.4,-3.7)))
    for o in OB: o.matrix_world=RM@o.matrix_world
    m=mat('shibuki',(.9,.95,1),.05,em=.55,ec=(.85,.93,1)); r=np.random.default_rng(3); N_=700; t=r.random(N_); a=r.uniform(-.9,.9,N_); v=r.uniform(.3,1.25,N_); P=np.c_[-1.35+np.sin(a)*v*t*1.3+.25*t,np.maximum(0,v*(t*2.3-t*t*2.2))*.8,-4.25+r.normal(size=N_)*.16]; q=.003+.011*r.random(N_)**3; tsubu('shibuki',P,np.c_[q,q*r.uniform(.8,1.7,N_),q],m); fuchi((.1,1.6,-4.8),240,(1,.96,.86),(2.6,2.2,-2.6)); hojo((.1,1.5,-3.8),36,(1,1,1),(-3.2,1.2,3.4)); hojo((.1,1.3,-3.8),30,(.90,1,.92),(1.4,-1.15,3.2),2.5); expo(-.15); return dict(th=.92,k=(.16,.18),vig=.1)
W_=(.05,.95,.07,.82)
FIT=dict(a1=((0,1),W_),a2=((0,1,2),(.02,.98,.09,.97)),a3=((0,1),W_),a4=((0,),(.55,.95,.20,.82)),a6=((0,1),(.05,.95,.07,.72)),a7=((0,),(.3,.95,.3,.82)),a10=((0,1),(.05,.95,.22,.82)),a12=((0,),(.52,.97,.06,.80)),a20=((0,1),(.03,.97,.20,.83)),a22=((0,),(.04,.50,.24,.82)),a23=((0,1),W_),a24=((1,),(.08,.92,.08,.82)),a25=((0,1),W_),a26=((0,1),(.03,.97,.10,.84)),b1=((0,),(.50,.97,.20,.82)),b2=((0,),(.05,.95,.06,.82)),b3=((0,),W_),b5=((0,1),(.04,.96,.20,.83)),b6=((0,),(.05,.96,.08,.82)),b10=((0,),(.05,.60,.08,.82)),b11=((0,),W_),b18=((0,),(.05,.95,.07,.82)),b19=((0,1),(.04,.90,.07,.82)),b24=((0,),(.08,.92,.07,.64)))
ME=dict(a1=(.17,(0,1)),a4=(.30,(0,)),a6=(.17,(0,1)),a9=(.24,(0,)),a10=(.22,(0,1)),a12=(.42,(0,)),a17=(.12,(0,1)),a22=(.20,(0,)),a26=(.27,(0,1)),b1=(.19,(0,)),b3=(.22,(0,)),b6=(.30,(0,)),b8=(.21,(0,1)),b18=(.32,(0,)))
FIT.update(a1=((0,1),(.16,.84,.17,.82)),a3=((0,1),(.05,.95,.20,.83)),a6=((0,1),(.20,.80,.12,.475)),a22=((0,),(.07,.46,.30,.82)),b1=((0,),(.58,.97,.22,.82)),b3=((0,),(.20,.80,.30,.83)),b6=((0,1),(.03,.97,.10,.83)),b10=((0,),(.05,.56,.07,.83)),b24=((0,),(.10,.90,.06,.58)))
ME.update(a1=(.14,(0,1)),a3=(.33,(0,1)),a6=(.15,(0,1)),a9=(.21,(0,)),a22=(.16,(0,)),b1=(.16,(0,)),b3=(.25,(0,)),b6=(.23,(0,1)),b10=(.33,(0,)),b24=(.42,(0,)))
if __name__=='__main__':
    for n in sys.argv[1:]:
        t=time.time()
        try:
            import importlib; importlib.reload(sc); lib.KE_=1.; R.seed(7); UM.clear(); HO.clear(); OB.clear(); FU.clear(); reset(); g=globals()[n](); ob=[UM[i] for i in FIT[n][0]] if n in FIT else []; w=awase(ob,FIT[n][1]) if n in FIT and FIT[n][1] else ''; g.pop('ato',lambda:0)(); l_=akarusa([UM[i] for i in ME[n][1]],ME[n][0],n) if n in ME else ''; n in('b19','a22','a17') and [(setattr(q.inputs['Roughness'],'default_value',.7),[setattr(q.inputs[v],'default_value',.03) for v in('Specular IOR Level','Sheen Weight') if v in q.inputs]) for m in D.materials if m.name.split('.')[0] in(('ke','sanke') if n=='a17' else ('ke',)) for q in m.node_tree.nodes if 'Roughness' in q.inputs]; n in('a1','a3','a6','a9','a22','b1','b3','b6','b10','b24') and [[setattr(q.inputs[v],'default_value',x) for v,x in(('Sheen Weight',0),('Specular IOR Level',.38),('Roughness',.44)) if v in q.inputs and not q.inputs[v].is_linked] for m in D.materials if m.name.split('.')[0] in('uma','sanke') for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']; n in('a17','b8') and [[setattr(q.inputs[v],'default_value',x) for v,x in(('Sheen Weight',0),('Specular IOR Level',.06),('Coat Weight',0),('Roughness',.75)) if v in q.inputs and not q.inputs[v].is_linked] for m in D.materials if m.name.split('.')[0] in('uma','ke','sanke') for q in m.node_tree.nodes if q.type=='BSDF_PRINCIPLED']; post=g.pop('post',None); t1=time.time(); [setattr(m.cycles,'emission_sampling','NONE') for m in D.materials]; dasu(n); post and atode(n,post); glow(n,**g); print(n,w,l_,'組む',round(t1-t),'描く',round(time.time()-t1),flush=True)
        except Exception: import traceback; print(n,'ERR',traceback.format_exc()[-700:],flush=True)
