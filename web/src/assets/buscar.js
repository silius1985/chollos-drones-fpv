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
/* Orden: 1) el producto buscado, 2) drones montados o preparados para él, 3) repuestos y accesorios; en cada grupo, de más barato a más caro.
   Tres pistas: palabras de accesorio en varios idiomas, "para/for/für… <producto>", y el precio (algo mucho más barato que el producto real es un accesorio). */
const ACC='mallette valise sac sacoche ecran transport balanceador bilanciamento bilanciatore clip loopy antennes etui futeral fixation piece helical sets correas brille-einsatz einsatz dioptrien akumuliatorius baterija chladice cable cables kabel cavo cablu antenna antennas antena antenas antenne mount montura soporte support supporto halter halterung uchwyt drzak holder bracket case cases estuche bag bolsa tasche pouch cover covers kryt kryty krytka funda housing shell shells carcasa custodia protector protection protezione guard guards filter filters filtre filtres filtro filtros filtri filtr filtru lens lente linse skin skins sticker stickers pegatina strap straps correa cinghia adapter adapters adaptador adaptateur adattatore plate plates plaque placa spacer screw screws tornillo tornillos schrauben replacement repuesto recambio ricambio ersatz ersatzteil vervangende sostituzione spare parts dily dil czesc heatsink heat disipador chladic radiator radiador cooling fan ventilador upgrade aggiornamento connector conector pigtail extension extender tpu printed canopy bumper damper dampers damping absorbing shock gummies rubber silicone foam padding pad pads polster sponge lanyard hood visera headstrap propeller propellers propellor props prop helice helices eliche luftschrauben gimbal gimbals gimbale gimbaly bell stick sticks buttons bottoni button joystick bec trainer modul care refresh plan rental wypozyczenie verleih battery batterie batteries bateria baterias batteria akku charger cargador chargeur ladegerat caricatore hub charging module sbus ends knob neck landing leg legs arm arms brazo brazos bras screen display glass tempered film faceplate decal wrap set service reparacion repair gyro swap components transceiver'.split(' ');
const DRN=/\b(bnf|pnp|rtf|drone|drones|dron|drohne|quad|quadcopter|cinewhoop|whoop|frame|frames|chasis|chassis|cadre|rahmen|telaio|rama|nazgul|chimera|oasisfly\w*|flytimes|firefly|explorer|flylens|mobula ?\d*|meteor ?\d*|pavo ?\w*|cinelog ?\d*|cineflow|roc \d|manta ?\d*|defender ?\d*|volador|vapor|evoque|mark ?\d|mk\d|remas|ramas|deadcat|airframe)\b/;
/* modelos que son un dron: que el título diga "drone" no los aparta, un chasis suelto sí */
const ISD=/^(dji (neo|avata|flip|mini|air|mavic|lito|inspire)|betafpv (meteor|air|pavo|aquila|cetus)|tbs chupito|iflight|geprc|flywoo (explorer|firefly|flylens)|happymodel mobula|speedybee bee|axisflying)\b/,FRM=/\b(frame|frames|chasis|chassis|cadre|rahmen|telaio|rama|remas|ramas|airframe|kit de marco)\b/;
/* usados, reacondicionados y kits de terceros; y mandos sueltos al buscar un dron */
const OLD=/\b(usato|usado|usada|used|occasion|gebraucht|uzywany|uzywana|pouzity|refurbished|reacondicionad[oa]|reconditionne|ricondizionato|open box|segunda mano|dronavia|kronos|parachute|paracaidas|paracadute|fallschirm|accessories|zubehor|accessoires|accessori)\b/,RCF=/^(dji )?(radiocommande|telecommande|radiocomando|remote|fernsteuerung|controller|emisora|mando|aparatura|rc n|rc 2|kontroler)\b/;
const FCR=/\b(goku|f4\d\d|f7\d\d|h743|aio|stack|flight controller|esc)\b/;
const CYR=/[\u0400-\u04FF]/;
/* Sinónimos: las tiendas escriben en su idioma, así que "gafas" también busca goggles, Brille, lunettes… */
const SYN=['gafas,goggles,goggle,gogle,brille,lunettes,occhiali,visore,bryle,okulary','emisora,radio controller,radio transmitter,rc transmitter,radiocommande,aparatura,radiocomando,fernsteuerung,handsender,radio elrs','bateria,baterias,battery,batteries,batterie,batterien,batteria,akku,lipo,akumulator,accu,baterie','helice,helices,prop,props,propeller,propellers,eliche,luftschrauben','motor,motores,motors,moteur,moteurs,motori,motoren,silnik','receptor,receiver,recepteur,empfanger,ricevente,odbiornik,ontvanger,recetor','dron,drone,drones,drohne,quadcopter','camara,camera,kamera,fotocamera','cargador,charger,chargeur,ladegerat,caricatore,ladowarka,carregador','chasis,frame,rahmen,chassis,telaio,rama,cadre','antena,antenas,antenna,antenne,antennas,antennes','mochila,backpack,rucksack,zaino,plecak','impresora,impresora 3d,3d printer,3d drucker,imprimante 3d,stampante 3d,drukarka 3d'].map(g=>g.split(','));
/* palabras que delatan un accesorio solo cuando se busca eso en general */
const NOTFOR={gafas:'antennes antene vtx patch air crosshair module modulo module bolle safety schutzbrille combo pack drone dron',emisora:'video flight vtx camera drone dron dji smart receiver',bateria:'bms monitor tester checker lader balance balancer equilibrage plugin pro',helice:'motor motors drone dron adapter guard',motor:'drone dron esc'};
/* "mobula7" también encuentra "Mobula 7" */
const alts=t=>{const g=SYN.find(g=>g.includes(t)),m=/^([a-z]{4,})(\d{1,3})$/.exec(t);return g||(m?[t,m[1]+' '+m[2]]:[t])};
let models=[];
fetch('/data/modelos.json',{cache:'no-cache'}).then(r=>r.json()).then(j=>{models=j.map(m=>({n:m[0],sl:m[1],q:m[2],lo:m[3],shops:m[4],k:' '+norm(m[0]+' '+m[2].join(' '))+' '}));if($('#sq').value.trim()&&items.length)run()}).catch(()=>{});
function rank(res,toks){
  const tx=toks.flatMap(alts),words=ACC.filter(w=>!tx.some(t=>w.startsWith(t)||t.startsWith(w))),g0=toks.map(t=>(SYN.find(g=>g.includes(t))||[])[0]).find(x=>NOTFOR[x]),extra=g0&&!models.some(m=>toks.every(t=>m.k.includes(' '+t)))?NOTFOR[g0].split(' ').filter(w=>!tx.includes(w)):[],accRe=new RegExp('\\b('+words.concat(extra).join('|')+')\\b'),qDrone=tx.some(t=>DRN.test(t)),qFc=toks.some(t=>FCR.test(t)),wh=toks.map(t=>new RegExp('\\b('+alts(t).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b'));
  const esc1=toks[0].replace(/[.*+?^${}()|[\]\\]/g,'\\$&'),forRe=new RegExp('\\b(for|para|pour|per|fur|voor|do|dla|pro|pentru|na|compatible|fits|z|zu)\\b(?: \\w+){0,4} '+esc1+'\\b');
  /* un número de modelo va pegado a su nombre: "Avata 2", "Goggles 3" */
  const nums=toks.map((t,i)=>i&&/^\d{1,2}$/.test(t)?new RegExp('\\b('+alts(toks[i-1]).join('|')+') ?'+t+'\\b'):null).filter(Boolean);
  const hit=models.filter(m=>toks.every(t=>m.k.includes(' '+t)));
  const esDron=hit.length&&hit.every(m=>ISD.test(norm(m.n)));
  for(const it of res){const t=norm(it[0]);let k=0;
    if(OLD.test(t)||(esDron&&RCF.test(t)))k=2;
    else if(accRe.test(t)&&!/\b(combo|fly more|bnf|rtf|starter)\b/.test(t))k=2;
    else if(forRe.test(t))k=/\b(frame|rahmen|chasis|telaio)\b/.test(t)?1:2;
    else if(esDron?FRM.test(t):!qDrone&&!hit.some(m=>DRN.test(norm(m.n)))&&DRN.test(t))k=1;
    if(!qFc&&k===0&&FCR.test(t)&&hit.length&&!hit.some(m=>FCR.test(norm(m.n))))k=2;
    it._p=wh.every(r=>r.test(t))&&nums.every(r=>r.test(t))?0:1;
    if(CYR.test(it[0]))k=3;
    it._t=k}
  /* palabra completa antes que a medias (Avata no es Avatar) */
  if(res.filter(x=>!x._p).length>=3)for(const it of res)if(it._p)it._t=3;
  /* pista del precio: con ficha de modelo se usa su precio real; si no, la mediana de lo que parece producto */
  const main=res.filter(x=>x._t===0).map(fin).sort((a,b)=>a-b),med=main.length>4?main[main.length>>1]:0;
  const ref=hit.length?Math.min(...hit.map(m=>m.lo)):0,cut=Math.max(ref*.6,(!hit.length&&toks.length<2&&alts(toks[0]).length<2)?0:med*.3);
  if(cut)for(const it of res)if(it._t<2&&fin(it)<cut)it._t=2;
  res.sort((a,b)=>(a._t-b._t)||fin(a)-fin(b));
}
/* Fichas de comparación que coinciden con lo buscado */
function modelCards(toks){
  const l=models.filter(m=>toks.every(t=>m.k.includes(' '+t))).sort((a,b)=>b.shops-a.shops).slice(0,4);
  const up=BASE.replace(/data\/$/,'').replace(/^\.\.\/\.\.\//,'../');
  return l.length?`<div class="pmini smodels">${l.map(m=>`<a href="${up}precio/${m.sl}/"><b>${esc(m.n)}</b><span>${eur(m.lo)}</span><small>${m.shops} 🏪</small></a>`).join('')}</div>`:'';
}
const HEADS={1:'Drones y chasis con ese producto',2:'Repuestos y accesorios',3:'Otros resultados'};
function run(){
  const q=norm($('#sq').value);if(!q){$('#sRes').innerHTML='';return}
  if(!items.length){info('Cargando el catálogo…');return}
  const toks=q.split(' ').filter(Boolean);
  const al=toks.map(alts),res=[],dup=new Set();for(let i=0;i<items.length;i++){const t=idx[i];if(al.every(g=>g.some(k=>k.length<3||g.length>1?(' '+t+' ').includes(' '+k):t.includes(k)))&&okShip((meta.stores[items[i][2]]||[])[3])){const d=items[i][2]+'|'+items[i][1]+'|'+idx[i];if(!dup.has(d)){dup.add(d);res.push(items[i])}}}
  rank(res,toks);
  try{history.replaceState(null,'','?q='+encodeURIComponent($('#sq').value.trim()))}catch{}
  const st=meta.stores,shown=res.slice(0,80);
  $('#sRes').innerHTML=shown.length?modelCards(toks)+`<p class="sample">${res.length} resultado${res.length>1?'s':''}${res.length>80?' (mostramos los 80 primeros)':''}${shown.some(far)?' · 🌍 = tienda de fuera de la UE: precio estimado con IVA de importación':''}</p>`+shown.map((it,n)=>(n&&it._t!==shown[n-1]._t&&HEADS[it._t]?`<h2 class="ph2">${HEADS[it._t]}</h2>`:'')+`<a class="srow${n===0?' best':''}" href="${esc(it[3])}" target="_blank" rel="noopener sponsored nofollow" data-fk="comparador:${esc(it[3])}" data-fkind="comparador" data-ft="${esc(it[0])}" data-fp="${(+fin(it)).toFixed(2)}" data-fu="${esc(it[3])}" data-fs="${esc(st[it[2]][0])}"><span class="sp">${far(it)?'≈ ':''}${eur(fin(it))}${it[4]?`<small>-${esc(it[4])}%</small>`:''}</span><span class="st"><b>${esc(it[0])}</b><span>${esc(st[it[2]][0])} · ${esc(tShip(st[it[2]][1]))}</span>${far(it)?`<span class="farw">🌍 Fuera de la UE: ${eur(it[1])} en la tienda + IVA de importación incluido en el precio estimado. Puede haber aranceles, gastos de aduana y envío.</span>`:''}</span><button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="sgo">${n===0?'Más barato →':'Ver →'}</span></a>`).join(''):`<div class="of-empty">No hemos encontrado "${esc($('#sq').value)}" en las tiendas que comparamos. Prueba con menos palabras o con el modelo (por ejemplo "pocket" en vez de "radiomaster pocket elrs").</div>`;
}
$('#sForm').addEventListener('submit',e=>{e.preventDefault();run()});
let tmr;$('#sq').addEventListener('input',()=>{clearTimeout(tmr);tmr=setTimeout(run,250)});
$('#sHints').innerHTML=['O4 Pro','Pocket','2207','6S 1300','ELRS','Walksnail','Avata 2','Gemfan 51466'].map(h=>`<button class="chip" type="button" data-h="${h}">${h}</button>`).join('');
$('#sHints').onclick=e=>{const b=e.target.closest('[data-h]');if(!b)return;$('#sq').value=b.dataset.h;run()};
load();
}
SHIP_CBS.push(()=>{try{run()}catch{}});
