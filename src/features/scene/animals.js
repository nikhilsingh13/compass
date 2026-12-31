// Who walks by in the living scene. The animals have bones: a foot stays where it lands while the body moves over it. Everything about a visit is chance, but never the same kind twice in a row.
import {V,TAU,R,rr,clamp,mix,css,ground,st,P} from './land.js';

let g=null;                                   // where to draw
export const prints=[],puffs=[];              // footprints in snow, breath in the cold
let meet={},who=[],last='';
export const visitors=()=>who;
export function setMeet(m){meet=m}
export function leaveAll(){who=[];prints.length=0;puffs.length=0}
function cap(x1,y1,r1,x2,y2,r2){const a=Math.atan2(y2-y1,x2-x1),s=Math.sin(a),c=Math.cos(a);g.beginPath();g.arc(x1,y1,r1,a+Math.PI/2,a-Math.PI/2);g.lineTo(x2+s*r2,y2-c*r2);g.arc(x2,y2,r2,a-Math.PI/2,a+Math.PI/2);g.closePath();g.fill()}
// Shoulder height, half a body, chest, rump, neck, head, fur, speed, stride and leg of each kind.
const K={deer:{h:42,bl:.4,ch:.2,ru:.185,nk:.46,na:62,nr:[.125,.065],hd:.2,hr:[.075,.036],fur:[134,92,62],sp:12,str:.5,leg:.06},cow:{h:46,bl:.6,ch:.27,ru:.23,nk:.32,na:16,nr:[.2,.12],hd:.27,hr:[.105,.075],fur:[206,184,158],sp:8,str:.44,leg:.082},dog:{h:24,bl:.46,ch:.2,ru:.155,nk:.27,na:44,nr:[.13,.1],hd:.21,hr:[.115,.05],fur:[186,130,80],sp:30,str:.85,leg:.068,trot:1},cat:{h:14.5,bl:.68,ch:.18,ru:.19,nk:.2,na:34,nr:[.14,.12],hd:.09,hr:[.16,.11],fur:[92,84,88],sp:17,str:.72,leg:.075},fox:{h:20,bl:.6,ch:.18,ru:.16,nk:.24,na:28,nr:[.14,.1],hd:.25,hr:[.12,.03],fur:[204,104,52],sp:26,str:.85,leg:.06,trot:1}};
function leg(hx,hy,ph,s,front,mv,r,far){const L=-hy;let fx,fy=0;const p=((ph%1)+1)%1,duty=.64;if(p<duty)fx=s*(.5-p/duty);else{const q=(p-duty)/(1-duty);fx=s*(-.5+(1-Math.cos(q*Math.PI))/2);fy=-Math.sin(q*Math.PI)*.13*mv}fx*=mv;fx+=hx+(front?.02:-.03);
 const b=L*.515,dx=fx-hx,dy=fy-hy,d=Math.min(Math.hypot(dx,dy),2*b*.998),a=Math.atan2(dy,dx),be=Math.acos(d/2/b)*(front?-1:1),kx=hx+b*Math.cos(a+be),ky=hy+b*Math.sin(a+be);cap(hx,hy,r*(front?1.35:1.9),kx,ky,r*.66);cap(kx,ky,r*.62,fx,fy-r*.4,r*.44);cap(fx,fy-r*.35,r*.46,fx+r*.75,fy-r*.3,r*.34);return p<.05?fx:null}
function beast(m,t){const k=K[m.k],h=k.h*m.sc,L=light(m),fur=mix(mix(k.fur,m.tint,.25),L.c,L.k),dk=css(mix(fur,P.n,.42)),fc=css(fur);g.save();g.translate(m.x,m.y);g.rotate(m.sl||0);g.scale(h*m.dir,h);
 if(!P.snow||1){g.fillStyle=css(P.n,.16);g.beginPath();g.ellipse(0,.02,k.bl*1.7,.07,0,0,TAU);g.fill()}
 const ph=m.ph,mv=m.mv,bob=Math.sin(ph*TAU*2)*.012*mv;const O=k.trot?[0,.5,.5,0]:[0,.25,.5,.75],hr=-(1-k.ru),hf=-(1-k.ch);
 g.fillStyle=dk;const f1=leg(-k.bl*.95,hr,ph+O[2],k.str,false,mv,k.leg),f2=leg(k.bl*.82,hf,ph+O[3],k.str,true,mv,k.leg);
 g.fillStyle=fc;g.strokeStyle=fc;g.lineCap='round';g.lineJoin='round';
 const tx=-k.bl-k.ru*.8,ty=-(1-k.ru*.75),sw=Math.sin(t*1.7+m.s)*.07;
 if(m.k==='cow'){g.lineWidth=.035;g.beginPath();g.moveTo(tx,ty);g.quadraticCurveTo(tx-.13,ty+.1,tx-.06+sw,ty+.52);g.stroke();g.fillStyle=dk;g.beginPath();g.ellipse(tx-.06+sw,ty+.58,.04,.09,sw,0,TAU);g.fill();g.fillStyle=fc}
 if(m.k==='dog'){g.lineWidth=.075;g.beginPath();g.moveTo(tx+.03,ty);g.quadraticCurveTo(tx-.2,ty-.06,tx-.16+Math.sin(t*9)*.05*m.wag,ty-.34);g.stroke()}
 if(m.k==='cat'){g.lineWidth=.085;g.beginPath();g.moveTo(tx+.04,ty);g.bezierCurveTo(tx-.35,ty+.05,tx-.2,ty-.45,tx-.36+sw,ty-.72);g.stroke()}
 if(m.k==='fox'){cap(tx+.05,ty,.05,tx-.3,ty+.14+sw,.115);cap(tx-.3,ty+.14+sw,.115,tx-.6,ty+.16+sw*1.5,.03);g.fillStyle=css(mix(fur,[250,245,240],.7));cap(tx-.5,ty+.15+sw*1.4,.06,tx-.61,ty+.16+sw*1.5,.025);g.fillStyle=fc}
 if(m.k==='deer'){g.fillStyle=css(mix(fur,[245,240,232],.65));cap(tx+.02,ty-.02,.05,tx-.03,ty+.1,.035);g.fillStyle=fc}
 {const A=-k.bl-k.ru,B=k.bl*.86+k.ch,cy=-(1-k.ch),sag=m.k==='cow'?.03:.035,bel=m.k==='cow'?-.41:-(1-k.ru*1.62);g.beginPath();g.moveTo(A,-(1-k.ru*1.05)+bob);g.bezierCurveTo(A,-1.0+bob,-k.bl*1.05,-1.0+bob,-k.bl*.7,-1+bob);g.quadraticCurveTo(k.bl*.1,-1+sag+bob,k.bl*.75,-1.0+bob);g.bezierCurveTo(B-.02,-.99+bob,B,cy-.02+bob,B-k.ch*.12,cy+k.ch*.35+bob);g.bezierCurveTo(B-k.ch*.45,cy+k.ch*1.05+bob,k.bl*.55,cy+k.ch*1.08+bob,k.bl*.3,cy+k.ch*.98+bob);g.quadraticCurveTo(-k.bl*.3,bel+bob,-k.bl*.62,-(1-k.ru*1.65)+bob);g.quadraticCurveTo(A+k.ru*.6,-(1-k.ru*2.3),A+.03,-(1-k.ru*1.9)+bob);g.closePath();g.fill()}if(m.k==='cow'){cap(k.bl*.62,-1.0+bob,.12,k.bl*.84,-.98+bob,.09);}
 
 const f3=leg(-k.bl*.95,hr,ph+O[0],k.str,false,mv,k.leg),f4=leg(k.bl*.82,hf,ph+O[1],k.str,true,mv,k.leg);
 const gr=m.head,an=(k.na*(1-gr)+(-50)*gr)*Math.PI/180+Math.sin(ph*TAU*2)*.03*mv,nl=k.nk*(1+gr*.42),nx=k.bl*.93,ny=-(1-k.ch*.75)+bob,hx=nx+Math.cos(an)*nl,hy=ny-Math.sin(an)*nl;cap(nx-.04,ny+.03,k.nr[0]*1.15,hx,hy,k.nr[1]);if(m.k==='cow')cap(nx+.02,ny+.2,.09,hx-.04,hy+.07,.05);
 const ha=(-14*(1-gr)-62*gr)*Math.PI/180;g.save();g.translate(hx,hy);g.rotate(-ha);cap(0,0,k.hr[0],k.hd,k.hr[0]*.25,k.hr[1]);const E=Math.sin(t*2.3+m.s)>.93?.12:0;
 if(m.k==='deer'){for(const q of [0,1]){g.fillStyle=q?fc:dk;g.save();g.translate(-.02,-.05);g.rotate(-2.35+q*.45+E);g.beginPath();g.ellipse(.085,0,.095,.034,0,0,TAU);g.fill();g.restore()}if(m.stag){g.strokeStyle=css(mix(fur,[230,215,190],.35));for(const q of [0,1]){g.lineWidth=.026;g.beginPath();g.moveTo(.01,-.06);g.bezierCurveTo(-.1-q*.06,-.2,-.06-q*.1,-.34,.06-q*.1,-.45);g.moveTo(-.05-q*.04,-.2);g.lineTo(.08-q*.03,-.27);g.moveTo(-.04-q*.07,-.33);g.lineTo(-.15-q*.07,-.43);g.stroke()}}}
 if(m.k==='cow'){g.strokeStyle=css(mix(P.n,[210,200,180],.45));g.lineWidth=.042;for(const q of [0,1]){g.beginPath();g.moveTo(-.02+q*.03,-.08);g.quadraticCurveTo(-.05+q*.12,-.24,.05+q*.09,-.3);g.stroke()}g.fillStyle=dk;g.beginPath();g.ellipse(-.1,.0,.1,.042,.5+E,0,TAU);g.fill()}
 if(m.k==='dog'){g.fillStyle=dk;g.beginPath();g.moveTo(-.08,-.08);g.quadraticCurveTo(-.17,-.02,-.12,.12);g.quadraticCurveTo(-.02,.06,.01,-.08);g.fill()}
 if(m.k==='cat'||m.k==='fox')for(const q of [0,1]){g.fillStyle=q?fc:dk;const z=m.k==='cat'?1.1:.95;g.beginPath();g.moveTo(-.1+q*.1,-.07);g.lineTo(-.075+q*.12,-.07-.19*z);g.lineTo(.02+q*.1,-.06);g.fill()}
 g.fillStyle=css(P.n,.9);g.beginPath();g.arc(k.hd*.32,-k.hr[0]*.28,.016+(m.k==='cat'?.012:0),0,TAU);g.fill();g.beginPath();g.arc(k.hd+k.hr[1]*.6,k.hr[0]*.15,k.hr[1]*.42,0,TAU);g.fill();g.restore();g.restore();
 if(P.snow&&mv>.6)for(const f of [f1,f2,f3,f4])if(f!=null&&R()<.5)prints.push({x:m.x+f*h*m.dir,y:m.y+.8,a:1,w:h*.045});
 if(st.cold)if(Math.sin(t*1.5+m.s)>.97&&R()<.35)puffs.push({x:m.x+m.dir*h*(hx+k.hd+.12),y:m.y+h*(hy+.07),a:1,r:h*.03,v:m.dir*9})}
const light=(m)=>({c:mix(P.f,P.n,.55),k:{night:.6,dusk:.45,dawn:.4,day:.16}[st.time]+(st.wx==='fog'?.18:0)});
function hare(m,t){const h=15*m.sc,L=light(m),fur=mix(P.snow?(st.time==='day'?[206,208,218]:[238,238,240]):[158,132,106],L.c,L.k*(P.snow?.6:1)),fc=css(fur),dk=css(mix(fur,P.n,.35)),u=m.hop,air=Math.sin(u*Math.PI),rot=u?Math.cos(u*Math.PI)*-.38:0,str=u?.24*air:0;g.save();g.translate(m.x,m.y);g.fillStyle=css(P.n,.16);g.beginPath();g.ellipse(0,1,h*.75,h*.1,0,0,TAU);g.fill();g.translate(0,-air*h*.75);g.scale(h*m.dir,h);g.rotate(rot);
 g.fillStyle=dk;cap(-.3,-.25,.13,-.45-str*2,-.05+air*.02,.05);cap(.3,-.3,.08,.38+str*1.6,-.05,.04);g.fillStyle=css(mix(fur,[255,255,255],.6));g.beginPath();g.arc(-.58-str*.5,-.42,.1,0,TAU);g.fill();g.fillStyle=fc;cap(-.28-str*.4,-.38,.3,.24+str*.5,-.42,.2);cap(-.26-str*.4,-.26,.18,-.2-str*2.6,-.06+air*.02,.06);cap(.24+str*.5,-.34,.09,.28+str*2,-.05,.045);
 const up=u?0:m.alert,hx=.44+str*.6,hy=-.62-up*.14;cap(.24+str*.5,-.46,.17,hx,hy,.13);cap(hx,hy,.15,hx+.14,hy+.05,.085);for(const q of [0,1]){g.fillStyle=q?fc:dk;g.save();g.translate(hx-.04,hy-.1);g.rotate(-1.75-air*.9+q*.22+(Math.sin(t*3+m.s+q)>.9?.12:0));g.beginPath();g.ellipse(.21,0,.23,.055,0,0,TAU);g.fill();g.restore()}g.fillStyle=css(P.n,.9);g.beginPath();g.arc(hx+.06,hy-.02,.025,0,TAU);g.fill();g.restore()}
function add(k,dir,x,o={}){const lane=o.lane??rr(.25,.95),sc=(.62+lane*.42)*(o.sc||1);who.push({k,dir,x:x??(dir>0?V.l-70:V.r+70),lane,sc,ph:R(),mv:1,head:0,s:R()*9,goal:'walk',left:rr(4,10),hop:0,wait:0,alert:0,wag:0,tint:mix(K[k]?.fur||[150,130,110],[80+R()*120,70+R()*90,60+R()*70],.5),stops:o.stops??(1+Math.floor(R()*3)),stag:o.stag,...o.x})}
export function visit(k,x){const opts=Object.entries(meet).filter(([n])=>n!==last&&!(n==='cat'&&(st.wx==='rain'||st.wx==='snow')));if(!opts.length)return;if(!k){let r=R()*opts.reduce((s,o)=>s+o[1],0);k=opts.find(o=>(r-=o[1])<0)?.[0]||opts[0][0]}last=k;const d=R()<.5?1:-1,at=x??(d>0?V.l-70:V.r+70),l=rr(.3,.8);
 if(k==='deer'){add(k,d,at,{lane:l,stag:true});if(R()<.75)add(k,d,at-d*rr(80,120),{lane:clamp(l+rr(-.25,.2)),sc:.9});if(R()<.4)add(k,d,at-d*rr(135,165),{lane:clamp(l+rr(-.1,.2)),sc:.6})}else if(k==='cow'){add(k,d,at,{lane:l});if(R()<.5)add(k,d,at-d*rr(110,150),{lane:clamp(l+rr(-.2,.2)),sc:R()<.5?.62:.95})}else add(k,d,at,{lane:k==='hare'?rr(.6,1):l,stops:k==='dog'?1+Math.floor(R()*2):undefined})}
function live(m,dt,t){m.y=ground(m.x)+4+m.lane*38;m.sl=0;if(m.k==='hare'){if(m.wait>0){m.wait-=dt;m.hop=0;m.alert+=((m.wait>.8?1:0)-m.alert)*dt*4;}else{const len=30*m.sc;m.hop+=dt*2.5;m.x+=m.dir*len*dt*2.5;if(m.hop>=1){m.hop=0;if(P.snow)for(const o of [-5,-3,4,7])prints.push({x:m.x+o*m.dir,y:m.y+.6,a:1,w:1});m.wait=R()<.22?rr(1.5,4.5):rr(.04,.22);if(R()<.04)m.dir*=-1}}return}
 const k=K[m.k],h=k.h*m.sc;m.left-=dt;if(m.goal==='walk'&&m.left<0&&m.stops>0&&m.x>V.l+90&&m.x<V.r-90){m.goal=R()<.62?'eat':'look';m.left=rr(3.5,8);m.stops--}else if(m.goal!=='walk'&&m.left<0){if(m.goal==='eat'&&R()<.5){m.goal='look';m.left=rr(1.5,3.5)}else{m.goal='walk';m.left=rr(5,12)}}
 m.mv+=((m.goal==='walk'?1:0)-m.mv)*Math.min(1,dt*2.6);const eat=m.goal==='eat'&&(m.k==='deer'||m.k==='cow'||m.k==='dog')?1:0;m.head+=(eat-m.head)*Math.min(1,dt*1.8);m.wag+=((m.goal==='look'?1:0)-m.wag)*dt*3;const v=k.sp*m.sc*m.mv;m.x+=m.dir*v*dt;m.ph+=v*dt*.64/(k.str*h)}
// One step in time, then draw them, the far ones first.
export function animals(ctx,dt,t){g=ctx;
 for(let i=prints.length;i--;){const p=prints[i];p.a-=dt*.022;if(p.a<=0){prints.splice(i,1);continue}g.fillStyle=css(P.low,p.a*.8);g.beginPath();g.ellipse(p.x,p.y,p.w*1.25,p.w*.5,0,0,TAU);g.fill()}
 who.sort((a,b)=>a.lane-b.lane);for(const m of who){live(m,dt,t);m.k==='hare'?hare(m,t):beast(m,t)}who=who.filter(m=>m.x>V.l-260&&m.x<V.r+260);
 for(let i=puffs.length;i--;){const p=puffs[i];p.a-=dt*.7;p.x+=p.v*dt;p.y-=4*dt;p.r+=dt*3.4;if(p.a<=0){puffs.splice(i,1);continue}g.fillStyle=`rgba(255,255,255,${p.a*.055})`;g.beginPath();g.arc(p.x,p.y,p.r,0,TAU);g.fill()}
}
