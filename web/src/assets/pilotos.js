{
/* PILOTOS */
const pil=[
 {n:'Lucía Ferrer',p:'Barcelona',s:'Publicidad',r:'desde 350 €/día',v:64,pro:1,c:'#7a3cff'},
 {n:'Dani Ortega',p:'Madrid',s:'Inmobiliaria',r:'desde 180 €/vivienda',v:121,pro:1,c:'#ff4d00'},
 {n:'Marta Iglesias',p:'Valencia',s:'Eventos',r:'desde 300 €/evento',v:37,pro:0,c:'#0a8f7a'},
 {n:'Iker Zubiri',p:'Bizkaia',s:'Deportes',r:'desde 400 €/día',v:52,pro:1,c:'#1240e0'},
 {n:'Pablo Núñez',p:'Sevilla',s:'Inmobiliaria',r:'desde 150 €/vivienda',v:29,pro:0,c:'#c2185b'},
 {n:'Sara Domínguez',p:'Málaga',s:'Eventos',r:'desde 280 €/evento',v:44,pro:0,c:'#5d7a12'}];
const drawP=()=>{const q=$('#pq').value.toLowerCase(),s=$('#ps').value;
  const l=pil.filter(x=>(!s||x.s===s)&&(x.n+x.p).toLowerCase().includes(q)).sort((a,b)=>b.pro-a.pro);
  $('#pilotGrid').innerHTML=l.map(x=>`<div class="card${x.pro?' pro':''}"><div class="row" style="gap:12px;flex-wrap:nowrap"><div class="av" style="background:${x.c}">${esc(x.n.split(' ').map(w=>w[0]).join(''))}</div><div><h3>${esc(x.n)}</h3><span class="sample">${esc(x.p)}</span></div></div><div class="row">${x.pro?'<span class="tag pro">Destacado</span>':''}<span class="tag">${esc(x.s)}</span><span class="tag">Operador registrado</span></div><div>${esc(x.r)} · ${(x.v*35).toLocaleString("es-ES")} pts</div><button class="btn" data-open="contact" data-who="${esc(x.n)}">Pedir presupuesto</button></div>`).join('')||'<p class="sample">Ningún piloto coincide con la búsqueda.</p>'};
$('#pq').oninput=drawP;$('#ps').onchange=drawP;

drawP();
}
