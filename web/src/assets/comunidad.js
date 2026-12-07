{
/* COMUNIDAD */
const posts=[];
const liked=new Set();
const drawF=()=>{$('#feed').innerHTML=!posts.length?'<p class="empty">Todavía no hay publicaciones. Esta sección abre muy pronto, cuando activemos las cuentas de usuario.</p>':posts.map((p,i)=>`<div class="post"><div class="h"><div class="av" style="background:${p.c}">${esc(p.u.split(' ').map(w=>w[0]).join(''))}</div><div><b>${esc(p.u)}</b><br><span class="sample">${esc(p.t)}</span></div></div><p>${esc(p.x)}</p>${p.v?`<div class="vid" style="background:linear-gradient(135deg,#2b4a7a,#f08a4b)">▶ ${esc(p.v)}</div>`:''}<div class="row" style="margin-top:10px"><button class="like${liked.has(i)?' on':''}" data-l="${i}">Me gusta · ${p.l+(liked.has(i)?1:0)}</button><button class="like" data-open="login">Comentar</button></div></div>`).join('')};
$('#feed').addEventListener('click',e=>{const b=e.target.closest('[data-l]');if(!b)return;const i=+b.dataset.l;liked.has(i)?liked.delete(i):liked.add(i);drawF()});
$('#compose').onsubmit=e=>{e.preventDefault();toast(SOON)};

drawF();
}
