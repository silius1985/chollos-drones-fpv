/* Comunidad: publicaciones de los pilotos */
{
let posts=[];
const COLS=['#ff4d00','#0a8f7a','#1240e0','#7a3cff','#c2185b','#5d7a12'];
async function load(){const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('posts').select('id,body,created_at,user_id,profiles!posts_user_id_fkey(username)').eq('status','publicado').order('created_at',{ascending:false}).limit(100);
  posts=data||[];drawF()}
const drawF=()=>{$('#feed').innerHTML=!posts.length?'<p class="empty">Todavía no hay publicaciones. ¡Escribe la primera!</p>':posts.map((p,i)=>`<div class="post"><div class="h"><div class="av" style="background:${COLS[i%COLS.length]}">${esc(RF.name(p).slice(0,2).toUpperCase())}</div><div><b>${esc(RF.name(p))}</b><br><span class="sample">${esc(RF.when(p.created_at))}</span></div><button class="chip" data-prep="${p.id}" style="margin-left:auto" title="Denunciar">⚑</button></div><p style="white-space:pre-line">${esc(p.body)}</p></div>`).join('')};
$('#feed').addEventListener('click',async e=>{const r=e.target.closest('[data-prep]');if(r)try{await RF.report('posts',+r.dataset.prep)}catch(err){toast(RF.msg(err))}});
$('#compose').onsubmit=async e=>{e.preventDefault();const t=$('#ct').value.trim();if(!t)return;
  try{RF.need();const {data,error}=await RF.sb.from('posts').insert({body:t}).select('status').single();if(error)throw error;
    $('#ct').value='';toast(data.status==='publicado'?'Publicado: +5 puntos':'Recibido: lo revisaremos antes de publicarlo');load();RF.setUser(RF.user)}catch(err){toast(RF.msg(err))}};
load();
}
