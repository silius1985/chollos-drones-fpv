/* Configurador de drones: eliges piezas de las tiendas, se suma el precio y avisa de incompatibilidades */
{
const $c=s=>document.querySelector(s);
const nrm=t=>(' '+String(t).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/[“”″'']/g,'"').replace(/[^a-z0-9."]+/g,' ')+' ');
const eur=n=>Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
// Tamaños: pulgadas de hélice y motores típicos
const SIZES={
  whoop:{l:'Tiny whoop (65–75 mm)',inch:[1.2,1.9],stator:[702,1103],cells:[1,2]},
  s3:{l:'2,5–3,5 pulgadas',inch:[2.4,3.6],stator:[1303,2004],cells:[3,6]},
  s5:{l:'5 pulgadas',inch:[4.8,5.2],stator:[2204,2507],cells:[4,6]},
  s7:{l:'7 pulgadas (largo alcance)',inch:[6.8,7.5],stator:[2507,3115],cells:[4,6]},
};
const NOT=/\b(replacement|repuesto|recambio|ersatz|spare|screw|tornillo|schraube|vis|bolt|sticker|strap|correa|bag|bolsa|case|funda|cover|tapa|cable|wire|cavo|adapter|adaptador|mount|soporte|halterung|tool|herramienta|holder|protector|guard|filter|lens|lente)\b/;
const ALL=[
  {k:'frame',min:15,l:'Chasis',q:1,inc:/\b(frame|chasis|chassis|rahmen|telaio|rama|frame kit|kit chasis)\b/,exc:/\b(arm|arms|brazo|brazos|bras|braccio|canopy|bumper|camera plate|top plate|bottom plate|side plate|antenna|motor|propell|helice|bnf|rtf|pnp|goggles|dji|mini \d|mavic|avata|neo|flip|housing|shell|carcasa|avant|principal|brushed|cockroach|fpv250|250 ?class|f450|s500|hexa)\b/},
  {k:'motor',min:8,l:'Motores',q:4,inc:/\b\d{4}\b.*\bkv\b|\bkv\b.*\b\d{4}\b|\b\d{4}\s?[-_ ]?\s?\d{3,5}\s?kv\b/,exc:/\b(bell|campana|shaft|eje|bearing|rodamiento|esc|stack|frame|chasis|gimbal|servo|brushed|cloche|axe|screws?)\b/},
  {k:'stack',min:20,l:'Controladora + variador (stack o AIO)',q:1,inc:/\b(stack|aio|flight controller|controladora|flugcontroller|controleur de vol|f405|f722|h743|at32|g473)\b/,need:/\b(f4|f405|f7|f722|h7|h743|at32|g473|blheli|bluejay|am32)\b/,exc:/\b(holster|plaque|plate|mounting|mag|magazine|entretoise|standoff|spacer|gummies|grommet|damper|goggles|vtx only|camera|antenna|gps|buzzer|frame|motor|cable|screw)\b/},
  {k:'video',min:40,l:'Vídeo digital (cámara + transmisor)',q:1,inc:/\b(o4|o3|air unit|walksnail|avatar|hdzero|vista|moonlight)\b/,exc:/\b(fuselage|coque|boitier|partie|centrale|aggiornamento|upgrade|telaio|frame|rama|ramka|cadre|rahmen|chasis|air 3|air 2s|mavic|mini|origine|original|replacement|repuesto|ersatz|placa|explosion|jungtis|kabel|uchwyt|connector|conector|pin|pigtail|plaque|plate|mounting|isolante|linsen|mutter|lens|canopy|kryt|cover|cubierta|optica|optics|supporto|soporte|goggles|gafas|brille|lunettes|antenna|antena|antenne|mount|soporte|support|halterung|supporto|cable|lens|lentille|lente|nd ?filter|gopro|action|osmo|insta360|gimbal|drone|bnf|rtf|monitor|receiver|vrx|bluetooth|helice|helices|prop|props|module|screw|cover|protector|case|sticker|ribbon|coaxial|extension)\b/},
  {k:'cam',min:10,l:'Cámara analógica',q:1,inc:/\b(camera|camara|kamera|cam|kamery)\b/,need:/\b(camera|camara|kamera|cam|kamery|ratel|phoenix|razer|predator|swift|eagle|micro|nano|mini)\b/,exc:/\b(o4|o3|air unit|walksnail|avatar|hdzero|vista|moonlight|digital|hd|vtx|video transmitter|nadajnik)\b/,exc2:/\b(fuselage|coque|boitier|partie|centrale|aggiornamento|upgrade|telaio|frame|cadre|rahmen|chasis|air 3|air 2s|mavic|mini|origine|original|replacement|repuesto|ersatz|placa|explosion|jungtis|kabel|uchwyt|connector|conector|pin|pigtail|plaque|plate|mounting|isolante|linsen|mutter|lens|canopy|kryt|cover|cubierta|optica|optics|supporto|soporte|goggles|gafas|brille|lunettes|antenna|antena|antenne|mount|soporte|support|halterung|supporto|cable|lens|lentille|lente|nd ?filter|gopro|action|osmo|insta360|gimbal|drone|bnf|rtf|monitor|receiver|vrx|bluetooth|helice|helices|prop|props|module|screw|cover|protector|case|sticker|ribbon|coaxial|extension)\b/},
  {k:'vtx',min:10,l:'Transmisor de vídeo analógico (VTX)',q:1,inc:/\b(vtx|video transmitter|transmisor de video|nadajnik|videosender)\b/,exc:/\b(o4|o3|air unit|walksnail|avatar|hdzero|vista|moonlight|digital|hd|camera|camara|kamera|cam)\b/,exc2:/\b(fuselage|coque|boitier|partie|centrale|aggiornamento|upgrade|telaio|frame|cadre|rahmen|chasis|air 3|air 2s|mavic|mini|origine|original|replacement|repuesto|ersatz|placa|explosion|jungtis|kabel|uchwyt|connector|conector|pin|pigtail|plaque|plate|mounting|isolante|linsen|mutter|lens|canopy|kryt|cover|cubierta|optica|optics|supporto|soporte|goggles|gafas|brille|lunettes|antenna|antena|antenne|mount|soporte|support|halterung|supporto|cable|lens|lentille|lente|nd ?filter|gopro|action|osmo|insta360|gimbal|drone|bnf|rtf|monitor|receiver|vrx|bluetooth|helice|helices|prop|props|module|screw|cover|protector|case|sticker|ribbon|coaxial|extension)\b/},
  {k:'aio',min:8,l:'Cámara con VTX (todo en uno, whoop)',q:1,inc:/\b(vtx|aio)\b.*\b(camera|cam|kamera|camara)\b|\b(camera|cam|kamera|camara)\b.*\b(vtx|aio)\b/,exc:/\b(o4|o3|air unit|walksnail|avatar|hdzero|vista|moonlight|digital|hd)\b/,exc2:/\b(fuselage|coque|boitier|partie|centrale|aggiornamento|upgrade|telaio|frame|cadre|rahmen|chasis|air 3|air 2s|mavic|mini|origine|original|replacement|repuesto|ersatz|placa|explosion|jungtis|kabel|uchwyt|connector|conector|pin|pigtail|plaque|plate|mounting|isolante|linsen|mutter|lens|canopy|kryt|cover|cubierta|optica|optics|supporto|soporte|goggles|gafas|brille|lunettes|antenna|antena|antenne|mount|soporte|support|halterung|supporto|cable|lens|lentille|lente|nd ?filter|gopro|action|osmo|insta360|gimbal|drone|bnf|rtf|monitor|receiver|vrx|bluetooth|helice|helices|prop|props|module|screw|cover|protector|case|sticker|ribbon|coaxial|extension)\b/},
  {k:'rx',min:8,l:'Receptor de radio',q:1,inc:/\b(receiver|receptor|empfanger|recepteur|ricevente|rx|ep1|ep2|rp1|rp2|rp3|rp4)\b/,need:/\b(elrs|expresslrs|crossfire|tracer|frsky|ghost|ep1|ep2|rp1|rp2|rp3|rp4)\b/,exc:/\b(supporto|soporte|canopy|kryt|mounting|mount|board|plaque|plate|isolante|transmitter|emisora|radio controller|module|modulo|tx16|tx15|tx12|pocket|boxer|zorro|vrx|video|goggles|antenna|antena|antenne|adapter|adaptateur|adaptador|retrofit|tx|spi)\b/},
  {k:'props',min:2,l:'Hélices (juegos)',q:2,inc:/\b(prop|props|propeller|propellers|helice|helices|eliche)\b|\b(gemfan|hqprop|hq prop|dalprop|ethix)\b/,exc:/\b(guard|protector|prop guard|adapter|nut|tuerca|tool|balancer|drone|bnf|rtf|motor|o3|o4|air unit)\b/},
  {k:'bat',min:8,l:'Batería LiPo',q:2,inc:/\b(lipo|li-po|li ion|li-ion|lihv|battery|bateria|akku|batterie|batteria)\b.*\b\d{3,5}\s?mah\b|\b\d{3,5}\s?mah\b.*\b\d\s?s\b/,exc:/\b(charger|cargador|chargeur|ladegerat|bag|bolsa|checker|tester|strap|correa|cable|lead|adapter|goggles|radio|transmitter|18650|21700 cell|aa|aaa|dji|mavic|mini|avata|neo)\b/},
];
let vmode='dig',SLOTS=[];
function setSlots(){const keep=vmode==='dig'?['video']:size==='whoop'?['aio']:['cam','vtx'];SLOTS=ALL.filter(x=>!['video','cam','vtx','aio'].includes(x.k)||keep.includes(x.k));const order=['frame','motor','stack','video','cam','vtx','aio','rx','props','bat'];SLOTS.sort((a,b)=>order.indexOf(a.k)-order.indexOf(b.k));for(const k in picks)if(!SLOTS.some(x=>x.k===k)||!valid(k,picks[k]))delete picks[k];if(!SLOTS.some(x=>x.k===active))active=SLOTS[0].k}
const BRAND=/\b(gemfan|hqprop|hq|iflight|xing|emax|t-motor|tmotor|brotherhobby|axisflying|speedybee|geprc|foxeer|caddx|runcam|dji|walksnail|hdzero|betafpv|happymodel|radiomaster|tbs|flywoo|diatone|hglrc|flyfishrc|cnhl|tattu|gnb|gaoneng|lava|ethix|dalprop|jhemcu|aikon|holybro|matek|rush|skystars|flywoo|lumenier|impulserc|apex|source one|chimera|nazgul|mark4|vapor|marmotte|nameless)\b/;
let CAT=[],STORES=[],picks={},size='s5',active='frame',ready=false;
setSlots();
const parseInch=t=>{let m=t.match(/(\d(?:\.\d)?)\s?(?:"|inch|in\b|pulgadas|zoll|pouces|pollici)/);if(m)return +m[1];m=t.match(/\b(\d)(\d)(\d{2})\b(?=.*(prop|helice|gemfan|hq|dal|ethix))/);if(m)return +(m[1]+'.'+m[2]);m=t.match(/\b(\d{2,3})\s?mm\b/);if(m){const mm=+m[1];if(mm<=90)return 1.6;if(mm>=100&&mm<=165)return 3;if(mm>=180&&mm<=260)return 5;if(mm>=270&&mm<=340)return 7;}return null};
const stator=t=>{const m=t.match(/\b(0\d{3}|1\d{3}|2\d{3}|3\d{3})\b/);return m?+m[1]:null};
const kv=t=>{const m=t.match(/\b(\d{3,5})\s?kv\b/);return m?+m[1]:null};
const cells=t=>{const m=t.match(/\b([1-8])\s?s\b/);return m?+m[1]:null};
function fitsSize(slot,t){
  const S=SIZES[size];if(!S)return 2;
  if(slot==='props'||slot==='frame'){const i=parseInch(t);if(i==null)return slot==='frame'&&size==='whoop'&&/\b(whoop|65mm|75mm|85mm)\b/.test(t)?2:1;return i>=S.inch[0]&&i<=S.inch[1]?2:0}
  if(slot==='motor'){const s=stator(t);if(s==null)return 1;return s>=S.stator[0]&&s<=S.stator[1]?2:0}
  if(slot==='bat'){const c=cells(t);if(c==null)return 1;return c>=S.cells[0]&&c<=S.cells[1]?2:0}
  return 2;
}
function valid(k,it){const S=ALL.find(s=>s.k===k);if(!S||!it)return false;const t=it.n||nrm(it.t);return it.p>=(S.min||0)&&S.inc.test(t)&&!S.exc.test(t)&&!(S.exc2&&S.exc2.test(t))&&!NOT.test(t)&&!(S.need&&!S.need.test(t))}
function candidates(slot,q){
  const S=SLOTS.find(s=>s.k===slot);const qs=nrm(q).trim().split(' ').filter(Boolean);
  const out=[];
  for(const it of CAT){
    const t=it.n;
    if(qs.length){if(!qs.every(w=>t.includes(w)))continue}
    if(it.p<(S.min||0)||!S.inc.test(t)||S.exc.test(t)||(S.exc2&&S.exc2.test(t))||NOT.test(t)||(S.need&&!S.need.test(t)))continue;
    const f=qs.length?2:fitsSize(slot,t);if(!f)continue;it._f=f;
    out.push(it);if(out.length>8000)break;
  }
  out.sort((a,b)=>(b._f-a._f)||(BRAND.test(b.n)-BRAND.test(a.n))||a.p-b.p);
  // un resultado por producto y tienda (el más barato)
  const seen=new Set(),res=[];for(const it of out){const k=it.s+'|'+it.n;if(seen.has(k))continue;seen.add(k);res.push(it);if(res.length>=150)break}
  return res;
}
function warnings(){
  const w=[],ok=[],get=k=>picks[k]&&picks[k].n;
  const fi=get('frame')&&parseInch(get('frame')),pi=get('props')&&parseInch(get('props'));
  if(fi&&pi&&pi>fi+0.3)w.push(`Las hélices (${pi}") son más grandes que el chasis (${fi}"): no caben.`);
  else if(fi&&pi&&pi<fi-1)w.push(`Las hélices (${pi}") son pequeñas para un chasis de ${fi}".`);
  else if(fi&&pi)ok.push('Hélices y chasis encajan de tamaño.');
  const st=get('motor')&&stator(get('motor')),S=SIZES[size];
  if(st&&S&&(st<S.stator[0]||st>S.stator[1]))w.push(`Motores ${st}: para ${S.l} se suelen usar entre ${S.stator[0]} y ${S.stator[1]}.`);
  const k=get('motor')&&kv(get('motor')),c=get('bat')&&cells(get('bat'));
  if(k&&c&&size==='s5'){if(c>=6&&k>2150)w.push(`Motores de ${k} KV con batería de ${c}S: demasiadas vueltas, para 6S en 5" busca 1700–2000 KV.`);if(c<=4&&k<1600)w.push(`Motores de ${k} KV con batería de ${c}S: irá flojo, para 4S en 5" busca 2300–2700 KV.`);if(!w.length)ok.push(`${k} KV con ${c}S: buena combinación.`)}
  if(vmode==='ana'&&size!=='whoop'){if(get('cam')&&!get('vtx'))w.push('Tienes la cámara pero te falta el transmisor de vídeo (VTX).');else if(get('vtx')&&!get('cam'))w.push('Tienes el transmisor de vídeo pero te falta la cámara.');else if(get('cam')&&get('vtx'))ok.push('Cámara y transmisor analógicos: tienes las dos piezas. Valen casi todas las gafas analógicas.')}
  if(vmode==='ana'&&size==='whoop'&&get('aio'))ok.push('Cámara con VTX integrado: valen casi todas las gafas analógicas.');
  const v=get('video')||'';
  if(vmode==='dig'&&v&&!/\b(o4|o3|air unit|walksnail|avatar|hdzero|vista|moonlight)\b/.test(v))w.push('Has elegido vídeo digital, pero esa pieza no es un sistema digital.');
  if(/\bo4|o3|air unit\b/.test(v))ok.push('Vídeo DJI: necesitarás gafas DJI (Goggles 3, N3 o 2).');
  else if(/walksnail|avatar/.test(v))ok.push('Vídeo Walksnail: necesitarás gafas Walksnail (o DJI compatibles).');
  else if(/hdzero/.test(v))ok.push('Vídeo HDZero: necesitarás gafas HDZero.');
  
  const r=get('rx')||'';
  if(/elrs|expresslrs|\bep\d|\brp\d/.test(r))ok.push('Receptor ELRS: tu emisora tiene que ser ELRS.');
  else if(/crossfire|tracer/.test(r))ok.push('Receptor TBS: tu emisora necesita módulo Crossfire o Tracer.');
  if(get('stack')&&/\baio\b/.test(get('stack'))&&size!=='whoop'&&size!=='s3')w.push('Una AIO suele ser para drones pequeños: para 5" o 7" mejor un stack 30x30.');
  return {w,ok};
}
function drawSlots(){drawDrone();const S0=SLOTS.find(s=>s.k===active),p0=picks[active];$c('#cfgQn').textContent=p0?p0.q:S0.q;
  $c('#cfgSlots').innerHTML=SLOTS.map(s=>{const p=picks[s.k];return `<button class="cslot${active===s.k?' on':''}${p?' done':''}" data-slot="${s.k}"><span class="cs-l">${s.l}${s.q>1?` <small>×${p&&p.q||s.q}</small>`:''}</span><span class="cs-v">${p?`${esc(p.t)}<b>${eur(p.p*(p.q||s.q))}</b>`:'Elegir…'}</span></button>`}).join('')}
function drawList(){
  const S=SLOTS.find(s=>s.k===active);$c('#cfgTitle').textContent=S.l;
  if(!ready){$c('#cfgList').innerHTML='<p class="empty">Cargando el catálogo de las tiendas…</p>';return}
  const l=candidates(active,$c('#cfgQ').value);
  $c('#cfgList').innerHTML=l.length?l.map((it,i)=>`<div class="crow"><div><b>${esc(it.t)}</b><small>${esc(STORES[it.s][0])}${it.d?` · <em>-${it.d}%</em>`:''}</small></div><span class="cr-p">${eur(it.p)}</span><a class="chip" href="${esc(it.u)}" target="_blank" rel="noopener nofollow sponsored">Ver</a><button class="btn p" data-pick="${i}">Elegir</button></div>`).join(''):'<p class="empty">No hay resultados con ese tamaño. Prueba a escribir el modelo que buscas.</p>';
  $c('#cfgList')._l=l;
}

function drone(){const has=k=>!!picks[k],g=(k,inner)=>`<g class="dp${has(k)?' on':''}${active===k?' act':''}" data-slot="${k}">${inner}</g>`;
  const M=[[60,60],[240,60],[60,240],[240,240]];
  return `<svg viewBox="0 0 300 300" class="drone" role="img" aria-label="Tu dron">
  ${g('props',M.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="54" class="pr"/>`).join(''))}
  ${g('frame',`<path d="M60 60L240 240M240 60L60 240" class="fr"/><rect x="105" y="95" width="90" height="110" rx="14" class="frb"/>`)}
  ${g('motor',M.map(([x,y])=>`<circle cx="${x}" cy="${y}" r="17" class="mo"/><circle cx="${x}" cy="${y}" r="5" class="mo2"/>`).join(''))}
  ${g('stack',`<rect x="127" y="112" width="46" height="40" rx="6" class="st"/><circle cx="150" cy="132" r="6" class="st2"/>`)}
  ${g('bat',`<rect x="118" y="158" width="64" height="38" rx="6" class="ba"/><text x="150" y="182" class="dt">LiPo</text>`)}
  ${vmode==='dig'?g('video',`<rect x="133" y="72" width="34" height="28" rx="6" class="vi"/><circle cx="150" cy="86" r="8" class="vi2"/><rect x="200" y="128" width="26" height="22" rx="4" class="vt"/><path d="M226 139L246 139" class="vt2"/><circle cx="250" cy="139" r="6" class="vt3"/>`):size==='whoop'?g('aio',`<rect x="133" y="72" width="34" height="28" rx="6" class="vi"/><circle cx="150" cy="86" r="8" class="vi2"/>`):g('cam',`<rect x="133" y="72" width="34" height="28" rx="6" class="vi"/><circle cx="150" cy="86" r="8" class="vi2"/>`)+g('vtx',`<rect x="200" y="128" width="26" height="22" rx="4" class="vt"/><path d="M226 139L246 139" class="vt2"/><circle cx="250" cy="139" r="6" class="vt3"/>`)}
  ${g('rx',`<path d="M150 205L135 240M150 205L165 240" class="rx"/><circle cx="150" cy="205" r="5" class="rx2"/>`)}
</svg>`}
function drawDrone(){const d=document.getElementById('cfgDrone');if(!d)return;let tot=0;for(const x of SLOTS){const p=picks[x.k];if(p)tot+=p.p*(p.q||x.q)}d.innerHTML=drone()+`<p class="dn">${Object.keys(picks).length} / ${SLOTS.length}</p><p class="dtot">${eur(tot)}</p>`}
function drawSum(){drawDrone();
  let tot=0;const stores=new Set();
  for(const s of SLOTS){const p=picks[s.k];if(p){tot+=p.p*(p.q||s.q);stores.add(STORES[p.s][0])}}
  const n=Object.keys(picks).length;
  $c('#cfgTotal').textContent=eur(tot);
  $c('#cfgInfo').textContent=`${n} de ${SLOTS.length} piezas · ${stores.size} ${stores.size===1?'tienda':'tiendas'} · más envío de cada tienda`;
  const {w,ok}=warnings();
  $c('#cfgWarn').innerHTML=w.map(x=>`<li class="bad">⚠️ ${esc(x)}</li>`).join('')+ok.map(x=>`<li class="good">✓ ${esc(x)}</li>`).join('');
  try{localStorage.setItem('rfCfg',JSON.stringify({size,vmode,picks}))}catch{}
  const enc=SLOTS.filter(s=>picks[s.k]).map(s=>s.k+'~'+encodeURIComponent(picks[s.k].u)+'~'+(picks[s.k].q||s.q)).join('|');
  history.replaceState(null,'',enc?'#'+size+'.'+vmode+'|'+enc:location.pathname);
}
function pick(it){const S=SLOTS.find(s=>s.k===active);picks[active]={t:it.t,n:it.n,p:it.p,u:it.u,s:it.s,q:S.q};
  const i=SLOTS.findIndex(s=>s.k===active);const next=SLOTS.slice(i+1).find(s=>!picks[s.k])||SLOTS.find(s=>!picks[s.k]);
  if(next)active=next.k;drawSlots();$c('#cfgQ').value='';drawList();drawSum()}
document.addEventListener('click',e=>{
  const sl=e.target.closest('[data-slot]');if(sl){active=sl.dataset.slot;$c('#cfgQ').value='';drawSlots();drawList();$c('#cfgPanel').scrollIntoView({behavior:'smooth',block:'start'});return}
  const pk=e.target.closest('[data-pick]');if(pk){pick($c('#cfgList')._l[+pk.dataset.pick]);return}
  const vm=e.target.closest('[data-vmode]');if(vm){vmode=vm.dataset.vmode;document.querySelectorAll('[data-vmode]').forEach(b=>b.classList.toggle('on',b===vm));setSlots();drawSlots();drawList();drawSum();return}
  const sz=e.target.closest('[data-size]');if(sz){size=sz.dataset.size;setSlots();drawSlots();document.querySelectorAll('[data-size]').forEach(b=>b.classList.toggle('on',b===sz));drawList();drawSum();return}
  if(e.target.closest('#cfgClear')){picks={};active='frame';setSlots();drawSlots();drawList();drawSum();return}
  const pm=e.target.closest('#cfgMinus,#cfgPlus');if(pm){const p=picks[active];if(p){p.q=Math.max(1,(p.q||1)+(pm.id==='cfgPlus'?1:-1));drawSlots();drawSum()}return}
  if(e.target.closest('#cfgRm')){delete picks[active];drawSlots();drawSum();return}
  if(e.target.closest('#cfgShare')){const u=location.href;(navigator.share?navigator.share({title:'Mi dron en RadarFPV',url:u}):navigator.clipboard.writeText(u).then(()=>toast('Enlace copiado'))).catch(()=>{});return}
});
let tq;$c('#cfgQ').addEventListener('input',()=>{clearTimeout(tq);tq=setTimeout(drawList,180)});
(async()=>{
  drawSlots();drawList();
  try{
    const m=await fetch('/data/catalogo-meta.json').then(r=>r.json());STORES=m.stores;
    const parts=await Promise.all(Array.from({length:m.shards},(_,i)=>fetch(`/data/catalogo-${i}.json`).then(r=>r.json())));
    CAT=parts.flat().filter(it=>it&&it[1]>0&&STORES[it[2]]&&!STORES[it[2]][4]).map(it=>({t:it[0],n:nrm(it[0]),p:it[1],s:it[2],u:it[3],d:it[4]||0}));
    ready=true;
    // recuperar el montaje (del enlace o del navegador)
    const h=decodeURIComponent(location.hash.slice(1));let saved=null;
    if(h){const [szv,...rest]=h.split('|');const [sz,vm]=szv.split('.');saved={size:sz,vmode:vm,picks:{}};for(const r of rest){const [k,u,q]=r.split('~');const it=CAT.find(x=>x.u===decodeURIComponent(u));if(it)saved.picks[k]={t:it.t,n:it.n,p:it.p,u:it.u,s:it.s,q:+q||1}}}
    else{try{saved=JSON.parse(localStorage.getItem('rfCfg')||'null')}catch{}
      if(saved)for(const k in saved.picks){const it=CAT.find(x=>x.u===saved.picks[k].u);if(it)saved.picks[k]={...saved.picks[k],p:it.p};else delete saved.picks[k]}}
    if(saved&&SIZES[saved.size]){size=saved.size;picks=saved.picks||{};vmode=saved.vmode==='ana'?'ana':'dig';document.querySelectorAll('[data-vmode]').forEach(b=>b.classList.toggle('on',b.dataset.vmode===vmode));setSlots();document.querySelectorAll('[data-size]').forEach(b=>b.classList.toggle('on',b.dataset.size===size))}
    setSlots();
  }catch(e){$c('#cfgList').innerHTML='<p class="empty">No se ha podido cargar el catálogo. Recarga la página.</p>';return}
  drawSlots();drawList();drawSum();
})();
}
