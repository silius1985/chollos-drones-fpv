// Genera la web estática de RadarFPV en site/ a partir de web/src y data/.
// Las ofertas y la normativa se escriben ya en el HTML para que Google las lea sin ejecutar nada.
// Uso: SITE_URL=https://radarfpv.com node scraper/build-site.mjs   (PREVIEW=1 enlaza a index.html)
import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import * as __fs from "node:fs";
const require_fs = () => __fs;
import { buildLanguages } from "./i18n.mjs";
import { MODELS } from "./models.mjs";
import { FPV_BRANDS, COMMERCIAL_BRANDS, isEssential, TOOLS_DROP, isForeignScript, refineSub, isActionCam } from "./sources.mjs";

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
// la misma ficha en dos idiomas o repetida: misma tienda, mismos precios y mismo comienzo de nombre
const dupKey = (d) => `${d.store}|${d.price}|${d.was}|${d.title.toLowerCase().split(/[^\p{L}\d]+/u).slice(0, 4).join(" ")}`;
const ALL = [...(deals.deals || []), ...(curated.deals || [])]
  .filter((d) => d && d.url && !isForeignScript(d.title) && !/\b(curso|cursos|carnet de dron|examen aesa)\b/i.test(d.title) && !seen.has(d.url) && seen.add(d.url) && !seen.has(dupKey(d)) && seen.add(dupKey(d)));
// "Mínimo" solo si el precio ha bajado de verdad desde que lo seguimos (con un único precio visto no significa nada)
const DHIST = await readData("history.json", {});
for (const d of ALL) { const h = DHIST[d.id]?.prices || []; d.lowest = h.length > 1 && d.price <= Math.min(...h.map((x) => x.p)) && Math.max(...h.map((x) => x.p)) > d.price * 1.02; }
for (const d of ALL) if (d.discount < 10) d.score = (d.score || 0) - 70; // las rebajas pequeñas, detrás de los chollos de verdad
for (const d of ALL) if (isActionCam(d.title, d.price)) { d.section = "accion"; d.sub = "Cámaras de acción"; }
for (const d of ALL) if (d.section === "fpv") d.sub = refineSub(d.title, d.sub);
const UPDATED = [deals.updated, curated.updated].filter(Boolean).sort().pop() || NOW.toISOString();
const STORES_OK = (deals.stores || []).filter((s) => s.ok).length || new Set(ALL.map((d) => d.store)).size;

const SECS = [
  ["fpv", "FPV y piezas", "fpv", "Ofertas de material FPV", "Drones FPV, motores, controladoras, gafas, radios, baterías y hélices con descuento en tiendas de España y Europa. Precio final con IVA y sin aduanas, actualizado cada 4 horas."],
  ["comercial", "Drones con cámara", "drones-con-camara", "Ofertas de drones con cámara", "Rebajas reales de drones DJI, Autel, HOVERAir, Potensic y otras marcas buenas en MediaMarkt, tiendas de fotografía y tiendas de drones de España y Europa. Precio final, revisado cada 4 horas."],
  ["accion", "Cámaras de acción", "camaras-de-accion", "Ofertas de cámaras de acción", "Rebajas reales en cámaras GoPro, Insta360 y DJI Osmo Action en MediaMarkt, tiendas de fotografía y tiendas de drones de España y Europa. Precio final, revisado cada 4 horas."],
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

const SB = "https://tazczpgmyztfzwdforah.supabase.co/rest/v1/", SBH = { apikey: "sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR" };
const hasRows = async (q) => { try { const r = await fetch(`${SB}${q}&limit=1`, { headers: SBH, signal: AbortSignal.timeout(12000) }); return r.ok ? (await r.json()).length > 0 : true; } catch { return !process.env.GITHUB_ACTIONS ? false : true; } };
const EMPTY_SEC = new Set();
if (!(await hasRows("events?select=id&status=eq.publicado"))) EMPTY_SEC.add("eventos");
if (!(await hasRows("profiles?select=id&pilot_listed=eq.true"))) EMPTY_SEC.add("pilotos");
const NAV_SHOP = [["", "Ofertas"], ["buscar", "Comparador"], ["precio", "Precios"], ["configurador", "Configurador"], ["marcas", "Marcas"]];
const NAV_COM = [["segunda-mano", "Segunda mano"], ["videos", "Vídeos"], ["spots", "Spots"], ["comunidad", "Chats"], ["eventos", "Eventos"], ["pilotos", "Pilotos"], ["noticias", "Noticias"], ["normativa", "Normativa"]].filter(([p]) => !EMPTY_SEC.has(p));

const curOf = (path) => (path.startsWith("ofertas") || path === "" ? "" : path.split("/")[0]);
const isCom = (cur) => [...NAV_COM.map(([p]) => p), "eventos", "pilotos", "recompensas"].includes(cur);
function nav(path, L) {
  const cur = curOf(path);
  const a = ([p, label]) => `<a href="${L(p)}"${p === cur ? ' aria-current="page"' : ""}>${label}</a>`;
  const g = isCom(cur) ? "c" : "s";
  const tg = (k, t) => `<button type="button" class="ngb${g === k ? " on" : ""}" data-ng="${k}">${t}</button>`;
  const links = `<span class="ngs">${tg("s", "🛒 Chollos")}${tg("c", "👥 Comunidad")}</span><span class="ngl" data-g="s"${g === "s" ? "" : " hidden"}>${NAV_SHOP.map(a).join("")}</span><span class="ngl" data-g="c"${g === "c" ? "" : " hidden"}>${NAV_COM.map(a).join("")}</span>`;
  return navRaw.replace('href="#favoritos"', `href="${L("favoritos")}"`).replace('href="#top"', `href="${L("")}" aria-label="RadarFPV, inicio"`).replace(/<div class="scroll">[\s\S]*?<\/div>/, `<div class="scroll">${links}</div>`);
}
// Barra inferior del móvil (como en una app) y menú completo en dos bloques
const ICO = {
  tag: '<path d="M4 4h8l8 8-8 8-8-8z"/><circle cx="8.5" cy="8.5" r="1.3"/>', search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  quad: '<path d="M7 7l10 10M17 7L7 17"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.5-4 3-6 6.5-6s6 2 6.5 6"/><path d="M16 5a3.5 3.5 0 010 6.5M18 14.5c2 .8 3.2 2.6 3.5 5.5"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
};
const ico = (k) => `<svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICO[k]}</svg>`;
function tabbar(path, L) {
  const cur = curOf(path), com = isCom(cur);
  const t = (p, k, label, on) => `<a href="${L(p)}"${on ? ' aria-current="page"' : ""}>${ico(k)}<span>${label}</span></a>`;
  const li = ([p, label]) => `<a href="${L(p)}"${p === cur ? ' aria-current="page"' : ""}>${label}</a>`;
  return `<div class="tabbar" role="navigation" aria-label="Menú principal">${t("", "tag", "Ofertas", cur === "")}${t("buscar", "search", "Comparar", cur === "buscar" || cur === "precio")}${t("configurador", "quad", "Montar", cur === "configurador")}${t("segunda-mano", "users", "Comunidad", com)}<button type="button" id="menuBtn" aria-expanded="false" aria-controls="sheet">${ico("menu")}<span>Menú</span></button></div>
<div class="sheet" id="sheet" hidden><div class="shbox"><div class="shgrid"><div><b>🛒 Chollos</b>${NAV_SHOP.map(li).join("")}</div><div><b>👥 Comunidad</b>${NAV_COM.map(li).join("")}</div></div><div class="shrow"><span>Envío a</span><span id="shipSlot"></span></div><div class="shrow"><a href="${L("favoritos")}">♥ Mis favoritos</a><a href="${L("noticias/como-empezar-en-el-fpv")}">Empezar en el FPV</a></div><button type="button" class="btn" id="sheetX">Cerrar</button></div></div>`;
}
function footer(L) {
  const col = (t, items) => `<div><b>${t}</b>${items.map(([p, label]) => `<a href="${L(p)}">${label}</a>`).join("")}</div>`;
  const f = `<div class="fcols">${col("Comprar", [...NAV_SHOP.slice(1), ...SECS.map(([, label, sl]) => [`ofertas/${sl}`, label])])}${col("Comunidad", [...NAV_COM, ["recompensas", "Recompensas"]])}${col("RadarFPV", [["noticias/como-empezar-en-el-fpv", "Empezar en el FPV"], ["anunciate", "Anúnciate"], ["aviso-legal", "Aviso legal"], ["privacidad", "Privacidad"], ["cookies", "Cookies"]])}</div>
<p>Los mejores chollos de drones y FPV de Europa, y la comunidad de pilotos de España y Europa.</p><p>Algunos enlaces de ofertas pueden ser de afiliado · 2026 · <a href="mailto:info@radarfpv.com">info@radarfpv.com</a></p>`;
  return footerRaw.replace(/<footer class="band"><div class="wrap">[\s\S]*?<\/div><\/footer>/, `<footer class="band"><div class="wrap">${f}</div></footer>`);
}
function crumbs(trail, L) {
  return `<nav class="crumbs" aria-label="Migas de pan"><a href="${L("")}">Inicio</a>${trail.map(([p, t]) => ` › ${p == null ? esc(t) : `<a href="${L(p)}">${esc(t)}</a>`}`).join("")}</nav>`;
}
function breadcrumbLd(trail) {
  const items = [["", "Inicio"], ...trail].map(([p, t], i) => ({ "@type": "ListItem", position: i + 1, name: t, ...(p != null ? { item: `${SITE_URL}/${p ? p + "/" : ""}` } : {}) }));
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items };
}

const cdnW = (u, w) => (/cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.includes("?") ? "&" : "?") + "width=" + w : u);
const NOIMG = { "Cámaras de acción": "📷", "Baterías": "🔋", "Radios": "🎮", "Vídeo y gafas": "🥽", "Motores": "⚙️", "Hélices": "🌀", "Frames": "🧩", "Controladoras de vuelo": "🧠", "Electrónica": "🔌", "Aviones y alas": "✈️", "Básicos para pilotos": "🧰", "Drones con cámara": "📷" };
function card(d, eager) {
  return `<a class="deal" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="${esc(d.image || "")}" data-fs="${esc(d.store)}"><div class="ph${d.image ? "" : " no"}">${d.image ? `<img src="${esc(cdnW(d.image, 480))}" alt="${esc(d.title)}" loading="${eager ? "eager" : "lazy"}" decoding="async" width="300" height="225">` : `<span class="noimg">${NOIMG[d.sub] || "🚁"}</span>`}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="off">-${esc(d.discount)}%</span>${d.lowest ? '<span class="low">Mínimo</span>' : ""}${d.tag ? `<span class="hot">${{ nuevo: "Novedad", top: "Top ventas", tendencia: "Tendencia" }[d.tag]}</span>` : ""}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="pr"><b>${eur(d.price)}</b>${d.mk ? `<span class="mkv">en otras desde ${eur(d.was)}</span>` : `<s>${eur(d.was)}</s>`}</div><div class="st">${esc(d.store)} · ${esc(d.shipping)}</div></div></a>`;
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
${tabbar(path, L)}
<script src="${r}assets/common.js?v=${cssV}"></script>
<script src="${r}assets/supa.js?v=${cssV}"></script>
${scriptTags}
<script src="${r}assets/fx.js?v=${cssV}"></script>
</body>
</html>
`;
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
const median = (a) => { const b = [...a].sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
const PACK = /\b(combo|pack|fly more|bundle|bundel|motion|kit|goggles|gafas|smart controller|rc 2|rc2|rtf)\b/i;
// Lo que más se busca en Google sobre la web (Search Console): estos precios se enlazan desde la portada
const POPULAR = ["dji-neo-2", "radiomaster-pocket", "dji-goggles-3", "dji-o4-air-unit-pro", "dji-mini-5-pro", "radiomaster-tx15", "betafpv-meteor75-pro", "dji-goggles-n3", "tbs-mojito-gt", "dji-avata-2", "betafpv-air75-ii", "bambu-lab-a1-mini", "dji-mavic-4-pro", "radiomaster-boxer", "speedybee-f405-v4", "dji-mini-4k", "betafpv-pavo20-pro", "bambu-lab-x2d", "dji-neo", "dji-goggles-2", "creality-k2-pro", "walksnail-avatar-goggles-x"];
const pick = (n, f = () => true) => { const l = PRICE_PAGES.filter(f), r = (o) => { const i = POPULAR.indexOf(o.sl); return i < 0 ? 99 - Math.min(o.shops, 40) / 2 : i; }; return [...l].sort((a, b) => r(a) - r(b)).slice(0, n); };
const mini = (o, L) => `<a href="${L(`precio/${o.sl}`)}"><b>${esc(o.m.n)}</b><span>desde ${eur(o.hits[0][1])}</span><small>${o.shops === 1 ? "1 tienda" : `${o.shops} tiendas`}</small></a>`;
function pricesBlock(k, path) {
  const L = linker(path), home = k === "HOME";
  const cat = { drones: "drones", "video-y-gafas": "video", radios: "radio", motores: "piezas", "controladoras-de-vuelo": "piezas", electronica: "piezas", frames: "piezas", comercial: "drones", "basicos-para-pilotos": "impresoras" }[k];
  const l = home || k === "fpv" ? pick(12) : cat ? pick(12, (o) => o.cat === cat && (k !== "comercial" || /^DJI/.test(o.m.n))) : [];
  if (!l.length) return "";
  const inner = `<div class="tophead"><h2>Compara el precio de lo más buscado</h2><a href="${L("precio")}">Ver todos →</a></div><div class="pmini">${l.map((o) => mini(o, L)).join("")}</div>`;
  return home ? `<div class="wrap pblock">${inner}</div>` : `<div class="pblock">${inner}</div>`;
}
{
  const nrm = (t) => ` ${String(t).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.]+/g, " ").trim()} `;
  const PARTE = /\b(arm|arms|brazo|brazos|replacement|repuesto|recambio|spare|ersatz|bras|case|funda|estuche|bag|bolsa|protector|guard|strap|correa|lanyard|sticker|pegatina|skin|screw|tornillo|cable|antenna strap|mount|soporte|lens|lente|film|canopy|bumper|stand|tpu|mod|upgrade kit|parts|pieza|piezas|sostituzione|ricambio)\b/;
  const PARA = /\b(for|pour|fur|fuer|para|per|voor|pro|do|na|til|for|fur|compatible|compatibles|kompatibel|compatibile|compativel|dla|pentru|za)\b/;
  const ACC = /\b(gimbal|gimbals|gimbaly|support|drapeau|flag|filter|filters|filtre|filtres|filtro|filtri|filtr|protection|protezione|schutz|presentoir|display|landing|atterrissage|sunnylife|startrc|battery|batterie|batteries|akku|bateria|baterias|batteria|batterij|charger|chargeur|ladegerat|cargador|caricatore|hub|propeller|propellers|props|helice|helices|eliche|hélices|guard|guards|skins?|stickers?|lanyard|sling|backpack|rucksack|mochila|tasche|valise|koffer|hardcase|neck|joystick|sticks?|ends|tpu|mount|holder|halter|lens|screen protector|tempered|glass|foam|insert|faceplate|antenna|antenne|antena|cover|cap|clip|strap|band|headstrap|adapter|adaptateur|adattatore|adaptador|ladeadapter|add on|module bay|supporto|tracolla|accu|care|refresh|plan|connector|connettore|conector|coassiale|coax|cavo|kabel|cooling|raffreddamento|nd|shell|upgrade|aggiornamento|replacement|mod|cocka|cocky|nahradni)\b/;
  const NOTNEW = /\b(usato|used|occasion|gebraucht|refurbished|second hand|segunda mano|reacondicionad\w|reconditionne|uzywan\w|tweedehands)\b/;
  const PIEZA2 = /\b(dronavia|kronos|parachute|paracaidas|paracadute|fallschirm|obiektyw|engine bell|motor bell|dzwonek|gimbale|transmission module|modul transmisji|module de transmission|modulo de transmision|modulo di trasmissione|prenosovy modul|accessories|zubehor|accessoires|accesorios)\b/;
  const FRAME = /\b(frame|frames|telaio|chassis|rahmen|rama|ramka|remas|cuadro|marco|canopy|body kit|shell)\b/;
  const idx = CAT ? CAT.items.map((it) => nrm(it[0])) : [];
  const seen = new Set();
  for (const m of CAT ? MODELS : []) {
    const qs = m.q.map((q) => nrm(q).trim()), xs = (m.x || []).map((x) => nrm(x));
    let hits = [];
    CAT.items.forEach((it, i) => {
      if (isForeignScript(it[0]) || /wypozyczen|rental|alquiler|verleih/.test(idx[i]) || NOTNEW.test(idx[i]) || PIEZA2.test(idx[i])) return;
      const t = idx[i];
      const q = qs.find((q) => q.split(" ").every((w) => t.includes(` ${w} `)));
      if (!q || xs.some((x) => t.includes(x)) || PARTE.test(t)) return;
      if (m.p && (TOOLS_DROP.test(it[0]) || /\b(nozzle|hotend|extruder|plate|bed|belt|fan|motor|board|screen|kit|upgrade|enclosure|filament|spool)\b/.test(t) && !/\b(printer|impresora|drucker|imprimante|combo)\b/.test(t))) return;
      if ((CAT.stores[it[2]] || [])[4]) return; // páginas de precio: solo tiendas de la UE
      // accesorio "para X" (for/pour/für/pro/per/voor/do…) delante del nombre del modelo
      const pos = t.indexOf(` ${q.split(" ")[0]} `), before = t.slice(0, pos);
      if (PARA.test(before)) return;
      if (!m.self && ACC.test(t) && !/\b(combo|bnf|rtf|pnp|fly more|kit completo|bundle)\b/.test(t)) return;
      if (m.d && !m.p && /\b(motors?|moteurs?|motore|motoren)\b/.test(t) && !/\b(bnf|rtf|pnp|combo|kit)\b/.test(t)) return;
      if (m.d && /^ (radiocommande|controller|remote|control remoto|fernsteuerung|radiocomando|aparatura) /.test(t) && !/radiomaster|tango|jumper/i.test(m.n)) return;
      if (/\bo[34]\b|moonlight|goggles/i.test(m.n) && /\b(kamera|camera) $/.test(t)) return; // solo la cámara
      if (m.p && /\bcamera\b/.test(t) && !/\bcombo\b/.test(t)) return;
      if (m.lo && it[1] < m.lo) return; // precio imposible para el producto completo: es un repuesto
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
}
// Chollos "de mercado": el mismo modelo claramente más barato que en el resto de tiendas (aunque la tienda no anuncie rebaja).
// Prudente a propósito: 4 tiendas o más, producto suelto con producto suelto, y entre un 10 % y un 40 % menos que la siguiente.
if (CAT) {
  const urls = new Set(ALL.map((d) => d.url)); let n = 0;
  for (const { m, sl, hits } of PRICE_PAGES) {
    const solo = m.d ? hits.filter((h) => !PACK.test(h[0])) : hits, a = solo[0]; if (!a || a[1] < 20 || urls.has(a[3]) || /\b(paramotor\w*|rama|frame|rahmen|bausatz|modul\w*|kamera|camera|wtfpv|ohne|without|sin|bez)\b/i.test(a[0])) continue;
    const rest = solo.filter((h) => h[2] !== a[2]), b = rest[0], shops = new Set(solo.map((h) => h[2])).size;
    if (!b || shops < 4 || a[1] > b[1] * 0.9 || a[1] < b[1] * 0.6 || b[1] > median(solo.map((h) => h[1])) * 1.15) continue;
    const S = CAT.stores[a[2]] || [], com = /^DJI (Mini|Air|Mavic|Flip)/.test(m.n);
    ALL.push({ id: "mercado:" + sl, store: S[0], shipping: S[1], ships: S[3] || undefined, section: com ? "comercial" : "fpv", sub: com ? "Drones con cámara" : refineSub(a[0], m.p ? "Básicos para pilotos" : m.d ? "Drones" : "Otros"), title: a[0], url: a[3], image: "", price: a[1], was: b[1], discount: Math.round((1 - a[1] / b[1]) * 100), mk: 1, firstSeen: UPDATED, score: 90 + (1 - a[1] / b[1]) * 100 }); n++;
  }
  console.log(`Chollos de mercado: ${n}`);
}

// ---------- Ofertas ----------
const counts = Object.fromEntries(SECS.map(([k]) => [k, ALL.filter((d) => d.section === k).length]));
const byDiscount = (a, b) => (b.section === "fpv") - (a.section === "fpv") || (b.score || 0) - (a.score || 0) || b.discount - a.discount;
const maxDisc = ALL.length ? Math.max(...ALL.map((d) => d.discount)) : 0;
const agoTxt = (() => { const m = Math.max(1, Math.round((NOW - new Date(UPDATED)) / 6e4)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} días`; })();
const linksFrom = (path) => { const L = linker(path); return Object.fromEntries(SECS.map(([k, , s]) => [k, L(`ofertas/${s}`)])); };

const PAGE_N = 24;
const subsOf = (sec) => { const c = {}; for (const d of ALL) if (d.section === sec) for (const x of new Set([d.sub, ...(d.also || [])])) c[x] = (c[x] || 0) + 1; return Object.entries(c).filter(([x]) => x && x !== "Otros").sort((a, b) => b[1] - a[1]); };
const DEALS_V = UPDATED.replace(/\D/g, "").slice(0, 12);
function ofertasBlock({ path, sec, sub, list, h, lead, home }) {
  const L = linker(path);
  const tabs = SECS.map(([k, label, s]) => `<a class="of-tab${k === sec ? " on" : ""}" href="${L(`ofertas/${s}`)}">${label}<small>${counts[k]}</small></a>`).join("");
  const subs = sec === "fpv" ? `<a class="chip${sub ? "" : " on"}" href="${L("ofertas/fpv")}">Todo</a>` + subsOf(sec).map(([x]) => `<a class="chip${x === sub ? " on" : ""}" href="${L(`ofertas/fpv/${slug(x)}`)}">${esc(x)}</a>`).join("") : "";
  const shown = list.filter((d) => d.section === sec && (!sub || d.sub === sub || (d.also || []).includes(sub))).sort(byDiscount);
  const empty = { fpv: "No hay ofertas FPV ahora mismo.", comercial: "Ahora mismo no hay rebajas reales de drones con cámara. En cuanto aparezca una, saldrá aquí.", accion: "Ahora mismo no hay rebajas reales de cámaras de acción. En cuanto aparezca una, saldrá aquí.", juguete: "Ahora mismo no hay ofertas de drones de juguete con descuento real. En cuanto aparezca una, saldrá aquí." }[sec];
  let html = P.ofertas
    .replace('<div class="of-tabs" id="ofTabs" role="tablist"></div>', `<div class="of-tabs" id="ofTabs">${tabs}</div>`)
    .replace('<div class="of-subs" id="ofSubs"></div>', subs ? `<div class="of-subs" id="ofSubs">${subs}</div>` : "")
    .replace('<div class="grid" id="ofGrid"></div>', `<div class="grid" id="ofGrid">${shown.slice(0, PAGE_N).map((d) => card(d)).join("") || `<div class="of-empty">${empty}</div>`}</div>`)
    .replace('<button type="button" class="btn p ofmore" id="ofMore">Ver más ofertas</button>', shown.length > PAGE_N ? `<button type="button" class="btn p ofmore" id="ofMore">Ver más ofertas (${shown.length - PAGE_N})</button>` : "")
    .replace('<p class="sample" id="ofStores"></p>', home ? "" : `${P.adBanner}{{PRECIOS_${sub ? slug(sub) : sec}}}`)
    .replace(/<span id="ofUpd">[^<]*<\/span>/, `<span id="ofUpd">Actualizado hace ${agoTxt} · ${shown.length} ofertas</span>`);
  if (!home) html = html.replace(/<h2>Todas las ofertas<\/h2>\s*<p class="lead">[\s\S]*?<\/p>/, `${crumbs(sub ? [["ofertas/" + SECS.find((s) => s[0] === sec)[2], SECS.find((s) => s[0] === sec)[1]], [null, sub]] : [[null, SECS.find((s) => s[0] === sec)[1]]], L)}<h1 class="ph1">${esc(h)}</h1><p class="lead">${esc(lead)}</p>`);
  html += `\n<script>window.OF=${json({ sec, sub: sub || undefined, v: DEALS_V })}</script>`;
  return html;
}

const pages = [];
// Portada
{
  const path = "";
  const L = linker(path);
  const score = (d) => (d.section === "fpv" ? 1000 : 0) + (d.score || 0) * 10 + Math.min(d.was - d.price, 150) * Math.sqrt(d.discount) / 60;
  // Los de arriba tienen que ser chollos de verdad: 10 % o más, y como mucho 2 de la misma tienda y 2 del mismo tipo
  const top = []; { const cs = {}, cb = {}; for (const d of ALL.filter((d) => d.price >= 25 && d.discount >= 10 && d.image).sort((a, b) => score(b) - score(a))) { if ((cs[d.store] || 0) >= 2 || (cb[d.sub] || 0) >= 2) continue; cs[d.store] = (cs[d.store] || 0) + 1; cb[d.sub] = (cb[d.sub] || 0) + 1; top.push(d); if (top.length === 8) break; } }
  const doors = `<div class="doors"><div class="door"><a class="dh" href="#ofertas"><small>🛒 Radar de chollos</small><b>Compra tu material más barato</b></a><div class="dl"><a href="#ofertas">Ofertas</a><a href="${L("buscar")}">Comparador</a><a href="${L("precio")}">Precios</a><a href="${L("configurador")}">Configurador</a><a href="${L("ofertas/fpv/basicos-para-pilotos")}">Básicos</a></div></div><div class="door"><a class="dh" href="${L("comunidad")}"><small>👥 Comunidad FPV</small><b>Vuela con otros pilotos</b></a><div class="dl"><a href="${L("spots")}">Spots</a><a href="${L("videos")}">Vídeos</a><a href="${L("comunidad")}">Chats</a><a href="${L("segunda-mano")}">Segunda mano</a><a href="${L("normativa")}">Normativa</a></div></div></div>`;
  let hero = P.hero.replace("{{DOORS}}", doors).replace("{{AD_BANNER}}", P.adBanner).replace("{{BUSCAR}}", L("buscar").replace(/index\.html$/, ""))
    .replace('<div class="topdeals" id="topDeals"></div>', `<div class="topdeals" id="topDeals">${top.map((d, i) => card(d, i < 2)).join("")}</div>`)
    .replace('<b id="stDeals">…</b>', `<b id="stDeals">${ALL.length}</b>`).replace('<b id="stStores">…</b>', `<b id="stStores">${STORES_OK}</b>`)
    .replace('<b id="stUpd">…</b>', `<b id="stUpd">${agoTxt}</b>`);
  const cintro = P.cintro.replace("{{AD_BANNER}}", P.adBanner).replace(/href="#mapa"/g, `href="${L("spots")}"`).replace(/href="#pilotos"/g, `href="${L("pilotos")}"`).replace(/href="#mercado"/g, `href="${L("segunda-mano")}"`)
    .replace(/href="#eventos"/g, `href="${L("eventos")}"`).replace(/href="#comunidad"/g, `href="${L("comunidad")}"`).replace(/href="#videos"/g, `href="${L("videos")}"`).replace(/href="#normativa"/g, `href="${L("normativa")}"`);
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
      const its = nws.filter((n) => n.hot === t.nombre && NOW - new Date(n.date) < 10 * 864e5).slice(0, 6);
      const heads = its.map((n) => `<span>${esc(n.title_es || n.title)} <em>· ${esc(n.source)}</em></span>`).join("");
      if (its.length) hotBan = `<div class="wrap"><div class="hotban">
  <a class="hb-cover" href="${L("noticias")}?t=${encodeURIComponent(t.nombre)}" aria-label="Noticias de ${esc(t.nombre)}"></a>
  <span class="hb-live"><i></i>EN DIRECTO</span>
  <span class="hb-txt"><b>🔥 ${esc(t.titulo || `Lo último de ${t.nombre}`)}</b><span>${esc(t.subtitulo || `Todas las novedades de ${t.nombre}, al minuto y en español.`)}</span></span>
  <span class="hb-btns"><a class="hb-cta" href="${L("noticias")}?t=${encodeURIComponent(t.nombre)}">${esc(t.boton || `Sigue ${t.nombre} →`)}</a>${t.web ? `<a class="hb-web" href="${esc(t.web)}" target="_blank" rel="noopener">Web oficial de ${esc(t.nombre)} ↗</a>` : ""}</span>
  ${heads ? `<span class="hb-tk"><span class="hb-run">${heads}${heads}</span></span>` : ""}
</div></div>`;
    }
  }
  const body = bticker + hero + "{{PRECIOS_HOME}}" + hotBan + ofertasBlock({ path, sec: "fpv", list: ALL, home: true }) + shirt + cintro;
  pages.push({ path, title: "RadarFPV · Chollos de drones y material FPV en Europa, cada 4 horas", desc: `Las mejores ofertas de drones FPV, piezas, drones con cámara y drones de juguete en más de 100 tiendas. Ofertas de tiendas de la UE con IVA y sin aduanas, y comparador con tiendas de todo el mundo. ${ALL.length} ofertas activas ahora.`, body, scripts: ["ofertas", "chollos"],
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
  ["comunidad", "Comunidad", P.comunidad + `<section class="band"><div class="wrap"><h2>También puedes</h2><div class="row" style="flex-wrap:wrap;gap:8px"><a class="chip" href="../eventos/">Publicar un evento</a><a class="chip" href="../pilotos/">Anunciarte como piloto</a><a class="chip" href="../recompensas/">Recompensas</a></div></div></section>`, ["comunidad"], "Comunidad de pilotos FPV · RadarFPV", "Comparte vuelos, configuraciones y dudas con otros pilotos de drones FPV de España."],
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
for (const [path, label, raw, scripts, title, desc] of COMMUNITY) pages.push({ path, title, desc, noindex: EMPTY_SEC.has(path), body: section(path, raw, label), scripts, ld: [breadcrumbLd([[null, label]])], head: scripts.some((s) => s.includes("leaflet")) ? '<link rel="stylesheet" href="%%ASSETS%%vendor/leaflet/leaflet.css">\n' : "" });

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

{
  // Historial: el precio más bajo de cada día por modelo (data/precios.json). Sirve para la gráfica, para el
  // "mínimo visto" y para que una ficha no desaparezca (404 en Google) si un día se queda sin stock.
  const HIST = await readData("precios.json", {});
  const today = CAT ? String(CAT.updated).slice(0, 10) : "";
  if (CAT) for (const { m, sl, hits, shops } of PRICE_PAGES) {
    const h = (HIST[sl] ||= { n: m.n, h: [] }), last = h.h.at(-1), row = [today, hits[0][1], shops];
    if (last && last[0] === today) { if (hits[0][1] < last[1]) h.h[h.h.length - 1] = row; } else h.h.push(row);
    h.h = h.h.slice(-365);
  }
  if (CAT && process.env.GITHUB_ACTIONS) await writeFile(new URL("data/precios.json", ROOT), JSON.stringify(HIST));
  const chart = (rows) => {
    if (rows.length < 3) return "";
    const W = 380, H = 150, ps = rows.map((r) => r[1]), lo = Math.min(...ps), hi = Math.max(...ps), pad = (hi - lo) * 0.15 || hi * 0.05;
    const x = (i) => 8 + (i * (W - 16)) / (rows.length - 1), y = (v) => 14 + ((hi + pad - v) * (H - 44)) / (hi - lo + 2 * pad), dm = (d) => d.slice(8, 10) + "/" + d.slice(5, 7);
    let path = `M${x(0).toFixed(1)} ${y(ps[0]).toFixed(1)}`; for (let i = 1; i < ps.length; i++) path += `H${x(i).toFixed(1)}V${y(ps[i]).toFixed(1)}`;
    return `<svg class="pchart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${eur(lo)} – ${eur(hi)}"><path d="M8 ${y(lo).toFixed(1)}H${W - 8}" class="pcl"/><path d="${path}" class="pcp"/><circle cx="${x(ps.length - 1)}" cy="${y(ps.at(-1)).toFixed(1)}" r="4.5" class="pcd"/><text x="8" y="${H - 6}">${dm(rows[0][0])}</text><text x="${W - 8}" y="${H - 6}" text-anchor="end">${dm(rows.at(-1)[0])}</text><text x="${W - 8}" y="${(y(lo) + 16).toFixed(1)}" text-anchor="end">${eur(lo)}</text></svg>`;
  };
  const catOf = (m) => (m.p ? "impresoras" : /goggles|\bo[34]\b|vtx|unify|walksnail|avatar|hdzero|runcam|caddx|foxeer|thumb/i.test(m.n) && !/bnf/i.test(m.n) ? "video" : /radiomaster|tango|literadio|crossfire|tracer|elrs|commando|jumper/i.test(m.n) ? "radio" : m.d ? "drones" : "piezas");
  const CATN = { drones: "Drones", video: "Vídeo y gafas", radio: "Emisoras y receptores", piezas: "Motores, stacks y piezas", impresoras: "Impresoras 3D" };
  for (const o of PRICE_PAGES) o.cat = catOf(o.m);
  const upd = CAT ? new Date(CAT.updated).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "";
  const related = (sl, m, cat) => { const b = m.n.split(" ")[0]; return [...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat === cat && o.m.n.startsWith(b)), ...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat === cat && !o.m.n.startsWith(b)), ...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat !== cat && o.m.n.startsWith(b))].slice(0, 12); };
  const relHtml = (list, L) => (list.length ? `<h2 class="ph2">Otros precios que te pueden interesar</h2><div class="pmini">${list.map((o) => mini(o, L)).join("")}</div>` : "");
  for (const { m, sl, hits, shops, cat } of PRICE_PAGES) {
    const path = `precio/${sl}`, L = linker(path), st = CAT.stores, lo = hits[0], hi = hits[hits.length - 1];
    const shopTxt = shops === 1 ? "1 tienda" : `${shops} tiendas`, hist = HIST[sl]?.h || [], min = hist.length ? Math.min(...hist.map((r) => r[1])) : lo[1];
    const avg = median(hits.map((h) => h[1])), loShop = (st[lo[2]] || [])[0] || "";
    const row = (it, n) => `<a class="srow${n === 0 ? " best" : ""}" href="${esc(it[3])}" target="_blank" rel="noopener sponsored nofollow"><span class="sp">${eur(it[1])}${it[4] ? `<small>-${esc(it[4])}%</small>` : ""}</span><span class="st"><b>${esc(it[0])}</b><span>${esc((st[it[2]] || [])[0] || "")}${(st[it[2]] || [])[1] ? " · " + esc(st[it[2]][1]) : ""}</span></span><span class="sgo">${n === 0 ? "Más barato →" : "Ver →"}</span></a>`;
    // El producto suelto y los packs van por separado: así se compara lo mismo con lo mismo
    let solo = hits, packs = [];
    if (m.d && cat === "drones") { packs = hits.filter((h) => PACK.test(h[0])); solo = hits.filter((h) => !PACK.test(h[0])); if (!solo.length) { solo = hits; packs = []; } }
    const q2 = `Hoy la oferta más barata del ${m.n} está en ${loShop} por ${eur(lo[1])}. RadarFPV revisa cada pocas horas el catálogo completo de más de 100 tiendas de drones y FPV de toda Europa (sin las secciones de outlet) y ordena los resultados de más barato a más caro.`;
    const faq = [
      [`¿Cuánto cuesta el ${m.n}?`, hi[1] === lo[1] ? `El ${m.n} cuesta hoy ${eur(lo[1])}.` : `El ${m.n} cuesta hoy desde ${eur(lo[1])} hasta ${eur(hi[1])}, según la tienda y lo que incluya. El precio más habitual ronda los ${eur(avg)}.`],
      [`¿Dónde comprar el ${m.n} más barato?`, q2],
      ["¿Hay que pagar aduanas?", "No. Todas las tiendas de esta página envían desde la Unión Europea y el precio ya incluye el IVA. Solo tienes que sumar los gastos de envío."],
    ];
    const body = `<section class="band"><div class="wrap">
  ${crumbs([["precio", "Precios"], [null, m.n]], L)}
  <h1 class="ph1">${esc(m.n)}: precio más barato en Europa</h1>
  <p class="lead">Comparamos ${hits.length} ofertas del ${esc(m.n)} en ${shopTxt} europeas. Ahora mismo el precio más bajo es ${eur(lo[1])} en ${esc(loShop)} y el más alto ${eur(hi[1])}. Todas envían desde la UE: sin aduanas ni sorpresas.</p>
  <div class="pstats"><div><b>${eur(lo[1])}</b><span>Más barato hoy</span></div><div><b>${eur(avg)}</b><span>Precio habitual</span></div><div><b>${eur(min)}</b><span>Mínimo que hemos visto</span></div><div><b>${shops}</b><span>${shops === 1 ? "tienda" : "tiendas"}</span></div></div>
  <div class="sres">${solo.slice(0, 30).map(row).join("")}</div>
  ${packs.length ? `<h2 class="ph2">Packs y combos</h2><div class="sres">${packs.slice(0, 20).map((it) => row(it, 1)).join("")}</div>` : ""}
  <p class="sample">Precios actualizados el ${esc(upd)}. Antes de comprar, comprueba en la tienda el precio final y los gastos de envío a tu país.</p>
  <p><a class="btn" href="${L("buscar")}?q=${encodeURIComponent(m.n)}">Buscar más variantes en el comparador</a></p>
  ${chart(hist) ? `<h2 class="ph2">Evolución del precio</h2><p class="sample">El precio más bajo de cada día en las tiendas que seguimos.</p>${chart(hist)}` : ""}
  <div class="pfaq">${faq.map(([q, a]) => `<h2 class="ph2">${esc(q)}</h2><p>${esc(a)}</p>`).join("")}</div>
  ${relHtml(related(sl, m, cat), L)}
</div></section>`;
    pages.push({
      path, title: `${m.n}: precio más barato desde ${eur(lo[1])} (${shopTxt}) · RadarFPV`,
      desc: `Compara el precio del ${m.n} en ${shopTxt} europeas. El más barato hoy: ${eur(lo[1])} en ${loShop}. Envío desde la UE, sin aduanas.`,
      body, scripts: [],
      ld: [breadcrumbLd([["precio", "Precios"], [null, m.n]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }, { "@context": "https://schema.org", "@type": "Product", name: m.n, description: `Comparamos ${hits.length} ofertas del ${m.n} en ${shopTxt} europeas. Ahora mismo el precio más bajo es ${eur(lo[1])} en ${loShop} y el más alto ${eur(hi[1])}. Todas envían desde la UE: sin aduanas ni sorpresas.`, brand: { "@type": "Brand", name: m.n.split(" ")[0] }, offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: lo[1].toFixed(2), highPrice: hi[1].toFixed(2), offerCount: hits.length } }],
    });
  }
  // Modelos que hoy no tienen stock pero ya tenían ficha: la página sigue viva con el último precio
  const live = new Set(PRICE_PAGES.map((o) => o.sl));
  if (CAT) for (const [sl, h] of Object.entries(HIST)) {
    if (live.has(sl) || !h.h?.length) continue;
    const path = `precio/${sl}`, L = linker(path), m = MODELS.find((x) => slug(x.n) === sl) || { n: h.n };
    pages.push({ path, title: `${h.n}: precio y disponibilidad · RadarFPV`, desc: `Ahora mismo no hay stock del ${h.n} en las tiendas que seguimos. El último precio que vimos fue ${eur(h.h.at(-1)[1])}. Lo revisamos cada 4 horas.`, scripts: [], ld: [breadcrumbLd([["precio", "Precios"], [null, h.n]])],
      body: `<section class="band"><div class="wrap">${crumbs([["precio", "Precios"], [null, h.n]], L)}<h1 class="ph1">${esc(h.n)}: precio más barato en Europa</h1><p class="lead">Ahora mismo no hay stock del ${esc(h.n)} en las tiendas que seguimos. El último precio que vimos fue ${eur(h.h.at(-1)[1])}. Lo revisamos cada 4 horas.</p>${chart(h.h) ? `<h2 class="ph2">Evolución del precio</h2>${chart(h.h)}` : ""}${relHtml(related(sl, m, catOf(m)), L)}</div></section>` });
  }
  if (PRICE_PAGES.length) {
    const path = "precio", L = linker(path);
    const body = `<section class="band"><div class="wrap">
  ${crumbs([[null, "Precios"]], L)}
  <h1 class="ph1">Comparar precios de drones y material FPV</h1>
  <p class="lead">Los productos FPV más buscados, con el precio más barato de cada uno en tiendas europeas. Se actualiza varias veces al día.</p>
  ${Object.entries(CATN).map(([k, n]) => { const l = PRICE_PAGES.filter((o) => o.cat === k); return l.length ? `<h2 class="ph2">${n}</h2><div class="pmini">${l.map((o) => mini(o, L)).join("")}</div>` : ""; }).join("")}
</div></section>`;
    pages.push({ path, title: "Comparar precios de drones FPV: los más buscados · RadarFPV", desc: "Precio más barato de los drones, radios, gafas y componentes FPV más buscados en tiendas europeas, actualizado varias veces al día.", body, scripts: [], ld: [breadcrumbLd([[null, "Precios"]])] });
  }
  const bp = pages.find((p) => p.path === "buscar");
  if (bp && PRICE_PAGES.length) { const L = linker("buscar"); bp.body = bp.body.replace(/<\/div><\/section>\s*$/, `<h2 style="margin-top:30px">Comparativas de precio más buscadas</h2><div class="row" style="flex-wrap:wrap;gap:8px">${pick(24).map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)}</a>`).join("")}<a class="chip" href="${L("precio")}">Ver todas →</a></div></div></section>`); }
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
  ${list.length ? `<div class="grid" style="margin-top:16px">${list.slice(0, 48).map((d) => card(d)).join("")}</div>` : ""}
  ${prices.length ? `<h2 style="margin-top:30px">Comparar precios de ${esc(name)}</h2><div class="row" style="flex-wrap:wrap;gap:8px">${prices.map((o) => `<a class="chip" href="${L(`precio/${o.sl}`)}">${esc(o.m.n)} · desde ${eur(o.hits[0][1])}</a>`).join("")}</div>` : ""}
  <p style="margin-top:22px"><a class="btn p" href="${L("buscar")}?q=${encodeURIComponent(name.replace(/ \\(.*\\)$/, ""))}">Buscar más ${esc(name)} en el comparador</a></p>
</div></section>`;
    pages.push({
      path, title: `${name}: ofertas y precios hoy en tiendas de la UE · RadarFPV`,
      desc: `${list.length} ofertas de ${name} con precio final y sin aduanas en tiendas de España y Europa. Precios revisados cada 4 horas.`,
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
for (const f of ["normativa.json"]) { try { await cp(new URL(`data/${f}`, ROOT), new URL(`data/${f}`, OUT)); } catch {} }
{
  const S = [], sk = new Map(), K = [], kk = new Map();
  const at = (arr, map, key, val) => { if (!map.has(key)) { map.set(key, arr.length); arr.push(val); } return map.get(key); };
  const d = ALL.map((x) => [x.title, x.url, x.image || "", x.price, x.was, x.discount, at(S, sk, JSON.stringify([x.store, x.shipping, x.ships]), [x.store, x.shipping, x.ships || 0]), at(K, kk, x.section + x.sub, [x.section, x.sub]), (x.also || []).length ? 1 : 0, x.lowest ? 1 : 0, x.tag || 0, String(x.firstSeen || "").slice(0, 16), +(x.score || 0).toFixed(1), x.mk ? 1 : 0]);
  await writeFile(new URL("data/ofertas.json", OUT), JSON.stringify({ u: UPDATED, s: S, k: K, d }));
  await writeFile(new URL("data/modelos.json", OUT), JSON.stringify(PRICE_PAGES.map((o) => [o.m.n, o.sl, o.m.q, o.hits[0][1], o.shops, o.m.x || 0])));
}
for (const p of pages) p.body = p.body.replace(/\{\{PRECIOS_([\w-]+)\}\}/g, (_, k) => pricesBlock(k, p.path));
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
const lastmod = (p) => (p.path === "normativa" ? norma.reviewed || NOW.toISOString().slice(0, 10) : p.path.startsWith("ofertas") || p.path === "" ? UPDATED.slice(0, 10) : UPDATED.slice(0, 10));
await writeFile(new URL("sitemap.xml", OUT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => !p.noindex).map((p) => `<url><loc>${SITE_URL}/${p.path ? p.path + "/" : ""}</loc><lastmod>${lastmod(p)}</lastmod><changefreq>${p.path === "" || p.path.startsWith("ofertas") ? "hourly" : "weekly"}</changefreq><priority>${p.path === "" ? "1.0" : p.path.startsWith("ofertas") ? "0.9" : "0.6"}</priority></url>`).join("\n")}\n</urlset>\n`);
await writeFile(new URL("robots.txt", OUT), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /favoritos/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
// Clave de IndexNow (Bing, Yandex, Seznam…): avisamos de los cambios en cuanto se publican
await writeFile(new URL("0ddd77a62e3c76e6b475fbb2f50947f0.txt", OUT), "0ddd77a62e3c76e6b475fbb2f50947f0");
const langs = await buildLanguages({ OUT, SRC, SITE_URL, PREVIEW });
console.log(`Idiomas: ${langs.join(", ")}`);
console.log(`Web generada: ${pages.length} páginas (${subPages.length} subcategorías FPV) en ${OUT.pathname}`);
