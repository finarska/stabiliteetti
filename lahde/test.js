const fs=require('fs');const L=new Function(fs.readFileSync('kehys.js','utf8')+fs.readFileSync(process.argv[2]||'engine.js','utf8')+fs.readFileSync('mitoitus.js','utf8')+';Laskenta.M=Mitoitus;return Laskenta')();
const P=()=>(q=>{q.wind.mode='k';q.snow.mode='k';return q})(JSON.parse(fs.readFileSync('sample.json')));let bad=0;
const eq=(n,a,b,t=1e-3)=>{const ok=Math.abs(a-b)<=t*Math.max(1,Math.abs(b));if(!ok)bad++;console.log(ok?'ok ':'BAD',n,+a.toFixed(4),+b.toFixed(4))};
let r=L.calc(P());if(r.err.length)console.log(r.err);
// Excel
eq('Ecm',r.bet.Ecm,32.8366);eq('KK x',r.X,11.36435);eq('KK y',r.Y,15.077618);
eq('kxx N/mm',r.kxx/1e0/1e0/1,587196);eq('kyy',r.kyy,1274650);
eq('J (Q171+R171)',r.J,(9.88101e13+5.14741e13)/1e6);
eq('osuus S1 ilman kiertymää',r.walls[0].dY,.165713);eq('Gk seinä14 kN',r.walls[13].lG[9]*6.3,3430.3);
eq('Gk seinä1',r.walls[0].lG[9]*16.8,4061.57);eq('Qk+Sk seinä1',(r.walls[0].lQ[9]+r.walls[0].lS[9])*16.8,366.912);
eq('seinä14 0,9G',r.walls[13].cases[0].rows[9].N,3087.27);
// Excel total G = 58239.44, sis. sokkelin 7*455=3185
eq('ΣGk',r.sum.G,58239.44-3185);eq('ΣQk',r.sum.Q+r.sum.S,8281);
eq('tuuli y',r.Wk.Y,15.85*28);eq('tuuli x',r.Wk.X,29.56*28);
// Tasapaino: seinävoimien summa ja momentti kuormituspisteen suhteen, epäkeskisin tapaus myös
for(const [d,fx,fy] of [['X',1,0],['Y',0,1]]){let a=0,b=0,m=0;r.walls.forEach((w,i)=>{const s=r.sh[d][i];a+=s*w.c;b+=s*w.s;m+=s*((w.x-r.cx)*w.s-(w.y-r.cy)*w.c)});eq(d+' ΣFx',a,fx,1e-9);eq(d+' ΣFy',b,fy,1e-9);eq(d+' ΣM',m,0,1e-9)}
// momentti = ΣF z ; N,M -> tukireaktion resultantit
{const c=r.walls[8].cases[0],b=c.rows[9],w=r.walls[8];eq('q-resultantti N',(b.qmax+b.qmin)/2*w.L,b.N);eq('q-resultantti M',(b.qmax-b.qmin)/2*w.L**2/6,b.M);
 const cs=r.walls[8].sX;const F=r.comboSum[0].Fx*Math.abs(cs);eq('V=osuus*F',b.V,F)}
// symmetrinen, käsin laskettava: 4 seinää, suljettu kaava siirtymälle
{const p=P();p.geo={bx:10000,by:10000,x0:0,y0:0,plinth:0,parapet:0,area:100,gbase:0,ecc:0};p.floors=[{n:'1',h:10000,g:0,q:0,t:'Q'}];p.types.forEach(t=>t.g=0);
 const q=(id,x1,y1,x2,y2)=>({id,name:''+id,x1,y1,x2,y2,b:200,trib:0,type:'VS1',ehja:100,k:1,joint:0});
 p.walls=[q(1,2000,0,8000,0),q(2,2000,10000,8000,10000),q(3,0,2000,0,8000),q(4,10000,2000,10000,8000)];
 const s=L.calc(p);eq('sym osuus',s.walls[0].sX,.5);eq('sym poikittain',s.walls[2].sX,0);eq('V',s.walls[0].cases[0].rows[1].V,.5*1.5*10*10);
 const F=50/2,E=s.bet.Ecm*1e6,I=.2*216/12;eq('siirtymä',s.disp.X.v*1e3,(F*1000/(3*E*I)+F*10*1.2*2.4/(E*1.2))*1e3,1e-6);
 p.geo.ecc=10;const t=L.calc(p);eq('väännön lisä',Math.max(...t.walls[0].cases[0].rows.map(x=>x.V))/150,.5+ 1*5/(4*25)/1,1e-6);
 // 45° vino seinä: tasapaino
 p.walls.push(q(5,1000,1000,5000,5000));const v=L.calc(p);for(const [d,fx,fy] of [['X',1,0],['Y',0,1]]){let a=0,b=0,m=0;v.walls.forEach((w,i)=>{const s=v.sh[d][i];a+=s*w.c;b+=s*w.s;m+=s*((w.x-v.cx)*w.s-(w.y-v.cy)*w.c)});eq('vino '+d,a+b,1,1e-9);eq('vino M',m,0,1e-9)}
 p.walls=p.walls.slice(0,2).concat(q(6,2000,5000,8000,5000));console.log('epästabiili:',L.calc(p).err)}
// vääntö Excelin omilla ääri­mitoilla
{const p=P();p.geo.bx=29560;p.geo.by=15850;p.geo.x0=p.geo.y0=0;const s=L.calc(p);eq('ex',s.cx-s.X,3.41565);eq('ey',s.cy-s.Y,-7.15262);console.log(s.warn);
 console.log('seinä 9/19 X-osuus oikea vs suora, vääräLla ääriviivalla',s.walls[8].sX,s.walls[18].sX,s.walls[8].dX)}
console.log(r.warn);console.log('sec',r.sec,'FV',r.FV,'disp',r.disp);console.log(r.comboSum);
console.log(r.walls.map(w=>[w.name,w.sX.toFixed(3),w.sY.toFixed(3),'V',w.gov.V.v.toFixed(0),'M',w.gov.M.v.toFixed(0),'qmax',w.gov.qmax.v.toFixed(0),'qmin',(-w.gov.qmin.v).toFixed(0),'uV',w.gov.uV.v.toFixed(2),'uC',w.gov.uC.v.toFixed(2),'T',w.gov.T.v.toFixed(0),'tap',w.gov.tap.v.toFixed(0),'K',w.gov.K.v.toFixed(2)].join(' ')).join('\n'));
console.log('VIRHEITÄ',bad)
{const p=P();p.wind.x=5;const s=L.calc(p),w=s.walls[8],b=w.cases[0].rows[9];console.log('veto',b.qmin,b.T);const z0=b.x0,Cc=b.qmax*(w.L-z0)/2;eq('veto: C−T=N',Cc-b.T,b.N,1e-9);eq('veto: momentti',Cc*(w.L/2-(w.L-z0)/3)+b.T*(w.L/2-z0/3),b.M,1e-9);
 p.walls.forEach(w=>w.k=.01);const t=L.calc(p);console.log('2.kl',t.sec.X.u,t.comboSum?.[0].ax,t.err)}
{ // standardin kuva 4.2 / taulukot: ce(10 m) II=2,35 III=1,71 IV=1,18(zmin)
 const qb=.5*1.25*21*21/1e3;eq('ce II 10m',L.qp('II',21,10)/qb,2.35,6e-3);eq('ce III 10m',L.qp('III',21,10)/qb,1.71,6e-3);eq('ce IV 10m',L.qp('IV',21,10)/qb,1.18,1e-2);eq('ce I 10m',L.qp('I',21,10)/qb,2.77,3e-2);
 const w={mode:'n',tc:'III',vb:21,cscd:1};let t=L.tuuli(w,'X',28,29.56,15.85);eq('h<=b yksi vyöhyke',t.zones.length,1);
 t=L.tuuli(w,'Y',28,15.85,29.56);eq('b<h<2b kaksi',t.zones.length,2);eq('raja b',t.zones[0].y,15.85);
 t=L.tuuli(w,'Y',40,12,12);eq('h>2b väli',t.zones[t.zones.length-1].a,28);eq('jatkuva',t.zones.every((z,i,a)=>!i||z.a===a[i-1].y)?1:0,1);eq('cor h/d=3.33',t.cor,.85+.15*(40/12-1)/4,1e-9);
 const p=JSON.parse(fs.readFileSync('sample.json'));const s=L.calc(p);for(const [d,b] of [['X',29.56],['Y',15.85]])eq('W '+d+' = Σ vyöhykkeet',s.Wk[d],s.wz[d].zones.reduce((a,z)=>a+z.w*(z.y-z.a)*b,0),1e-9);
 eq('lumi 0,8*2,75',s.sn.s,2.2);eq('lumi kerroksessa',s.walls[0].lS[0],2.2*1.2);eq('μ 45°',L.lumi({sk:2,ce:1,slope:45,este:0},10,20).s,.8);eq('iso katto',L.lumi({sk:2,ce:.8,slope:0,este:0},75,150).ce,1.2);
 for(const tc of ['0','I','II','III','IV']){p.wind.tc=tc;const q=L.calc(p);console.log(tc,'Wx',q.Wk.X.toFixed(0),'Wy',q.Wk.Y.toFixed(0),q.wz.X.zones.map(z=>z.w.toFixed(2)),q.wz.Y.zones.map(z=>z.w.toFixed(2)),'V9',q.walls[8].gov.V.v.toFixed(0))}}

{ // RIL 201-1: taulukko 4.2S ja esimerkit 9.2S, 9.4S
 const tab={0:[1.09,1.24,1.40],I:[.76,.88,1.01],II:[.65,.77,.91],III:[.47,.60,.74],IV:[.32,.45,.60]};for(const k in tab)[10,20,40].forEach((z,i)=>eq('4.2S '+k+' '+z,L.qp(k,21,z),tab[k][i],.011));
 const w=(o)=>({mode:'n',tc:'II',vb:21,cscd:1,meth:'max',...o});let t=L.tuuli(w({cscd:.88}),'X',12,30,15);eq('9.2S cf',t.cf,1.37);eq('9.2S Fw 295',t.Ff,295,.015);eq('9.2S paineet 223',t.Fp,223,.015);eq('9.2S suurempi valitaan',t.F,t.Ff);
 t=L.tuuli(w({cscd:.92}),'Y',12,15,30);eq('9.2S cf2',t.cf,1.014);eq('9.2S Fw 114',t.Ff,114,.015);eq('9.2S paineet 101',t.Fp,101,.015);
 t=L.tuuli(w({tc:'III',meth:'cf'}),'X',60,25,15);eq('9.4S λ',t.lam,3.36);eq('9.4S cf',t.cf,1.52,5e-3);eq('9.4S Fw 1490',t.F,1490,.015);eq('9.4S Mw 50700',t.zones.reduce((a,z)=>a+z.w*(z.y-z.a)*25*(z.y+z.a)/2,0),50700,.02);
 t=L.tuuli(w({tc:'III',meth:'cp'}),'X',60,25,15);eq('9.4S paineet 1610 (esimerkissä γe=1)',t.F/t.cor,1610,.02);
 const J=()=>JSON.parse(fs.readFileSync('sample.json'));
 const r=L.calc(J());for(const d of ['X','Y'])for(const q of r.dU[d].res)q.end.forEach((x,i)=>eq('levy tasapaino '+d+i,x,0,1e-6));
 console.log(r.dia.map(q=>[q.n,...['X','Y'].map(d=>[q[d].H,q[d].M,q[d].v,q[d].T,q[d].con].map(x=>x.toFixed(1))+' '+q[d].w+' '+q[d].c),q.As.toFixed(0)].join(' | ')).join('\n'));
 const o=J();o.wind.asym=0;const a=L.calc(o);console.log('epäsymmetrinen määrää:',r.walls.map((w,i)=>[w.name,a.walls[i].gov.M.v.toFixed(0),w.gov.M.v.toFixed(0)]).filter(x=>x[1]!==x[2]),r.asym.X.r,r.asym.X.e);
 console.log(r.walls.map(w=>[w.name,'q',w.gov.qmax.v.toFixed(0),'qef',w.gov.qef.v.toFixed(0),'e/L',w.kE.toFixed(3),'T',w.gov.T.v.toFixed(0),'uC',w.gov.uC.v.toFixed(2),'uV',w.gov.uV.v.toFixed(2)].join(' ')).join('\n'),r.warn);
 // käsin: 10x10 m laatikko, seinät reunoilla
 const p=J();p.geo={bx:10000,by:10000,x0:0,y0:0,plinth:0,parapet:0,area:100,gbase:0,ecc:0};p.floors=[{n:'1',h:10000,g:0,q:0,t:'Q'}];p.types.forEach(t=>t.g=0);p.wind={...p.wind,mode:'k',x:1,y:1};p.mat.rei=120;
 const q=(id,x1,y1,x2,y2)=>({id,name:''+id,x1,y1,x2,y2,b:200,trib:0,type:'VS1',ehja:100,k:1,joint:0});p.walls=[q(1,2000,0,8000,0),q(2,2000,10000,8000,10000),q(3,0,2000,0,8000),q(4,10000,2000,10000,8000)];
 let s=L.calc(p);eq('levy M=qL²/8',s.dU.Y.k.Mm,1.25,1e-3);eq('levy V=qL/2',s.dU.Y.k.Vm,.05,1e-2);eq('levy T=M/0,6L',s.dU.Y.k.T,1.25/6,1e-2);eq('min 70 kN',s.dia[0].As,140);eq('palo ok1/ok2',+s.walls[0].palo.ok1+2*s.walls[0].palo.ok2,1);
 // epäsymmetrinen: r=(.4+.5)/1.3, e=.4/.9*10/6; osuus .5+e*5/(4*25); yli täyden 0,5:n vain jos r*(...)>0,5
 const e=.4/.9*10/6;eq('asym osuus',s.asym.Y.sh[0][3],.5+e*5/100,1e-9);eq('asym r',s.asym.Y.r,.9/1.3);
 p.floors[0].g=60;p.walls.forEach(w=>{w.trib=5000});s=L.calc(p);const b=s.walls[0].cases[0].rows[1];eq('qef = N/(L-2M/N)',b.qef,b.N/(6-2*b.M/b.N),1e-9);}
console.log('VIRHEITÄ YHT.',bad);
{ // kokoojavoima käsin: laatikko, seinä 6 m / 10 m reunalla: R(1-L/len)/2 = R*0,2
 const p=JSON.parse(fs.readFileSync('sample.json'));p.geo={bx:10000,by:10000,x0:0,y0:0,plinth:0,parapet:0,area:100,gbase:0,ecc:0};p.floors=[{n:'1',h:10000,g:0,q:0,t:'Q'}];p.wind={...p.wind,mode:'k',x:1,y:1};p.types.forEach(t=>t.g=0);
 const q=(id,x1,y1,x2,y2)=>({id,name:''+id,x1,y1,x2,y2,b:200,trib:0,type:'VS1',ehja:100,k:1,joint:0});p.walls=[q(1,2000,0,8000,0),q(2,8000,10000,2000,10000),q(3,0,2000,0,8000),q(4,10000,2000,10000,8000)];
 const s=L.calc(p);eq('kokooja u',s.lines[0].u.X,.5*.2,1e-6);eq('linjat',s.lines.length,4);eq('reunat',s.lines.filter(g=>g.edge!==null).length,4);eq('reunan K',s.dia[0].edge.X[1].K,s.dia[0].X.H*.1,1e-6);
 const r=L.calc(JSON.parse(fs.readFileSync('sample.json')));console.log(r.lines.map((g,k)=>g.o+g.at.toFixed(2)+' e'+g.edge+' F'+r.dia[0].line[k].F.toFixed(0)).join(' | '),JSON.stringify(r.dia[0].edge),r.dia[0].As);console.log('VIRHEITÄ KAIKKI',bad)}
{ // aukot, kerroksittain vaihtuvat seinät ja maanpaine: tasapaino ja rajatapaukset
 const P=()=>JSON.parse(fs.readFileSync('sample.json')),SV=r=>r.comb.slice(0,5).flatMap((c,i)=>['X','Y'].map(d=>{let v=0;r.walls.forEach(w=>{const q=w.cases.find(x=>x.c===c&&x.d===d&&!x.as);if(q&&w.f0===1)v+=q.sg*q.rows.at(-1).V*(d==='X'?w.c:w.s)});return[r.comboSum[i]['F'+d.toLowerCase()],v,r.walls.every(w=>!w.cases.find(x=>x.c===c&&x.d===d).as)]}));
 const tasa=(n,r)=>{eq(n+' virheet',r.err.length,0);for(const[F,v,ok]of SV(r))if(ok)eq(n+' ΣV',v,F,.005)};
 let p=P();p.wind.asym=0;const a=L.calc(p);tasa('perus',a);p.mat.dist=1;tasa('kerroksittain',L.calc(p));
 p=P();p.wind.asym=0;p.walls[0].op=[{x:7900,w:1000,h:2100,s:0,f0:1,f1:0},{x:3000,w:1500,h:1400,s:800,f0:2,f1:0}];let r=L.calc(p);tasa('aukko',r);eq('aukko pienentää k',+(r.walls[0].kr<1&&r.walls[0].kr>.3),1);
 for(const c of r.walls[0].cases.slice(0,4))for(const x of c.rows)if(x.p.length)eq('pielten N',x.p.reduce((s,q)=>s+q.N,0),x.N,1e-6);
 p.mat.dist=1;tasa('aukko kerroksittain',L.calc(p));p.mat.dist=0;p.walls[1].f1=4;p.walls[2].f0=3;r=L.calc(p);tasa('vaihtuva',r);eq('siirto',r.siirrot.length,1);
 p=P();p.walls[0].op=[{x:0,w:10,h:1,s:0,f0:1,f1:0}];eq('mitätön aukko',L.calc(p).walls[0].k,a.walls[0].k,.01);
 // sama seinä kahtena päällekkäisenä osana = yksi seinä
 p=P();p.wind.asym=0;p.mat.dist=1;const q0=L.calc(p),w=p.walls[0];p.walls.push({...w,id:99,f0:4});w.f1=3;r=L.calc(p);eq('jaettu seinä M',r.walls[0].kM,q0.walls[0].kM,1e-6);eq('jaettu seinä V',r.walls.at(-1).cases[0].rows[4].V,q0.walls[0].cases[0].rows[4].V,1e-6);
 // maanpaine käsin: 1 krs, K0 0,5, γ 18, q 10, syvyys = z[1]
 p=P();p.wind.asym=0;p.soil={nb:1,gam:18,K0:.5,q:10,gw:0,x0:1,x1:0,y0:1,y1:1};r=L.calc(p);const d=r.z[1];eq('maanpaine',r.soil.Ep.reduce((a,b)=>a+b,0)+.5*(18*(d/2-1/6)+5),.5*(18*d*d/2+10*d),.002);tasa('maanpaine',r);
 p=P();p.slab={span:'X',auto:1};r=L.calc(p);eq('leveydet X',+(Math.abs(r.at/p.geo.area-1)<.05),1);console.log('VIRHEITÄ KAIKKI',bad)}
{ // anturat, raudoitus ja sidevoimat käsin laskettuna
 const p=JSON.parse(fs.readFileSync('sample.json')),r=L.calc(p),M=L.M,A=M.anturat(p,r);
 for(const a of A.a){const N=a.r.N+a.q.W,e=(a.r.M+a.r.V*a.h)/N;eq('pohjapaine '+a.w.name,a.q.s,N/(a.B*(a.L-2*e)),1e-6);eq('antura riittää',+a.ok,1);eq('leveys ei turhan suuri',+(a.B<=.5||a.u*a.B/(a.B-.1)>.98),1)}
 const m={fcd:17000,fyd:500/1.15,fck:30,gc:1.5};eq('puhdas puristus',+(M.mKest(m,.2,17000*.2+1000*.4348+50,1000)<0),1);eq('taivutus ilman normaalivoimaa',M.mKest(m,.2,0,1000),500*.4348*(.165-.5*500*.4348/17000),.12);
 // pieliteräkset: seinä 6 m × 0,2 m, M 5000, N 1000: momentti vetoteräksen suhteen
 const w={w:{b:200},b:.2,L:6,c:1,s:0,x:5,y:5,f0:1,f1:1,op:[],cases:[{c:{t:'MRT',G:1},lin:[],rows:[{p:[],N:1000,M:5000,V:10,qmax:1000,uC:.5,uV:.1}]}]},q=M.seinat(p,{...r,walls:[w],secN:[{n:'1',z:0,i:1,l0:3}],n:1,h:[3],z:[0,3]})[0].rows[0],Ms=5000+1000*2.9,y=5.9*(1-Math.sqrt(1-2*Ms/(.2*5.9**2*17000)));eq('pielen As',q.reu[0].As,(.2*y*17000-1000)/(500/1.15)*1e3,1e-6);
 const t=M.siteet(p,r,'Y');eq('Ft 9 krs',t.Ft,34.9,1e-6);eq('luokka',+(t.cls==='3a'),1);p.acc={cls:'2b'};const u=M.siteet(p,r,'Y').tasot[0];eq('CC2b sidevoima',u.t1,20);eq('CC2b rengas väh. 70',+(u.siv.T>=70),1);console.log('VIRHEITÄ KAIKKI',bad)}
