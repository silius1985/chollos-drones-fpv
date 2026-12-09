/* Segunda mano entre pilotos (anuncios guardados en la base de datos) */
{
const cats=['Todo','Drones','Gafas','Radios','Baterías','Piezas','Otros'];
let mk=[],mf='Todo',loaded=false;
async function load(){const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('listings').select('id,title,category,price,city,condition,description,status,created_at,user_id,profiles!listings_user_id_fkey(username)').in('status',['publicado','vendido']).order('created_at',{ascending:false}).limit(300);
  mk=data||[];loaded=true;drawM()}
$('#mkF').innerHTML=cats.map(t=>`<button class="chip${t==='Todo'?' on':''}" data-t="${t}">${t}</button>`).join('');
$('#mkF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;mf=b.dataset.t;[...$('#mkF').children].forEach(c=>c.classList.toggle('on',c===b));drawM()};
const drawM=()=>{if(!loaded)return;const q=$('#mq').value.toLowerCase();
  const l=mk.filter(x=>(mf==='Todo'||x.category===mf)&&(x.title+' '+(x.city||'')).toLowerCase().includes(q));
  $('#mkGrid').innerHTML=!mk.length?'<p class="empty">Todavía no hay anuncios de segunda mano. ¡Publica el primero, es gratis!</p>':!l.length?'<p class="empty">No hay anuncios con ese filtro.</p>':l.map(x=>`<div class="card${x.status==='vendido'?' sold':''}" id="anuncio-${x.id}" data-fk="segunda-mano:${x.id}" data-fkind="segunda-mano" data-ft="${esc(x.title)}" data-fp="${x.price}" data-fu="${esc(location.pathname)}#anuncio-${x.id}" data-fs="${esc(RF.name(x))}${x.city?' · '+esc(x.city):''}" style="position:relative"><button class="fav" type="button" aria-label="Guardar en favoritos" style="position:absolute;top:10px;right:10px">♡</button>${x.status==='vendido'?'<span class="tag" style="align-self:start">Vendido</span>':''}<h3>${esc(x.title)}</h3><div class="price">${esc(Number(x.price).toLocaleString('es-ES'))} €</div><div class="row"><span class="tag">${esc(x.category)}</span>${x.condition?`<span class="tag">${esc(x.condition)}</span>`:''}</div>${x.description?`<p class="sample">${esc(x.description.slice(0,180))}</p>`:''}<span class="sample">${esc(x.city||'')} · ${esc(RF.name(x))} · ${esc(RF.when(x.created_at))}</span>${RF.user&&x.user_id===RF.user.id?(x.status==='publicado'?`<button class="btn" data-sold="${x.id}">Marcar como vendido</button>`:''):(x.status==='publicado'?`<button class="btn" data-buy="${x.id}">Contactar vendedor</button>`:'')}<button class="chip" data-mrep="${x.id}" style="align-self:end" title="Denunciar">⚑</button></div>`).join('')};
$('#mq').oninput=drawM;
$('#mkGrid').addEventListener('click',async e=>{try{
  const b=e.target.closest('[data-buy]');if(b){RF.need();const x=mk.find(i=>i.id==b.dataset.buy);openM('buy',x);return}
  const s=e.target.closest('[data-sold]');if(s){const {error}=await RF.sb.from('listings').update({status:'vendido'}).eq('id',+s.dataset.sold);if(error)throw error;toast('Marcado como vendido');load();return}
  const r=e.target.closest('[data-mrep]');if(r)await RF.report('listings',+r.dataset.mrep)}catch(err){toast(RF.msg(err))}});
M.buy=x=>`<h3 style="font-size:26px">Mensaje al vendedor</h3><p class="sample">${esc(x.title)} · ${esc(RF.name(x))}</p>${F('Mensaje','<textarea id="bm" rows="4" required maxlength="2000">Hola, ¿sigue disponible?</textarea>')}<p class="sample" style="margin:0">Paga siempre en mano o con un método con protección al comprador. Nunca envíes dinero por adelantado a desconocidos.</p><button class="btn p">Enviar</button>`;
HOOKS.buy=x=>RF.message(x.user_id,$('#bm').value.trim(),x.id);
M.sell=()=>`<h3 style="font-size:26px">Publicar anuncio</h3>${F('Título','<input id="sn" required minlength="3" maxlength="100">')}${F('Categoría',`<select id="sc">${cats.slice(1).map(c=>`<option>${c}</option>`).join('')}</select>`)}${F('Precio (€)','<input id="sp" type="number" min="0" max="99999" step="1" required>')}${F('Estado','<select id="se"><option>Nuevo</option><option>Como nuevo</option><option>Buen estado</option><option>Usado</option><option>Para piezas</option></select>')}${F('Ciudad','<input id="si" required maxlength="60">')}${F('Descripción','<textarea id="sd" rows="3" maxlength="1500"></textarea>')}<button class="btn p">Publicar</button>`;
HOOKS.sell=async()=>{RF.need();const {data,error}=await RF.sb.from('listings').insert({title:$('#sn').value.trim(),category:$('#sc').value,price:+$('#sp').value,condition:$('#se').value,city:$('#si').value.trim(),description:$('#sd').value.trim()||null}).select('status').single();
  if(error)throw error;toast(data.status==='publicado'?'Anuncio publicado':'Anuncio recibido: lo revisaremos antes de publicarlo');load()};
document.addEventListener('click',e=>{if(e.target.closest('[data-open="sell"]')&&!RF.user){e.stopImmediatePropagation();e.preventDefault();openM('login','registro');toast('Crea una cuenta gratis para publicar anuncios.')}},true);
RF.onUser(()=>drawM());
load();
}
