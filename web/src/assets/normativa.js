{
const NORM_URL="https://raw.githubusercontent.com/silius1985/chollos-drones-fpv/main/data/normativa.json";
const ZG="https://servais.enaire.es/insigniads/rest/services/NSF_SRV/SRV_UAS_ZG_data_V2/FeatureServer/";
const ZG_MAP="https://servais.enaire.es/insignia/rest/services/NSF_SRV/SRV_UAS_ZG_V0/MapServer/export";
const fdate=d=>{try{return new Date(d+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'})}catch{return d}};
const ago=iso=>{const m=Math.max(1,Math.round((Date.now()-new Date(iso))/6e4));return m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`};

/* Guía y cambios */
const renderN=n=>{if(!document.querySelector('#nGuide'))return;
  document.querySelector('#nGuide').innerHTML=(n.guia||[]).map((g,i)=>`<details${i<2?' open':''}><summary>${esc(g.q)}</summary><p>${esc(g.a)}</p>${g.url?`<a href="${esc(g.url)}" target="_blank" rel="noopener">Fuente oficial</a>`:''}</details>`).join('');
  document.querySelector('#nHist').innerHTML=(n.historial||[]).slice(0,6).map(h=>`<li><time>${esc(fdate(h.fecha))}</time><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.titulo)}</a></li>`).join('');
  document.querySelector('#nChecked').textContent=`Normativa comprobada ${ago(n.checked)}`;
  const a=Object.values(n.sources||{}).map(s=>s.lastModified).filter(Boolean).sort().pop()||(n.historial||[]).map(h=>h.fecha).sort().pop();
  document.querySelector('#nAesa').textContent=a?`Último cambio oficial: ${fdate(a)}`:'';
  document.querySelector('#nRev').textContent=n.needsReview?'Hay un cambio reciente en revisión':(n.reviewed?`Guía revisada el ${fdate(n.reviewed)}`:'');
};
try{renderN(JSON.parse(document.getElementById('nData').textContent))}catch{}
fetch(NORM_URL+'?t='+Math.floor(Date.now()/3e5),{cache:'no-store'}).then(r=>r.json()).then(renderN).catch(()=>{});

/* Mapa de zonas ENAIRE */
const TYPE={PROHIBITED:'Prohibido',REQ_AUTHORIZATION:'Requiere autorización',CONDITIONAL:'Condicionado',NO_RESTRICTION:'Sin restricción'};
const REASON={AIR_TRAFFIC:'tráfico aéreo',SENSITIVE:'infraestructura sensible',PRIVACY:'privacidad',POPULATION:'zona urbana',NATURE:'medio ambiente',NOISE:'ruido',FOREIGN_TERRITORY:'territorio extranjero',EMERGENCY:'emergencia',OTHER:'otros motivos'};
const clean=h=>String(h||'').replace(/<(?!\/?(p|b|br)\b)[^>]*>/gi,'').replace(/ on\w+="[^"]*"/gi,'');
if(window.L&&document.querySelector('#zmap')){
  const map=L.map('zmap',{scrollWheelZoom:false}).setView([40.2,-3.7],6);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:18,attribution:'© OpenStreetMap · Zonas UAS © ENAIRE'}).addTo(map);
  const Z=L.GridLayer.extend({createTile(c){const img=document.createElement('img'),b=this._tileCoordsToBounds(c),P=L.CRS.EPSG3857,sw=P.project(b.getSouthWest()),ne=P.project(b.getNorthEast());
    img.src=`${ZG_MAP}?bbox=${sw.x},${sw.y},${ne.x},${ne.y}&bboxSR=3857&imageSR=3857&size=256,256&format=png32&transparent=true&f=image`;img.style.opacity=.55;return img}});
  new Z({tileSize:256}).addTo(map);
  let mk;
  map.on('click',async e=>{
    const {lat,lng}=e.latlng;mk?mk.setLatLng(e.latlng):mk=L.marker(e.latlng).addTo(map);
    document.querySelector('#zinfo').innerHTML=`<b>Consultando ENAIRE…</b><div class="sample">${lat.toFixed(4)}, ${lng.toFixed(4)}</div>`;
    const g=encodeURIComponent(JSON.stringify({x:lng,y:lat,spatialReference:{wkid:4326}}));
    const res=await Promise.all([0,1,2,3].map(l=>fetch(`${ZG}${l}/query?geometry=${g}&geometryType=esriGeometryPoint&inSR=4326&spatialRel=esriSpatialRelIntersects&outFields=name,type,reasons,message,lower,upper,uom,lowerReference,upperReference&returnGeometry=false&f=json`).then(r=>r.json()).then(j=>{if(j.error)throw 0;return j.features||[]}).catch(()=>null)));
    const failed=res.some(x=>x===null),z=res.flat().filter(Boolean).map(f=>f.attributes);
    const head=`<div class="sample">${lat.toFixed(4)}, ${lng.toFixed(4)} · datos de ENAIRE</div>`;
    if(!z.length){document.querySelector('#zinfo').innerHTML=failed?`<b>No se pudo consultar ENAIRE ahora.</b>${head}<div class="sample">Usa ENAIRE Drones directamente.</div>`:`<b>No hay zonas geográficas UAS en este punto.</b>${head}<div class="sample">Siguen aplicando las reglas generales y los NOTAM: revisa ENAIRE Drones antes de volar.</div>`;return}
    document.querySelector('#zinfo').innerHTML=`<b>${z.length} zona${z.length>1?'s':''} en este punto</b>${head}`+z.map(a=>`<div class="zone"><b>${esc(a.name||'Zona sin nombre')}</b><span class="zt ${esc(a.type)}">${esc(TYPE[a.type]||a.type)}</span><span class="tag">${esc(String(a.reasons||'').split(',').map(r=>REASON[r.trim()]||r).join(', '))}</span>${a.upper!=null?`<span class="tag">${esc(a.lower)}–${esc(a.upper)} ${esc(String(a.uom).toLowerCase())}</span>`:''}${a.message?`<div class="msg">${clean(a.message)}</div>`:''}</div>`).join('')+(failed?'<div class="sample">Alguna capa de ENAIRE no respondió: puede faltar alguna zona.</div>':'');
  });
}
}