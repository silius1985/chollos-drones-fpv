/* Spots de la comunidad en un mapa real de Europa (Leaflet + OpenStreetMap) */
{
const COL={club:'#1d6fe0',libre:'#22a559',permiso:'#f2a900',prohibido:'#e0283c'};
const EST={club:'Campo de club',libre:'Vuelo libre',permiso:'Requiere permiso o coordinación',prohibido:'No se permite volar'};
const TYPES=['Bando','Long range','Cinematic','Agua y costa','Campo abierto','Freestyle','Racing','Campo de club','Otros'];
const FLAG={ES:'España',IS:'Islandia',PT:'Portugal',FR:'Francia',IT:'Italia',DE:'Alemania',NL:'Países Bajos',BE:'Bélgica',AT:'Austria',CH:'Suiza',PL:'Polonia',CZ:'Chequia',GR:'Grecia',IE:'Irlanda',SE:'Suecia',NO:'Noruega',DK:'Dinamarca',FI:'Finlandia',HR:'Croacia',SI:'Eslovenia',RO:'Rumanía',HU:'Hungría',GB:'Reino Unido'};
/* Spots conocidos por la comunidad FPV (de directorios como fpv.place, orbitadrone.com o drone-spot.tech, y sitios míticos). [nombre, lugar, país, lat, lon, tipo, estado, nota, fuente] */
const spots=[
["Pico do Arieiro", "Madeira", "PT", 32.735, -16.928, "Long range", "permiso", "Uno de los sitios más míticos del FPV de montaña en Europa. Parque natural y mucho turismo: revisa las zonas de ANAC y vuela sin gente debajo.", "Spot conocido de la comunidad"],
["Porto Moniz y las piscinas de lava", "Madeira", "PT", 32.868, -17.168, "Agua y costa", "permiso", "Costa volcánica con piscinas naturales. Zona turística: evita sobrevolar bañistas.", "Spot conocido de la comunidad"],
["Lago di Sorapis", "Dolomitas", "IT", 46.518, 12.218, "Cinematic", "permiso", "Lago turquesa en las Dolomitas. Las Dolomitas son Patrimonio UNESCO y en gran parte no se puede volar: confirma en D-Flight.", "Spot conocido de la comunidad"],
["Tre Cime di Lavaredo", "Dolomitas", "IT", 46.619, 12.302, "Long range", "permiso", "Icono del mountain surfing. Zona protegida con restricciones: confirma en D-Flight antes.", "Spot conocido de la comunidad"],
["Consonno, el pueblo abandonado", "Lecco, Lombardía", "IT", 45.824, 9.393, "Bando", "permiso", "Antigua \"ciudad de los juguetes\" abandonada, muy popular entre pilotos FPV y fotógrafos. Propiedad privada.", "Spot conocido de la comunidad"],
["Craco, pueblo fantasma", "Basilicata", "IT", 40.379, 16.439, "Bando", "permiso", "Pueblo medieval abandonado en lo alto de una colina. Acceso regulado: pide permiso al ayuntamiento.", "Spot conocido de la comunidad"],
["Belchite viejo", "Zaragoza", "ES", 41.304, -0.751, "Bando", "permiso", "Ruinas del pueblo de la Guerra Civil. Las visitas son guiadas: pide autorización al ayuntamiento para volar.", "Spot conocido de la comunidad"],
["Bardenas Reales", "Navarra", "ES", 42.18, -1.48, "Long range", "prohibido", "Paisaje desértico famoso, pero contiene un polígono de tiro militar y es parque natural: no se permite volar sin autorización.", "Spot conocido de la comunidad"],
["Acantilados de Étretat", "Normandía", "FR", 49.707, 0.188, "Agua y costa", "permiso", "Arcos y agujas de roca sobre el mar. Zona muy turística: revisa Géoportail y vuela temprano.", "Spot conocido de la comunidad"],
["Islas Feroe (Gásadalur)", "Vágar", "DK", 62.106, -7.437, "Cinematic", "permiso", "Cascada de Múlafossur cayendo al mar. Normas de drones estrictas cerca de pueblos y carreteras, y muy cerca del aeropuerto de Vágar.", "Spot conocido de la comunidad"],
["Lofoten (Reine)", "Nordland", "NO", 67.932, 13.089, "Long range", "libre", "Montañas que caen al mar, un clásico del FPV nórdico. Respeta pueblos y gente.", "Spot conocido de la comunidad"],
["Cervino (Matterhorn) desde Zermatt", "Valais", "CH", 45.976, 7.658, "Long range", "permiso", "Montaña mítica. Hay zonas restringidas cerca de Zermatt y helipuertos: consulta el mapa de OFAC/BAZL.", "Spot conocido de la comunidad"],
["Acantilados de Moher", "Clare", "IE", 52.972, -9.426, "Agua y costa", "prohibido", "No se permite volar drones en el recinto de los acantilados.", "Spot conocido de la comunidad"],
["Teufelsberg", "Berlín", "DE", 52.497, 13.241, "Bando", "permiso", "Antigua estación de escucha muy famosa entre pilotos. Berlín tiene muchas zonas restringidas: revisa el mapa DIPUL antes de volar.", "Spot conocido de la comunidad"],
["Sächsische Schweiz (Bastei)", "Sajonia", "DE", 50.962, 14.073, "Cinematic", "prohibido", "Formaciones de roca espectaculares, pero es parque nacional: no se permite volar.", "Spot conocido de la comunidad"],
["Benagil y las cuevas del Algarve", "Lagoa, Algarve", "PT", 37.087, -8.426, "Agua y costa", "permiso", "Costa de acantilados y cuevas. Muy concurrida en verano: vuela fuera de temporada.", "Spot conocido de la comunidad"],
["Bando al norte de Torrenostra", "Torreblanca, Castellón", "ES", 40.235, 0.215, "Bando", "libre", "Edificio abandonado junto a la costa.", "Fuente: fpv.place"],
["Fábrica abandonada de corcho", "Villanueva del Río y Minas, Sevilla", "ES", 37.656, -5.708, "Bando", "libre", "Antigua fábrica abandonada con acceso. Aparece en dos directorios.", "Fuente: fpv.place · orbitadrone.com"],
["Antigua hípica abandonada (\"Cuartel general de la RR\")", "Aiguamúrcia, Tarragona", "ES", 41.33, 1.37, "Bando", "libre", "Huecos pequeños solo para pilotos con experiencia. Autopista muy cerca: cuidado.", "Fuente: orbitadrone.com"],
["Marmellar, pueblo abandonado", "El Montmell, Tarragona", "ES", 41.3, 1.48, "Bando", "libre", "Pueblo fantasma de montaña con casas e iglesia. Pozos ocultos y ruinas que pueden derrumbarse.", "Fuente: orbitadrone.com"],
["Fortuna Hills (\"FPV City\")", "Fortuna, Murcia", "ES", 38.18, -1.17, "Bando", "libre", "Urbanización abandonada a medio construir con mucho terreno. Los pilotos de la zona la llaman FPV City.", "Fuente: Revista Drone User"],
["Festival Club Ibiza (grafitis)", "Sant Josep de sa Talaia, Ibiza", "ES", 38.92, 1.32, "Bando", "permiso", "Discoteca abandonada con grafitis. Muy cerca del aeropuerto de Ibiza: revisa ENAIRE.", "Fuente: fpv.place"],
["Málaga del Fresno", "Guadalajara", "ES", 40.88, -3.27, "Bando", "libre", "Spot \"insólito\" listado en el directorio.", "Fuente: drone-spot.tech"],
["Vallter 2000", "Setcases, Girona", "ES", 42.43, 2.27, "Long range", "permiso", "Mountain surfing en el Pirineo, sobre los 2.400 m. Dentro de espacio natural: revisa permisos.", "Fuente: AirVuz"],
["Mallos de Riglos (mirador del circo)", "Las Peñas de Riglos, Huesca", "ES", 42.35, -0.73, "Long range", "libre", "Paredes verticales de conglomerado, ideal para planos de montaña.", "Fuente: fpv.place"],
["Mirador Lomo Molino", "El Tanque, Tenerife", "ES", 28.36, -16.78, "Long range", "libre", "Mirador en altura del norte de Tenerife.", "Fuente: fpv.place"],
["Santuario de Sant Salvador", "Felanitx, Mallorca", "ES", 39.45, 3.17, "Long range", "libre", "Montaña con santuario y vistas a toda la costa este.", "Fuente: fpv.place"],
["La Cruz de Benidorm", "Benidorm, Alicante", "ES", 38.55, -0.12, "Long range", "permiso", "Montaña sobre la ciudad. Entorno urbano: hay que comunicar el vuelo a Interior.", "Fuente: drone-spot.tech"],
["La pista (gran claro)", "Riego de la Vega, León", "ES", 42.39, -5.98, "Campo abierto", "libre", "Pista abierta junto a una explanada grande.", "Fuente: orbitadrone.com"],
["Pantà de Boadella", "Darnius, Girona", "ES", 42.35, 2.83, "Agua y costa", "libre", "Embalse, bueno para vuelos rasantes sobre el agua.", "Fuente: fpv.place · drone-spot.tech"],
["Pantà de Foix", "Castellet i la Gornal, Barcelona", "ES", 41.26, 1.65, "Agua y costa", "permiso", "Embalse con bosque, castillo y presa. Bajo el CTR de Barcelona.", "Fuente: orbitadrone.com"],
["Pantà de Sau", "Vilanova de Sau, Barcelona", "ES", 41.97, 2.4, "Agua y costa", "libre", "Embalse con el campanario sumergido.", "Fuente: drone-spot.tech"],
["Platja de les Madrigueres", "El Vendrell, Tarragona", "ES", 41.17, 1.53, "Agua y costa", "libre", "Playa natural tranquila, sin restricciones cuando se publicó.", "Fuente: orbitadrone.com"],
["Santuari Cel Obert", "Cassovall, Lleida", "ES", 42.3, 1.4, "Otros", "permiso", "Pueblo pequeño con río. En el límite del espacio aéreo del aeropuerto de La Seu.", "Fuente: orbitadrone.com"],
["Torrent de Pareis", "Escorca, Mallorca", "ES", 39.86, 2.81, "Agua y costa", "permiso", "Desembocadura del torrente. Serra de Tramuntana: zona protegida.", "Fuente: fpv.place · drone-spot.tech"],
["Faro de Cap Blanc", "Llucmajor, Mallorca", "ES", 39.36, 2.79, "Agua y costa", "permiso", "Acantilados. Cerca del espacio aéreo de Palma: revisa ENAIRE.", "Fuente: orbitadrone.com"],
["Punta de n’Amer", "Sant Llorenç des Cardassar, Mallorca", "ES", 39.57, 3.39, "Agua y costa", "libre", "Cabo con torre defensiva.", "Fuente: fpv.place"],
["Cala Macarella", "Ciutadella, Menorca", "ES", 39.94, 3.94, "Agua y costa", "libre", "Cala de agua turquesa. Evitar con la playa llena.", "Fuente: fpv.place"],
["Far des Moscarter", "Sant Joan de Labritja, Ibiza", "ES", 39.115, 1.53, "Agua y costa", "libre", "Faro sobre acantilados.", "Fuente: fpv.place"],
["Playa Jardín", "Puerto de la Cruz, Tenerife", "ES", 28.415, -16.56, "Agua y costa", "libre", "Playa de arena negra.", "Fuente: fpv.place · drone-spot.tech"],
["Dunas de Maspalomas", "San Bartolomé de Tirajana, Gran Canaria", "ES", 27.74, -15.58, "Otros", "permiso", "Reserva natural: revisa permisos antes de volar.", "Fuente: fpv.place · drone-spot.tech"],
["Playa de Valdoviño", "Valdoviño, A Coruña", "ES", 43.61, -8.15, "Agua y costa", "libre", "Playa abierta del Atlántico.", "Fuente: fpv.place"],
["Urros de Liencres (playa del Portío)", "Piélagos, Cantabria", "ES", 43.475, -3.95, "Agua y costa", "libre", "Islotes rocosos frente a la costa.", "Fuente: fpv.place"],
["La Ojerada", "Bareyo, Cantabria", "ES", 43.48, -3.62, "Agua y costa", "libre", "Arco natural en el acantilado.", "Fuente: fpv.place"],
["Flysch de Deba-Zumaia", "Gipuzkoa", "ES", 43.3, -2.3, "Agua y costa", "permiso", "Acantilados de flysch. Geoparque: revisa restricciones.", "Fuente: drone-spot.tech"],
["Embalse de Eugi", "Esteribar, Navarra", "ES", 42.97, -1.52, "Agua y costa", "libre", "Embalse rodeado de bosque.", "Fuente: drone-spot.tech"],
["Embalse de Zahara-El Gastor", "Cádiz", "ES", 36.84, -5.38, "Agua y costa", "permiso", "En el entorno de la Sierra de Grazalema: revisa permisos.", "Fuente: drone-spot.tech"],
["Alcoutim / río Guadiana", "Sanlúcar de Guadiana, Huelva", "ES", 37.47, -7.47, "Agua y costa", "libre", "Río frontera con Portugal.", "Fuente: fpv.place"]
].map(r=>({n:r[0],p:r[1],c:r[2],lat:r[3],lon:r[4],t:r[5],e:r[6],d:r[7],f:r[8]}));
let cf='Todos',tf='Todos',sel=0,adding=false,map,layer;
const vis=()=>spots.map((s,i)=>({...s,i})).filter(s=>(cf==='Todos'||s.c===cf)&&(tf==='Todos'||s.t===tf));
const ENAIRE_APP='https://drones.enaire.es/';
function detail(){
  const s=spots[sel];
  $('#det').innerHTML=s?`<div class="osd">${esc(EST[s.e].toUpperCase())}</div><h3 style="font-size:24px">${esc(s.n)}</h3><p>${esc(s.p)}, ${esc(FLAG[s.c]||s.c)} · ${esc(s.t)}</p><p>${esc(s.d)}</p>${s.z?`<p class="sample">Zonas en este punto según ENAIRE: ${esc(s.z)}</p>`:''}${s.t==='Bando'?'<p>Suelen ser propiedad privada: pide permiso y no entres en zonas valladas.</p>':''}<p class="warnline">${s.c==='ES'?`Antes de volar, consulta <a href="${ENAIRE_APP}" target="_blank" rel="noopener">ENAIRE Drones</a>.`:`Antes de volar, consulta el mapa oficial de zonas de ${esc(FLAG[s.c]||'ese país')} (enlace en la página de normativa).`}</p><p style="font-size:13px">${s.f?(s.f.startsWith('@')?'Añadido por '+esc(s.f.slice(1))+(s.id?` · confirmado por ${s.k||0} piloto${s.k===1?'':'s'}`:''):esc(s.f)):''}</p>${s.id?`<div class="row"><button class="btn" data-conf="${s.id}">✓ He volado aquí</button><button class="chip" data-srep="${s.id}" title="Denunciar">⚑</button></div>`:''}`:'';
}
function draw(fit){
  const v=vis();
  $('#spotCount').textContent=`${v.length} spots`;
  $('#spotList').innerHTML=v.map(s=>`<button class="li" data-i="${s.i}"><span>${esc(s.n)}<br><small>${esc(s.p)}, ${esc(FLAG[s.c]||s.c)} · ${esc(s.t)}</small></span><span style="color:${COL[s.e]};font-size:22px">●</span></button>`).join('')||'<p class="sample">No hay spots con este filtro todavía. ¡Añade el primero!</p>';
  detail();
  if(!map)return;
  layer.clearLayers();
  v.forEach(s=>L.circleMarker([s.lat,s.lon],{radius:s.i===sel?12:7,color:s.i===sel?'#ff7a33':'#fff',weight:s.i===sel?4:2,fillColor:COL[s.e],fillOpacity:1}).addTo(layer).bindTooltip(s.n).on('click',()=>{sel=s.i;draw()}));
  if(fit&&v.length)map.fitBounds(L.latLngBounds(v.map(s=>[s.lat,s.lon])).pad(.25),{maxZoom:8});
}
$('#countryF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;cf=b.dataset.c;[...$('#countryF').children].forEach(x=>x.classList.toggle('on',x===b));const v=vis();if(v.length)sel=v[0].i;draw(true)};
$('#typeF').innerHTML=['Todos',...TYPES].map(t=>`<button class="chip${t==='Todos'?' on':''}" data-t="${t}">${t==='Todos'?'Todos los tipos':t}</button>`).join('');
$('#typeF').onclick=e=>{const b=e.target.closest('.chip');if(!b)return;tf=b.dataset.t;[...$('#typeF').children].forEach(x=>x.classList.toggle('on',x===b));draw()};
$('#spotList').onclick=e=>{const b=e.target.closest('[data-i]');if(!b)return;sel=+b.dataset.i;draw();if(map)map.setView([spots[sel].lat,spots[sel].lon],Math.max(map.getZoom(),9))};
$('#addSpot').onclick=()=>{if(!RF.user){openM('login','registro');toast('Crea una cuenta gratis para añadir spots.');return}adding=!adding;$('#map').classList.toggle('adding',adding);$('#addSpot').textContent=adding?'Toca el mapa donde está el spot…':'+ Añadir spot'};
function setCountries(){const cs=[...new Set(spots.map(s=>s.c))];$('#countryF').innerHTML=['Todos',...cs].map(c=>`<button class="chip${c===cf?' on':''}" data-c="${c}">${c==='Todos'?'Toda Europa':esc(FLAG[c]||c)}</button>`).join('')}
async function loadDb(){const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('spots').select('id,name,place,country,lat,lon,type,state,notes,zone_info,confirmations,profiles!spots_user_id_fkey(username)').eq('status','publicado').order('created_at',{ascending:false}).limit(1000);
  for(let i=spots.length-1;i>=0;i--)if(spots[i].id)spots.splice(i,1);
  (data||[]).forEach(r=>spots.push({id:r.id,n:r.name,p:r.place||'',c:r.country,lat:r.lat,lon:r.lon,t:r.type,e:r.state||'libre',d:r.notes||'',z:r.zone_info||'',k:r.confirmations,f:'@'+(r.profiles?.username||'piloto')}));
  setCountries();draw()}
/* Filtro de ENAIRE: solo se bloquean los spots dentro de un CTR, una ATZ o el entorno de aeródromos y helipuertos */
const ZG='https://servais.enaire.es/insigniads/rest/services/NSF_SRV/SRV_UAS_ZG_data_V2/FeatureServer/';
const strip=t=>String(t||'').replace(/<[^>]*>/g,' ').replace(/Datos NO AIP\.?/i,'').replace(/Fuente de la información:.*$/i,'').replace(/\s+/g,' ').trim();
async function zones(lat,lon){const g=`${lon},${lat}`;
  const r=await Promise.all([0,1,2,3].map(l=>fetch(`${ZG}${l}/query?geometry=${g}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=identifier,name,type,reasons&returnGeometry=false&f=json`).then(x=>x.json()).then(j=>{if(j.error)throw 0;return (j.features||[]).map(f=>f.attributes)})));
  return r.flat()}
const blocking=z=>{const id=String(z.identifier||'').trim(),n=strip(z.name);
  if(!/AIR_TRAFFIC/.test(z.reasons||''))return false;
  if(/^(LE|GC)[RDP]\d/i.test(id)||/TMA/i.test(n+id))return false;
  return /^(CTR|ATZ)\b/i.test(n)||/_CT$|\sAT$/.test(id)||/^[A-Z]{4}(\/[A-Z]{4})?\d+$/.test(id)||/helipuerto|helisuperficie|hospital|heli/i.test(n)};
const label=z=>{const n=strip(z.name);if(n)return n;return {PRIVACY:'zona de privacidad o infraestructura',POPULATION:'zona urbana',NATURE:'espacio natural',SENSITIVE:'infraestructura sensible'}[String(z.reasons||'').split(',')[0]]||'zona geográfica UAS'};
M.spot=()=>`<h3 style="font-size:26px">Nuevo spot</h3>${F('Nombre','<input id="nn" required minlength="2" maxlength="80">')}${F('Localidad o región','<input id="np" required maxlength="80">')}${F('País',`<select id="nc">${Object.entries(FLAG).map(([c,n])=>`<option value="${c}"${c==='ES'?' selected':''}>${n}</option>`).join('')}</select>`)}${F('Tipo',`<select id="nt">${TYPES.map(t=>`<option>${t}</option>`).join('')}</select>`)}${F('Estado','<select id="ne"><option value="libre">Vuelo libre</option><option value="permiso">Requiere permiso o coordinación</option><option value="club">Campo de club</option></select>')}${F('Notas','<textarea id="nd" rows="2" maxlength="600" placeholder="Acceso, viento, aparcamiento, propiedad privada…"></textarea>')}<p class="sample" style="margin:0">En España comprobamos las zonas de ENAIRE: no se publican spots dentro de un CTR ni cerca de aeródromos o helipuertos. Antes de volar, consulta siempre ENAIRE Drones.</p><button class="btn p">Guardar spot</button>`;
HOOKS.spot=async c=>{RF.need();const country=$('#nc').value;let info=null;
  if(country==='ES'){let z;try{z=await zones(c.lat,c.lon)}catch(e){throw new Error('No hemos podido consultar ENAIRE ahora. Inténtalo en unos minutos.')}
    const bad=z.filter(blocking);if(bad.length)throw new Error('Ese punto está dentro de '+label(bad[0])+'. No publicamos spots en CTR ni cerca de aeródromos o helipuertos.');
    info=[...new Set(z.map(label))].slice(0,4).join(' · ')||null}
  const {data,error}=await RF.sb.from('spots').insert({name:$('#nn').value.trim(),place:$('#np').value.trim(),country,lat:c.lat,lon:c.lon,type:$('#nt').value,state:$('#ne').value,notes:$('#nd').value.trim()||null,zone_info:info}).select('id,status').single();
  if(error)throw error;toast(data.status==='publicado'?'Spot publicado: ganarás 50 mAh cuando lo confirmen 3 pilotos':'Spot recibido: lo revisaremos antes de publicarlo');
  await loadDb();const i=spots.findIndex(s=>s.id===data.id);if(i>=0){sel=i;draw();if(map)map.setView([c.lat,c.lon],11)}};
$('#det').addEventListener('click',async e=>{try{
  const cb=e.target.closest('[data-conf]');if(cb){RF.need();const {error}=await RF.sb.from('spot_confirmations').insert({spot_id:+cb.dataset.conf});if(error)throw error;toast('¡Gracias por confirmarlo!');await loadDb();return}
  const rb=e.target.closest('[data-srep]');if(rb)await RF.report('spots',+rb.dataset.srep)}catch(err){toast(RF.msg(err))}});
if(window.L)mapConsent($('#map'),()=>{
  map=L.map('map',{scrollWheelZoom:false}).setView([46.5,6],4);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap'}).addTo(map);
  layer=L.layerGroup().addTo(map);
  map.on('click',e=>{if(!adding)return;adding=false;$('#map').classList.remove('adding');$('#addSpot').textContent='+ Añadir spot';
    if(window.tmpPin)map.removeLayer(tmpPin);
    window.tmpPin=L.marker(e.latlng,{icon:L.divIcon({className:'newpin',html:'<span></span>',iconSize:[26,26],iconAnchor:[13,26]})}).addTo(map);
    map.panTo(e.latlng);openM('spot',{lat:e.latlng.lat,lon:e.latlng.lng})});
  new MutationObserver(()=>{if(!$('#modal').classList.contains('on')&&window.tmpPin){map.removeLayer(tmpPin);window.tmpPin=null}}).observe($('#modal'),{attributes:true,attributeFilter:['class']});
  draw(true);
});
setCountries();
draw();
loadDb();
}
