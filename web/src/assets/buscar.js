/* Comparador de precios: busca en el catálogo de todas las tiendas y ordena de más barato a más caro */
{
const BASE=(window.BUSCAR||{}).data||'../data/';
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[^a-z0-9.]+/g,' ').trim();
/* IVA de importación estimado por país (tiendas de fuera de la UE: el precio de la tienda va sin IVA) */
const VAT={AT:20,BE:21,BG:20,HR:25,CY:19,CZ:21,DK:25,EE:24,FI:25.5,FR:20,DE:19,GR:24,HU:27,IE:23,IT:22,LV:21,LT:21,LU:17,MT:18,NL:21,PL:23,PT:23,RO:21,SK:23,SI:22,ES:21,SE:25,CH:8.1,NO:25};
const far=it=>!!(meta.stores[it[2]]||[])[4];
const fin=it=>far(it)?it[1]*(1+(VAT[SHIPTO]??21)/100):it[1];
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
  /* Orden: 1) el producto buscado, 2) drones montados o preparados para él, 3) repuestos y accesorios; dentro de cada grupo, de más barato a más caro */
  const ACC=['cable','cables','kabel','cavo','cablu','antenna','antennas','antena','antenas','antenne','mount','montura','soporte','support','supporto','halter','halterung','uchwyt','holder','bracket','case','estuche','bag','bolsa','tasche','cover','funda','housing','carcasa','shell','kryt','protector','protection','guard','filter','filters','filtro','filtros','lens','lente','optica','skin','sticker','stickers','strap','correa','adapter','adaptador','adaptateur','plate','plates','plaque','placa','spacer','screw','screws','tornillo','tornillos','replacement','repuesto','recambio','ricambio','ersatz','spare','heatsink','disipador','chladic','radiator','cooling','fan','ventilador','upgrade','aggiornamento','connector','conector','pigtail','extension','tpu','printed','canopy','bumper','dampers','gummies','mod','modulo de recambio','foam','padding','sponge','lanyard','hood','visera','strap','headstrap'].filter(w=>!toks.includes(w));
  const accRe=new RegExp('\\b('+ACC.join('|')+')\\b');
  const droneRe=/\b(bnf|pnp|rtf|drone|drones|dron|quad|quadcopter|cinewhoop|whoop|frame|chasis|cadre|rahmen|telaio|rama|frame kit)\b/;
  const forRe=new RegExp('\\b(for|para|pour|per|fur|voor|do|pro|compatible|fits|z)\\b.*\\b'+toks[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b');
  const tierOf=it=>{const t=norm(it[0]);if(toks.some(k=>droneRe.test(k)))return accRe.test(t)?2:0;if(accRe.test(t))return 2;if(droneRe.test(t))return 1;if(forRe.test(t))return 2;return 0};
  for(const it of res)it._t=tierOf(it);
  res.sort((a,b)=>(a._t-b._t)||fin(a)-fin(b));
  try{history.replaceState(null,'','?q='+encodeURIComponent($('#sq').value.trim()))}catch{}
  const st=meta.stores,shown=res.slice(0,80);
  $('#sRes').innerHTML=shown.length?`<p class="sample">${res.length} resultado${res.length>1?'s':''}${res.length>80?' (mostramos los 80 primeros)':''}${shown.some(far)?' · 🌍 = tienda de fuera de la UE: precio estimado con IVA de importación':''}</p>`+shown.map((it,n)=>`<a class="srow${n===0?' best':''}" href="${esc(it[3])}" target="_blank" rel="noopener sponsored nofollow" data-fk="comparador:${esc(it[3])}" data-fkind="comparador" data-ft="${esc(it[0])}" data-fp="${(+fin(it)).toFixed(2)}" data-fu="${esc(it[3])}" data-fs="${esc(st[it[2]][0])}"><span class="sp">${far(it)?'≈ ':''}${eur(fin(it))}${it[4]?`<small>-${esc(it[4])}%</small>`:''}</span><span class="st"><b>${esc(it[0])}</b><span>${esc(st[it[2]][0])} · ${esc(tShip(st[it[2]][1]))}</span>${far(it)?`<span class="farw">🌍 Fuera de la UE: ${eur(it[1])} en la tienda + IVA de importación incluido en el precio estimado. Puede haber aranceles, gastos de aduana y envío.</span>`:''}</span><button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="sgo">${n===0?'Más barato →':'Ver →'}</span></a>`).join(''):`<div class="of-empty">No hemos encontrado "${esc($('#sq').value)}" en las tiendas que comparamos. Prueba con menos palabras o con el modelo (por ejemplo "pocket" en vez de "radiomaster pocket elrs").</div>`;
}
$('#sForm').addEventListener('submit',e=>{e.preventDefault();run()});
let tmr;$('#sq').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(run,250)});
$('#sHints').innerHTML=['O4 Pro','Pocket','2207','6S 1300','ELRS','Walksnail','Avata 2','Gemfan 51466'].map(h=>`<button class="chip" type="button" data-h="${h}">${h}</button>`).join('');
$('#sHints').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;$('#sq').value=b.dataset.h;run()};
load();
}
SHIP_CBS.push(()=>{try{run()}catch{}});
