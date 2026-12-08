/* Comparador de precios: busca en el catálogo de todas las tiendas y ordena de más barato a más caro */
{
const BASE=(window.BUSCAR||{}).data||'../data/';
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9.]+/g,' ').trim();
const eur=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
let meta=null,items=[],idx=[];
const info=t=>{$('#sInfo').textContent=t};
async function load(){
  try{
    meta=await fetch(BASE+'catalogo-meta.json',{cache:'no-cache'}).then(r=>r.json());
    const parts=await Promise.all(Array.from({length:meta.shards},(_,i)=>fetch(`${BASE}catalogo-${i}.json`).then(r=>r.json())));
    items=parts.flat();idx=items.map(it=>norm(it[0]));
    info(`${items.length.toLocaleString('es-ES')} productos de ${meta.stores.length} tiendas · actualizado ${new Date(meta.updated).toLocaleString('es-ES',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}`);
    const q=new URLSearchParams(location.search).get('q');if(q){$('#sq').value=q;run()}
  }catch(e){info('El catálogo todavía no está disponible. Vuelve a probar en un rato.')}
}
function run(){
  const q=norm($('#sq').value);if(!q){$('#sRes').innerHTML='';return}
  if(!items.length){info('Cargando el catálogo…');return}
  const toks=q.split(' ').filter(Boolean);
  const res=[];for(let i=0;i<items.length;i++){const t=idx[i];if(toks.every(k=>t.includes(k))&&okShip((meta.stores[items[i][2]]||[])[3]))res.push(items[i])}
  res.sort((a,b)=>a[1]-b[1]);
  try{history.replaceState(null,'','?q='+encodeURIComponent($('#sq').value.trim()))}catch{}
  const st=meta.stores,shown=res.slice(0,80);
  $('#sRes').innerHTML=shown.length?`<p class="sample">${res.length} resultado${res.length>1?'s':''}${res.length>80?' (mostramos los 80 más baratos)':''}</p>`+shown.map((it,n)=>`<a class="srow${n===0?' best':''}" href="${esc(it[3])}" target="_blank" rel="noopener sponsored nofollow"><span class="sp">${eur(it[1])}${it[4]?`<small>-${esc(it[4])}%</small>`:''}</span><span class="st"><b>${esc(it[0])}</b><span>${esc(st[it[2]][0])} · ${esc(tShip(st[it[2]][1]))}</span></span><span class="sgo">${n===0?'Más barato →':'Ver →'}</span></a>`).join(''):`<div class="of-empty">No hemos encontrado "${esc($('#sq').value)}" en las tiendas que comparamos. Prueba con menos palabras o con el modelo (por ejemplo "pocket" en vez de "radiomaster pocket elrs").</div>`;
}
$('#sForm').addEventListener('submit',e=>{e.preventDefault();run()});
let tmr;$('#sq').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(run,250)});
$('#sHints').innerHTML=['O4 Pro','Pocket','2207','6S 1300','ELRS','Walksnail','Avata 2','Gemfan 51466'].map(h=>`<button class="chip" type="button" data-h="${h}">${h}</button>`).join('');
$('#sHints').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;$('#sq').value=b.dataset.h;run()};
load();
}
SHIP_CBS.push(()=>{try{run()}catch{}});
