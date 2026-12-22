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
    $('#ct').value='';toast(data.status==='publicado'?'Publicado: +5 mAh':'Recibido: lo revisaremos antes de publicarlo');load();RF.setUser(RF.user)}catch(err){toast(RF.msg(err))}};
load();
}
/* Chats por zonas: Europa, España y cada comunidad autónoma (en directo) */
{
const log=$('#chLog'),sel=$('#chRoom');let room,msgs=[],chan=null,poll=null;
if([...sel.options].some(o=>o.value==='espana'))sel.value='espana';
try{const r=localStorage.getItem('rfRoom');if(r&&[...sel.options].some(o=>o.value===r))sel.value=r}catch{}
const fmt=d=>new Date(d).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
function draw(){const atEnd=log.scrollHeight-log.scrollTop-log.clientHeight<60;
  log.innerHTML=msgs.length?msgs.map(m=>{const mine=RF.user&&m.user_id===RF.user.id;return `<div class="chm${mine?' me':''}"><div class="chh"><b>${esc(RF.name(m))}</b> <span>${esc(fmt(m.created_at))}</span>${mine?`<button type="button" data-chdel="${m.id}" title="Borrar">✕</button>`:RF.user?`<button type="button" data-chrep="${m.id}" title="Denunciar">⚑</button>`:''}</div><div class="chb">${esc(m.body)}</div></div>`}).join(''):'<p class="empty">Todavía no hay mensajes en este chat. ¡Saluda!</p>';
  if(atEnd||msgs.length<30)log.scrollTop=log.scrollHeight}
async function load(){const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('chat_messages').select('id,room,body,created_at,user_id,status,profiles!chat_messages_user_id_fkey(username)').eq('room',room).order('created_at',{ascending:false}).limit(80);
  msgs=(data||[]).filter(m=>m.status==='publicado'||(RF.user&&m.user_id===RF.user.id)).reverse();draw()}
async function join(){room=sel.value;try{localStorage.setItem('rfRoom',room)}catch{}
  const sb=await RF.ready;if(!sb)return;await load();
  if(chan)try{sb.removeChannel(chan)}catch{} clearInterval(poll);
  try{chan=sb.channel('chat-'+room).on('postgres_changes',{event:'*',schema:'public',table:'chat_messages',filter:'room=eq.'+room},()=>load()).subscribe()}catch{}
  poll=setInterval(()=>{if(!document.hidden)load()},20000)}
sel.onchange=join;
$('#chForm').onsubmit=async e=>{e.preventDefault();const t=$('#chIn').value.trim();if(!t)return;
  try{RF.need();const {data,error}=await RF.sb.from('chat_messages').insert({room,body:t}).select('status').single();if(error)throw error;
    $('#chIn').value='';if(data.status!=='publicado')toast('Tu mensaje se revisará antes de mostrarse');load()}catch(err){toast(RF.msg(err))}};
log.addEventListener('click',async e=>{const d=e.target.closest('[data-chdel]'),r=e.target.closest('[data-chrep]');
  try{if(d){const {error}=await RF.sb.from('chat_messages').delete().eq('id',+d.dataset.chdel);if(error)throw error;load()}
    if(r)await RF.report('chat_messages',+r.dataset.chrep)}catch(err){toast(RF.msg(err))}});
join();RF.onUser(()=>load());
}
