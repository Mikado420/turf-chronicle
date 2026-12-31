// 人の形は tools/hito.py で作る（顔・髪5種・帽子・めがね）
// 人（引く人・ゲート係・スターター・立っている人）。1人ずつ骨の行列を計算し、まとめて描く
import * as T from "three";
const NB = 13, TAU = Math.PI * 2, cl = (x, a, b) => Math.min(b, Math.max(a, x)), ga = (x, m, s) => { let d = x - m; d -= Math.round(d); return Math.exp(-d * d / s / s); };
const mul = (A, B) => { const R = new Array(9); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) R[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return R; }, ap = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
const Rz = a => { const c = Math.cos(a), s = Math.sin(a); return [c, -s, 0, s, c, 0, 0, 0, 1]; }, Ry = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, s, 0, 1, 0, -s, 0, c]; }, Rx = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, c, -s, 0, s, c]; };
const sub = (a, b) => a.map((q, i) => q - b[i]), add = (a, b) => a.map((q, i) => q + b[i]), len = a => Math.hypot(...a), nrm = a => { const l = len(a) || 1; return a.map(q => q / l); }, dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], X3 = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const turn = (a, b) => { a = nrm(a); b = nrm(b); const v = X3(a, b), c = dot(a, b), k = 1 / (1 + Math.max(c, -.999)); return [c + v[0] * v[0] * k, v[0] * v[1] * k - v[2], v[0] * v[2] * k + v[1], v[1] * v[0] * k + v[2], c + v[1] * v[1] * k, v[1] * v[2] * k - v[0], v[2] * v[0] * k - v[1], v[2] * v[1] * k + v[0], c + v[2] * v[2] * k]; };
const J = { hip: s => [-.004, .885, s * .088], knee: s => [.012, .49, s * .096], ank: s => [-.012, .085, s * .1], sh: s => [-.012, 1.405, s * .168], el: s => [-.015, 1.145, s * .232], wr: s => [.02, .90, s * .25], ch: [-.01, 1.08, 0], ne: [-.02, 1.50, 0], pe: [0, .93, 0] };
const NC = 44; // 1人の列の数：骨39、色と種類4、顔1
const VS = `in vec4 aP,aS;in vec3 aN;in float aId;uniform highp sampler2D uHB;out vec3 vW,vN,vR;flat out int vP,vI;
mat4x3 bm(int b,int h){int x=b*3;vec4 a=texelFetch(uHB,ivec2(x,h),0),c=texelFetch(uHB,ivec2(x+1,h),0),d=texelFetch(uHB,ivec2(x+2,h),0);return mat4x3(a.x,c.x,d.x,a.y,c.y,d.y,a.z,c.z,d.z,a.w,c.w,d.w);}
float ga(float x,float m,float s){x=(x-m)/s;return exp(-x*x);}
void sk(out vec3 w){int h=int(aId+.5);vI=h;vec3 p=aP.xyz*2.;vR=p;int P=int(aS.w*255.+.5);vP=P;float k=aS.z;
 float hat=texelFetch(uHB,ivec2(41,h),0).w;vec4 F=texelFetch(uHB,ivec2(43,h),0);int z=int(texelFetch(uHB,ivec2(42,h),0).z+.5),hr=z&3;bool grip=(z&4)!=0,gl=(z&8)!=0,wo=(hr&1)!=0;
 bool off=(P==6&&hat!=1.)||(P==7&&hat!=2.)||(P==13&&hat!=3.)||(P==5&&hr!=0)||(P==8&&hr!=1)||(P==11&&hr!=2)||(P==12&&hr!=3)||(P==3&&grip)||(P==9&&!grip)||(P==14&&!gl);
 // 1人ずつの顔と体つき。描くときの目鼻の位置（vR）は動かさないので、絵も一緒に付いてくる
 vec4 q=fract(F.x*vec4(7.13,13.7,29.3,53.9)+vec4(.1,.4,.7,.2))-.5;
 if(P>3&&P!=9&&P!=10){float up=smoothstep(1.47,1.545,p.y);
  p.z*=1.+up*(q.x*.10+F.y*.05+q.y*.26*smoothstep(1.625,1.555,p.y)*(P==4?1.:.4)-(wo?.13*smoothstep(1.61,1.55,p.y):0.));
  p.y+=up*(p.y-1.655)*(p.y<1.655?q.z*.08-.045-(wo?.035:0.):q.w*.05);
  {vec3 o=vec3(-.02,1.52,0.);p=o+(p-o)*(1.+.085*up);p.y-=.021*up;}
  if(P==4){float fr=step(.03,p.x)*(1.-smoothstep(.022,.034,abs(p.z)));p.x+=fr*ga(p.y,1.617,.020)*(q.w*.009-.0020-(wo?.0030:0.))+fr*ga(p.y,1.545,.018)*q.y*.010+step(.03,p.x)*ga(p.y,1.664,.014)*(wo?-.003:q.z*.005);p.z+=sign(p.z)*ga(p.y,1.600,.026)*smoothstep(.015,.045,abs(p.z))*(.0022+F.y*.005);}}
 if(P==4&&p.y<1.54)p.xz*=1.+F.y*.10-(wo?.13:0.)*smoothstep(1.56,1.52,p.y);if(P==10)p.xz*=1.+F.y*.10-(wo?.11:0.);
 if(P==0){float b=ga(p.y,1.02,.20);p+=aN*(F.y*(.007+.017*b*step(abs(p.z),.19))-(wo?.006+.012*ga(p.y,1.10,.12):0.));if(wo)p.x+=.026*ga(p.y,1.285,.070)*smoothstep(.0,.06,p.x)*(ga(abs(p.z),.075,.060));}
 if(P==1)p+=aN*F.y*.010*smoothstep(.1,.5,p.y);
 vec3 n_=aN;if(P==4&&p.x>.0){vec3 e=(aP.xyz*2.-vec3(-.005,1.628,0.))/vec3(.0098,.0170,.0066);n_=normalize(mix(aN,normalize(e),.62*smoothstep(.0,.05,p.x)*smoothstep(1.535,1.565,aP.y*2.)));}
 mat4x3 m=bm(int(aS.x*255.+.5),h)*(1.-k)+bm(int(aS.y*255.+.5),h)*k;w=m*vec4(p,1.);vN=mat3(m)*n_;if(off)w=vec3(0.,-1e4,0.);}`;
const FS = `in vec3 vW,vN,vR;flat in int vP,vI;uniform highp sampler2D uHB;uniform sampler2D uNo;
vec4 H(int i){return texelFetch(uHB,ivec2(39+i,vI),0);}
float gs(float x,float m,float s){x=(x-m)/s;return exp(-x*x);}float g2(vec2 p,vec2 m,vec2 s){p=(p-m)/s;return exp(-dot(p,p));}
float ln(float d,float w){float f=fwidth(d);return 1.-smoothstep(w-f*.5,w+f,abs(d));}
float eg(vec4 Q){return .0310+Q.z*.0024;}
// 面の細かい凹凸（m）
float fh(vec3 r,int P,float ty,vec4 Q,vec4 F){float az=abs(r.z),y=r.y;
 if(P==4){if(r.x<.03)return 0.;vec2 p=vec2(az,y);float h=0.,ex=eg(Q),old=smoothstep(.40,1.,F.w)*(int(texelFetch(uHB,ivec2(42,vI),0).z+.5)%2==1?.45:1.);
  float u=clamp((az-ex)/.0150,-1.,1.),yu=1.6458+(.0050+.0012*Q.x)*pow(1.-u*u,.65)+.0009*u;h+=.0022*smoothstep(.0045,.0,abs(y-yu-.0016))*smoothstep(.0150,.0105,abs(az-ex));h-=.0016*exp(-pow((y-yu-.0052)/.0013,2.))*(1.-u*u);h+=.0012*g2(p,vec2(ex,1.6385),vec2(.012,.0020));h-=(.0002+.0010*old)*g2(p,vec2(ex-.002,1.6345),vec2(.012,.0018));
  float t=clamp((1.612-y)/.034,0.,1.),nl=.0165+.0165*t+.004*t*t;h-=(.0001+.0010*old+.0003*max(F.z,0.))*exp(-pow((az-nl)/.0022,2.))*smoothstep(0.,.15,t)*smoothstep(1.,.75,t);h+=(.0004+.0006*old+.0009*max(F.z,0.))*exp(-pow((az-nl-.007)/.005,2.))*smoothstep(0.,.2,t)*smoothstep(1.,.7,t);
  h-=.0011*gs(az,0.,.0028)*smoothstep(1.590,1.594,y)*smoothstep(1.606,1.600,y);h-=.0012*gs(y,1.5768+(.0012+max(F.z,0.)*.0078)*pow(az/.022,1.8),.0014)*smoothstep(.026,.020,az);h+=.0014*gs(y,1.5745,.0036)*smoothstep(.022,.008,az)+.0012*gs(y,1.5843,.0030)*smoothstep(.023,.010,az)*(1.-.5*gs(az,0.,.003));
  h-=.0005*old*(gs(y,1.690,.0011)+gs(y,1.698,.0011)+gs(y,1.683,.0010)*.6)*smoothstep(.045,.02,az);h-=.0007*old*gs(az,.0075,.0012)*gs(y,1.664,.006);return h;}
 if(P==0){float h=0.;bool fr=r.x>.02;if(az>.185){float a=r.x*.5+y;h+=.0035*(sin((y-1.145)*150.+r.x*30.)*exp(-pow((y-1.155)/.075,2.))+.5*sin(y*95.+r.z*60.+Q.x*9.)*smoothstep(1.02,.92,y)+.35*sin(a*70.+Q.y*9.)*smoothstep(1.22,1.36,y));}
  else{float d=length(vec2(az*.8,y-1.17));h+=(ty<.5?.0011:.0004)*sin(atan(az+.03,1.17-y)*9.+Q.z*9.)*smoothstep(.02,.10,d)*exp(-d*9.)*float(fr)+.0026*sin((y*1.0+az*1.3)*62.+Q.y*9.)*smoothstep(.09,.17,az)*smoothstep(1.42,1.30,y)*.6+.002*sin(y*50.+r.z*18.+Q.x*20.)*smoothstep(1.05,.9,y)*.5;}
  return h;}
 if(P==1){float k=abs(y-.49);return .0035*sin(y*105.+r.x*34.+Q.x*9.)*exp(-pow(k/.10,2.))+.0045*sin(y*82.+Q.y*9.+r.z*16.)*smoothstep(.22,.09,y)+.0030*sin(y*48.+r.z*24.+Q.z*9.)*smoothstep(.68,.86,y);}
 return 0.;}
void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vW),r=vR;vec4 A=H(0),B=H(1),C=H(2),D=H(3),F=H(4);vec3 c=A.rgb;float az=abs(r.z),ro=.8,sh=.04,ty=A.w,tone=B.w,sss=0.;vec4 Q=fract(F.x*vec4(17.3,31.1,43.7,71.9)+vec4(.3,.6,.1,.8))-.5;int hr=int(D.z+.5)&3;bool wo=(hr&1)!=0;
 vec3 n1=texture(uNo,vec2(r.x*2.3+r.z*3.,r.y*1.7)+F.x*3.7).rgb,n2=texture(uNo,vec2(r.z*5.+r.x*4.,r.y*7.)).rgb;
 vec3 sk=mix(mix(vec3(.50,.292,.205),vec3(.345,.180,.112),tone),vec3(.50,.300,.222),wo?.55:0.);float fold=0.;
 {vec3 px=dFdx(vW),py=dFdy(vW),rx=dFdx(r),ry=dFdy(r);float h0=fh(r,vP,ty,Q,F),hx=fh(r+rx,vP,ty,Q,F)-h0,hy=fh(r+ry,vP,ty,Q,F)-h0;vec3 a=cross(py,N),b=cross(N,px);float dt=dot(px,a);float fade=smoothstep(.012,.003,length(rx)+length(ry));vec3 g=sign(dt)*(hx*a+hy*b);N=normalize(abs(dt)*N-g*fade*1.15+N*1e-12);}
 if(vP==0){fold=1.;bool front=r.x>.02;float v=(r.y-1.165)*.235;float cu=smoothstep(.912,.905,r.y)*step(.2,az),tw=.0135+.010*smoothstep(1.44,1.20,r.y);
   if(ty<.5){ // 背広
     if(front&&az<v&&r.y>1.165){c=vec3(.70,.71,.71);fold=.35;c*=1.-.45*smoothstep(.012,.0,v-az);if(az<tw){c=C.rgb;float st=fract((r.y+r.z*.8)*34.);if(Q.w>.0)c=mix(c,c*.35+.12*step(.5,Q.y+.5),step(.74,st));c*=1.-.4*smoothstep(tw-.004,tw,az);}else c*=1.-.35*smoothstep(tw+.010,tw,az);if(r.y>1.440&&az<.017)c=C.rgb*(1.-.45*smoothstep(1.449,1.440,r.y));ro=.7;}
     else{float e=az-v,lw=.030+.022*smoothstep(1.2,1.40,r.y)-.02*smoothstep(1.41,1.47,r.y);if(front&&e>0.&&e<lw&&r.y>1.17&&r.y<1.475){c*=1.18;c*=1.-.45*smoothstep(lw-.003,lw,e);if(abs(r.y-1.405+e*.45)<.0012&&e>.014)c*=.55;}else if(front&&e<lw+.008&&r.y>1.17&&r.y<1.475)c*=.80;if(front&&az<.0018&&r.y<1.165)c*=.35;for(int i=0;i<2;i++)if(front&&length(vec2(r.z-.010,r.y-1.145+float(i)*.095))<.0075)c=vec3(.06);if(abs(r.y-.955)<.0022&&front&&az>.06&&az<.15)c*=.4;if(front&&r.y<.955&&r.y>.915&&az>.06&&az<.15)c*=.93;if(front&&r.z<-.075&&r.z>-.135&&abs(r.y-1.305-(r.z+.10)*.12)<.0075)c=mix(c,Q.x>.0?vec3(.66):c*.5,.8);}
     if(cu>.5)c=vec3(.70,.70,.68);}
   else if(ty>2.5&&ty<3.5){ // 楽隊：赤い上着、紺の立ちえり、金のボタンと縁
     vec3 gd=vec3(.62,.40,.10);if(r.y>1.468&&az<.085)c=vec3(.02,.025,.06);if(front&&az<.0022)c*=.45;if(front){float q=(r.y-1.02)/.062;float k=abs(fract(q)-.5)*.062;if(q>0.&&q<6.8&&length(vec2(r.z+.012,k))<.0085)c=gd*1.25;float bx=abs(fract(q)-.5)*.062;if(q>0.&&q<6.8&&bx<.0035&&az<.075&&r.z>-.012+.0*az)c=mix(c,gd,.85);}if(r.y>1.395&&az>.125&&az<.215&&r.y>1.36+.10*step(az,.0))c=mix(gd,vec3(.02,.025,.06),step(.5,fract(r.x*46.))*step(1.41,r.y));if(az>.2&&abs(r.y-.955)<.004)c=gd;if(az>.2&&r.y<.955)c=vec3(.02,.025,.06);if(abs(r.y-.80)<.004)c=gd;ro=.62;sh=.05;}
   else if(ty>3.5&&ty<4.5){ // スターター：ダブルの上着
     float o=(r.y-1.20)*.26,e=az-o;bool sh_=front&&e<0.&&r.y>1.20;if(sh_){fold=.35;c=vec3(.74,.74,.72);c*=1.-.45*smoothstep(-.012,.0,e);if(az<.015+.010*smoothstep(1.42,1.22,r.y))c=C.rgb;}
     else{if(front&&e<.050&&r.y>1.20&&r.y<1.47){c*=1.08;c*=1.-.5*smoothstep(.045,.050,e);if(abs(r.y-1.385+e*.3)<.0020&&e>.018)c*=.45;}if(front&&r.y<1.20&&abs(r.z-.050)<.0022)c*=.45;for(int i=0;i<3;i++){for(int j=-1;j<2;j+=2){if(front&&length(vec2(r.z-float(j)*.050,r.y-1.165+float(i)*.105))<.0088)c=vec3(.24,.17,.09);}}if(front&&abs(r.y-.935)<.0025&&az>.065&&az<.155)c*=.45;if(front&&r.z<-.075&&r.z>-.135&&abs(r.y-1.315)<.0028)c*=.45;if(front&&r.z<-.08&&r.z>-.125&&r.y>1.316&&r.y<1.334)c=vec3(.75);}
     if(cu>.5)c=vec3(.72);ro=.75;}
   else if(ty<1.5){ // 作業着
     if(front&&az<.004)c*=.55;if(abs(r.y-1.02)<.018){c*=.55;}if(front&&abs(r.y-1.30)<.003&&az>.05&&az<.13)c*=.5;if(front&&abs(r.y-1.215)<.0018&&az>.05&&az<.13)c*=.7;if(abs(az-.050)<.0016&&front&&r.y<1.30&&r.y>1.215)c*=.7;ro=.6;sh=.06;}
   else if(ty<5.5&&ty>4.5){ // 丸首・セーター
     float u=1.462-r.x*.12;if(r.y>u)c*=.86;ro=.95;sh=.01;c*=.94+.10*sin(r.y*900.)*smoothstep(.004,.001,fwidth(r.y));if(r.y<.86||cu>.5)c*=.85;}
   else{ // ジャンパー
     if(front&&az<.0045)c=mix(vec3(.25),c,.3);if(r.y<.84)c*=.7;if(cu>.5)c*=.8;if(front&&abs(az-.105-(r.y-1.02)*.18)<.0016&&r.y>.95&&r.y<1.09)c*=.5;ro=.5;sh=.09;}
 }else if(vP==10){ // えり
   bool ft=r.x>-.005;if(ty<.5||(ty>3.5&&ty<4.5)){c=vec3(.74,.75,.75);if(r.x<.012&&r.y<1.4965+r.x*.2)c=A.rgb*1.1;float g=az-.004-.62*max(r.y-1.462,0.);if(ft&&g<.0015)c*=.55;ro=.7;}
   else if(ty>2.5&&ty<3.5){c=vec3(.02,.025,.06);if(abs(r.y-1.462)<.004||r.y>1.499-.24*max(r.x+.02,0.))c=vec3(.62,.40,.10);}
   else if(ty>4.5){c=A.rgb*.86;}else{c=A.rgb*(ty<1.5?.82:.78);if(ft&&az<.0045)c*=.5;}c*=.78+.22*smoothstep(1.450,1.475,r.y);}
 else if(vP==1){c=B.rgb;fold=.8;float cr=smoothstep(.005,.0,abs(az-.098-.006))*step(0.,r.x);c*=1.+.22*cr*step(ty,.5);if(ty>2.5&&ty<3.5&&abs(r.x)<.012&&az>.10)c=vec3(.55,.36,.09);if((ty<2.5&&ty>1.5)||ty>4.5){c*=.86+.28*smoothstep(.35,.7,n1.g);if(abs(r.x+.006)<.0016&&az>.09)c*=.6;}}
 else if(vP==2){c=ty<.5?vec3(.018,.015,.013):Q.x>.1?vec3(.42):vec3(.05);if(r.y<.012)c=vec3(.03);if(ty>1.5&&r.y<.020)c=vec3(.40);ro=.3;sh=.25;}
 else if(vP==3||vP==9){bool gv=(ty>.5&&ty<1.5)||(ty>3.5&&ty<4.5);c=gv?vec3(.72):sk*vec3(1.02,.95,.92);if(!gv){sss=1.;c*=1.-.25*smoothstep(.55,.8,n2.g);}}
 else if(vP==4){float old=smoothstep(.40,1.,F.w);sss=1.;ro=.52;sh=.10;vec2 p=vec2(az,r.y);c=sk*(1.06+.08*n1.g+.05*n2.b);{float hl=hr==0?1.7015-.34*abs(r.z-.025):hr==1?1.7095-.55*abs(r.z-.012):hr==2?1.7100:1.7120;hl=mix(hr==1?1.60:1.668,hl,smoothstep(.004,.034,r.x));float kp=smoothstep(hl-.0015,hl+.0025,r.y);sss=1.-kp;c=mix(c,vec3(.013,.011,.010),smoothstep(hl-.0015,hl+.0025,r.y)*step(r.x,.2)*smoothstep(-.2,.0,1.-.0));}
   if(r.x>.02){float ex=eg(Q),wi=wo?1.14:1.07;
     c=mix(c,c*vec3(1.13,.80,.76),(wo?.80:.60)*(g2(p,vec2(.043,1.616),vec2(.019,.014))+.8*g2(p,vec2(0.,1.609),vec2(.011,.008))));c*=1.-.10*g2(p,vec2(ex,1.6365),vec2(.013,.005))*(.2+old)-.0;c*=1.-.08*g2(p,vec2(ex-.011,1.650),vec2(.007,.010));
     if(!wo){float be=smoothstep(1.598,1.588,r.y)*smoothstep(1.530,1.545,r.y)*smoothstep(.066,.045,az);be=max(be,smoothstep(1.62,1.60,r.y)*smoothstep(.052,.060,az)*step(1.53,r.y)*.7);c=mix(c,c*vec3(.70,.74,.80),be*(.12+.38*max(Q.y+.15,0.))*(.7+.6*n2.r));}
     // 目
     float cy=fract(uT*.23+F.x*7.),bl=smoothstep(.0,.012,cy)*smoothstep(.045,.028,cy),u=(az-ex)/(.0147*wi),k=max(1.-u*u,0.),op=(1.-bl*.95)*(.86+.34*Q.x+(wo?.12:0.)-.10*old-.05*max(F.z,0.)),yu=1.6452+.0070*op*pow(k,.60)-.0003*u,yl=1.6450-(.0044-.0010*max(F.z,0.))*pow(k,.70)-.0003*u;float w=max(fwidth(r.y),2e-4);
     float in_=smoothstep(-w,w,yu-r.y)*smoothstep(-w,w,r.y-yl)*step(abs(u),1.);vec2 g=vec2(r.z-sign(r.z)*(ex-.0004)-.0012*sin(uT*.35+F.x*30.),r.y-1.6464);float ir=length(g);vec3 ey=mix(vec3(.47,.44,.41),vec3(.33,.24,.20),smoothstep(.25,.95,abs(u)));ey=mix(ey,mix(vec3(.070,.036,.019),vec3(.016,.010,.008),smoothstep(.0048,.0070,ir)),smoothstep(.0071+w*.5,.0071-w*.5,ir));ey=mix(ey,vec3(.004),smoothstep(.0031+w*.5,.0031-w*.5,ir));ey*=1.-.55*smoothstep(.0035,.0,yu-r.y);ey+=vec3(.75)*smoothstep(.0014+w*.4,.0014-w*.4,length(g-vec2(.0019,.0022)));c=mix(c,ey,in_);if(in_>.5){ro=.12;sh=.35;sss=0.;}
     float la=(wo?.0014:.0008),on=step(abs(u),1.06);c=mix(c,vec3(.030,.018,.014),on*smoothstep(la+w,la-.0002,abs(r.y-yu-la*.5))*(.65+.35*smoothstep(-1.,.4,u)));c*=1.-.35*on*smoothstep(.0008+w,.0004,abs(r.y-yl))*smoothstep(-.6,.6,u);if(Q.w>-.2)c*=1.-.36*on*smoothstep(.0007+w,.0003,abs(r.y-yu-.0036-.0004*u));
     // まゆ
     float bt=clamp((az-.0125)/.0385,0.,1.),bw=(wo?.0019:.0031+.0012*Q.y)*(1.-.62*bt*bt)*smoothstep(-.02,.22,bt)+.0003,by=1.6640+.0018*Q.z+(wo?.0052:.0040)*sin(bt*2.5)-.0046*bt+(-.0035*F.z*(.5-bt))*-1.;float hb=smoothstep(bw+.0012,bw-.0010,abs(r.y-by))*step(.0115,az)*step(az,.0530)*(.70+.5*sin((az*1.0+(r.y-by)*1.3)*2100.)*smoothstep(.0006,.0002,w)+.0);c=mix(c,mix(vec3(.040,.027,.020),vec3(.16),step(.8,old)*.4),clamp(hb,0.,1.)*(wo?.52:.66));
     // 鼻の穴と口
     c*=1.-.50*g2(p,vec2(.0072,1.6035),vec2(.0036,.0017))*step(.085,r.x);c*=1.-.25*g2(p,vec2(.0175,1.6065),vec2(.0022,.0050));
     float mw=.0228+.0020*Q.w+.0022*max(F.z,0.),ml=1.5768+(.0012+max(F.z,0.)*.0078)*pow(az/.022,1.8),x=az/mw,up=.0056*(1.-x*x)*(1.-.28*gs(az,0.,.0030))*(wo?1.15:.85),lo=.0070*(1.-x*x)*(wo?1.12:.9);vec3 lc=wo?mix(sk*vec3(.95,.50,.48),vec3(.36,.075,.075),.45+.5*Q.y):sk*vec3(.86,.60,.56);float lm=smoothstep(w,-w,r.y-ml-up)*smoothstep(w,-w,ml-lo-r.y)*step(x,1.);c=mix(c,lc*(r.y>ml?.86:1.04),lm*(wo?.85:.62));if(lm>.5){ro=.38;sh=.16;}
     float te=step(.66,F.z)*step(x,.78);float th=.0026*(1.-x*x*1.6)*te;c=mix(c,vec3(.55,.52,.47),smoothstep(w,0.,abs(r.y-ml+th*.4)-th*.5)*te);c*=mix(vec3(1.),vec3(.42,.27,.25),smoothstep(.0009+w*.8,.0002,abs(r.y-ml-th*.35))*smoothstep(1.06,.92,x));c*=1.-.22*g2(p,vec2(mw,ml),vec2(.0020,.0020));
     c*=1.-.14*gs(r.y,1.5655,.0045)*smoothstep(.022,.010,az);}
   if(az>.071&&r.x<.02&&r.y>1.59){vec2 q=vec2(r.x+.006,r.y-1.638);c=mix(c,c*vec3(1.05,.78,.74),.4);c*=1.-.45*g2(q,vec2(0.),vec2(.008,.014));}
   c*=1.-.42*smoothstep(1.546,1.522,r.y)*smoothstep(1.47,1.50,r.y)*smoothstep(-.03,.03,r.x)*.8;}
 else if(vP==5||vP==8||vP==11||vP==12){float gr=smoothstep(.76,.95,F.w)*(wo?.25:.8);c=mix(mix(vec3(.013,.011,.010),vec3(.085,.046,.026),D.x*D.x*(wo?1.:.6)),vec3(.23,.23,.225),gr);
   float st=texture(uNo,vec2(atan(r.z,r.x+.017)*3.2+F.x*5.,r.y*(r.y>1.70?2.2:.9)+length(r.xz)*2.)).g,s2=texture(uNo,vec2(atan(r.z,r.x+.017)*9.,r.y*2.+length(r.xz)*4.)).b;c*=.50+.9*st*st+.35*s2;if(vP==11&&r.y<1.66)c=mix(c,sk*.5,.42*smoothstep(1.66,1.615,r.y));if(vP==12&&length(r.xy-vec2(-.128,1.672))<.024&&r.x<-.112)c=C.rgb*.6;
   N=normalize(N+(vec3(st,0.,s2)-.5)*vec3(.7,.0,.7));vec3 L=normalize(V+uSun),t=normalize(cross(N,cross(vec3(0.,1.,0.)+N*.001,N)));float ts=dot(t,L);c+=uSunC*.016*pow(max(1.-ts*ts,0.),24.)*(1.-gr);ro=.5;sh=.10;c*=.72+.28*smoothstep(1.60,1.68,r.y);}
 else if(vP==6){c=C.rgb;c=mix(c,c*.6,step(abs(r.y-1.668),.011)*step(r.x,.1));ro=.25;sh=.30;}
 else if(vP==13){c=C.rgb;float a=atan(r.z,r.x+.014);if(r.y>1.694){c*=1.-.35*smoothstep(.014,.004,abs(fract(a*.9549+.5)-.5));if(length(vec2(r.z,r.y-1.732))<.020&&r.x>.05)c=mix(c,vec3(.7),.75);}else c*=.82;fold=.4;}
 else if(vP==14){c=mix(vec3(.012),vec3(.10,.075,.045),step(.1,Q.y));ro=.2;sh=.5;}
 else{c=vec3(.16,.105,.065);if(r.y>1.70&&r.y<1.727&&length(vec2(r.x+.012,r.z*1.2))<.118)c=vec3(.03,.02,.018);}
 vec3 g=(n1-.5)*vec3(.9,.45,.9)+(n2-.5)*vec3(.35,.2,.35);N=normalize(N+fold*g*.22);float gy=clamp((vW.y-D.y)/.9,0.,1.);float ao=mix(.55,1.,gy);if(vP==4){ao*=mix(.62,1.,smoothstep(1.500,1.560,r.y));if(r.x>.03)ao*=1.-.0*g2(vec2(az,r.y),vec2(.028,1.651),vec2(.017,.008))-.10*g2(vec2(az,r.y),vec2(0.,1.599),vec2(.012,.006));int ht=int(D.w+.5);if(ht>0)ao*=1.-.4*smoothstep(1.650,1.685,r.y);else if(hr!=2&&hr!=3)ao*=1.-.18*smoothstep(1.680,1.705,r.y);}if(vP==1&&r.y>.75)ao*=.75;if(vP==0)ao*=1.-.35*smoothstep(.05,.0,abs(az-.178))*smoothstep(1.32,1.24,r.y)*step(.95,r.y);c*=1.-fold*.10*smoothstep(.42,.62,n1.b);
 float vis=smp(vW,normalize(vN));if(sss>0.){float nl=dot(N,uSun);N=normalize(N+uSun*.10);c*=mix(vec3(1.),vec3(1.10,.90,.84),smoothstep(-.2,.25,nl)*smoothstep(.65,.2,nl)*.8);}
 vec3 o=sunlit(c,N,ao,vis,vW);vec3 Hh=normalize(V+uSun);float nh=max(dot(N,Hh),0.),a=ro*ro;float dd=nh*nh*(a*a-1.)+1.;o+=uSunC*vis*max(dot(N,uSun),0.)*a*a/(3.14*dd*dd)*.25*sh;o+=uSky*sh*pow(1.-max(dot(N,V),0.),4.)*.6*ao;if(sss>0.)o+=sk*vec3(1.2,.5,.35)*uSunC*vis*.05;gl_FragColor=vec4(haze(o,vW),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
export class People {
  constructor(st, J2, max = 40) { this.st = st; this.max = max; this.d = new Float32Array(NC * 4 * max); const t = this.tex = new T.DataTexture(this.d, NC, max, T.RGBAFormat, T.FloatType); t.needsUpdate = true; const tk = st.tk; tk.u.uHB = { value: t }; this.group = new T.Group(); this.L = [];
    const dec = (s, C) => new C(Uint8Array.from(atob(s), c => c.charCodeAt(0)).buffer), mat = tk.mat(VS + `void main(){vec3 w;sk(w);vW=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`, FS);
    const G = J2.map(m => { const g = new T.InstancedBufferGeometry(); g.setAttribute("aP", new T.BufferAttribute(dec(m.p, Int16Array), 4, true)); g.setAttribute("aN4", new T.BufferAttribute(dec(m.nr, Int8Array), 4, true)); g.setAttribute("aN", g.getAttribute("aN4")); g.setAttribute("aS", new T.BufferAttribute(dec(m.s, Uint8Array), 4, true)); g.setIndex(new T.BufferAttribute(dec(m.i, Uint16Array), 1)); const id = new T.InstancedBufferAttribute(new Float32Array(max), 1); id.setUsage(T.DynamicDrawUsage); g.setAttribute("aId", id); g.instanceCount = 0; return { g, id, n: 0 }; }); this.G = G;
    for (const q of G) { q.e = new T.Mesh(q.g, mat); q.e.frustumCulled = false; this.group.add(q.e); }
    const sm = new T.ShaderMaterial({ uniforms: tk.u, vertexShader: `uniform vec3 uSr,uSu,uSo,uSun;uniform vec4 uSz;` + VS + `void main(){vec3 w;sk(w);vec3 q=w-uSo;gl_Position=vec4(dot(q,uSr)/uSz.x,dot(q,uSu)/uSz.y,-dot(q,uSun)/uSz.z,1.);}`, fragmentShader: `in vec3 vW,vN,vR;flat in int vP,vI;void main(){gl_FragColor=vec4(1.);}`, side: T.DoubleSide });
    const cg = G[1].g.clone(); this.cid = new T.InstancedBufferAttribute(new Float32Array(max).map((_, i) => i), 1); cg.setAttribute("aId", this.cid); this.cast = new T.Mesh(cg, sm); this.cast.frustumCulled = false; st.hs.cs.add(this.cast);
    // 足元の陰
    const bg = new T.InstancedBufferGeometry(); bg.setAttribute("position", new T.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); bg.setIndex([0, 2, 1, 0, 3, 2]); this.bi = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); bg.setAttribute("iA", this.bi); this.blob = new T.Mesh(bg, new T.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: `in vec4 iA;out vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*viewMatrix*vec4(iA.x+position.x*.42,iA.y+.014,iA.z+position.z*.42,1.);}`, fragmentShader: `in vec2 q;void main(){float r=dot(q,q);gl_FragColor=vec4(.01,.01,.008,.5*pow(max(0.,1.-r),1.5));}` })); this.blob.frustumCulled = false; this.blob.renderOrder = 1; this.group.add(this.blob);
    // 引き綱
    this.rn = 24; const N = this.rn * 9 * 5; this.rp = new Float32Array(N * 3); this.rnn = new Float32Array(N * 3); this.rc = new Float32Array(N * 3); const rg = this.rg = new T.BufferGeometry(); rg.setAttribute("position", new T.BufferAttribute(this.rp, 3)); rg.setAttribute("normal", new T.BufferAttribute(this.rnn, 3)); rg.setAttribute("aC", new T.BufferAttribute(this.rc, 3)); const I = []; for (let r = 0; r < this.rn; r++) for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) { const k = (r * 9 + i) * 5 + j; I.push(k, k + 5, k + 6, k, k + 6, k + 1); } rg.setIndex(I); this.rope = new T.Mesh(rg, tk.mat(`in vec3 aC;out vec3 vN,vC,vW;void main(){vN=normal;vC=aC;vW=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}`, `in vec3 vN,vC,vW;void main(){gl_FragColor=vec4(haze(sunlit(vC,normalize(vN),.9,1.,vW),vW),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`, { side: T.DoubleSide })); this.rope.frustumCulled = false; this.group.add(this.rope);
  }
  /** 1人ぶんの骨。p：{x,y,z,yaw,v,ph,aL,aR(手の行き先。世界の座標), look, bend} */
  pose(p, i) { const v = p.v ?? 0, k = cl(v / 1.35, 0, 1.25) ** .7, amp = .40 * k, ph = p.ph ?? 0, D = this.d, o = i * NC * 4, M = new Array(NB), hh = p.h ?? 1; const set = (b, R, piv, pos) => { M[b] = [R, sub(pos, ap(R, piv))]; }, at = (b, q) => add(ap(M[b][0], q), M[b][1]);
    const id = v < .05 ? .012 * Math.sin((p.t ?? 0) * .9 + i) : 0, leg = s => { const t = ((ph + (s < 0 ? 0 : .5)) % 1 + 1) % 1, th = amp * (Math.cos(TAU * t) + .10) + .0, kn = .06 + k * (.16 * ga(t, .13, .09) + 1.0 * ga(t, .72, .125)), ft = k * (.26 * ga(t, .98, .08) - .62 * ga(t, .62, .09) + .10 * ga(t, .82, .1)); return [th + (v < .05 ? .03 : 0), kn, ft]; };
    const build = dy => { const tw = .10 * k * Math.cos(TAU * ph), PR = mul(Ry(tw * .8), Rx(.035 * k * Math.sin(TAU * ph) + id)); set(0, PR, J.pe, [0, J.pe[1] + dy, 0]); const lean = -.03 - .05 * k - (p.bend ?? 0), CR = mul(Ry(-tw * 1.1), mul(Rz(lean), Rx(-.02 * k * Math.sin(TAU * ph) - id * 1.5))); set(1, CR, J.ch, at(0, J.ch)); set(2, mul(CR, mul(Ry(tw * .9 + (p.look ?? 0)), Rz(-lean * .7 + (p.nod ?? 0)))), J.ne, at(1, J.ne));
      let lo = 9; [-1, 1].forEach((s, q) => { const [th, kn, ft] = leg(s), T1 = mul(Ry(tw * .3), mul(Rx(s * .015 - id), Rz(th))); set(7 + q, T1, J.hip(s), at(0, J.hip(s))); const S1 = mul(T1, Rz(-kn)); set(9 + q, S1, J.knee(s), at(7 + q, J.knee(s))); set(11 + q, mul(Ry(s * -.10), Rz((th - kn) * .25 + ft)), J.ank(s), at(9 + q, J.ank(s))); for (const e of [[.17, .004, s * .1], [-.085, .004, s * .1]]) lo = Math.min(lo, at(11 + q, e)[1]); }); return lo; };
    build(-build(0)); const cy = Math.cos(p.yaw), sy = Math.sin(p.yaw), W2L = q => { const X = (q[0] - p.x) / hh, Y = (q[1] - (p.y ?? 0)) / hh, Z = (q[2] - p.z) / hh; return [cy * X - sy * Z, Y, sy * X + cy * Z]; };
    [-1, 1].forEach((s, q) => { const S0 = J.sh(s), E0 = J.el(s), H0 = [.03, .84, s * .254], tg = s < 0 ? p.aL : p.aR, S = at(1, S0), CR = M[1][0]; let UR, FR; if (tg) { const t = W2L(tg), l1 = len(sub(E0, S0)), l2 = len(sub(H0, E0)); let d = sub(t, S), L = cl(len(d), .12, (l1 + l2) * .985); d = nrm(d); const a = Math.acos(cl((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1)); let pole = (s < 0 ? p.pL : p.pR) ?? [-.35, -1, s * .55]; pole = nrm(sub(pole, d.map(z => z * dot(pole, d)))); const u = add(d.map(z => z * Math.cos(a)), pole.map(z => z * Math.sin(a))), E = add(S, u.map(z => z * l1)), f = sub(add(S, d.map(z => z * L)), E); UR = turn(sub(E0, S0), u); FR = turn(sub(H0, E0), f); }
      else { const sw = -leg(s)[0] * .75 + .03, el = .16 + .34 * k + .2 * Math.max(0, sw); UR = mul(CR, mul(Rz(sw), Rx(s * .02))); FR = mul(UR, Rz(el)); } set(3 + q, UR, S0, S); set(5 + q, FR, E0, at(3 + q, E0)); p[s < 0 ? "hL" : "hR"] = (() => { const h = at(5 + q, [.045, .82, s * .25]); return [p.x + hh * (cy * h[0] + sy * h[2]), (p.y ?? 0) + hh * h[1], p.z + hh * (-sy * h[0] + cy * h[2])]; })(); });
    { const m = at(2, [.100, 1.579, 0]); p.mo = [p.x + hh * (cy * m[0] + sy * m[2]), (p.y ?? 0) + hh * m[1], p.z + hh * (-sy * m[0] + cy * m[2])]; }
    for (let b = 0; b < NB; b++) { const [R, t] = M[b], z = o + b * 12; for (let e = 0; e < 3; e++) { const X = R[e], Y = R[3 + e], Z = R[6 + e]; D[z + e] = hh * (cy * X + sy * Z); D[z + 4 + e] = hh * Y; D[z + 8 + e] = hh * (-sy * X + cy * Z); } D[z + 3] = hh * (cy * t[0] + sy * t[2]) + p.x; D[z + 7] = hh * t[1] + (p.y ?? 0); D[z + 11] = hh * (-sy * t[0] + cy * t[2]) + p.z; }
    const c = h => { const q = p["_" + h] ??= new T.Color(p[h] ?? "#101115"); return [q.r, q.g, q.b]; }; D.set([...c("c1"), p.ty ?? 0], o + 39 * 4); D.set([...c("c2"), p.tone ?? (i * .37) % 1], o + 40 * 4); D.set([...c("c3"), p.hat ?? 0], o + 41 * 4); const fs = p.fs ?? ((p.hue ?? .3) * 7.13 + (p.tone ?? .2) * 3.7) % 1, hair = p.hair ?? (p.long ? 1 : 0), rd = k => { const q = Math.sin(fs * 917.3 + k * 78.2) * 43758.5; return q - Math.floor(q); }; D.set([p.hue ?? (i * .61) % 1, p.y ?? 0, hair + (p.grip ? 4 : 0) + ((p.megane ?? (rd(1) < .22 ? 1 : 0)) ? 8 : 0), p.hat ?? 0], o + 42 * 4);
    // 顔：もと・ふとり（-1〜1）・表情（-1 きびしい〜1 笑顔）・年（0 若い〜1）
    D.set([fs, p.fat ?? (rd(2) * 1.7 - .8), Math.max(.25, p.face ?? .3 + rd(3) * .6), p.age ?? rd(4)], o + 43 * 4);
  }
  /** L：人の並び。ropes：[[始, 終, たるみ, 色]…]。zen=false なら、画面に入らない人の体は描かない（影と、だれを細かく描くかは変えない） */
  update(dt, L, cam, ropes = [], zen = true) { const F = zen || !cam.projectionMatrix ? null : (cam.updateMatrixWorld(), (this.fr ??= new T.Frustum()).setFromProjectionMatrix((this.m4 ??= new T.Matrix4()).multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))), S = this.sp ??= new T.Sphere(new T.Vector3(), 2.2); this.L = L; for (const q of this.G) q.n = 0; const D = L.map(p => Math.hypot(p.x - cam.position.x, (p.y ?? 0) + 1 - cam.position.y, p.z - cam.position.z) * Math.tan(cam.fov * Math.PI / 360)), lim = [...D].sort((a, b) => a - b)[7] ?? 1e9; let nb = 0;
    L.slice(0, this.max).forEach((p, i) => { p.ph = (p.ph ?? (i * .37) % 1) + dt * (p.v ?? 0) / (.55 + .62 * Math.max(.3, p.v ?? 0)); p.t = (p.t ?? i) + dt; this.pose(p, i); if (F && !F.intersectsSphere((S.center.set(p.x, (p.y ?? 0) + 1, p.z), S))) { this.bi.array.set([p.x, p.y ?? 0, p.z, 0], nb++ * 4); return; } const q = this.G[D[i] < 5.5 && D[i] <= lim ? 0 : 1]; q.id.array[q.n++] = i; this.bi.array.set([p.x, p.y ?? 0, p.z, 0], nb++ * 4); });
    for (const q of this.G) { q.g.instanceCount = q.n; q.e.visible = q.n > 0; q.id.needsUpdate = true; } this.cast.geometry.instanceCount = Math.min(L.length, this.max); this.cast.visible = L.length > 0; this.blob.geometry.instanceCount = nb; this.bi.needsUpdate = true; this.tex.needsUpdate = true;
    if (typeof ropes === "function") ropes = ropes(); ropes = ropes.filter(r => r[0] && r[1]);
    this.rp.fill(0); ropes.slice(0, this.rn).forEach(([a, b, sag = .1, col = [.5, .48, .42], rad = .008], r) => { const d = nrm(sub(b, a)), u = nrm(X3(d, [.1, 1, .2])), w = X3(d, u); for (let i = 0; i < 9; i++) { const t = i / 8, c = a.map((q, z) => q + (b[z] - q) * t); c[1] -= sag * 4 * t * (1 - t); for (let j = 0; j < 5; j++) { const A = j / 4 * TAU, n = u.map((q, z) => q * Math.cos(A) + w[z] * Math.sin(A)), k = ((r * 9 + i) * 5 + j) * 3; for (let z = 0; z < 3; z++) { this.rp[k + z] = c[z] + n[z] * rad; this.rnn[k + z] = n[z]; this.rc[k + z] = col[z]; } } } }); for (const k of ["position", "normal", "aC"]) this.rg.attributes[k].needsUpdate = true;
  }
}
