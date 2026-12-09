/* Noticias: filtro por temas, noticias propias recién publicadas (antes de que se regenere la web) y lector ?n=<slug> */
{
const grid=$('#ngrid'),nf=$('#nf');
let cur='Todas';
let more=false;const list=$('#nlist');
const apply=()=>{const ok=c=>cur==='Todas'||(' '+c.dataset.tag+' ').includes(' '+cur+' ');
  document.querySelectorAll('.nfeat').forEach(c=>{c.hidden=!ok(c)});
  // en "Todas" se ven 25 y el botón; al filtrar por tema se ve todo lo de ese tema
  let n=0;list.querySelectorAll('.nrow').forEach(c=>{const v=ok(c);c.hidden=!v||(cur==='Todas'&&!more&&c.hasAttribute('data-more'));if(!c.hidden)n++});
  list.querySelectorAll('.nday').forEach(h=>{let e=h.nextElementSibling,any=false;while(e&&!e.classList.contains('nday')){if(!e.hidden)any=true;e=e.nextElementSibling}h.hidden=!any});
  const b=$('#nmore');if(b)b.hidden=more||cur!=='Todas'};
const mb=$('#nmore');if(mb)mb.onclick=()=>{more=true;apply()};
{const t=new URLSearchParams(location.search).get('t');const b=t&&[...nf.querySelectorAll('[data-nt]')].find(x=>x.dataset.nt===t);if(b){cur=t;[...nf.children].forEach(c=>c.classList.toggle('on',c===b))}}
nf.onclick=e=>{const b=e.target.closest('[data-nt]');if(!b)return;cur=b.dataset.nt;[...nf.children].forEach(c=>c.classList.toggle('on',c===b));apply()};
const md=t=>esc(t).split(/\n{2,}/).map(p=>`<p>${p.replace(/\*\*(.+?)\*\*/g,'<b>$1</b>').replace(/(https:\/\/[^\s<]+)/g,'<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g,'<br>')}</p>`).join('');
const fd=d=>new Date(d).toLocaleDateString('es-ES',{day:'numeric',month:'long',year:'numeric'});
(async()=>{const sb=await RF.ready;if(!sb)return;
  const {data}=await sb.from('news').select('slug,title,summary,body,image_url,tag,published_at').order('published_at',{ascending:false}).limit(50);
  const have=new Set([...grid.querySelectorAll('[data-slug]')].map(a=>a.dataset.slug));
  const fresh=(data||[]).filter(n=>!have.has(n.slug));
  if(fresh.length)grid.insertAdjacentHTML('afterbegin',fresh.map(n=>`<a class="nfeat own" data-tag="RadarFPV ${esc(n.tag)}" data-slug="${esc(n.slug)}" href="?n=${encodeURIComponent(n.slug)}">${n.image_url?`<img src="${esc(n.image_url)}" alt="" loading="lazy">`:''}<div><span class="tag">RadarFPV · ${esc(n.tag)}</span><h3>${esc(n.title)}</h3>${n.summary?`<p class="sample">${esc(n.summary)}</p>`:''}<small>${esc(fd(n.published_at))}</small></div></a>`).join(''));
  apply();
  const q=new URLSearchParams(location.search).get('n');const n=q&&(data||[]).find(x=>x.slug===q);
  if(n){$('#nreader').innerHTML=`<article class="nart card" style="margin-bottom:22px"><span class="tag">${esc(n.tag)}</span><h2>${esc(n.title)}</h2><p class="sample">RadarFPV · ${esc(fd(n.published_at))}</p>${n.image_url?`<img src="${esc(n.image_url)}" alt="" class="nimg">`:''}${n.summary?`<p class="lead">${esc(n.summary)}</p>`:''}${md(n.body)}<p><a class="btn" href="./">← Todas las noticias</a></p></article>`;$('#nreader').scrollIntoView()}
})();
}
