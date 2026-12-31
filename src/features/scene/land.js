// The land of the living scene: its colours, hills, trees and house, painted once and kept as two pictures (behind and in front of the animals).
// Everything is measured in units on a sheet of W by H, whatever the size of the screen.
export const W=892,H=412,TAU=Math.PI*2,R=Math.random,rr=(a,b)=>a+R()*(b-a),clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const mix=(a,b,k)=>a.map((x,i)=>x+(b[i]-x)*k),css=(c,a=1)=>`rgba(${c.map(Math.round)},${a})`;
// The part of the sheet you see, in units. A phone upright sees a narrower piece with much more sky: t is then far below zero.
export const V={l:0,r:W,t:0};
export function look(wide,high){const a=wide/high,k=clamp((a-.46)/.74),w=440+(W-440)*k,mid=500+(W/2-500)*k;V.l=mid-w/2;V.r=mid+w/2;V.t=H-w/a}
const hex=(h)=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
// st: { land, time, wx, cold, aurora, orb: { x, y, lit } or null }. P: the colours that follow from it. win: where a lit window glows.
export let st=null,P=null,bg=null,fg=null,win=null;
// sky top, middle, horizon, far layer, near layer, light
const COOL={dawn:['#53618c','#c79aa6','#f6c9a0','#a393ac','#232b40','#ffd9a8'],day:['#5d8fc0','#a9cbe2','#f3eadb','#8fabc4','#22384a','#fff3d2'],dusk:['#2c3260','#a2587a','#f59a66','#7b5b80','#1b1c33','#ffb676'],night:['#070c1a','#142138','#2c4460','#26394f','#080e18','#dfe8f5']};
const WARM={dawn:['#6b6c98','#e0a08e','#fbcf95','#b79a97','#33262e','#ffdca0'],day:['#4f93c4','#b4d2dc','#fbe6bd','#bfae98','#4a3527','#fff0c4'],dusk:['#3a2f62','#c4586a','#ffa24f','#94606c','#2a1826','#ffb45e'],night:['#0a0c20','#1c2342','#45425f','#333450','#0d0b17','#f3ead2']};
const noise=(x,s)=>Math.sin(x*.011+s)*.5+Math.sin(x*.027+s*2.3)*.28+Math.sin(x*.061+s*4.1)*.13+Math.sin(x*.13+s*7)*.06;
export const ground=(x)=>322+noise(x,2.2)*9, near=(x)=>372+noise(x,8.4)*9;
let sd=1;const sr=()=>{sd=(sd*16807)%2147483647;return sd/2147483647};
function pal(){const t=(st.land==='warm'?WARM:COOL)[st.time].map(hex);let [a,b,c,f,n,l]=t;const dark=st.time==='night'?.3:st.time==='day'?1:.6,grey=mix([24,30,42],[176,186,197],dark);
 const k={clear:0,cloud:.45,rain:.62,snow:.5,fog:.7}[st.wx];a=mix(a,mix(grey,[0,0,0],.18),k);b=mix(b,grey,k);c=mix(c,mix(grey,[255,255,255],.12),k*.8);f=mix(f,grey,k*.6);
 if(st.wx==='rain')n=mix(n,[10,16,24],.25);return{a,b,c,f,n,l,white:mix([64,84,114],[236,241,248],st.time==='night'?.22:st.time==='day'?1:.62),snow:st.wx==='snow'}}
function ridge(c,base,amp,s,peaky){c.beginPath();c.moveTo(-5,H+5);for(let x=-5;x<=W+5;x+=3){let y=noise(x,s);if(peaky)y=-((1-Math.abs(Math.sin(x*.0071+s)))*.95+(1-Math.abs(Math.sin(x*.0173+s*3)))*.42+(1-Math.abs(Math.sin(x*.047+s)))*.13)+.75;c.lineTo(x,base+y*amp)}c.lineTo(W+5,H+5);c.closePath()}
const ry=(x,base,amp,s)=>base+noise(x,s)*amp;
function vfill(c,y0,y1,a,b){const q=c.createLinearGradient(0,y0,0,y1);q.addColorStop(0,css(a));q.addColorStop(1,css(b));c.fillStyle=q}
function fir(c,x,y,h,col,wh){const w=h*.36,n=Math.max(4,Math.round(h/11));c.fillStyle=css(col);c.fillRect(x-h*.014,y-h*.12,h*.028,h*.14);
 for(let p=0;p<(wh?2:1);p++){c.fillStyle=css(p?wh:col,p?.85:1);for(let i=0;i<n;i++){const k=(i+1)/n,yy=y-h+h*.93*k,ww=w*.5*Math.pow(k,.85)*(.86+sr()*.28),up=h*.93/n*1.75;c.beginPath();c.moveTo(x,yy-up);
  if(!p){c.quadraticCurveTo(x+ww*.35,yy-up*.3,x+ww,yy+h*.012);c.quadraticCurveTo(x+ww*.45,yy-h*.012,x,yy);c.quadraticCurveTo(x-ww*.45,yy-h*.012,x-ww*(.88+sr()*.2),yy+h*.012);c.quadraticCurveTo(x-ww*.35,yy-up*.3,x,yy-up)}
  else{c.quadraticCurveTo(x+ww*.33,yy-up*.32,x+ww*.92,yy);c.quadraticCurveTo(x+ww*.3,yy-up*.22,x+ww*.05,yy-up*.42);c.quadraticCurveTo(x-ww*.35,yy-up*.12,x-ww*.9,yy);c.quadraticCurveTo(x-ww*.33,yy-up*.34,x,yy-up)}c.fill()}}}
function broad(c,x,y,h,col){c.strokeStyle=c.fillStyle=css(col);c.lineCap='round';for(const [dx,dy,w] of [[0,-.5,.05],[-.2,-.62,.025],[.2,-.66,.025]]){c.lineWidth=h*w;c.beginPath();c.moveTo(x,y+2);c.quadraticCurveTo(x+dx*h*.1,y-h*.35,x+dx*h,y+dy*h);c.stroke()}
 for(let i=0;i<46;i++){const a=sr()*TAU,r=Math.sqrt(sr());c.beginPath();c.ellipse(x+Math.cos(a)*r*h*.4,y-h*.7+Math.sin(a)*r*h*.22,h*(.05+sr()*.07),h*(.035+sr()*.045),0,0,TAU);c.fill()}}
function palm(c,x,y,h,col,lean){c.strokeStyle=c.fillStyle=css(col);c.lineCap='round';const tx=x+lean*h*.16,ty=y-h;c.lineWidth=h*.03;c.beginPath();c.moveTo(x,y+2);c.quadraticCurveTo(x+lean*h*.02,y-h*.5,tx,ty);c.stroke();
 for(let i=0;i<13;i++){const a=-Math.PI*(.02+i/12*.96),q=Math.cos(a),l=h*(.3+sr()*.07),sg=q<0?-1:1,ex=tx+q*l*(.72+.28*Math.abs(q))+sg*l*.12,ey=ty+l*(.5-.62*Math.pow(1-Math.abs(q),1.1)*1.05)+sr()*l*.1,mx=tx+q*l*.62+sg*l*.05,my=ty-l*(.2+.42*(1-Math.abs(q)));c.beginPath();c.moveTo(tx,ty);c.quadraticCurveTo(mx,my-h*.025,ex,ey);c.quadraticCurveTo(mx,my+h*.035,tx,ty);c.fill()}}
// Paints everything that stands still, once: the back up to the meadow, and the trees in front. sharp: pixels for each unit.
export function build(state,sharp){st=state;P=pal();const make=()=>{const c=document.createElement('canvas');c.width=Math.ceil((V.r-V.l)*sharp);c.height=Math.ceil((H-V.t)*sharp);const x=c.getContext('2d');x.scale(sharp,sharp);x.translate(-V.l,-V.t);return[c,x]};let c;[bg,c]=make();sd=4711;const N=st.land!=='warm',fir_=st.land==='north',{a,b,c:lo,f,n,l,white,snow}=P;
 let q=c.createLinearGradient(0,V.t,0,300);q.addColorStop(0,css(a));q.addColorStop(.55,css(b));q.addColorStop(1,css(lo));c.fillStyle=q;c.fillRect(0,V.t,W,H-V.t);const more=Math.min(0,V.t);
 const clear=st.wx==='clear'?1:st.wx==='cloud'?.45:st.wx==='snow'?.3:.08,up=!!st.orb,ox=up?V.l+st.orb.x/W*(V.r-V.l):640,oy=up?st.orb.y+more*.6*clamp((206-st.orb.y)/130):92;
 if(st.time==='night')for(let i=0;i<190-more*.3;i++){c.fillStyle=`rgba(255,255,255,${(.2+sr()*.7)*clear})`;c.beginPath();c.arc(sr()*W,V.t+sr()*sr()*(270-V.t),.3+sr()*.9,0,TAU);c.fill()}
 const glow=(r,al)=>{const o=c.createRadialGradient(ox,oy,0,ox,oy,r);o.addColorStop(0,css(l,al));o.addColorStop(.3,css(l,al*.35));o.addColorStop(1,css(l,0));c.fillStyle=o;c.fillRect(0,V.t,W,H-V.t)};const al=.25+.6*clear;if(up||st.time!=='night'){glow(st.time==='night'?170:330,al*(st.time==='night'?.5:.8));glow(70,al*.8)}
 if(clear>.2&&up){c.fillStyle=css(mix(l,[255,255,255],.5),clear*.5+.5);c.beginPath();if(st.time==='night'){c.save();c.translate(ox,oy);c.fill(new Path2D(st.orb.lit));c.restore()}else{c.arc(ox,oy,20,0,TAU);c.fill()}}
 if(st.wx!=='clear')for(let i=0;i<34;i++){const x=sr()*W,y=more*.9+20+sr()*(130-more*.75),r=60+sr()*110;const o=c.createRadialGradient(x,y,0,x,y,r);o.addColorStop(0,css(mix(b,[255,255,255],st.time==='night'?.05:.3),.2));o.addColorStop(1,css(b,0));c.save();c.translate(0,y*.62);c.scale(1,.38);c.fillStyle=o;c.fillRect(x-r,y-r,2*r,2*r);c.restore()}
 const lay=(k)=>mix(f,n,k),mist=(y,h,al)=>{const m=c.createLinearGradient(0,y-h,0,y+h);m.addColorStop(0,css(lo,0));m.addColorStop(.6,css(mix(lo,b,.3),al));m.addColorStop(1,css(lo,0));c.fillStyle=m;c.fillRect(0,y-h,W,2*h)},fog=st.wx==='fog'?1.9:st.wx==='clear'?.8:1.15;
 if(N){ridge(c,226,62,1.3,true);vfill(c,130,290,snow||st.time!=='night'?mix(lay(.02),white,snow?.55:.22):lay(.12),mix(lay(0),lo,.45));c.fill()}else{ridge(c,248,26,3.1);vfill(c,215,300,lay(.05),mix(lay(0),lo,.5));c.fill()}
 mist(262,46,.5*fog);
 ridge(c,262,20,5.2);vfill(c,240,320,lay(.28),mix(lay(.2),lo,.45));const l1=lay(.3);for(let x=-10;x<W+10;x+=fir_?7:15){const y=ry(x,262,20,5.2)+3;fir_?fir(c,x+sr()*4,y,17+sr()*17,l1,snow?mix(l1,white,.45):null):sr()<.55?broad(c,x+sr()*8,y,18+sr()*14,l1):!N&&sr()<.3&&palm(c,x,y,26+sr()*14,l1,sr()-.5)}vfill(c,240,320,l1,mix(lay(.2),lo,.45));ridge(c,262,20,5.2);c.fill();
 mist(296,34,.5*fog);
 const l2=lay(.6);for(let x=-10;x<W+10;x+=fir_?16:44){const gap=Math.abs(x-440)<150;const y=ground(x)-6;if(fir_){if(!gap||sr()<.16)fir(c,x+sr()*9,y,(gap?26:44)+sr()*42,l2,snow?mix(l2,white,.55):null)}else if(!gap)N||sr()<.55?broad(c,x+sr()*20,y,50+sr()*36,l2):palm(c,x+sr()*20,y,74+sr()*36,l2,sr()*2-1)}
 {const x=560,y=ground(x)-5,col=lay(.82);c.fillStyle=css(col);c.fillRect(x-17,y-15,34,18);c.beginPath();if(N){c.moveTo(x-22,y-14);c.lineTo(x,y-31);c.lineTo(x+22,y-14)}else{c.moveTo(x-23,y-12);c.quadraticCurveTo(x-6,y-28,x,y-29);c.quadraticCurveTo(x+6,y-28,x+23,y-12)}c.fillStyle=css(N&&snow?mix(col,white,.8):col);c.fill();c.fillStyle=css(col);if(N)c.fillRect(x+7,y-33,5,12);const lit=st.time!=='day';c.fillStyle=lit?'#ffcf7a':css(mix(col,lo,.35));c.fillRect(x-10,y-10,6,6);c.fillRect(x+3,y-10,6,6);win=lit?[x,y-7]:null;P.chim=N?[x+9.5,y-34]:null}
 const meadow=snow?mix(white,lay(.4),.16):N?lay(.62):mix(lay(.55),l,st.time==='day'?.22:.06),low=snow?mix(white,lay(.7),.36):lay(.86);c.beginPath();c.moveTo(-5,H);for(let x=-5;x<W+5;x+=3)c.lineTo(x,ground(x)-5);c.lineTo(W+5,H);c.closePath();vfill(c,312,392,mix(meadow,lo,.18),low);c.fill();P.meadow=meadow;P.low=low;
 {const o=c.createRadialGradient(ox,330,0,ox,330,260);o.addColorStop(0,css(l,.34*clear));o.addColorStop(1,css(l,0));c.save();c.beginPath();c.moveTo(-5,H);for(let x=-5;x<W+5;x+=3)c.lineTo(x,ground(x)-5);c.lineTo(W+5,H);c.clip();c.fillStyle=o;c.fillRect(0,300,W,H);c.restore()}
 if(st.wx==='fog')mist(318,60,.6);
 [fg,c]=make();sd=99;const fgc=lay(1),bank=snow?mix(white,fgc,.62):fgc;
 if(fir_){for(const [x,h] of (V.r-V.l<700?[[V.l-4,250],[V.l+44,150],[V.r-34,190],[V.r+10,280]]:[[V.l-6,330],[V.l+52,236],[V.l+106,150],[V.r-54,286],[V.r+8,360],[V.r-106,168]]))fir(c,x,near(x)+8,h,mix(fgc,f,h<200?.12:.03),snow?mix(fgc,white,st.time==='day'?.82:.55):null)}else if(N){const z=V.r-V.l<700?.75:1;broad(c,V.l-4,near(V.l)+8,250*z,fgc);broad(c,V.l+96*z,near(V.l+96)+8,130*z,mix(fgc,f,.1));broad(c,V.r-26,near(V.r)+8,280*z,fgc)}else{const z=V.r-V.l<700?.75:1;palm(c,V.l+34*z,near(V.l+34)+8,262*z,fgc,.9);palm(c,V.l+86*z,near(V.l+86)+8,196*z,mix(fgc,f,.08),-.5);broad(c,V.r-30*z,near(V.r-30)+8,270*z,fgc)}
 c.beginPath();c.moveTo(-5,H+5);for(let x=-5;x<W+5;x+=3)c.lineTo(x,near(x));c.lineTo(W+5,H+5);c.closePath();vfill(c,360,H,bank,mix(bank,[0,0,0],.3));c.fill();
 c.lineCap='round';for(let i=0;i<(snow?90:330);i++){const x=sr()*W,y=near(x)+3+sr()*4,h=5+sr()*13;c.strokeStyle=css(mix(fgc,f,sr()*.18));c.lineWidth=.8+sr()*.7;c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+(sr()-.5)*3,y-h*.6,x+(sr()-.4)*9,y-h);c.stroke()}
 }
