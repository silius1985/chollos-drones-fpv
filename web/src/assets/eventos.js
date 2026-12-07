{
/* EVENTOS */
const ev=[];
$('#evList').innerHTML=!ev.length?'<p class="empty">Todavía no hay eventos publicados. Esta sección abre muy pronto, cuando activemos las cuentas de usuario.</p>':ev.map(x=>`<div class="ev"><div class="d">${x.d}<small>${x.m} 2027</small></div><div><h3>${esc(x.n)}</h3><p>${esc(x.p)} · ${esc(x.t)} · ${esc(x.pr)}</p></div><button class="btn p" data-open="event" data-who="${esc(x.n)}">Inscribirme</button></div>`).join('');


}
