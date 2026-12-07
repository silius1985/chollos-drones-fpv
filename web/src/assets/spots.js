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
function detail(){
  const s=spots[sel];
  $('#det').innerHTML=s?`<div class="osd">${esc(EST[s.e].toUpperCase())}</div><h3 style="font-size:24px">${esc(s.n)}</h3><p>${esc(s.p)}, ${esc(FLAG[s.c]||s.c)} · ${esc(s.t)}</p><p>${esc(s.d)}</p><p>${s.t==='Bando'?'Suelen ser propiedad privada: pide permiso y no entres en zonas valladas. ':''}Antes de volar, revisa el mapa oficial de zonas de ${esc(FLAG[s.c]||'ese país')}.</p><p style="font-size:13px">${s.f?(s.f.startsWith('@')?'Añadido por '+esc(s.f):esc(s.f)):'Añadido por ti · +50 puntos cuando otros pilotos lo confirmen'}</p>`:'';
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
