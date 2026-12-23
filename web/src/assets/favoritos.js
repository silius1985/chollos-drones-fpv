/* Página Mis favoritos: lista lo guardado con ♡, agrupado por sección */
{
const box=document.getElementById('favBox');
const eur=n=>n==null?'':Number(n).toLocaleString('es-ES',{style:'currency',currency:'EUR'});
const G=[['modelo','Precios que sigues'],['oferta','Ofertas'],['comparador','Comparador'],['segunda-mano','Segunda mano']];
const kd=x=>x.key.startsWith('modelo:')?'modelo':x.kind;
/* precio de hoy de los modelos que sigues y cuánto ha cambiado */
const hoy=x=>{const m=(window.RFMOD||[]).find(y=>'modelo:'+y[1]===x.key);if(!m)return'';const d=m[3]-x.price;return `<em class="${d<-.5?'dn':d>.5?'up':''}">hoy ${eur(m[3])}${Math.abs(d)>.5?` (${d<0?'−':'+'}${eur(Math.abs(d))})`:''}</em>`};
function draw(){const all=Object.entries(FAV.items||{}).map(([k,v])=>({key:k,...v})).sort((a,b)=>String(b.created_at).localeCompare(String(a.created_at)));
  if(!all.length){box.innerHTML='<p class="empty">Todavía no has guardado nada. Pulsa el ♡ en cualquier oferta, producto del comparador o anuncio de segunda mano.</p>';return}
  box.innerHTML=G.map(([k,lab])=>{const l=all.filter(x=>kd(x)===k);if(!l.length)return'';
    return `<h2 class="nh">${lab} <small class="sample">(${l.length})</small></h2><div class="favlist">${l.map(x=>`<div class="favrow" data-fk="${esc(x.key)}" data-fkind="${esc(x.kind)}" data-ft="${esc(x.title)}" data-fp="${x.price??''}" data-fu="${esc(x.url||'')}" data-fi="${esc(x.image||'')}" data-fs="${esc(x.store||'')}">${x.image?`<img src="${esc(x.image)}" alt="" loading="lazy">`:'<span class="nph"></span>'}<a href="${esc(x.url||'#')}" ${k==='segunda-mano'||k==='modelo'?'':'target="_blank" rel="noopener sponsored nofollow"'}><b>${esc(x.title)}</b><small>${x.price!=null?`<span class="fp">${eur(x.price)}</span> · `:''}${esc(x.store||'')} · guardado el ${new Date(x.created_at).toLocaleDateString('es-ES')}</small>${k==='modelo'?hoy(x):''}</a><button class="fav on" type="button" aria-label="Quitar de favoritos">♥</button></div>`).join('')}</div>`}).join('')+'<p class="sample" style="margin-top:14px">El precio es el que tenía cuando lo guardaste: al abrirlo verás el precio actual en la tienda.</p>'}
document.addEventListener('rf-favs',draw);document.addEventListener('rf-mod',draw);
if(window.FAV&&FAV.items&&Object.keys(FAV.items).length)draw();
}
