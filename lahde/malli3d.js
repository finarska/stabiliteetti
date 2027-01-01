// ---- 3D-malli: oma pieni WebGL-piirto ilman kirjastoja. Yksiköt m, x ja y kuten pohjakuvassa, z ylös anturan yläpinnasta.
const M3=(()=>{
const cv=$('m3c'),gl=cv.getContext('webgl',{antialias:true,alpha:false}),ov=$('m3o'),cx=ov.getContext('2d');
const DEF={slab:1,dim:1,lab:1,shell:0,ghost:0,wind:0,hor:0,vert:0,react:0,def:0,cen:0,col:'max',dir:'+X',combo:-1,top:0};
let s={...DEF},cam={az:.62,el:.42,d:60,t:[0,0,0],o:0},G=null,key='',raf=0,fitted='',light=false,W=1,H=1,mat=null,ptr=new Map(),moved=0,anim=0;
try{const q=JSON.parse(localStorage.getItem('jaykistys-3d'));for(const k in DEF)if(q&&typeof q[k]===typeof DEF[k])s[k]=q[k]}catch{}
const PAL={
 d:{bg:'#151b1f',ink:'#eef3f4',mut:'#b3c0c5',grid:'#2c373d',wall:'#8b9aa2',slab:'#9fb2ba',edge:'#0e1316',u:['#4a90b0','#4fc0a6','#c6d65c','#f6c23e','#f5843a','#ff4f64'],wind:'#5aa9ff',hor:'#4fe0e8',vert:'#c7a2ff',re:'#ff9ed2',pull:'#ff4f64',acc:'#f0955c'},
 l:{bg:'#ffffff',ink:'#000000',mut:'#444444',grid:'#d5dadd',wall:'#a5aeb3',slab:'#8fa0a8',edge:'#3a444a',u:['#2b6f8f','#1f8f7c','#8a9a1c','#d79a00','#dd6413','#c4122f'],wind:'#1f6fd0',hor:'#00808a',vert:'#7441b8',re:'#b02a78',pull:'#c4122f',acc:'#a8450c'}};
const C=k=>(light?PAL.l:PAL.d)[k],rgb=(h,a=1)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).concat(a);
const add=(a,b,k=1)=>[a[0]+b[0]*k,a[1]+b[1]*k,a[2]+b[2]*k],sub=(a,b)=>add(a,b,-1),dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],nrm=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l)};
// --- varjostimet
let P=null;
function init(){
 const prog=(v,f,at)=>{const q=gl.createProgram();for(const[t,c]of[[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]){const h=gl.createShader(t);gl.shaderSource(h,c);gl.compileShader(h);gl.attachShader(q,h)}at.forEach((n,i)=>gl.bindAttribLocation(q,i,n));gl.linkProgram(q);return{q,M:gl.getUniformLocation(q,'M'),S:gl.getUniformLocation(q,'S')}};
 const fs='precision mediump float;varying vec4 k;void main(){gl_FragColor=vec4(k.rgb*k.a,k.a);}';
 P={t:prog('attribute vec3 a;attribute vec3 n;attribute vec4 c;uniform mat4 M;varying vec4 k;void main(){gl_Position=M*vec4(a,1.);float s=dot(n,n)<.1?1.:.66+.22*max(0.,n.z)+.2*abs(dot(n,normalize(vec3(.45,-.9,0.))));k=vec4(c.rgb*min(s,1.08),c.a);}',fs,['a','n','c']),
  l:prog('attribute vec3 a;attribute vec3 b;attribute vec3 e;attribute vec4 c;uniform mat4 M;uniform vec2 S;varying vec4 k;void main(){vec4 A=M*vec4(a,1.),B=M*vec4(b,1.);float m=.05;if(A.w<m&&B.w>m)A=mix(A,B,(m-A.w)/(B.w-A.w));else if(B.w<m&&A.w>m)B=mix(B,A,(m-B.w)/(A.w-B.w));vec2 d=(B.xy/B.w-A.xy/A.w)*S;float l=length(d);d=l>1e-4?d/l:vec2(1.,0.);vec4 q=e.x<.5?A:B;q.xy+=vec2(-d.y,d.x)*e.y*e.z/S*q.w;gl_Position=q;k=c;}',fs,['a','b','e','c']),
  b:gl.createBuffer()};
 gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
// --- kappaleet
const mk=()=>({t:[],l:[],s:[],g:[],lb:[]});                       // kiinteät pinnat, viivat, laatat, läpikuultavat, tekstit
const tri=(o,a,b,c,col,sh=1)=>{const n=sh?nrm(cross(sub(b,a),sub(c,a))):[0,0,0];for(const q of[a,b,c])o.push(...q,...n,...col)};
const quad=(o,a,b,c,d,col,sh)=>{tri(o,a,b,c,col,sh);tri(o,a,c,d,col,sh)};
const line=(a,b,col,w=1.5)=>{for(const[x,y]of[[0,-1],[0,1],[1,1],[0,-1],[1,1],[1,-1]])G.l.push(...a,...b,x,y,w/2*1,...col)};
const arrow=(a,b,col,w=2,h=.5)=>{const v=sub(b,a),L=Math.hypot(...v);if(L<.05)return;const d=nrm(v);h=Math.min(h,L*.6);const q=add(b,d,-h),x=nrm(cross(d,Math.abs(d[2])>.9?[1,0,0]:[0,0,1])),y=cross(d,x),r=h*.3,k=[0,1,2,3,4,5].map(i=>add(add(q,x,r*Math.cos(i*Math.PI/3)),y,r*Math.sin(i*Math.PI/3)));
 line(a,q,col,w);k.forEach((c,i)=>{tri(G.t,c,k[(i+1)%6],b,col,0);tri(G.t,k[(i+1)%6],c,q,col,0)})};
const hex8=(c,z0,z1,f)=>[z0,z1].map(z=>c.map(q=>f([q[0],q[1],z])));
const solid=(o,[a,b],col)=>{for(let i=0;i<4;i++){const j=(i+1)%4;quad(o,a[i],a[j],b[j],b[i],col)}quad(o,b[0],b[1],b[2],b[3],col);quad(o,a[3],a[2],a[1],a[0],col)};
const text=(at,t,col='ink',pr=5,dx=0,dy=0,al='center',bold=0)=>G.lb.push({at,t,col,pr,dx,dy,al,bold});
const wallC=w=>{const L=Math.hypot(w.x2-w.x1,w.y2-w.y1)||1,c=(w.x2-w.x1)/L,q=(w.y2-w.y1)/L,b=w.b/2;return[[w.x1+q*b,w.y1-c*b],[w.x2+q*b,w.y2-c*b],[w.x2-q*b,w.y2+c*b],[w.x1-q*b,w.y1+c*b]].map(a=>a.map(v=>v/1e3))};
const ok=()=>!!(R&&R.err&&!R.err.length);
const lvl=()=>{const z=[p.geo.plinth/1e3];for(const f of p.floors)z.push(z.at(-1)+Math.max(0,f.h)/1e3);return z};
const nTop=()=>s.top>0&&s.top<p.floors.length?s.top:p.floors.length;
const env=()=>s.combo<=-2;
const combo=()=>{if(R.comb[s.combo])return s.combo;let b=0,m=-1;R.comboSum.forEach((c,i)=>{const v=c.t==='MRT'?Math.max(c.Fx,c.Fy):-1;if(v>m){m=v;b=i}});return b};
const D=()=>({d:s.dir[1],sg:s.dir[0]==='-'?-1:1});
const Fh=(c,d)=>R.lev.map((l,i)=>R.comboSum[combo()][d==='X'?'ax':'ay']*(R.th[d]*(c.G*l.G+c.Q*l.Q+c.S*l.S)+c.W*R.Wl[d][i])+R.gE(c)*R.soil.Es[d][i]);
const worst=w=>{let b=null;for(const k of w.cases)if(k.c.t==='MRT'){const q=k.rows.at(-1),v=s.combo===-3?-q.qmin:q.qmax;if(!b||v>b.v)b={...q,v,c:k.c,d:k.d,sg:k.sg||1}}return b};
const fw=()=>R.walls.filter(w=>w.f0===1);
const react=w=>{if(env())return worst(w);const{d,sg}=D(),k=w.cases[2*combo()+(d==='Y'?1:0)];return{...k.rows.at(-1),sg:sg*(k.sg||1)}};
function bend(z){                                                    // likimääräinen taipumamuoto: ulokkeen taipuma ja kiertymä kuormituskeskiön ympäri
 if(!s.def||!ok())return{f:q=>q,k:0};const{d,sg}=D(),u=R.disp[d];if(!(u.v>0))return{f:q=>q,k:0};
 const k=.07*R.H/u.v,rot=(d==='X'?-(R.cy-R.Y):R.cx-R.X)>=0?1:-1,t=sg*u.mid*k,r=sg*rot*u.fi*k;
 return{k,f:q=>{const x=Math.max(0,Math.min(1,q[2]/R.H)),h=x*x*(3-x)/2;return[q[0]+h*((d==='X'?t:0)-r*(q[1]-R.cy)),q[1]+h*((d==='Y'?t:0)+r*(q[0]-R.cx)),q[2]]}};
}
function build(){
 G=mk();const g=p.geo,x0=g.x0/1e3,y0=g.y0/1e3,x1=x0+g.bx/1e3,y1=y0+g.by/1e3,z=lvl(),n=nTop(),zt=z[n],full=n===p.floors.length,par=g.parapet/1e3,top=zt+(full?par:0),K=ok(),res=new Map(K?R.walls.map(w=>[w.id,w]):[]),B=bend(z),f=B.f;
 const box=[[x0,y0],[x1,y0],[x1,y1],[x0,y1]],ink=rgb(C('ink')),mut=rgb(C('mut')),edge=rgb(C('edge'),.75),gz=z[Math.min(n,p.soil.nb)];
 // maanpinta ruudukkona, ruutu 5 m
 const m=5,ga=Math.floor((x0-7)/m)*m,gb=Math.ceil((x1+7)/m)*m,gc=Math.floor((y0-7)/m)*m,gd=Math.ceil((y1+7)/m)*m,gr=rgb(C('grid'));
 for(let x=ga;x<=gb;x+=m)line([x,gc,gz],[x,gd,gz],gr,1);for(let y=gc;y<=gd;y+=m)line([ga,y,gz],[gb,y,gz],gr,1);
 // seinät kerroksittain
 const rows=w=>{const o=[];for(const c of w.cases)if(c.c.t==='MRT')c.rows.forEach((r,i)=>{const v=s.col==='uC'?r.uC:s.col==='uV'?r.uV:s.col==='K'?r.uK:Math.max(r.uC,r.uV);o[i]=Math.max(o[i]??0,v)});return o};
 for(const w of p.walls){const c=wallC(w),r=res.get(w.id),u=r&&s.col!=='no'?rows(r):null,on=w.id===sel,nf=p.floors.length,e0=on?ink:edge;
  if(!(Math.hypot(w.x2-w.x1,w.y2-w.y1)>0))continue;
  for(let i=-1;i<n;i++){const a=i<0?0:z[i],b=z[i+1];if(!(b>a)||(i<0?w.f0>1:i+1<w.f0||i+1>(w.f1||nf)))continue;const v=u?u[i<0?nf:i]:null,col=rgb(v==null?C('wall'):C('u')[BIN.findIndex(q=>v<=q[0])]??C('wall')),h=hex8(c,a,b,f),O=i<0?[]:w.op.filter(o=>o.f0<=i+1&&i+1<=(o.f1||nf));
   if(O.length){const l=Math.hypot(w.x2-w.x1,w.y2-w.y1),Q=(u1,u2)=>{const P=t=>t/l,m=(A,B,t)=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t];return[m(c[0],c[1],P(u1)),m(c[0],c[1],P(u2)),m(c[3],c[2],P(u2)),m(c[3],c[2],P(u1))]},put=(u1,u2,za,zb)=>{if(u2-u1>1&&zb-za>.01){const k=hex8(Q(u1,u2),za,zb,f);if(s.ghost&&!on){col[3]=.3;solid(G.g,k,col)}else solid(G.t,k,col)}};let x=0;for(const o of[...O].sort((A,B)=>A.x-B.x)){put(x,o.x,a,b);const za=Math.min(b,a+o.s/1e3),zb=Math.min(b,za+o.h/1e3);put(o.x,o.x+o.w,a,za);put(o.x,o.x+o.w,zb,b);const k=hex8(Q(o.x,o.x+o.w),za,zb,f);for(let q=0;q<4;q++){line(k[0][q],k[0][(q+1)%4],e0,1);line(k[1][q],k[1][(q+1)%4],e0,1);line(k[0][q],k[1][q],e0,1)}x=o.x+o.w}put(x,l,a,b)}
   else if(s.ghost&&!on){col[3]=.3;solid(G.g,h,col)}else solid(G.t,h,col);
   const e=on?ink:edge,wd=on?2.6:1;for(let k=0;k<4;k++){line(h[0][k],h[1][k],e,wd);line(h[1][k],h[1][(k+1)%4],e,on&&i<n-1?1:wd);if(i<0)line(h[0][k],h[0][(k+1)%4],e,wd)}}
  if(s.lab&&w.f0<=n)text(f([(w.x1+w.x2)/2e3,(w.y1+w.y2)/2e3,z[Math.min(n,w.f1||n)]]),w.name.replace(/^Seinä /,''),'ink',on?1:3,0,-9,'center',1)}
 // välipohjat ja ääriviiva
 const sc=rgb(C('slab'),light?.3:.26);G.slabs=[];
 for(let i=0;i<=n;i++){const h=hex8(box,z[i]-.2,z[i],f);if(s.slab&&i){const a=[];solid(a,h,sc);G.slabs.push(a)}for(let k=0;k<4;k++)line(h[1][k],h[1][(k+1)%4],mut,i===0||i===n?1.6:1)}
 const oh=hex8(box,z[0],zt,f),ph=hex8(box,zt,top,q=>{const a=f([q[0],q[1],zt]);return[a[0],a[1],q[2]]});
 for(let k=0;k<4;k++){if(!s.def)line(oh[0][k],oh[1][k],mut,1);if(full&&par>0){line(ph[0][k],ph[1][k],mut,1);line(ph[1][k],ph[1][(k+1)%4],mut,1.6)}}
 if(s.shell){const a=rgb(C('slab'),light?.16:.13);for(let i=0;i<n;i++){const h=hex8(box,z[i],z[i+1],f);for(let k=0;k<4;k++)quad(G.g,h[0][k],h[0][(k+1)%4],h[1][(k+1)%4],h[1][k],a)}if(full&&par>0)for(let k=0;k<4;k++)quad(G.g,ph[0][k],ph[0][(k+1)%4],ph[1][(k+1)%4],ph[1][k],a)}
 // mitat katsojan puolella
 const sx=Math.sin(cam.az)>=0,sy=Math.cos(cam.az)>=0;let lo=0;
 if(s.dim){const wd=K&&!env()&&s.wind&&R.comb[combo()].W>0?s.dir:'',oy=wd===(sy?'+Y':'-Y')?6.2:2.2,o=wd===(sx?'-X':'+X')?6.2:2.2,o2=wd===(sx?'+X':'-X')?6.2:2.2,yy=sy?y0-oy:y1+oy,xx=sx?x1+o:x0-o,a=rgb(C('acc')),yb=sy?y0:y1,xb=sx?x1:x0;
  const tick=(q,v)=>line(add(q,v,-.35),add(q,v,.35),a,2);
  const V=cam.o?(cam.el>1?'y':Math.abs(Math.sin(cam.az))>.5?'s':'e'):'';
  if(V!=='s'){line([x0,yy,gz],[x1,yy,gz],a,1.6);for(const x of[x0,x1]){tick([x,yy,gz],nrm([1,1,0]));line([x,yb,gz],[x,yy,gz],a,.8)}text([(x0+x1)/2,yy,gz],fmt(g.bx/1e3,2)+' m','acc',0,0,14,'center',1)}
  if(V!=='e'){line([xx,y0,gz],[xx,y1,gz],a,1.6);for(const y of[y0,y1]){tick([xx,y,gz],nrm([1,1,0]));line([xb,y,gz],[xx,y,gz],a,.8)}text([xx,(y0+y1)/2,gz],fmt(g.by/1e3,2)+' m','acc',0,0,14,'center',1)}
  // korkeusmitta siinä nurkassa, joka jää kuvassa reunimmaiseksi
  const lf=sx===sy,hx=sx?x0:x1,ox=sx?-1:1,hy=yb,q=[hx+ox*o2,hy],e=[hx+ox*(o2+2.4),hy],tv=[.25,0,.25];
  if(V!=='y'){line([...q,gz],[...q,top],a,1.6);z.slice(0,n+1).forEach((v,i)=>{tick([...q,v],tv);line([hx,hy,v],[...q,v],a,.8);text([...q,v],(i===n?(full?'Katto':p.floors[n]?.n||''):p.floors[i].n)+' '+(v>gz+.001?'+':v<gz-.001?'':'±')+fmt(v-gz,2),'mut',i===0||i===n?1:4,lf?-8:8,0,lf?'right':'left')});
  if(full&&par>0){tick([...q,top],tv);line([hx,hy,top],[...q,top],a,.8)}
  line([...e,gz],[...e,top],a,1.6);tick([...e,gz],tv);tick([...e,top],tv);text([...e,(gz+top)/2],'h = '+fmt(top-gz,2)+' m'+(full?'':' (osa)'),'acc',0,lf?-10:10,0,lf?'right':'left',1)}}
 const cen=s.cen&&K;if(cen){for(const[X,Y,t,c]of[[R.X,R.Y,'kiertokeskiö','acc'],[R.cx,R.cy,'kuorman keskiö','ink']]){const top1=top+(c==='ink'?3.5:1.5);const a=rgb(C(c));line([X,Y,0],[X,Y,top1],a,2.4);text([X,Y,top1],t,c,1,0,-8)}}
 G.k=B.k;G.up=top;G.out=0;
 if(K){const ci=combo(),c=R.comb[ci],{d,sg}=D(),X=d==='X',ma=X?[sg,0,0]:[0,sg,0],face=X?(sg>0?x0:x1):(sg>0?y0:y1),lee=X?(sg>0?x1:x0):(sg>0?y1:y0),c0=X?y0:x0,c1=X?y1:x1,at=(o,u,h)=>X?[o,u,h]:[u,o,h];
  if(s.wind&&c.W>0&&!env()){const Z=R.wz[d].zones,mx=Math.max(...Z.map(q=>q.w),1e-9),col=rgb(C('wind')),fa=rgb(C('wind'),.16),len=w=>1+3*w/mx,nn=Math.max(3,Math.round((c1-c0)/3.2));G.out=4;
   Z.forEach((q,zi)=>{const zw=R.soil.zg,a=q.a+zw,b=Math.min(q.y+zw,top);if(b-a<.05)return;const L=len(q.w),o=face-sg*(L+.15),e=face-sg*.15,nz=Math.max(1,Math.round((b-a)/3));
    for(let i=0;i<=nn;i++)for(let j=0;j<nz;j++){const u=c0+(c1-c0)*i/nn,h=a+(b-a)*(j+.5)/nz;arrow(at(o,u,h),at(e,u,h),col,1.8,.55)}
    quad(G.g,at(o,c0,a),at(o,c1,a),at(o,c1,b),at(o,c0,b),fa,0);for(const[u,v]of[[[c0,a],[c1,a]],[[c1,a],[c1,b]],[[c1,b],[c0,b]],[[c0,b],[c0,a]]])line(at(o,...u),at(o,...v),col,1);
    text(at(o,(c0+c1)/2,(a+b)/2),(zi===Z.length-1?'Tuuli '+s.dir.replace('-','−')+': ':'')+fmt(q.w*c.W,2)+' kN/m²','wind',0,0,0,'center',1)})}
  if(s.hor&&!env()){const F=Fh(c,d),mx=Math.max(...F,1e-9),col=rgb(C('hor')),m2=(c0+c1)/2;G.lee=4.5;F.forEach((v,i)=>{if(i>n||v<.5)return;const a=f(at(lee,m2,z[i])),b=add(a,ma,1+3.5*v/mx);arrow(a,b,col,4,.9);text(b,fmt(v)+' kN','hor',2,X?(0):0,-10,'center',1)})}
  if(s.vert&&!env()){const A=p.geo.area,col=rgb(C('vert')),q=R.lev.map((l,i)=>i?{v:c.G*p.floors[i-1].g+(c.Q*l.Q+c.S*l.S)/A}:{v:c.G*p.geo.gbase}),mx=Math.max(...q.map(k=>k.v),1e-9),nx=Math.max(2,Math.round(g.bx/5e3)),ny=Math.max(2,Math.round(g.by/5e3));
   q.forEach((k,i)=>{if(i>n||!(k.v>.005))return;const h=i===n&&full?2.6*k.v/mx:Math.min(2.6,(z[i+1]-z[i])*.75)*k.v/mx;for(let a=0;a<=nx;a++)for(let b=0;b<=ny;b++){if(i<n&&a%nx&&b%ny)continue;const t=f([x0+(x1-x0)*a/nx,y0+(y1-y0)*b/ny,z[i]]);arrow(add(t,[0,0,h]),t,col,1.6,.45)}
    text(f([sx?x1:x0,sy?y0:y1,z[i]+h*.6]),fmt(k.v,1)+' kN/m²','vert',i===n?1:3,sx===sy?8:-8,0,sx===sy?'left':'right',1)})}
  if(s.react){const q=fw().map(w=>[w,react(w)]),mx=Math.max(...q.flatMap(([,r])=>[Math.abs(r.qmax),Math.abs(r.qmin)]),1e-9),S=Math.min(6,Math.max(3,R.H*.22))/mx,vm=Math.max(...q.map(k=>k[1].V),1e-9);
   for(const[w,r]of q){const ps=rgb(C('re')),pl=rgb(C('pull')),P=u=>[w.x1+w.c*u,w.y1+w.s*u,0],q1=r.sg>0?r.qmin:r.qmax,q2=r.sg>0?r.qmax:r.qmin,qa=u=>q1+(q2-q1)*u/w.L,cut=q1*q2<0?[0,w.L*q1/(q1-q2),w.L]:[0,w.L];
    for(let i=1;i<cut.length;i++){const a=cut[i-1],b=cut[i],co=qa((a+b)/2)>=0?ps:pl,A=add(P(a),[0,0,-Math.abs(qa(a))*S]),Bq=add(P(b),[0,0,-Math.abs(qa(b))*S]),fc=[...co.slice(0,3),.28];quad(G.g,P(a),P(b),Bq,A,fc,0);line(A,Bq,co,1.8)}
    const k=Math.max(1,Math.round(w.L/1.3));for(let i=0;i<=k;i++){const u=w.L*i/k,v=qa(u),e=add(P(u),[0,0,-Math.abs(v)*S]);v>=0?arrow(e,P(u),ps,1.5,.45):arrow(P(u),e,pl,1.5,.45)}
    lo=Math.min(lo,-mx*S);const hv=r.V/vm;if(hv>.03){const m0=P(w.L/2),v=[-w.c*r.sg,-w.s*r.sg,0];arrow(add(m0,v,-(.6+1.8*hv)),add(m0,v,.6+1.8*hv),rgb(C('ink')),4,.8)}
    text(add(P(w.L/2),[0,0,-Math.abs(qa(w.L/2))*S]),env()?`${w.name}: ${fmt(s.combo===-3?r.qmin:r.qmax)} kN/m`:`${w.name}: N ${fmt(r.N)} · V ${fmt(r.V)} kN`,r.qmin<0?'pull':'re',w.id===sel?0:5-Math.min(2,r.N/3e3),0,12,'center',1)}}
 }
 const e=s.wind||s.hor?6:s.dim?5:1;const e2=s.wind||s.hor?4.5:s.dim?2.5:1;G.bb=[x0-e,y0-e2,lo-.5,x1+e,y1+e2,top+1];G.lo=lo;
}
// --- kamera
const basis=()=>{const a=cam.az,e=cam.el,r=[Math.cos(a),Math.sin(a),0],f=[-Math.cos(e)*Math.sin(a),Math.cos(e)*Math.cos(a),-Math.sin(e)];return{r,f,u:cross(r,f)}};
const SC=1/Math.tan(.24);
function matrix(){const{r,u,f}=basis(),asp=W/H,sc=asp<1?SC*asp:SC,N=Math.max(.3,cam.d-120),Fz=cam.d+300,tr=dot(r,cam.t),tu=dot(u,cam.t),tf=dot(f,cam.t)-cam.d,X=sc/asp,o=cam.o;
 const a=o?2*cam.d/(Fz-N):(Fz+N)/(Fz-N),b=o?-(Fz+N)/(Fz-N)*cam.d:-2*Fz*N/(Fz-N);
 return mat=[0,1,2].flatMap(i=>[r[i]*X,u[i]*sc,f[i]*a,o?0:f[i]]).concat([-tr*X,-tu*sc,-tf*a+b,o?cam.d:-tf])}
const proj=q=>{const m=mat,w=m[3]*q[0]+m[7]*q[1]+m[11]*q[2]+m[15];if(w<.1)return null;return[(m[0]*q[0]+m[4]*q[1]+m[8]*q[2]+m[12])/w,(m[1]*q[0]+m[5]*q[1]+m[9]*q[2]+m[13])/w,w]};
function fit(){const b=G.bb;cam.t=[(b[0]+b[3])/2,(b[1]+b[4])/2,(b[2]+b[5])/2];cam.d=80;
 for(let i=0;i<8;i++){matrix();let a=[9,9,-9,-9];for(let k=0;k<8;k++){const q=proj([b[k&1?3:0],b[k&2?4:1],b[k&4?5:2]]);if(q)a=[Math.min(a[0],q[0]),Math.min(a[1],q[1]),Math.max(a[2],q[0]),Math.max(a[3],q[1])];else cam.d*=1.5}
  // reunoille tilaa teksteille ja painikkeille (px)
  const left=Math.sin(cam.az)>=0===Math.cos(cam.az)>=0,lab=s.dim&&cam.el<1.5?(W<560?66:80):10,pl=left?lab:12,pr=left?12:lab,pt=22,pb=52,{r,u}=basis(),q=Math.max((a[2]-a[0])/2/((W-pl-pr)/W),(a[3]-a[1])/2/((H-pt-pb)/H)),k=cam.d/(W/H<1?SC*W/H:SC);
  cam.t=add(add(cam.t,r,((a[0]+a[2])/2-q*(pl-pr)/W)*k*W/H),u,((a[1]+a[3])/2-q*(pb-pt)/H)*k);cam.d=Math.max(5,Math.min(900,cam.d*q))}}
function size(w,h,r){W=w;H=h;for(const c of[cv,ov]){c.width=Math.round(w*r);c.height=Math.round(h*r)}gl.viewport(0,0,cv.width,cv.height);size.r=r}
function draw(){
 const k=[Math.sin(cam.az)>=0,Math.cos(cam.az)>=0]+'';if(!G||key!==k){key=k;build()}
 matrix();const r=size.r,bg=rgb(C('bg'));gl.clearColor(...bg);gl.depthMask(true);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
 const go=(pr,data,n,st)=>{if(!data.length)return;gl.useProgram(pr.q);gl.uniformMatrix4fv(pr.M,false,mat);if(pr.S)gl.uniform2f(pr.S,W/2,H/2);gl.bindBuffer(gl.ARRAY_BUFFER,P.b);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STREAM_DRAW);let o=0;for(let i=0;i<4;i++)i<n.length?gl.enableVertexAttribArray(i):gl.disableVertexAttribArray(i);n.forEach((c,i)=>{gl.vertexAttribPointer(i,c,gl.FLOAT,false,st*4,o*4);o+=c});gl.drawArrays(gl.TRIANGLES,0,data.length/st)};
 const T=d=>go(P.t,d,[3,3,4],10);gl.disable(gl.BLEND);gl.enable(gl.POLYGON_OFFSET_FILL);gl.polygonOffset(1,1);T(G.t);gl.disable(gl.POLYGON_OFFSET_FILL);gl.enable(gl.BLEND);go(P.l,G.l,[3,3,3,4],13);
 gl.depthMask(false);T((cam.el>=0?G.slabs:[...G.slabs].reverse()).flat());T(G.g);gl.depthMask(true);
 // tekstit: tärkeimmät ensin, päällekkäiset jätetään pois
 cx.setTransform(r,0,0,r,0,0);cx.clearRect(0,0,W,H);cx.textBaseline='middle';cx.lineJoin='round';const used=[],fs=W<560?11.5:12.5;let hid=0;
 for(const l of G.lb.map(l=>({...l,q:proj(l.at)})).filter(l=>l.q).sort((a,b)=>a.pr-b.pr||a.q[2]-b.q[2])){const x=(l.q[0]+1)*W/2+l.dx,y=(1-l.q[1])*H/2+l.dy;cx.font=`${l.bold?600:400} ${fs}px "IBM Plex Sans",system-ui,sans-serif`;const w=cx.measureText(l.t).width,a=l.al==='center'?x-w/2:l.al==='right'?x-w:x,b=[a-3,y-fs*.62,a+w+3,y+fs*.62];
  if(b[2]<0||b[0]>W||b[3]<0||b[1]>H)continue;if(used.some(u=>b[0]<u[2]&&b[2]>u[0]&&b[1]<u[3]&&b[3]>u[1])){hid++;continue}used.push(b);cx.textAlign='left';cx.strokeStyle=C('bg');cx.lineWidth=4;cx.globalAlpha=.85;cx.strokeText(l.t,a,y);cx.globalAlpha=1;cx.fillStyle=C(l.col);cx.fillText(l.t,a,y)}
 return hid;
}
const shown=()=>tab==='malli'&&cv.clientWidth>0;
const req=()=>{if(!raf&&gl)raf=requestAnimationFrame(()=>{raf=0;if(!shown())return;const r=Math.min(3,devicePixelRatio||1),w=ov.clientWidth,h=ov.clientHeight;if(w!==W||h!==H||size.r!==r||cv.width!==Math.round(w*r)){size(w,h,r);if(!fitted)G=null}
 if(!fitted){key=[Math.sin(cam.az)>=0,Math.cos(cam.az)>=0]+'';build();fit();fitted='1'}$('m3h').hidden=!draw()})};
// --- paneeli
const BT=[['slab','Välipohjat'],['dim','Mitat'],['lab','Seinien nimet'],['ghost','Läpikuultavat seinät'],['shell','Ulkokuori'],['cen','Kiertokeskiö'],['def','Siirtymä']],LT=[['wind','Tuulenpaine'],['hor','Vaakavoimat tasoilla'],['vert','Pystykuormat'],['react','Tukireaktiot']];
const LD=['wind','hor','vert'],DN={'+X':'→ +X','-X':'← −X','+Y':'↑ +Y','-Y':'↓ −Y'};
function panel(){
 const K=ok(),sx=$('m3t')?.querySelector('.scroll')?.scrollLeft||0,b=([k,n])=>`<button data-m3="${k}" aria-pressed="${!!s[k]&&!(env()&&LD.includes(k))}"${!K&&(k==='def'||k==='cen'||LT.some(q=>q[0]===k))?' disabled':''}>${n}</button>`;
 $('m3a').innerHTML=BT.map(b).join('');$('m3b').innerHTML=LT.map(b).join('');
 const nf=p.floors.length,op=(a,v)=>a.map(([x,n])=>`<option value="${esc(x)}"${String(x)===String(v)?' selected':''}>${esc(n)}</option>`).join('');
 $('m3d').innerHTML=K?`<span class="row" role="group" aria-label="Tuulen suunta"><span class="mut">Tuulen suunta</span>${Object.entries(DN).map(([k,n])=>`<button data-m3d="${k}" aria-pressed="${!env()&&s.dir===k}">${n}</button>`).join('')}</span><label class="row"><span class="mut">Yhdistelmä</span><select data-m3s="combo">${op([...R.comb.map((c,i)=>[i,c.t+': '+c.n]),[-2,'Määräävin: suurin viivakuorma'],[-3,'Määräävin: pienin viivakuorma tai veto']],env()?s.combo:combo())}</select></label>`:'';
 $('m3s').innerHTML=(K?`<label>Seinien väri<select data-m3s="col">${op([['max','Puristus tai leikkaus'],['uC','Puristus'],['uV','Leikkaus'],['K','Kaatuminen'],['no','Yksi väri']],s.col)}</select></label>`:'')+(nf>1?`<label>Näytä kerrokset<select data-m3s="top">${op(p.floors.map((f,i)=>[i===nf-1?0:i+1,i===nf-1?'Kaikki':i?'1–'+(i+1):'1']),nTop()===nf?0:s.top)}</select></label>`:'');
 const sw=(k,t)=>`<span><i style="background:${PAL.d[k]}"></i>${t}</span>`,c=K?R.comb[combo()]:null,anyL=K&&LT.some(q=>s[q[0]]);
 $('m3l').innerHTML=(K&&s.col!=='no'?BIN.map((q,i)=>`<span><i style="background:${PAL.d.u[i]}"></i>${q[1]}</span>`).join(''):'')+(K?(s.wind&&!env()?sw('wind','tuulenpaine'):'')+(s.hor&&!env()?sw('hor','tuuli ja vinous tasoittain'):'')+(s.vert&&!env()?sw('vert','pystykuorma'):'')+(s.react?sw('re','puristus')+sw('pull','veto')+`<span><i style="background:${PAL.d.ink}"></i>vaakareaktio V</span>`:''):'');
 const B=bend(lvl()),nt=[];if(K&&s.react&&env())nt.push(`Jokaisella seinällä näkyy se murtorajatilan yhdistelmä ja tuulen suunta, joka antaa ${s.combo===-3?'pienimmän':'suurimman'} viivakuorman. Tuuli voi kääntyä, joten ${s.combo===-3?'pienin':'suurin'} arvo voi osua seinän kumpaan päähän tahansa. Kuormat näkyvät, kun valitset yhden yhdistelmän tai tuulen suunnan.`);else if(anyL)nt.push('Kuormat ja reaktiot ovat valitun yhdistelmän laskenta-arvoja.');if(K&&!env()&&s.wind&&!(c.W>0))nt.push('Valitussa yhdistelmässä ei ole tuulta.');if(K&&!env()&&s.wind&&c.W>0&&p.wind.mode==='n'){const d=D().d,Z=R.wz[d].zones,b=(d==='X'?p.geo.by:p.geo.bx)/1e3;nt.push(Z.length>1?'Tuulenpaine pienenee alaspäin vyöhykkeittäin.':`Tuulenpaine on sama koko korkeudella, koska korkeus ${fmt(R.hb,2)} m ${R.hb<=b?`on enintään tuulta vastaan olevan sivun leveys ${fmt(b,2)} m (SFS-EN 1991-1-4, 7.2.2)`:'on enintään 15 m (RIL 201-1, kaava 5.3)'}.`)}if(K&&!env()&&s.react)nt.push('Jokaiselle seinälle on valittu epäedullisin tuulen paikka, joten reaktiot eivät vaikuta täsmälleen samaan aikaan.');
 if(B.k)nt.push(`Siirtymä on suurennettu ${fmt(B.k)}-kertaiseksi. Huipun suurin siirtymä ${D().d}-suunnassa on ${fmt(R.disp[D().d].v*1e3,1)} mm (KRT). Muoto on likimääräinen.`);if(!K)nt.push('Kuormat ja reaktiot tulevat näkyviin, kun lähtötiedot on korjattu.');
 $('m3n').textContent=nt.join(' ');
 const g=p.geo,z=lvl(),hh=z.at(-1)-z[Math.min(nf-1,p.soil.nb)]+g.parapet/1e3,vol=p.walls.reduce((a,w)=>{const l=Math.hypot(w.x2-w.x1,w.y2-w.y1)/1e3,f1=Math.min(nf,w.f1||nf);let A=Math.max(0,l*(z[f1]-(w.f0>1?z[w.f0-1]:0)));for(const o of w.op)A-=o.w*o.h/1e6*Math.max(0,Math.min(f1,o.f1||nf)-Math.max(w.f0,o.f0)+1);return a+A*w.b/1e3*(w.op.length?1:w.ehja/100)},0),row=(a,b)=>`<tr>${td(a,b)}</tr>`;
 let h=`<div><h2>Rakennuksen mitat</h2>${tbl(['',''],[row('Leveys X × syvyys Y',`${fmt(g.bx/1e3,2)} × ${fmt(g.by/1e3,2)} m`),row('Korkeus maanpinnasta räystään yläreunaan',fmt(hh,2)+' m'),row('Korkeus anturan yläpinnasta kattotasoon',fmt(z.at(-1),2)+' m'),row('Kerroksia',nf),row('Kerrosala',fmt(g.area)+' m²'),row('Kerrosala yhteensä',fmt(g.area*nf)+' m²'),row('Korkeus / kapeampi sivu',fmt(hh/(Math.min(g.bx,g.by)/1e3),2)),row('Jäykistävien seinien betoni',fmt(vol)+' m³')])}</div>`;
 if(K){const{d}=D(),cs=R.comboSum[combo()],w=R.walls.find(w=>w.id===sel),sN=fw().reduce((a,w)=>a+react(w).N,0);
  if(w&&w.f0>1)h+=`<div><h2>${esc(sn(w))}</h2><p>Seinä alkaa kerroksesta ${esc(p.floors[w.f0-1].n)}, joten sillä ei ole omaa tukireaktiota perustuksella.</p></div>`;
  if(w&&w.f0===1){const r=react(w),T=w.cases.map((k,i)=>({...k.rows.at(-1),c:k.c,d:k.d,i})),U=T.filter(q=>q.c.t==='MRT'),hi=Math.max(...U.map(q=>q.qmax)),low=Math.min(...U.map(q=>q.qmin)),cur=env()?T.findIndex(q=>q.c===r.c&&q.d===r.d):2*combo()+(d==='Y'?1:0),B=(v,o)=>o?`<b>${fmt(v)}</b>`:fmt(v);
   h+=`<div><h2>${esc(sn(w))}: tukireaktiot</h2><p class="mut" style="margin-top:4px">${env()?`Määräävin: ${esc(r.c.n)}, tuuli ${r.d}-suunnassa`:`${esc(c.t)}: ${esc(c.n)}, tuuli ${s.dir.replace('-','−')}`}. Valitse toinen seinä napauttamalla mallia.</p>${tbl(['',''],[row('N',fmt(r.N)+' kN'),row('V seinän suunnassa',fmt(r.V)+' kN'),row('M seinän suunnassa',fmt(r.M)+' kNm'),row('Viivakuorma q<sub>max</sub>',fmt(r.qmax)+' kN/m'),row('Viivakuorma q<sub>min</sub>',(r.qmin<0?'<span class="bad">':'<span>')+fmt(r.qmin)+' kN/m'+(r.qmin<0?' veto':'')+'</span>'),row('Vetoresultantti T',fmt(r.T)+' kN')])}</div>
   <div id="m3t"><h3>Seinän ${esc(w.name.replace(/^Seinä /,''))} reaktiot eri yhdistelmillä</h3><p class="mut">Napauta riviä, niin se tulee malliin. Murtorajatilan suurin ja pienin viivakuorma on lihavoitu.</p>${tbl(['Yhdistelmä','Tuuli','N kN','V kN','M kNm','q<sub>max</sub> kN/m','q<sub>min</sub> kN/m'],T.map(q=>`<tr data-m3r="${q.i}" class="${q.i===cur?'on':''}">${td(`<button class="lk" aria-label="Näytä mallissa: ${esc(q.c.n)}, tuuli ${q.d}">${esc(q.c.t)}: ${esc(q.c.n)}</button>`,q.c.W>0?q.d:q.d+' (vinous)',fmt(q.N),fmt(q.V),fmt(q.M),B(q.qmax,q.c.t==='MRT'&&q.qmax===hi),B(q.qmin,q.c.t==='MRT'&&q.qmin===low))}</tr>`))}<p style="margin-top:8px"><a href="#voimasuureet">Seinän voimasuureet</a></p></div>`}
  if(!env())h+=`<div><h2>Kuormat yhteensä</h2>${tbl(['',''],[row('Vaakavoima '+d+', tuuli ja vinous',fmt(d==='X'?cs.Fx:cs.Fy)+' kN'),row('Rungon pystykuorma',fmt(cs.N)+' kN'),row('Seinien reaktiot N yhteensä',fmt(sN)+' kN')])}<p style="margin:8px 0 4px"><a href="#perustukset">Kaikki perustuskuormat</a></p><p class="mut">${sN>cs.N?`Seinien reaktiot ovat ${fmt((sN/cs.N-1)*100)} % suuremmat kuin rungon pystykuorma. Tarkista kuormitusleveydet.`:`Seinille menee ${fmt(sN/cs.N*100)} % pystykuormasta. Loppu jää pilareille ja muille kantaville rakenteille tai puuttuu kuormitusleveyksistä.`}</p></div>`}
 $('m3i').innerHTML=h;const q=$('m3t')?.querySelector('.scroll');if(q)q.scrollLeft=sx;
}
const save=()=>{try{localStorage.setItem('jaykistys-3d',JSON.stringify(s))}catch{}};
const upd=()=>{if(tab!=='malli')return;panel();G=null;key='';req()};
const view=(az,el,o)=>{cam.az=az;cam.el=el;cam.o=o;G=null;key='';fitted='';req()};
const zoom=k=>{cam.d=Math.max(4,Math.min(900,cam.d*k));req()};
const pan=(dx,dy)=>{const{r,u}=basis(),k=cam.d/(W/H<1?SC*W/H:SC)/H*2;cam.t=add(add(cam.t,r,-dx*k),u,dy*k);req()};
function hit(x,y){                                                    // säde seinien suorakulmioihin
 const{r,u,f}=basis(),a=(2*x/W-1)*W/H/(W/H<1?SC*W/H:SC),b=(1-2*y/H)/(W/H<1?SC*W/H:SC),e0=add(cam.t,f,-cam.d),o=cam.o?add(add(add(e0,r,a*cam.d),u,b*cam.d),f,-200):e0,d=cam.o?f:nrm(add(add(f,r,a),u,b));let best=null,bt=1e9;const zl=lvl(),nt=nTop();
 for(const w of p.walls){const L=Math.hypot(w.x2-w.x1,w.y2-w.y1)/1e3;if(!L)continue;const c=(w.x2-w.x1)/1e3/L,q=(w.y2-w.y1)/1e3/L,za=w.f0>1?zl[Math.min(nt,w.f0-1)]:0,zb=zl[Math.min(nt,w.f1||nt)],m=[(w.x1+w.x2)/2e3,(w.y1+w.y2)/2e3,(za+zb)/2],v=sub(o,m),O=[v[0]*c+v[1]*q,-v[0]*q+v[1]*c,v[2]],V=[d[0]*c+d[1]*q,-d[0]*q+d[1]*c,d[2]],h=[L/2,Math.max(w.b/2e3,.15),(zb-za)/2];if(!(zb>za))continue;let t0=-1e9,t1=1e9;
  for(let i=0;i<3;i++){if(Math.abs(V[i])<1e-9){if(Math.abs(O[i])>h[i])t0=1e9;continue}const k=[(-h[i]-O[i])/V[i],(h[i]-O[i])/V[i]].sort((a,b)=>a-b);t0=Math.max(t0,k[0]);t1=Math.min(t1,k[1])}
  if(t0<=t1&&t1>0&&t0<bt){bt=t0;best=w}}return best}
if(!gl){$('m3w').innerHTML='<p class="msg warn">Selain ei tue 3D-piirtoa (WebGL). Mitat ja kuormat näkyvät silti taulukoissa.</p>'}else{
 init();cv.addEventListener('webglcontextlost',e=>e.preventDefault());cv.addEventListener('webglcontextrestored',()=>{init();req()});
 ov.addEventListener('pointerdown',e=>{ov.setPointerCapture(e.pointerId);ptr.set(e.pointerId,[e.clientX,e.clientY]);if(ptr.size===1)moved=0;else moved=99});
 ov.addEventListener('pointermove',e=>{const q=ptr.get(e.pointerId);if(!q)return;const dx=e.clientX-q[0],dy=e.clientY-q[1],two=[...ptr.entries()].find(k=>k[0]!==e.pointerId);moved+=Math.hypot(dx,dy);ptr.set(e.pointerId,[e.clientX,e.clientY]);
  if(two){const o=two[1];zoom(Math.hypot(q[0]-o[0],q[1]-o[1])/Math.max(10,Math.hypot(e.clientX-o[0],e.clientY-o[1])));pan(dx/2,dy/2)}
  else if(e.shiftKey||e.buttons&6)pan(dx,dy);else if(moved>4){cam.o=0;cam.az-=dx*.008;cam.el=Math.max(-1.2,Math.min(1.57,cam.el+dy*.008));req()}});
 const up=e=>{if(!ptr.delete(e.pointerId))return;if(e.type==='pointerup'&&moved<=4&&!ptr.size&&!(e.button>0)){const b=ov.getBoundingClientRect(),w=hit(e.clientX-b.left,e.clientY-b.top);if(w&&w.id!==sel)pick(w.id)}};
 ov.addEventListener('pointerup',up);ov.addEventListener('pointercancel',up);ov.addEventListener('contextmenu',e=>e.preventDefault());
 ov.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(Math.max(-120,Math.min(120,e.deltaY*(e.deltaMode?30:1)))*.0015))},{passive:false});
 ov.addEventListener('keydown',e=>{const k={ArrowLeft:[.1,0],ArrowRight:[-.1,0],ArrowUp:[0,.08],ArrowDown:[0,-.08]}[e.key];if(k){cam.o=0;cam.az+=k[0];cam.el=Math.max(-1.2,Math.min(1.57,cam.el+k[1]));req()}else if(e.key==='+')zoom(.85);else if(e.key==='-')zoom(1.18);else return;e.preventDefault()});
 new ResizeObserver(req).observe(ov);document.fonts?.ready.then(req);
 $('m3full').hidden=!document.fullscreenEnabled;
}
// kuva vaalealla pohjalla raporttiin ja tulosteeseen
function shot(w,h){const c0={...cam,t:[...cam.t]},o=[W,H,size.r||1];light=true;G=null;key='';size(w,h,2);if(!fitted){build();fit()}draw();const c=document.createElement('canvas');c.width=cv.width;c.height=cv.height;const x=c.getContext('2d');x.drawImage(cv,0,0);x.drawImage(ov,0,0);light=false;cam=c0;G=null;key='';size(...o);req();return c}
// kamera tuulen puolelle, jotta kuormitettu julkisivu näkyy
const face=()=>{const a={'+X':-.95,'-X':.95,'+Y':.5,'-Y':Math.PI-.5}[s.dir];view(a,.42,0)};
$('malli').addEventListener('click',e=>{const tr=e.target.closest('[data-m3r]');if(tr){const i=+tr.dataset.m3r;s.combo=i>>1;const d=i%2?'Y':'X',was=s.dir;if(s.dir[1]!==d)s.dir='+'+d;s.react=1;save();panel();if(was!==s.dir)face();else{G=null;fitted='';req()}document.querySelector(`[data-m3r="${i}"] button`)?.focus({preventScroll:true});return}
 const t=e.target.closest('button');if(!t)return;
 if(t.dataset.m3d){s.dir=t.dataset.m3d;if(env())s.combo=-1;if(R.comb[combo()].W<=0)s.combo=-1;if(!LT.some(q=>s[q[0]]))s.wind=1;save();panel();face();document.querySelector(`[data-m3d="${s.dir}"]`)?.focus({preventScroll:true});return}const k=t.dataset.m3,v=t.dataset.v3;
 if(k){if(env()&&LD.includes(k)){s.combo=-1;s[k]=1}else s[k]=s[k]?0:1;save();panel();G=null;if(k==='react'||k==='dim'||k==='wind'||k==='hor')fitted='';req();document.querySelector(`[data-m3="${k}"]`)?.focus({preventScroll:true});return}
 if(v)return view(...{v:[.62,.42,0],e:[0,0,1],s:[Math.PI/2,0,1],a:[.62,-.38,0],y:[0,Math.PI/2,1]}[v]);
 if(t.id==='m3in')zoom(.8);if(t.id==='m3out')zoom(1.25);
 if(t.id==='m3full'){document.fullscreenElement?document.exitFullscreen():$('m3card').requestFullscreen().catch(()=>say('Koko näytön tila ei ole käytettävissä.'))}
 if(t.id==='m3png'&&gl)shot(Math.max(900,W),Math.max(900,W)*Math.min(1.3,H/W)).toBlob(b=>give(fname()+'_3D.png',b,'image/png'))});
$('malli').addEventListener('change',e=>{const k=e.target.dataset.m3s;if(!k)return;s[k]=k==='combo'||k==='top'?+e.target.value:e.target.value;if(k==='combo'&&env()){s.react=1;fitted=''}save();panel();G=null;if(k==='top')fitted='';req();document.querySelector(`[data-m3s="${k}"]`)?.focus({preventScroll:true})});
addEventListener('beforeprint',()=>{panel();if(gl)try{$('m3p').src=shot(1000,720).toDataURL('image/png')}catch{}});
return{upd,refit:()=>{fitted=''},kuva:(w,h)=>{if(!gl)return'';const o={...s},f=fitted;Object.assign(s,{wind:0,hor:0,vert:0,react:0,def:0,cen:0,top:0,dim:1,lab:1,slab:1,ghost:0,shell:0});fitted='';const c0={...cam};Object.assign(cam,{az:.62,el:.42,o:0});let u='';try{u=shot(w,h).toDataURL('image/png')}catch{}Object.assign(s,o);Object.assign(cam,c0);fitted=f;return u}};
})();
