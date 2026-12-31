// The living scene itself: weather, light and visitors over the painted land. There is one, on one canvas.
//   show(canvas), change(state, meet), hide()
import {W,H,V,look,TAU,R,rr,mix,css,ground,near,st,P,bg,fg,win,build} from './land.js';
import {animals,visit,visitors,setMeet,leaveAll} from './animals.js';

let cv=null,g=null,old=null,oldA=0,next=0,timer=0,before=0,key='';
let drops=[];const rings=[];
function seedWx(){drops=[];if(st.wx==='snow')for(let i=0;i<330;i++){const z=Math.pow(R(),1.7);drops.push({x:rr(V.l,V.r),y:rr(V.t,H),z,p:R()*TAU,s:.55+z*2.1})}if(st.wx==='rain')for(let i=0;i<250;i++){const z=R();drops.push({x:rr(V.l,V.r+80),y:rr(V.t,H),z})}}
function weather(dt,t,front){const wind=Math.sin(t*.13)*9+Math.sin(t*.047)*8;
 if(st.wx==='snow')for(const d of drops){if((d.z>.45)!==front)continue;d.y+=(13+d.z*42)*dt;d.x+=(wind*(.4+d.z)+Math.sin(t*.9+d.p)*7)*dt;if(d.y>H+4){d.y=V.t-4;d.x=rr(V.l,V.r)}if(d.x<V.l-5)d.x+=V.r-V.l+10;if(d.x>V.r+5)d.x-=V.r-V.l+10;g.fillStyle=`rgba(255,255,255,${.38+d.z*.5})`;g.beginPath();g.arc(d.x,d.y,d.s,0,TAU);g.fill()}
 if(st.wx==='rain'){g.lineCap='round';for(const d of drops){if((d.z>.5)!==front)continue;d.y+=(300+d.z*330)*dt;d.x-=(28+d.z*30)*dt;const end=d.z>.5?near(d.x)+d.z*22:ground(d.x)+d.z*50;if(d.y>end){if(R()<.5)rings.push({x:d.x,y:end,a:0,z:d.z});d.y=V.t-20-R()*60;d.x=rr(V.l,V.r+80)}g.strokeStyle=`rgba(206,222,238,${.12+d.z*.26})`;g.lineWidth=.5+d.z*.8;g.beginPath();g.moveTo(d.x,d.y);g.lineTo(d.x+1.2+d.z,d.y-9-d.z*13);g.stroke()}
  if(front)for(let i=rings.length;i--;){const r=rings[i];r.a+=dt*2.4;if(r.a>1){rings.splice(i,1);continue}g.strokeStyle=`rgba(215,228,240,${(1-r.a)*.4})`;g.lineWidth=.7;g.beginPath();g.ellipse(r.x,r.y,1+r.a*(3+r.z*5),.4+r.a*(1+r.z*1.4),0,0,TAU);g.stroke()}}}
// Northern lights, on a small sheet of their own that is redrawn a few times a second.
let lights=null,litAt=-1;
function aurora(t){if(!lights){lights=document.createElement('canvas');lights.width=W/4;lights.height=60}
 if(Math.abs(t-litAt)>.2){litAt=t;const c=lights.getContext('2d');c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,W,60);c.scale(.25,.25);c.globalCompositeOperation='lighter';
  for(let q=0;q<3;q++)for(let x=0;x<W;x+=8){const u=x*.0062+q*1.9,y=112+q*16+Math.sin(u+t*.07)*30+Math.sin(u*2.7-t*.11)*11,al=(.5+.5*Math.sin(u*1.7+t*.13+q))*(.5+.27*Math.sin(x*.045+t*.4+q*2))*.17,hh=92-q*12,o=c.createLinearGradient(0,y-hh,0,y+10);o.addColorStop(0,'rgba(120,80,220,0)');o.addColorStop(.45,`rgba(110,110,225,${al*.6})`);o.addColorStop(.86,`rgba(90,225,195,${al})`);o.addColorStop(1,'rgba(90,225,195,0)');c.fillStyle=o;c.fillRect(x,y-hh,8,hh+10)}}
 g.save();g.globalCompositeOperation='screen';g.drawImage(lights,0,Math.min(0,V.t)*.55,W,240);g.restore()}
const flies=Array.from({length:22},()=>({x:rr(120,780),y:rr(290,390),p:R()*9}));let birds=null,nb=5;
export function frame(dt,t){const z=cv.width/(V.r-V.l),sheet=(p)=>g.drawImage(p,V.l,V.t,V.r-V.l,H-V.t);g.setTransform(z,0,0,z,-V.l*z,cv.height-H*z);sheet(bg);
 if(st.aurora&&st.time==='night'&&st.wx==='clear')aurora(t);
 if(win){const f=.8+Math.sin(t*3.1)*.05+Math.sin(t*7.7)*.04,o=g.createRadialGradient(win[0],win[1],0,win[0],win[1],46);o.addColorStop(0,`rgba(255,196,104,${.55*f})`);o.addColorStop(1,'rgba(255,180,90,0)');g.fillStyle=o;g.fillRect(win[0]-50,win[1]-50,100,100)}
 if(P.chim)for(let i=0;i<9;i++){const a=((t*.09+i/9)%1);g.fillStyle=css(mix(P.c,[255,255,255],.2),(1-a)*.16);g.beginPath();g.arc(P.chim[0]+a*22+Math.sin(a*7+t*.4)*3,P.chim[1]-a*46,1.5+a*8,0,TAU);g.fill()}
 if((st.time==='day'||st.time==='dusk'||st.time==='dawn')&&st.wx!=='rain'&&st.wx!=='snow'){nb-=dt;if(nb<0&&!birds){birds={x:V.l-60,y:rr(60,130)+Math.min(0,V.t)*.4,n:3+Math.floor(R()*5)};}if(birds){birds.x+=21*dt;g.strokeStyle=css(mix(P.n,P.b,.25),.8);g.lineWidth=1.1;for(let i=0;i<birds.n;i++){const x=birds.x-i*13,y=birds.y+(i%2?1:-1)*i*4+Math.sin(t+i)*2,w=Math.sin(t*6+i*1.3)*3;g.beginPath();g.moveTo(x-5,y-w);g.quadraticCurveTo(x-2,y-1,x,y);g.quadraticCurveTo(x+2,y-1,x+5,y-w);g.stroke()}if(birds.x>V.r+130){birds=null;nb=rr(25,70)}}}
 weather(dt,t,false);
 animals(g,dt,t);
 if(st.land==='warm'&&st.time==='night'&&st.wx!=='rain')for(const f of flies){const a=Math.max(0,Math.sin(t*.9+f.p*3))**3,x=f.x+Math.sin(t*.3+f.p)*26,y=f.y+Math.cos(t*.41+f.p*2)*12,o=g.createRadialGradient(x,y,0,x,y,7);o.addColorStop(0,`rgba(255,232,130,${a*.9})`);o.addColorStop(1,'rgba(255,220,110,0)');g.fillStyle=o;g.fillRect(x-7,y-7,14,14)}
 if(st.wx==='fog')for(let i=0;i<6;i++){const x=((i*230+t*(5+i))%(W+500))-250,y=286+i*15,o=g.createRadialGradient(x,0,0,x,0,230);o.addColorStop(0,css(mix(P.c,P.b,.3),.34));o.addColorStop(1,css(P.c,0));g.save();g.translate(0,y);g.scale(1,.18);g.fillStyle=o;g.fillRect(x-230,-230,460,460);g.restore()}
 sheet(fg);weather(dt,t,true);if(V.r-V.l<700){const o=g.createLinearGradient(0,V.t,0,V.t+260);o.addColorStop(0,css(mix(P.n,[0,0,0],.3),.5));o.addColorStop(1,css(P.n,0));g.fillStyle=o;g.fillRect(V.l,V.t,V.r-V.l,260)}      // a little shade behind the words
 else{const o=g.createRadialGradient(V.l+110,H-10,0,V.l+110,H-10,190);o.addColorStop(0,css(mix(P.n,[0,0,0],.3),.62));o.addColorStop(.5,css(mix(P.n,[0,0,0],.3),.34));o.addColorStop(1,css(P.n,0));g.fillStyle=o;g.fillRect(V.l,H-250,350,250)}
 const mx=(V.l+V.r)/2,my=(H+V.t)/2,far=Math.hypot(V.r-mx,H-my),v=g.createRadialGradient(mx,my,far*.5,mx,my,far*1.13);v.addColorStop(0,'rgba(0,0,10,0)');v.addColorStop(1,'rgba(0,0,10,.28)');g.fillStyle=v;g.fillRect(V.l,V.t,V.r-V.l,H-V.t);
 if(old&&oldA>0){g.save();g.setTransform(1,0,0,1,0,0);g.globalAlpha=oldA;g.drawImage(old,0,0,cv.width,cv.height);g.restore();oldA-=dt/1.6}
 next-=dt;if(next<0){if(!visitors().length)visit();next=rr(90,300)}}

const calm=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// 30 pictures a second while something moves, 12 when only smoke and stars are there. Nothing at all while the screen is off.
function loop(ms){timer=requestAnimationFrame(loop);const t=ms/1000,gap=visitors().length||oldA>0||st.wx==='snow'||st.wx==='rain'?1/31:1/12;if(t-before<gap)return;frame(Math.min(.1,t-before),t);before=t}
function run(){cancelAnimationFrame(timer);timer=0;if(!cv||!st||document.hidden)return;if(calm()){oldA=0;next=1e9;frame(0,1)}else timer=requestAnimationFrame(loop)}
document.addEventListener('visibilitychange',run);
function fit(){const r=cv.getBoundingClientRect(),d=Math.min(devicePixelRatio||1,2);cv.width=Math.max(1,Math.round(r.width*d));cv.height=Math.max(1,Math.round(r.height*d));look(cv.width,cv.height)}
const sharp=()=>Math.max(1,Math.min(2.2,cv.width/(V.r-V.l)));

export function show(canvas){cv=canvas;g=cv.getContext('2d');key='';old=null;oldA=0;fit();next=rr(12,35)}
// Only repainted when something really changed; the new picture then fades in.
export function change(state,meet){const k=JSON.stringify([state,meet]);if(k===key||!cv)return;const moved=st&&st.land!==state.land;
 if(key){old=document.createElement('canvas');old.width=cv.width;old.height=cv.height;old.getContext('2d').drawImage(cv,0,0);oldA=1}
 const wx=key&&st?.wx;key=k;build(state,sharp());setMeet(meet);if(moved)leaveAll();if(wx!==state.wx)seedWx();run()}
export function resize(){if(!cv||!st)return;fit();oldA=0;build(st,sharp());seedWx();run()}
export function hide(){cancelAnimationFrame(timer);timer=0;cv=null;key='';old=null;drops=[];rings.length=0;leaveAll()}
