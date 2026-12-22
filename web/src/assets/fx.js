/* Efectos: estelas LED de drones en el fondo, aparición al hacer scroll y contadores animados */
{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches,small=innerWidth<=760;

/* --- Estelas de luz (como un dron con LEDs en larga exposición) --- */
/* Logo gigante difuminado en el fondo (hélice y radar animados) */
{const src=document.querySelector('.nav .lg');if(src&&!small){const w=document.createElement('div');w.className='bglogo';w.setAttribute('aria-hidden','true');const c=src.cloneNode(true);c.removeAttribute('width');c.removeAttribute('height');w.appendChild(c);document.body.prepend(w)}}
if(!small){
const cv=document.createElement('canvas');cv.id='trails';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
const cx=cv.getContext('2d');let W,H,dpr;
const COLS=['255,77,0','200,240,0','0,212,255','255,0,170','255,170,0'];
function size(){dpr=innerWidth<700?1:Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0)}
size();addEventListener('resize',()=>{if(innerWidth!==W||Math.abs(innerHeight-H)>150)size()});
const rnd=(a,b)=>a+Math.random()*(b-a);
/* Dron visto desde arriba: brazos en X, hélices girando y LEDs encendidos.
   yaw = hacia dónde apunta el morro; sx = "volteo" (1 normal, -1 boca abajo) para flips y loops; k = escala por profundidad */
function drone(x,y,yaw,S,c,f,life,sx,k){
  S*=k;cx.save();cx.translate(x,y);cx.rotate(yaw+Math.PI/2);cx.scale(sx,1);cx.globalAlpha=f*.85;cx.shadowBlur=0;cx.globalCompositeOperation='source-over';
  const arm=S*.62;cx.lineCap='round';
  cx.strokeStyle='#5d6676';cx.lineWidth=S*.17;cx.beginPath();cx.moveTo(-arm,-arm);cx.lineTo(arm,arm);cx.moveTo(arm,-arm);cx.lineTo(-arm,arm);cx.stroke();
  cx.strokeStyle='#aab3c2';cx.lineWidth=S*.05;cx.stroke();
  for(const [mx,my] of [[-arm,-arm],[arm,-arm],[-arm,arm],[arm,arm]]){
    cx.beginPath();cx.arc(mx,my,S*.46,0,7);cx.fillStyle='rgba(220,228,240,.20)';cx.fill();
    cx.save();cx.translate(mx,my);cx.rotate(life*.9*(mx*my>0?1:-1));cx.strokeStyle='rgba(240,244,250,.85)';cx.lineWidth=S*.07;cx.beginPath();cx.moveTo(-S*.44,0);cx.lineTo(S*.44,0);cx.stroke();cx.restore();
    cx.beginPath();cx.arc(mx,my,S*.1,0,7);cx.fillStyle='#0b0d10';cx.fill();
  }
  cx.fillStyle=sx<0?'#1a1e25':'#2a303a';cx.strokeStyle='#ff4d00';cx.lineWidth=S*.07;cx.beginPath();cx.roundRect?cx.roundRect(-S*.22,-S*.36,S*.44,S*.72,S*.1):cx.rect(-S*.22,-S*.36,S*.44,S*.72);cx.fill();cx.stroke();
  if(sx>0){cx.fillStyle='#0b0d10';cx.beginPath();cx.arc(0,-S*.3,S*.09,0,7);cx.fill()}
  cx.globalCompositeOperation='lighter';
  for(const [lx,ly,col] of [[-arm,-arm,'255,255,255'],[arm,-arm,'255,255,255'],[-arm,arm,c],[arm,arm,c]]){cx.beginPath();cx.arc(lx,ly*1.08,S*.12,0,7);cx.fillStyle=`rgba(${col},1)`;cx.shadowBlur=S*.9;cx.shadowColor=`rgba(${col},1)`;cx.fill()}
  cx.restore();
}
/* Maniobras de freestyle */
const MANS=['loop','trippy','flip','orbit','dive','loop','trippy','roll'];
function newMan(t){
  const type=Math.random()<.45?'cruise':MANS[Math.floor(Math.random()*MANS.length)];
  const m={type,t:0};
  if(type==='cruise'){m.dur=rnd(60,140);m.turn=rnd(-.02,.02)}
  if(type==='loop'){m.dur=rnd(70,95);m.r=rnd(45,80);m.dir=Math.random()<.5?1:-1;m.cx=t.x+Math.cos(t.a+m.dir*Math.PI/2)*m.r;m.cy=t.y+Math.sin(t.a+m.dir*Math.PI/2)*m.r;m.a0=Math.atan2(t.y-m.cy,t.x-m.cx)}
  if(type==='orbit'){m.dur=rnd(110,160);m.r=rnd(90,150);m.dir=Math.random()<.5?1:-1;m.cx=t.x+Math.cos(t.a+m.dir*Math.PI/2)*m.r;m.cy=t.y+Math.sin(t.a+m.dir*Math.PI/2)*m.r;m.a0=Math.atan2(t.y-m.cy,t.x-m.cx)}
  if(type==='trippy'){m.dur=rnd(70,110);m.spin=rnd(.22,.34)*(Math.random()<.5?1:-1)}
  if(type==='flip'||type==='roll'){m.dur=type==='flip'?36:48}
  if(type==='dive'){m.dur=rnd(60,80)}
  return m;
}
function fly(t){
  const m=t.m;m.t++;const p=Math.min(1,m.t/m.dur);t.sx=1;t.k=1;t.yaw=t.a;
  if(m.type==='cruise'){t.a+=m.turn+Math.sin(t.life/30)*.006;t.x+=Math.cos(t.a)*t.v;t.y+=Math.sin(t.a)*t.v}
  else if(m.type==='loop'||m.type==='orbit'){
    const ang=m.a0+m.dir*p*Math.PI*2;t.x=m.cx+Math.cos(ang)*m.r;t.y=m.cy+Math.sin(ang)*m.r;t.a=ang+m.dir*Math.PI/2;t.yaw=t.a;
    if(m.type==='loop'){t.k=1+.45*Math.sin(p*Math.PI);t.sx=Math.cos(p*Math.PI*2)>=-.2?1:-1} /* sube hacia la cámara y pasa boca abajo arriba del loop */
  }
  else if(m.type==='trippy'){t.spinA=(t.spinA||t.a)+m.spin;t.yaw=t.spinA;t.x+=Math.cos(t.a)*t.v*.45;t.y+=Math.sin(t.a)*t.v*.45+.35;t.k=1-.12*Math.sin(p*Math.PI)}
  else if(m.type==='flip'){t.sx=Math.cos(p*Math.PI*2);t.x+=Math.cos(t.a)*t.v*.6;t.y+=Math.sin(t.a)*t.v*.6;t.k=1+.15*Math.sin(p*Math.PI)}
  else if(m.type==='roll'){t.sx=Math.cos(p*Math.PI*2);t.a+=.01;t.x+=Math.cos(t.a)*t.v*1.1;t.y+=Math.sin(t.a)*t.v*1.1}
  else if(m.type==='dive'){t.k=1-.45*Math.sin(p*Math.PI);t.x+=Math.cos(t.a)*t.v*1.7;t.y+=Math.sin(t.a)*t.v*1.7}
  if(Math.abs(t.sx)<.08)t.sx=t.sx<0?-.08:.08;
  if(p>=1){if(m.type==='trippy')t.a=t.spinA%(Math.PI*2);t.spinA=null;t.m=newMan(t)}
}
function trail(){const c=COLS[Math.floor(Math.random()*COLS.length)];const t={s:rnd(20,29),c,x:rnd(.1,.9)*W,y:rnd(.15,.85)*H,a:rnd(0,Math.PI*2),v:rnd(2,3.2),w:rnd(1.2,2.4),pts:[],life:0,max:rnd(700,1200)};t.m=newMan(t);return t}
const PASSES=innerWidth<700?[[0,.14,3.2],[0,.85,1]]:[[8,.12,3.5],[0,.85,1]];
const trails=Array.from({length:innerWidth<700?3:Math.min(5,Math.round(innerWidth/300))},trail);
function step(){
  cx.clearRect(0,0,W,H);cx.globalCompositeOperation='lighter';
  for(let i=0;i<trails.length;i++){
    const t=trails[i];t.life++;
    /* vuelve hacia el centro si se acerca al borde */
    if(t.m.type==='cruise'){const dx=W/2-t.x,dy=H/2-t.y;if(t.x<60||t.x>W-60||t.y<80||t.y>H-60){const want=Math.atan2(dy,dx);let d=want-t.a;d=Math.atan2(Math.sin(d),Math.cos(d));t.a+=d*.05}}
    fly(t);t.pts.push([t.x,t.y]);if(t.pts.length>110)t.pts.shift();
    const fade=Math.max(0,Math.min(1,t.life/40,(t.max-t.life)/60));
    if(t.pts.length>2){
      cx.globalCompositeOperation='lighter';
      for(const [blur,alpha,wm] of PASSES){
        cx.beginPath();cx.moveTo(t.pts[0][0],t.pts[0][1]);for(let k=1;k<t.pts.length;k++)cx.lineTo(t.pts[k][0],t.pts[k][1]);
        cx.strokeStyle=`rgba(${t.c},${alpha*fade})`;cx.lineWidth=t.w*wm;cx.lineCap='round';cx.lineJoin='round';cx.shadowBlur=blur;cx.shadowColor=`rgba(${t.c},${fade})`;cx.stroke();
      }
      drone(t.x,t.y,t.yaw,t.s,t.c,fade,t.life,t.sx,t.k);
    }
    if(t.life>t.max||t.x<-400||t.x>W+400||t.y<-400||t.y>H+400)trails[i]=trail();
  }
  cx.shadowBlur=0;cx.globalCompositeOperation='source-over';
}
let run=true;document.addEventListener('visibilitychange',()=>{run=!document.hidden;if(run)loop()});
/* mientras se reproduce un vídeo se para el fondo animado para que el vídeo vaya fluido */
function loop(){if(!run)return;if(document.body.classList.contains('vplaying')){cx.clearRect(0,0,W,H);setTimeout(loop,500);return}step();requestAnimationFrame(loop)}
if(reduce){for(let i=0;i<120;i++)step()}else loop();

}
/* --- Aparición suave al hacer scroll --- */
if(!reduce&&!small&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  const watch=()=>document.querySelectorAll('.vcard:not(.rv),.card:not(.rv),.cgrid a:not(.rv),.plan:not(.rv),.ad:not(.rv),section.band h2:not(.rv),.ph1:not(.rv)').forEach((el,i)=>{el.classList.add('rv');el.style.transitionDelay=`${(i%8)*40}ms`;io.observe(el)});
  watch();new MutationObserver(watch).observe(document.body,{childList:true,subtree:true});
}

/* --- Contadores del marcador --- */
document.querySelectorAll('.hstats b').forEach(b=>{
  const m=b.textContent.match(/^(-?)(\d+)(.*)$/);if(!m||reduce)return;const end=+m[2],t0=performance.now();
  const tick=now=>{const p=Math.min(1,(now-t0)/1200),e=1-(1-p)**3;b.textContent=m[1]+Math.round(end*e)+m[3];if(p<1)requestAnimationFrame(tick)};requestAnimationFrame(tick);
});
}
