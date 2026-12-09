// Genera la web estática de RadarFPV en site/ a partir de web/src y data/.
// Las ofertas y la normativa se escriben ya en el HTML para que Google las lea sin ejecutar nada.
// Uso: SITE_URL=https://radarfpv.com node scraper/build-site.mjs   (PREVIEW=1 enlaza a index.html)
import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import * as __fs from "node:fs";
const require_fs = () => __fs;
import { buildLanguages } from "./i18n.mjs";
import { MODELS } from "./models.mjs";
import { FPV_BRANDS, COMMERCIAL_BRANDS, isEssential, TOOLS_DROP } from "./sources.mjs";

const ROOT = new URL("../", import.meta.url);
const SRC = new URL("web/src/", ROOT);
const OUT = new URL(process.env.OUT_DIR ? `${process.env.OUT_DIR.replace(/\/?$/, "/")}` : "site/", ROOT);
const SITE_URL = (process.env.SITE_URL || "https://radarfpv.com").replace(/\/$/, "");
const PREVIEW = !!process.env.PREVIEW;
const NOW = new Date();

const read = (p) => readFile(new URL(p, SRC), "utf8");
const readData = async (f, d) => { try { return JSON.parse(await readFile(new URL(`data/${f}`, ROOT), "utf8")); } catch { return d; } };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const eur = (n) => Number(n).toLocaleString("es-ES", { style: "currency", currency: "EUR" });
const json = (o) => JSON.stringify(o).replace(/</g, "\\u003c");
const slug = (s) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

const deals = await readData("deals.json", { deals: [], stores: [] });
for (const d of deals.deals || []) if (!d.also && d.section === "fpv" && d.sub !== "Básicos para pilotos" && isEssential(d.title)) d.also = ["Básicos para pilotos"];
const curated = await readData("curated.json", { deals: [] });
const norma = await readData("normativa.json", { guia: [], historial: [] });
const seen = new Set();
const ALL = [...(deals.deals || []), ...(curated.deals || [])].filter((d) => d && d.url && !seen.has(d.url) && seen.add(d.url));
const UPDATED = [deals.updated, curated.updated].filter(Boolean).sort().pop() || NOW.toISOString();
const STORES_OK = (deals.stores || []).filter((s) => s.ok).length || new Set(ALL.map((d) => d.store)).size;

const SECS = [
  ["fpv", "FPV y piezas", "fpv", "Ofertas de material FPV", "Drones FPV, motores, controladoras, gafas, radios, baterías y hélices con descuento en tiendas de España y Europa. Precio final con IVA y sin aduanas, actualizado cada 4 horas."],
  ["comercial", "Drones con cámara", "drones-con-camara", "Ofertas de drones con cámara", "Rebajas reales de drones DJI, Autel, Insta360 y otras marcas buenas en El Corte Inglés, Fnac, PcComponentes, MediaMarkt, Amazon y más. Precio final, revisado cada 4 horas."],
  ["juguete", "Drones de juguete", "drones-de-juguete", "Ofertas de drones de juguete", "Drones para niños y de iniciación en oferta en jugueterías y grandes tiendas de España. Solo descuentos reales y precio final."],
];

// ---------- Enlaces (relativos, para que funcione en cualquier dominio o subcarpeta) ----------
const depth = (path) => (path ? path.split("/").filter(Boolean).length : 0);
const linker = (from) => (to) => {
  const r = "../".repeat(depth(from)) || "./";
  return r + (to ? `${to}/` : "") + (PREVIEW ? "index.html" : "");
};

// ---------- Plantillas ----------
const css = await read("assets/style.css");
const cssV = (() => { const h = createHash("md5").update(css); const fsx = require_fs(); for (const d of ["web/src/assets", "web/src/i18n"]) for (const f of fsx.readdirSync(d).sort()) if (/\.(js|json)$/.test(f)) h.update(f).update(fsx.readFileSync(d + "/" + f)); return h.digest("hex").slice(0, 8); })();
const logo = await read("assets/logo-mark.svg");
const favicon = "data:image/svg+xml," + encodeURIComponent(logo);
const navRaw = await read("nav.html");
const footerRaw = await read("footer.html");
const P = {};
P.ad = await read("ad.html");
P.adBanner = await read("ad-banner.html");
P.shirt = await read("shirt-banner.html");
for (const f of ["hero", "ofertas", "cintro", "buscar", "videos", "spots", "pilotos", "mercado", "eventos", "comunidad", "normativa", "recompensas", "anunciate", "admin", "aviso-legal", "privacidad", "cookies", "configurador"]) P[f] = await read(`pages/${f}.html`);

const NAV = [["", "Ofertas", "ofertas"], ["buscar", "Comparador"], ["configurador", "Configurador"], ["spots", "Spots"], ["videos", "Vídeos"], ["pilotos", "Pilotos"], ["segunda-mano", "Segunda mano"], ["eventos", "Eventos"], ["comunidad", "Comunidad"], ["noticias", "Noticias"], ["normativa", "Normativa"], ["recompensas", "Recompensas"], ["anunciate", "Anúnciate"]];

function nav(path, L) {
  const cur = path.startsWith("ofertas") || path === "" ? "" : path.split("/")[0];
  const SHOP = ["", "buscar", "configurador", "anunciate"];
  const a = ([p, label]) => `<a href="${L(p)}"${p === cur ? ' aria-current="page"' : ""}>${label}</a>`;
  const g = SHOP.includes(cur) ? "s" : "c";
  const tg = (k, t) => `<button type="button" class="ngb${g === k ? " on" : ""}" data-ng="${k}" onclick="var n=this.closest('nav');n.querySelectorAll('[data-g]').forEach(function(e){e.hidden=e.dataset.g!=='${k}'});n.querySelectorAll('[data-ng]').forEach(function(b){b.classList.toggle('on',b.dataset.ng==='${k}')})">${t}</button>`;
  const links = `<span class="ngs">${tg("s", "🛒 Chollos")}${tg("c", "👥 Comunidad")}</span><span class="ngl" data-g="s"${g === "s" ? "" : " hidden"}>${NAV.filter(([p]) => SHOP.includes(p)).map(a).join("")}</span><span class="ngl" data-g="c"${g === "c" ? "" : " hidden"}>${NAV.filter(([p]) => !SHOP.includes(p)).map(a).join("")}</span>`;
  return navRaw.replace('href="#favoritos"', `href="${L("favoritos")}"`).replace('href="#top"', `href="${L("")}" aria-label="RadarFPV, inicio"`).replace(/<div class="scroll">[\s\S]*?<\/div>/, `<div class="scroll">${links}</div>`);
}
function footer(L) {
  const links = NAV.map(([p, label]) => `<a href="${L(p)}" style="color:#aab0b9">${label}</a>`).join(" · ");
  const cats = SECS.map(([, label, s]) => `<a href="${L(`ofertas/${s}`)}" style="color:#aab0b9">${label}</a>`).join(" · ");
  return footerRaw.replace(/<div>Ofertas · Spots[^<]*<\/div>/, `<div>${links}<br>Ofertas: ${cats} · <a href="${L("precio")}" style="color:#aab0b9">Comparar precios</a> · <a href="${L("marcas")}" style="color:#aab0b9">Marcas</a></div>`).replace(/<div>Algunos enlaces de ofertas pueden ser de afiliado · 2026<\/div>/, `<div>Algunos enlaces de ofertas pueden ser de afiliado · 2026<br><a href="${L("aviso-legal")}" style="color:#aab0b9">Aviso legal</a> · <a href="${L("privacidad")}" style="color:#aab0b9">Privacidad</a> · <a href="${L("cookies")}" style="color:#aab0b9">Cookies</a> · <a href="mailto:info@radarfpv.com" style="color:#aab0b9">info@radarfpv.com</a></div>`);
}
function crumbs(trail, L) {
  return `<nav class="crumbs" aria-label="Migas de pan"><a href="${L("")}">Inicio</a>${trail.map(([p, t]) => ` › ${p == null ? esc(t) : `<a href="${L(p)}">${esc(t)}</a>`}`).join("")}</nav>`;
}
function breadcrumbLd(trail) {
  const items = [["", "Inicio"], ...trail].map(([p, t], i) => ({ "@type": "ListItem", position: i + 1, name: t, ...(p != null ? { item: `${SITE_URL}/${p ? p + "/" : ""}` } : {}) }));
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items };
}

function card(d) {
  return `<a class="deal" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="${esc(d.image || "")}" data-fs="${esc(d.store)}"><div class="ph${d.image ? "" : " no"}">${d.image ? `<img src="${esc(d.image)}" alt="${esc(d.title)}" loading="lazy" style="width:100%;height:100%;object-fit:contain">` : ""}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="off">-${esc(d.discount)}%</span>${d.lowest ? '<span class="low">Mínimo</span>' : ""}${d.tag ? `<span class="hot">${{ nuevo: "Novedad", top: "Top ventas", tendencia: "Tendencia" }[d.tag]}</span>` : ""}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="pr"><b>${eur(d.price)}</b><s>${eur(d.was)}</s></div><div class="st">${esc(d.store)} · ${esc(d.shipping)}</div></div></a>`;
}
const LD_BRANDS = [...new Set([...FPV_BRANDS, ...COMMERCIAL_BRANDS].map((b) => b.trim().split(" ")[0]).filter((b) => b.length > 2))];
function ldBrand(title) {
  const t = ` ${String(title).toLowerCase()} `;
  for (const b of LD_BRANDS) { const i = t.search(new RegExp(`[^a-z0-9]${b.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^a-z0-9]`)); if (i >= 0) return String(title).slice(i, i + b.length); }
  return null;
}
function itemListLd(list, name) {
  return {
    "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: list.length,
    itemListElement: list.slice(0, 30).map((d, i) => ({
      "@type": "ListItem", position: i + 1,
      // RadarFPV no vende: AggregateOffer (fragmento de producto de un comparador), no Offer (ficha de comerciante)
      item: { "@type": "Product", name: d.title, description: `${d.title} en ${d.store}: ${d.price.toFixed(2)} €${d.was ? ` (antes ${Number(d.was).toFixed(2)} €)` : ""}. ${d.shipping || "Envío desde la UE, sin aduanas"}.`, ...(d.image ? { image: d.image } : {}), ...(ldBrand(d.title) ? { brand: { "@type": "Brand", name: ldBrand(d.title) } } : {}), offers: { "@type": "AggregateOffer", lowPrice: d.price.toFixed(2), highPrice: d.price.toFixed(2), offerCount: 1, priceCurrency: "EUR", url: d.url, availability: "https://schema.org/InStock" } },
    })),
  };
}

function page({ path, title, desc, body, scripts = [], ld = [], head = "" }) {
  const L = linker(path);
  const canon = `${SITE_URL}/${path ? path + "/" : ""}`;
  const r = "../".repeat(depth(path)) || "./";
  head = head.replaceAll("%%ASSETS%%", `${r}assets/`);
  const scriptTags = scripts.map((s) => (s.startsWith("http") ? `<script src="${s}"></script>` : s.startsWith("<") ? s : `<script src="${r}assets/${s}.js?v=${cssV}"></script>`)).join("\n");
  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${canon}">
<meta name="robots" content="index,follow,max-image-preview:large">
<meta name="google-site-verification" content="z0Ode2QS1b813EBwnuRF4S0mtUSnMHepSlwkOwlQ6A8">
<meta name="theme-color" content="#121418">
<link rel="icon" href="${favicon}">
<meta property="og:type" content="website"><meta property="og:site_name" content="RadarFPV"><meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}">
<meta property="og:image" content="${SITE_URL}/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="${r}assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${r}assets/style.css?v=${cssV}">
${head}${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join("\n")}
</head>
<body>
${nav(path, L)}
<main>
${body}
</main>
${footer(L)}
<script src="${r}assets/common.js?v=${cssV}"></script>
<script src="${r}assets/supa.js?v=${cssV}"></script>
${scriptTags}
<script src="${r}assets/fx.js?v=${cssV}"></script>
</body>
</html>
`;
}

// ---------- Ofertas ----------
const counts = Object.fromEntries(SECS.map(([k]) => [k, ALL.filter((d) => d.section === k).length]));
const byDiscount = (a, b) => (b.section === "fpv") - (a.section === "fpv") || (b.score || 0) - (a.score || 0) || b.discount - a.discount;
const maxDisc = ALL.length ? Math.max(...ALL.map((d) => d.discount)) : 0;
const agoTxt = (() => { const m = Math.max(1, Math.round((NOW - new Date(UPDATED)) / 6e4)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} días`; })();
const linksFrom = (path) => { const L = linker(path); return Object.fromEntries(SECS.map(([k, , s]) => [k, L(`ofertas/${s}`)])); };

function ofertasBlock({ path, sec, sub, list, h, lead, home }) {
  const L = linker(path);
  const tabs = SECS.map(([k, label, s]) => `<a class="of-tab${k === sec ? " on" : ""}" href="${L(`ofertas/${s}`)}" style="display:inline-flex;align-items:center;text-decoration:none">${label}<small>${counts[k]}</small></a>`).join("");
  const shown = list.filter((d) => d.section === sec && (!sub || d.sub === sub || (d.also || []).includes(sub))).sort(byDiscount);
  const empty = { fpv: "No hay ofertas FPV ahora mismo.", comercial: "Ahora mismo no hay rebajas reales de drones con cámara. En cuanto aparezca una, saldrá aquí.", juguete: "Ahora mismo no hay ofertas de drones de juguete con descuento real. En cuanto aparezca una, saldrá aquí." }[sec];
  let html = P.ofertas
    .replace('<div class="of-tabs" id="ofTabs" role="tablist"></div>', `<div class="of-tabs" id="ofTabs" role="tablist">${tabs}</div>`)
    .replace('<div class="grid" id="ofGrid"></div>', `<div class="grid" id="ofGrid">${shown.slice(0, 120).map(card).join("") || `<div class="of-empty">${empty}</div>`}</div>`)
    .replace('<p class="sample" id="ofStores"></p>', `${home ? "" : P.adBanner}<p class="sample" id="ofStores"></p>`)
    .replace(/<span id="ofUpd">[^<]*<\/span>/, `<span id="ofUpd">Actualizado hace ${agoTxt} · ${ALL.length} ofertas</span>`);
  if (!home) html = html.replace(/<h2>Todas las ofertas<\/h2>\s*<p class="lead">[\s\S]*?<\/p>/, `${crumbs(sub ? [["ofertas/" + SECS.find((s) => s[0] === sec)[2], SECS.find((s) => s[0] === sec)[1]], [null, sub]] : [[null, SECS.find((s) => s[0] === sec)[1]]], L)}<h1 class="ph1">${esc(h)}</h1><p class="lead">${esc(lead)}</p>`);
  const emb = { j: { updated: deals.updated, stores: (deals.stores || []).map((s) => ({ ok: s.ok })), deals: (deals.deals || []).filter((d) => home || d.section === sec).slice(0, 600) }, c: { updated: curated.updated, deals: (curated.deals || []).filter((d) => home || d.section === sec) } };
  html += `\n<script type="application/json" id="ofData">${json(emb)}</script>\n<script>window.OF=${json({ sec: home ? undefined : sec, sub: sub || undefined, links: linksFrom(path), counts })}</script>`;
  return html;
}

const pages = [];
// Portada
{
  const path = "";
  const L = linker(path);
  const score = (d) => (d.section === "fpv" ? 1000 : 0) + (d.score || 0) * 10 + Math.min(d.was - d.price, 150) * Math.sqrt(d.discount) / 60;
  const top = ALL.filter((d) => d.price >= 15).sort((a, b) => score(b) - score(a)).slice(0, 4);
  const doors = `<div class="doors"><div class="door"><a class="dh" href="#ofertas"><small>🛒 Radar de chollos</small><b>Compra tu material más barato</b></a><div class="dl"><a href="#ofertas">Ofertas</a><a href="${L("buscar")}">Comparador</a><a href="${L("configurador")}">Configurador</a><a href="${L("ofertas/fpv/basicos-para-pilotos")}">Básicos</a></div></div><div class="door"><a class="dh" href="${L("comunidad")}"><small>👥 Comunidad FPV</small><b>Vuela con otros pilotos</b></a><div class="dl"><a href="${L("spots")}">Spots</a><a href="${L("videos")}">Vídeos</a><a href="${L("comunidad")}">Chats</a><a href="${L("pilotos")}">Pilotos</a><a href="${L("segunda-mano")}">Segunda mano</a><a href="${L("eventos")}">Eventos</a></div></div></div>`;
  let hero = P.hero.replace("{{DOORS}}", doors).replace("{{AD_BANNER}}", P.adBanner).replace("{{BUSCAR}}", L("buscar").replace(/index\.html$/, ""))
    .replace('<div class="topdeals" id="topDeals"></div>', `<div class="topdeals" id="topDeals">${top.map(card).join("")}</div>`)
    .replace('<b id="stDeals">…</b>', `<b id="stDeals">${ALL.length}</b>`).replace('<b id="stStores">…</b>', `<b id="stStores">${STORES_OK}</b>`)
    .replace('<b id="stTop">…</b>', `<b id="stTop">${maxDisc ? "-" + maxDisc + "%" : "—"}</b>`).replace('<b id="stUpd">…</b>', `<b id="stUpd">${agoTxt}</b>`);
  const cintro = P.cintro.replace(/href="#mapa"/g, `href="${L("spots")}"`).replace(/href="#pilotos"/g, `href="${L("pilotos")}"`).replace(/href="#mercado"/g, `href="${L("segunda-mano")}"`)
    .replace(/href="#eventos"/g, `href="${L("eventos")}"`).replace(/href="#comunidad"/g, `href="${L("comunidad")}"`).replace(/href="#videos"/g, `href="${L("videos")}"`).replace(/href="#normativa"/g, `href="${L("normativa")}"`);
  const tk = ALL.filter((d) => d.price >= 15).sort((a, b) => score(b) - score(a)).slice(0, 20).map((d) => `<a href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow"><b>-${d.discount}%</b>${esc(d.title.slice(0, 48))}<i>${eur(d.price)}</i></a>`).join("");
  const ticker = tk ? `<div class="ticker" aria-label="Últimos chollos"><div class="tk">${tk}${tk}</div></div>` : "";
  // Cinta «Básicos para pilotos»: impresoras 3D, cargadores, emisoras, gafas y mochilas, con foto pequeña
  const isB = (d) => d.sub === "Básicos para pilotos" || (d.also || []).includes("Básicos para pilotos");
  const BGROUPS = [
    /impresora|printer|drucker|imprimante|stampante|neptune|kobra|centauri|ender|bambu lab|prusa|sparkx|\b(k1|k2|p1s|p2s|a1|x1c|h2d|h2s|core one|mk4s?)\b/i,
    /charger|cargador|chargeur|ladeger|caricator/i,
    /radio|emisora|transmitter|tx1[256]|pocket|boxer|zorro|tango|mambo|literadio|commando/i,
    /goggle|gafas|brille|lunettes/i,
    /backpack|mochila|rucksack|sac à dos|zaino|plecak|batoh/i,
    /\btpu\b/i,
  ];
  const bpool = ALL.filter((d) => isB(d) && d.image && d.price >= 10).sort((a, b) => score(b) - score(a));
  const bcols = BGROUPS.map((re) => bpool.filter((d) => re.test(d.title)).slice(0, 3));
  const bseen = new Set(), bitems = [];
  for (let i = 0; i < 3; i++) for (const col of bcols) { const d = col[i]; if (d && !bseen.has(d.url)) { bseen.add(d.url); bitems.push(d); } }
  // Miniatura pequeña: el CDN de Shopify la sirve ya reducida (las demás tiendas, tal cual)
  const thumb = (u) => (/cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.includes("?") ? "&" : "?") + "width=120" : u);
  const bname = (d) => {
    let x = String(d.title).split(/\s[|–-]\s|\s\(/)[0].trim();
    const brand = /\((tienda|oficial)/i.test(d.store) ? d.store.split(" (")[0] : "";
    if (brand && !x.toLowerCase().includes(brand.toLowerCase().split(" ")[0])) x = `${brand} ${x}`;
    return x.length > 40 ? x.slice(0, 38).trim() + "…" : x;
  };
  const bt = bitems.map((d) => `<a class="bt-it" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow"><img src="${esc(thumb(d.image))}" alt="" width="44" height="44" decoding="async" fetchpriority="low" referrerpolicy="no-referrer"><span class="bt-n">${esc(bname(d))}</span><span class="bt-p">${eur(d.price)}</span>${d.discount ? `<em>-${d.discount}%</em>` : ""}</a>`).join("");
  const bticker = bitems.length >= 6 ? `<div class="bticker" aria-label="Básicos para pilotos"><a class="bt-lab" href="${L("ofertas/fpv/basicos-para-pilotos")}"><b>Básicos para pilotos</b><span>Cuando empiezas necesitas ciertas cosas: aquí las tienes</span></a><div class="bt-run"><div class="bt-tk" style="animation-duration:${Math.max(30, bitems.length * 5).toFixed(0)}s">${bt}${bt}</div></div></div><script>(()=>{const t=document.querySelector(".bt-tk");if(t){const f=()=>{const v=innerWidth<700?85:105;t.style.animationDuration=(t.scrollWidth/2/v).toFixed(1)+"s"};f()}})()</script>` : "";
  const shirt = `<div class="wrap" style="margin-top:-8px">${P.shirt.replace("{{VIDEOS}}", L("videos").replace(/index\.html$/, ""))}</div>`;
  // Banner animado del tema del momento (data/tendencias.json): lleva a Noticias filtradas por ese tema
  let hotBan = "";
  {
    const tend = (await readData("tendencias.json", { temas: [] })).temas || [];
    const nws = ((await readData("noticias.json", { items: [] })).items || []);
    const t = tend[0];
    if (t) {
      const its = nws.filter((n) => n.hot === t.nombre).slice(0, 6);
      const heads = its.map((n) => `<span>${esc(n.title_es || n.title)} <em>· ${esc(n.source)}</em></span>`).join("");
      hotBan = `<div class="wrap"><div class="hotban">
  <a class="hb-cover" href="${L("noticias")}?t=${encodeURIComponent(t.nombre)}" aria-label="Noticias de ${esc(t.nombre)}"></a>
  <span class="hb-live"><i></i>EN DIRECTO</span>
  <span class="hb-txt"><b>🔥 ${esc(t.titulo || `Lo último de ${t.nombre}`)}</b><span>${esc(t.subtitulo || `Todas las novedades de ${t.nombre}, al minuto y en español.`)}</span></span>
  <span class="hb-btns"><a class="hb-cta" href="${L("noticias")}?t=${encodeURIComponent(t.nombre)}">${esc(t.boton || `Sigue ${t.nombre} →`)}</a>${t.web ? `<a class="hb-web" href="${esc(t.web)}" target="_blank" rel="noopener">Web oficial de ${esc(t.nombre)} ↗</a>` : ""}</span>
  ${heads ? `<span class="hb-tk"><span class="hb-run">${heads}${heads}</span></span>` : ""}
</div></div>`;
    }
  }
  const body = ticker + bticker + hero + hotBan + shirt + ofertasBlock({ path, sec: "fpv", list: ALL, home: true }) + cintro;
  pages.push({ path, title: "RadarFPV · Chollos de drones y material FPV en Europa, cada 4 horas", desc: `Las mejores ofertas de drones FPV, piezas, drones con cámara y drones de juguete en más de 150 tiendas. Ofertas de tiendas de la UE con IVA y sin aduanas, y comparador con tiendas de todo el mundo. ${ALL.length} ofertas activas ahora.`, body, scripts: ["ofertas", "chollos"],
    ld: [{ "@context": "https://schema.org", "@type": "WebSite", name: "RadarFPV", url: `${SITE_URL}/`, inLanguage: "es-ES", description: "Buscador de ofertas de drones y material FPV en tiendas europeas." }, { "@context": "https://schema.org", "@type": "Organization", name: "RadarFPV", url: `${SITE_URL}/`, logo: `${SITE_URL}/assets/og.png` }, itemListLd(top.length ? [...ALL].sort(byDiscount) : [], "Mejores ofertas de drones y FPV")] });
}
// Categorías y subcategorías
const subPages = [];
for (const [k, label, s, h, lead] of SECS) {
  const path = `ofertas/${s}`;
  const list = ALL.filter((d) => d.section === k).sort(byDiscount);
  pages.push({ path, title: `${h}: ${list.length} chollos con precio final · RadarFPV`, desc: lead, body: `<div style="height:8px"></div>` + ofertasBlock({ path, sec: k, list: ALL, h, lead }), scripts: ["ofertas", "chollos"], ld: [breadcrumbLd([[null, label]]), itemListLd(list, h)] });
  if (k === "fpv") {
    for (const sub of [...new Set(list.map((d) => d.sub))].filter((x) => x && x !== "Otros")) {
      const sp = `${path}/${slug(sub)}`;
      const sl = list.filter((d) => d.sub === sub || (d.also || []).includes(sub));
      const sh = `Ofertas de ${sub.toLowerCase()} FPV`;
      const slead = `${sl.length} ofertas de ${sub.toLowerCase()} para drones FPV en tiendas de España y Europa, con precio final con IVA y sin aduanas. Se actualiza cada 4 horas.`;
      subPages.push(sub);
      pages.push({ path: sp, title: `${sh} · ${sl.length} chollos · RadarFPV`, desc: slead, body: `<div style="height:8px"></div>` + ofertasBlock({ path: sp, sec: k, sub, list: ALL, h: sh, lead: slead }), scripts: ["ofertas", "chollos"], ld: [breadcrumbLd([[path, label], [null, sub]]), itemListLd(sl, sh)] });
    }
  }
}
// Secciones de la comunidad
function section(path, raw, label) {
  const L = linker(path);
  return raw.replace(/(<section class="band"[^>]*><div class="wrap">)\s*<h2>([\s\S]*?)<\/h2>/, (m, open, h) => `${open}\n  ${crumbs([[null, label]], L)}<h1 class="ph1">${h}</h1>`);
}
const COMMUNITY = [
  ["spots", "Spots", P.spots, ["vendor/leaflet/leaflet", "spots"], "Spots para volar drones FPV en España y Europa · RadarFPV", "Mapa de spots para volar FPV en España y toda Europa, compartidos y confirmados por la comunidad: bandos, campos de club, long range, costa y racing. Añade el tuyo y gana mAh."],
  ["videos", "Vídeos", P.videos.replace('<div class="vgrid" id="vidGrid"></div>', '<div class="vgrid" id="vidGrid"></div>' + P.adBanner).replace(/<div class="promo">[\s\S]*?<\/div>/, P.shirt.replace("{{VIDEOS}}", "").replace('href="?subir=1"', 'href="#" data-open="video"')), ["videos"], "Vídeos FPV de pilotos de España y Europa · RadarFPV", "Los mejores vídeos FPV de la comunidad: freestyle, cinematic, racing, long range y tiny whoop. Sube el tuyo desde YouTube o Vimeo y gana mAh."],
  ["pilotos", "Pilotos", P.pilotos.replace('<div class="grid" id="pilotGrid"></div>', '<div class="grid" id="pilotGrid"></div>' + P.ad), ["pilotos"], "Pilotos de drones FPV para contratar · RadarFPV", "Directorio gratuito de pilotos de dron FPV para inmobiliarias, eventos, deportes y publicidad en toda España. Pide presupuesto directamente al piloto."],
  ["segunda-mano", "Segunda mano", P.mercado, ["mercado"], "Drones y material FPV de segunda mano · RadarFPV", "Compra y vende drones FPV, gafas, radios, motores y baterías de segunda mano entre pilotos. Publicar anuncios es gratis."],
  ["eventos", "Eventos", P.eventos, ["eventos"], "Carreras y quedadas de drones FPV · RadarFPV", "Calendario de carreras de drones, quedadas de freestyle y cursos de FPV en España, publicados por clubes y pilotos."],
  ["comunidad", "Comunidad", P.comunidad, ["comunidad"], "Comunidad de pilotos FPV · RadarFPV", "Comparte vuelos, configuraciones y dudas con otros pilotos de drones FPV de España."],
  ["recompensas", "Recompensas", P.recompensas, ["recompensas"], "Recompensas: participa y gana visibilidad · RadarFPV", "Gana mAh añadiendo spots, avisando de ofertas y publicando eventos. Los mAh suben tu perfil de piloto y destacan tus anuncios."],
  ["anunciate", "Anúnciate", P.anunciate, [], "Publicidad para tiendas y marcas de drones · RadarFPV", "Anuncia tu tienda o marca de drones delante de pilotos que buscan comprar: banners en ofertas, tienda destacada y patrocinio de eventos."],
];
// Configurador de drones
pages.push({ path: "configurador", title: "Configurador de drones FPV: monta tu dron pieza a pieza y mira el precio · RadarFPV", desc: "Elige chasis, motores, controladora, vídeo, receptor, hélices y baterías en tiendas de la UE, mira el precio total al momento y comprueba que todo encaja.", body: section("configurador", P.configurador, "Configurador"), scripts: ["configurador"], ld: [breadcrumbLd([[null, "Configurador"]]), { "@context": "https://schema.org", "@type": "WebApplication", name: "Configurador de drones FPV de RadarFPV", applicationCategory: "UtilitiesApplication", operatingSystem: "Web", offers: { "@type": "Offer", price: "0", priceCurrency: "EUR" } }] });
// Textos legales
for (const [path, label, title, desc] of [
  ["aviso-legal", "Aviso legal", "Aviso legal · RadarFPV", "Titular de RadarFPV, condiciones de uso, enlaces de afiliado y responsabilidad."],
  ["privacidad", "Privacidad", "Política de privacidad · RadarFPV", "Qué datos trata RadarFPV, para qué, con qué proveedores y cómo ejercer tus derechos."],
  ["cookies", "Cookies", "Política de cookies · RadarFPV", "RadarFPV no usa cookies de seguimiento: qué guarda en tu navegador y por qué."],
]) pages.push({ path, title, desc, body: section(path, P[path], label), scripts: [], ld: [breadcrumbLd([[null, label]])], noindex: true });
for (const [path, label, raw, scripts, title, desc] of COMMUNITY) pages.push({ path, title, desc, body: section(path, raw, label), scripts, ld: [breadcrumbLd([[null, label]])], head: scripts.some((s) => s.includes("leaflet")) ? '<link rel="stylesheet" href="%%ASSETS%%vendor/leaflet/leaflet.css">\n' : "" });

// ---------- Noticias: titulares automáticos (data/noticias.json) + noticias propias (Supabase) ----------
const NEWS_AUTO = (await readData("noticias.json", { items: [] })).items || [];
let NEWS_OWN = [];
try {
  NEWS_OWN = await fetch("https://tazczpgmyztfzwdforah.supabase.co/rest/v1/news?select=slug,title,summary,body,image_url,tag,published_at,updated_at&order=published_at.desc&limit=300", { headers: { apikey: "sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR" }, signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : []));
} catch { NEWS_OWN = []; }
// Artículos que escribe la tarea programada de Claude (data/articulos.json): se publican como noticias de RadarFPV
{
  const auto = (await readData("articulos.json", { articulos: [] })).articulos || [];
  const have = new Set(NEWS_OWN.map((n) => n.slug));
  for (const a of auto) if (a.slug && a.title && a.body && !have.has(a.slug)) NEWS_OWN.push({ slug: a.slug, title: a.title, summary: a.summary || "", body: a.body + (a.source_url ? `\n\nFuente: ${a.source_name || "artículo original"} — ${a.source_url}` : ""), image_url: a.image_url || null, tag: a.tag || "Drones", published_at: a.published_at, updated_at: null });
  NEWS_OWN.sort((x, y) => String(y.published_at).localeCompare(String(x.published_at)));
}
const mdHtml = (t) => esc(t).split(/\n{2,}/).map((p) => `<p>${p.replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/(https:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, "<br>")}</p>`).join("");
const fdate = (d) => new Date(d).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
{
  const path = "noticias", L = linker(path);
  // Orden: lo más útil para un piloto primero (FPV y normativa, en español), sin que una sola web llene la lista
  const WAR = /\b(military|army|russia|russian|ukrain\w*|war|bomber|weapon|defen[cs]e|counter-drone|kamikaze|munition|pentagon|strike|fbi|police|ipo|stock|shares|equity|debut|jobs)\b/i;
  const score = (n) => (n.hot ? 8 : 0) + ({ FPV: 3, Normativa: /easa|\beu\b|europe|europa|españa|spain|aesa|enaire/i.test(n.title) ? 3 : 0.3, Lanzamientos: 1.5, DJI: 1.2, Drones: 0 }[n.tag] || 0) + (n.source === "Oscar Liang" ? 2.5 : 0) + (n.lang === "es" ? 2 : 0) - (WAR.test(n.title) ? 4 : 0) - (/\b(faa|federal|congress|white house|part 108)\b/i.test(n.title) ? 1.5 : 0) - (Date.now() - new Date(n.date)) / 864e5 * 0.4;
  const perDay = {};
  const MIL = /\b(military|army|russia|russian|ukrain\w*|war|bomber|weapon|kamikaze|munition|pentagon|battlefield)\b/i; // noticias bélicas fuera: es una web de hobby
  const pool = NEWS_AUTO.filter((n) => !MIL.test(n.title)).filter((n) => { const k = `${n.source}|${n.date.slice(0, 10)}`; perDay[k] = (perDay[k] || 0) + 1; return n.hot || perDay[k] <= 4; });
  const fresh = pool.filter((n) => Date.now() - new Date(n.date) < 7 * 864e5 && !WAR.test(n.title)).sort((a, b) => score(b) - score(a));
  const DEAL = /\$\d|€\d|\bamazon\b|\bdeals?\b|black friday|cyber monday|discount|coupon|% off|\bsale\b|price|cheaper|bundle/i; // ofertas de tiendas de EE. UU.: nunca destacadas
  const feat = fresh.filter((n) => !DEAL.test(n.title)).slice(0, NEWS_OWN.length ? 2 : 3); // los temas del momento (🔥) ya puntúan más y salen primero
  const rest = pool.filter((n) => !feat.includes(n));
  const tagTxt = (n) => `${n.hot ? `🔥 ${esc(n.hot)} · ` : ""}${n.video ? "▶ Vídeo · " : ""}${esc(n.tag)}`;
  const dataTag = (n) => `${esc(n.tag)}${n.hot ? ` ${esc(n.hot)}` : ""}`;
  const dayLabel = (d) => new Date(d).toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", timeZone: "Europe/Madrid" }).replace(/^./, (c) => c.toUpperCase());
  const hhmm = (d) => new Date(d).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" });
  const ownCard = (n) => `<a class="nfeat own" data-tag="RadarFPV ${esc(n.tag)}" data-slug="${esc(n.slug)}" href="${L(`noticias/${n.slug}`)}">${n.image_url ? `<img src="${esc(n.image_url)}" alt="" loading="lazy">` : ""}<div><span class="tag">RadarFPV · ${esc(n.tag)}</span><h3>${esc(n.title)}</h3>${n.summary ? `<p class="sample">${esc(n.summary)}</p>` : ""}<small>${esc(fdate(n.published_at))}</small></div></a>`;
  // Derechos de autor: no mostramos fotos de prensa ajena. Solo miniaturas de YouTube (servidas por nuestro servidor) o una tarjeta propia con la fuente.
  const ytId = (u) => (String(u || "").match(/(?:i\.ytimg\.com\/vi\/|youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([\w-]{11})/) || [])[1];
  const nImg = (n) => { const id = ytId(n.image) || ytId(n.url); return id ? `<img src="https://radarfpv-videos.siliusfpv.workers.dev/yt/${id}" alt="" loading="lazy">` : `<span class="nph"><b>${esc(n.source || "FPV")}</b></span>`; };
  const featCard = (n) => `<a class="nfeat${n.hot ? " hot" : ""}" data-tag="${dataTag(n)}" href="${esc(n.url)}" target="_blank" rel="noopener nofollow">${nImg(n)}<div><span class="tag">${tagTxt(n)}</span><h3>${esc(n.title_es || n.title)}</h3><small>${esc(n.source)}${n.lang === "en" ? (n.title_es ? " (traducido)" : " (EN)") : ""} · ${esc(fdate(n.date))}</small></div></a>`;
  let lastDay = "", rows = "";
  rest.forEach((n, k) => {
    const dl = dayLabel(n.date);
    if (dl !== lastDay) { rows += `<h3 class="nday"${k >= 25 ? " hidden" : ""}>${esc(dl)}</h3>`; lastDay = dl; }
    rows += `<a class="nrow${n.hot ? " hot" : ""}" data-tag="${dataTag(n)}" href="${esc(n.url)}" target="_blank" rel="noopener nofollow"${k >= 25 ? " hidden data-more" : ""}>${nImg(n)}<span><b>${esc(n.title_es || n.title)}</b><small><span class="tag">${tagTxt(n)}</span> ${esc(n.source)}${n.lang === "en" ? (n.title_es ? " (traducido)" : " (EN)") : ""} · ${esc(hhmm(n.date))}</small></span></a>`;
  });
  const body = `<section class="band"><div class="wrap">
  ${crumbs([[null, "Noticias"]], L)}
  <h1 class="ph1">Noticias de drones y FPV</h1>
  <p class="lead">Lo más importante del mundo de los drones, con FPV y normativa primero. Se actualiza solo varias veces al día y las noticias se guardan 30 días.</p>
  <div class="row" id="nf" style="flex-wrap:wrap;gap:8px;margin:12px 0 18px">${["Todas", ...[...new Set(NEWS_AUTO.filter((n) => n.hot).map((n) => n.hot))].map((h) => "🔥 " + h), "RadarFPV", "FPV", "Normativa", "Lanzamientos", "DJI"].map((t, i) => `<button class="chip${i ? "" : " on"}${t.startsWith("🔥") ? " hotchip" : ""}" data-nt="${esc(t.replace(/^🔥 /, ""))}">${esc(t)}</button>`).join("")}</div>
  <div id="nreader"></div>
  ${NEWS_OWN.length || feat.length ? `<h2 class="nh">Destacadas</h2><div class="nfeats" id="ngrid">${NEWS_OWN.slice(0, 3).map(ownCard).join("")}${feat.map(featCard).join("")}</div>` : '<div id="ngrid"></div>'}
  <h2 class="nh">Últimas noticias</h2>
  <div class="nlist" id="nlist">${rows || '<p class="empty">Todavía no hay titulares: se actualizan solos cada 4 horas.</p>'}</div>
  ${rest.length > 25 ? '<p style="text-align:center;margin-top:16px"><button class="btn" id="nmore">Ver más noticias</button></p>' : ""}
  <p class="sample" style="margin-top:18px">Los titulares enlazan a la web de cada fuente, que es donde se lee la noticia completa.</p>
</div></section>`;
  pages.push({ path, title: "Noticias de drones y FPV: lanzamientos, DJI y normativa · RadarFPV", desc: "Últimas noticias de drones y FPV: lanzamientos, novedades de DJI, BetaFPV y otras marcas, y cambios de normativa. Se actualiza varias veces al día.", body, scripts: ["noticias"], ld: [breadcrumbLd([[null, "Noticias"]])] });
  for (const n of NEWS_OWN) {
    const p = `noticias/${n.slug}`, L2 = linker(p);
    const b = `<section class="band"><div class="wrap narrow">
  ${crumbs([["noticias", "Noticias"], [null, n.title]], L2)}
  <article class="nart"><span class="tag">${esc(n.tag)}</span><h1 class="ph1">${esc(n.title)}</h1><p class="sample">RadarFPV · ${esc(fdate(n.published_at))}</p>${n.image_url ? `<img src="${esc(n.image_url)}" alt="${esc(n.title)}" class="nimg">` : ""}${n.summary ? `<p class="lead">${esc(n.summary)}</p>` : ""}${mdHtml(n.body)}</article>
  <p style="margin-top:24px"><a class="btn" href="${L2("noticias")}">← Todas las noticias</a></p>
</div></section>`;
    pages.push({ path: p, title: `${n.title} · RadarFPV`, desc: (n.summary || n.body).replace(/\s+/g, " ").slice(0, 155), body: b, scripts: [],
      ld: [breadcrumbLd([["noticias", "Noticias"], [null, n.title]]), { "@context": "https://schema.org", "@type": "NewsArticle", headline: n.title, datePublished: n.published_at, dateModified: n.updated_at || n.published_at, ...(n.image_url ? { image: [n.image_url] } : {}), author: { "@type": "Organization", name: "RadarFPV", url: `${SITE_URL}/` }, publisher: { "@type": "Organization", name: "RadarFPV" } }] });
  }
  console.log(`Noticias: ${NEWS_AUTO.length} titulares, ${NEWS_OWN.length} propias`);
}
// Comparador de precios
{
  const path = "buscar";
  pages.push({ path, title: "Comparador de precios FPV: encuentra la tienda más barata · RadarFPV", desc: "Busca cualquier producto FPV (motores, gafas, radios, baterías, drones…) y compara su precio en más de 30 tiendas europeas, de más barato a más caro. Precio con IVA y sin aduanas.",
    body: section(path, P.buscar.replace("{{AD_BANNER}}", P.adBanner), "Comparador"), scripts: ["buscar"], ld: [breadcrumbLd([[null, "Comparador"]]), { "@context": "https://schema.org", "@type": "WebSite", name: "RadarFPV", url: `${SITE_URL}/`, potentialAction: { "@type": "SearchAction", target: `${SITE_URL}/buscar/?q={search_term_string}`, "query-input": "required name=search_term_string" } }] });
}
// Normativa
{
  const path = "normativa";
  const fdate = (d) => { try { return new Date(d + "T12:00:00").toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" }); } catch { return d; } };
  let body = section(path, P.normativa, "Normativa")
    .replace(/<div id="nGuide">[\s\S]*?<\/div>\s*<div>/, `<div id="nGuide">${(norma.guia || []).map((g, i) => `<details${i < 2 ? " open" : ""}><summary>${esc(g.q)}</summary><p>${esc(g.a)}</p>${g.url ? `<a href="${esc(g.url)}" target="_blank" rel="noopener">Fuente oficial</a>` : ""}</details>`).join("")}</div>\n    <div>`)
    .replace('<ul class="hist" id="nHist"></ul>', `<ul class="hist" id="nHist">${(norma.historial || []).slice(0, 6).map((h) => `<li><time datetime="${esc(h.fecha)}">${esc(fdate(h.fecha))}</time><a href="${esc(h.url)}" target="_blank" rel="noopener">${esc(h.titulo)}</a></li>`).join("")}</ul>`);
  body += `\n<script type="application/json" id="nData">${json(norma)}</script>`;
  pages.push({ path, title: "Normativa de drones en España y Europa 2026, con mapa de zonas UAS · RadarFPV", desc: "La normativa de drones explicada claro: registro de operador, formación A1/A3, seguro, edad mínima, Remote ID y volar con gafas FPV. Con el mapa de zonas de ENAIRE, los mapas oficiales de cada país europeo y los últimos cambios de AESA, el BOE y EASA.",
    body, head: '<link rel="stylesheet" href="%%ASSETS%%vendor/leaflet/leaflet.css">\n', scripts: ["vendor/leaflet/leaflet", "normativa"],
    ld: [breadcrumbLd([[null, "Normativa"]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: (norma.guia || []).map((g) => ({ "@type": "Question", name: g.q, acceptedAnswer: { "@type": "Answer", text: g.a } })) }] });
}


// ---------- Mis favoritos ----------
{
  const path = "favoritos", L = linker(path);
  pages.push({ path, title: "Mis favoritos · RadarFPV", desc: "Tus ofertas, productos del comparador y anuncios de segunda mano guardados en RadarFPV.", scripts: ["favoritos"], ld: [],
    body: `<section class="band"><div class="wrap">${crumbs([[null, "Favoritos"]], L)}<h1 class="ph1">Mis favoritos</h1><p class="lead">Lo que has guardado con el ♡ en ofertas, el comparador y segunda mano. Sin cuenta se guarda en este navegador; con tu cuenta lo tienes en todos tus dispositivos.</p><div id="favBox"><p class="sample">Cargando…</p></div></div></section>` });
}

// ---------- Páginas de precio por producto (para salir en Google al buscar un modelo) ----------
async function loadCatalog() {
  try { const c = JSON.parse(await readFile(new URL("build/catalog.json", ROOT), "utf8")); return { updated: c.updated, stores: c.stores, items: c.items, local: true }; } catch {}
  try {
    const meta = await fetch(`${SITE_URL}/data/catalogo-meta.json`).then((r) => { if (!r.ok) throw 0; return r.json(); });
    const parts = await Promise.all(Array.from({ length: meta.shards }, (_, i) => fetch(`${SITE_URL}/data/catalogo-${i}.json`).then((r) => r.json())));
    return { updated: meta.updated, stores: meta.stores, items: parts.flat(), meta };
  } catch { return null; }
}
const CAT = await loadCatalog();
const PRICE_PAGES = [];
{
  const nrm = (t) => ` ${String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.]+/g, " ").trim()} `;
  const PARTE = /\b(arm|arms|brazo|brazos|replacement|repuesto|recambio|spare|ersatz|bras|case|funda|estuche|bag|bolsa|protector|guard|strap|correa|lanyard|sticker|pegatina|skin|screw|tornillo|cable|antenna strap|mount|soporte|lens|lente|film|canopy|bumper|stand|tpu|mod|upgrade kit|parts|pieza|piezas|sostituzione|ricambio)\b/;
  const PARA = /\b(for|pour|fur|fuer|para|per|voor|pro|do|na|til|for|fur|compatible|compatibles|kompatibel|compatibile|compativel|dla|pentru|za)\b/;
  const ACC = /\b(gimbal|gimbals|gimbaly|support|drapeau|flag|filter|filters|filtre|filtres|filtro|filtri|filtr|protection|protezione|schutz|presentoir|display|landing|atterrissage|sunnylife|startrc|battery|batterie|batteries|akku|bateria|baterias|batteria|batterij|charger|chargeur|ladegerat|cargador|caricatore|hub|propeller|propellers|props|helice|helices|eliche|hélices|guard|guards|skins?|stickers?|lanyard|sling|backpack|rucksack|mochila|tasche|valise|koffer|hardcase|neck|joystick|sticks?|ends|tpu|mount|holder|halter|lens|screen protector|tempered|glass|foam|insert|faceplate|antenna|antenne|antena|cover|cap|clip|strap|band|headstrap|adapter|adaptateur|adattatore|adaptador|ladeadapter|add on|module bay|supporto|tracolla|accu|care|refresh|plan|connector|connettore|conector|coassiale|coax|cavo|kabel|cooling|raffreddamento|nd|shell|upgrade|aggiornamento|replacement|mod|cocka|cocky|nahradni)\b/;
  const FRAME = /\b(frame|frames|telaio|chassis|rahmen|rama|ramka|remas|cuadro|marco|canopy|body kit|shell)\b/;
  const idx = CAT ? CAT.items.map((it) => nrm(it[0])) : [];
  const median = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
  const seen = new Set();
  for (const m of CAT ? MODELS : []) {
    const qs = m.q.map((q) => nrm(q).trim()), xs = (m.x || []).map((x) => nrm(x));
    let hits = [];
    CAT.items.forEach((it, i) => {
      const t = idx[i];
      const q = qs.find((q) => q.split(" ").every((w) => t.includes(` ${w} `)));
      if (!q || xs.some((x) => t.includes(x)) || PARTE.test(t)) return;
      if (m.p && (TOOLS_DROP.test(it[0]) || /\b(nozzle|hotend|extruder|plate|bed|belt|fan|motor|board|screen|kit|upgrade|enclosure|filament|spool)\b/.test(t) && !/\b(printer|impresora|drucker|imprimante|combo)\b/.test(t))) return;
      if ((CAT.stores[it[2]] || [])[4]) return; // páginas de precio: solo tiendas de la UE
      // accesorio "para X" (for/pour/für/pro/per/voor/do…) delante del nombre del modelo
      const pos = t.indexOf(` ${q.split(" ")[0]} `), before = t.slice(0, pos);
      if (PARA.test(before)) return;
      if (!m.self && ACC.test(t) && !/\b(combo|bnf|rtf|pnp|fly more|kit completo|bundle)\b/.test(t)) return;
      if (m.d && FRAME.test(t) && !/\b(bnf|rtf|pnp|combo)\b/.test(t)) return;
      hits.push(it);
    });
    if (hits.length < (m.min || 2)) continue;
    const med = median(hits.map((h) => h[1]));
    hits = hits.filter((h) => h[1] >= med * 0.45 && h[1] <= med * 4);
    const uniq = new Map(); for (const h of hits) { const k = `${h[2]}|${h[1]}|${h[0].toLowerCase()}`; if (!uniq.has(k)) uniq.set(k, h); }
    hits = [...uniq.values()].sort((a, b) => a[1] - b[1]);
    const shops = new Set(hits.map((h) => h[2]));
    if (hits.length < (m.min || 2)) continue;
    const sl = slug(m.n); if (seen.has(sl)) continue; seen.add(sl);
    PRICE_PAGES.push({ m, sl, hits, shops: shops.size });
  }
  const upd = CAT ? new Date(CAT.updated).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "";
  for (const { m, sl, hits, shops } of PRICE_PAGES) {
    const path = `precio/${sl}`, L = linker(path), st = CAT.stores, lo = hits[0], hi = hits[hits.length - 1];
    const others = PRICE_PAGES.filter((o) => o.sl !== sl && o.m.n.split(" ")[0] === m.n.split(" ")[0]).slice(0, 10);
    const more = others.length < 6 ? PRICE_PAGES.filter((o) => o.sl !== sl && !others.includes(o)).slice(0, 10 - others.length) : [];
    const shopTxt = shops === 1 ? "1 tienda" : `${shops} tiendas`;
    const rows = hits.slice(0, 40).map((it, n) => `<a class="srow${n === 0 ? " best" : ""}" href="${esc(it[3])}" target="_blank" rel="noopener sponsored nofollow"><span class="sp">${eur(it[1])}${it[4] ? `<small>-${esc(it[4])}%</small>` : ""}</span><span class="st"><b>${esc(it[0])}</b><span>${esc((st[it[2]] || [])[0] || "")}${(st[it[2]] || [])[1] ? " · " + esc(st[it[2]][1]) : ""}</span></span><span class="sgo">${n === 0 ? "Más barato →" : "Ver →"}</span></a>`).join("");
    const body = `<section class="band"><div class="wrap">
  ${crumbs([["precio", "Precios"], [null, m.n]], L)}
  <h1 class="ph1">${esc(m.n)}: precio más barato en Europa</h1>
  <p class="lead">Comparamos ${hits.length} ofertas del ${esc(m.n)} en ${shopTxt} europeas. Ahora mismo el precio más bajo es ${eur(lo[1])} en ${esc((st[lo[2]] || [])[0] || "")} y el más alto ${eur(hi[1])}. Todas envían desde la UE: sin aduanas ni sorpresas.</p>
  <p class="sample">Precios actualizados el ${esc(upd)}. Antes de comprar, comprueba en la tienda el precio final y los gastos de envío a tu país.</p>
  <div class="sres" style="display:grid;gap:10px;margin:18px 0">${rows}</div>
  <p><a class="btn p" href="${L("buscar")}?q=${encodeURIComponent(m.n)}">Buscar más variantes en el comparador</a></p>
  <h2 style="margin-top:28px">¿Dónde comprar el ${esc(m.n)} más barato?</h2>
  <p>Hoy la oferta más barata del ${esc(m.n)} está en ${esc((st[lo[2]] || [])[0] || "")} por ${eur(lo[1])}. RadarFPV revisa cada pocas horas el catálogo completo de más de 100 tiendas de drones y FPV de toda Europa (sin las secciones de outlet) y ordena los resultados de más barato a más caro.</p>
  ${others.concat(more).length ? `<h2 style="margin-top:28px">Otros precios que te pueden interesar</h2><div class="row" style="flex-wrap:wrap;gap:8px">${others.concat(more).map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)}</a>`).join("")}</div>` : ""}
</div></section>`;
    pages.push({
      path, title: `${m.n}: precio desde ${eur(lo[1])} en ${shopTxt} · RadarFPV`,
      desc: `Compara el precio del ${m.n} en ${shopTxt} europeas. El más barato hoy: ${eur(lo[1])} en ${(st[lo[2]] || [])[0] || ""}. Envío desde la UE, sin aduanas.`,
      body, scripts: [],
      ld: [breadcrumbLd([["precio", "Precios"], [null, m.n]]), { "@context": "https://schema.org", "@type": "Product", name: m.n, description: `Precio del ${m.n} en ${hits.length} ofertas de tiendas europeas: desde ${lo[1].toFixed(2)} € hasta ${hi[1].toFixed(2)} €, con envío desde la UE y sin aduanas.`, brand: { "@type": "Brand", name: m.n.split(" ")[0] }, offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: lo[1].toFixed(2), highPrice: hi[1].toFixed(2), offerCount: hits.length } }],
    });
  }
  if (PRICE_PAGES.length) {
    const path = "precio", L = linker(path);
    const body = `<section class="band"><div class="wrap">
  ${crumbs([[null, "Precios"]], L)}
  <h1 class="ph1">Comparar precios de drones y material FPV</h1>
  <p class="lead">Los productos FPV más buscados, con el precio más barato de cada uno en tiendas europeas. Se actualiza varias veces al día.</p>
  <div class="row" style="flex-wrap:wrap;gap:8px;margin-top:14px">${PRICE_PAGES.map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)} · desde ${eur(o.hits[0][1])}</a>`).join("")}</div>
</div></section>`;
    pages.push({ path, title: "Comparar precios de drones FPV: los más buscados · RadarFPV", desc: "Precio más barato de los drones, radios, gafas y componentes FPV más buscados en tiendas europeas, actualizado varias veces al día.", body, scripts: [], ld: [breadcrumbLd([[null, "Precios"]])] });
  }
  const bp = pages.find((p) => p.path === "buscar");
  if (bp && PRICE_PAGES.length) { const L = linker("buscar"); bp.body = bp.body.replace(/<\/div><\/section>\s*$/, `<h2 style="margin-top:30px">Comparativas de precio más buscadas</h2><div class="row" style="flex-wrap:wrap;gap:8px">${PRICE_PAGES.slice(0, 40).map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)}</a>`).join("")}<a class="chip" href="${L("precio")}">Ver todas →</a></div></div></section>`); }
  console.log(`Páginas de precio: ${PRICE_PAGES.length}`);
}

// ---------- Páginas de marca y de impresoras 3D (para salir en Google al buscar "ofertas RadioMaster", "impresora 3D barata"…) ----------
{
  const BRANDS = [
    ["impresoras-3d", "Impresoras 3D", /impresora 3d|3d printer|3d-drucker|imprimante 3d|stampante 3d|neptune|kobra|centauri|ender|bambu lab|prusa|sparkx|\b(k1 max|k1c|k2|p1s|p2s|a1 mini|x1c|h2d|h2s|core one|mk4s|q1 pro|plus4|ad5m|ad5x|sv06|sv08)\b/i, /^(Bambu|Creality|ELEGOO|Anycubic|Prusa|QIDI|Flashforge|Snapmaker|Artillery|Sovol)/, "Casi todos los pilotos acabamos con una impresora 3D para hacernos soportes de cámara, protectores, antenas y piezas en TPU. Aquí tienes las ofertas de impresoras 3D de Bambu Lab, Creality, ELEGOO, Anycubic, Prusa, QIDI, Flashforge y más, en sus tiendas oficiales con almacén en la UE."],
    ["radiomaster", "RadioMaster", /radiomaster/i, /^RadioMaster/i, "RadioMaster fabrica algunas de las emisoras más usadas en FPV, como la Pocket, la Boxer, la TX15, la TX16S o la Zorro, casi todas con ExpressLRS y EdgeTX, además de receptores y módulos."],
    ["betafpv", "BetaFPV", /betafpv/i, /^BetaFPV/i, "BetaFPV es la marca de los tiny whoops Air65 y Meteor, de los kits Aquila y Cetus para empezar y de las emisoras LiteRadio, además de baterías LAVA y receptores ELRS."],
    ["expresslrs", "ExpressLRS (ELRS)", /\b(elrs|expresslrs|express lrs)\b/i, /ELRS|ExpressLRS/i, "ExpressLRS (ELRS) es el enlace de radio de código abierto que se ha convertido en el estándar del FPV: largo alcance, latencia mínima y receptores diminutos. Aquí tienes emisoras, receptores y módulos ELRS en oferta."],
    ["tbs", "TBS (Team BlackSheep)", /\btbs\b|team blacksheep|crossfire|tracer|tango 2|mambo|chupito|mojito/i, /^TBS/i, "Team BlackSheep (TBS) está detrás de Crossfire, Tracer, las emisoras Tango 2 y Mambo, los VTX Unify y drones como el Chupito y el Mojito."],
    ["dji", "DJI FPV", /\bdji\b.*(goggles|o4|o3|avata|neo|air unit|fpv|rc motion|motion 3)|(goggles|o4|o3|avata).*\bdji\b/i, /^DJI/i, "DJI domina el vídeo digital FPV con las Goggles 3 y N3, las cámaras O4 Air Unit y O4 Pro, el Avata 2 y el Neo."],
    ["geprc", "GEPRC", /geprc/i, /^GEPRC/i, "GEPRC fabrica drones BNF muy populares como los Cinelog, los Vapor y los Mark, además de electrónica y motores."],
    ["iflight", "iFlight", /iflight/i, /^iFlight/i, "iFlight es conocida por los Nazgul, los Chimera de largo alcance, los Defender y los motores XING."],
    ["speedybee", "SpeedyBee", /speedybee/i, /^SpeedyBee/i, "SpeedyBee hace controladoras y stacks F405 muy populares, con configuración por Bluetooth desde el móvil, y drones como el Bee35 y el Mario."],
    ["walksnail", "Walksnail", /walksnail|avatar hd/i, /^Walksnail/i, "Walksnail (Avatar HD) es uno de los sistemas de vídeo digital FPV: gafas, cámaras y VTX con muy buena imagen."],
    ["hdzero", "HDZero", /hdzero/i, /^HDZero/i, "HDZero es el sistema de vídeo digital de latencia mínima favorito de las carreras: gafas, VTX y cámaras."],
    ["flywoo", "Flywoo", /flywoo/i, /^Flywoo/i, "Flywoo fabrica micro drones ligeros como los Flytimes y los Explorer de largo alcance, además de electrónica."],
    ["foxeer", "Foxeer", /foxeer/i, /^Foxeer/i, "Foxeer es una referencia en cámaras analógicas, antenas Lollipop, GPS y controladoras."],
    ["bambu-lab", "Bambu Lab", /bambu ?lab/i, /^Bambu Lab/i, "Bambu Lab fabrica algunas de las impresoras 3D más vendidas, como la A1 mini, la P1S, la P2S o la H2D, con impresión multicolor y TPU."],
    ["creality", "Creality", /creality|ender|sparkx|\bk1 max\b|\bk2\b/i, /^Creality/i, "Creality es la marca de las Ender y de las K1 y K2 de alta velocidad, unas de las impresoras 3D más populares para hacerte tus piezas FPV."],
    ["elegoo", "ELEGOO", /elegoo|neptune|centauri/i, /^ELEGOO/i, "ELEGOO fabrica las impresoras Neptune y la Centauri Carbon, con muy buena relación calidad-precio."],
    ["anycubic", "Anycubic", /anycubic|kobra/i, /^Anycubic/i, "Anycubic es la marca de las impresoras Kobra, fáciles de usar y con buen precio, y del filamento TPU que usamos para piezas FPV."],
    ["prusa", "Prusa", /prusa|core one|mk4s/i, /^Prusa/i, "Prusa Research fabrica en Chequia las Core One y MK4S, impresoras 3D muy fiables y de código abierto."],
  ];
  const made = [];
  for (const [sl, name, re, priceRe, intro] of BRANDS) {
    const path = `marcas/${sl}`, L = linker(path);
    const list = ALL.filter((d) => re.test(d.title)).sort(byDiscount);
    const prices = PRICE_PAGES.filter((o) => priceRe.test(o.m.n) || (sl === "expresslrs" && /ELRS/i.test(o.m.n)));
    if (list.length + prices.length < 2) continue;
    made.push([sl, name, list.length, prices.length]);
    const body = `<section class="band"><div class="wrap">
  ${crumbs([["marcas", "Marcas"], [null, name]], L)}
  <h1 class="ph1">Ofertas de ${esc(name)}</h1>
  <p class="lead">${esc(intro)}</p>
  <p class="sample">${list.length} ofertas de ${esc(name)} ahora mismo en tiendas de España y Europa, con precio final (IVA incluido) y sin aduanas. Revisamos los precios cada 4 horas.</p>
  ${list.length ? `<div class="grid" style="margin-top:16px">${list.slice(0, 48).map(card).join("")}</div>` : ""}
  ${prices.length ? `<h2 style="margin-top:30px">Comparar precios de ${esc(name)}</h2><div class="row" style="flex-wrap:wrap;gap:8px">${prices.map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)} · desde ${eur(o.hits[0][1])}</a>`).join("")}</div>` : ""}
  <p style="margin-top:22px"><a class="btn p" href="${L("buscar")}?q=${encodeURIComponent(name.replace(/ \\(.*\\)$/, ""))}">Buscar más ${esc(name)} en el comparador</a></p>
</div></section>`;
    pages.push({
      path, title: `${name}: ofertas y precios hoy en tiendas de la UE · RadarFPV`,
      desc: `${list.length} ofertas de ${name} con precio final y sin aduanas en tiendas de España y Europa. ${intro}`.slice(0, 300),
      body, scripts: [], ld: [breadcrumbLd([["marcas", "Marcas"], [null, name]]), itemListLd(list, `Ofertas de ${name}`)],
    });
  }
  if (made.length) {
    const path = "marcas", L = linker(path);
    pages.push({
      path, title: "Marcas de drones FPV e impresoras 3D: ofertas por marca · RadarFPV",
      desc: "Ofertas y precios de RadioMaster, BetaFPV, ExpressLRS, TBS, DJI, GEPRC, iFlight, SpeedyBee y de impresoras 3D Bambu Lab, Creality, ELEGOO, Anycubic y Prusa en tiendas de la UE.",
      body: `<section class="band"><div class="wrap">${crumbs([[null, "Marcas"]], L)}<h1 class="ph1">Ofertas por marca</h1><p class="lead">Las marcas de FPV y de impresoras 3D que más buscan los pilotos, con sus ofertas de hoy en tiendas de España y Europa.</p><div class="row" style="flex-wrap:wrap;gap:8px;margin-top:14px">${made.map(([sl, n, k]) => `<a class="chip" href="${L(`marcas/${sl}`)}">${esc(n)} · ${k} ofertas</a>`).join("")}</div></div></section>`,
      scripts: [], ld: [breadcrumbLd([[null, "Marcas"]])],
    });
  }
  console.log(`Páginas de marca: ${made.length}`);
}

// ---------- Escribir ----------
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(new URL("assets/", SRC), new URL("assets/", OUT), { recursive: true });
// Datos que la web lee en el navegador: se sirven desde radarfpv.com (sin pedir nada a GitHub ni a otros servidores)
await mkdir(new URL("data/", OUT), { recursive: true });
for (const f of ["deals.json", "curated.json", "normativa.json"]) { try { await cp(new URL(`data/${f}`, ROOT), new URL(`data/${f}`, OUT)); } catch {} }
for (const p of pages) {
  const dir = new URL(p.path ? `${p.path}/` : "", OUT);
  await mkdir(dir, { recursive: true });
  await writeFile(new URL("index.html", dir), p.noindex ? page(p).replace('content="index,follow,max-image-preview:large"', 'content="noindex,follow"') : page(p));
}
// Panel de administración (no se indexa ni sale en el menú)
{
  const html = page({ path: "admin", title: "Administración · RadarFPV", desc: "Panel de moderación de RadarFPV.", body: P.admin, scripts: ["admin"] }).replace('content="index,follow,max-image-preview:large"', 'content="noindex,nofollow"');
  await mkdir(new URL("admin/", OUT), { recursive: true });
  await writeFile(new URL("admin/index.html", OUT), html);
}
const notFound = page({ path: "404", title: "Página no encontrada · RadarFPV", desc: "Esta página no existe.", body: `<section class="band"><div class="wrap"><h1 class="ph1">Esta página no existe</h1><p class="lead">Puede que la oferta ya haya caducado. <a href="../" style="color:var(--orD)">Vuelve a las ofertas de hoy</a>.</p></div></section>` });
await writeFile(new URL("404.html", OUT), notFound.replace(/(href|src)="\.\.\//g, `$1="${SITE_URL}/`));
// Catálogo del comparador, repartido en trozos para que cargue rápido
const ENTS = {amp:"&",quot:'"',apos:"'",nbsp:" ",lt:"<",gt:">",ndash:"–",mdash:"—",hellip:"…",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",deg:"°",times:"×",euro:"€",reg:"®",trade:"™",copy:"©",aacute:"á",eacute:"é",iacute:"í",oacute:"ó",uacute:"ú",ntilde:"ñ",Aacute:"Á",Eacute:"É",Iacute:"Í",Oacute:"Ó",Uacute:"Ú",Ntilde:"Ñ",uuml:"ü",ouml:"ö",auml:"ä",Uuml:"Ü",Ouml:"Ö",Auml:"Ä",szlig:"ß",ccedil:"ç",egrave:"è",agrave:"à",ecirc:"ê",ocirc:"ô",acirc:"â",icirc:"î",ucirc:"û",euml:"ë",iuml:"ï",ograve:"ò",ugrave:"ù",igrave:"ì",Egrave:"È"};
const unent = (s) => { s = String(s ?? ""); for (let i = 0; i < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(s); i++) s = s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => ENTS[n] ?? m); return s.replace(/\s+/g, " ").trim(); };
try {
  const cat = JSON.parse(await readFile(new URL("build/catalog.json", ROOT), "utf8"));
  const SH = 4, shards = Array.from({ length: SH }, () => []);
  cat.items.forEach((it, i) => { it[0] = unent(it[0]); shards[i % SH].push(it); });
  await mkdir(new URL("data/", OUT), { recursive: true });
  await writeFile(new URL("data/catalogo-meta.json", OUT), JSON.stringify({ updated: cat.updated, stores: cat.stores, shards: SH, count: cat.items.length }));
  for (let i = 0; i < SH; i++) await writeFile(new URL(`data/catalogo-${i}.json`, OUT), JSON.stringify(shards[i]));
  console.log(`Comparador: ${cat.items.length} productos`);
} catch {
  // Publicación rápida (solo cambios de la web): se reutiliza el catálogo que ya está publicado
  try {
    if (!CAT?.meta) throw 0;
    const meta = CAT.meta, SH = meta.shards, shards = Array.from({ length: SH }, () => []);
    CAT.items.forEach((it, i) => { it[0] = unent(it[0]); shards[i % SH].push(it); });
    await mkdir(new URL("data/", OUT), { recursive: true });
    await writeFile(new URL("data/catalogo-meta.json", OUT), JSON.stringify(meta));
    for (let i = 0; i < SH; i++) await writeFile(new URL(`data/catalogo-${i}.json`, OUT), JSON.stringify(shards[i]));
    console.log(`Comparador: catálogo publicado reutilizado (${meta.count} productos)`);
  } catch { console.log("Comparador: sin catálogo en esta publicación"); }
}
const lastmod = (p) => (p.path === "normativa" ? norma.reviewed || NOW.toISOString().slice(0, 10) : p.path.startsWith("ofertas") || p.path === "" ? UPDATED.slice(0, 10) : NOW.toISOString().slice(0, 10));
await writeFile(new URL("sitemap.xml", OUT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${SITE_URL}/${p.path ? p.path + "/" : ""}</loc><lastmod>${lastmod(p)}</lastmod><changefreq>${p.path === "" || p.path.startsWith("ofertas") ? "hourly" : "weekly"}</changefreq><priority>${p.path === "" ? "1.0" : p.path.startsWith("ofertas") ? "0.9" : "0.6"}</priority></url>`).join("\n")}\n</urlset>\n`);
await writeFile(new URL("robots.txt", OUT), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /favoritos/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
// Clave de IndexNow (Bing, Yandex, Seznam…): avisamos de los cambios en cuanto se publican
await writeFile(new URL("0ddd77a62e3c76e6b475fbb2f50947f0.txt", OUT), "0ddd77a62e3c76e6b475fbb2f50947f0");
const langs = await buildLanguages({ OUT, SRC, SITE_URL, PREVIEW });
console.log(`Idiomas: ${langs.join(", ")}`);
console.log(`Web generada: ${pages.length} páginas (${subPages.length} subcategorías FPV) en ${OUT.pathname}`);
