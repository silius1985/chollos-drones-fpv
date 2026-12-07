/* Spots de la comunidad en un mapa real de Europa (Leaflet + OpenStreetMap) */
{
const COL={club:'#1d6fe0',libre:'#22a559',permiso:'#f2a900',prohibido:'#e0283c'};
const EST={club:'Campo de club',libre:'Vuelo libre',permiso:'Requiere permiso o coordinación',prohibido:'No se permite volar'};
const TYPES=['Freestyle','Racing','Bando','Long range','Cinematic','Agua y costa','Campo de club'];
const FLAG={ES:'España',PT:'Portugal',FR:'Francia',IT:'Italia',DE:'Alemania',NL:'Países Bajos',BE:'Bélgica',AT:'Austria',CH:'Suiza',PL:'Polonia',CZ:'Chequia',GR:'Grecia',IE:'Irlanda',SE:'Suecia',NO:'Noruega',DK:'Dinamarca',FI:'Finlandia',HR:'Croacia',SI:'Eslovenia',RO:'Rumanía',HU:'Hungría',GB:'Reino Unido'};
/* Spots de ejemplo: [nombre, lugar, país, lat, lon, tipo, estado, nota, autor y confirmaciones] */
const spots=[
['Cantera abandonada del norte','Madrid','ES',40.62,-3.62,'Freestyle','libre','Paredes altas y huecos para practicar. Propiedad privada: pide permiso.','@dani_fpv · 14 confirmaciones'],
['Explanada junto al río','Zaragoza','ES',41.67,-0.95,'Racing','libre','Campo amplio y llano, ideal para montar puertas.','@aragonquads · 9 confirmaciones'],
['Campo del club local','Valencia','ES',39.47,-0.55,'Campo de club','club','Admite multirrotores los domingos. Hay que ser socio o ir invitado.','@marta.cine · 22 confirmaciones'],
['Nave industrial vacía','Sevilla','ES',37.40,-5.85,'Bando','permiso','Muy buena para freestyle. Contactar con el propietario antes.','@pablo_rips · 6 confirmaciones'],
['Mirador de montaña','Bizkaia','ES',43.18,-2.85,'Long range','libre','Vistas abiertas, viento fuerte por la tarde.','@iker_dives · 18 confirmaciones'],
['Volcán y malpaís','Tenerife','ES',28.25,-16.60,'Cinematic','permiso','Parque nacional: necesita permiso.','@canariasfly · 8 confirmaciones'],
['Acantilados de la costa','Algarve','PT',37.08,-8.67,'Agua y costa','libre','Dives sobre el mar al atardecer. Mucho viento en verano.','@algarve_fpv · 11 confirmaciones'],
['Fábrica de corcho abandonada','Setúbal','PT',38.55,-8.85,'Bando','permiso','Edificio grande con huecos amplios. Pide permiso.','@lisboaquads · 5 confirmaciones'],
['Terrain du club RC','Lyon','FR',45.70,4.95,'Campo de club','club','Campo de aeromodelismo con zona para multirrotores.','@lyon_fpv · 17 confirmaciones'],
['Falaises de la côte','Normandía','FR',49.71,0.20,'Agua y costa','permiso','Acantilados espectaculares. Zona protegida: revisa Géoportail.','@normandy_dives · 9 confirmaciones'],
['Cava dismessa','Lombardía','IT',45.62,9.45,'Freestyle','libre','Antigua cantera con desniveles grandes.','@milano_freestyle · 12 confirmaciones'],
['Colline delle Dolomiti','Trentino','IT',46.40,11.85,'Long range','permiso','Montañas para mountain surfing. Revisa D-Flight antes.','@dolomiti_lr · 20 confirmaciones'],
['Bando Kraftwerk','Renania','DE',51.45,7.00,'Bando','permiso','Antigua central industrial. Solo con permiso del propietario.','@ruhr_fpv · 7 confirmaciones'],
['Modellflugplatz','Baviera','DE',48.25,11.60,'Campo de club','club','Campo de club con horario para drones FPV los sábados.','@bayern_quads · 15 confirmaciones'],
['Polder abierto','Holanda Meridional','NL',51.95,4.55,'Racing','prohibido','Ya no se permite: zona de control del aeropuerto.','@dutchrippers · 10 confirmaciones'],
].map(r=>({n:r[0],p:r[1],c:r[2],lat:r[3],lon:r[4],t:r[5],e:r[6],d:r[7],f:r[8]}));
let cf='Todos',tf='Todos',sel=0,adding=false,map,layer;
const vis=()=>spots.map((s,i)=>({...s,i})).filter(s=>(cf==='Todos'||s.c===cf)&&(tf==='Todos'||s.t===tf));
function detail(){
  const s=spots[sel];
  $('#det').innerHTML=s?`<div class="osd">${esc(EST[s.e].toUpperCase())}</div><h3 style="font-size:24px">${esc(s.n)}</h3><p>${esc(s.p)}, ${esc(FLAG[s.c]||s.c)} · ${esc(s.t)}</p><p>${esc(s.d)}</p><p>${s.t==='Bando'?'Suelen ser propiedad privada: pide permiso y no entres en zonas valladas. ':''}Antes de volar, revisa el mapa oficial de zonas de ${esc(FLAG[s.c]||'ese país')}.</p><p style="font-size:13px">${s.f?'Añadido por '+esc(s.f):'Añadido por ti · +50 puntos cuando otros pilotos lo confirmen'}</p>`:'';
}
function draw(fit){
  const v=vis();
  $('#spotCount').textContent=`${v.length} spots`;
  $('#spotList').innerHTML=v.map(s=>`<button class="li" data-i="${s.i}"><span>${esc(s.n)}<br><small>${esc(s.p)}, ${esc(FLAG[s.c]||s.c)} · ${esc(s.t)}</small></span><span style="color:${COL[s.e]};font-size:22px">●</span></button>`).join('')||'<p class="sample">No hay spots con este filtro todavía. ¡Añade el primero!</p>';
  detail();
  if(!map)return;
  layer.clearLayers();
  v.forEach(s=>L.circleMarker([s.lat,s.lon],{radius:s.i===sel?11:7,color:'#fff',weight:2,fillColor:COL[s.e],fillOpacity:1}).addTo(layer).bindTooltip(s.n).on('click',()=>{sel=s.i;draw()}));
  if(fit&&v.length)map.fitBounds(L.latLngBounds(v.map(s=>[s.lat,s.lon])).pad(.25),{maxZoom:8});
}
const countries=[...new Set(spots.map(s=>s.c))];
$('#countryF').innerHTML=['Todos',...countries].map(c=>`<button class="chip${c==='Todos'?' on':''}" data-c="${c}">${c==='Todos'?'Toda Europa':esc(FLAG[c]||c)}</button>`).join('');
$('#countryF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;cf=b.dataset.c;[...$('#countryF').children].forEach(x=>x.classList.toggle('on',x===b));const v=vis();if(v.length)sel=v[0].i;draw(true)};
$('#typeF').innerHTML=['Todos',...TYPES].map(t=>`<button class="chip${t==='Todos'?' on':''}" data-t="${t}">${t==='Todos'?'Todos los tipos':t}</button>`).join('');
$('#typeF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;tf=b.dataset.t;[...$('#typeF').children].forEach(x=>x.classList.toggle('on',x===b));draw()};
$('#spotList').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;sel=+b.dataset.i;draw();if(map)map.setView([spots[sel].lat,spots[sel].lon],Math.max(map.getZoom(),9))};
$('#addSpot').onclick=()=>{adding=!adding;$('#map').classList.toggle('adding',adding);$('#addSpot').textContent=adding?'Toca el mapa donde está el spot…':'+ Añadir spot'};
if(window.L){
  map=L.map('map',{scrollWheelZoom:false}).setView([46.5,6],4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(map);
  layer=L.layerGroup().addTo(map);
  map.on('click',e=>{if(!adding)return;adding=false;$('#map').classList.remove('adding');$('#addSpot').textContent='+ Añadir spot';openM('spot',{lat:e.latlng.lat,lon:e.latlng.lng})});
}
HOOKS.spot=ctx=>{spots.push({n:$('#nn').value,p:$('#np').value,c:$('#nc').value,t:$('#nt').value,e:$('#ne').value,d:$('#nd').value||'Sin notas todavía.',lat:ctx.lat,lon:ctx.lon});sel=spots.length-1;cf='Todos';[...$('#countryF').children].forEach(x=>x.classList.toggle('on',x.dataset.c==='Todos'));draw();toast('Spot añadido: ganarás 50 puntos cuando otros pilotos lo confirmen')};
draw();
}
