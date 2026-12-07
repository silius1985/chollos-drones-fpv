{
/* PILOTOS */
const pil=[];
const drawP=()=>{const q=$('#pq').value.toLowerCase(),s=$('#ps').value;
  const l=pil.filter(x=>(!s||x.s===s)&&(x.n+x.p).toLowerCase().includes(q)).sort((a,b)=>b.pro-a.pro);
  $('#pilotGrid').innerHTML=!pil.length?'<p class="empty">Todavía no hay pilotos en el directorio. Esta sección abre muy pronto, cuando activemos las cuentas de usuario.</p>':l.map(x=>`<div class="card${x.pro?' pro':''}"><div class="row" style="gap:12px;flex-wrap:nowrap"><div class="av" style="background:${x.c}">${esc(x.n.split(' ').map(w=>w[0]).join(''))}</div><div><h3>${esc(x.n)}</h3><span class="sample">${esc(x.p)}</span></div></div><div class="row">${x.pro?'<span class="tag pro">Destacado</span>':''}<span class="tag">${esc(x.s)}</span><span class="tag">Operador registrado</span></div><div>${esc(x.r)} · ${(x.v*35).toLocaleString("es-ES")} pts</div><button class="btn" data-open="contact" data-who="${esc(x.n)}">Pedir presupuesto</button></div>`).join('')||'<p class="sample">Ningún piloto coincide con la búsqueda.</p>'};
$('#pq').oninput=drawP;$('#ps').onchange=drawP;

drawP();
}
