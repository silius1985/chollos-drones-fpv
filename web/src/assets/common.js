/* Utilidades comunes y ventanas (todas las páginas) */
const PAISES={'España':'España','Portugal':'Portugal','Francia':'Francia','Alemania':'Alemania','Italia':'Italia','Países Bajos':'Países Bajos','Bélgica':'Bélgica','Austria':'Austria','Polonia':'Polonia','Chequia':'Chequia','Eslovaquia':'Eslovaquia','Eslovenia':'Eslovenia','Croacia':'Croacia','Hungría':'Hungría','Rumanía':'Rumanía','Bulgaria':'Bulgaria','Grecia':'Grecia','Lituania':'Lituania','Letonia':'Letonia','Estonia':'Estonia','Finlandia':'Finlandia','Suecia':'Suecia','Dinamarca':'Dinamarca','Irlanda':'Irlanda'};
const SUBS={'Drones':'Drones','Motores':'Motores','Electrónica':'Electrónica','Vídeo y gafas':'Vídeo y gafas','Radios':'Radios','Baterías':'Baterías','Hélices':'Hélices','Frames':'Frames','Básicos para pilotos':'Básicos para pilotos','Cargadores y taller':'Básicos para pilotos','Aviones y alas':'Aviones y alas','Otros':'Otros','Drones con cámara':'Drones con cámara','Cámaras de acción':'Cámaras de acción','Juguete':'Juguete'};
const tSub=s=>SUBS[s]||s;
const tShip=s=>String(s||'').replace(/^Envío desde ([^,(]+?)( \(gratis desde 149 €\))?(, sin aduanas)?$/,(m,c,f,n)=>'Envío desde '+(PAISES[c]||c)+(f?' (gratis desde 149 €)':'')+(n?', sin aduanas':''));
const $=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const toast=t=>{const e=$('#toast');e.textContent=t;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',2600)};
/* MODALES */
const F=(l,h)=>`<label>${l}${h}</label>`;
const M={
 login:()=>`<h3 style="font-size:26px">Únete a RadarFPV</h3>${F('Correo','<input type="email" required>')}${F('Contraseña','<input type="password" required>')}<button class="btn p">Crear cuenta</button>`,
 pro:()=>`<h3 style="font-size:26px">Anúnciate como piloto</h3><p class="sample">Gratis. Cuantos más mAh ganes participando, más arriba saldrás en el directorio.</p>${F('Nombre profesional','<input required>')}${F('Provincia','<input required>')}${F('Número de operador AESA','<input placeholder="ESP…">')}<button class="btn p">Crear mi perfil de piloto</button>`,
 ads:()=>`<h3 style="font-size:26px">Anúnciate en RadarFPV</h3>${F('Empresa o tienda','<input required>')}${F('Correo de contacto','<input type="email" required>')}${F('Qué te interesa','<select><option>Banner en ofertas</option><option>Tienda destacada</option><option>Patrocinar un evento</option><option>Varias cosas</option></select>')}${F('Mensaje','<textarea rows="3"></textarea>')}<button class="btn p">Pedir tarifas</button>`,
 contact:w=>`<h3 style="font-size:26px">Presupuesto a ${esc(w)}</h3>${F('Tipo de trabajo','<select><option>Inmobiliaria</option><option>Evento</option><option>Publicidad</option><option>Deportes</option></select>')}${F('Fecha aproximada','<input type="date">')}${F('Descripción','<textarea rows="3" required></textarea>')}<button class="btn p">Enviar solicitud</button>`,
 buy:w=>`<h3 style="font-size:26px">Mensaje al vendedor</h3><p class="sample">${esc(w)}</p>${F('Mensaje','<textarea rows="3" required>Hola, ¿sigue disponible?</textarea>')}<button class="btn p">Enviar</button>`,
 sell:()=>`<h3 style="font-size:26px">Publicar anuncio</h3>${F('Título','<input id="sn" required>')}${F('Categoría',`<select id="sc">${['Drones','Gafas','Radios','Baterías','Piezas'].map(c=>`<option>${c}</option>`).join('')}</select>`)}${F('Precio (€)','<input id="sp" type="number" min="0" required>')}${F('Ciudad','<input id="si" required>')}<label style="flex-direction:row;align-items:center;gap:8px"><input type="checkbox" id="sf" style="width:auto;min-height:0"> Destacar 7 días (100 mAh)</label><button class="btn p">Publicar</button>`,
 event:w=>`<h3 style="font-size:26px">Inscripción</h3><p class="sample">${esc(w)}</p>${F('Nombre y apellidos','<input required>')}${F('Número de operador AESA','<input>')}${F('Frecuencia / sistema de vídeo','<select><option>DJI O3/O4</option><option>Walksnail</option><option>HDZero</option><option>Analógico</option></select>')}<button class="btn p">Confirmar inscripción</button>`,
 video:()=>`<h3 style="font-size:26px">Subir vídeo FPV</h3><p class="sample">Pega el enlace de tu vídeo de YouTube o Vimeo. +50 mAh.</p>${F('Enlace del vídeo','<input id="vu" type="url" placeholder="https://youtu.be/…" required>')}${F('Título','<input id="vt" required>')}${F('Tipo','<select id="vk"><option>Freestyle</option><option>Cinematic</option><option>Racing</option><option>Long range</option><option>Tiny whoop</option><option>Bando</option></select>')}${F('Spot o lugar (opcional)','<input id="vs">')}<button class="btn p">Publicar vídeo</button>`,
 spot:()=>`<h3 style="font-size:26px">Nuevo spot</h3>${F('Nombre','<input id="nn" required>')}${F('Localidad o región','<input id="np" required>')}${F('País',`<select id="nc">${[['ES','España'],['PT','Portugal'],['FR','Francia'],['IT','Italia'],['DE','Alemania'],['NL','Países Bajos'],['BE','Bélgica'],['AT','Austria'],['CH','Suiza'],['PL','Polonia'],['CZ','Chequia'],['GR','Grecia'],['IE','Irlanda'],['SE','Suecia'],['DK','Dinamarca'],['FI','Finlandia'],['NO','Noruega'],['HR','Croacia'],['SI','Eslovenia'],['RO','Rumanía'],['HU','Hungría'],['GB','Reino Unido']].map(([c,n])=>`<option value="${c}">${n}</option>`).join('')}</select>`)}${F('Tipo','<select id="nt"><option>Freestyle</option><option>Racing</option><option>Bando</option><option>Long range</option><option>Cinematic</option><option>Agua y costa</option><option>Campo de club</option></select>')}${F('Estado','<select id="ne"><option value="libre">Vuelo libre</option><option value="permiso">Requiere permiso</option><option value="club">Campo de club</option><option value="prohibido">No se permite volar</option></select>')}${F('Notas','<textarea id="nd" rows="2"></textarea>')}<button class="btn p">Guardar spot</button>`};
const SOON='Muy pronto podrás hacerlo: estamos preparando las cuentas de usuario.';
const MSG={login:SOON,pro:SOON,ads:SOON,contact:SOON,buy:SOON,event:SOON};
let cur,ctx;
const HOOKS={};
const openM=(k,c)=>{cur=k;ctx=c;$('#mbox').innerHTML=`<form id="mf" style="display:contents">${M[k](c)}<button type="button" class="btn" id="mc">Cancelar</button></form>`;$('#modal').classList.add('on');$('#mbox').querySelector('input,textarea,select')?.focus();
  $('#mc').onclick=closeM;$('#mf').onsubmit=async e=>{e.preventDefault();const b=e.submitter;if(b)b.disabled=true;
    try{const r=HOOKS[cur]?await HOOKS[cur](ctx):toast(MSG[cur]);if(r!==false)closeM()}
    catch(err){toast(window.RF?RF.msg(err):String(err.message||err))}finally{if(b)b.disabled=false}}};
const closeM=()=>$('#modal').classList.remove('on');
$('#modal').onclick=e=>{if(e.target.id==='modal')closeM()};
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeM()});
document.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(b){e.preventDefault();openM(b.dataset.open,b.dataset.who||'')}});


/* País de envío: solo se muestran tiendas que envían a ese país */
const SHIP_C={ES:'España',PT:'Portugal',FR:'Francia',IT:'Italia',DE:'Alemania',AT:'Austria',BE:'Bélgica',NL:'Países Bajos',LU:'Luxemburgo',IE:'Irlanda',DK:'Dinamarca',SE:'Suecia',FI:'Finlandia',PL:'Polonia',CZ:'Chequia',SK:'Eslovaquia',SI:'Eslovenia',HR:'Croacia',HU:'Hungría',RO:'Rumanía',BG:'Bulgaria',GR:'Grecia',CY:'Chipre',MT:'Malta',EE:'Estonia',LV:'Letonia',LT:'Lituania',CH:'Suiza',NO:'Noruega'};
const TZ_C={'Europe/Madrid':'ES','Atlantic/Canary':'ES','Africa/Ceuta':'ES','Europe/Lisbon':'PT','Atlantic/Madeira':'PT','Atlantic/Azores':'PT','Europe/Paris':'FR','Europe/Rome':'IT','Europe/Berlin':'DE','Europe/Vienna':'AT','Europe/Brussels':'BE','Europe/Amsterdam':'NL','Europe/Luxembourg':'LU','Europe/Dublin':'IE','Europe/Copenhagen':'DK','Europe/Stockholm':'SE','Europe/Helsinki':'FI','Europe/Warsaw':'PL','Europe/Prague':'CZ','Europe/Bratislava':'SK','Europe/Ljubljana':'SI','Europe/Zagreb':'HR','Europe/Budapest':'HU','Europe/Bucharest':'RO','Europe/Sofia':'BG','Europe/Athens':'GR','Asia/Nicosia':'CY','Europe/Malta':'MT','Europe/Tallinn':'EE','Europe/Riga':'LV','Europe/Vilnius':'LT','Europe/Zurich':'CH','Europe/Oslo':'NO'};
let SHIPTO=(()=>{try{const v=localStorage.getItem('rf_ship');if(v&&SHIP_C[v])return v}catch{}
  const tz=(Intl.DateTimeFormat().resolvedOptions().timeZone||'');if(TZ_C[tz])return TZ_C[tz];
  const r=(navigator.language||'').split('-')[1];return r&&SHIP_C[r.toUpperCase()]?r.toUpperCase():'ES'})();
const okShip=s=>!s||!s.length||s.includes(SHIPTO);
const SHIP_CBS=[];
{const sel=document.getElementById('shipTo');if(sel){sel.innerHTML=Object.entries(SHIP_C).sort((a,b)=>a[1].localeCompare(b[1],'es')).map(([c,n])=>`<option value="${c}"${c===SHIPTO?' selected':''}>📦 ${n}</option>`).join('');
  sel.onchange=()=>{SHIPTO=sel.value;try{localStorage.setItem('rf_ship',SHIPTO)}catch{}SHIP_CBS.forEach(f=>f());toast('Mostrando tiendas que envían a '+SHIP_C[SHIPTO])}}}

/* Mapas: OpenStreetMap (y ENAIRE en normativa) solo se cargan cuando la persona lo pide */
function mapConsent(el,init){if(!el)return;let ok=false;try{ok=localStorage.getItem('rfMaps')==='1'}catch{}
  if(ok){init();return}
  const o=document.createElement('div');o.className='mapgate';
  o.innerHTML='<div><span class="mg-ic">🗺️</span><b>Mapa</b><p>El mapa lo sirven OpenStreetMap y, en normativa, ENAIRE. Al mostrarlo, tu navegador se conecta a sus servidores.</p><button type="button" class="btn p">Mostrar mapa</button></div>';
  el.appendChild(o);o.querySelector('button').onclick=()=>{try{localStorage.setItem('rfMaps','1')}catch{}o.remove();init()}}

/* Menú en dos bloques, barra inferior del móvil y país de envío */
{
const nav=document.querySelector('.nav'),sh=document.getElementById('sheet'),mb=document.getElementById('menuBtn'),sel=document.getElementById('shipTo'),slot=document.getElementById('shipSlot');
nav?.addEventListener('click',e=>{const b=e.target.closest('[data-ng]');if(!b)return;const k=b.dataset.ng;nav.querySelectorAll('[data-g]').forEach(x=>{x.hidden=x.dataset.g!==k});nav.querySelectorAll('[data-ng]').forEach(x=>x.classList.toggle('on',x===b))});
const names=()=>document.querySelectorAll('.shipname').forEach(e=>{e.textContent=SHIP_C[SHIPTO]});names();SHIP_CBS.push(names);
const mob=matchMedia('(max-width:760px)'),place=()=>{if(sel&&slot)(mob.matches?slot:nav.querySelector('.shiphome')||nav).appendChild(sel)};
if(sel){const h=document.createElement('span');h.className='shiphome';sel.replaceWith(h);h.appendChild(sel)}place();mob.addEventListener('change',place);
const open=v=>{if(!sh)return;sh.hidden=!v;mb.setAttribute('aria-expanded',v);document.body.classList.toggle('noscroll',v)};
if(mb)mb.onclick=()=>open(sh.hidden);
sh?.addEventListener('click',e=>{if(e.target===sh||e.target.id==='sheetX'||e.target.closest('a'))open(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')open(false)});
document.addEventListener('click',e=>{if(e.target.closest('[data-ship]')){if(mob.matches)open(true);sel?.focus();try{sel?.showPicker()}catch{}}});
}

/* Foto que no carga: icono en su lugar, nunca un hueco roto */
const NOI='<span class="noimg"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/></svg></span>';
const badImg=i=>{const p=i.closest('.deal .ph');if(p&&!p.classList.contains('no')){p.classList.add('no');i.outerHTML=NOI}};
document.addEventListener('error',e=>{if(e.target.tagName==='IMG')badImg(e.target)},true);
document.querySelectorAll('.deal .ph img').forEach(i=>{if(i.complete&&i.getAttribute('src')&&!i.naturalWidth)badImg(i)});

/* App: instalar desde la propia web. Si el navegador lo permite sale su ventana; si no, la página /app/ explica cómo */
{
const isApp=matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,cd=document.getElementById('appCard'),ab=document.getElementById('appBtn'),am=document.getElementById('appMsg');
const inst=async()=>{const e=window.RFI;if(!e)return false;window.RFI=null;e.prompt();const r=await e.userChoice.catch(()=>({}));if(r.outcome!=='accepted')window.RFI=e;return true};
let yaApp=isApp;try{yaApp=yaApp||localStorage.getItem('rf_inst')==='1'}catch{}
const sinAnuncio=()=>document.querySelectorAll('[data-appad]').forEach(x=>{x.hidden=true});if(yaApp)sinAnuncio();
if(isApp){try{localStorage.setItem('rf_inst','1')}catch{}document.querySelectorAll('[data-inst]').forEach(x=>{x.hidden=true});if(am){am.textContent='Ya la tienes instalada: la estás usando ahora mismo.';am.hidden=false}}
else{
  let no=false;try{no=localStorage.getItem('rf_app')==='0'}catch{}
  if(cd&&!no&&matchMedia('(max-width:760px)').matches)cd.hidden=false;
  const x=document.getElementById('appCardX');if(x)x.onclick=()=>{cd.hidden=true;try{localStorage.setItem('rf_app','0')}catch{}};
  /* iPhone y iPad: Apple no deja abrir la instalación desde un botón, así que se enseñan los dos toques en la misma pantalla */
  const ios=/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
  const SHR='<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 15V3M8 7l4-4 4 4"/><path d="M7 11H5v10h14V11h-2"/></svg>';
  const andr=/Android/.test(navigator.userAgent),otra=/; wv\)|FBAN|FBAV|Instagram|TikTok|Telegram/.test(navigator.userAgent)||/^android-app:/.test(document.referrer);
  const hoja=(t,cuerpo)=>{document.querySelector('.iosg')?.remove();const d=document.createElement('div');d.className='iosg';d.innerHTML=`<div role="dialog" aria-modal="true"><b>${t}</b>${cuerpo}<button type="button" class="btn" data-x>Entendido</button></div>`;document.body.appendChild(d);d.onclick=e=>{if(e.target===d||e.target.closest('[data-x]'))d.remove()};d.querySelector('button').focus();return d};
  const guia=()=>hoja('Instalar en dos toques',`<p><i>1</i><span>Pulsa el botón Compartir</span>${SHR}</p><small>Si no lo ves, está dentro del menú de los tres puntos.</small><p><i>2</i><span>Elige «Añadir a pantalla de inicio»</span></p>`);
  /* Android: se espera a que Chrome tenga lista la instalación y el propio botón la abre, sin salir de la página */
  const chrome=async()=>{let ya=[];try{ya=await navigator.getInstalledRelatedApps?.()||[]}catch{}
    if(ya.length){hoja('Ya la tienes instalada','<p><span>Búscala en tu pantalla de inicio o en la lista de aplicaciones.</span></p>');return}
    const d=hoja('Instalar RadarFPV',(otra?`<p><span>Estás dentro de otra aplicación. Ábrela en Chrome y pulsa otra vez Instalar.</span></p><a class="btn p" href="intent://${location.host}/app/#Intent;scheme=https;package=com.android.chrome;end">Abrir en Chrome</a>`:`<button type="button" class="btn p" data-ya disabled>Preparando la instalación…</button><small class="iw">Chrome tarda hasta 30 segundos la primera vez. No cierres esta ventana.</small>`)+'<small class="iw">También puedes hacerlo a mano: menú de los tres puntos → «Añadir a pantalla de inicio».</small>');
    const b=d.querySelector('[data-ya]');if(!b)return;
    const listo=()=>{b.disabled=false;b.textContent='Instalar ahora';d.querySelector('.iw')?.remove();b.onclick=()=>{d.remove();inst()}};
    if(window.RFI)listo();else addEventListener('beforeinstallprompt',()=>setTimeout(listo),{once:true})};
  document.addEventListener('click',e=>{if(!e.target.closest('[data-inst]'))return;if(window.RFI){e.preventDefault();inst()}else if(ios){e.preventDefault();guia()}else if(andr){e.preventDefault();chrome()}});
  if(ab&&(ios||andr)){ab.hidden=false;ab.dataset.inst=''}
  if(ab){const show=()=>{ab.hidden=false};if(window.RFI)show();addEventListener('beforeinstallprompt',show);if(!ios&&!andr)ab.onclick=inst}
  addEventListener('beforeinstallprompt',()=>{try{localStorage.removeItem('rf_inst')}catch{}});
  addEventListener('appinstalled',()=>{if(cd)cd.hidden=true;sinAnuncio();try{localStorage.setItem('rf_app','0');localStorage.setItem('rf_inst','1')}catch{}toast('App instalada: búscala en tu pantalla de inicio')});
}
}

/* Copiar un código de descuento */
document.addEventListener('click',e=>{const b=e.target.closest('[data-copy]');if(!b)return;navigator.clipboard?.writeText(b.dataset.copy).then(()=>toast('Código copiado'),()=>toast(b.dataset.copy))});
