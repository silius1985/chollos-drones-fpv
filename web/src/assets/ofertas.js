/* Ofertas: la página llega con las 24 primeras ya escritas (rápida y legible para Google).
   El resto se descarga en un archivo compacto y se va enseñando de 24 en 24. */
{
const CFG=window.OF||{};                 // {sec, sub, v}
const SEC=CFG.sec||'fpv',SUB=CFG.sub||'',PAGE=24;
const EMPTY={fpv:"No hay ofertas FPV que coincidan con el filtro.",comercial:"Ahora mismo no hay rebajas reales de drones con cámara (DJI, Autel, Insta360…). En cuanto aparezca una, saldrá aquí.",accion:"Ahora mismo no hay rebajas reales de cámaras de acción. En cuanto aparezca una, saldrá aquí.",juguete:"Ahora mismo no hay ofertas de drones de juguete con descuento real. En cuanto aparezca una, saldrá aquí."};
const q$=s=>document.querySelector(s);
const eur=n=>Number(n).toLocaleString("es-ES",{style:"currency",currency:"EUR"});
const ago=iso=>{const m=Math.max(1,Math.round((Date.now()-new Date(iso))/6e4));return m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`};
const thumb=u=>/cdn\.shopify\.com|\/cdn\/shop\//.test(u)?u+(u.includes('?')?'&':'?')+'width=480':u;
const NOIMG='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/></svg>';
const card=d=>`<a class="deal" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="${esc(d.image||'')}" data-fs="${esc(d.store)}"><div class="ph${d.image?'':' no'}">${d.image?`<img src="${esc(thumb(d.image))}" alt="${esc(d.title)}" loading="lazy" decoding="async" width="300" height="225">`:`<span class="noimg">${NOIMG}</span>`}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="off">-${esc(d.discount)}%</span>${d.lowest?'<span class="low">Mínimo</span>':''}${d.tag?`<span class="hot">${{nuevo:'Novedad',top:'Top ventas',tendencia:'Tendencia'}[d.tag]}</span>`:''}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="pr"><b>${eur(d.price)}</b>${d.mk?`<span class="mkv">en otras desde ${eur(d.was)}</span>`:`<s>${eur(d.was)}</s>`}</div><div class="st">${esc(d.store)} · ${esc(tShip(d.shipping))}</div></div></a>`;
let all=[],loaded=null,shown=PAGE;
const grid=q$('#ofGrid'),more=q$('#ofMore');
const AP=grid?.querySelector('.apcell'),apN=()=>AP&&!AP.hidden?1:0;   // anuncio de nuestra app: ocupa el sitio de una oferta
/* Descarga única por publicación: el nombre lleva la versión, así que el navegador la reutiliza entre páginas */
function load(){return loaded||(loaded=fetch('/data/ofertas.json?v='+(CFG.v||'')).then(r=>r.json()).then(j=>{
  all=j.d.map(a=>{const s=j.s[a[6]];return{title:a[0],url:a[1],image:a[2],price:a[3],was:a[4],discount:a[5],store:s[0],shipping:s[1],ships:s[2],section:j.k[a[7]][0],sub:j.k[a[7]][1],also:a[8]?['Básicos para pilotos']:[],lowest:!!a[9],tag:a[10]||'',firstSeen:a[11],score:a[12],mk:a[13]}});
  const st=q$('#ofStore');if(st)st.innerHTML='<option value="">Todas las tiendas</option>'+[...new Set(pool().map(d=>d.store))].sort((a,b)=>a.localeCompare(b)).map(s=>`<option>${esc(s)}</option>`).join('');
  const up=q$('#ofUpd');if(up)up.textContent=`Actualizado ${ago(j.u)} · ${pool().length} ofertas`;
}).catch(()=>{loaded=null}))}
const TOPX=new Set(CFG.home?[...document.querySelectorAll('#topDeals .deal')].map(a=>a.getAttribute('href')):[]);
// Las que ya están en pantalla (cambian en cada visita) conservan su sitio; el resto sigue por orden de interés
const ORD=new Map([...(grid?.querySelectorAll('.deal')||[])].map((a,i)=>[a.getAttribute('href'),i])),pos=d=>ORD.has(d.url)?ORD.get(d.url):1e6;
const pool=()=>all.filter(d=>d.section===SEC&&!TOPX.has(d.url)&&(!SUB||d.sub===SUB||d.also.includes(SUB))&&okShip(d.ships));
function list(){
  const q=(q$('#ofQ')?.value||'').trim().toLowerCase().split(/\s+/).filter(Boolean),st=q$('#ofStore')?.value||'',so=q$('#ofSort')?.value||'top';
  const l=pool().filter(d=>(!st||d.store===st)&&q.every(w=>d.title.toLowerCase().includes(w)));
  return l.sort(so==='asc'?(a,b)=>a.price-b.price:so==='desc'?(a,b)=>b.price-a.price:so==='new'?(a,b)=>String(b.firstSeen).localeCompare(a.firstSeen):so==='discount'?(a,b)=>b.discount-a.discount:(a,b)=>pos(a)-pos(b)||b.score-a.score||b.discount-a.discount);
}
function draw(append){
  if(!grid||!all.length)return;
  const l=list(),from=append?grid.querySelectorAll('.deal').length:0;
  const hasta=shown-apN(),html=l.slice(from,hasta).map(card).join('');
  if(append)grid.insertAdjacentHTML('beforeend',html);else{grid.innerHTML=html||`<div class="of-empty">${EMPTY[SEC]}</div>`;const c=grid.querySelectorAll('.deal');if(AP&&c.length>6)c[6].after(AP)}
  if(more){const left=l.length-hasta;more.hidden=left<=0;more.textContent=`Ver más ofertas (${left})`}
}
if(more)more.onclick=async()=>{more.disabled=true;await load();shown+=PAGE;draw(true);more.disabled=false};
let tm;['ofQ','ofSort','ofStore'].forEach(id=>{const e=document.getElementById(id);if(e){e.addEventListener('focus',load,{once:true});e.addEventListener('input',()=>{clearTimeout(tm);tm=setTimeout(async()=>{await load();shown=PAGE;draw()},id==='ofQ'?180:0)})}});
/* Con la página ya pintada, se prepara el resto sin estorbar */
(window.requestIdleCallback||(f=>setTimeout(f,1500)))(async()=>{await load();if(SHIPTO!=='ES')draw()});
SHIP_CBS.push(async()=>{await load();shown=PAGE;draw()});
}
