/* Carreras, quedadas y cursos publicados por clubes y pilotos */
{
let ev=[];
const MES=['ENE','FEB','MAR','ABR','MAY','JUN','JUL','AGO','SEP','OCT','NOV','DIC'];
async function load(){const sb=await RF.ready;if(!sb)return;
  const today=new Date().toISOString().slice(0,10);
  const {data}=await sb.from('events').select('id,title,starts_on,place,type,price,url,user_id,profiles!events_user_id_fkey(username)').eq('status','publicado').gte('starts_on',today).order('starts_on').limit(200);
  ev=data||[];draw()}
const safeUrl=u=>/^https?:\/\//i.test(u||'')?u:'';
function draw(){$('#evList').innerHTML=!ev.length?'<p class="empty">Todavía no hay eventos publicados. ¿Organizas una carrera o quedada? Publícala gratis.</p>':ev.map(x=>{const d=new Date(x.starts_on+'T12:00');return `<div class="ev"><div class="d">${d.getDate()}<small>${MES[d.getMonth()]} ${d.getFullYear()}</small></div><div><h3>${esc(x.title)}</h3><p>${esc(x.place)} · ${esc(x.type)}${x.price?' · '+esc(x.price):''} · por ${esc(RF.name(x))}</p></div>${safeUrl(x.url)?`<a class="btn p" href="${esc(safeUrl(x.url))}" target="_blank" rel="noopener nofollow">Más info</a>`:''}<button class="chip" data-erep="${x.id}" title="Denunciar">⚑</button></div>`}).join('')}
$('#evList').addEventListener('click',async e=>{const r=e.target.closest('[data-erep]');if(r)try{await RF.report('events',+r.dataset.erep)}catch(err){toast(RF.msg(err))}});
M.evento=()=>`<h3 style="font-size:26px">Publicar evento</h3>${F('Nombre del evento','<input id="en" required minlength="3" maxlength="120">')}${F('Fecha','<input id="ed" type="date" required>')}${F('Lugar','<input id="el" required maxlength="120" placeholder="Ciudad · circuito o sitio">')}${F('Tipo','<select id="et"><option>Carrera</option><option>Quedada</option><option>Curso</option><option>Otro</option></select>')}${F('Precio','<input id="ep" maxlength="40" placeholder="Gratis, 20 €…">')}${F('Enlace con más información (opcional)','<input id="eu" type="url" placeholder="https://…">')}<button class="btn p">Publicar evento</button>`;
HOOKS.evento=async()=>{RF.need();const {data,error}=await RF.sb.from('events').insert({title:$('#en').value.trim(),starts_on:$('#ed').value,place:$('#el').value.trim(),type:$('#et').value,price:$('#ep').value.trim()||null,url:$('#eu').value.trim()||null}).select('status').single();
  if(error)throw error;toast(data.status==='publicado'?'Evento publicado: +30 puntos':'Evento recibido: lo revisaremos antes de publicarlo');load();RF.setUser(RF.user)};
document.addEventListener('click',e=>{if(e.target.closest('[data-open="evento"]')&&!RF.user){e.stopImmediatePropagation();e.preventDefault();openM('login','registro');toast('Crea una cuenta gratis para publicar eventos.')}},true);
load();
}
