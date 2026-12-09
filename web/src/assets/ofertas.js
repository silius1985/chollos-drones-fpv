/* Ofertas: la página llega ya con las ofertas escritas (para Google) y aquí se añaden filtros
   y se refrescan los datos en directo desde GitHub entre una publicación y otra. */
{
const DATA_URL="https://raw.githubusercontent.com/silius1985/chollos-drones-fpv/main/data/deals.json";
const CURATED_URL="https://raw.githubusercontent.com/silius1985/chollos-drones-fpv/main/data/curated.json";
const CFG=window.OF||{};                 // {sec, sub, links:{fpv:url,...}, counts:{fpv:n,...}}
const SEC=CFG.secs||[["fpv","FPV y piezas","fpv"],["comercial","Drones con cámara","drones-con-camara"],["juguete","Drones de juguete","drones-de-juguete"]];
const EMPTY={fpv:"No hay ofertas FPV que coincidan con el filtro.",comercial:"Ahora mismo no hay rebajas reales de drones con cámara (DJI, Autel, Insta360…). En cuanto aparezca una, saldrá aquí.",juguete:"Ahora mismo no hay ofertas de drones de juguete con descuento real. En cuanto aparezca una, saldrá aquí."};
const DRONE='<svg viewBox="0 0 64 40" width="84" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M14 12l12 8M50 12l-12 8M14 30l12-8M50 30l-12 8"/><rect x="24" y="15" width="16" height="12" rx="4" fill="#ff4d00" stroke="#ff4d00"/><ellipse cx="11" cy="10" rx="9" ry="2.5"/><ellipse cx="53" cy="10" rx="9" ry="2.5"/><ellipse cx="11" cy="32" rx="9" ry="2.5"/><ellipse cx="53" cy="32" rx="9" ry="2.5"/></g></svg>';
const q$=s=>document.querySelector(s);
const eur=n=>Number(n).toLocaleString("es-ES",{style:"currency",currency:"EUR"});
const ago=iso=>{const m=Math.max(1,Math.round((Date.now()-new Date(iso))/6e4));return m<60?`hace ${m} min`:m<1440?`hace ${Math.round(m/60)} h`:`hace ${Math.round(m/1440)} días`};
let RAW=[],all=[],sec=CFG.sec||"fpv",sub=CFG.sub||"",meta={};
const card=d=>`<a class="deal" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="${esc(d.image||'')}" data-fs="${esc(d.store)}"><div class="ph${d.image?'':' no'}">${d.image?`<img src="${esc(d.image)}" alt="${esc(d.title)}" loading="lazy" style="width:100%;height:100%;object-fit:contain">`:DRONE}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="off">-${esc(d.discount)}%</span>${d.lowest?'<span class="low">Mínimo</span>':''}${d.tag?`<span class="hot">${{nuevo:'Novedad',top:'Top ventas',tendencia:'Tendencia'}[d.tag]}</span>`:''}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="pr"><b>${eur(d.price)}</b><s>${eur(d.was)}</s></div><div class="st">${esc(d.store)} · ${esc(tShip(d.shipping))}</div></div></a>`;
function draw(){
  if(!q$('#ofGrid'))return;
  const fixed=!!CFG.sec,cnt=k=>{const n=all.filter(d=>d.section===k).length;return n||(CFG.counts||{})[k]||0};
  q$('#ofTabs').innerHTML=SEC.map(([k,l,slug])=>fixed?`<a class="of-tab${k===sec?' on':''}" href="${(CFG.links||{})[k]||'#'}" style="display:inline-flex;align-items:center;text-decoration:none">${l}<small>${cnt(k)}</small></a>`:`<button class="of-tab${k===sec?' on':''}" data-sec="${k}" role="tab" aria-selected="${k===sec}">${l}<small>${cnt(k)}</small></button>`).join('');
  const inS=all.filter(d=>d.section===sec),subs=[...new Set(inS.map(d=>d.sub))];
  q$('#ofSubs').innerHTML=subs.length>1?[`<button class="chip${!sub?' on':''}" data-sub="">Todo</button>`,...subs.map(s=>`<button class="chip${s===sub?' on':''}" data-sub="${esc(s)}">${esc(tSub(s))}</button>`)].join(''):'';
  const q=q$('#ofQ').value.trim().toLowerCase(),st=q$('#ofStore').value,so=q$('#ofSort').value;
  const l=inS.filter(d=>(!sub||d.sub===sub)&&(!st||d.store===st)&&(!q||d.title.toLowerCase().includes(q)));
  l.sort(so==='asc'?(a,b)=>a.price-b.price:so==='desc'?(a,b)=>b.price-a.price:so==='new'?(a,b)=>String(b.firstSeen).localeCompare(a.firstSeen):so==='discount'?(a,b)=>b.discount-a.discount:(a,b)=>(b.section==='fpv')-(a.section==='fpv')||(b.score||0)-(a.score||0)||b.discount-a.discount);
  q$('#ofGrid').innerHTML=l.map(card).join('')||`<div class="of-empty">${EMPTY[sec]}</div>`;
}
function apply(j,c){
  const seen=new Set();RAW=[...(j.deals||[]),...(c.deals||[])].filter(d=>d&&d.url&&!seen.has(d.url)&&seen.add(d.url));all=RAW.filter(d=>okShip(d.ships));
  const upd=[j.updated,c.updated].filter(Boolean).sort().pop();
  const set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v};
  const ok=(j.stores||[]).filter(s=>s.ok).length;
  set('ofUpd',`Actualizado ${ago(upd)} · ${all.length} ofertas`);
  set('stDeals',all.length);set('stStores',ok||new Set(all.map(d=>d.store)).size);set('stTop',all.length?'-'+Math.max(...all.map(d=>d.discount))+'%':'—');set('stUpd',ago(upd).replace('hace ',''));
  if(q$('#ofStore')){const v=q$('#ofStore').value;q$('#ofStore').innerHTML='<option value="">Todas las tiendas</option>'+[...new Set(all.filter(d=>d.section===sec).map(d=>d.store))].sort().map(s=>`<option${s===v?' selected':''}>${esc(s)}</option>`).join('')}
  const td=document.getElementById('topDeals');
  if(td){const sc=d=>(d.section==='fpv'?1000:0)+(d.score||0)*10+Math.min(d.was-d.price,150)*Math.sqrt(d.discount)/60;const top=all.filter(d=>d.price>=15).sort((a,b)=>sc(b)-sc(a)).slice(0,4);td.innerHTML=top.map(card).join('')}
  draw();
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-sec]');if(t){sec=t.dataset.sec;sub='';apply(meta.j,meta.c)}const c=e.target.closest('[data-sub]');if(c&&c.closest('#ofSubs')){sub=c.dataset.sub;draw()}});
['ofQ','ofSort','ofStore'].forEach(id=>{const e=document.getElementById(id);if(e)e.addEventListener('input',draw)});
try{const emb=JSON.parse(document.getElementById('ofData').textContent);meta={j:emb.j,c:emb.c};apply(emb.j,emb.c)}catch{meta={j:{deals:[]},c:{deals:[]}}}
async function load(){
  try{
    const t='?t='+Math.floor(Date.now()/3e5);
    const [j,c]=await Promise.all([fetch(DATA_URL+t,{cache:'no-store'}).then(r=>r.json()),fetch(CURATED_URL+t,{cache:'no-store'}).then(r=>r.ok?r.json():{deals:[]}).catch(()=>({deals:[]}))]);
    if(!meta.j.updated||j.updated>=meta.j.updated||(c.updated||'')>(meta.c.updated||'')){meta={j,c};apply(j,c)}
  }catch(e){}
}
load();setInterval(load,15*6e4);
}
SHIP_CBS.push(()=>apply(meta.j,meta.c));
