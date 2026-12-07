{
/* COMUNIDAD */
const posts=[
 {u:'Dani Ortega',c:'#ff4d00',t:'hace 2 h',x:'Nuevo vídeo de casa en la sierra para una inmobiliaria: un único plano desde el jardín hasta el salón.',v:'Plano secuencia · 0:48',l:42},
 {u:'Marta Iglesias',c:'#0a8f7a',t:'hace 5 h',x:'¿Alguien ha probado las hélices tribladas nuevas en un 3" con 4S? Busco algo más suave para cinewhoop.',l:9},
 {u:'Iker Zubiri',c:'#1240e0',t:'ayer',x:'Primera sesión en los acantilados de Loiba. Añadido al mapa con notas sobre el viento.',v:'Dive acantilado · 1:12',l:87}];
const liked=new Set();
const drawF=()=>{$('#feed').innerHTML=posts.map((p,i)=>`<div class="post"><div class="h"><div class="av" style="background:${p.c}">${esc(p.u.split(' ').map(w=>w[0]).join(''))}</div><div><b>${esc(p.u)}</b><br><span class="sample">${esc(p.t)}</span></div></div><p>${esc(p.x)}</p>${p.v?`<div class="vid" style="background:linear-gradient(135deg,#2b4a7a,#f08a4b)">▶ ${esc(p.v)}</div>`:''}<div class="row" style="margin-top:10px"><button class="like${liked.has(i)?' on':''}" data-l="${i}">Me gusta · ${p.l+(liked.has(i)?1:0)}</button><button class="like" data-open="login">Comentar</button></div></div>`).join('')};
$('#feed').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;const i=+b.dataset.l;liked.has(i)?liked.delete(i):liked.add(i);drawF()});
$('#compose').onsubmit=e=>{e.preventDefault();const t=$('#ct').value.trim();if(!t)return;posts.unshift({u:'Tú',c:'#121418',t:'ahora',x:t,l:0});liked.clear();$('#ct').value='';drawF()};

drawF();
}
