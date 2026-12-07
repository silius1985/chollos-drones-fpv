{
/* EVENTOS */
const ev=[
 {d:'17',m:'ENE',n:'Open Racing Invierno',p:'Valencia · Pista Club Turia',t:'Carrera',pr:'25 €'},
 {d:'31',m:'ENE',n:'Quedada freestyle en la cantera',p:'Madrid',t:'Quedada',pr:'Gratis'},
 {d:'14',m:'FEB',n:'Curso de FPV cinematográfico',p:'Barcelona · 2 días',t:'Curso',pr:'190 €'},
 {d:'07',m:'MAR',n:'Liga Sur · Jornada 1',p:'Sevilla · Circuito Aljarafe',t:'Carrera',pr:'30 €'},
 {d:'11',m:'ABR',n:'Encuentro RadarFPV Norte',p:'Bizkaia',t:'Quedada',pr:'Gratis'}];
$('#evList').innerHTML=ev.map(x=>`<div class="ev"><div class="d">${x.d}<small>${x.m} 2027</small></div><div><h3>${esc(x.n)}</h3><p>${esc(x.p)} · ${esc(x.t)} · ${esc(x.pr)}</p></div><button class="btn p" data-open="event" data-who="${esc(x.n)}">Inscribirme</button></div>`).join('');


}
