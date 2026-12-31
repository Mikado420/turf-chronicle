import {readFileSync,writeFileSync} from 'fs';import {Worker,isMainThread,workerData,parentPort} from 'worker_threads';
const B='/tmp/sim/';const {rng,normal,prepare,simulate}=await import(B+'race-sim.js');const {field}=await import(B+'field.js');
if(isMainThread){const n=2,out=[];let k=0;for(let w=0;w<n;w++){const W=new Worker(new URL(import.meta.url),{workerData:{w,n}});W.on('message',m=>{for(const [i,v] of m)out[i]=v;if(++k===n)writeFileSync('/tmp/res.json',JSON.stringify(out))});W.on('error',e=>{console.error(e);process.exit(1)})}}
else{const S=JSON.parse(readFileSync('/tmp/spec.json'));const {w,n}=workerData,R=[],ST=['speed','stamina','burst','guts','power'];
for(let i=w;i<S.length;i+=n){const r=rng(i*7919+5),me=field(r,1,{distance:S[i][0][6]},0,0)[0];const L=S[i].map(([x,mu,N,sf,c,tk,D],q)=>{
 const race={course:c,surface:sf,distance:D,...(tk?{track:tk}:{})};const F=field(r,N,race,mu,2.7);const g=Math.floor(r()*N);const h=F[g],s={};for(const k of ST)s[k]=x-.9+me.stats[k];
 F[g]={...h,stats:s,pref:me.pref,traits:me.traits,aptitude:{turf:1,dirt:1},wave:normal(r),fatigue:20};let P;try{P=prepare(F,race)}catch(e){return null}
 const z=simulate(P,(i*1000+q)>>>0,true,undefined,{risk:F.map(()=>0)}),T=z.trace,ev=t=>z.events.find(e=>e.i===g&&e.type===t);const rk=X=>{const f=T.find(f=>f.s[g]>=X);if(!f)return 0;let a=1;for(let j=0;j<N;j++)if(f.s[j]>f.s[g])a++;return a};
 const o=z.order.indexOf(g)+1;const fr=T.filter(f=>f.s[g]>=D-320&&f.s[g]<D);let mv=0,dd=0;for(let a=1;a<fr.length;a++){mv+=Math.abs(fr[a].d[g]-fr[a-1].d[g])}if(fr.length)dd=fr.at(-1).d[g]-fr[0].d[g];
 let led=0;for(const f of fr)if(f.s[g]<D-30&&f.s.every((v,j)=>j===g||v<f.s[g]))led=1;
 const gapW=z.time[g]-Math.min(...z.time);const mid=T.find(f=>f.s[g]>=D/2);let near=0;if(mid)for(let j=0;j<N;j++)if(j!==g&&Math.abs(mid.s[j]-mid.s[g])<4&&Math.abs(mid.d[j]-mid.d[g])<2.4)near++;
 return {o,N,p:me.pref,r100:rk(100),r200:rk(200),r400:rk(400),box:ev('boxed')?.w||0,late:ev('late')?.w||0,bump:!!ev('bump'),by:z.events.some(e=>e.type==='bump'&&e.by===g),st:z.events.some(e=>e.type==='bump'&&(e.i===g||e.by===g)&&D-e.s<=430),led,mv,dd,gw:gapW,near,rm:rk(D-320)}});R.push([i,L])}
parentPort.postMessage(R)}
