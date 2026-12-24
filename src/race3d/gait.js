// 馬の動き。骨の向きを1頭ごとに計算し、GPU へ渡す行列（骨ごとに 3×4）を書き出す。
const sm=t=>t*t*(3-2*t),cl=(v,a,b)=>v<a?a:v>b?b:v,TAU=Math.PI*2;
export class Gait{
  constructor(bones){this.b=bones;this.n=bones.length;this.ix={};bones.forEach((q,i)=>this.ix[q[0]]=i);this.D=new Float32Array(this.n*12);this.rz=new Float32Array(this.n);this.ry=new Float32Array(this.n);this.rx=new Float32Array(this.n);
    const P=k=>bones[this.ix[k]][2],L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]),A=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
    this.legs=['fL','fR','hL','hR'].map(id=>{const f=id[0]=='f',s=id[1],N=(f?['scap','hum','fore','fcan','fpas','fhoo']:['pelvis','fem','tib','hcan','hpas','hhoo']).map((q,i)=>!f&&i==0?'pelvis':q+s);
      const J=N.map(P),so=f?[.545,0]:[-.605,0],pts=[...J,so];return{id,f,i:N.map(q=>this.ix[q]),J,so,l:pts.slice(0,-1).map((p,i)=>L(p,pts[i+1])),a:pts.slice(0,-1).map((p,i)=>A(p,pts[i+1]))}})}
  /** st:{phase,v,lead(1=左手前,-1=右),time,seed}  world:{x,y,z,yaw}  out:Float32Array, o:書き込み位置 */
  pose(st,w,out,o){
    const v=st.v,walk=v<3,run=cl((v-6)/9,0,1),ph=st.phase;
    const L=walk?1.05+.5*v:2.3+.28*v,duty=walk?.62:cl(.40-.0115*v,.2,.4),sw=Math.min(duty*L,1.42);
    const R=st.lead<0;
    const off=walk?{hL:0,fL:.25,hR:.5,fR:.75}:R?{hL:0,hR:.12,fL:.34,fR:.47}:{hR:0,hL:.12,fR:.34,fL:.47};
    const fore=walk?0:.405+duty/2,S=(k,p)=>Math.sin(TAU*(ph*k-p)),C=(k,p)=>Math.cos(TAU*(ph*k-p));
    const g=walk?0:1,{rz,ry,rx,ix}=this;rz.fill(0);ry.fill(0);rx.fill(0);
    // 胴：前脚が着くと前が沈み、浮く間がいちばん高い。腰は後脚を前へ運ぶときに丸まる
    const bob=g*(.040*C(1,fore+.5)-.055*run-.01)+(walk?.012*C(2,.1):0),pit=g*.050*S(1,fore-.15);
    const tuck=g*(.10+.10*run)*C(1,.97)+(walk?.02*S(2,0):0);
    rz[ix.spine]=pit;rz[ix.pelvis]=tuck-pit*.4;ry[ix.spine]=0;rx[ix.spine]=walk?.018*S(1,.1):0;
    const nod=g*.075*S(1,fore-.05)+(walk?.045*S(2,.18):0);
    const nl=walk?-.20:-.26-.10*run;rz[ix.neck1]=nl-nod-pit*.5;rz[ix.neck2]=(walk?-.12:-.10)-nod*.4;rz[ix.neck3]=-.02;rz[ix.head]=(walk?.12:.30+.10*run)+nod*.7;
    ry[ix.neck1]=st.look||0;ry[ix.neck2]=(st.look||0)*.6;
    const tt=st.time*(walk?1.7:5)+st.seed,tl=walk?-.08:-.42-.34*run;rz[ix.tail1]=tl-pit;rz[ix.tail2]=(walk?-.03:-.12)+.10*g*S(1,.2);rz[ix.tail3]=(walk?.02:.10)+.13*g*S(1,.36);rz[ix.tail4]=(walk?.04:.14)+.16*g*S(1,.52);
    ry[ix.tail1]=.10*Math.sin(tt);rx[ix.tail2]=(walk?.10:.06)*Math.sin(tt-.7);rx[ix.tail3]=(walk?.12:.10)*Math.sin(tt-1.4);
    // 騎手：馬の上下を膝で受け止め、頭の高さを保つ。前脚の着地に合わせて手で押す
    rz[ix.jt]=-pit*1.1+g*.05*S(1,fore)+(walk?.50:0);rz[ix.jh]=g*-.02-pit*.2-(walk?.45:.02);
    const cr=Math.cos(w.roll||0),sr=Math.sin(w.roll||0);   // roll: コーナーで内側へ倒れる角度（左がプラス）
    const cy=Math.cos(w.yaw),sy=Math.sin(w.yaw),D=this.D,B=this.b;
    const place=(i,dy,az)=>{const [,p,h]=B[i];const a=az===undefined?rz[i]:az,c=Math.cos(a),s=Math.sin(a),yb=ry[i],cb=Math.cos(yb),sb=Math.sin(yb),xa=rx[i],ca=Math.cos(xa),sa=Math.sin(xa);
      // R = Rz*Ry*Rx
      const r=[c*cb,c*sb*sa-s*ca,c*sb*ca+s*sa, s*cb,s*sb*sa+c*ca,s*sb*ca-c*sa, -sb,cb*sa,cb*ca];
      const t=[h[0]-r[0]*h[0]-r[1]*h[1]-r[2]*h[2],h[1]+dy-r[3]*h[0]-r[4]*h[1]-r[5]*h[2],h[2]-r[6]*h[0]-r[7]*h[1]-r[8]*h[2]],k=i*12;
      if(p<0){for(let q=0;q<3;q++){D[k+q*4]=r[q*3];D[k+q*4+1]=r[q*3+1];D[k+q*4+2]=r[q*3+2];D[k+q*4+3]=t[q]}return}
      const m=p*12;for(let q=0;q<3;q++){const a0=D[m+q*4],a1=D[m+q*4+1],a2=D[m+q*4+2];for(let e=0;e<3;e++)D[k+q*4+e]=a0*r[e]+a1*r[3+e]+a2*r[6+e];D[k+q*4+3]=a0*t[0]+a1*t[1]+a2*t[2]+D[m+q*4+3]}};
    const legB=this.legB||(this.legB=new Set(this.legs.flatMap(l=>l.i.slice(l.f?0:1))));
    for(let i=0;i<this.n;i++)if(!legB.has(i))place(i,B[i][1]<0?bob:0);
    const pt=(i,x,y)=>{const k=i*12;return[D[k]*x+D[k+1]*y+D[k+3],D[k+4]*x+D[k+5]*y+D[k+7]]};
    for(const q of this.legs){
      const f=q.f,t=(((ph-off[q.id])%1)+1)%1,td=q.so[0]+sw*(walk?.5:f?.40:.52)+(f?0:.10*g),lo=td-sw;let sx,y=0,load=0,fl=0,u=0;
      if(t<duty){u=t/duty;sx=td-sw*u;load=Math.sin(Math.PI*u)*(walk?.45:1)}
      else{u=(t-duty)/(1-duty);const e=sm(cl(u*1.10,0,1)),re=.10*g;sx=lo+(td+re-lo)*e-re*sm(cl((u-.84)/.16,0,1));
        const lf=walk?(f?.13:.10):(f?.50+.10*run:.40+.12*run),hu=Math.sin(Math.PI*cl(u*(f?1.06:1.03),0,1));y=lf*Math.pow(hu,walk?1:.8)*(1-.30*u*g);fl=Math.sin(Math.PI*cl(u*1.22,0,1))*(walk?.45:1)}
      const [l0,l1,l2,l3,l4,l5]=q.l,a=q.a,par=f?ix.spine:ix.pelvis,pa=Math.atan2(D[par*12+4],D[par*12]);
      const ho=a[5]-fl*(f?1.55:1.25)+(t<duty&&u>.72?-(u-.72)*1.6*(walk?.6:1):0),lift=t<duty&&u>.72?(u-.72)*.22:0;
      const cx=sx-Math.cos(ho)*l5,cy_=y+lift-Math.sin(ho)*l5;
      const pas=a[4]-load*(f?.62:.52)-fl*(f?1.25:1.0),fx=cx-Math.cos(pas)*l4,fy=cy_-Math.sin(pas)*l4;
      const rel=cl((sx-q.so[0])/.85,-1.1,1.1);let s0,s1,ex,ey,dx,dy,d,j,k0;const mx=(l2+l3)*.992;
      // 肩（骨盤）と上の骨を振って、残り2本で届く所まで持っていく
      let ex0=0;for(let it=0;it<9;it++){
        if(f){s0=a[0]+pa+rel*.16+ex0*.45;j=pt(par,q.J[0][0],q.J[0][1]);k0=[j[0]+Math.cos(s0)*l0,j[1]+Math.sin(s0)*l0];s1=a[1]+pa*.5+rel*.42+.10*fl+ex0}
        else{s0=0;k0=pt(par,q.J[1][0],q.J[1][1]);s1=a[1]+pa*.6+rel*.46+.14*fl+ex0}
        ex=k0[0]+Math.cos(s1)*l1;ey=k0[1]+Math.sin(s1)*l1;dx=fx-ex;dy=fy-ey;d=Math.hypot(dx,dy);if(d<=mx)break;ex0+=(dx>0?1:-1)*.055}
      if(d>mx){dx*=mx/d;dy*=mx/d;d=mx}const mn=Math.abs(l2-l3)+.07;if(d<mn){dx*=mn/d;dy*=mn/d;d=mn}
      const ba=Math.atan2(dy,dx),of=Math.acos(cl((l2*l2+d*d-l3*l3)/(2*l2*d),-1,1)),m=f?ba+of:ba-of,kx=ex+Math.cos(m)*l2,ky=ey+Math.sin(m)*l2,lw=Math.atan2(ey+dy-ky,ex+dx-kx),ps=Math.atan2(cy_-(ey+dy),cx-(ex+dx));
      const ab=[s0,s1,m,lw,ps,ho];let pd=pa;for(let i=f?0:1;i<6;i++){const de=ab[i]-a[i];let r=de-pd;r=Math.atan2(Math.sin(r),Math.cos(r));place(q.i[i],0,r);pd=de}
    }
    // 馬の向き・位置を掛けて書き出す
    for(let i=0;i<this.n;i++){const k=i*12,z=o+i*12;for(let e=0;e<4;e++){const X=D[k+e],y0=D[k+4+e],z0=D[k+8+e],Y=y0*cr+z0*sr,Z=z0*cr-y0*sr;out[z+e]=cy*X+sy*Z+(e==3?w.x:0);out[z+4+e]=Y+(e==3?w.y:0);out[z+8+e]=-sy*X+cy*Z+(e==3?w.z:0)}}
  }
  static freq(v){return v<3?v/(1.05+.5*v):v/(2.3+.28*v)}
}
