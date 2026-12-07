{
/* MERCADO */
const mk=[
 {n:'DJI Goggles 3',c:'Gafas',pr:390,ci:'Madrid',e:'Como nuevo',f:1},
 {n:'Freestyle 5" 6S montado',c:'Drones',pr:260,ci:'Valencia',e:'Buen estado',f:1},
 {n:'Radiomaster Boxer ELRS',c:'Radios',pr:120,ci:'Bilbao',e:'Como nuevo',f:0},
 {n:'Pack 4 baterías 6S 1300 mAh',c:'Baterías',pr:70,ci:'Sevilla',e:'30 ciclos',f:0},
 {n:'Cinewhoop 3" con cámara 4K',c:'Drones',pr:310,ci:'Barcelona',e:'Buen estado',f:0},
 {n:'Motores 2207 1750KV (x4)',c:'Piezas',pr:55,ci:'Zaragoza',e:'Usados',f:0},
 {n:'Walksnail Avatar Goggles X',c:'Gafas',pr:340,ci:'Málaga',e:'Buen estado',f:0},
 {n:'Frame 5" carbono + hélices',c:'Piezas',pr:35,ci:'Murcia',e:'Nuevo',f:0}];
let mf='Todo';
const cats=['Todo','Drones','Gafas','Radios','Baterías','Piezas'];
$('#mkF').innerHTML=cats.map(t=>`<button class="chip${t==='Todo'?' on':''}" data-t="${t}">${t}</button>`).join('');
$('#mkF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;mf=b.dataset.t;[...$('#mkF').children].forEach(c=>c.classList.toggle('on',c===b));drawM()};
const drawM=()=>{const q=$('#mq').value.toLowerCase();
  const l=mk.filter(x=>(mf==='Todo'||x.c===mf)&&x.n.toLowerCase().includes(q)).sort((a,b)=>b.f-a.f);
  $('#mkGrid').innerHTML=l.map(x=>`<div class="card${x.f?' pro':''}">${x.f?'<span class="tag pro" style="align-self:start">Destacado</span>':''}<h3>${esc(x.n)}</h3><div class="price">${esc(x.pr)} €</div><div class="row"><span class="tag">${esc(x.c)}</span><span class="tag">${esc(x.e)}</span></div><span class="sample">${esc(x.ci)}</span><button class="btn" data-open="buy" data-who="${esc(x.n)}">Contactar vendedor</button></div>`).join('')||'<p class="sample">No hay anuncios con ese filtro.</p>'};
$('#mq').oninput=drawM;

HOOKS.sell=()=>{mk.unshift({n:$('#sn').value,c:$('#sc').value,pr:+$('#sp').value,ci:$('#si').value,e:'Publicado ahora',f:$('#sf').checked?1:0});mf='Todo';[...$('#mkF').children].forEach(c=>c.classList.toggle('on',c.dataset.t==='Todo'));drawM();toast('Anuncio publicado')};
drawM();
}
