import sys,time; sys.path.insert(0,'/home/claude/w/b3'); from lib import *
R=random.Random(7); OK=mura; F_=lambda x,z,a=.05,s=.35:a*(noise.fractal(Vector((x*s,z*s,0)),1,2,4))
def ki_kui(): return mura(mat('ki',ro=.9),8,(.14,.095,.06),(.32,.245,.17),bump=.5)
def tsuchi(c0=(.018,.030,.008),c1=(.045,.062,.018)): return mura(mat('tsuchi',ro=1,spec=.1),1.2,c0,c1)
def expo(v,look='AgX - Medium High Contrast'): s=bpy.context.scene; s.view_settings.exposure=v; s.view_settings.look=look
def yozora(stops,k=1.,ama=None,add=None,seed=1,n=5200):
    def fn(x,y,z):
        a=sora_grad(y,stops)+hoshi(x,y,z,seed,n,k)*np.clip((y-.01)*9,0,1)[...,None]
        if ama: a=a+amano(x,y,z,*ama[0],**ama[1])*np.clip((y+.0)*6,0,1)[...,None]
        return a+add(x,y,z) if add else a
    return sora_img(fn)
def a1():
    cam((-.9,2.0,4.2),(-1.9,1.35,-5),10.5,(1.2,1.2,-5),3.2); yozora([(-.2,(.004,.006,.012)),(0,(.030,.036,.060)),(.18,(.010,.016,.036)),(1,(.003,.005,.014))],1.1)
    def hf(x,z): e=max(0,-(z+8.5)); return F_(x,z)-min(26,e*.30+max(0,e-20)*.02)*(1 if e>0 else 0)+(0 if z>-420 else (-z-420)*.02)
    jime(tsuchi(),-420,420,-900,7,220,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-9,9,-13,3.4,340000,.11,kaze=.5); yama(-900,110,(.010,.013,.024),4,-1400,1400); yama(-760,60,(.006,.008,.016),9,-1300,1300)
    kabe=mura(mat('kabe',ro=.8),3,(.10,.09,.08),(.22,.20,.17)); yane=mat('yane',(.035,.04,.05),.6); mado=mat('mado',(1,.7,.35),em=26,ec=(1,.60,.24)); gai=mat('gai',(1,.7,.4),em=420,ec=(1,.66,.32)); H=[]
    for t in range(3):
        a=box(-4,4,-1,3,-3,3,kabe,0); b=mesh('y',[(-4.6,2.9,-3.6),(4.6,2.9,-3.6),(4.6,2.9,3.6),(-4.6,2.9,3.6),(-4.6,5,0),(4.6,5,0)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],yane,False); w=[box(x,x+1.3,.8,2.1,3.0,3.06,mado,0) for x in((-3,-.6,1.8),(-3.2,1.2),(-1.5,))[t]]; H.append([a,b]+w)
    def oku(x,z,a): 
        y=hf(x,z)
        for o in H[R.randrange(3)]: q=o.copy(); bpy.context.scene.collection.objects.link(q); q.matrix_world=Matrix.Translation(V3(x,y,z))@Matrix.Rotation(a,4,'Z')@Matrix.Scale(1.25,4)
    for _ in range(620): t=R.random()**1.5; z=-70-620*t; x=R.gauss(-90-60*t,110+150*t)*(.5+.7*t); oku(x,z,R.uniform(-.5,.5))
    li=D.meshes.new('li'); bm=bmesh.new()
    for r_ in range(9):
        x0,x1,z0,z1=R.uniform(-260,-60),R.uniform(-20,190),R.uniform(-90,-240),R.uniform(-260,-680)
        for i in range(46): t=i/45; x=x0+(x1-x0)*t+14*math.sin(t*9+r_); z=z0+(z1-z0)*t; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.34+.0011*-z,matrix=Matrix.Translation(V3(x,hf(x,z)+6,z)))
    bm.to_mesh(li); bm.free(); obj('li',li,gai)
    for o in [o for h in H for o in h]: o.hide_render=True
    # 近くの厩舎
    for x,z,w in((-7.2,-15.5,7),(-15,-22,8)): 
        y=hf(x,z); box(x-w/2,x+w/2,y-1,y+2.5,z-2,z+2,kabe,.02); mesh('y',[(x-w/2-.5,y+2.4,z-2.6),(x+w/2+.5,y+2.4,z-2.6),(x+w/2+.5,y+2.4,z+2.6),(x-w/2-.5,y+2.4,z+2.6),(x-w/2-.5,y+4.1,z),(x+w/2+.5,y+4.1,z)],[(0,1,5,4),(2,3,4,5),(0,4,3),(1,2,5)],yane,False); [box(x-w/2+.7+i*1.6,x-w/2+1.5+i*1.6,y+1,y+1.8,z+2,z+2.05,mado,0) for i in range(4)]; lamp((x,y+2.0,z+3),160,(1,.62,.28),.2)
    uma('y1',0,hair=1.2); uma('y1',1); area((-9,2.2,-14),(1,1.1,-5),900,(1,.62,.30),5,2); area((-3,5,-16),(1,1.3,-5),420,(1,.66,.36),8,2); area((-4,5,8),(1,1,-5),60,(.45,.6,1),8); expo(1.1); return dict(th=.55,k=(.5,.45))
def a2():
    cam((0,1.15,5.5),(0,1.45,-7),11.5,(0,1.3,-7.5),2.4); d=(.05,.065,-1); w=world([(-1,(.05,.03,.02)),(0,(1.5,.62,.22)),(.07,(1.1,.42,.24)),(.2,(.42,.25,.34)),(1,(.07,.10,.28))],.9); kumo(w,(1.7,.66,.34),(.34,.17,.24),.7,.45,.68,2); hi(w,d,(1,.62,.28),90,.8,.9992); sun(d,16,(1,.56,.24),1); sun((-.5,.5,.7),.9,(.6,.68,1),20)
    hf=lambda x,z:F_(x,z); jime(tsuchi((.05,.028,.014),(.11,.065,.032)),-90,90,-160,6.5); kusa(hf,-8,8,-9,4,150000,.10,((.10,.10,.02),(.24,.20,.05),(.45,.32,.12))); kusa(hf,-50,50,-90,-9,160000,.16,((.10,.10,.02),(.24,.20,.05),(.45,.32,.12)),w=.004); yama(-420,50,(.20,.10,.13),5,kasu=(1.1,.48,.24))
    for i in range(12): uma('g1',i,fur=70000 if i%4==0 else 30000,hair=.5)
    kiri(.055,(1,.72,.45),3.4,.62,bx=(-26,26,-.1,4.5,-34,-4.6)); r=np.random.default_rng(3); m=mat('tsubu',(.09,.05,.025),1); bm=bmesh.new()
    for _ in range(900): x,z=r.uniform(-7,7),r.uniform(-12,-3); y=abs(r.normal())*.42; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.006+.022*r.random()**3,matrix=Matrix.Translation(V3(x,y,z)))
    me=D.meshes.new('t'); bm.to_mesh(me); bm.free(); obj('t',me,m); bpy.context.scene.cycles.samples=min(56,bpy.context.scene.cycles.samples); expo(-.2); return dict(th=.72,k=(.30,.34))
def a3():
    cam((-.9,1.05,3.0),(-1.5,1.55,-5),9.0,(.6,1.1,-5),2.6); w=world([(-1,(.6,.7,.9)),(0,(1.0,.92,.84)),(.12,(.55,.74,1.0)),(.5,(.14,.36,.82)),(1,(.06,.20,.62))],1.); kumo(w,(1.5,1.46,1.4),(.60,.68,.82),.62,.50,.66,5); hi(w,(-.52,.30,-.8),(1,.90,.72),60,.35); sun((-.55,.34,-.6),7,(1,.88,.70),.8); sun((-.5,.5,.7),1.6,(.75,.86,1),12)
    P=[(x+.0,-5.0+s*.13+(-.0)) for i,x in enumerate(np.arange(.9,16,.36)) for s in((1 if i%2 else -1),)]+[(x,-6.2+(.17 if i%2 else -.17)) for i,x in enumerate(np.arange(3.0,16,.55))]; f=ashiato(P,.07,.09); hf=lambda x,z:F_(x,z,.10,.22)+f(x,z); jime(yukimat(),-60,60,-130,6,60,.10,.22); D.objects[-1] if 0 else None
    g=jime(yukimat(),-8,12,-9,3.5,900,0,.22,hf); g.location.z+=.03
    kirakira(lambda x,z:hf(x,z)+.03,-8,8,-16,2.6,2600,14,.0035); T=[ki(i,8,((.25,.32,.22),(.55,.62,.5)),5000) for i in(3,4)]; mori(T,[(x+R.uniform(-3,3),-38-R.uniform(0,22)) for x in range(-50,50,4)],3); P_=ki_kui(); saku(-26,26,-13,P_,hf=lambda x,z:F_(x,z,.10,.22)); ym=mat('kasa',(.9,.93,.98),.6)
    for i in range(22): x=-26+52*i/21; y=F_(x,-13,.10,.22); box(x-.09,x+.09,y+1.31,y+1.42,-13.09,-12.91,ym,.04)
    yama(-460,95,(.42,.55,.78),8,kasu=(.86,.88,.94)); uma('s3',0); uma('s3',1); expo(-.35); return dict(th=.9,k=(.2,.2),vig=.08)
def hakucho(p,px,t,yaw,m,mk):
    """白鳥。体・首・羽（羽の筋つき）"""
    c,s=math.cos(yaw),math.sin(yaw); W_=lambda x,y,z:(p[0]+(x*c-z*s)*px,p[1]+y*px,p[2]+(x*s+z*c)*px); O=[]
    n=14; v=[]; f=[]; P=[(-1.42,-.02,.020),(-1.34,-.01,.050),(-1.24,.0,.056),(-1.1,-.015,.040),(-.85,-.035,.045),(-.6,-.03,.062),(-.42,-.01,.11),(-.2,0,.17),(.05,-.01,.185),(.3,.0,.14),(.5,.02,.07),(.72,.03,.012)]
    for i,(x,y,r) in enumerate(P):
        for j in range(n): a=2*math.pi*j/n; v.append(W_(x,y+math.sin(a)*r,math.cos(a)*r*(1.0 if r<.1 else 1.1)))
    f=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(P)-1) for j in range(n)]; mesh('h',v,f,m); mesh('k',[W_(-1.55,-.035,0),W_(-1.38,.02,.03),W_(-1.38,.02,-.03),W_(-1.38,-.045,0)],[(0,1,2),(0,1,3),(0,2,3)],mk,False)
    for sd in(1,-1):
        v=[];f=[]
        for i in range(17):  # 羽を1枚ずつ
            u=i/16; sp=.18+1.25*u; an=t*(.30+.55*u); bx=-.22+.05*u+.22*u*u; by=.08+sp*math.sin(an*.9); bz=sd*sp*math.cos(an*.9); l=.46-.10*u+(.10 if u>.7 else 0); tx=bx+l*(.96-.55*max(0,u-.62)/.38); tz=bz+sd*l*(.10+.75*max(0,u-.62)/.38); k=len(v); w_=.060
            for q,ww in((0,.7),(.35,1),(.75,.95),(1,.25)): x=bx+(tx-bx)*q; z=bz+(tz-bz)*q; y=by+.012*(i%2)-.05*q*q*(1-abs(t)*.3); v+=[W_(x,y,z-w_*ww),W_(x,y+.008,z+w_*ww)]
            f+=[(k+2*j,k+2*j+1,k+2*j+3,k+2*j+2) for j in range(3)]
        mesh('ha',v,f,m,False); mesh('ue',[W_(*q) for i in range(9) for u in [i/8] for q in((-.26+.05*u+.22*u*u,.08+(.14+1.3*u)*math.sin(t*(.30+.55*u)*.9)+.03,sd*(.14+1.3*u)*math.cos(t*(.30+.55*u)*.9)),(-.02+.05*u+.24*u*u,.09+(.14+1.3*u)*math.sin(t*(.30+.55*u)*.9)+.035,sd*(.14+1.25*u)*math.cos(t*(.30+.55*u)*.9)))],[(2*i,2*i+1,2*i+3,2*i+2) for i in range(8)],m)
def a4():
    cam((0,1.05,2.4),(-.75,1.85,-5),7.2,(.75,1.1,-5),3.5); w=world([(-1,(.06,.05,.08)),(0,(1.25,.66,.42)),(.08,(.95,.50,.46)),(.25,(.36,.34,.60)),(1,(.07,.12,.36))],1.); kumo(w,(1.35,.72,.60),(.36,.28,.44),.55,.50,.72,8,.8); d=(-.42,.075,-.9); hi(w,d,(1,.66,.38),60,.5); sun(d,8,(1,.62,.36),1); sun((-.5,.45,.7),1.3,(.72,.74,1),18)
    hf=lambda x,z:F_(x,z)-min(14,max(0,-(z+9))*.16); jime(tsuchi(),-260,260,-620,5,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-7,7,-12,2.0,330000,.11); yama(-620,62,(.20,.16,.30),12,kasu=(.98,.58,.46)); yama(-430,26,(.10,.08,.16),15,kasu=(.55,.34,.34)); mi=mat('mizu',(.05,.06,.1),.04,spec=.8); mesh('mi',[(-180,-13.6,-170),(120,-13.6,-170),(120,-13.6,-420),(-180,-13.6,-420)],[(0,1,2,3)],mi,False)
    m=mat('shiro',(.93,.92,.90),.6,em=.12,ec=(.9,.78,.78)); tr=N(m,'BsdfTranslucent'); tr.inputs[0].default_value=(1,.82,.70,1); mx=N(m,'MixShader'); mx.inputs[0].default_value=.32; L(m,B_(m).outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0]); mk=mat('kuchi',(.05,.035,.01),.4)
    for i in range(10): hakucho((-6.4+i*1.42,7.9-abs(i-3)*.16+i*.10,-15.5-i*.55),.78,math.sin(i*1.9)*.95,.06,m,mk)
    for i in range(1,4): hakucho((-6.4+i*1.42-.3,7.9-i*.72,-14.6-i*.4),.78,math.sin(i*2.3+1)*.95,.06,m,mk)
    uma('y1b',1); expo(.15); return dict(th=.8,k=(.25,.25))
def a6():
    cam((0,1.0,4),(0,.62,-5),9.6,(0,1.1,-5.2),4); yozora([(-.3,(.006,.010,.024)),(0,(.075,.105,.20)),(.12,(.030,.050,.115)),(.5,(.008,.016,.050)),(1,(.004,.008,.03))],1.25,(((.62,.55,.30),),dict(k=.34)),seed=5,n=7000); mi=mat('mizu',(.002,.003,.006),.012,spec=1.,ior=1.45); q=N(mi,'TexNoise',i_Scale=1.1,i_Detail=3); tc=N(mi,'NewGeometry'); L(mi,tc.outputs['Position'],q.inputs['Vector']); b=N(mi,'Bump',i_Strength=.035,i_Distance=.05); L(mi,q.outputs[0],b.inputs['Height']); L(mi,b.outputs[0],B_(mi).inputs['Normal']); B_(mi).inputs['Metallic'].default_value=.55; B_(mi).inputs['Base Color'].default_value=(.55,.62,.75,1)
    mesh('mi',[(-300,0,20),(300,0,20),(300,0,-320),(-300,0,-320)],[(0,1,2,3)],mi,False); yama(-320,26,(.006,.010,.022),21); hf=lambda x,z:0; r=np.random.default_rng(2)
    for _ in range(70): x,z=r.uniform(-9,9),r.uniform(-12,1.5); (abs(x)>2.2 or z>-3) and kusa(lambda a,b:-.03,x-.16,x+.16,z-.1,z+.1,46,.20,seed=int(r.integers(1e6)),kaze=0)
    uma('m6',0,hair=1.1); uma('m6',1); sun((.35,.6,-.7),.55,(.62,.76,1),2); area((-3,5,6),(0,1,-5),70,(.5,.66,1),8); area((5,3,-10),(0,1,-5),150,(.55,.72,1),6); expo(1.0); return dict(th=.55,k=(.35,.3))
def maboroshi(name,i,mv=(0,0,0),c=(1,.66,.26),k=3.,nori=True):
    """光でできた馬（ふちが強く光り、中は透ける）"""
    B,pal,o=hone(name,i); m=D.materials.new('mabo'); m.use_nodes=True; t=m.node_tree; t.nodes.clear(); out=N(m,'OutputMaterial'); em=N(m,'Emission'); em.inputs[0].default_value=col(c); tr=N(m,'BsdfTransparent'); lw=N(m,'LayerWeight'); lw.inputs[0].default_value=.35; mx=N(m,'MixShader'); p=N(m,'Math',operation='POWER'); p.inputs[1].default_value=1.3; L(m,lw.outputs['Facing'],p.inputs[0]); a=N(m,'MapRange'); a.inputs[3].default_value=.16; a.inputs[4].default_value=.95; L(m,p.outputs[0],a.inputs[0]); L(m,a.outputs[0],mx.inputs[0]); s=N(m,'MapRange'); s.inputs[3].default_value=.5*k; s.inputs[4].default_value=2.2*k; L(m,p.outputs[0],s.inputs[0]); L(m,s.outputs[0],em.inputs[1]); L(m,tr.outputs[0],mx.inputs[1]); L(m,em.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],out.inputs[0])
    for q in(('body0','jock0') if nori else('body0',)): u=MS[q]; P=skin(u,B)+np.array(mv); ob=mesh(q,P.tolist(),u['f'].tolist(),m); w=ob.modifiers.new('w','WELD'); w.merge_threshold=.0006; z=ob.modifiers.new('s','SUBSURF'); z.render_levels=z.levels=1
    n0=len(D.hair_curves); ke(B,pal,mv,.7,3,1); D.hair_curves[-1].materials.clear(); [hc.materials.clear() or hc.materials.append(m) for hc in D.hair_curves if hc.name.startswith('ke') and hc.materials and hc.materials[0] and hc.materials[0].name.startswith('ke') and hc==D.hair_curves[-1]]; D.hair_curves[-1].materials.append(m) if not D.hair_curves[-1].materials else None
    r=np.random.default_rng(4); P=skin(MS['body0'],B)+np.array(mv); bm=bmesh.new(); f=B[BI['spine']][:,0]; f=f/np.linalg.norm(f)
    for _ in range(700): q=P[r.integers(len(P))]-f*abs(r.normal())*.55+r.normal(size=3)*.07; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.003+.008*r.random()**2,matrix=Matrix.Translation(V3(*q)))
    me=D.meshes.new('hi'); bm.to_mesh(me); bm.free(); obj('hi',me,mat('hi',c,em=k*6,ec=c))
HK=1
def nohara(stops,km,d,e,sc=(1,.9,.7),seed=1,kc=None,ama=.9,mor=True,sak=-15,num=420000,gr=None,hk=None):
    """ふつうの放牧地：草・柵・木立・山・空"""
    w=world(stops,ama); km and kumo(w,*km); hi(w,(d[0],max(d[1],.03),-abs(d[2])) if hk is None else hk,sc,40,.25); sun(d,e,sc,1.); hf=lambda x,z:F_(x,z,.06); jime(tsuchi(),-110,110,-170,7,150,.06); g=dict(c=gr) if gr else {}; kusa(hf,-9,9,-13,4,num,.11,seed=seed,**g); kusa(hf,-60,60,-110,-12,260000,.17,seed=seed+1,w=.0045,**g)
    if mor: T=[ki(seed*5+i,7.5,**(dict(ha=mor) if isinstance(mor,tuple) else {})) for i in range(3)]; mori(T,[(x+R.uniform(-2,2),-48-R.uniform(0,26)) for x in np.arange(-64,64,2.6)],seed)
    if sak: saku(-30,30,sak,ki_kui(),hf=hf)
    return hf
YU=[(-1,(.05,.05,.04)),(0,(1.15,.80,.48)),(.09,(.80,.70,.66)),(.30,(.30,.44,.72)),(1,(.10,.22,.55))]
def a7():
    cam((-.2,1.0,3.6),(-.25,1.15,-5),8.0,(1.0,1.1,-4.4),2.4); nohara(YU,((1.35,1.1,.86),(.50,.50,.62),.6,.46,.70,4),(-.62,.30,.60),5,(1,.78,.50)); yama(-430,70,(.22,.28,.42),31,kasu=(.95,.72,.52)); sun((.5,.28,-.8),5,(1,.70,.40),1); uma('f7',1,sh=dict(star=1)); maboroshi('r7',1,k=1.15); expo(.1); return dict(th=.74,k=(.35,.35))
def mikaduki(x,y,z,d,R_,tilt,k=9.):
    v=dir_(d); a=maru(x,y,z,d); e1=dir_(np.cross([0,1,0],v)); e2=np.cross(v,e1); p=(x*e1[0]+y*e1[1]+z*e1[2])/R_; q=(x*e2[0]+y*e2[1]+z*e2[2])/R_; c,s=math.cos(tilt),math.sin(tilt); p,q=p*c+q*s,-p*s+q*c; n=np.hypot(p,q); lit=np.clip((-p-np.sqrt(np.clip(1-q*q,0,1))*.55)*7,0,1); m=(a<1.5)*np.clip((1-n)*40,0,1); return ((m*(lit*k+.02))[...,None]*np.array([1,.95,.84])+(np.exp(-a/.11)*.10+np.exp(-a/.03)*.18)[...,None]*np.array([.8,.9,1.2])).astype(np.float32)
def a9():
    cam((-.05,1.08,-1.35),(-.02,1.07,-5),2.05,(.25,1.05,-4.35),2.0); d=(-.86,.42,-2.2); yozora([(-.3,(.010,.014,.03)),(0,(.10,.12,.22)),(.15,(.040,.058,.14)),(1,(.006,.012,.045))],.9,add=lambda x,y,z:mikaduki(x,y,z,d,.085,.45),seed=8,n=4200); hf=lambda x,z:F_(x,z); jime(tsuchi(),-60,60,-120,2); kusa(hf,-6,6,-30,-3,90000,.12); T=[ki(40+i,8) for i in range(2)]; mori(T,[(x,-34-R.uniform(0,10)) for x in np.arange(-34,34,2.6)],5)
    uma('k9',1,sh=dict(star=-1.35),fur=520000,sub=3,hair=1.6,mage=[('head',-6,0)]); area((-2.2,2.6,-2.6),(.3,1.1,-4.6),26,(.72,.84,1),1.0); area((2.2,1.8,-6.2),(.3,1.1,-4.6),55,(.55,.72,1),1.0); area((-.2,1.5,-1.3),(.2,1.1,-4.5),9,(.8,.88,1),.5); expo(.9); return dict(th=.7,k=(.3,.3))
def orora(x,y,z,h0=.10,k=1.,seed=5):
    az=np.arctan2(x,-z); el=np.arcsin(np.clip(y,-1,1)); o=np.zeros(x.shape+(3,),np.float32)
    for i in range(4):
        P=(np.cos(az)*3+i*3.1,np.sin(az)*3+i,np.zeros_like(az)+i*1.7); b=h0+i*.055+(nz3(P,1.1,seed+i,3)-.5)*.30; t=(el-b); st=.62+.9*np.clip((nz3((np.cos(az)*14,np.sin(az)*14,P[2]),1.6,seed+i+9,4)-.34)*2.4,0,1); v=np.where(t>0,np.exp(-np.clip(t,0,None)*4.2),np.exp(t*24))*st*np.clip((nz3(P,.7,seed+i+20,2)-.28)*2.6,0,1.3); u=np.clip(t*2.4,0,1)[...,None]; o+=v[...,None]*((1-u)*np.array([1.,.075,.10])+u*np.array([.50,.03,.26]))*(1-.16*i)
    return (o*k).astype(np.float32)
def a10():
    cam((-.9,1.25,4),(-1.5,2.05,-5),11,(1.,1.1,-5.2),3.4); yozora([(-.3,(.02,.006,.01)),(0,(.16,.030,.045)),(.2,(.050,.012,.030)),(1,(.010,.005,.020))],1.15,add=lambda x,y,z:orora(x,y,z,.13,1.05),seed=12,n=6500)
    hf=lambda x,z:F_(x,z,.13,.2); jime(yukimat(),-120,120,-240,7,330,.13,.2); kirakira(hf,-9,9,-16,3,900,5,.003,c=(1,.45,.45)); m=mura(mat('yamayuki',(.7,.75,.85),.8),.03,(.10,.10,.13),(.85,.88,.95),coord='Object',lo=.42,hi=.52); v=[];n=300
    Xs=np.linspace(-620,620,n); Zs=np.linspace(-250,-560,50); v=[(x,max(0,(1-abs(z+430)/190))*(95*(.35+.95*(noise.ridged_multi_fractal(Vector((x/190,z/190,4)),1,2.1,6,1,2)*.45)))-2,z) for z in Zs for x in Xs]; mesh('ym',v,[(i*n+j,i*n+j+1,(i+1)*n+j+1,(i+1)*n+j) for i in range(49) for j in range(n-1)],m)
    T=[ki(50+i,8,karete=True) for i in range(3)]; mori(T,[(x+R.uniform(-2,2),-44-R.uniform(0,30)) for x in np.arange(-50,50,4)],6); uma('y10',0,hair=1.1); uma('y10',1); area((-7,9,-16),(1,1,-5),1500,(1,.20,.22),9); area((6,8,-15),(1,1,-5),900,(1,.22,.30),8); area((-3,5,8),(1,1,-5),170,(1,.42,.46),9); expo(.55); return dict(th=.72,k=(.32,.36))
def hana(x,z,y,R_,tilt,yaw,M,seed):
    """福寿草の花1つ：花びら30枚と、おしべ、つぼみのような葉"""
    r=random.Random(seed); mt=Matrix.Translation(V3(x,y,z))@Matrix.Rotation(yaw,4,'Z')@Matrix.Rotation(tilt,4,'X')
    for ring,(n,l,w,up) in enumerate(((11,1.0,.30,.30),(11,.93,.29,.48),(9,.78,.27,.72))):
        for i in range(n):
            a=2*math.pi*(i+ring*.5)/n+r.gauss(0,.04); L_=R_*l*r.uniform(.94,1.05); v=[];f=[]; u_=up+r.gauss(0,.05)
            for j in range(9):
                t=j/8; s=.10*R_+L_*t*math.cos(u_*(1-.35*t)); h=L_*(math.sin(u_)*t-.10*t*t); ww=R_*w*(math.sin(math.pi*min(1,t*.86+.07))**.7)*.5*(1 if j<8 else .45)
                for q in(-1,-.5,0,.5,1): px=s; py=q*ww; pz=h+R_*.05*(abs(q)**2)*(1-t*.3)-R_*.012*math.cos(q*9); v.append(tuple(mt@Vector((px*math.cos(a)-py*math.sin(a),px*math.sin(a)+py*math.cos(a),pz))))
            f=[(j*5+k,j*5+k+1,j*5+k+6,j*5+k+5) for j in range(8) for k in range(4)]; me=D.meshes.new('hb'); me.from_pydata(v,[],f); me.shade_smooth(); obj('hb',me,M[0]); 
    bm=bmesh.new()
    for i in range(110): a=r.uniform(0,6.28); q=R_*.24*math.sqrt(r.random()); h=R_*(.20+.10*r.random()); p=mt@Vector((q*math.cos(a),q*math.sin(a),h)); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=R_*.020,matrix=Matrix.Translation(p)@Matrix.Scale(1.5,4,Vector((0,0,1))))
    bmesh.ops.create_icosphere(bm,subdivisions=2,radius=R_*.13,matrix=mt@Matrix.Translation((0,0,R_*.10))); me=D.meshes.new('ob'); bm.to_mesh(me); bm.free(); obj('ob',me,M[1]); hc=[]
    for i in range(90):  # 細かく切れた葉
        a=r.uniform(0,6.28); l=R_*r.uniform(.7,1.5); p=Vector(V3(x,y-R_*.25,z)); P=[p]; d=Vector((math.cos(a),math.sin(a),r.uniform(-.25,.55))).normalized()
        for j in range(5): P.append(P[-1]+d*l/5); d=(d+Vector((r.gauss(0,.15),r.gauss(0,.15),-.06))).normalized()
        hc.append(P); [hc.append([P[k]+(Vector((r.gauss(0,1),r.gauss(0,1),.4)).normalized()*l*.05*q) for q in range(6)]) for k in(2,3,4,5)]
    c=D.hair_curves.new('ha'); c.add_curves([6]*len(hc)); c.points.foreach_set('position',np.array([tuple(p) for P in hc for p in P]).ravel()); c.points.foreach_set('radius',np.tile(np.array([1,1,.9,.8,.6,.2])*R_*.016,len(hc))); o=D.objects.new('ha',c); bpy.context.scene.collection.objects.link(o); c.materials.append(M[2]); tube([(x,y-R_*.9,z),(x,y-R_*.4,z),(x,y+.01,z)],R_*.07,M[2])
def a12():
    cam((-.1,.42,1.2),(-.42,.60,-5),3.5,(-.55,.38,-2.35),3.2); w=world([(-1,(.6,.7,.9)),(0,(1.05,.96,.86)),(.15,(.60,.78,1.0)),(1,(.16,.38,.85))],1.); hi(w,(-.5,.35,-.8),(1,.9,.7),20,.3); sun((-.5,.42,-.55),6,(1,.90,.72),1.2); sun((-.3,.6,.7),1.8,(.8,.9,1),15); F2=[(-.62,-2.35,.135,.85,-.25),(-.22,-2.62,.085,.7,.4),(-1.05,-2.75,.075,.6,-.6)]
    def hf(x,z): y=F_(x,z,.10,.5)+.05; q=min(math.hypot(x-a,(z-b)*.9)/(r*1.7) for a,b,r,*_ in F2); return y-.10*(1-min(1,max(0,(q-.6)/.5)))*(z>-3.4)
    jime(yukimat(),-40,40,-90,1.0,60,.10,.5); g=jime(yukimat(),-3,2.5,-5.5,-.8,620,0,.5,lambda x,z:hf(x,z)+.02+.006*noise.noise(Vector((x*22,z*22,1)))); kirakira(lambda x,z:hf(x,z)+.025,-2.6,2.2,-5,-1.0,900,16,.0016)
    M=[mat('hb',(.95,.60,.02),.34,sheen=.3,coat=.15),mat('ob',(.90,.50,.02),.6),mat('ha',(.10,.20,.03),.5)]; m=M[0]; tr=N(m,'BsdfTranslucent'); tr.inputs[0].default_value=(1,.66,.03,1); mx=N(m,'MixShader'); mx.inputs[0].default_value=.38; L(m,B_(m).outputs[0],mx.inputs[1]); L(m,tr.outputs[0],mx.inputs[2]); L(m,mx.outputs[0],m.node_tree.nodes['Material Output'].inputs[0])
    for i,(a,b,r_,t,y) in enumerate(F2): hana(a,b,hf(a,b)+r_*.75,r_,t,y,M,i+3)
    uma('k12',1,(.15,0,.6),fur=260000); uma('k12',0,fur=90000); T=[ki(60+i,8,((.25,.30,.22),(.5,.55,.45)),6000) for i in range(2)]; mori(T,[(x,-26-R.uniform(0,10)) for x in np.arange(-26,26,3)],7); saku(-20,20,-11,ki_kui()); expo(-.3); return dict(th=.9,k=(.2,.22),vig=.1)
def umaya(x0=-4.5,x1=4.5,z=-7.6,h=3.3):
    """馬房の中：板壁・柱・わら"""
    k=mura(mat('ita',ro=.75),3,(.055,.032,.018),(.17,.10,.055),bump=.35,dist=.01); t=D.materials['ita'].node_tree; n=int((x1-x0)/.19)
    for i in range(n): x=x0+i*.19; box(x+.006,x+.184,-.1,h,z-.05+R.uniform(-.006,.006),z,k,.006)
    for x in np.arange(x0,x1+.1,(x1-x0)/4): box(x-.09,x+.09,-.1,h,z,z+.16,k,.015)
    box(x0,x1,h-.2,h,z,z+.2,k,.02); jime(mura(mat('yuka',ro=1),3,(.09,.055,.025),(.17,.11,.05)),x0-3,x1+3,z,3,60); return k
def wara(hf,x0,x1,z0,z1,n,l=.22,seed=1,c=((.42,.27,.09),(.72,.52,.21))):
    r=np.random.default_rng(seed); x,z=r.uniform(x0,x1,n),r.uniform(z0,z1,n); g,e=r.uniform(0,6.28,n),r.normal(0,.24,n); q=l*r.uniform(.4,1.2,n)/2; y=np.array([hf(a,b) for a,b in zip(x,z)])+.015+np.abs(r.normal(0,.035,n)); d=np.c_[np.cos(g)*np.cos(e),np.sin(e),np.sin(g)*np.cos(e)]*q[:,None]; C=np.c_[x,y,z]; P=np.stack([C-d,C+np.c_[0*x,.01+0*x,0*x],C+d],1).reshape(-1,3); hc=D.hair_curves.new('wara'); hc.add_curves([3]*n); hc.points.foreach_set('position',np.c_[P[:,0],-P[:,2],P[:,1]].ravel()); hc.points.foreach_set('radius',np.repeat(.0016*r.uniform(.7,1.5,n),3)); o=D.objects.new('wara',hc); bpy.context.scene.collection.objects.link(o); m=mat('wara',ro=.5); i=N(m,'HairInfo'); rp=N(m,'ValToRGB'); rp.color_ramp.elements[0].color=col(c[0]); rp.color_ramp.elements[1].color=col(c[1]); L(m,i.outputs['Random'],rp.inputs[0]); L(m,rp.outputs[0],B_(m).inputs['Base Color']); hc.materials.append(m); return o
def me_hikaru(name,i,mv=(0,0,0),mage=(),c=(1,.60,.20),k=60,r=.017):
    B,_,_=hone(name,i); B=B.copy(); [mageru(B,*q) for q in mage]; M=B[BI['head']]
    for s in(-1,1): p=M[:,:3]@np.array([1.196,1.800,s*.083])+M[:,3]+np.array(mv); bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=r,matrix=Matrix.Translation(V3(*p))); me=D.meshes.new('me'); bm.to_mesh(me); bm.free(); obj('me',me,mat('mek',c,em=k,ec=c))
def a17():
    cam((0,1.42,.1),(0,1.30,-5),3.3,(0,1.35,-4.6),3.2); world([(-1,(.002,.002,.003)),(1,(.006,.007,.010))],1.); umaya(-4,4,-7.2); wara(lambda x,z:0,-3,3,-7,-3,26000); uma('d17',0,sub=3,fur=420000,hair=1.5,mage=[('head',-4,0)]); uma('d17',1,sub=3,fur=420000,mage=[('neck1',-10,0)]); me_hikaru('d17',0,mage=[('head',-4,0)],k=9); me_hikaru('d17',1,mage=[('neck1',-10,0)],k=9,r=.014); area((2.6,2.6,-6.6),(0,1.4,-4.8),62,(1,.52,.22),.7); area((-2.7,2.3,-6.4),(0,1.3,-4.8),26,(.40,.56,1),.7); area((.6,2.4,-1.6),(0,1.3,-4.8),5.5,(1,.66,.40),.5); expo(.75); return dict(th=.62,k=(.4,.35),vig=.4)
def a20():
    cam((-.2,1.1,3.8),(-.15,1.35,-5),7.6,(.2,1.3,-5),2.6); hf=nohara(YU,((1.3,1.15,.95),(.55,.56,.66),.6,.46,.70,14),(-.55,.38,.66),5.5,(1,.84,.60),sak=None,mor=True,seed=3); m=mat('shiro',(.85,.85,.84),.35); z=-9.2; tube([(-30,1.12,z),(30,1.12,z)],.055,m); [tube([(x,0,z+.25),(x,.8,z+.12),(x,1.1,z)],.035,m) for x in np.arange(-28,29,2.2)]; st=mura(mat('st',ro=.9),1.2,(.28,.26,.26),(.62,.58,.56)); r=np.random.default_rng(3); bm=bmesh.new()
    for i in range(9): box(-60,60,i*1.0,i*1.0+.9,-46-i*1.5,-44.6-i*1.5,st,0)
    for i in range(9):
        for x in np.arange(-44,44,.62): x+=r.normal()*.12; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.20,matrix=Matrix.Translation(V3(x,i*1.0+2.0,-45-i*1.5))); bmesh.ops.create_cube(bm,size=.5,matrix=Matrix.Translation(V3(x,i+1.45,-45-i*1.5)))
    me=D.meshes.new('hito'); bm.to_mesh(me); bm.free(); mh=mat('hito',ro=.9); g=N(mh,'NewGeometry'); rp=N(mh,'ValToRGB'); e=rp.color_ramp.elements; [e.new(x) for x in(.2,.4,.6,.8)]; [setattr(a,'color',col(b)) for a,b in zip(e,((.05,.05,.07),(.35,.30,.27),(.10,.12,.22),(.62,.60,.56),(.30,.10,.08),(.16,.15,.14)))]; L(mh,g.outputs['Random Per Island'],rp.inputs[0]); L(mh,rp.outputs[0],B_(mh).inputs['Base Color']); obj('hito',me,mh)
    uma('r20',0,sh=dict(star=1,stripe=.016,socks=[0,0,.2,0])); kishu('r20',0); uma('r20',1,fur=180000); kishu('r20',1); keri('r20',(0,1)); expo(.1); return dict(th=.8,sepia=.45,vig=.5,grain=.012)
def keri(name,idx,c=(.10,.14,.03),n=260,seed=2,v=.5):
    """蹴り上げた草と土"""
    r=np.random.default_rng(seed); bm=bmesh.new()
    for i in idx:
        B,_,o=hone(name,i); f=B[BI['spine']][:,0]; f=f/np.linalg.norm(f)
        for leg in('fhooL','fhooR','hhooL','hhooR'):
            M=B[BI[leg]]; p=M[:,:3]@np.array(J['bones'][BI[leg]][2])+M[:,3]
            if p[1]>.45: continue
            for _ in range(n//4): t=r.random(); q=p-f*(t*v*1.6)+np.array([0,(t*1.5-t*t*1.4)*v*r.uniform(.3,1.1),0])+r.normal(size=3)*.05*(.5+t); s=.004+.014*r.random()**2.5; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=s,matrix=Matrix.Translation(V3(*q))@Matrix.Rotation(r.uniform(0,3),4,'X')@Matrix.Scale(r.uniform(1,3),4,Vector((1,0,0))))
    me=D.meshes.new('keri'); bm.to_mesh(me); bm.free(); obj('keri',me,mat('keri',c,1))
def a22():
    cam((0,.95,2.4),(-.75,1.75,-5),7.2,(.75,1.1,-5),4); C=dir_((-.60,.72,-1.6)); e1=dir_(np.cross([0,1,0],C)); e2=np.cross(C,e1); a0=-.42; u=lambda p,q:C+e1*(-(p*math.cos(a0)-q*math.sin(a0)))*.075+e2*(-(p*math.sin(a0)+q*math.cos(a0)))*.075
    def add(x,y,z):
        o=np.zeros(x.shape+(3,),np.float32)
        for p,q,k,s,c in((-1,0,60,.0030,(.72,.86,1.3)),(0,.05,60,.0030,(.72,.86,1.3)),(1,0,60,.0030,(.72,.86,1.3)),(-1.6,-3.0,20,.0021,(1.3,.72,.42)),(1.7,-2.7,14,.0019,(.8,.9,1.2)),(-1.4,3.0,14,.0019,(.8,.9,1.2)),(1.8,2.9,26,.0022,(.7,.84,1.3)),(.1,1.1,6,.0014,(.9,.9,1.1)),(.2,1.5,8,.0018,(1.1,.7,.9))): a=maru(x,y,z,u(p,q)); o+=(k*np.exp(-(a/s)**2)+k*.008*np.exp(-a/.012)+k*.0011*np.exp(-a/.05))[...,None]*np.array(c)
        return o
    yozora([(-.3,(.010,.012,.03)),(0,(.34,.22,.24)),(.06,(.17,.15,.27)),(.25,(.040,.062,.17)),(1,(.006,.014,.055))],1.1,(((.9,.15,.45),),dict(k=.12)),add,21,6500); hf=lambda x,z:F_(x,z)-min(16,max(0,-(z+9))*.16); jime(tsuchi(),-260,260,-620,5,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-7,7,-12,2.0,330000,.11); yama(-600,80,(.030,.032,.070),14,kasu=(.20,.14,.19)); yama(-420,34,(.014,.016,.038),19,kasu=(.07,.06,.10)); uma('y1b',1); area((-4,7,-11),(.7,1.1,-5),620,(.62,.78,1),5); area((-3,3,5),(.7,1.1,-5),75,(.55,.68,1),6); expo(.95); return dict(th=.6,k=(.35,.3))
def a23():
    cam((-.3,1.05,2.4),(-.5,1.12,-5),5.8,(-.2,1.1,-4.8),2.4); nohara([(-1,(.1,.1,.1)),(0,(1.15,1.0,.82)),(.12,(.62,.80,1.0)),(.5,(.18,.42,.88)),(1,(.10,.26,.66))],((1.5,1.45,1.38),(.66,.72,.84),.7,.50,.70,3),(-.62,.42,-.45),6.5,(1,.86,.64),seed=4,sak=-10.5,hk=(-.62,.42,-.9)); sun((-.3,.5,.8),2.6,(.9,.94,1),12); uma('w23',0,hair=1.2,fur=340000); uma('w23',1,tint=(.55,.55,.6),fur=340000); expo(-.05); return dict(th=.88,k=(.25,.25),vig=.12)
def a24():
    cam((0,.95,3.6),(0,1.05,-5),6.8,(-.3,1.05,-4.4),2.4); world([(-1,(.3,.32,.33)),(0,(.95,.98,1.0)),(1,(.85,.92,1.0))],.75); sun((.35,.5,-.75),5,(1,.95,.84),4); hf=lambda x,z:F_(x,z); jime(tsuchi(),-60,60,-90,6); kusa(hf,-8,8,-12,3.4,360000,.12); kusa(hf,-25,25,-36,-11,90000,.16,w=.004); saku(-16,16,-11,ki_kui(),hf=hf); T=[ki(70+i,8) for i in range(3)]; mori(T,[(x,-17-R.uniform(0,9)) for x in np.arange(-18,18,3.2)],8); uma('f24',0,fur=80000); uma('f24',1,sh=dict(star=1,stripe=.014)); keri('f24',(1,),n=420,v=.7); kiri(.115,(1,1,1),6.5,.35,bx=(-30,30,-.2,9,-50,-5.4)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); expo(.15); return dict(th=.92,k=(.2,.25),vig=.08)
def tanpopo(hf,n,x0,x1,z0,z1,seed=1,yoke=()):
    r=np.random.default_rng(seed); bm=bmesh.new(); by=bmesh.new()
    for k in range(18): a=2*math.pi*k/18; [bmesh.ops.create_cone(by,cap_ends=True,segments=4,radius1=.0035,radius2=.001,depth=.019*l,matrix=Matrix.Rotation(a+o,4,'Z')@Matrix.Translation((.0105*l,0,h))@Matrix.Rotation(1.35-h*20,4,'Y')) for l,h,o in((1,0,0),(.75,.004,.15),(.45,.007,.3))]
    me=D.meshes.new('tp'); by.to_mesh(me); by.free(); m=mat('tp',(.95,.66,.02),.6); me.materials.append(m); g=mat('kuki',(.12,.22,.05),.6)
    for _ in range(n):
        x=r.uniform(x0,x1); z=z1-(z1-z0)*r.random()**1.5; h=.09+.06*r.random(); o=D.objects.new('tp',me); bpy.context.scene.collection.objects.link(o); o.location=V3(x,hf(x,z)+h,z); s=r.uniform(.9,1.5); o.scale=(s,s,s); o.rotation_euler=(r.normal()*.3,r.normal()*.3,r.uniform(0,6))
def a25():
    cam((-.2,1.0,4.2),(0,1.15,-5),9.2,(-1.6,1.1,-4.8),2.8); hf=nohara([(-1,(.1,.12,.08)),(0,(.95,1.0,1.0)),(.12,(.50,.76,1.05)),(.5,(.14,.40,.92)),(1,(.07,.24,.70))],((1.5,1.5,1.5),(.68,.76,.88),.62,.50,.68,6),(-.5,.66,.52),6,(1,.94,.80),seed=5,gr=((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)),mor=((.045,.11,.015),(.14,.26,.04)),hk=(-.5,.8,-.6)); tanpopo(hf,900,-9,9,-22,2.5); yama(-430,75,(.20,.34,.48),41,kasu=(.72,.86,.95)); sun((.4,.5,-.7),2.4,(1,.96,.86),3); uma('f25',0,fur=220000); uma('f25',1,sh=dict(star=1)); keri('f25',(0,1),n=150,v=.4); expo(-.05); return dict(th=.9,k=(.2,.2),vig=.08)
def a26():
    cam((0,1.0,2.0),(0,.98,-5),5.2,(0,1.0,-5),3.); world([(-1,(.01,.008,.006)),(1,(.018,.016,.016))],1.); k=umaya(-5,5,-7.4); wara(lambda x,z:.02,-5,5,-7.3,1.5,120000,.24); wara(lambda x,z:.05,-5,5,-7.3,-6.4,30000,.24,3); g=mat('kane',(.10,.09,.08),.35,metal=1); tube([(0,3.2,-5.6),(0,2.35,-5.6)],.008,g); lathe([(.02,.20),(.055,.19),(.15,.10),(.16,.085),(.155,.085)],g,loc=(0,2.16,-5.6)); bu=bmesh.new(); bmesh.ops.create_icosphere(bu,subdivisions=3,radius=.045); me=D.meshes.new('b'); bu.to_mesh(me); bu.free(); q=obj('b',me,mat('b',(1,.7,.35),em=60,ec=(1,.64,.28))); q.location=V3(0,2.22,-5.6); lamp((0,2.1,-5.55),150,(1,.64,.32),.06); area((0,3.1,-.5),(0,.9,-5),34,(1,.72,.46),1.6); area((-4,1.6,-3),(0,1,-5),10,(.5,.62,1),1.5)
    for s in(-1,1):  # 馬房の戸
        for y in(.25,.55,.85,1.15): box(s*3.1-.9,s*3.1+.9,y,y+.13,-7.2,-7.15,k,.01)
        tube([(s*3.5,1.9,-7.1),(s*3.52,1.75,-7.05),(s*3.5,1.45,-7.05),(s*3.44,1.25,-7.05)],.012,mat('nawa',(.35,.26,.14),.9))
    uma('n26',0,sh=dict(star=1),hair=1); uma('n26',1); expo(.35); return dict(th=.72,k=(.35,.35),vig=.3)
# ==================== 1歳
def hanabi(p,R_,c,seed,n=150,tail=18,c2=None):
    r=np.random.default_rng(seed); X=[];W_=[];C=[]
    for i in range(n):
        v=r.normal(size=3); v/=np.linalg.norm(v); s=R_*r.uniform(.90,1.06)*(1 if c2 is None or i%2 else .58); t=np.linspace(.30,1,tail); P=np.array(p)+v*s*(1-(1-t)**2)[:,None]-np.array([0,1,0])*(R_*.20*t**2)[:,None]; X.append(P); W_.append((.05+.95*((t-.3)/.7)**2)*R_*.0034); C.append(np.array(c if (c2 is None or i%2) else c2))
    hc=D.hair_curves.new('hanabi'); hc.add_curves([tail]*n); P=np.concatenate(X); hc.points.foreach_set('position',np.c_[P[:,0],-P[:,2],P[:,1]].ravel()); hc.points.foreach_set('radius',np.concatenate(W_)); at=hc.attributes.new('iro','FLOAT_COLOR','CURVE'); at.data.foreach_set('color',np.c_[np.array(C),np.ones(n)].ravel()); o=D.objects.new('hanabi',hc); bpy.context.scene.collection.objects.link(o); m=mat('hanabi',(0,0,0)); q=N(m,'Attribute',attribute_name='iro'); L(m,q.outputs[0],B_(m).inputs['Emission Color']); hi_=N(m,'HairInfo'); mr=N(m,'MapRange'); mr.inputs[3].default_value=3; mr.inputs[4].default_value=46; L(m,hi_.outputs['Intercept'],mr.inputs[0]); L(m,mr.outputs[0],B_(m).inputs['Emission Strength']); hc.materials.append(m)
def b1():
    cam((0,1.0,2.8),(-.75,1.95,-5),7.4,(.9,1.5,-5),4); yozora([(-.3,(.006,.007,.014)),(0,(.055,.050,.085)),(.2,(.020,.022,.050)),(1,(.005,.008,.025))],.8,seed=31,n=4200); hf=lambda x,z:F_(x,z)-min(24,max(0,-(z+8))*.22); jime(tsuchi(),-300,300,-700,5,200,f=lambda x,z:hf(x,z)-F_(x,z)); kusa(hf,-7,7,-12,2.2,330000,.13); yama(-700,70,(.010,.011,.022),33)
    li=bmesh.new(); r=np.random.default_rng(5)
    for _ in range(900): t=r.random()**1.5; z=-90-420*t; x=r.normal(-60,110+90*t); bmesh.ops.create_icosphere(li,subdivisions=1,radius=.28-.0009*z,matrix=Matrix.Translation(V3(x,hf(x,z)+3,z)))
    me=D.meshes.new('li'); li.to_mesh(me); li.free(); obj('li',me,mat('li',(1,.7,.4),em=60,ec=(1,.64,.32))); hanabi((-46,70,-170),44,(1,.30,.16),1,230,c2=(1,.78,.30)); hanabi((30,92,-210),30,(1,.66,.22),2,150); hanabi((-118,98,-230),30,(.30,.48,1),3,150); hanabi((74,64,-250),22,(.30,1,.55),4,110); uma('n1b',1,hair=1.3); area((-6,9,-14),(.9,1.4,-5),1500,(1,.48,.28),6); area((5,8,-13),(.9,1.4,-5),420,(1,.72,.36),5); area((-3,4,6),(.9,1.3,-5),90,(.55,.6,1),7); expo(.55); return dict(th=.55,k=(.45,.5))
def b2():
    cam((0,15.5,7.0),(0,0,-5.6),12.6); world([(-1,(.5,.6,.8)),(0,(.9,.84,.80)),(1,(.34,.54,.95))],.8); sun((.72,.30,-.62),6.5,(1,.80,.58),.9); r=np.random.default_rng(3); cx,cz,R_=-.1,-5.6,3.6; P=[]
    for lap in range(7):
        ph=r.uniform(0,6); rr=R_+r.normal()*.16
        for i in range(74): a=ph+2*np.pi*i/74; q=rr+(.13 if i%2 else -.13)+r.normal()*.05+.08*math.sin(a*3+lap); P.append((cx+q*math.cos(a),cz+q*math.sin(a)))
    P=np.array(P); n=1500; X=np.linspace(-8.2,8.2,n); Z=np.linspace(1.2,-12.6,int(n*13.8/16.4)); XX,ZZ=np.meshgrid(X,Z); H_=.05*(nz3((XX,ZZ,XX*0),.22,3,4)-.5)*3; from scipy.spatial import cKDTree; T=cKDTree(P); d,_=T.query(np.c_[XX.ravel(),ZZ.ravel()],workers=2); d=d.reshape(XX.shape); rr=np.hypot(XX-cx,ZZ-cz); tr=np.exp(-((rr-R_)/.42)**4); H_-=.085*tr*(.55+.45*nz3((XX,ZZ,XX*0),2.2,5,3)); H_-=.075*(1-SM(.055,.095,d)); H_+=.035*np.exp(-((d-.125)/.035)**2)*(.6+.8*nz3((XX,ZZ,XX*0),5,8,2)); H_+=.03*np.exp(-((np.abs(rr-R_)-.52)/.12)**2); H_+=.006*nz3((XX,ZZ,XX*0),9,9,3)
    m=D.meshes.new('y'); k=len(Z); V=np.c_[XX.ravel(),-ZZ.ravel(),H_.ravel()]; i=np.arange((k-1)*n).reshape(k-1,n)[:,:-1].ravel(); F=np.c_[i,i+1,i+n+1,i+n]; m.vertices.add(len(V)); m.vertices.foreach_set('co',V.ravel()); m.loops.add(F.size); m.loops.foreach_set('vertex_index',F.ravel()); m.polygons.add(len(F)); m.polygons.foreach_set('loop_start',np.arange(0,F.size,4)); m.update(); m.validate(); m.shade_smooth(); obj('y',m,yukimat()); kirakira(lambda x,z:.03,-8,8,-12,1,1400,14,.006); uma('t2',1,(0,-.05,0),fur=120000); expo(-.35); return dict(th=.93,k=(.15,.15),vig=.16)
def kisha(x0,x1,z,y0):
    """1両の気動車。実在の会社の色や印は付けない"""
    a=mat('aka',(.36,.035,.025),.32,coat=.5); c=mat('kuri',(.62,.52,.36),.34,coat=.4); k=mat('kuro',(.02,.02,.022),.6); g=mat('gin',(.42,.43,.45),.35,metal=.9); mado=mat('mado',(1,.72,.38),em=5.5,ec=(1,.66,.32)); gl=mat('gara',(.9,.95,1),.03,trans=1.,ior=1.1); ne=mura(mat('ne',ro=.7),2,(.14,.14,.15),(.26,.25,.25)); h0,h1=y0+.95,y0+3.45; f=z+1.45
    box(x0,x1,h0,h0+.92,z-1.4,f,a,.03); box(x0,x1,h0+.92,h0+1.02,z-1.4,f+.012,c,.01); box(x0,x1,h0+1.80,h1-.10,z-1.4,f,c,.03)
    n=int((x1-x0-1.2)/1.18); se=mat('isu',(.05,.10,.26),.9); hi_=mat('hito',(.06,.04,.035),.9); box(x0+.1,x1-.1,h0+1.0,h0+1.9,z-1.30,z-1.28,mado,0)
    for i in range(n+1): x=x0+.6+i*1.18; box(x-.13,x+.13,h0+1.0,h0+1.82,f-.06,f,c,.01)
    for i in range(n):
        x=x0+.6+i*1.18; box(x+.13,x+1.05,h0+1.02,h0+1.80,f-.05,f-.045,gl,0); [box(x+u,x+u+.03,h0+1.0,h0+1.80,f-.045,f-.005,g,0) for u in(.13,.575,1.02)]; box(x+.13,x+1.05,h0+1.40,h0+1.43,f-.045,f-.005,g,0); box(x+.15,x+.35,h0+.95,h0+1.35,f-.75,f-.2,se,.03)
        if R.random()<.5: q=x+R.uniform(.45,.8); lathe([(.001,.24),(.06,.22),(.095,.13),(.085,.04),(.05,0)],hi_,20,(q,h0+1.28,f-.45)); lathe([(.05,.30),(.16,.22),(.20,.0),(.20,-.1)],hi_,20,(q,h0+1.0,f-.45))
    v=[];nn=14
    for x in(x0,x1): v+=[(x,h1-.12+.42*math.sin(math.pi*j/nn)**.8,z-1.45+2.9*(1-math.cos(math.pi*j/nn))/2) for j in range(nn+1)]
    mesh('yane',v,[(j,j+1,nn+2+j,nn+1+j) for j in range(nn)],ne); [box(x-.5,x+.5,h1+.24,h1+.42,z-.5,z+.5,ne,.05) for x in np.arange(x0+2,x1,3.2)]; box(x0+.2,x1-.2,y0+.55,h0,z-1.1,f-.25,k,.04)
    for bx in np.arange(x0+2.2,x1,6.5):
        box(bx-1.5,bx+1.5,y0+.42,y0+.72,f-.35,f-.18,k,.04)
        for o in(-1.0,1.0): w=lathe([(.43,-.05),(.43,.05),(.40,.06),(.12,.03),(.09,.10),(.001,.10)],g,40); w.rotation_euler=(0,0,0); w.matrix_world=Matrix.Translation(V3(bx+o,y0+.43,f-.10))@Matrix.Rotation(math.pi/2,4,'X')
    for i,x in enumerate(np.arange(x0+.9,x1,2.2)): lamp((x,h0+1.55,z-.2),26,(1,.68,.36),.3)
    return h0,h1,f
def b3():
    cam((-.2,1.0,3.4),(0,1.55,-5),8.6,(-.7,1.3,-4.7),2.6); w=world([(-1,(.03,.03,.05)),(0,(1.05,.46,.26)),(.09,(.62,.30,.34)),(.28,(.16,.16,.38)),(1,(.025,.045,.16))],.8); kumo(w,(1.0,.42,.34),(.15,.12,.24),.6,.46,.70,9,.9); hf=lambda x,z:F_(x,z); jime(tsuchi(),-90,90,-160,6); kusa(hf,-9,9,-10.4,3.2,420000,.12,kaze=.7); kusa(hf,-50,50,-80,-15,140000,.18,w=.005); r=np.random.default_rng(2)
    bm=bmesh.new(); [bmesh.ops.create_icosphere(bm,subdivisions=1,radius=r.uniform(.03,.075),matrix=Matrix.Translation(V3(r.uniform(-11,11),.10+.12*r.random(),-12.9+r.uniform(-1.5,1.5)))@Matrix.Scale(r.uniform(.6,1.3),4,Vector((0,0,1)))) for _ in range(9000)]; me=D.meshes.new('ba'); bm.to_mesh(me); bm.free(); obj('ba',me,mura(mat('ba',ro=.95),6,(.08,.07,.065),(.24,.21,.19))); rl=mat('rail',(.30,.20,.15),.35,metal=.8); [box(-40,40,.24,.40,z-.035,z+.035,rl,.01) for z in(-12.35,-13.42)]; mk=ki_kui(); [box(x-.11,x+.11,.14,.25,-14.1,-11.7,mk,.015) for x in np.arange(-11,11,.6)]
    kisha(-5.6,12.5,-12.9,.38); area((-6.0,1.9,-12.0),(-3,1,-4.7),60,(1,.72,.42),1.2); area((2,2.4,-11.2),(0,1.2,-4.7),420,(1,.62,.30),9,1.0); sun((-.5,.18,-.8),1.6,(1,.52,.32),3); area((-4,4,5),(-.6,1.2,-4.7),150,(.66,.68,1),7); [tube([(x,0,-16.5),(x,7.5,-16.5)],.10,mk) for x in(-9,2,13)]; [tube([(-9+11*i+11*t,7.1-.55*math.sin(math.pi*t),-16.5+q) for t in np.linspace(0,1,9)],.012,mat('sen',(.01,.01,.01))) for i in(-1,0,1) for q in(0,.5)]; yama(-430,60,(.10,.07,.16),43,kasu=(.72,.34,.26)); uma('rn',1,sh=dict(star=1)); keri('rn',(1,),n=420); expo(.55); return dict(th=.66,k=(.35,.35),vig=.25)
ASHIX=1
AKI=((.30,.10,.015),(.62,.30,.04))
def b5():
    cam((-.2,1.05,3.6),(-.1,1.3,-5),7.6,(0,1.3,-5),2.6); nohara(YU,((1.35,1.1,.86),(.52,.50,.60),.6,.46,.70,24),(-.62,.34,.58),5,(1,.76,.48),seed=7,sak=None,mor=AKI,gr=((.07,.10,.016),(.17,.20,.04),(.40,.33,.12))); sun((.45,.3,-.8),4,(1,.70,.42),1); dk=mura(mat('suna',ro=1),3,(.20,.14,.09),(.36,.27,.18),bump=.5); jime(dk,-40,40,-8.4,-5.65,300,.03,2.).location.z+=.07; saku(-24,24,-5.35,ki_kui(),(.42,.85,1.22),2.6); yama(-430,70,(.24,.26,.38),45,kasu=(.95,.70,.50)); uma('o5',0,fur=200000); kishu('o5',0); uma('y5',1,sh=dict(star=1,stripe=.018,hana=.02)); keri('y5',(1,),n=260); keri('o5',(0,),(.30,.22,.14),300,4,.7); expo(.1); return dict(th=.82,k=(.28,.28),vig=.15)
def shika(mv,yaw,k=.92):
    """鹿。馬の骨組みを、細く短く作りかえ、角と耳を付ける"""
    B,pal,o=hone('k6',1); B=B.copy(); sp=B[BI['spine']]; c=np.array([sp[0,3],0,sp[2,3]])
    for n,d in(('neck1',-26),('head',22)): mageru(B,n,d)
    m=MS['body0']; P=skin(m,B); R_=m['p']; f=sp[:,0]/np.linalg.norm(sp[:,0]); up=np.array([0,1,0.]); sd=np.cross(f,up); q=P-c; a,b,e=q@f,q[:,1].copy(),q@sd; leg=1-SM(.62,1.0,R_[:,1]); hd=SM(1.0,1.15,R_[:,0]); nk=SM(.45,.75,R_[:,0])*(1-hd); e=e*(.70-.0*leg); 
    lx=np.where(R_[:,0]>0,.46,-.62); ax=q@f; thin=.62; a=np.where(leg>0,a*(1-leg)+leg*(np.round(0*a)+a),a)
    # 脚を、それぞれの骨の線に向けて細くする
    for L_ in(('humL','foreL','fcanL','fpasL','fhooL'),('humR','foreR','fcanR','fpasR','fhooR'),('femL','tibL','hcanL','hpasL','hhooL'),('femR','tibR','hcanR','hpasR','hhooR')):
        J_=[B[BI[n]][:,:3]@np.array(J['bones'][BI[n]][2])+B[BI[n]][:,3] for n in L_[1:]]; J_.append(J_[-1]-np.array([0,.11,0])); sel=(R_[:,1]<.95)&((R_[:,0]>0)==(L_[0][0]=='h' and L_[0][1]=='u'))&((R_[:,2]<0)==(L_[0][-1]=='L')); ys=np.array([p[1] for p in J_])[::-1]; cx=np.interp(P[:,1],ys,np.array([(p-c)@f for p in J_])[::-1]); ce=np.interp(P[:,1],ys,np.array([(p-c)@sd for p in J_])[::-1])*.70; w=leg*sel; a=a+w*(cx+(a-cx)*thin-a); e=e+w*(ce+(e-ce)*thin-e)
    b=b*1.0; a=a*.86; b=np.where(R_[:,1]>.95,.95+(b-.95)*.86,b); Y=math.radians(yaw); F=np.array([math.cos(Y),0,-math.sin(Y)]); S=np.cross(F,up); P2=np.array(mv)+(a[:,None]*F+b[:,None]*up+e[:,None]*S)*k; me=mesh('shika',P2.tolist(),m['f'].tolist()); w=me.modifiers.new('w','WELD'); w.merge_threshold=.0006; s_=me.modifiers.new('s','SUBSURF'); s_.levels=s_.render_levels=2; mt=mura(mat('shikak',ro=.85,sheen=.15),5,(.085,.050,.028),(.17,.105,.060),bump=.5,bs=70,dist=.008); me.data.materials.append(mt)
    tr=lambda p:np.array(mv)+(((p-c)@f*.86)*F+(.95+(p[1]-.95)*.86)*up+((p-c)@sd*.70)*S)*k; H=B[BI['head']]; hp=lambda x,y,z:tr(H[:,:3]@np.array([x,y,z])+H[:,3]); tn=mura(mat('tsuno',ro=.6),9,(.16,.11,.07),(.42,.33,.24),bump=.5,bs=40,dist=.006); top=hp(1.10,1.965,0)
    for s in(-1,1):
        o0=hp(1.10,1.96,s*.045); P=[o0,o0+up*.14-F*.05+S*s*.07,o0+up*.34-F*.12+S*s*.17,o0+up*.55-F*.10+S*s*.24,o0+up*.74+F*.02+S*s*.22]; P=[o0+(p-o0)*k*1.15 for p in P]; tube(P,[.021,.019,.016,.012,.004],tn)
        for i,(d,l) in {1:(F*.9+up*.35,.20),2:(F*.55+up*.8+S*s*.1,.22),3:(-F*.5+up*.8+S*s*.3,.17)}.items(): d=d/np.linalg.norm(d); p=P[i]; tube([p,p+d*l*.4,p+d*l*.8+up*.03,p+d*l+up*.07],[.014,.012,.009,.003],tn)
        e0=hp(1.06,1.93,s*.05); d=-F*.35+up*.35+S*s*.9; d/=np.linalg.norm(d); w_=np.cross(d,F); w_/=np.linalg.norm(w_); mesh('mimi',[tuple(e0+d*.17*t+w_*.045*math.sin(math.pi*min(1,t*.9+.1))*g-F*.02*abs(g)*-1) for t in np.linspace(0,1,7) for g in(-1,0,1)],[(3*i+j,3*i+j+1,3*i+j+4,3*i+j+3) for i in range(6) for j in range(2)],mt)
    bm=bmesh.new(); [bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.016,matrix=Matrix.Translation(V3(*hp(1.19,1.80,s*.088)))) for s in(-1,1)]; em=D.meshes.new('m'); bm.to_mesh(em); bm.free(); obj('m',em,mat('m',(.01,.007,.005),.05))
def b6():
    cam((-.2,1.15,3.4),(-.95,1.30,-5),7.6,(.6,1.2,-4.8),2.8); world([(-1,(.12,.14,.13)),(0,(.72,.80,.76)),(1,(.55,.66,.68))],.55); sun((-.45,.55,-.7),6.5,(1,.90,.66),2.5); hf=lambda x,z:F_(x,z,.07); jime(mura(mat('ochiba',ro=1),4,(.05,.032,.016),(.14,.085,.035)),-50,50,-70,6,200,.07); kusa(hf,-8,8,-12,3.2,150000,.10,((.06,.09,.02),(.20,.17,.06),(.42,.28,.12))); wara(hf,-7,7,-12,3,26000,.05,5,((.28,.10,.02),(.60,.30,.06))); m=mura(mat('miki2',ro=.95),3,(.05,.040,.032),(.17,.14,.11),bump=.9,bs=7,dist=.05)
    r=np.random.default_rng(4)
    for i in range(64):
        z=-8-34*r.random(); x=r.uniform(-16,16); 
        if z>-11 and -4.2<x<2.6: continue
        w_=r.uniform(.10,.24); tube([(x,-.2,z),(x+r.normal()*.1,2.5,z),(x+r.normal()*.25,6,z),(x+r.normal()*.4,11,z)],[w_*1.25,w_,w_*.85,w_*.6],m)
        for _ in range(4): y=r.uniform(2.6,7); a=r.uniform(0,6.3); l=r.uniform(.6,1.8); tube([(x,y,z),(x+math.cos(a)*l*.5,y+.1*l,z+math.sin(a)*l*.5),(x+math.cos(a)*l,y+.35*l,z+math.sin(a)*l)],[w_*.3,w_*.2,.008],m)
    T=[ki(80+i,7,AKI,16000) for i in range(3)]; mori(T,[(x,-16-R.uniform(0,16)) for x in np.arange(-18,18,3)],9); shika((-3.15,0,-5.6),4); uma('k6',1,(.35,0,0),sh=dict(star=1),mage=[('neck1',12,0),('head',-4,0)]); kiri(.060,(1,.98,.90),5.5,.55,bx=(-26,26,-.2,9,-46,-6.1)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); expo(.45); return dict(th=.85,k=(.25,.3),vig=.2)
def b7():
    """瞳に映るあなた"""
    cam((0,0,1.0),(.03,0,0),.235,(0,0,.03),9); world([(-1,(.03,.018,.010)),(0,(.06,.040,.026)),(1,(.10,.08,.07))],1.); ey=mat('hitomi',(.012,.005,.003),.07,spec=1.,coat=1.); B_(ey).inputs['Coat Roughness'].default_value=.055; g=N(ey,'NewGeometry'); s=N(ey,'SeparateXYZ'); L(ey,g.outputs['Position'],s.inputs[0]); rp=N(ey,'ValToRGB'); mr=N(ey,'MapRange'); mr.inputs[1].default_value=-.038; mr.inputs[2].default_value=.03; L(ey,s.outputs[2],mr.inputs[0]); rp.color_ramp.elements[0].color=(.42,.17,.045,1); rp.color_ramp.elements[1].color=(.030,.012,.006,1); rp.color_ramp.elements[1].position=.55; L(ey,mr.outputs[0],rp.inputs[0]); L(ey,rp.outputs[0],B_(ey).inputs['Base Color'])
    bm=bmesh.new(); bmesh.ops.create_uvsphere(bm,u_segments=96,v_segments=64,radius=.046); me=D.meshes.new('e'); bm.to_mesh(me); bm.free(); me.shade_smooth(); e=obj('e',me,ey); e.scale=(1.08,.86,.96)
    # まぶたと、まわりの顔：高さの面にして、短い毛を生やす
    n=900; X=np.linspace(-.165,.165,n); Y=np.linspace(.095,-.095,int(n*.19/.33)); XX,YY=np.meshgrid(X,Y); p=XX/.0445; q=(YY+.0*XX)/.036; c,s_=math.cos(.13),math.sin(.13); p,q=p*c+q*s_*.8,-p*s_*1.2+q*c; up=.80*np.clip(1-np.abs(p)**2.2,0,None)**.72; dn=-.66*np.clip(1-np.abs(p)**2.0,0,None)**.8; ins=np.where(np.abs(p)<1,np.minimum(up-q,q-dn),-(np.abs(p)-1)*1.25-np.abs(q)*.35)
    Zb=.048*np.clip(1-(XX/.062)**2-(YY/.060)**2,0,None)**.5; base=.010+.022*np.exp(-((XX/.085)**2+(YY/.070)**2))-.05*np.clip((YY+.02)/-.08,0,1)**2*.4+.014*np.exp(-((YY-.052+.10*XX)/.016)**2)*np.exp(-(XX/.09)**2); rim=.007*np.exp(-((ins+.085)/.060)**2); Zs=np.maximum(base,Zb*.93*np.exp(-np.clip(-ins,0,None)*1.1))+rim-.0028*np.exp(-((ins+.32+.03*np.sin(p*3))/.075)**2)*SM(-.1,.3,q)-.0016*np.exp(-((ins+.58)/.08)**2)*SM(-.1,.3,q)-.0014*np.exp(-((ins+.30)/.08)**2)*SM(.1,-.3,q)+.0012*nz3((XX*60,YY*60,XX*0),1,3,4)
    keep=ins<.0; idx=-np.ones(XX.size,int); k=keep.ravel(); idx[k]=np.arange(k.sum()); V=np.c_[XX.ravel()[k],YY.ravel()[k],Zs.ravel()[k]]; h=len(Y); f=[]; I=idx.reshape(h,n)
    for i in range(h-1): a,b,c_,d=I[i,:-1],I[i,1:],I[i+1,1:],I[i+1,:-1]; o=(a>=0)&(b>=0)&(c_>=0)&(d>=0); f+=np.c_[a,d,c_,b][o].tolist()
    hd=mat('hada',(.02,.013,.010),.35,spec=.6); fc=mesh('kao',V.tolist(),f,hd); iv=ins.ravel()[k]; r=np.random.default_rng(5); num=420000; t=r.integers(0,len(V),num); P=V[t]+np.c_[r.uniform(-.0005,.0005,(num,2)),np.zeros(num)]; iv=iv[t]; kp=r.random(num)<np.clip((-iv-.045)/.10,0,1); P,iv=P[kp],iv[kp]; N_=len(P); th=np.arctan2(P[:,1],P[:,0]); rad=np.hypot(P[:,0],P[:,1]); fl=np.c_[.70-.0*th,-.55+.0*th,0*th]; ou=np.c_[np.cos(th),np.sin(th),0*th]; w=np.exp(-np.clip(-iv,0,None)/.55)[:,None]; fl=fl*(1-w*.75)+ou*w*.75; fl+=r.normal(size=fl.shape)*.10; fl/=np.linalg.norm(fl,axis=1)[:,None]; l=(.0030+.0035*np.clip(-iv-.1,0,1))[:,None]*r.uniform(.7,1.2,(N_,1)); Q=np.stack([P,P+fl*l*.55+[0,0,.0007],P+fl*l+[0,0,.0007]],1).reshape(-1,3); hc=D.hair_curves.new('mk'); hc.add_curves([3]*N_); hc.points.foreach_set('position',np.c_[Q[:,0],-Q[:,2],Q[:,1]].ravel()); hc.points.foreach_set('radius',np.tile([.000085,.00007,.000015],N_)); m=mat('mk',ro=.34,spec=.5); i=N(m,'HairInfo'); rp=N(m,'ValToRGB'); rp.color_ramp.elements[0].color=(.17,.058,.018,1); rp.color_ramp.elements[1].color=(.36,.145,.050,1); L(m,i.outputs['Random'],rp.inputs[0]); L(m,rp.outputs[0],B_(m).inputs['Base Color']); hc.materials.append(m); o=D.objects.new('mk',hc); bpy.context.scene.collection.objects.link(o)
    mt=mat('matsuge',(.012,.008,.006),.3,spec=.6); 
    for z in np.linspace(-.90,.86,64):  # まつげ
        b_=.80*(1-abs(z)**2.2)**.72; py=(z*s_*1.2+b_*c); px=(z*c-b_*s_*.8); x,y=px*.0445,py*.036; z0=.0455*max(.3,1-(x/.062)**2-(y/.060)**2)**.5+.006; L_=r.uniform(.018,.031)*(1-.4*abs(z)); a=.10+z*.55+r.normal()*.08; tube([(x,y+.0005,z0),(x+a*L_*.3,y-.001+L_*.02,z0+L_*.40),(x+a*L_*.7,y+L_*.10,z0+L_*.72),(x+a*L_,y+L_*.34,z0+L_*.90)],[.00030,.00026,.00018,.00004],mt,res=4)
    # 映りこむもの：明るい戸口と、そこに立つ人
    z=2.6; li=mat('soto',(0,0,0),em=2.6); g2=N(li,'NewGeometry'); s2=N(li,'SeparateXYZ'); L(li,g2.outputs['Position'],s2.inputs[0]); m2=N(li,'MapRange'); m2.inputs[1].default_value=-1.7; m2.inputs[2].default_value=2.6; L(li,s2.outputs[2],m2.inputs[0]); r2=N(li,'ValToRGB'); E_=r2.color_ramp.elements; E_[0].color=(.05,.06,.03,1); E_[1].color=(.25,.30,.62,1); [setattr(E_.new(p_),'color',c_) for p_,c_ in((.30,(.10,.09,.04,1)),(.34,(1.3,.62,.22,1)),(.60,(1.0,.52,.34,1)))]; L(li,m2.outputs[0],r2.inputs[0]); L(li,r2.outputs[0],B_(li).inputs['Emission Color']); mesh('so',[(-1.9,-1.7,z+1.1),(1.5,-1.7,z+1.1),(1.5,2.6,z+1.1),(-1.9,2.6,z+1.1)],[(0,1,2,3)],li,False); kb=mat('kabe',(.035,.022,.013),.9); box(-7,-1.9,-4,4,z+1,z+1.1,kb,0); box(1.5,7,-4,4,z+1,z+1.1,kb,0); box(-7,7,2.6,4,z+1,z+1.1,kb,0); box(-7,7,-4,-1.7,z+1,z+1.1,kb,0); [box(x-.06,x+.06,-1.7,2.6,z+.95,z+1.0,kb,0) for x in(-1.9,1.5)]; hito((-.15,-1.7,z-.55),1.45); area((-.5,.55,.6),(0,0,0),1.6,(1,.80,.58),.25); area((.6,.15,.35),(0,0,0),.7,(.66,.76,1),.2); expo(.25); return dict(th=.8,k=(.2,.25),vig=.35)
def hito(p,k=1.,c=(.06,.055,.06),te=True):
    """人の形（服・帽子・手をさしのべる腕）"""
    m=mat('fuku',c,.9); h=mat('hada2',(.34,.18,.11),.6); q=lambda x,y,z:(p[0]+x*k,p[1]+y*k,p[2]+z*k)
    for s in(-1,1): tube([q(s*.10,.0,0),q(s*.10,.45,0),q(s*.09,.90,0)],[.075*k,.075*k,.10*k],m)
    lathe([(.001,1.52*k),(.07*k,1.50*k),(.17*k,1.44*k),(.20*k,1.30*k),(.185*k,1.05*k),(.18*k,.82*k),(.001,.80*k)],m,32,p); tube([q(0,1.48,0),q(0,1.56,0)],.055*k,h); lathe([(.001,.25*k),(.06*k,.24*k),(.098*k,.17*k),(.10*k,.11*k),(.075*k,.03*k),(.001,0)],h,32,q(0,1.55,0)); lathe([(.001,.14*k),(.09*k,.11*k),(.112*k,.04*k),(.17*k,.03*k),(.17*k,.02*k),(.10*k,.02*k)],m,32,q(0,1.68,0)); tube([q(-.19,1.42,0),q(-.27,1.15,.02),q(-.24,.88,.06)],[.06*k,.05*k,.04*k],m); te and tube([q(.19,1.42,0),q(.30,1.26,-.18),q(.24,1.34,-.48)],[.06*k,.05*k,.035*k],m)
def oke(x,y,z,m,mw,esa=None,tilt=0):
    o=lathe([(.001,0),(.115,0),(.125,.01),(.155,.27),(.166,.275),(.166,.290),(.152,.290),(.148,.27),(.118,.018),(.001,.018)],m,64,(x,y,z)); tube([(x-.16,y+.26,z),(x-.14,y+.16,z+.15),(x,y+.10,z+.19),(x+.14,y+.16,z+.15),(x+.16,y+.26,z)],.0055,mw); [tube([(x+.1615*math.cos(a)*k,y+h,z+.1615*math.sin(a)*k) for a in np.linspace(0,6.283,33)],.004,m) for h,k in((.20,.925),(.08,.84))]; return o
def b8():
    B1,_,_=hone('e8',1); mg1=[('neck1',13,0),('head',10,0)]; mg0=[('neck1',6,-4),('head',4,-8)]; B1=B1.copy(); [mageru(B1,*q) for q in mg1]; M=B1[BI['head']]; k=M[:,:3]@np.array([1.40,1.50,0])+M[:,3]; y=1.02
    cam((0,1.45,1.5),(.05,1.30,-5),4.5,(-.2,1.35,-4.6),3.2); world([(-1,(.02,.014,.01)),(1,(.05,.042,.036))],1.); w=umaya(-5,5,-8.0); z=k[2]+.16; it=mura(mat('to',ro=.55),4,(.12,.065,.030),(.30,.18,.09),bump=.3,dist=.006)
    for i in range(6): box(-4,4,y-.17-i*.165,y-.012-i*.165,z,z+.045,it,.008)
    box(-4,4,y-.01,y+.05,z-.03,z+.075,it,.012); g=mat('kane',(.25,.24,.23),.35,metal=1); [box(x-.045,x+.045,-.1,y+.03,z+.045,z+.075,it,.01) for x in(-2.15,.10,2.25)]; [lathe([(.001,.012),(.014,.008),(.016,0)],g,16).__setattr__('matrix_world',Matrix.Translation(V3(x,yy,z+.078))@Matrix.Rotation(-math.pi/2,4,'X')) for x in(-2.15,.10,2.25) for yy in(.9,.56,.25)]
    ao=mat('ao',(.030,.13,.27),.36,coat=.3); ak=mat('ak',(.36,.10,.03),.38,coat=.3); hr=mat('hari',(.55,.55,.55),.3,metal=1); B0,_,_=hone('e8',0); B0=B0.copy(); [mageru(B0,*q) for q in mg0]; M0=B0[BI['head']]; k0=M0[:,:3]@np.array([1.40,1.50,0])+M0[:,3]; oke(k[0],y-.16,z+.24,ao,hr); oke(k0[0]+.10,y-.20,z+.24,ak,hr); wara(lambda x,zz:y+.05,k[0]-.6,k[0]+.5,z-.02,z+.07,900,.05,4); wara(lambda x,zz:y-.03,-3,3,z+.10,z+.3,0+1,.05,4); wara(lambda x,zz:0,-4,4,-7.8,-3,40000)
    uma('e8',1,sub=3,fur=420000,mage=mg1,sh=dict(star=1,stripe=.018),hair=1.5); uma('e8',0,sub=3,fur=380000,mage=mg0,hair=1.5); area((-2.8,3.0,-1.5),(0,1.3,-4.8),75,(1,.78,.52),1.2); area((3.2,2.6,-7),(0,1.5,-4.8),75,(1,.62,.32),.8); area((1.5,2.2,.5),(0,1.2,-4.8),16,(.8,.88,1),1.); expo(.35); return dict(th=.82,k=(.25,.25),vig=.3)
def b10():
    cam((-6.2,1.15,-1.2),(-1.2,1.0,-5),7.4,(-2.5,1.1,-4.7),2.6); hf=nohara(YU,((1.35,1.15,.92),(.55,.54,.64),.6,.46,.70,34),(.25,.42,.80),5,(1,.84,.58),seed=9,sak=None,hk=(.9,.25,-.5)); sun((.8,.3,-.35),4.5,(1,.74,.46),1); yama(-430,80,(.24,.30,.42),47,kasu=(.95,.76,.56)); uma('l10',1,sh=dict(star=1,stripe=.016)); [uma('l10',i,fur=90000 if i in(0,2) else 40000,hair=.6) for i in(0,2,3,4,5,6,7)]; keri('l10',(1,0,2),n=240); maboroshi('ko10',1,(.55-0+.0,0,2.05),(.40,.66,1),1.5,False); kusa(hf,-4,12,-9,4,200000,.11,seed=77); expo(.05); return dict(th=.82,k=(.3,.3),vig=.15)
def b11():
    cam((-.2,.85,3.4),(0,1.05,-5),7.8,(-.2,1.1,-4.7),2.8); d=(-.40,.10,-.9); w=world([(-1,(.05,.05,.07)),(0,(1.25,.62,.34)),(.08,(.90,.48,.42)),(.28,(.30,.30,.54)),(1,(.06,.12,.34))],1.); kumo(w,(1.35,.66,.48),(.32,.24,.38),.6,.47,.70,12); hi(w,d,(1,.62,.32),80,.6); sun(d,7,(1,.60,.32),1); sun((-.5,.35,.75),3.2,(1,.80,.62),6)
    sa=mura(mat('hama',ro=.5),2,(.13,.085,.055),(.26,.18,.12),bump=.5,bs=60,dist=.01); hz=lambda x:-7.6+.55*math.sin(x*.42)+.25*math.sin(x*1.1+1); B,_,_=hone('sd11',1); P=[(x,-4.7+(.14 if i%2 else -.14)+.05*math.sin(x*3)) for i,x in enumerate(np.arange(.7,14,.62))]; P=[(ASHIX*a,b) for a,b in P]; f=ashiato(P,.085,.06); hf=lambda x,z:(z+7.6)*.028+F_(x,z,.02,.8); jime(sa,-60,60,-30,6,120,0,.8,lambda x,z:hf(x,z)-.02); jime(sa,-7,8,-7.4,1.6,700,0,.8,lambda x,z:hf(x,z)+f(x,z)); nr=mat('nure',(.10,.066,.045),.05,spec=.9)
    nn=260; v=[(x,hf(x,z)+.006,z) for z in np.linspace(-9.5,-6.1,14) for x in np.linspace(-12,12,nn)]; mi=mat('umi',(.012,.035,.055),.05,spec=.9,ior=1.33); q=N(mi,'TexNoise',i_Scale=1.6,i_Detail=7); g=N(mi,'NewGeometry'); mp=N(mi,'Mapping'); mp.inputs['Scale'].default_value=(.55,1.7,1); L(mi,g.outputs['Position'],mp.inputs[0]); L(mi,mp.outputs[0],q.inputs['Vector']); b=N(mi,'Bump',i_Strength=.75,i_Distance=.22); L(mi,q.outputs[0],b.inputs['Height']); L(mi,b.outputs[0],B_(mi).inputs['Normal']); X=np.linspace(-70,70,420); Z=np.concatenate([np.linspace(-6.4,-16,90),np.linspace(-16.5,-260,70)])
    def um(x,z): e=hz(x)-z; 
    def uh(x,z):
        e=hz(x)-z; wv=.16*math.exp(-((e-2.2)/.5)**2)+.26*math.exp(-((e-5.2)/.7)**2)+.20*math.exp(-((e-9)/.9)**2); return -.012+(.05*min(1,max(0,e)) if e>0 else e*.05)+wv*(.7+.5*math.sin(x*.35+e))+.05*noise.noise(Vector((x*.5,z*.9,2)))*min(1,max(0,e/3))
    m2=mesh('umi',[(x,uh(x,z),z) for z in Z for x in X],[(i*420+j,i*420+j+1,(i+1)*420+j+1,(i+1)*420+j) for i in range(len(Z)-1) for j in range(419)],mi); bm=bmesh.new(); r=np.random.default_rng(6)
    pass
    nn_=26000; x=r.uniform(-9,9,nn_); c=r.choice([0,0,0,2.05,5.0,8.7],nn_); e=c+np.abs(r.normal(size=nn_))*np.where(c==0,.10,.22); z=-7.6+.55*np.sin(x*.42)+.25*np.sin(x*1.1+1)-e; y=np.array([uh(a,b) for a,b in zip(x,z)])+.006; q=r.uniform(.006,.022,nn_)*(1+.05*e); tsubu('awa',np.c_[x,y,z],np.c_[q,q*.5,q],mat('awa',(.92,.90,.88),.5,em=.06,ec=(1,.8,.7))); uma('sd11',1,wet=.35,sh=dict(star=1)); keri('sd11',(1,),(.24,.16,.11),900,3,.9); bm=bmesh.new()
    for _ in range(700): x=r.uniform(-1.6,2.2); y=.05+abs(r.normal())*.30; bmesh.ops.create_icosphere(bm,subdivisions=1,radius=.003+.011*r.random()**3,matrix=Matrix.Translation(V3(x,y,-4.7+r.normal()*.35)))
    me=D.meshes.new('shi'); bm.to_mesh(me); bm.free(); obj('shi',me,mat('shi',(.9,.9,.9),.05,trans=.8,ior=1.33,em=.25,ec=(1,.75,.5))); yama(-700,16,(.30,.20,.27),49,-1400,1400,kasu=(.95,.52,.38)); expo(.15); return dict(th=.78,k=(.3,.32),vig=.2)
def b18():
    cam((0,.75,4),(0,1.35,-6),8.8,(0,1.3,-4.8),2.6); d=(.06,.085,-1); w=world([(-1,(.05,.04,.04)),(0,(1.4,.72,.36)),(.08,(1.0,.52,.38)),(.25,(.36,.32,.52)),(1,(.07,.12,.34))],.9); kumo(w,(1.5,.78,.52),(.34,.24,.34),.6,.46,.70,15); hi(w,d,(1,.66,.34),70,.7); sun(d,11,(1,.62,.32),1); sun((-.5,.45,.7),1.8,(.78,.82,1),14); hf=lambda x,z:F_(x,z,.06)+.45*math.exp(-((z+4.8)/2.2)**2)*math.exp(-(x/3.4)**2); yy=hf(0,-4.8); jime(tsuchi(),-90,90,-170,6.5,200,0,f=hf); kusa(hf,-8,8,-12,3.6,420000,.13); kusa(hf,-50,50,-90,-11,200000,.18,w=.004); T=[ki(90+i,8) for i in range(3)]; mori(T,[(x,-44-R.uniform(0,20)) for x in np.arange(-50,50,3)],11); uma('h18b',0,(0,yy-.02,0),sh=dict(star=1,stripe=.016),fur=340000); [uma('h18b',i,fur=60000,hair=.7) for i in range(1,8)]; kiri(.045,(1,.80,.60),3.2,.6,bx=(-30,30,-.2,5,-44,-7)); bpy.context.scene.cycles.samples=min(64,bpy.context.scene.cycles.samples); expo(.0); return dict(th=.78,k=(.3,.34),vig=.18)
def b19():
    cam((-.2,1.05,3.8),(-.1,1.2,-5),8.2,(.3,1.2,-4.8),2.8); nohara(YU,((1.35,1.1,.86),(.52,.50,.60),.6,.46,.70,44),(-.60,.32,.60),5,(1,.76,.48),seed=11,sak=None); sun((.5,.28,-.8),4.5,(1,.68,.38),1); saku(-24,24,-5.7,ki_kui(),(.45,.85,1.22),2.5); yama(-430,75,(.22,.27,.42),51,kasu=(.95,.68,.48)); uma('p19',0,sh=dict(star=1)); uma('p19',1,sh=dict(star=1),fur=220000); keri('p19',(0,1),n=240); expo(.1); return dict(th=.8,k=(.3,.3),vig=.15)
def b24():
    cam((-.2,.95,3.6),(0,.92,-5),7.4,(0,1.3,-4.8),3.4); cx,cz=0,-4.6; hf=nohara([(-1,(.1,.12,.08)),(0,(.98,1.0,1.0)),(.12,(.50,.76,1.05)),(.5,(.12,.38,.92)),(1,(.06,.22,.72))],((1.6,1.6,1.6),(.70,.78,.90),.75,.48,.64,9),(-.45,.66,.60),6.5,(1,.95,.82),seed=12,num=1000,gr=((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)),mor=((.045,.11,.015),(.14,.26,.04)),sak=-14,hk=(-.5,.8,-.6)); e=lambda x,z:math.hypot((x-cx)/3.7,(z-cz)/1.75)+.10*noise.noise(Vector((x*.8,z*.8,3))); h2=lambda x,z:F_(x,z,.05)+.05-.24*(1-min(1,max(0,(e(x,z)-.82)/.3))); [D.objects.remove(o) for o in list(D.objects) if o.name.startswith('ji')]; jime(tsuchi((.035,.028,.012),(.08,.065,.03)),-110,110,-170,7,420,0,f=h2)
    r=np.random.default_rng(8); num=460000; x=r.uniform(-9,9,num); z=4-17*r.random(num)**1.55; k=np.array([e(a,b)>1.0+.05*q for a,b,q in zip(x,z,r.normal(size=num))]); kx,kz=x[k],z[k]; kusa(h2,-9,9,-13,4,num,.12,((.05,.13,.012),(.13,.27,.03),(.24,.34,.08)),seed=3,yoke=[(cx+u,cz,1.60) for u in np.linspace(-2.3,2.3,12)]); mi=mat('mizu',(.01,.014,.012),.012,spec=1.); q=N(mi,'TexNoise',i_Scale=3.2,i_Detail=3); g=N(mi,'NewGeometry'); L(mi,g.outputs['Position'],q.inputs['Vector']); b=N(mi,'Bump',i_Strength=.05,i_Distance=.04); L(mi,q.outputs[0],b.inputs['Height']); L(mi,b.outputs[0],B_(mi).inputs['Normal']); B_(mi).inputs['Metallic'].default_value=.75; B_(mi).inputs['Base Color'].default_value=(.82,.86,.9,1); mesh('mi',[(-5.5,-.035,-1.5),(5.5,-.035,-1.5),(5.5,-.035,-8),(-5.5,-.035,-8)],[(0,1,2,3)],mi,False)
    yama(-430,80,(.20,.34,.48),53,kasu=(.72,.86,.95)); sun((.5,.5,-.7),3,(1,.96,.86),3); uma('j1',1,(0,.50,.1),sh=dict(star=1,socks=[0,0,.2,0]),mage=[('neck1',-6,0)]); bm=bmesh.new()
    for _ in range(620): t=r.random(); a=r.uniform(-1,1); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=.004+.016*r.random()**3,matrix=Matrix.Translation(V3(1.45+t*.9+r.normal()*.12,.02+(t*1.6-t*t*1.5)*r.uniform(.5,1.5),-4.6+a*.5)))
    me=D.meshes.new('shi'); bm.to_mesh(me); bm.free(); obj('shi',me,mat('shi',(1,1,1),.02,trans=.9,ior=1.33)); expo(-.05); return dict(th=.9,k=(.2,.2),vig=.1)
if __name__=='__main__':
    for n in sys.argv[1:]:
        t=time.time()
        try: R.seed(7); reset(); g=globals()[n](); t1=time.time(); dasu(n); glow(n,**g); print(n,'組む',round(t1-t),'描く',round(time.time()-t1),flush=True)
        except Exception as e: import traceback; print(n,'ERR',traceback.format_exc()[-700:],flush=True)
