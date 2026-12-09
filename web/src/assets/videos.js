/* Vídeos FPV de la comunidad: enlaces de YouTube/Vimeo guardados en la base de datos, votos del mes y denuncias */
{
const TYPES=['Freestyle','Cinematic','Racing','Long range','Tiny whoop','Bando'];
const GR=['#2b4a7a,#f08a4b','#1b5e4a,#c8f000','#4a2b7a,#ff4d00','#7a2b3d,#ffb347','#123a5a,#5ec8ff','#3a3a3a,#ff4d00'];
let vids=[],votes={},mine=new Set(),vf='Todos',loaded=false;
const VW='https://radarfpv-videos.siliusfpv.workers.dev';
const embed=u=>{if(String(u||'').startsWith(VW+'/v/'))return{video:u};let m=String(u||'').match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/);if(m)return{src:`https://www.youtube-nocookie.com/embed/${m[1]}?autoplay=1`,thumb:`https://radarfpv-videos.siliusfpv.workers.dev/yt/${m[1]}`};m=String(u||'').match(/vimeo\.com\/(?:video\/)?(\d+)/);if(m)return{src:`https://player.vimeo.com/video/${m[1]}?autoplay=1`};return null};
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
  $('#vidGrid').innerHTML=!vids.length?'<p class="empty">Todavía no hay vídeos. ¡Sube el primero y llévate una camiseta!</p>':!l.length?'<p class="empty">No hay vídeos con ese filtro.</p>':l.map((v,i)=>{const e=embed(v.url);return `<article class="vcard"><button class="vthumb" data-play="${v.id}" aria-label="Reproducir ${esc(v.title)}" style="background:${e&&e.thumb?`#000 url('${e.thumb}') center/cover`:`linear-gradient(135deg,${GR[i%GR.length]})`}"><span class="vplay">▶</span><span class="vkind">${esc(v.kind)}</span></button><div class="vbody"><h3>${esc(v.title)}</h3><p class="sample">${esc(RF.name(v))}${v.spot?' · '+esc(v.spot):''} · ${esc(RF.when(v.published_at))}</p><div class="row"><button class="chip${mine.has(v.id)?' on':''}" data-vote="${v.id}">♥ ${votes[v.id]||0}</button><button class="chip" data-rep="${v.id}" title="Denunciar">⚑</button>${/^https?:/.test(v.url||"")&&!String(v.url).startsWith(VW)?`<a class="chip" href="${esc(v.url)}" target="_blank" rel="noopener">${/vimeo/.test(v.url)?"Ver en Vimeo":"Ver en YouTube"} ↗</a>`:""}</div></div></article>`}).join('')}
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
    if(em)p.outerHTML=em.video?`<video class="vframe" src="${esc(em.video)}" controls autoplay playsinline preload="metadata" style="background:#000;aspect-ratio:9/16;max-height:80vh;width:auto;margin:0 auto"></video>`:`<iframe class="vframe" src="${esc(em.src)}" title="${esc(v.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;document.body.classList.add('vplaying');
  }catch(err){toast(RF.msg(err))}
});
M.video=()=>`<h3 style="font-size:26px">Subir vídeo FPV</h3><p class="sample">+50 mAh por cada vídeo publicado.</p><div class="row" id="vmode" style="gap:8px;margin:6px 0 10px"><button type="button" class="chip on" data-vm="link">Enlace de YouTube o Vimeo</button><button type="button" class="chip" data-vm="other">Vídeo de otro creador</button></div><div id="vmOther" hidden>${F('Enlace de YouTube o Vimeo','<input id="vo" type="url" placeholder="https://youtu.be/…">')}${F('Creador o canal','<input id="vc" maxlength="80" placeholder="p. ej. Oscar Liang">')}<p class="sample" style="margin-top:-6px">Comparte vídeos públicos que te gusten. Salen en "Recomendados por la comunidad" con el nombre del creador; no dan mAh ni entran en camisetas ni en el vídeo del mes.</p></div><div id="vmLink">${F('Enlace del vídeo','<input id="vu" type="url" placeholder="https://youtu.be/…">')}<p class="sample" style="margin-top:-6px">Se publica al momento si pasa el filtro.</p></div><div id="vmFile" hidden>${F('Archivo de vídeo','<input id="vfile" type="file" accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.m4v,.webm">')}<p class="sample" style="margin-top:-6px">Vídeo <b>vertical</b> de hasta <b>30 segundos</b> (MP4, MOV o WebM, máx. 500 MB: caben 30 s de una O4 Pro en 4K). Lo revisamos antes de publicarlo y te avisamos.</p></div>${F('Título','<input id="vt" required minlength="3" maxlength="120">')}${F('Tipo',`<select id="vk">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select>`)}<span id="vmSpot">${F('Spot o lugar (opcional)','<input id="vs" maxlength="80">')}</span><label style="flex-direction:row;align-items:flex-start;gap:8px;font-size:13px"><input type="checkbox" required style="width:auto;min-height:0;margin-top:3px"> <span id="vmOk">El vídeo es mío y lo he volado cumpliendo la normativa.</span></label><p class="sample" id="vprog" hidden></p><button class="btn p">Publicar vídeo</button>`;
document.addEventListener('click',e=>{const b=e.target.closest('[data-vm]');if(!b)return;const m=b.dataset.vm;[...b.parentNode.children].forEach(c=>c.classList.toggle('on',c===b));$('#vmLink').hidden=m!=='link';$('#vmFile').hidden=m!=='file';$('#vmOther').hidden=m!=='other';$('#vmSpot').hidden=m==='other';$('#vmOk').textContent=m==='other'?'Es un vídeo público de otro creador y no lo hago pasar por mío.':'El vídeo es mío y lo he volado cumpliendo la normativa.'});
const MAXV=500*1024*1024,MAXS=31;
const vtype=f=>f.type||({mp4:'video/mp4',m4v:'video/mp4',mov:'video/quicktime',webm:'video/webm'}[(f.name.split('.').pop()||'').toLowerCase()]||'');
function vmeta(file){return new Promise(ok=>{const v=document.createElement('video');v.preload='metadata';v.muted=true;const u=URL.createObjectURL(file);const done=r=>{URL.revokeObjectURL(u);ok(r)};
  v.onloadedmetadata=()=>done({d:v.duration,w:v.videoWidth,h:v.videoHeight});v.onerror=()=>done(null);setTimeout(()=>done(null),8000);v.src=u})}
function xput(url,body,token,onp){return new Promise((ok,ko)=>{const x=new XMLHttpRequest();x.open('PUT',url);x.setRequestHeader('Authorization','Bearer '+token);
  x.upload.onprogress=e=>{if(e.lengthComputable)onp(e.loaded)};x.onload=()=>{let j={};try{j=JSON.parse(x.responseText)}catch{}x.status===200?ok(j):ko(new Error(j.error||'No se ha podido subir el vídeo'))};
  x.onerror=()=>ko(new Error('Se ha cortado la conexión. Vuelve a intentarlo.'));x.send(body)})}
async function api(path,token,body){const r=await fetch(VW+path,{method:'POST',headers:{'Authorization':'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body||{})});const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'No se ha podido subir el vídeo');return j}
async function sendFile(file,type,token,onp){
  const c=await api('/mpu/create',token,{type,size:file.size});const q=`key=${encodeURIComponent(c.key)}&uploadId=${encodeURIComponent(c.uploadId)}`;
  const parts=[];let sent=0;
  try{for(let n=1,off=0;off<file.size;n++,off+=c.partSize){const chunk=file.slice(off,Math.min(off+c.partSize,file.size));
      const p=await xput(`${VW}/mpu/part?${q}&part=${n}`,chunk,token,l=>onp(Math.round((sent+l)/file.size*100)));sent+=chunk.size;parts.push({partNumber:p.partNumber,etag:p.etag})}
    return await api(`/mpu/complete?${q}`,token,{parts})}
  catch(e){api(`/mpu/abort?${q}`,token).catch(()=>{});throw e}}
HOOKS.video=async()=>{RF.need();const isFile=!$('#vmFile').hidden;const base={title:$('#vt').value.trim(),kind:$('#vk').value,spot:$('#vs').value.trim()||null};
  if(!$('#vmOther').hidden){const url=$('#vo').value.trim();if(!embed(url)||embed(url).video)throw new Error('Pega un enlace de YouTube o Vimeo');
    const {data,error}=await RF.sb.from('shared_videos').insert({title:base.title,kind:base.kind,creator:$('#vc').value.trim()||null,url}).select('status').single();if(error)throw error;
    toast(data.status==='publicado'?'¡Gracias! El vídeo ya sale en "Recomendados por la comunidad".':'Recibido: lo revisaremos antes de publicarlo.');loadShared();return}
  if(isFile){const file=$('#vfile').files[0];if(!file)throw new Error('Elige el archivo de vídeo');
    const type=vtype(file);if(!['video/mp4','video/quicktime','video/webm'].includes(type))throw new Error('Formato no válido: sube un MP4, MOV o WebM');
    if(file.size>MAXV)throw new Error('El vídeo pesa más de 500 MB. Recórtalo a 30 segundos o bájale la calidad.');
    const md=await vmeta(file);
    if(md&&md.d>MAXS)throw new Error(`El vídeo dura ${Math.round(md.d)} s: el máximo son 30 segundos. Recórtalo y vuelve a subirlo.`);
    if(md&&md.w&&md.h&&md.w>=md.h)throw new Error('El vídeo tiene que ser vertical (9:16), como un Reel o un Short.');
    const {data:{session}}=await RF.sb.auth.getSession();if(!session)throw new Error('Tu sesión ha caducado. Vuelve a entrar.');
    const pr=$('#vprog');pr.hidden=false;pr.textContent='Subiendo… 0%';
    const up=await sendFile(file,type,session.access_token,n=>{pr.textContent=`Subiendo… ${n}%`});pr.textContent='Guardando…';
    const {error}=await RF.sb.from('videos').insert({...base,url:up.url,file_key:up.key,source:'upload'});if(error)throw error;
    toast('Vídeo subido. Lo revisaremos y te avisaremos cuando esté publicado (+50 mAh).');return}
  const url=$('#vu').value.trim();if(!embed(url)||embed(url).video)throw new Error('Pega un enlace de YouTube o Vimeo');
  const {data,error}=await RF.sb.from('videos').insert({...base,url,source:'link'}).select('status').single();
  if(error)throw error;toast(data.status==='publicado'?'¡Vídeo publicado! Ya lo puedes ver en la lista. +50 mAh':'Vídeo recibido: lo revisaremos antes de publicarlo y te avisaremos');
  $('#vsort').value='new';await load();RF.setUser(RF.user)};
document.addEventListener('click',e=>{if(e.target.closest('[data-open="video"]')&&!RF.user){e.stopImmediatePropagation();e.preventDefault();openM('login','registro');toast('Crea una cuenta gratis para subir vídeos.')}},true);
RF.onUser(async()=>{if(loaded){await loadMine();draw()}});
/* Recomendados por la comunidad: vídeos de otros creadores */
let shared=[];
async function loadShared(){const sb=await RF.ready;if(!sb)return;const {data}=await sb.from('shared_videos').select('id,title,kind,creator,url,created_at,user_id,profiles!shared_videos_user_id_fkey(username)').eq('status','publicado').order('created_at',{ascending:false}).limit(60);shared=data||[];drawShared()}
function drawShared(){let box=$('#vidShared');if(!box){const g=$('#vidGrid');if(!g)return;g.insertAdjacentHTML('afterend','<h2 class="nh" id="vidSharedH" style="margin-top:30px">Recomendados por la comunidad</h2><p class="sample" id="vidSharedP">Vídeos de otros creadores que comparten los pilotos de RadarFPV.</p><div class="vgrid" id="vidShared"></div>');box=$('#vidShared')}
  const show=shared.length>0;['#vidSharedH','#vidSharedP','#vidShared'].forEach(q=>{const e=$(q);if(e)e.hidden=!show});
  box.innerHTML=shared.map((v,i)=>{const e=embed(v.url);return `<article class="vcard"><button class="vthumb" data-splay="${v.id}" aria-label="Reproducir ${esc(v.title)}" style="background:${e&&e.thumb?`#000 url('${e.thumb}') center/cover`:`linear-gradient(135deg,${GR[i%GR.length]})`}"><span class="vplay">▶</span><span class="vkind">${esc(v.kind)}</span></button><div class="vbody"><h3>${esc(v.title)}</h3><p class="sample">${v.creator?`de <b>${esc(v.creator)}</b> · `:''}compartido por ${esc(RF.name(v))}</p><div class="row"><button class="chip" data-srep="${v.id}" title="Denunciar">⚑</button>${/^https?:/.test(v.url||"")?`<a class="chip" href="${esc(v.url)}" target="_blank" rel="noopener">${/vimeo/.test(v.url)?"Ver en Vimeo":"Ver en YouTube"} ↗</a>`:""}</div></div></article>`}).join('')}
document.addEventListener('click',async e=>{const p=e.target.closest('[data-splay]');if(p){const v=shared.find(x=>x.id==p.dataset.splay),em=v&&embed(v.url);if(em){p.outerHTML=`<iframe class="vframe" src="${esc(em.src)}" title="${esc(v.title)}" allow="autoplay; fullscreen; picture-in-picture" allowfullscreen></iframe>`;document.body.classList.add('vplaying')}return}
  const r=e.target.closest('[data-srep]');if(r){try{await RF.report('shared_videos',+r.dataset.srep)}catch(err){toast(RF.msg(err))}}});
load();loadShared();
if(/[?&]subir=1/.test(location.search))RF.ready.then(()=>{if(RF.user)openM('video');else{openM('login','registro');toast('Crea una cuenta gratis para subir vídeos.')}});
}
