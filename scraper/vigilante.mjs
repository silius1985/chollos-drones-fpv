// Vigilante: comprueba la web publicada y, si algo falla o está viejo, lo arregla solo.
// - Páginas clave caídas o vacías  → vuelve a publicar la web.
// - Ofertas de hace más de 6 h      → relanza la búsqueda de ofertas.
// - Noticias de hace más de 2 h     → relanza las noticias.
// - Un flujo que ha fallado         → lo relanza una vez.
// - El reloj apagado                → lo enciende.
// Si un problema sigue tras varios intentos, abre un aviso (issue) en GitHub: GitHub lo manda por correo al dueño.
const SITE = "https://radarfpv.com";
const R = process.env.GITHUB_REPOSITORY || "silius1985/chollos-drones-fpv";
const T = process.env.GITHUB_TOKEN;
const UA = "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com/anunciate/#tiendas)";
const H = { Authorization: `Bearer ${T}`, Accept: "application/vnd.github+json", "User-Agent": "radarfpv-vigilante" };
const gh = async (path, opt = {}) => {
  const r = await fetch(`https://api.github.com/repos/${R}${path}`, { ...opt, headers: { ...H, ...(opt.headers || {}) } });
  if (!r.ok && r.status !== 204) throw new Error(`GitHub ${r.status} ${path}`);
  return r.status === 204 ? null : r.json();
};
const dispatch = async (wf, why) => { console.log(`→ Lanzo ${wf}: ${why}`); try { await gh(`/actions/workflows/${wf}/dispatches`, { method: "POST", body: JSON.stringify({ ref: "main" }) }); } catch (e) { console.log("  no se pudo:", e.message); } };
const runs = async (wf, n = 3) => (await gh(`/actions/workflows/${wf}/runs?per_page=${n}`)).workflow_runs || [];
const busy = (rs) => rs.some((r) => r.status === "in_progress" || r.status === "queued" || r.status === "waiting");
const ageH = (iso) => (Date.now() - new Date(iso).getTime()) / 36e5;

const problems = [];
async function get(path) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(SITE + path + (path.includes("?") ? "&" : "?") + "v=" + Date.now(), { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) });
      if (r.ok) return { status: r.status, text: await r.text() };
      if (i === 2) return { status: r.status, text: "" };
    } catch (e) { if (i === 2) return { status: 0, text: String(e.message) }; }
    await new Promise((r) => setTimeout(r, 4000));
  }
}

// 1) Páginas clave
const PAGES = [
  ["/", /id="ofGrid"/], ["/ofertas/fpv/", /id="ofGrid"/], ["/buscar/", /<form|id="q"/], ["/comunidad/", /id="chLog"/],
  ["/normativa/", /id="zmap"/], ["/noticias/", /class="n(feat|row)/], ["/spots/", /id="map"/], ["/privacidad/", /Responsable/],
  ["/en/", /<html[^>]+lang="en"/], ["/sitemap.xml", /<urlset/], ["/robots.txt", /Sitemap:/], ["/data/ofertas.json", /"u":/], ["/precio/dji-neo-2/", /class="srow/],
];
let broken = 0;
for (const [p, re] of PAGES) {
  const r = await get(p);
  const ok = r.status === 200 && re.test(r.text);
  console.log(`${ok ? "OK " : "MAL"} ${p} (${r.status})`);
  if (!ok) { broken++; problems.push(`La página ${SITE}${p} no carga bien (estado ${r.status}).`); }
}

// 2) Frescura de los datos
let dealsAge = 99, newsAge = 99;
try { const d = JSON.parse((await get("/data/ofertas.json")).text); dealsAge = ageH(d.u); } catch {}
try { const n = await fetch(`https://raw.githubusercontent.com/${R}/main/data/noticias.json?v=${Date.now()}`).then((r) => r.json()); newsAge = ageH(n.updated || n.items?.[0]?.date || 0); } catch {}
console.log(`Ofertas: hace ${dealsAge.toFixed(1)} h · Noticias: hace ${newsAge.toFixed(1)} h`);

if (!T) { console.log("Sin GITHUB_TOKEN: solo compruebo."); process.exit(problems.length ? 1 : 0); }

const [rb, rn, rp, rr] = await Promise.all([runs("buscar.yml"), runs("noticias.yml"), runs("publicar.yml"), runs("reloj.yml", 5)]);
// Fotos de segunda mano que ya no usa ningún anuncio: se borran del almacenamiento
try {
  const SU = "https://tazczpgmyztfzwdforah.supabase.co", KEY = "sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR", H = { apikey: KEY };
  const rows = await fetch(`${SU}/rest/v1/photo_purge?select=path&limit=500`, { headers: H }).then((r) => (r.ok ? r.json() : []));
  if (rows.length) {
    const r = await fetch(`${SU}/storage/v1/object/anuncios`, { method: "DELETE", headers: { ...H, "Content-Type": "application/json" }, body: JSON.stringify({ prefixes: rows.map((x) => x.path) }) });
    console.log(`Fotos borradas: ${rows.length} (${r.status})`);
  }
} catch (e) { console.log("Limpieza de fotos:", e.message); }
if (broken && !busy(rp) && !busy(rb)) await dispatch("publicar.yml", `${broken} página(s) con fallos`);
if (dealsAge > 6 && !busy(rb)) { await dispatch("buscar.yml", `ofertas de hace ${dealsAge.toFixed(1)} h`); problems.push(`Las ofertas llevan ${dealsAge.toFixed(1)} h sin actualizarse.`); }
if (newsAge > 2 && !busy(rn)) await dispatch("noticias.yml", `noticias de hace ${newsAge.toFixed(1)} h`);
for (const [wf, rs] of [["buscar.yml", rb], ["noticias.yml", rn], ["publicar.yml", rp]]) {
  const last = rs.find((r) => r.status === "completed");
  if (last && last.conclusion === "failure" && ageH(last.updated_at) < 3 && !busy(rs)) await dispatch(wf, "la última ejecución falló");
}
if (!busy(rr)) await dispatch("reloj.yml", "el reloj estaba apagado");

// 3) Avisos: un issue abierto por problema que dure (se cierra solo cuando todo vuelve a ir bien)
const TITLE = "⚠️ RadarFPV: algo no funciona";
const open = (await gh(`/issues?state=open&labels=vigilante&per_page=5`)) || [];
const serious = problems.filter((p) => !/noticias/i.test(p));
if (serious.length) {
  const prevFails = open.length ? (open[0].body.match(/Comprobaciones con fallo: (\d+)/) || [0, 0])[1] * 1 : 0;
  const body = `${serious.map((p) => `- ${p}`).join("\n")}\n\nEl vigilante ya ha relanzado lo necesario. Si sigue así en la próxima hora, revísalo.\n\nComprobaciones con fallo: ${prevFails + 1}\nÚltima comprobación: ${new Date().toISOString()}`;
  if (open.length) await gh(`/issues/${open[0].number}`, { method: "PATCH", body: JSON.stringify({ body }) });
  else if (broken >= 2 || dealsAge > 9) await gh(`/issues`, { method: "POST", body: JSON.stringify({ title: TITLE, body, labels: ["vigilante"] }) });
} else {
  for (const i of open) await gh(`/issues/${i.number}`, { method: "PATCH", body: JSON.stringify({ state: "closed", body: `${i.body}\n\nResuelto solo: ${new Date().toISOString()}` }) });
}
console.log(serious.length ? `Problemas: ${serious.length}` : "Todo en orden");
