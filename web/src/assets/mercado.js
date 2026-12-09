/* Segunda mano entre pilotos: anuncios con hasta 3 fotos, editables, que caducan a los 30 días sin actualizar */
{
const cats=['Todo','Drones','Gafas','Radios','Baterías','Piezas','Otros'];
const DAY=864e5,MAXPH=3;
let mk=[],mf='Todo',loaded=false,pend=[];
let curAd=null;
const left=x=>Math.max(0,30-Math.floor((Date.now()-new Date(x.updated_at||x.created_at))/DAY));
const mine=x=>!!(RF.user&&x.user_id===RF.user.id);
const pathOf=u=>(String(u).match(/\/object\/public\/anuncios\/(.+)$/)||[])[1];
async function load(){const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('listings').select('id,title,category,price,city,condition,description,status,photos,created_at,updated_at,user_id,profiles!listings_user_id_fkey(username)').in('status',['publicado','vendido']).order('updated_at',{ascending:false}).limit(300);
  mk=data||[];loaded=true;drawM()}
$('#mkF').innerHTML=cats.map(t=>`<button class="chip${t==='Todo'?' on':''}" data-t="${t}">${t}</button>`).join('');
$('#mkF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;mf=b.dataset.t;[...$('#mkF').children].forEach(c=>c.classList.toggle('on',c===b));drawM()};
const card=x=>{const sold=x.status==='vendido',ph=x.photos||[];
  return `<div class="card mkc${sold?' sold':''}" id="anuncio-${x.id}" data-ad="${x.id}" data-fk="segunda-mano:${x.id}" data-fkind="segunda-mano" data-ft="${esc(x.title)}" data-fp="${x.price}" data-fu="${esc(location.pathname)}#anuncio-${x.id}" data-fs="${esc(RF.name(x))}${x.city?' · '+esc(x.city):''}">
  <div class="mkimg">${ph[0]?`<img src="${esc(ph[0])}" alt="" loading="lazy">`:'<span class="mkno">📦</span>'}${ph.length>1?`<span class="mkn">📷 ${ph.length}</span>`:''}${sold?'<span class="mksold">Vendido</span>':''}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button></div>
  <div class="mkb"><div class="price">${esc(Number(x.price).toLocaleString('es-ES'))} €</div><h3>${esc(x.title)}</h3><p class="sample">${esc(x.city||'')}${x.condition?' · '+esc(x.condition):''}</p>${mine(x)?`<p class="mkexp">Tu anuncio · caduca en ${left(x)} días</p>`:''}</div></div>`};
const drawM=()=>{if(!loaded)return;const q=$('#mq').value.toLowerCase();
  const l=mk.filter(x=>(mf==='Todo'||x.category===mf)&&(x.title+' '+(x.city||'')+' '+(x.description||'')).toLowerCase().includes(q));
  $('#mkGrid').innerHTML=!mk.length?'<p class="empty">Todavía no hay anuncios de segunda mano. ¡Publica el primero, es gratis!</p>':!l.length?'<p class="empty">No hay anuncios con ese filtro.</p>':l.map(card).join('');
  const h=location.hash.match(/^#anuncio-(\d+)/);if(h&&!drawM.done){drawM.done=1;const x=mk.find(i=>i.id==h[1]);if(x)openM('ad',x)}};
$('#mq').oninput=drawM;
$('#mkGrid').addEventListener('click',e=>{if(e.target.closest('.fav'))return;const c=e.target.closest('[data-ad]');if(!c)return;const x=mk.find(i=>i.id==c.dataset.ad);if(x)openM('ad',x)});

/* Ficha del anuncio */
M.ad=x=>{const ph=x.photos||[],own=mine(x);
  return `${ph.length?`<div class="mkgal">${ph.map(u=>`<img src="${esc(u)}" alt="">`).join('')}</div>`:''}
  <div class="price" style="font-size:28px">${esc(Number(x.price).toLocaleString('es-ES'))} €${x.status==='vendido'?' <span class="tag">Vendido</span>':''}</div>
  <h3 style="font-size:22px;margin:0">${esc(x.title)}</h3>
  <p class="sample" style="margin:0">${esc(x.category)} · ${esc(x.condition||'')} · ${esc(x.city||'')} · ${esc(RF.name(x))}</p>
  ${x.description?`<p style="white-space:pre-wrap;margin:0">${esc(x.description)}</p>`:''}
  ${own?`<p class="mkexp">Caduca en ${left(x)} días si no lo renuevas o lo editas.</p><div class="row" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn" data-mk="edit">Editar</button><button type="button" class="btn" data-mk="renew">Renovar 30 días</button><button type="button" class="btn" data-mk="${x.status==='vendido'?'reopen':'sold'}">${x.status==='vendido'?'Volver a poner a la venta':'Marcar como vendido'}</button><button type="button" class="btn" data-mk="del">Borrar</button></div>`
  :`<p class="sample" style="margin:0">Paga siempre en mano o con un método con protección al comprador. Nunca envíes dinero por adelantado a desconocidos.</p><div class="row" style="gap:8px"><button class="btn p">Escribir al vendedor</button><button type="button" class="btn" data-mk="rep">⚑ Denunciar</button></div>`}`};
HOOKS.ad=x=>{RF.need();setTimeout(()=>openM('buy',x));return false};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-mk]');if(!b||!$('#modal').classList.contains('on'))return;
  const x=curAd;if(!x)return;const sb=RF.sb;
  try{const a=b.dataset.mk;
    if(a==='edit'){openM('sell',x);return}
    if(a==='rep'){await RF.report('listings',x.id);return}
    if(a==='renew'){const {error}=await sb.from('listings').update({updated_at:new Date().toISOString()}).eq('id',x.id);if(error)throw error;toast('Renovado: otros 30 días');}
    if(a==='sold'||a==='reopen'){const {error}=await sb.from('listings').update({status:a==='sold'?'vendido':'publicado'}).eq('id',x.id);if(error)throw error;toast(a==='sold'?'Marcado como vendido':'Otra vez a la venta');}
    if(a==='del'){if(!confirm('¿Borrar el anuncio y sus fotos?'))return;const {error}=await sb.from('listings').delete().eq('id',x.id);if(error)throw error;
      const ps=(x.photos||[]).map(pathOf).filter(Boolean);if(ps.length)await sb.storage.from('anuncios').remove(ps).catch(()=>{});toast('Anuncio borrado');}
    closeM();load()}catch(err){toast(RF.msg(err))}});
M.buy=x=>`<h3 style="font-size:26px">Mensaje al vendedor</h3><p class="sample">${esc(x.title)} · ${esc(RF.name(x))}</p>${F('Mensaje','<textarea id="bm" rows="4" required maxlength="2000">Hola, ¿sigue disponible?</textarea>')}<p class="sample" style="margin:0">Paga siempre en mano o con un método con protección al comprador. Nunca envíes dinero por adelantado a desconocidos.</p><button class="btn p">Enviar</button>`;
HOOKS.buy=x=>RF.message(x.user_id,$('#bm').value.trim(),x.id);

/* Publicar o editar, con hasta 3 fotos comprimidas en el móvil */
async function shrink(file){
  const img=await createImageBitmap(file);
  for(const [max,q] of [[1280,.8],[1280,.65],[960,.6],[800,.5]]){
    const k=Math.min(1,max/Math.max(img.width,img.height)),c=document.createElement('canvas');c.width=Math.round(img.width*k);c.height=Math.round(img.height*k);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);
    let b=await new Promise(r=>c.toBlob(r,'image/webp',q));if(!b||b.type!=='image/webp')b=await new Promise(r=>c.toBlob(r,'image/jpeg',q));
    if(b&&b.size<=500*1024)return b}
  throw new Error('La foto es demasiado grande.')}
const drawPh=()=>{const el=$('#mkph');if(!el)return;
  el.innerHTML=pend.map((p,i)=>`<div class="mkt"><img src="${esc(p.url||p.prev)}" alt=""><button type="button" data-rmph="${i}" aria-label="Quitar foto">✕</button></div>`).join('')+(pend.length<MAXPH?`<label class="mkadd">📷<span>Añadir foto</span><input type="file" accept="image/*" multiple hidden id="mkfile"></label>`:'');
  const f=$('#mkfile');if(f)f.onchange=async()=>{for(const file of [...f.files].slice(0,MAXPH-pend.length)){try{const blob=await shrink(file);pend.push({blob,prev:URL.createObjectURL(blob)})}catch(err){toast(RF.msg(err))}}drawPh()}};
document.addEventListener('click',e=>{const r=e.target.closest('[data-rmph]');if(r){pend.splice(+r.dataset.rmph,1);drawPh()}});
M.sell=x=>{x=x&&x.id?x:null;pend=x?(x.photos||[]).map(url=>({url})):[];setTimeout(drawPh);
  return `<h3 style="font-size:26px">${x?'Editar anuncio':'Publicar anuncio'}</h3>
  <div class="mkph" id="mkph"></div><p class="sample" style="margin:0">Hasta ${MAXPH} fotos. El anuncio se borra solo si pasan 30 días sin renovarlo ni editarlo.</p>
  ${F('Título',`<input id="sn" required minlength="3" maxlength="100" value="${esc(x?.title||'')}">`)}
  ${F('Categoría',`<select id="sc">${cats.slice(1).map(c=>`<option${x?.category===c?' selected':''}>${c}</option>`).join('')}</select>`)}
  ${F('Precio (€)',`<input id="sp" type="number" min="0" max="99999" step="1" required value="${x?Number(x.price):''}">`)}
  ${F('Estado',`<select id="se">${['Nuevo','Como nuevo','Buen estado','Usado','Para piezas'].map(c=>`<option${x?.condition===c?' selected':''}>${c}</option>`).join('')}</select>`)}
  ${F('Ciudad',`<input id="si" required maxlength="60" value="${esc(x?.city||'')}">`)}
  ${F('Descripción',`<textarea id="sd" rows="4" maxlength="1500">${esc(x?.description||'')}</textarea>`)}
  <button class="btn p">${x?'Guardar cambios':'Publicar'}</button>`};
HOOKS.sell=async x=>{RF.need();x=x&&x.id?x:null;const sb=RF.sb,uid=RF.user.id,photos=[];
  for(const p of pend){if(p.url){photos.push(p.url);continue}
    const path=`${uid}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${p.blob.type==='image/webp'?'webp':'jpg'}`;
    const {error}=await sb.storage.from('anuncios').upload(path,p.blob,{contentType:p.blob.type,upsert:false});if(error)throw error;
    photos.push(sb.storage.from('anuncios').getPublicUrl(path).data.publicUrl)}
  const row={title:$('#sn').value.trim(),category:$('#sc').value,price:+$('#sp').value,condition:$('#se').value,city:$('#si').value.trim(),description:$('#sd').value.trim()||null,photos};
  const q=x?sb.from('listings').update(row).eq('id',x.id):sb.from('listings').insert(row);
  const {data,error}=await q.select('status').single();if(error)throw error;
  if(x){const gone=(x.photos||[]).filter(u=>!photos.includes(u)).map(pathOf).filter(Boolean);if(gone.length)sb.storage.from('anuncios').remove(gone).catch(()=>{})}
  toast(data.status==='pendiente'?'Anuncio recibido: lo revisaremos antes de publicarlo':x?'Cambios guardados':'Anuncio publicado');load()};
document.addEventListener('click',e=>{if(e.target.closest('[data-open="sell"]')&&!RF.user){e.stopImmediatePropagation();e.preventDefault();openM('login','registro');toast('Crea una cuenta gratis para publicar anuncios.')}},true);
/* recuerda qué anuncio está abierto para los botones de la ficha */
const _M=M.ad;M.ad=x=>{curAd=x;return _M(x)};
RF.onUser(()=>drawM());
load();
}
