/* Efectos: estelas LED de drones en el fondo, aparición al hacer scroll y contadores animados */
{
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

/* --- Estelas de luz (como un dron con LEDs en larga exposición) --- */
const cv=document.createElement('canvas');cv.id='trails';cv.setAttribute('aria-hidden','true');document.body.prepend(cv);
const cx=cv.getContext('2d');let W,H,dpr;
const COLS=['255,77,0','200,240,0','0,212,255','255,0,170','255,170,0'];
function size(){dpr=Math.min(devicePixelRatio||1,2);W=innerWidth;H=innerHeight;cv.width=W*dpr;cv.height=H*dpr;cx.setTransform(dpr,0,0,dpr,0,0)}
size();addEventListener('resize',size);
const rnd=(a,b)=>a+Math.random()*(b-a);
function trail(){const c=COLS[Math.floor(Math.random()*COLS.length)];return{c,x:rnd(-.2,1.2)*W,y:rnd(0,1)*H,a:rnd(0,Math.PI*2),v:rnd(1.6,3.2),turn:rnd(-.012,.012),w:rnd(1.2,2.6),pts:[],life:0,max:rnd(260,520)}}
const trails=Array.from({length:Math.max(4,Math.min(8,Math.round(innerWidth/220)))},trail);
function step(){
  cx.clearRect(0,0,W,H);cx.globalCompositeOperation='lighter';
  for(let i=0;i<trails.length;i++){
    const t=trails[i];t.life++;t.a+=t.turn+Math.sin(t.life/40)*.01;t.x+=Math.cos(t.a)*t.v;t.y+=Math.sin(t.a)*t.v;t.pts.push([t.x,t.y]);if(t.pts.length>90)t.pts.shift();
    const fade=Math.min(1,t.life/40,(t.max-t.life)/60);
    if(t.pts.length>2){
      for(const [blur,alpha,wm] of [[18,.10,5],[6,.35,2.2],[0,.95,1]]){
        cx.beginPath();cx.moveTo(t.pts[0][0],t.pts[0][1]);for(let k=1;k<t.pts.length;k++)cx.lineTo(t.pts[k][0],t.pts[k][1]);
        cx.strokeStyle=`rgba(${t.c},${alpha*fade})`;cx.lineWidth=t.w*wm;cx.lineCap='round';cx.lineJoin='round';cx.shadowBlur=blur;cx.shadowColor=`rgba(${t.c},${fade})`;cx.stroke();
      }
      const [hx,hy]=t.pts[t.pts.length-1];cx.beginPath();cx.arc(hx,hy,t.w*1.8,0,7);cx.fillStyle=`rgba(255,255,255,${.9*fade})`;cx.shadowBlur=14;cx.fill();
    }
    if(t.life>t.max||t.x<-300||t.x>W+300||t.y<-300||t.y>H+300)trails[i]=trail();
  }
  cx.shadowBlur=0;cx.globalCompositeOperation='source-over';
}
let run=true;document.addEventListener('visibilitychange',()=>{run=!document.hidden;if(run)loop()});
function loop(){if(!run)return;step();requestAnimationFrame(loop)}
if(reduce){for(let i=0;i<120;i++)step()}else loop();

/* --- Aparición suave al hacer scroll --- */
if(!reduce&&'IntersectionObserver' in window){
  const io=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}}),{rootMargin:'0px 0px -8% 0px'});
  const watch=()=>document.querySelectorAll('.deal:not(.rv),.vcard:not(.rv),.card:not(.rv),.srow:not(.rv),.cgrid a:not(.rv),.plan:not(.rv),.ad:not(.rv),section.band h2:not(.rv),.ph1:not(.rv)').forEach((el,i)=>{el.classList.add('rv');el.style.transitionDelay=`${(i%8)*40}ms`;io.observe(el)});
  watch();new MutationObserver(watch).observe(document.body,{childList:true,subtree:true});
}

/* --- Contadores del marcador --- */
document.querySelectorAll('.hstats b').forEach(b=>{
  const m=b.textContent.match(/^(-?)(\d+)(.*)$/);if(!m||reduce)return;const end=+m[2],t0=performance.now();
  const tick=now=>{const p=Math.min(1,(now-t0)/1200),e=1-(1-p)**3;b.textContent=m[1]+Math.round(end*e)+m[3];if(p<1)requestAnimationFrame(tick)};requestAnimationFrame(tick);
});
}
