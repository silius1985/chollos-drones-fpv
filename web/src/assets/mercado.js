{
/* MERCADO */
const mk=[];
let mf='Todo';
const cats=['Todo','Drones','Gafas','Radios','Baterías','Piezas'];
$('#mkF').innerHTML=cats.map(t=>`<button class="chip${t==='Todo'?' on':''}" data-t="${t}">${t}</button>`).join('');
$('#mkF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;mf=b.dataset.t;[...$('#mkF').children].forEach(c=>c.classList.toggle('on',c===b));drawM()};
const drawM=()=>{const q=$('#mq').value.toLowerCase();
  const l=mk.filter(x=>(mf==='Todo'||x.c===mf)&&x.n.toLowerCase().includes(q)).sort((a,b)=>b.f-a.f);
  $('#mkGrid').innerHTML=!mk.length?'<p class="empty">Todavía no hay anuncios de segunda mano. Esta sección abre muy pronto, cuando activemos las cuentas de usuario.</p>':l.map(x=>`<div class="card${x.f?' pro':''}">${x.f?'<span class="tag pro" style="align-self:start">Destacado</span>':''}<h3>${esc(x.n)}</h3><div class="price">${esc(x.pr)} €</div><div class="row"><span class="tag">${esc(x.c)}</span><span class="tag">${esc(x.e)}</span></div><span class="sample">${esc(x.ci)}</span><button class="btn" data-open="buy" data-who="${esc(x.n)}">Contactar vendedor</button></div>`).join('')||'<p class="sample">No hay anuncios con ese filtro.</p>'};
$('#mq').oninput=drawM;

HOOKS.sell=()=>toast(SOON);
drawM();
}
