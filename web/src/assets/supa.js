/* RadarFPV · cuentas de pilotos y datos de la comunidad (Supabase) */
const SB_URL='https://tazczpgmyztfzwdforah.supabase.co',SB_KEY='sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR';
const RF={sb:null,user:null,profile:null,cbs:[]};
const LEVELS=[[5000,'Leyenda'],[1000,'Veterano'],[200,'Piloto'],[0,'Novato']];
const level=p=>LEVELS.find(([n])=>p>=n)[1];
RF.onUser=f=>{RF.cbs.push(f);if(RF.sb)f(RF.user,RF.profile)};
RF.msg=e=>{const m=String(e?.message||e||'');
  if(/Invalid login/i.test(m))return 'Correo o contraseña incorrectos.';
  if(/Email not confirmed/i.test(m))return 'Confirma tu correo antes de entrar: revisa tu bandeja de entrada.';
  if(/already registered|already exists/i.test(m))return 'Ya hay una cuenta con ese correo.';
  if(/Password should be/i.test(m))return 'La contraseña debe tener al menos 8 caracteres.';
  if(/rate limit|too many/i.test(m))return 'Demasiados intentos. Espera unos minutos.';
  if(/duplicate key.*video_votes/i.test(m))return 'Ya has votado este vídeo.';
  if(/duplicate key.*spot_confirmations/i.test(m))return 'Ya has confirmado este spot.';
  if(/duplicate key.*reports/i.test(m))return 'Ya lo habías denunciado. Gracias.';
  if(/duplicate key.*username/i.test(m))return 'Ese nombre de piloto ya está cogido.';
  if(/row-level security|violates row/i.test(m))return 'No se puede hacer esta acción con tu cuenta.';
  if(/Failed to fetch|NetworkError/i.test(m))return 'Sin conexión con el servidor. Inténtalo de nuevo.';
  return m.replace(/^.*?: /,'')||'Algo ha fallado. Inténtalo de nuevo.'};
RF.need=()=>{if(!RF.user){openM('login','registro');throw new Error('Crea una cuenta o entra para hacerlo.')}return RF.user};
RF.loadProfile=async()=>{if(!RF.user){RF.profile=null;return}
  const {data}=await RF.sb.from('profiles').select('*').eq('id',RF.user.id).maybeSingle();RF.profile=data};
RF.setUser=async u=>{RF.user=u;await RF.loadProfile().catch(()=>{});
  const b=document.querySelector('#authBtn');
  if(b){if(RF.profile){b.textContent=RF.profile.username+' · '+RF.profile.points+' mAh';b.dataset.open='cuenta'}else{b.textContent='Entrar';b.dataset.open='login'}}
  RF.cbs.forEach(f=>{try{f(RF.user,RF.profile)}catch(e){console.error(e)}})};
RF.ready=new Promise(res=>{const s=document.createElement('script');
  s.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/dist/umd/supabase.min.js';
  s.onload=async()=>{RF.sb=supabase.createClient(SB_URL,SB_KEY);
    const {data}=await RF.sb.auth.getSession();await RF.setUser(data.session?.user||null);
    RF.sb.auth.onAuthStateChange((ev,ses)=>{if(ev==='PASSWORD_RECOVERY')openM('newpass');
      if(ev==='SIGNED_IN'||ev==='SIGNED_OUT'||ev==='USER_UPDATED')RF.setUser(ses?.user||null)});
    if(/type=signup|type=email/.test(location.hash))toast('Correo confirmado: ya puedes participar.');
    res(RF.sb)};
  s.onerror=()=>res(null);document.head.appendChild(s)});
RF.name=r=>r?.profiles?.username||'Piloto';
RF.when=d=>{const m=(Date.now()-new Date(d))/6e4;return m<60?'hace '+Math.max(1,Math.round(m))+' min':m<1440?'hace '+Math.round(m/60)+' h':m<2880?'ayer':'hace '+Math.round(m/1440)+' días'};
RF.report=async(type,id)=>{RF.need();const reason=prompt('¿Qué problema tiene? (opcional)')||'';
  const {error}=await RF.sb.from('reports').insert({item_type:type,item_id:id,reason:reason.slice(0,300)});
  if(error)throw error;toast('Gracias. Lo revisaremos.')};
RF.message=async(to,body,listing)=>{RF.need();if(to===RF.user.id)throw new Error('No puedes escribirte a ti mismo.');
  const {error}=await RF.sb.from('messages').insert({to_user:to,body,listing_id:listing||null});if(error)throw error;toast('Mensaje enviado. Te responderá en tu buzón de RadarFPV.')};

/* ── Ventanas de cuenta ── */
const IN=(id,a='')=>`<input id="${id}" ${a}>`;
M.login=(mode='entrar')=>{const reg=mode==='registro',forgot=mode==='olvido';
  return `<h3 style="font-size:26px">${reg?'Únete a RadarFPV':forgot?'Recuperar contraseña':'Entrar en RadarFPV'}</h3>
  ${reg?'<p class="sample">Gratis. Sube vídeos, añade spots, anúnciate como piloto y vende material. Cada aportación suma mAh.</p>':''}
  ${reg?F('Nombre de piloto',IN('au','required minlength="2" maxlength="40" autocomplete="nickname"')):''}
  ${F('Correo',IN('ae','type="email" required autocomplete="email"'))}
  ${forgot?'':F('Contraseña',IN('ap',`type="password" required minlength="8" autocomplete="${reg?'new-password':'current-password'}"`))}
  ${reg?'<label style="flex-direction:row;align-items:flex-start;gap:8px;font-size:13px"><input type="checkbox" required style="width:auto;min-height:0;margin-top:3px"> Acepto las normas: solo contenido propio, volado cumpliendo la normativa y sin datos de otras personas.</label>':''}
  <input type="hidden" id="am" value="${mode}">
  <button class="btn p">${reg?'Crear cuenta':forgot?'Enviarme el enlace':'Entrar'}</button>
  <p class="sample" style="margin:0">${reg?'¿Ya tienes cuenta? <a href="#" data-open="login" data-who="entrar">Entra</a>':forgot?'<a href="#" data-open="login" data-who="entrar">Volver</a>':'¿No tienes cuenta? <a href="#" data-open="login" data-who="registro">Créala gratis</a> · <a href="#" data-open="login" data-who="olvido">He olvidado la contraseña</a>'}</p>`};
HOOKS.login=async()=>{await RF.ready;const mode=$('#am').value,email=$('#ae').value.trim();
  const back=location.origin+location.pathname;
  if(mode==='registro'){const {error}=await RF.sb.auth.signUp({email,password:$('#ap').value,options:{data:{username:$('#au').value.trim()},emailRedirectTo:back}});
    if(error)throw error;toast('Te hemos enviado un correo para confirmar tu cuenta.');return}
  if(mode==='olvido'){const {error}=await RF.sb.auth.resetPasswordForEmail(email,{redirectTo:back});if(error)throw error;toast('Si el correo existe, te llegará un enlace para cambiar la contraseña.');return}
  const {error}=await RF.sb.auth.signInWithPassword({email,password:$('#ap').value});if(error)throw error;toast('¡Hola de nuevo!')};
M.newpass=()=>`<h3 style="font-size:26px">Nueva contraseña</h3>${F('Contraseña nueva',IN('np1','type="password" required minlength="8" autocomplete="new-password"'))}<button class="btn p">Guardar</button>`;
HOOKS.newpass=async()=>{const {error}=await RF.sb.auth.updateUser({password:$('#np1').value});if(error)throw error;toast('Contraseña cambiada.')};
M.cuenta=()=>{const p=RF.profile||{};return `<h3 style="font-size:26px">${esc(p.username||'Mi cuenta')}</h3>
  <p class="sample">${esc(p.points||0)} mAh · nivel ${esc(level(p.points||0))}</p>
  ${F('Nombre de piloto',IN('cu',`value="${esc(p.username||'')}" required minlength="2" maxlength="40"`))}
  ${F('Provincia o región',IN('cr',`value="${esc(p.region||'')}" maxlength="60"`))}
  <button class="btn p">Guardar cambios</button>
  <button type="button" class="btn" data-open="mensajes">Mis mensajes</button>
  ${p.is_admin?`<a class="btn" href="${(document.querySelector('link[rel=canonical]')?.href||'/').replace(/^(https?:\/\/[^/]+\/).*$/,'$1')}admin/">Panel de administración</a>`:''}
  <button type="button" class="btn" id="logout">Cerrar sesión</button>`};
HOOKS.cuenta=async()=>{const {error}=await RF.sb.from('profiles').update({username:$('#cu').value.trim(),region:$('#cr').value.trim()}).eq('id',RF.user.id);if(error)throw error;await RF.setUser(RF.user);toast('Guardado.')};
document.addEventListener('click',async e=>{if(e.target.id==='logout'){e.preventDefault();await RF.sb.auth.signOut();closeM();toast('Has cerrado sesión.')}});
M.mensajes=()=>`<h3 style="font-size:26px">Mis mensajes</h3><div id="inbox" class="inbox"><p class="sample">Cargando…</p></div>`;
HOOKS.mensajes=()=>{};
document.addEventListener('click',async e=>{const b=e.target.closest('[data-open="mensajes"]');if(!b)return;await RF.ready;
  setTimeout(async()=>{const box=$('#inbox');if(!box)return;const me=RF.user?.id;
    const {data,error}=await RF.sb.from('messages').select('id,body,created_at,read,from_user,to_user,listing_id,sender:profiles!messages_from_user_fkey(username),receiver:profiles!messages_to_user_fkey(username)').order('created_at',{ascending:false}).limit(60);
    if(error){box.innerHTML=`<p class="sample">${esc(RF.msg(error))}</p>`;return}
    box.innerHTML=data.length?data.map(m=>{const inc=m.to_user===me;return `<div class="msg${inc&&!m.read?' new':''}"><b>${inc?'De '+esc(m.sender?.username):'Para '+esc(m.receiver?.username)}</b> <span class="sample">${esc(RF.when(m.created_at))}</span><p>${esc(m.body)}</p>${inc?`<button type="button" class="btn" data-reply="${esc(m.from_user)}" data-name="${esc(m.sender?.username)}">Responder</button>`:''}</div>`}).join(''):'<p class="sample">Todavía no tienes mensajes.</p>';
    RF.sb.from('messages').update({read:true}).eq('to_user',me).eq('read',false).then(()=>{})},50)});
M.reply=w=>`<h3 style="font-size:26px">Responder a ${esc(w.name)}</h3>${F('Mensaje','<textarea id="rb" rows="4" required maxlength="2000"></textarea>')}<button class="btn p">Enviar</button>`;
HOOKS.reply=async w=>RF.message(w.id,$('#rb').value.trim());
document.addEventListener('click',e=>{const b=e.target.closest('[data-reply]');if(b){e.preventDefault();openM('reply',{id:b.dataset.reply,name:b.dataset.name})}});
/* Anunciantes: el formulario prepara un correo a info@radarfpv.com */
HOOKS.ads=()=>{const v=[...$('#mf').querySelectorAll('input,select,textarea')].map(i=>i.value);
  location.href='mailto:info@radarfpv.com?subject='+encodeURIComponent('Publicidad en RadarFPV · '+v[0])+'&body='+encodeURIComponent(`Empresa: ${v[0]}\nCorreo: ${v[1]}\nInterés: ${v[2]}\n\n${v[3]}`)};

/* Contador público de pilotos registrados (se muestra a partir de 20 para no quedar pobre al principio) */
{const el=document.getElementById('memCount');let n=0;const go=()=>{if(!RF.sb){if(++n<40)setTimeout(go,300);return}RF.sb.rpc('member_count').then(({data})=>{if(data>=20){el.innerHTML=`<b>${data.toLocaleString('es-ES')}</b> pilotos ya forman parte de RadarFPV`;el.hidden=false}},()=>{})};if(el)go()}
