/* Panel de administración de RadarFPV: moderación, denuncias, camisetas y usuarios. Solo para cuentas admin. */
{
const T={videos:'Vídeos',spots:'Spots',listings:'Segunda mano',events:'Eventos',posts:'Comunidad'};
const SEL={videos:'id,title,kind,url,source,status,created_at,user_id,profiles(username)',spots:'id,name,place,country,lat,lon,notes,zone_info,status,created_at,user_id,profiles(username)',listings:'id,title,price,city,description,status,created_at,user_id,profiles(username)',events:'id,title,starts_on,place,url,status,created_at,user_id,profiles(username)',posts:'id,body,status,created_at,user_id,profiles(username)'};
const box=$('#adm');let tab='pendiente';
const title=(t,x)=>t==='videos'?`${x.title} · <a href="${esc(x.url)}" target="_blank" rel="noopener">ver vídeo</a>`:t==='spots'?`${esc(x.name)} (${esc(x.place||'')}, ${esc(x.country)}) · <a href="https://drones.enaire.es/?lat=${x.lat}&lon=${x.lon}" target="_blank" rel="noopener">${x.lat.toFixed(4)}, ${x.lon.toFixed(4)}</a>${x.zone_info?'<br><small>'+esc(x.zone_info)+'</small>':''}`:t==='listings'?`${esc(x.title)} · ${esc(x.price)} € · ${esc(x.city||'')}`:t==='events'?`${esc(x.title)} · ${esc(x.starts_on)} · ${esc(x.place)}`:esc((x.body||'').slice(0,240));
async function itemsWith(status){const sb=RF.sb;const out=[];
  for(const t of Object.keys(T)){const {data,error}=await sb.from(t).select(SEL[t]).eq('status',status).order('created_at',{ascending:false}).limit(100);if(error)throw error;(data||[]).forEach(x=>out.push([t,x]))}
  return out}
async function render(){if(!RF.profile?.is_admin){box.innerHTML='<p class="empty">Esta página es solo para administradores. Entra con tu cuenta de administrador.</p>';return}
  box.innerHTML='<p class="sample">Cargando…</p>';
  try{
    if(tab==='pendiente'||tab==='oculto'){const l=await itemsWith(tab);
      box.innerHTML=l.length?l.map(([t,x])=>`<div class="admrow"><span class="tag">${T[t]}</span><div><b>${title(t,x)}</b><br><small class="sample">${esc(RF.name(x))} · ${esc(RF.when(x.created_at))}</small></div><div class="row"><button class="btn p" data-act="${t}|${x.id}|publicado">Aprobar</button><button class="btn" data-act="${t}|${x.id}|rechazado">Rechazar</button><button class="btn" data-ban="${x.user_id}" title="Bloquear usuario">Bloquear</button></div></div>`).join(''):`<p class="empty">${tab==='pendiente'?'No hay nada pendiente de aprobar.':'No hay nada oculto por denuncias.'}</p>`}
    else if(tab==='denuncias'){const {data,error}=await RF.sb.from('reports').select('id,item_type,item_id,reason,created_at').order('created_at',{ascending:false}).limit(200);if(error)throw error;
      box.innerHTML=data.length?data.map(r=>`<div class="admrow"><span class="tag">${T[r.item_type]}</span><div><b>#${r.item_id}</b> ${esc(r.reason||'(sin motivo)')}<br><small class="sample">${esc(RF.when(r.created_at))}</small></div><div class="row"><button class="btn" data-act="${r.item_type}|${r.item_id}|oculto">Ocultar</button><button class="btn" data-act="${r.item_type}|${r.item_id}|publicado">Mantener</button></div></div>`).join(''):'<p class="empty">No hay denuncias.</p>'}
    else if(tab==='camisetas'){const {data,error}=await RF.sb.rpc('admin_shirt_winners');if(error)throw error;
      box.innerHTML=`<p class="sample">Los 50 primeros pilotos con un vídeo publicado que lleva 7 días sin denuncias que lo oculten. Escríbeles desde info@radarfpv.com para pedirles la talla y la dirección.</p>`+(data.length?`<ol>${data.map(w=>`<li><b>${esc(w.username)}</b> · ${esc(w.email)} · ${esc(w.title)} · ${esc(new Date(w.published_at).toLocaleDateString('es-ES'))}</li>`).join('')}</ol>`:'<p class="empty">Todavía no hay ganadores.</p>')}
    else if(tab==='usuarios'){box.innerHTML=`<div class="tools" style="grid-template-columns:1fr auto"><input id="uq" placeholder="Buscar piloto por nombre"><button class="btn p" id="ugo">Buscar</button></div><div id="ures"></div>`;
      $('#ugo').onclick=async()=>{const {data}=await RF.sb.from('profiles').select('id,username,points,banned,created_at').ilike('username','%'+$('#uq').value.trim()+'%').limit(50);
        $('#ures').innerHTML=(data||[]).map(u=>`<div class="admrow"><div><b>${esc(u.username)}</b> · ${u.points} pts${u.banned?' · <b style="color:#e0283c">bloqueado</b>':''}<br><small class="sample">desde ${esc(new Date(u.created_at).toLocaleDateString('es-ES'))}</small></div><button class="btn" data-ban="${u.id}" data-un="${u.banned?1:0}">${u.banned?'Desbloquear':'Bloquear'}</button></div>`).join('')||'<p class="sample">Sin resultados.</p>'}}
  }catch(e){box.innerHTML=`<p class="empty">${esc(RF.msg(e))}</p>`}}
$('#admTabs').onclick=e=>{const b=e.target.closest('[data-tab]');if(!b)return;tab=b.dataset.tab;[...$('#admTabs').children].forEach(c=>c.classList.toggle('on',c===b));render()};
box.addEventListener('click',async e=>{try{
  const a=e.target.closest('[data-act]');if(a){const [t,id,st]=a.dataset.act.split('|');const {error}=await RF.sb.rpc('admin_set_status',{tbl:t,item:+id,new_status:st});if(error)throw error;toast('Hecho');render();return}
  const b=e.target.closest('[data-ban]');if(b){const un=b.dataset.un==='1';if(!un&&!confirm('¿Bloquear a este usuario? No podrá publicar nada.'))return;const {error}=await RF.sb.rpc('admin_ban',{uid:b.dataset.ban,b:!un});if(error)throw error;toast(un?'Usuario desbloqueado':'Usuario bloqueado');if(tab==='usuarios')$('#ugo').click();else render()}}catch(err){toast(RF.msg(err))}});
RF.onUser(()=>render());
}
