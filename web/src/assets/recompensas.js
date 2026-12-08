/* Ganadores de camisetas (lista pública, solo nombres de piloto) */
{
const K={primeros50:'50 primeras',video_mes:'Vídeo del mes',sorteo:'Sorteo mensual'};
RF.ready.then(async sb=>{if(!sb)return;const {data}=await sb.from('shirt_winners_public').select('month,kind,username').limit(30);
  const box=$('#winners');if(!box||!data||!data.length)return;
  box.innerHTML='<h3>Últimos ganadores</h3><ul>'+data.map(w=>`<li><b>${esc(w.username)}</b> · ${K[w.kind]} · ${esc(new Date(w.month).toLocaleDateString('es-ES',{month:'long',year:'numeric'}))}</li>`).join('')+'</ul>'});
}
