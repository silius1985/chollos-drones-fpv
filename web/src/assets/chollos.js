/* Chollos de la comunidad: los usuarios registrados suben ofertas, el admin las aprueba (+20 mAh),
   los demás les dan 🔥 y caducan a los 30 días. */
{
const CSEC=(window.OF||{}).sec;
const ceur=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
const host=u=>{try{return new URL(u).hostname.replace(/^www\./,'')}catch{return''}};
let UD=[],myVotes=new Set();
M.chollo=()=>`<h3 style="font-size:26px">Subir un chollo</h3><p class="sample">Pega el enlace directo de la tienda. Lo revisamos y, si está bien, se publica y ganas 20 mAh.</p>${F('Enlace de la oferta','<input id="cu1" type="url" placeholder="https://…" required>')}${F('Título','<input id="ct1" required minlength="5" maxlength="140" placeholder="Ej.: DJI O4 Air Unit Pro">')}${F('Precio ahora (€)','<input id="cp1" type="number" min="0.01" step="0.01" required>')}${F('Precio antes (€, opcional)','<input id="cw1" type="number" min="0.01" step="0.01">')}${F('Tipo','<select id="cs1"><option value="fpv">FPV y piezas</option><option value="comercial">Drones con cámara</option><option value="juguete">Drones de juguete</option></select>')}${F('Tienda (opcional)','<input id="cst1" maxlength="60">')}${F('Código de descuento (opcional)','<input id="cc1" maxlength="40">')}${F('Comentario (opcional)','<textarea id="cn1" rows="2" maxlength="300"></textarea>')}<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="ceu1" required style="width:auto;min-height:0"> La tienda envía desde la UE (sin aduanas)</label><button class="btn p">Enviar chollo</button>`;
HOOKS.chollo=async()=>{RF.need();const url=$('#cu1').value.trim(),price=+$('#cp1').value,was=$('#cw1').value?+$('#cw1').value:null;
  if(was&&was<=price)throw new Error('El precio de antes tiene que ser mayor que el de ahora');
  const row={url,title:$('#ct1').value.trim(),price,was,section:$('#cs1').value,store:$('#cst1').value.trim()||host(url)||null,code:$('#cc1').value.trim()||null,note:$('#cn1').value.trim()||null};
  const {error}=await RF.sb.from('user_deals').insert(row);if(error)throw error;
  toast('¡Gracias! Lo revisamos y, en cuanto se publique, te sumamos 20 mAh.');load()};
const card=d=>{const off=d.was?Math.round((1-d.price/d.was)*100):0,mine=RF.user&&d.user_id===RF.user.id,pend=d.status==='pendiente';
  return `<article class="deal ud${pend?' pend':''}" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="" data-fs="${esc(d.store||host(d.url))}">
  <div class="ph no"><span class="udst">${esc(d.store||host(d.url))}</span>${off>0?`<span class="off">-${off}%</span>`:''}${pend?'<span class="low">Pendiente de revisión</span>':''}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button></div>
  <div class="bd"><h3><a href="${esc(d.url)}" target="_blank" rel="noopener nofollow ugc">${esc(d.title)}</a></h3><div class="pr"><b>${ceur(d.price)}</b>${d.was?`<s>${ceur(d.was)}</s>`:''}</div>
  ${d.code?`<button class="chip udcode" type="button" data-ucode="${esc(d.code)}" title="Copiar código">🏷️ ${esc(d.code)}</button>`:''}${d.note?`<p class="sample">${esc(d.note)}</p>`:''}
  <div class="st">Lo ha subido ${esc(RF.name(d))} · ${esc(RF.when(d.published_at||d.created_at))}</div>
  <div class="row udbtns">${pend?'':`<button class="chip${myVotes.has(d.id)?' on':''}" type="button" data-uvote="${d.id}" title="Me gusta este chollo">🔥 ${d.votes||0}</button>`}<a class="btn p" href="${esc(d.url)}" target="_blank" rel="noopener nofollow ugc">Ir a la tienda</a>${mine&&!pend?`<button class="chip" type="button" data-usold="${d.id}">Agotado</button>`:''}${pend?'':`<button class="chip" type="button" data-urep="${d.id}" title="Denunciar o avisar de que ya no está">⚑</button>`}</div></div></article>`};
function draw(){const g=document.getElementById('uchoGrid');if(!g)return;
  const age=d=>(Date.now()-new Date(d.published_at||d.created_at))/36e5,sc=d=>((d.votes||0)+1)/Math.pow(age(d)+12,0.8);
  const l=UD.filter(d=>!CSEC||d.section===CSEC).sort((a,b)=>(b.status==='pendiente')-(a.status==='pendiente')||sc(b)-sc(a));
  g.innerHTML=l.map(card).join('')||'<div class="of-empty">Todavía no hay chollos de la comunidad aquí. ¿Has visto uno? Súbelo y gana 20 mAh.</div>';
  if(typeof FAV!=='undefined')FAV.paint()}
async function load(){const sb=await RF.ready;if(!sb)return;
  const since=new Date(Date.now()-30*864e5).toISOString(),sel='id,title,url,price,was,store,section,code,note,votes,status,created_at,published_at,user_id,profiles!user_deals_user_id_fkey(username)';
  const [p,m]=await Promise.all([sb.from('user_deals').select(sel).eq('status','publicado').gte('published_at',since).order('published_at',{ascending:false}).limit(120),
    RF.user?sb.from('user_deals').select(sel).eq('user_id',RF.user.id).eq('status','pendiente').limit(20):Promise.resolve({data:[]})]);
  UD=[...(m.data||[]),...(p.data||[])];myVotes=new Set();
  if(RF.user&&UD.length){const {data}=await sb.from('deal_votes').select('deal_id').in('deal_id',UD.map(d=>d.id));(data||[]).forEach(x=>myVotes.add(x.deal_id))}
  draw()}
document.addEventListener('click',async e=>{
  const c=e.target.closest('[data-ucode]');if(c){try{await navigator.clipboard.writeText(c.dataset.ucode);toast('Código copiado')}catch{toast(c.dataset.ucode)}return}
  const v=e.target.closest('[data-uvote]');if(v){try{RF.need();const id=+v.dataset.uvote,d=UD.find(x=>x.id===id);if(d&&d.user_id===RF.user.id)throw new Error('No puedes votar tu propio chollo');
      const on=myVotes.has(id);const {error}=on?await RF.sb.from('deal_votes').delete().eq('deal_id',id).eq('user_id',RF.user.id):await RF.sb.from('deal_votes').insert({deal_id:id});if(error)throw error;
      on?myVotes.delete(id):myVotes.add(id);if(d)d.votes=Math.max(0,(d.votes||0)+(on?-1:1));draw()}catch(err){toast(RF.msg(err))}return}
  const s=e.target.closest('[data-usold]');if(s){try{const {error}=await RF.sb.rpc('deal_sold_out',{item:+s.dataset.usold});if(error)throw error;toast('Marcado como agotado. ¡Gracias!');load()}catch(err){toast(RF.msg(err))}return}
  const r=e.target.closest('[data-urep]');if(r){try{await RF.report('user_deals',+r.dataset.urep)}catch(err){toast(RF.msg(err))}}});
load();RF.onUser(()=>load());
}
