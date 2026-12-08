/* Vídeos FPV de la comunidad: enlaces de YouTube/Vimeo guardados en la base de datos, votos del mes y denuncias */
{
const TYPES=['Freestyle','Cinematic','Racing','Long range','Tiny whoop','Bando'];
const GR=['#2b4a7a,#f08a4b','#1b5e4a,#c8f000','#4a2b7a,#ff4d00','#7a2b3d,#ffb347','#123a5a,#5ec8ff','#3a3a3a,#ff4d00'];
let vids=[],votes={},mine=new Set(),vf='Todos',loaded=false;
const embed=u=>{let m=String(u||'').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);if(m)return{src:`https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1`,thumb:`https://i.ytimg.com/vi/${m[1]}/hqdefault.jpg`};m=String(u||'').match(/vimeo\.com\/(?:video\/)?(\d+)/);if(m)return{src:`https://player.vimeo.com/video/${m[1]}?autoplay=1`};return null};
async function load(){const sb=await RF.ready;if(!sb){$('#vidGrid').innerHTML='<p class="empty">No se han podido cargar los vídeos. Recarga la página.</p>';return}
  const [v,r]=await Promise.all([
    sb.from('videos').select('id,title,kind,spot,url,published_at,user_id,profiles!videos_user_id_fkey(username)').eq('status','publicado').order('published_at',{ascending:false}).limit(300),
    sb.from('video_ranking_month').select('id,votes')]);
  vids=v.data||[];votes={};(r.data||[]).forEach(x=>votes[x.id]=x.votes);loaded=true;await loadMine();draw()}
async function loadMine(){mine=new Set();if(!RF.user)return;const {data}=await RF.sb.from('video_votes').select('video_id').eq('user_id',RF.user.id);(data||[]).forEach(x=>mine.add(x.video_id))}
function top3(){const t=vids.filter(v=>(votes[v.id]||0)>0).sort((a,b)=>(votes[b.id]||0)-(votes[a.id]||0)).slice(0,3);
  const box=$('#vidTop');if(!box)return;box.innerHTML=t.length?`<h3>Vídeo del mes · ${new Date().toLocaleDateString('es-ES',{month:'long',year:'numeric'})}</h3><ol>${t.map(v=>`<li><b>${esc(v.title)}</b> · ${esc(RF.name(v))} · ${votes[v.id]} votos</li>`).join('')}</ol><p class="sample">Los 3 más votados del mes ganan una camiseta RadarFPV. El ranking se cierra el día 1.</p>`:'<p class="sample">Vídeo del mes: vota tus favoritos. Los 3 más votados del mes ganan una camiseta RadarFPV.</p>'}
function draw(){if(!loaded)return;top3();
  const q=$('#vq').value.trim().toLowerCase(),so=$('#vsort').value;
  const l=vids.filter(v=>(vf==='Todos'||v.kind===vf)&&(v.title+' '+RF.name(v)+' '+(v.spot||'')).toLowerCase().includes(q))
    .sort(so==='new'?(a,b)=>new Date(b.published_at)-new Date(a.published_at):(a,b)=>(votes[b.id]||0)-(votes[a.id]||0));
  $('#vidGrid').innerHTML=!vids.length?'<p class="empty">Todavía no hay vídeos. ¡Sube el primero y llévate una camiseta!</p>':!l.length?'<p class="empty">No hay vídeos con ese filtro.</p>':l.map((v,i)=>{const e=embed(v.url);return `<article class="vcard"><button class="vthumb" data-play="${v.id}" aria-label="Reproducir ${esc(v.title)}" style="background:${e&&e.thumb?`#000 url('${e.thumb}') center/cover`:`linear-gradient(135deg,${GR[i%GR.length]})`}"><span class="vplay">▶</span><span class="vkind">${esc(v.kind)}</span></button><div class="vbody"><h3>${esc(v.title)}</h3><p class="sample">${esc(RF.name(v))}${v.spot?' · '+esc(v.spot):''} · ${esc(RF.when(v.published_at))}</p><div class="row"><button class="chip${mine.has(v.id)?' on':''}" data-vote="${v.id}">♥ ${votes[v.id]||0}</button><button class="chip" data-rep="${v.id}" title="Denunciar">⚑</button></div></div></article>`}).join('')}
$('#vidF').innerHTML=['Todos',...TYPES].map(t=>`<button class="chip${t==='Todos'?' on':''}" data-vt="${t}">${t==='Todos'?'Todos':t}</button>`).join('');
$('#vidF').onclick=e=>{const b=e.target.closest('[data-vt]');if(!b)return;vf=b.dataset.vt;[...$('#vidF').children].forEach(c=>c.classList.toggle('on',c===b));draw()};
$('#vq').oninput=draw;$('#vsort').onchange=draw;
$('#vidGrid').addEventListener('click',async e=>{
  try{
    const vb=e.target.closest('[data-vote]');if(vb){RF.need();const id=+vb.dataset.vote;
      if(mine.has(id)){const {error}=await RF.sb.from('video_votes').delete().eq('video_id',id).eq('user_id',RF.user.id);if(error)throw error;mine.delete(id);votes[id]=Math.max(0,(votes[id]||1)-1)}
      else{const {error}=await RF.sb.from('video_votes').insert({video_id:id});if(error)throw error;mine.add(id);votes[id]=(votes[id]||0)+1}
      draw();return}
    const rb=e.target.closest('[data-rep]');if(rb){await RF.report('videos',+rb.dataset.rep);return}
    const p=e.target.closest('[data-play]');if(!p)return;const v=vids.find(x=>x.id==p.dataset.play),em=v&&embed(v.url);
    if(em)p.outerHTML=`<iframe class="vframe" src="${esc(em.src)}" title="${esc(v.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;document.body.classList.add('vplaying');
  }catch(err){toast(RF.msg(err))}
});
M.video=()=>`<h3 style="font-size:26px">Subir vídeo FPV</h3><p class="sample">Pega el enlace de tu vídeo de YouTube o Vimeo: se publica al momento si pasa el filtro. +10 puntos. La subida directa de archivos llega muy pronto.</p>${F('Enlace del vídeo','<input id="vu" type="url" placeholder="https://youtu.be/…" required>')}${F('Título','<input id="vt" required minlength="3" maxlength="120">')}${F('Tipo',`<select id="vk">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select>`)}${F('Spot o lugar (opcional)','<input id="vs" maxlength="80">')}<label style="flex-direction:row;align-items:flex-start;gap:8px;font-size:13px"><input type="checkbox" required style="width:auto;min-height:0;margin-top:3px"> El vídeo es mío y lo he volado cumpliendo la normativa.</label><button class="btn p">Publicar vídeo</button>`;
HOOKS.video=async()=>{RF.need();const url=$('#vu').value.trim();if(!embed(url))throw new Error('Pega un enlace de YouTube o Vimeo');
  const {data,error}=await RF.sb.from('videos').insert({title:$('#vt').value.trim(),kind:$('#vk').value,spot:$('#vs').value.trim()||null,url,source:'link'}).select('status').single();
  if(error)throw error;toast(data.status==='publicado'?'¡Vídeo publicado! Ya lo puedes ver en la lista. +10 puntos':'Vídeo recibido: lo revisaremos antes de publicarlo y te avisaremos');
  $('#vsort').value='new';await load();RF.setUser(RF.user)};
document.addEventListener('click',e=>{if(e.target.closest('[data-open="video"]')&&!RF.user){e.stopImmediatePropagation();e.preventDefault();openM('login','registro');toast('Crea una cuenta gratis para subir vídeos.')}},true);
RF.onUser(async()=>{if(loaded){await loadMine();draw()}});
load();
if(/[?&]subir=1/.test(location.search))RF.ready.then(()=>{if(RF.user)openM('video');else{openM('login','registro');toast('Crea una cuenta gratis para subir vídeos.')}});
}
