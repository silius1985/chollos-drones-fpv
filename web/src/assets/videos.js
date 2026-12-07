/* Vídeos FPV: los pilotos pegan un enlace de YouTube o Vimeo; el vídeo se carga al pulsar (más rápido y sin cookies). */
{
const TYPES=['Freestyle','Cinematic','Racing','Long range','Tiny whoop','Bando'];
const GR=['#2b4a7a,#f08a4b','#1b5e4a,#c8f000','#4a2b7a,#ff4d00','#7a2b3d,#ffb347','#123a5a,#5ec8ff','#3a3a3a,#ff4d00'];
const vids=[];
let vf='Todos';const liked=new Set();
const embed=u=>{let m=u.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);if(m)return{src:`https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1`,thumb:`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`};m=u.match(/vimeo\.com\/(?:video\/)?(\d+)/);if(m)return{src:`https://player.vimeo.com/video/${m[1]}?autoplay=1`};return null};
function draw(){
  const q=$('#vq').value.trim().toLowerCase(),so=$('#vsort').value;
  const l=vids.map((v,i)=>({...v,i})).filter(v=>(vf==='Todos'||v.k===vf)&&(v.t+v.u+v.s).toLowerCase().includes(q)).sort(so==='new'?(a,b)=>a.d-b.d:(a,b)=>(b.l+liked.has(b.i))-(a.l+liked.has(a.i)));
  $('#vidGrid').innerHTML=!vids.length?'<p class="empty">Todavía no hay vídeos. Esta sección abre muy pronto, cuando activemos las cuentas de usuario.</p>':l.map(v=>{const e=v.url&&embed(v.url);return `<article class="vcard"><button class="vthumb" data-play="${v.i}" aria-label="Reproducir ${esc(v.t)}" style="background:${e&&e.thumb?`#000 url('${e.thumb}') center/cover`:`linear-gradient(135deg,${GR[v.i%GR.length]})`}"><span class="vplay">▶</span>${v.dur?`<span class="vdur">${esc(v.dur)}</span>`:''}<span class="vkind">${esc(v.k)}</span></button><div class="vbody"><h3>${esc(v.t)}</h3><div class="sample">${esc(v.u)} · ${esc(v.s)} · ${v.d===0?'ahora':v.d===1?'ayer':`hace ${v.d} días`}</div><div class="row" style="margin-top:8px"><button class="like${liked.has(v.i)?' on':''}" data-vl="${v.i}">Me gusta · ${v.l+(liked.has(v.i)?1:0)}</button></div></div></article>`}).join('')||'<p class="sample">No hay vídeos con este filtro todavía. ¡Sube el primero!</p>';
}
$('#vidF').innerHTML=['Todos',...TYPES].map(t=>`<button class="chip${t==='Todos'?' on':''}" data-vt="${t}">${t==='Todos'?'Todos':t}</button>`).join('');
$('#vidF').onclick=e=>{const b=e.target.closest('[data-vt]');if(!b)return;vf=b.dataset.vt;[...$('#vidF').children].forEach(c=>c.classList.toggle('on',c===b));draw()};
$('#vq').oninput=draw;$('#vsort').onchange=draw;
$('#vidGrid').addEventListener('click',e=>{
  const lk=e.target.closest('[data-vl]');if(lk){const i=+lk.dataset.vl;liked.has(i)?liked.delete(i):liked.add(i);draw();return}
  const p=e.target.closest('[data-play]');if(!p)return;const v=vids[+p.dataset.play],em=v.url&&embed(v.url);
  if(em){p.outerHTML=`<iframe class="vframe" src="${esc(em.src)}" title="${esc(v.t)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`}else toast('Vídeo de ejemplo: en la web real aquí se reproduce el vídeo del piloto');
});
HOOKS.video=()=>toast(SOON);
draw();
}
