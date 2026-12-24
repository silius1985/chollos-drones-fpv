// Genera la web estática de RadarFPV en site/ a partir de web/src y data/.
// Las ofertas y la normativa se escriben ya en el HTML para que Google las lea sin ejecutar nada.
// Uso: SITE_URL=https://radarfpv.com node scraper/build-site.mjs   (PREVIEW=1 enlaza a index.html)
import { readFile, writeFile, mkdir, cp, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import * as __fs from "node:fs";
const require_fs = () => __fs;
import { buildLanguages } from "./i18n.mjs";
import { MODELS } from "./models.mjs";
import { buildThumbs, fixImg } from "./thumbs.mjs";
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
// Fotos: fuera logos y direcciones rotas; una misma foto repetida en muchos productos es un relleno de la tienda
{ const rep = {}; for (const d of ALL) { d.image = fixImg(d.image); if (d.image) (rep[d.image] ||= new Set()).add(d.title); } for (const d of ALL) if (d.image && rep[d.image].size >= 4) d.image = ""; }
// Drones con cámara: el dron por un lado y sus repuestos y accesorios por otro (chasis, hélices, fundas… en cualquier idioma)
const CAMPART = /\b(chassis|charniere|couvercle|coque|rotule|bras|manche|capot|nappe|cable|kabel|cordon|sangle|courroie|protection|protector|schutz|gimbalschutz|landegestell|landing|support|fixation|verre|lentille|lens|moteur|motor|motors|motoren|propell?er\w*|propele\w*|helice|helices|eliche|smigla|vrtul\w*|apsaug\w*|dirzel\w*|laikikl\w*|joystick|sticks?|cover|case|bag|sac|valise|koffer|rucksack|backpack|mochila|funda|estuche|maleta|torba|walizka|plecak|taska|deklas|filter|filtre|filtr|filtro|filters|nd\d*|battery|batterie|bateria|batteria|akku|akumulator|baterija|charger|chargeur|ladegerat|cargador|ladowarka|hub|adapter|adaptateur|receiver|screw|screws|part ?\d+|sunshade|oslona|pare soleil|coque|silicone|book|livre|led|antenna|dongle|montagesatz|carte|card|sticker|strap|guard|guards|cage|remote controller|radiocommande|telecommande|controller only|fernsteuerung|care refresh|refresh|plan|wide angle|objetivo|lente|quick release|nose|front|rear|arm|gimbal arm|reparatur|repair|montura|soporte|tapa|repuesto|recambio|osma|zenmuse)\b/;
const camNorm = (t) => String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, " ").trim();
for (const d of ALL) if (d.section === "comercial") {
  const t = camNorm(d.title);
  if (/^t motor\b|\bmn\d{4}\b/.test(t)) { d.section = "fpv"; d.sub = "Motores"; continue; }
  if (d.price < 110 || (CAMPART.test(t) && !/\b(combo|fly more|bundle|incl|including|inkl|inclus|avec|with|con|met|mit|z kontrolerem|\+)\b/.test(t))) { d.sub = "Repuestos y accesorios"; d.score = (d.score || 0) - 500; d.tag = null; }
  else d.sub = "Drones";
}
// "Tendencia" solo para lo que de verdad destaca: si lo lleva todo, no dice nada
{ let n = 0; for (const d of [...ALL].sort((a, b) => (b.score || 0) - (a.score || 0))) if (d.tag === "tendencia" && ++n > 45) d.tag = null; }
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
const NAV_MORE = [["promociones", "Promociones y códigos"], ["comparativas", "Comparativas"], ["tiendas", "Tiendas que seguimos"]];
const NAV_COM = [["segunda-mano", "Segunda mano"], ["videos", "Vídeos"], ["spots", "Spots"], ["comunidad", "Chats"], ["eventos", "Eventos"], ["pilotos", "Pilotos"], ["noticias", "Noticias"], ["normativa", "Normativa"]].filter(([p]) => !EMPTY_SEC.has(p));

const curOf = (path) => (path.startsWith("ofertas") || path === "" ? "" : path.startsWith("comparativas") ? "precio" : path.split("/")[0]);
const isCom = (cur) => [...NAV_COM.map(([p]) => p), "eventos", "pilotos", "recompensas"].includes(cur);
function nav(path, L) {
  const cur = curOf(path);
  const a = ([p, label]) => `<a href="${L(p)}"${p === cur ? ' aria-current="page"' : ""}>${label}</a>`;
  const g = isCom(cur) ? "c" : "s";
  const tg = (k, t) => `<button type="button" class="ngb${g === k ? " on" : ""}" data-ng="${k}">${t}</button>`;
  const links = `<span class="ngs">${tg("s", "Chollos")}${tg("c", "Comunidad")}</span><span class="ngl" data-g="s"${g === "s" ? "" : " hidden"}>${NAV_SHOP.map(a).join("")}</span><span class="ngl" data-g="c"${g === "c" ? "" : " hidden"}>${NAV_COM.map(a).join("")}</span>`;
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
<div class="sheet" id="sheet" hidden><div class="shbox"><div class="shgrid"><div><b>Chollos</b>${[...NAV_SHOP, ...NAV_MORE].map(li).join("")}</div><div><b>Comunidad</b>${NAV_COM.map(li).join("")}</div></div><div class="shrow"><span>Envío a</span><span id="shipSlot"></span></div><div class="shrow"><a href="${L("favoritos")}">♥ Mis favoritos</a><a href="${L("noticias/como-empezar-en-el-fpv")}">Empezar en el FPV</a></div><a class="btn p instapp" href="${L("app")}" data-inst>Instalar la app</a><button type="button" class="btn" id="sheetX">Cerrar</button></div></div>`;
}
function footer(L) {
  const col = (t, items) => `<div><b>${t}</b>${items.map(([p, label]) => `<a href="${L(p)}">${label}</a>`).join("")}</div>`;
  const f = `<div class="fcols">${col("Comprar", [...NAV_SHOP.slice(1), ...NAV_MORE, ...SECS.map(([, label, sl]) => [`ofertas/${sl}`, label])])}${col("Comunidad", [...NAV_COM, ["recompensas", "Recompensas"]])}${col("RadarFPV", [["noticias/como-empezar-en-el-fpv", "Empezar en el FPV"], ["app", "App para el móvil"], ["anunciate", "Anúnciate"], ["aviso-legal", "Aviso legal"], ["privacidad", "Privacidad"], ["cookies", "Cookies"]])}</div>
<p>Los mejores chollos de drones y FPV de Europa, y la comunidad de pilotos de España y Europa.</p><p>Algunos enlaces de ofertas pueden ser de afiliado · 2026 · <a href="mailto:info@radarfpv.com">info@radarfpv.com</a></p>`;
  return footerRaw.replace(/<footer class="band"><div class="wrap">[\s\S]*?<\/div><\/footer>/, `<footer class="band"><div class="wrap">${f}</div></footer>`);
}
// Publicidad de nuestra propia app. No sale a quien ya la tiene instalada (common.js) ni en las páginas legales
const NO_APPAD = /^(app|admin|aviso-legal|privacidad|cookies|anunciate|favoritos|recompensas)$/;
const appMock = '<span class="apm" aria-hidden="true"><img src="/assets/app-movil.webp" alt="" width="390" height="800" loading="lazy" decoding="async"></span>';
function appBand(path, L) {
  if (NO_APPAD.test(path)) return "";
  return `<aside class="apwrap" data-appad aria-label="App de RadarFPV"><div class="apband">${appMock}<div class="apt"><b>Lleva RadarFPV en el móvil</b><p>Los chollos, el comparador y los precios que sigues, a un toque y a pantalla completa. Es gratis y casi no ocupa.</p><a class="btn p" href="${L("app")}" data-inst>Instalar gratis</a></div><a class="apq" href="${L("app")}"><img src="/assets/qr-app.svg" alt="Código QR para abrir la app en el móvil" width="116" height="116" loading="lazy"><span>Escanéalo con el móvil</span></a></div></aside>`;
}
const appCell = (L) => `<a class="apcell" href="${L("app")}" data-inst data-appad>${appMock}<span class="apx"><b>Los chollos, en tu móvil</b><small>Instala la app de RadarFPV y mira las rebajas de hoy de un toque.</small><i>Instalar gratis</i></span></a>`;
const appLine = (L, t) => `<a class="apline" href="${L("app")}" data-inst data-appad><img src="/assets/icon-192.png" alt="" width="38" height="38" loading="lazy"><span>${t}</span><i>Instalar la app</i></a>`;
// Tiendas que solo envían a unos pocos países: se avisa a cada idioma si no llegan al suyo
const NOSHIP = { es: ["ES", "No envía a España"], en: ["IE", "Ships to a few countries only"], fr: ["FR", "Ne livre pas en France"], de: ["DE", "Kein Versand nach Deutschland"], it: ["IT", "Non spedisce in Italia"], pt: ["PT", "Não envia para Portugal"] };
const noShip = (S) => (S[3] || []).length ? Object.entries(NOSHIP).map(([lg, [c, t]]) => (S[3].includes(c) ? "" : `<!--L:${lg}--><em>${t}</em><!--/L-->`)).join("") : "";
// ---------- Promociones que anuncian las propias tiendas (scraper/promociones.mjs) ----------
const PROMO = await readData("promociones.json", { items: [] });
PROMO.items = (PROMO.items || []).filter((x) => NOW - new Date(x.seen) < 3 * 864e5 && /^https?:/.test(x.url));
const LG6 = ["es", "en", "fr", "de", "it", "pt"], byLang = (f) => LG6.map((l) => `<!--L:${l}-->${f(l)}<!--/L-->`).join("");
const PTX = {
  es: { ev: { navidad: "Rebajas de Navidad", black: "Black Friday", cyber: "Cyber Monday", nuevo: "Rebajas de Año Nuevo" }, off: (n, u) => (u ? `hasta un ${n} % menos` : `${n} % menos`), code: (c) => `con el código ${c}`, gift: "Regalo con tu compra", pick: "Regalo a elegir con tu compra", ship: (m) => (m ? `Envío gratis desde ${m}` : "Envío gratis"), pack: "Compra varios y ahorra", buy: "Con", one: "Eliges uno", go: "Ver en la tienda →", copy: "Copiar" },
  en: { ev: { navidad: "Christmas sale", black: "Black Friday", cyber: "Cyber Monday", nuevo: "New Year sale" }, off: (n, u) => (u ? `up to ${n}% off` : `${n}% off`), code: (c) => `with code ${c}`, gift: "Free gift with your order", pick: "Pick a free gift with your order", ship: (m) => (m ? `Free shipping from ${m}` : "Free shipping"), pack: "Buy more, save more", buy: "With", one: "Pick one", go: "See it in the shop →", copy: "Copy" },
  fr: { ev: { navidad: "Promos de Noël", black: "Black Friday", cyber: "Cyber Monday", nuevo: "Promos du Nouvel An" }, off: (n, u) => (u ? `jusqu'à −${n} %` : `−${n} %`), code: (c) => `avec le code ${c}`, gift: "Cadeau pour votre achat", pick: "Cadeau au choix pour votre achat", ship: (m) => (m ? `Livraison gratuite dès ${m}` : "Livraison gratuite"), pack: "Achetez-en plusieurs, payez moins", buy: "Avec", one: "Un au choix", go: "Voir en boutique →", copy: "Copier" },
  de: { ev: { navidad: "Weihnachtsangebote", black: "Black Friday", cyber: "Cyber Monday", nuevo: "Neujahrsangebote" }, off: (n, u) => (u ? `bis zu ${n} % Rabatt` : `${n} % Rabatt`), code: (c) => `mit dem Code ${c}`, gift: "Geschenk zum Einkauf", pick: "Geschenk nach Wahl zum Einkauf", ship: (m) => (m ? `Gratisversand ab ${m}` : "Gratisversand"), pack: "Mehr kaufen, mehr sparen", buy: "Mit", one: "Eins zur Wahl", go: "Im Shop ansehen →", copy: "Kopieren" },
  it: { ev: { navidad: "Sconti di Natale", black: "Black Friday", cyber: "Cyber Monday", nuevo: "Sconti di Capodanno" }, off: (n, u) => (u ? `fino al ${n}% in meno` : `${n}% in meno`), code: (c) => `con il codice ${c}`, gift: "Regalo con l'acquisto", pick: "Regalo a scelta con l'acquisto", ship: (m) => (m ? `Spedizione gratis da ${m}` : "Spedizione gratis"), pack: "Compra di più e risparmia", buy: "Con", one: "Uno a scelta", go: "Vedi nel negozio →", copy: "Copia" },
  pt: { ev: { navidad: "Promoções de Natal", black: "Black Friday", cyber: "Cyber Monday", nuevo: "Promoções de Ano Novo" }, off: (n, u) => (u ? `até ${n}% de desconto` : `${n}% de desconto`), code: (c) => `com o código ${c}`, gift: "Oferta com a tua compra", pick: "Oferta à escolha com a tua compra", ship: (m) => (m ? `Envio grátis a partir de ${m}` : "Envio grátis"), pack: "Compra vários e poupa", buy: "Com", one: "Escolhes um", go: "Ver na loja →", copy: "Copiar" },
};
const promoTitle = (x, l) => {
  const t = PTX[l], m = x.min ? (x.cur === "$" || x.cur === "£" ? (l === "en" ? `${x.cur}${x.min}` : `${x.min} ${x.cur}`) : l === "en" && x.cur === "€" ? `€${x.min}` : `${x.min} ${x.cur}`) : "", up = (v) => v[0].toUpperCase() + v.slice(1);
  if (x.kind === "regalo") return x.gifts ? t.pick : t.gift;
  if (x.kind === "envio") return t.ship(m) + (x.code ? " " + t.code(x.code) : "");
  if (x.kind === "pack") return t.pack;
  const off = x.pct ? t.off(x.pct, x.upto) : m, base = x.kind === "codigo" && x.code ? `${off} ${t.code(x.code)}` : off;
  return x.ev && x.kind !== "codigo" ? `${t.ev[x.ev]}: ${base}` : up(base);
};
const unCaps = (t) => String(t).replace(/\p{L}{3,}/gu, (w) => (!/^(FPV|DJI|USB|LED|TBS|GPS|NEO)$/.test(w) && w.replace(/[^\p{Lu}]/gu, "").length > w.length * 0.6 ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w));
const promoCard = (x) => {
  const plain = (v) => esc(String(v || "").replace(/\p{Extended_Pictographic}|\ufe0f/gu, "").replace(/\s*>\s*/g, " ").trim());
  const say = byLang((l) => (l === "es" && x.es ? plain(x.es) : plain(x.text)));
  return `<article class="pmo k-${x.kind}"><small>${esc(x.store)}</small><h3>${byLang((l) => esc(promoTitle(x, l)))}</h3><p>«${say}»</p>${x.gifts ? `<p class="pmg"><b>${byLang((l) => PTX[l].buy)}:</b> ${x.buy.map((b) => `<a href="${esc(b[2])}" target="_blank" rel="noopener nofollow">${esc(unCaps(b[0]))}</a>`).join(", ")}</p><p class="pmg"><b>${byLang((l) => PTX[l].one)}:</b> ${esc(x.gifts.map(unCaps).join(", "))}</p>` : ""}${noShip([0, 0, 0, x.ships])}<div class="pmf">${x.code ? `<button type="button" class="pmc" data-copy="${esc(x.code)}"><code>${esc(x.code)}</code><span>${byLang((l) => PTX[l].copy)}</span></button>` : ""}<a class="pmv" href="${esc(x.url)}" target="_blank" rel="noopener nofollow">${byLang((l) => PTX[l].go)}</a></div></article>`;
};
function crumbs(trail, L) {
  return `<nav class="crumbs" aria-label="Migas de pan"><a href="${L("")}">Inicio</a>${trail.map(([p, t]) => ` › ${p == null ? esc(t) : `<a href="${L(p)}">${esc(t)}</a>`}`).join("")}</nav>`;
}
function breadcrumbLd(trail) {
  const items = [["", "Inicio"], ...trail].map(([p, t], i) => ({ "@type": "ListItem", position: i + 1, name: t, ...(p != null ? { item: `${SITE_URL}/${p ? p + "/" : ""}` } : {}) }));
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items };
}

const cdnW = (u, w) => (/cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.includes("?") ? "&" : "?") + "width=" + w : u);
const NOIMG = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/><circle cx="6" cy="6" r="3"/><circle cx="18" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/></svg>';
let T = { get: () => null, model: () => null, broken: () => false, files: [] };
const pic = (d) => { const t = T.get(d.image) || (d.msl && T.model(d.msl)); return t ? { src: t.src, w: t.w, h: t.h } : d.image && !T.broken(d.image) ? { src: cdnW(d.image, 480), w: 300, h: 225 } : null; };
function card(d, eager) {
  const im = pic(d);
  return `<a class="deal" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow" data-fk="oferta:${esc(d.url)}" data-fkind="oferta" data-ft="${esc(d.title)}" data-fp="${d.price}" data-fu="${esc(d.url)}" data-fi="${esc(im ? im.src : "")}" data-fs="${esc(d.store)}"><div class="ph${im ? "" : " no"}">${im ? `<img src="${esc(im.src)}" alt="${esc(d.title)}" ${eager ? 'loading="eager" fetchpriority="high"' : 'loading="lazy"'} decoding="async" width="${im.w}" height="${im.h}">` : `<span class="noimg">${NOIMG}</span>`}<button class="fav" type="button" aria-label="Guardar en favoritos">♡</button><span class="off">-${esc(d.discount)}%</span>${d.lowest ? '<span class="low">Mínimo</span>' : ""}${d.tag ? `<span class="hot">${{ nuevo: "Novedad", top: "Top ventas", tendencia: "Tendencia" }[d.tag]}</span>` : ""}</div><div class="bd"><h3>${esc(d.title)}</h3><div class="pr"><b>${eur(d.price)}</b>${d.mk ? `<span class="mkv">en otras desde ${eur(d.was)}</span>` : `<s>${eur(d.was)}</s>`}</div><div class="st">${esc(d.store)} · ${esc(d.shipping)}</div></div></a>`;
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
      item: { "@type": "Product", name: d.title, description: `${d.title} en ${d.store}: ${d.price.toFixed(2)} €${d.was ? ` (antes ${Number(d.was).toFixed(2)} €)` : ""}. ${d.shipping || "Envío desde la UE, sin aduanas"}.`, ...(pic(d) ? { image: pic(d).src.startsWith("/") ? SITE_URL + pic(d).src : pic(d).src } : {}), ...(ldBrand(d.title) ? { brand: { "@type": "Brand", name: ldBrand(d.title) } } : {}), offers: { "@type": "AggregateOffer", lowPrice: d.price.toFixed(2), highPrice: d.price.toFixed(2), offerCount: 1, priceCurrency: "EUR", url: d.url, availability: "https://schema.org/InStock" } },
    })),
  };
}

function page({ path, title, desc, body, scripts = [], ld = [], head = "", og = "" }) {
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
<link rel="icon" type="image/png" sizes="192x192" href="/assets/icon-192.png"><link rel="icon" type="image/svg+xml" href="/assets/logo-mark.svg">
<meta property="og:type" content="website"><meta property="og:site_name" content="RadarFPV"><meta property="og:locale" content="es_ES">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${canon}">
${og ? `<meta property="og:image" content="${SITE_URL}${og}">` : `<meta property="og:image" content="${SITE_URL}/assets/og.png"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">`}
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/assets/fonts/inter-latin-400-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/assets/fonts/chakra-petch-latin-700-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="manifest" href="/app.webmanifest"><script>addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.RFI=e})</script><link rel="apple-touch-icon" href="/assets/icon-192.png">
<link rel="stylesheet" href="/assets/style.css?v=${cssV}">
${head}${ld.map((o) => `<script type="application/ld+json">${json(o)}</script>`).join("\n")}
</head>
<body>
${nav(path, L)}
<main>
${body}
${appBand(path, L)}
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
const POPULAR = ["dji-neo-2", "dji-lito-x1", "dji-lito-1", "radiomaster-pocket", "dji-goggles-3", "dji-o4-air-unit-pro", "dji-mini-5-pro", "radiomaster-tx15", "betafpv-meteor75-pro", "dji-goggles-n3", "tbs-mojito-gt", "dji-avata-2", "betafpv-air75-ii", "bambu-lab-a1-mini", "dji-mavic-4-pro", "radiomaster-boxer", "speedybee-f405-v4", "dji-mini-4k", "betafpv-pavo20-pro", "bambu-lab-x2d", "dji-neo", "dji-goggles-2", "creality-k2-pro", "walksnail-avatar-goggles-x"];
const pick = (n, f = () => true) => { const l = PRICE_PAGES.filter(f), r = (o) => { const i = POPULAR.indexOf(o.sl); return i < 0 ? 99 - Math.min(o.shops, 40) / 2 : i; }; return [...l].sort((a, b) => r(a) - r(b)).slice(0, n); };
const mini = (o, L) => { const t = T.model(o.sl); return `<a href="${L(`precio/${o.sl}`)}"${t ? ' class="im"' : ""}>${t ? `<img src="${t.sm}" alt="" width="66" height="50" loading="lazy" decoding="async">` : ""}<b>${esc(o.m.n)}</b><span><i>desde</i> ${eur(o.lo[1])}</span><small>${o.shops === 1 ? "1 tienda" : `${o.shops} tiendas`}</small></a>`; };
function pricesBlock(k, path) {
  const L = linker(path), home = k === "HOME";
  const cat = { drones: "drones", "video-y-gafas": "video", radios: "radio", motores: "piezas", "controladoras-de-vuelo": "piezas", electronica: "piezas", frames: "piezas", comercial: "camdrones", accion: "camaras", "basicos-para-pilotos": "impresoras" }[k];
  const l = home ? pick(12, (o) => o.shops > 1) : k === "fpv" ? pick(12, (o) => o.shops > 1 && ["drones", "video", "radio"].includes(o.cat) && !/^DJI (Mini|Lito|Mavic|Air|Flip)/.test(o.m.n)) : cat ? pick(12, (o) => o.cat === cat) : [];
  if (!l.length) return "";
  const inner = `<div class="tophead"><h2>Compara el precio de lo más buscado</h2><a href="${L("precio")}">Ver todos →</a></div><div class="pmini">${l.map((o) => mini(o, L)).join("")}</div>`;
  return home ? `<div class="wrap pblock">${inner}</div>` : `<div class="pblock">${inner}</div>`;
}
{
  const nrm = (t) => ` ${String(t).toLowerCase().replace(/ł/g, "l").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9.]+/g, " ").trim()} `;
  const PARTE = /\b(arm|arms|brazo|brazos|replacement|repuesto|recambio|spare|ersatz|bras|case|funda|estuche|bag|bolsa|protector|guard|strap|correa|lanyard|sticker|pegatina|skin|screw|tornillo|cable|antenna strap|mount|soporte|lens|lente|film|canopy|bumper|stand|tpu|mod|upgrade kit|parts|pieza|piezas|sostituzione|ricambio)\b/;
  const PARA = /\b(for|pour|fur|fuer|para|per|voor|pro|do|na|til|for|fur|compatible|compatibles|kompatibel|compatibile|compativel|dla|pentru|za)\b/;
  const ACC = /\b(gimbal|gimbals|gimbaly|support|drapeau|flag|filter|filters|filtre|filtres|filtro|filtri|filtr|protection|protezione|schutz|presentoir|display|landing|atterrissage|sunnylife|startrc|battery|batterie|batteries|akku|bateria|baterias|batteria|batterij|charger|chargeur|ladegerat|cargador|caricatore|hub|propeller|propellers|props|helice|helices|eliche|hélices|guard|guards|skins?|stickers?|lanyard|sling|backpack|rucksack|mochila|tasche|valise|koffer|hardcase|neck|joystick|sticks?|ends|tpu|mount|holder|halter|lens|screen protector|tempered|glass|foam|insert|faceplate|antenna|antenne|antena|cover|cap|clip|strap|band|headstrap|adapter|adaptateur|adattatore|adaptador|ladeadapter|add on|module bay|supporto|tracolla|accu|care|refresh|plan|connector|connettore|conector|coassiale|coax|cavo|kabel|cooling|raffreddamento|nd|shell|upgrade|aggiornamento|replacement|mod|cocka|cocky|nahradni)\b/;
  const NOTNEW = /\b(bazar|b ware|bware|vorfuhr\w*|aussteller|ausstellungsstuck|ekspozicin\w*|demo unit|open box|usato|used|occasion|gebraucht|refurbished|second hand|segunda mano|reacondicionad\w|reconditionne|uzywan\w|tweedehands)\b/;
  const PIEZA2 = /\b(modul kamery|kamera modul|kameramodul|camera module|paramotor\w*|modification|fixation|tactique|motherboard|proximity probe|netzkabel|headband|kopfband|dronavia|kronos|parachute|paracaidas|paracadute|fallschirm|obiektyw|engine bell|motor bell|dzwonek|gimbale|transmission module|modul transmisji|module de transmission|modulo de transmision|modulo di trasmissione|prenosovy modul|accessories|zubehor|accessoires|accesorios)\b/;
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
    if (m.c) { hits = hits.filter((h) => isActionCam(h[0], h[1])); if (hits.length < 2) continue; }
    // Producto suelto y packs, por separado: así se compara lo mismo con lo mismo. Un "suelto" que cuesta mucho más que el resto es un pack mal titulado
    const base = (h) => (m.c || /antigravity/i.test(m.n)) && /\bstandard\b/i.test(h[0]) && !/\b(moto|combo|creator)\b/i.test(h[0]);
    const isPack = (h) => !base(h) && ((m.c ? /\b(pack|bundle|creator|combo|kit|adventure|essential\w*|esencial|moto\w*|dual|xplorer|explorer|2 bater\w*|starter)\b/i : PACK).test(h[0]) || (m.d && /\bdji\b/i.test(m.n) && /\brc ?-?2\b|\brc ?331\b/i.test(h[0])));
    let solo = hits, packs = [];
    if (m.d || m.c) { packs = hits.filter(isPack); solo = hits.filter((h) => !isPack(h)); if (solo.length >= 3) { const md = median(solo.map((h) => h[1])), far = solo.filter((h) => h[1] > md * 1.45); if (far.length && far.length < solo.length / 2) { packs = [...packs, ...far].sort((a, b) => a[1] - b[1]); solo = solo.filter((h) => !far.includes(h)); } } if (!solo.length) { solo = packs; packs = []; } }
    PRICE_PAGES.push({ m, sl, hits, solo, packs, lo: solo[0], shops: new Set(hits.map((h) => h[2])).size });
  }
}
// Chollos "de mercado": el mismo modelo claramente más barato que en el resto de tiendas (aunque la tienda no anuncie rebaja).
// Prudente a propósito: 4 tiendas o más, producto suelto con producto suelto, y entre un 10 % y un 40 % menos que la siguiente.
if (CAT) {
  const urls = new Set(ALL.map((d) => d.url)); let n = 0;
  for (const { m, sl, solo } of PRICE_PAGES) {
    const a = solo[0]; if (!a || a[1] < 20 || urls.has(a[3]) || /\b(paramotor\w*|rama|frame|rahmen|bausatz|modul\w*|kamera|camera|wtfpv|ohne|without|sin|bez)\b/i.test(a[0].replace(/ł/g, "l"))) continue;
    const rest = solo.filter((h) => h[2] !== a[2]), b = rest[0], shops = new Set(solo.map((h) => h[2])).size;
    if (!b || shops < 4 || a[1] > b[1] * 0.9 || a[1] < b[1] * 0.6 || b[1] > median(solo.map((h) => h[1])) * 1.15) continue;
    const S = CAT.stores[a[2]] || [], com = /^(DJI (Mini|Air|Mavic|Flip|Lito)|Antigravity|HOVERAir|Potensic)/.test(m.n), cam = !!m.c;
    ALL.push({ id: "mercado:" + sl, store: S[0], shipping: S[1], ships: S[3] || undefined, section: cam ? "accion" : com ? "comercial" : "fpv", sub: cam ? "Cámaras de acción" : com ? "Drones" : refineSub(a[0], m.p ? "Básicos para pilotos" : m.d ? "Drones" : "Otros"), title: a[0], url: a[3], image: "", msl: sl, price: a[1], was: b[1], discount: Math.round((1 - a[1] / b[1]) * 100), mk: 1, firstSeen: UPDATED, score: 90 + (1 - a[1] / b[1]) * 100 }); n++;
  }
  console.log(`Chollos de mercado: ${n}`);
}
let catOf = () => "";
// ---------- Miniaturas (fotos ligeras servidas desde aquí) ----------
{
  let imgs = {}; try { imgs = JSON.parse(await readFile(new URL("build/catimg.json", ROOT), "utf8")); } catch {}
  for (const d of ALL) if (d.image) imgs[d.url] ||= d.image;
  const cand = (o) => { const u = []; for (const h of [...o.solo, ...o.packs]) { const i = fixImg(imgs[h[3]]); if (i && !u.includes(i)) u.push(i); } const pr = (x) => (/cdn\.shopify|webshopapp|myshoptet/.test(x) ? 0 : /watermark|dronexpert|nobshop/.test(x) ? 2 : 1); return u.sort((a, b) => pr(a) - pr(b)); };
  try { T = await buildThumbs({ urls: [...new Set(ALL.map((d) => d.image).filter(Boolean))], models: PRICE_PAGES.map((o) => ({ sl: o.sl, cands: cand(o) })), budget: process.env.THUMBS ? +process.env.THUMBS * 6e4 : 0 }); } catch (e) { console.log("Miniaturas:", e.message); }
}

// ---------- Ofertas ----------
const counts = Object.fromEntries(SECS.map(([k]) => [k, ALL.filter((d) => d.section === k).length]));
const byDiscount = (a, b) => (b.section === "fpv") - (a.section === "fpv") || (b.score || 0) - (a.score || 0) || b.discount - a.discount;
const maxDisc = ALL.length ? Math.max(...ALL.map((d) => d.discount)) : 0;
const agoTxt = (() => { const m = Math.max(1, Math.round((NOW - new Date(UPDATED)) / 6e4)); return m < 60 ? `${m} min` : m < 1440 ? `${Math.round(m / 60)} h` : `${Math.round(m / 1440)} días`; })();
const linksFrom = (path) => { const L = linker(path); return Object.fromEntries(SECS.map(([k, , s]) => [k, L(`ofertas/${s}`)])); };

const PAGE_N = 24;
// En cada visita salen ofertas distintas: la página lleva de reserva las siguientes mejores y este script elige antes de pintar.
// Las mejores tienen más posibilidades y las ya vistas en esta sesión van detrás. Sin JavaScript (y en Google) se ven las primeras de siempre.
const POOL_N = 72;
// Lo primero que se ve es para España: fuera las tiendas que no envían aquí (con otro país elegido, la página rehace la lista)
const aES = (d) => !d.ships || !d.ships.length || d.ships.includes("ES");
const ROTA = `<script>(()=>{const g=document.getElementById("ofGrid"),t=document.getElementById("ofMas"),c=[...g.querySelectorAll(".deal")],n=c.length,k="rf_vis"+location.pathname;if(n<3)return;if(t)c.push(...t.content.querySelectorAll(".deal"));let v=[];try{v=JSON.parse(sessionStorage.getItem(k))||[]}catch{}const x=c.map((e,i)=>[e,Math.random()**(1+i/25)-(v.includes(e.dataset.fu)?1:0)]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(a=>a[0]),a=g.querySelector(".apcell"),u=x.map(e=>e.dataset.fu);g.replaceChildren(...x);if(a&&n>6)x[6].after(a);v=v.concat(u);if(c.filter(e=>!v.includes(e.dataset.fu)).length<n/2)v=u;try{sessionStorage.setItem(k,JSON.stringify(v))}catch{}})()</script>`;
const subsOf = (sec) => { const c = {}; for (const d of ALL) if (d.section === sec) for (const x of new Set([d.sub, ...(d.also || [])])) c[x] = (c[x] || 0) + 1; return Object.entries(c).filter(([x]) => x && x !== "Otros").sort((a, b) => b[1] - a[1]); };
const DEALS_V = UPDATED.replace(/\D/g, "").slice(0, 12);
function ofertasBlock({ path, sec, sub, list, h, lead, home, skip, aparte = 0 }) {
  const L = linker(path);
  const tabs = SECS.map(([k, label, s]) => `<a class="of-tab${k === sec ? " on" : ""}" href="${L(`ofertas/${s}`)}">${label}<small>${counts[k]}</small></a>`).join("") + (PROMO.items.length ? `<a class="of-tab" href="${L("promociones")}">Promociones<small>${PROMO.items.length}</small></a>` : "");
  const sb = `ofertas/${SECS.find((x) => x[0] === sec)[2]}`, subs = subsOf(sec).length > 1 ? `<a class="chip${sub ? "" : " on"}" href="${L(sb)}">Todo</a>` + subsOf(sec).map(([x]) => `<a class="chip${x === sub ? " on" : ""}" href="${L(`${sb}/${slug(x)}`)}">${esc(x)}</a>`).join("") : "";
  const shown = list.filter((d) => d.section === sec && (!sub || d.sub === sub || (d.also || []).includes(sub)) && !(skip && skip.has(d.url)) && aES(d)).sort(byDiscount);
  const empty = { fpv: "No hay ofertas FPV ahora mismo.", comercial: "Ahora mismo no hay rebajas reales de drones con cámara. En cuanto aparezca una, saldrá aquí.", accion: "Ahora mismo no hay rebajas reales de cámaras de acción. En cuanto aparezca una, saldrá aquí.", juguete: "Ahora mismo no hay ofertas de drones de juguete con descuento real. En cuanto aparezca una, saldrá aquí." }[sec];
  let html = P.ofertas
    .replace('<div class="of-tabs" id="ofTabs" role="tablist"></div>', `<div class="of-tabs" id="ofTabs">${tabs}</div>`)
    .replace('<div class="of-subs" id="ofSubs"></div>', subs ? `<div class="of-subs" id="ofSubs">${subs}</div>` : "")
    .replace('<div class="grid" id="ofGrid"></div>', `<div class="grid" id="ofGrid">${shown.length > 7 ? shown.slice(0, PAGE_N - 1).map((d, i) => card(d) + (i === 6 ? appCell(L) : "")).join("") : shown.map((d) => card(d)).join("") || `<div class="of-empty">${empty}</div>`}</div>${shown.length > PAGE_N - 1 ? `<template id="ofMas">${shown.slice(PAGE_N - 1, POOL_N).map((d) => card(d)).join("")}</template>` : ""}${shown.length ? ROTA : ""}`)
    .replace('<button type="button" class="btn p ofmore" id="ofMore">Ver más ofertas</button>', shown.length > PAGE_N - 1 ? `<button type="button" class="btn p ofmore" id="ofMore">Ver más ofertas (${shown.length + aparte - PAGE_N + 1})</button>` : "")
    .replace('<p class="sample" id="ofStores"></p>', home ? "" : `${P.adBanner}{{PRECIOS_${sub ? slug(sub) : sec}}}`)
    .replace(/<span id="ofUpd">[^<]*<\/span>/, `<span id="ofUpd">Actualizado hace ${agoTxt} · ${shown.length} ofertas</span>`);
  if (!home) html = html.replace(/<h2>Todas las ofertas<\/h2>\s*<p class="lead">[\s\S]*?<\/p>/, `${crumbs(sub ? [["ofertas/" + SECS.find((s) => s[0] === sec)[2], SECS.find((s) => s[0] === sec)[1]], [null, sub]] : [[null, SECS.find((s) => s[0] === sec)[1]]], L)}<h1 class="ph1">${esc(h)}</h1><p class="lead">${esc(lead)}</p>`);
  html += `\n<script>window.OF=${json({ sec, sub: sub || undefined, v: DEALS_V, home: home ? 1 : undefined })}</script>`;
  return html;
}

const pages = [];
// Portada
{
  const path = "";
  const L = linker(path);
  const score = (d) => (d.section === "fpv" ? 1000 : 0) + (d.score || 0) * 10 + Math.min(d.was - d.price, 150) * Math.sqrt(d.discount) / 60;
  // Los de arriba tienen que ser chollos de verdad: 10 % o más, y como mucho 2 de la misma tienda y 2 del mismo tipo
  // Cinco grupos distintos con las mismas reglas: en cada visita sale uno
  const good = ALL.filter((d) => d.price >= 25 && d.discount >= 10 && !d.mk && pic(d) && aES(d)).sort((a, b) => (b.score || 0) + Math.min(b.was - b.price, 200) / 4 - (a.score || 0) - Math.min(a.was - a.price, 200) / 4);
  const used = new Set(), tops = [];
  for (let g = 0; g < 5; g++) {
    const top = [], cs = {}, seen = new Set();
    const words = (t) => camNorm(t).split(" ").slice(0, 3).join(" ");
    const ok = (d, f) => !top.includes(d) && f(d) && (cs[d.store] || 0) < 2 && !seen.has(words(d.title));
    // primero lo que no haya salido en otro grupo; si no queda nada de ese tipo, se repite
    const take = (f, n) => { while (n-- > 0) { const d = good.find((d) => !used.has(d.url) && ok(d, f)) || [...good].reverse().find((d) => used.has(d.url) && ok(d, f)); if (!d) return; cs[d.store] = (cs[d.store] || 0) + 1; seen.add(words(d.title)); used.add(d.url); top.push(d); } };
    const F = (sub, min) => (d) => d.section === "fpv" && d.sub === sub && d.price >= min;
    take(F("Drones", 70), 1); take((d) => d.section === "comercial" && d.sub === "Drones" && d.price >= 150, 1); take(F("Vídeo y gafas", 60), 1); take(F("Radios", 39), 1);
    take((d) => d.section === "accion", 1); take(F("Drones", 70), 1); take((d) => d.section === "comercial" && d.sub === "Drones" && d.price >= 150, 1); take(F("Baterías", 25), 1);
    take(() => true, 8 - top.length);
    if (top.length) tops.push(top);
  }
  const top = tops[0] || [];
  const doors = `<div class="doors"><div class="door"><a class="dh" href="#ofertas"><small>Radar de chollos</small><b>Compra tu material más barato</b></a><div class="dl"><a href="#ofertas">Ofertas</a><a href="${L("buscar")}">Comparador</a><a href="${L("precio")}">Precios</a><a href="${L("comparativas")}">Comparativas</a><a href="${L("configurador")}">Configurador</a><a href="${L("ofertas/fpv/basicos-para-pilotos")}">Básicos</a></div></div><div class="door"><a class="dh" href="${L("comunidad")}"><small>Comunidad FPV</small><b>Vuela con otros pilotos</b></a><div class="dl"><a href="${L("spots")}">Spots</a><a href="${L("videos")}">Vídeos</a><a href="${L("comunidad")}">Chats</a><a href="${L("segunda-mano")}">Segunda mano</a><a href="${L("normativa")}">Normativa</a></div></div></div><div class="appcard" id="appCard" hidden><img src="/assets/icon-192.png" alt="" width="52" height="52" loading="lazy"><div><b>Lleva RadarFPV en el móvil</b><span>Gratis y sin pasar por la tienda de apps</span></div><a class="btn p" href="${L("app")}" data-inst>Instalar</a><button type="button" id="appCardX" aria-label="Cerrar">×</button></div>`;
  let hero = P.hero.replace("{{DOORS}}", doors).replace("{{TOPQ}}", pick(7, (o) => o.shops > 1).map((o) => `<a href="${L(`precio/${o.sl}`)}">${esc(o.m.n)}</a>`).join("")).replace("{{AD_BANNER}}", P.adBanner).replace("{{BUSCAR}}", L("buscar").replace(/index\.html$/, ""))
    .replace('<div class="topdeals" id="topDeals"></div>', `<div class="topdeals" id="topDeals">${top.map((d, i) => card(d, i < 2)).join("")}</div>${tops.slice(1).map((g) => `<template class="tdMas">${g.map((d, i) => card(d, i < 2)).join("")}</template>`).join("")}<script>(()=>{const m=document.querySelectorAll(".tdMas"),n=m.length+1;let k=Math.random()*n|0;try{const p=sessionStorage.getItem("rf_top");if(p!==null)k=(+p+1)%n;sessionStorage.setItem("rf_top",k)}catch{}if(k)document.getElementById("topDeals").replaceChildren(m[k-1].content)})()</script>`)
    .replace('<b id="stDeals">…</b>', `<b id="stDeals">${ALL.length}</b>`).replace('<b id="stStores">…</b>', `<b id="stStores">${CAT ? new Set(CAT.items.map((i) => i[2])).size : STORES_OK}</b>`)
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
  const bpool = ALL.filter((d) => isB(d) && d.image && d.price >= 10 && aES(d)).sort((a, b) => score(b) - score(a));
  const bcols = BGROUPS.map((re) => bpool.filter((d) => re.test(d.title)).slice(0, 3));
  const bseen = new Set(), bitems = [];
  for (let i = 0; i < 3; i++) for (const col of bcols) { const d = col[i]; if (d && !bseen.has(d.url)) { bseen.add(d.url); bitems.push(d); } }
  // Miniatura pequeña: el CDN de Shopify la sirve ya reducida (las demás tiendas, tal cual)
  const thumb = (u) => T.get(u)?.src || (/cdn\.shopify\.com|\/cdn\/shop\//.test(u) ? u + (u.includes("?") ? "&" : "?") + "width=120" : u);
  const bname = (d) => {
    let x = String(d.title).split(/\s[|–-]\s|\s\(/)[0].trim();
    const brand = /\((tienda|oficial)/i.test(d.store) ? d.store.split(" (")[0] : "";
    if (brand && !x.toLowerCase().includes(brand.toLowerCase().split(" ")[0])) x = `${brand} ${x}`;
    return x.length > 40 ? x.slice(0, 38).trim() + "…" : x;
  };
  const bt = bitems.map((d) => `<a class="bt-it" href="${esc(d.url)}" target="_blank" rel="noopener sponsored nofollow"><img src="${esc(thumb(d.image))}" alt="" width="44" height="44" decoding="async" fetchpriority="low" referrerpolicy="no-referrer"><span class="bt-n">${esc(bname(d))}</span><span class="bt-p">${eur(d.price)}</span>${d.discount ? `<em>-${d.discount}%</em>` : ""}</a>`).join("");
  const bticker = bitems.length >= 6 ? `<div class="bticker" aria-label="Básicos para pilotos"><a class="bt-lab" href="${L("ofertas/fpv/basicos-para-pilotos")}"><b>Básicos para pilotos</b><span>Cuando empiezas necesitas ciertas cosas: aquí las tienes</span></a><div class="bt-run"><div class="bt-tk" style="animation-duration:${Math.max(30, bitems.length * 5).toFixed(0)}s">${bt}${bt}</div></div></div><script>(()=>{const t=document.querySelector(".bt-tk");if(t){for(let k=Math.random()*t.children.length/2|0;k-->0;)t.append(t.firstElementChild);const f=()=>{const v=innerWidth<700?130:160;t.style.animationDuration=(t.scrollWidth/2/v).toFixed(1)+"s"};f()}})()</script>` : "";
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
  // Regalos, códigos y rebajas que anuncian las tiendas: una por tienda y solo si envían a España
  const pmS = new Set(), pm = [...PROMO.items].sort((a, b) => !!b.gifts - !!a.gifts).filter((x) => x.kind !== "envio" && aES(x) && !pmS.has(x.store) && pmS.add(x.store)).slice(0, 6);
  const promos = pm.length >= 3 ? `<section class="band pmhome"><div class="wrap"><div class="pmh"><h2 class="ph2">Regalos y códigos de las tiendas</h2><a href="${L("promociones")}">Ver todas →</a></div><div class="pmgrid">${pm.map(promoCard).join("")}</div></div></section>` : "";
  const body = bticker + hero + promos + "{{PRECIOS_HOME}}" + hotBan + ofertasBlock({ path, sec: "fpv", list: ALL, home: true, skip: used, aparte: ALL.filter((d) => d.section === "fpv" && used.has(d.url) && !top.includes(d)).length }) + shirt + cintro;
  pages.push({ path, title: "RadarFPV · Chollos de drones y material FPV en Europa, cada 4 horas", desc: `Las mejores ofertas de drones FPV, piezas, drones con cámara y drones de juguete en más de 100 tiendas. Ofertas de tiendas de la UE con IVA y sin aduanas, y comparador con tiendas de todo el mundo. ${ALL.length} ofertas activas ahora.`, body, scripts: ["ofertas", "chollos"],
    ld: [{ "@context": "https://schema.org", "@type": "WebSite", name: "RadarFPV", url: `${SITE_URL}/`, inLanguage: "es-ES", description: "Buscador de ofertas de drones y material FPV en tiendas europeas." }, { "@context": "https://schema.org", "@type": "Organization", name: "RadarFPV", url: `${SITE_URL}/`, logo: `${SITE_URL}/assets/og.png` }, itemListLd(top.length ? [...ALL].sort(byDiscount) : [], "Mejores ofertas de drones y FPV")] });
}
// Categorías y subcategorías
const subPages = [];
for (const [k, label, s, h, lead] of SECS) {
  const path = `ofertas/${s}`;
  const list = ALL.filter((d) => d.section === k).sort(byDiscount);
  pages.push({ path, title: `${h}: ${list.length} chollos con precio final · RadarFPV`, desc: lead, body: `<div style="height:8px"></div>` + ofertasBlock({ path, sec: k, list: ALL, h, lead }), scripts: ["ofertas", "chollos"], ld: [breadcrumbLd([[null, label]]), itemListLd(list, h)] });
  if (k === "comercial") {
    for (const sub of ["Drones", "Repuestos y accesorios"]) {
      const sp = `${path}/${slug(sub)}`, sl = list.filter((d) => d.sub === sub); if (!sl.length) continue;
      const sh = sub === "Drones" ? "Drones con cámara en oferta" : "Repuestos y accesorios para drones DJI", slead = sub === "Drones" ? "Solo drones completos: DJI, HOVERAir, Antigravity, Autel y Potensic rebajados en tiendas de la UE, con precio final." : "Hélices, baterías, fundas, filtros y piezas rebajadas para drones DJI y de otras marcas, en tiendas de la UE.";
      pages.push({ path: sp, title: `${sh} · RadarFPV`, desc: slead, body: `<div style="height:8px"></div>` + ofertasBlock({ path: sp, sec: k, sub, list: ALL, h: sh, lead: slead }), scripts: ["ofertas", "chollos"], ld: [breadcrumbLd([[path, label], [null, sub]]), itemListLd(sl, sh)] });
    }
  }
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
  pages.push({ path, title: "Comparador de precios FPV: encuentra la tienda más barata · RadarFPV", desc: "Busca cualquier producto FPV y compara su precio en más de 100 tiendas europeas, del más barato al más caro. Precio final con IVA y sin aduanas.",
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
  pages.push({ path, title: "Normativa de drones en España y Europa 2026, con mapa de zonas UAS · RadarFPV", desc: "Normativa de drones explicada claro: registro, examen A1/A3, seguro, Remote ID y vuelo con gafas FPV. Con el mapa de zonas de cada país europeo.",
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
  for (const m of MODELS) { const k = slug(m.n), h = HIST[k]; if (!h) continue; if (m.lo) h.h = h.h.filter((x) => x[1] >= m.lo); if (!h.h.length) delete HIST[k]; }
  if (CAT) for (const { m, sl, lo, shops } of PRICE_PAGES) {
    const h = (HIST[sl] ||= { n: m.n, h: [] }); h.h = h.h.filter((x) => x[1] >= lo[1] * 0.55);
    const last = h.h.at(-1), row = [today, lo[1], shops];
    if (last && last[0] === today) { if (lo[1] < last[1]) h.h[h.h.length - 1] = row; } else h.h.push(row);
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
  catOf = (m) => (/\b(mojito|chupito|caipirinha)\b/i.test(m.n) ? "alas" : m.c ? "camaras" : m.p ? "impresoras" : /^(DJI (Mini|Air|Mavic|Flip|Lito|Neo)|Antigravity|HOVERAir|Potensic)/.test(m.n) ? "camdrones" : /goggles|\bo[34]\b|vtx|unify|walksnail|avatar|hdzero|runcam|caddx|foxeer|thumb/i.test(m.n) && !/bnf/i.test(m.n) ? "video" : /radiomaster|tango|literadio|crossfire|tracer|elrs|commando|jumper/i.test(m.n) ? "radio" : m.d ? "drones" : "piezas");
  for (const o of PRICE_PAGES) o.cat = catOf(o.m);
  const CATN = { camdrones: "Drones con cámara", drones: "Drones FPV", alas: "Aviones y alas", camaras: "Cámaras de acción", video: "Vídeo y gafas", radio: "Emisoras y receptores", piezas: "Motores, stacks y piezas", impresoras: "Impresoras 3D" };
  const upd = CAT ? new Date(CAT.updated).toLocaleString("es-ES", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Madrid" }) : "";
  const related = (sl, m, cat) => { const b = m.n.split(" ")[0]; return [...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat === cat && o.m.n.startsWith(b)), ...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat === cat && !o.m.n.startsWith(b)), ...PRICE_PAGES.filter((o) => o.sl !== sl && o.cat !== cat && o.m.n.startsWith(b))].slice(0, 12); };
  const relHtml = (list, L) => (list.length ? `<h2 class="ph2">Otros precios que te pueden interesar</h2><div class="pmini">${list.map((o) => mini(o, L)).join("")}</div>` : "");
  const FICHAS = await readData("fichas.json", {}), COMPS = await readData("comparativas.json", []);
  const has = (sl) => PRICE_PAGES.find((o) => o.sl === sl), comps = COMPS.filter((c) => has(c.a) && has(c.b)), cpath = (c) => `comparativas/${c.a}-vs-${c.b}`;
  const SPEC = { peso: "Peso", pesog: "Peso con batería", pesos: "Peso sin baterías", clase: "Clase europea", vuelo: "Autonomía máxima", sensor: "Sensor", video: "Vídeo", gimbal: "Estabilizador", obst: "Sensores de obstáculos", mem: "Memoria", pantalla: "Pantalla", hz: "Refresco", fov: "Campo de visión", diop: "Dioptrías", bateria: "Batería", sticks: "Joysticks", soft: "Sistema", radio: "Enlace de radio", pilas: "Baterías" };
  const PRE = /\b(pr[eé]-?commande|vorbestell\w*|pre-?order|preventa|preordine|przedsprzeda\w*|reserva)\b/i;
  // "DJI Neo 2 (Drone Only) | dronexpert.eu" → sin el nombre de la tienda, que ya sale debajo
  const cleanT = (t, shop) => { const b = String(shop).replace(/\s*\(.*$/, "").replace(/\.[a-z]{2,3}(\.[a-z]{2})?$/i, ""), rx = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); return t.replace(new RegExp(`\\s*[|–-]\\s*(${rx(shop)}|${rx(b)}|${rx(b.replace(/-/g, " "))})\\s*$`, "i"), "").trim() || t; };
  const byShop = (list, home) => { const g = new Map(); for (const h of list) { const e = g.get(h[2]); if (!e) g.set(h[2], { h, n: 1 }); else { e.n++; if (PRE.test(e.h[0]) && !PRE.test(h[0]) && h[1] <= e.h[1] * 1.02) e.h = h; } } return [...g.values()].sort((a, b) => a.h[1] - b.h[1] || (home.includes(CAT.stores[b.h[2]][2]) ? 1 : 0) - (home.includes(CAT.stores[a.h[2]][2]) ? 1 : 0)); };
  // País de cada idioma: en la página italiana se destaca la tienda italiana más barata, en la alemana la alemana…
  const HOME = { es: [["ES"], "España"], fr: [["FR"], "Francia"], de: [["DE", "AT"], "Alemania o Austria"], it: [["IT"], "Italia"], pt: [["PT"], "Portugal"] };
  const specTable = (cols) => { const ks = Object.keys(SPEC).filter((k) => cols.some((c) => c.f?.[k])); return `<div class="tscroll"><table class="spec">${cols.length > 1 ? `<thead><tr><td></td>${cols.map((c) => `<th scope="col">${esc(c.n)}</th>`).join("")}</tr></thead>` : ""}<tbody>${ks.map((k) => `<tr><th scope="row">${SPEC[k]}</th>${cols.map((c) => `<td>${esc(c.f?.[k] || "—")}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`; };
  const CLASE = {
    C0: (n) => `Sí. El ${n} lleva cámara, así que tienes que registrarte como operador (en España, gratis en la web de AESA) y pegar tu número en el dron. Al ser de clase C0 no necesitas examen: basta con leer el manual, y puedes volarlo en la subcategoría A1.`,
    C1: (n) => `Sí. Tienes que registrarte como operador (en España, gratis en la web de AESA) y pegar tu número en el dron. Además, el ${n} es de clase C1: necesitas hacer el curso y el examen online A1/A3, que en España también son gratis.`,
    C2: (n) => `Sí. Tienes que registrarte como operador (en España, gratis en la web de AESA) y pegar tu número en el dron. Además, el ${n} es de clase C2: con el curso y el examen online A1/A3 solo puedes volar lejos de la gente; para acercarte necesitas el certificado A2.`,
  };
  for (const o of PRICE_PAGES) {
    const { m, sl, hits, solo, packs, lo, shops, cat } = o, path = `precio/${sl}`, L = linker(path), st = CAT.stores, F = FICHAS[sl], im = T.model(sl);
    const shopTxt = shops === 1 ? "1 tienda" : `${shops} tiendas`, hist = HIST[sl]?.h || [], min = hist.length ? Math.min(...hist.map((x) => x[1]), lo[1]) : lo[1];
    const avg = median(solo.map((h) => h[1])), hi = solo[solo.length - 1], loShop = (st[lo[2]] || [])[0] || "";
    const rows = byShop(solo, ["ES"]), prow = byShop(packs, ["ES"]);
    const row = ({ h, n }, best) => { const S = st[h[2]] || []; return `<a class="srow${best ? " best" : ""}" href="${esc(h[3])}" target="_blank" rel="noopener sponsored nofollow"><span class="sp">${eur(h[1])}${h[4] ? `<small>-${esc(h[4])}%</small>` : ""}</span><span class="st"><b>${esc(cleanT(h[0], S[0] || ""))}</b><span>${esc(S[0] || "")}${S[1] ? " · " + esc(S[1]) : ""}</span>${PRE.test(h[0]) ? "<em>Reserva: aún no está disponible</em>" : ""}${noShip(S)}${n > 1 ? `<i>y ${n - 1} más en esta tienda</i>` : ""}</span><span class="sgo">${best ? "Más barato →" : "Ver →"}</span></a>`; };
    const fold = (l, n, best) => { const v = l.slice(0, n), z = l.slice(n, 40); return `<div class="sres">${v.map((x, i) => row(x, best && i === 0)).join("")}</div>${z.length ? `<details class="mas"><summary>Ver ${z.length} ${z.length === 1 ? "tienda" : "tiendas"} más</summary><div class="sres">${z.map((x) => row(x)).join("")}</div></details>` : ""}`; };
    const locals = Object.entries(HOME).map(([lg, [cs, cn]]) => { const x = solo.find((h) => cs.includes((st[h[2]] || [])[2])); if (!x || x === lo) return ""; const S = st[x[2]]; return `<!--L:${lg}--><a class="plocal" href="${esc(x[3])}" target="_blank" rel="noopener sponsored nofollow"><span>El más barato con envío desde ${cn}</span><b>${eur(x[1])}</b><small>${esc(S[0])} →</small></a><!--/L-->`; }).join("");
    const mine = comps.filter((c) => c.a === sl || c.b === sl);
    const cost = hi[1] === lo[1] ? `El ${m.n} cuesta hoy ${eur(lo[1])}.` : `El ${m.n} cuesta hoy desde ${eur(lo[1])}. El precio más habitual ronda los ${eur(avg)}.`;
    const packTxt = packs.length ? ` Los packs con más accesorios van de ${eur(packs[0][1])} a ${eur(packs[packs.length - 1][1])}.` : "";
    const faq = [
      [`¿Cuánto cuesta el ${m.n}?`, cost + packTxt],
      [`¿Dónde comprar el ${m.n} más barato?`, `Hoy la oferta más barata del ${m.n} está en ${loShop} por ${eur(lo[1])}. RadarFPV revisa cada pocas horas el catálogo completo de más de 100 tiendas de drones y FPV de toda Europa (sin las secciones de outlet) y ordena los resultados de más barato a más caro.`],
      ["¿Hay que pagar aduanas?", "No. Todas las tiendas de esta página envían desde la Unión Europea y el precio ya incluye el IVA. Solo tienes que sumar los gastos de envío."],
      ...(F?.clase && CLASE[F.clase] ? [[`¿Hay que registrarse para volar el ${m.n}?`, CLASE[F.clase](m.n)]] : []),
    ];
    if (hist.length >= 7) faq.splice(1, 0, [`¿Es buen momento para comprar el ${m.n}?`, lo[1] <= min * 1.005 ? `Sí: ${eur(lo[1])} es el precio más bajo que hemos visto en los últimos ${hist.length} días.` : `En los últimos ${hist.length} días lo hemos visto más barato, a ${eur(min)}. Si no tienes prisa, puedes seguir el precio y esperar.`]);
    const intro = F?.vuelo ? `Pesa ${F.peso} (clase ${F.clase}), vuela hasta ${F.vuelo} y graba en ${F.video}.` : F?.pantalla && F.fov ? `Pantalla ${F.pantalla}, ${F.hz} y ${F.fov} de campo de visión.` : F?.fov ? `Pesa ${F.peso}, graba en ${F.video} y tiene ${F.fov} de campo de visión.` : F?.soft ? `Emisora con ${F.soft}, joysticks Hall y pantalla: ${F.pantalla}.` : "";
    const body = `<section class="band pprice"><div class="wrap">
  ${crumbs([["precio", "Precios"], [null, m.n]], L)}
  <div class="phero${im ? "" : " noim"}">${im ? `<div class="pimg"><img src="${im.src}" alt="${esc(m.n)}" width="${im.w}" height="${im.h}" fetchpriority="high"></div>` : ""}
  <div class="pinfo"><h1 class="ph1">${esc(m.n)}: precio más barato en Europa</h1>
  ${intro ? `<p class="lead pint">${esc(intro)}</p>` : ""}
  <div class="pbest" data-fk="modelo:${sl}" data-fkind="comparador" data-ft="${esc(m.n)}" data-fp="${lo[1]}" data-fu="${SITE_URL}/${path}/" data-fi="${im ? im.src : ""}" data-fs="RadarFPV">
    <div class="pb1"><span>Mejor precio hoy</span><b>${eur(lo[1])}</b><small>${esc(loShop)}${(st[lo[2]] || [])[1] ? " · " + esc(st[lo[2]][1]) : ""}</small>${noShip(st[lo[2]] || [])}</div>
    <div class="pb2"><a class="btn p" href="${esc(lo[3])}" target="_blank" rel="noopener sponsored nofollow">Ver oferta →</a><button type="button" class="btn fav" data-off="♡ Seguir precio" data-on="♥ Siguiendo">♡ Seguir precio</button></div>
  </div>
  ${locals}
  ${rows.length > 1 ? `<div class="pstats"><div><b>${eur(avg)}</b><span>Precio habitual</span></div>${hist.length >= 7 ? `<div><b>${eur(min)}</b><span>Mínimo que hemos visto</span></div>` : `<div><b>${eur(rows.at(-1).h[1] - lo[1])}</b><span>de diferencia entre tiendas</span></div>`}<div><b>${shops}</b><span>${shops === 1 ? "tienda" : "tiendas"}</span></div></div>` : ""}</div></div>
  <p class="sample">Comparamos ${hits.length} ofertas del ${esc(m.n)} en ${shopTxt} de la UE: sin aduanas ni sorpresas. Actualizado el ${esc(upd)}.</p>
  <h2 class="ph2">Precios del ${esc(m.n)} por tienda</h2>
  ${fold(rows, 8, true)}
  ${packs.length ? `<h2 class="ph2">Packs y combos</h2>${fold(prow, 6)}` : ""}
  <p class="sample">Antes de comprar, comprueba en la tienda el precio final y los gastos de envío a tu país.</p>
  ${appLine(L, "¿Esperas a que baje? Pulsa «Seguir precio» y míralo desde el móvil de un toque.")}
  <p><a class="btn" href="${L("buscar")}?q=${encodeURIComponent(m.n)}">Ver también accesorios y repuestos</a></p>
  ${chart(hist) ? `<h2 class="ph2">Evolución del precio</h2><p class="sample">El precio más bajo de cada día en las tiendas que seguimos.</p>${chart(hist)}` : ""}
  ${F ? `<h2 class="ph2">Ficha técnica del ${esc(m.n)}</h2>${specTable([{ n: m.n, f: F }])}` : ""}
  ${mine.length ? `<h2 class="ph2">¿Dudas entre dos?</h2><div class="row vslist">${mine.map((c) => `<a class="chip" href="${L(cpath(c))}">${esc(has(c.a).m.n)} vs ${esc(has(c.b).m.n)}</a>`).join("")}</div>` : ""}
  <div class="pfaq">${faq.map(([q, a]) => `<h2 class="ph2">${esc(q)}</h2><p>${esc(a)}</p>`).join("")}</div>
  ${relHtml(related(sl, m, cat), L)}
</div></section>`;
    pages.push({
      path, title: `${m.n}: precio más barato desde ${eur(lo[1])} (${shopTxt}) · RadarFPV`, og: im ? im.src : "", mod: (() => { let k = hist.length - 1; while (k > 0 && hist[k - 1][1] === hist[k][1] && hist[k - 1][2] === hist[k][2]) k--; return hist[k]?.[0]; })(),
      desc: `Compara el precio del ${m.n} en ${shopTxt} europeas. El más barato hoy: ${eur(lo[1])} en ${loShop}. Envío desde la UE, sin aduanas.`,
      body, scripts: [],
      ld: [breadcrumbLd([["precio", "Precios"], [null, m.n]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }, { "@context": "https://schema.org", "@type": "Product", name: m.n, ...(im ? { image: SITE_URL + im.src } : {}), description: intro || cost, brand: { "@type": "Brand", name: m.n.split(" ")[0] }, ...(F ? { additionalProperty: Object.entries(F).map(([k, v]) => ({ "@type": "PropertyValue", name: SPEC[k], value: v })) } : {}), offers: { "@type": "AggregateOffer", priceCurrency: "EUR", lowPrice: lo[1].toFixed(2), highPrice: hi[1].toFixed(2), offerCount: solo.length } }],
    });
  }
  // ---------- Comparativas "X vs Y": ficha técnica cara a cara, precio de hoy y cuál elegir ----------
  if (comps.length) {
    for (const c of comps) {
      const path = cpath(c), L = linker(path), A = has(c.a), B = has(c.b), a = A.m.n, b = B.m.n;
      const col = (o) => { const im = T.model(o.sl); return `<div class="vs1">${im ? `<img src="${im.src}" alt="${esc(o.m.n)}" width="${im.w}" height="${im.h}">` : ""}<b>${esc(o.m.n)}</b><span><i>desde</i> ${eur(o.lo[1])}</span><a class="btn p" href="${L(`precio/${o.sl}`)}">Ver ${o.shops} ${o.shops === 1 ? "tienda" : "tiendas"} →</a></div>`; };
      const dif = Math.abs(A.lo[1] - B.lo[1]), [ch, ca] = A.lo[1] <= B.lo[1] ? [a, b] : [b, a], difT = dif < 1 ? "" : `Hoy el ${ch} cuesta ${eur(dif)} menos que el ${ca}.`;
      const txt = (i) => ["es", "en", "fr", "de", "it", "pt"].filter((l) => c[l]).map((l) => `<!--L:${l}-->${esc(c[l][i])}<!--/L-->`).join("");
      pages.push({ path, title: `${a} vs ${b}: diferencias y precio hoy · RadarFPV`, desc: `${a} o ${b}: qué cambia, cuál elegir y dónde está más barato hoy. Desde ${eur(A.lo[1])} y ${eur(B.lo[1])} en tiendas de la UE.`, og: T.model(c.a)?.src || "", scripts: [], ld: [breadcrumbLd([["comparativas", "Comparativas"], [null, `${a} vs ${b}`]])],
        body: `<section class="band"><div class="wrap narrow2">
  ${crumbs([["comparativas", "Comparativas"], [null, `${a} vs ${b}`]], L)}
  <h1 class="ph1">${esc(a)} vs ${esc(b)}: ¿cuál comprar?</h1>
  <p class="lead vslead">${txt(0)}</p>
  <div class="vs">${col(A)}<i>VS</i>${col(B)}</div>
  ${difT ? `<p class="sample vsd">${esc(difT)}</p>` : ""}
  <div class="vspick"><div><h2 class="ph2">Elige el ${esc(a)} si…</h2><p>${txt(1)}</p></div><div><h2 class="ph2">Elige el ${esc(b)} si…</h2><p>${txt(2)}</p></div></div>
  <h2 class="ph2">Diferencias punto por punto</h2>
  ${specTable([{ n: a, f: { ...FICHAS[c.a] } }, { n: b, f: { ...FICHAS[c.b] } }])}
  <h2 class="ph2">Otras comparativas</h2><div class="row vslist">${comps.filter((x) => x !== c).map((x) => `<a class="chip" href="${L(cpath(x))}">${esc(has(x.a).m.n)} vs ${esc(has(x.b).m.n)}</a>`).join("")}</div>
</div></section>` });
    }
    const path = "comparativas", L = linker(path);
    pages.push({ path, title: "Comparativas de drones, gafas y emisoras: cuál comprar · RadarFPV", desc: "Drones DJI, gafas FPV, unidades de vídeo y emisoras cara a cara: diferencias reales, cuál elegir según tu caso y el precio más barato de hoy de cada uno.", scripts: [], ld: [breadcrumbLd([[null, "Comparativas"]])],
      body: `<section class="band"><div class="wrap">${crumbs([[null, "Comparativas"]], L)}<h1 class="ph1">Comparativas: cuál comprar</h1><p class="lead">Dos productos cara a cara, sin rodeos: en qué se diferencian, cuál te conviene y lo que cuesta hoy cada uno.</p><div class="vsgrid">${comps.map((c) => { const A = has(c.a), B = has(c.b), ia = T.model(c.a), ib = T.model(c.b); return `<a href="${L(cpath(c))}"><span class="vsim">${ia ? `<img src="${ia.sm}" alt="" width="66" height="50" loading="lazy">` : ""}<i>VS</i>${ib ? `<img src="${ib.sm}" alt="" width="66" height="50" loading="lazy">` : ""}</span><b>${esc(A.m.n)} vs ${esc(B.m.n)}</b><small>${eur(A.lo[1])} · ${eur(B.lo[1])}</small></a>`; }).join("")}</div></div></section>` });
  }
  // Modelos que hoy no tienen stock pero ya tenían ficha: la página sigue viva con el último precio
  const live = new Set(PRICE_PAGES.map((o) => o.sl));
  if (CAT) for (const [sl, h] of Object.entries(HIST)) {
    if (live.has(sl) || !h.h?.length || !MODELS.some((x) => slug(x.n) === sl)) continue;
    const path = `precio/${sl}`, L = linker(path), m = MODELS.find((x) => slug(x.n) === sl) || { n: h.n };
    pages.push({ path, title: `${h.n}: precio y disponibilidad · RadarFPV`, desc: `Ahora mismo no hay stock del ${h.n} en las tiendas que seguimos. El último precio que vimos fue ${eur(h.h.at(-1)[1])}. Lo revisamos cada 4 horas.`, scripts: [], ld: [breadcrumbLd([["precio", "Precios"], [null, h.n]])],
      body: `<section class="band"><div class="wrap">${crumbs([["precio", "Precios"], [null, h.n]], L)}<h1 class="ph1">${esc(h.n)}: precio más barato en Europa</h1><p class="lead">Ahora mismo no hay stock del ${esc(h.n)} en las tiendas que seguimos. El último precio que vimos fue ${eur(h.h.at(-1)[1])}. Lo revisamos cada 4 horas.</p>${chart(h.h) ? `<h2 class="ph2">Evolución del precio</h2>${chart(h.h)}` : ""}${relHtml(related(sl, m, catOf(m)), L)}</div></section>` });
  }
  if (PRICE_PAGES.length) {
    const path = "precio", L = linker(path);
    const body = `<section class="band"><div class="wrap">
  ${crumbs([[null, "Precios"]], L)}
  <h1 class="ph1">Comparar precios de drones y material FPV</h1>
  <p class="lead">Los drones, gafas, emisoras y piezas más buscados, con el precio más barato de cada uno en tiendas europeas. Se actualiza varias veces al día.</p>
  <div class="row pcats">${Object.entries(CATN).filter(([k]) => PRICE_PAGES.some((o) => o.cat === k)).map(([k, n]) => `<a class="chip" href="#${k}">${n}</a>`).join("")}</div>
  ${Object.entries(CATN).map(([k, n]) => { const l = pick(99, (o) => o.cat === k); return l.length ? `<h2 class="ph2" id="${k}">${n}</h2><div class="pmini">${l.map((o) => mini(o, L)).join("")}</div>` : ""; }).join("")}
</div></section>`;
    pages.push({ path, title: "Precios de drones, gafas y emisoras FPV en Europa · RadarFPV", desc: "Precio más barato de los drones, radios, gafas y componentes FPV más buscados en tiendas europeas, actualizado varias veces al día.", body, scripts: [], ld: [breadcrumbLd([[null, "Precios"]])] });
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
    ["tbs", "TBS (Team BlackSheep)", /\btbs\b|team blacksheep|crossfire|tracer|tango 2|mambo|chupito|mojito/i, /^TBS/i, "Team BlackSheep (TBS) está detrás de Crossfire, Tracer, las emisoras Tango 2 y Mambo, los VTX Unify y alas FPV como la Chupito y la Mojito."],
    ["dji", "DJI", /\bdji\b/i, /^DJI/i, "Drones DJI (Neo 2, Lito, Flip, Mini 5 Pro, Air 3S, Mavic 4 Pro y Avata), gafas Goggles 3 y N3, cámaras O4 Air Unit y Osmo Action: todo lo que está rebajado hoy en tiendas de la UE."],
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
    const list = ALL.filter((d) => re.test(d.title) && (sl !== "dji" || !/iflight|nazgul|chimera|defender|betafpv|geprc|flywoo|axisflying|deepspace|happymodel|speedybee|diatone|konex|bando|foxeer|hglrc|darwin|emax|caddx|walksnail|\b(bnf|pnp|rtf)\b|\bpara\b|\bfor\b|\bfür\b|\bpour\b/i.test(d.title))).sort((x, y) => (y.score || 0) - (x.score || 0));
    const prices = PRICE_PAGES.filter((o) => priceRe.test(o.m.n) || (sl === "expresslrs" && /ELRS/i.test(o.m.n)));
    if (list.length + prices.length < 2) continue;
    made.push([sl, name, list.length, prices.length]);
    const body = `<section class="band"><div class="wrap">
  ${crumbs([["marcas", "Marcas"], [null, name]], L)}
  <h1 class="ph1">Ofertas de ${esc(name)}</h1>
  <p class="lead">${esc(intro)}</p>
  ${prices.length ? `<h2 class="ph2">Precio más barato de cada ${/3D/.test(name) || /Bambu|Creality|ELEGOO|Anycubic|Prusa/.test(name) ? "impresora" : "modelo"}</h2><div class="pmini">${prices.sort((x, y) => y.shops - x.shops).slice(0, 24).map((o) => mini(o, L)).join("")}</div>` : ""}
  ${list.length ? `<h2 class="ph2">Rebajas de hoy</h2><p class="sample">${list.length} ofertas de ${esc(name)} ahora mismo en tiendas de España y Europa, con precio final (IVA incluido) y sin aduanas. Revisamos los precios cada 4 horas.</p><div class="grid" style="margin-top:16px">${list.slice(0, 36).map((d) => card(d)).join("")}</div>` : ""}
  <p style="margin-top:22px"><a class="btn p" href="${L("buscar")}?q=${encodeURIComponent(name.replace(/ \\(.*\\)$/, ""))}">Buscar más ${esc(name)} en el comparador</a></p>
</div></section>`;
    pages.push({
      path, title: list.length ? `Ofertas ${name} hoy: ${list.length} rebajas y precios · RadarFPV` : `${name}: ofertas y precios hoy en tiendas de la UE · RadarFPV`,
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

// ---------- App para el móvil: se instala desde la propia web ----------
{
  const path = "app", L = linker(path);
  const st = (t, l) => `<div class="appst"><h2 class="ph2">${t}</h2><ol>${l.map((x) => `<li>${x}</li>`).join("")}</ol></div>`;
  const faq = [["¿Cuesta algo?", "No. Es gratis y no lleva compras dentro."], ["¿Está en Google Play o en la App Store?", "Todavía no. Se instala desde esta página y se actualiza sola, sin descargar nada más."], ["¿Ocupa mucho o pide permisos?", "Casi nada, porque usa la propia web. Al instalarla no pide ningún permiso."]];
  pages.push({ path, title: "App de RadarFPV: chollos de drones y FPV en tu móvil · RadarFPV", desc: "Instala gratis RadarFPV en tu Android, iPhone u ordenador: ofertas de drones y FPV, comparador de precios y aviso cuando baja lo que sigues.", scripts: [],
    ld: [breadcrumbLd([[null, "App para el móvil"]]), { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }],
    body: `<section class="band"><div class="wrap">${crumbs([[null, "App para el móvil"]], L)}<div class="apphero"><img src="/assets/icon-512.png" alt="Icono de RadarFPV" width="132" height="132"><div><h1 class="ph1">RadarFPV en tu móvil, como una app</h1><p class="lead">Ofertas, comparador y tus precios guardados a un toque, a pantalla completa y sin barra del navegador.</p><p id="appBtnP"><button type="button" class="btn p" id="appBtn" hidden>Instalar ahora</button></p><p class="sample" id="appMsg" hidden></p></div></div>
<div class="appsts">${st("Android", ["Abre esta página en Chrome.", "Pulsa el botón Instalar ahora de esta página y acepta.", "Si no te sale, pulsa el menú de los tres puntos y elige «Añadir a pantalla de inicio»."])}${st("iPhone y iPad", ["Abre esta página en Safari.", "Pulsa el botón Compartir (el cuadrado con la flecha hacia arriba).", "Elige «Añadir a pantalla de inicio» y pulsa «Añadir»."])}${st("Ordenador", ["Abre esta página en Chrome o Edge.", "Pulsa el icono de instalar, a la derecha de la barra de direcciones."])}</div>
<div class="pfaq">${faq.map(([q, a]) => `<h2 class="ph2">${esc(q)}</h2><p>${esc(a)}</p>`).join("")}</div></div></section>` });
}

// ---------- Promociones de las tiendas ----------
{
  const path = "promociones", L = linker(path), H = { regalo: "Regalos con la compra", codigo: "Códigos de descuento", pack: "Compra varios y ahorra", rebaja: "Rebajas que anuncian las tiendas", envio: "Envío gratis" };
  const up = PROMO.updated ? Math.max(1, Math.round((NOW - new Date(PROMO.updated)) / 36e5)) : 0;
  const secs = Object.entries(H).map(([k, h]) => { const l = PROMO.items.filter((x) => x.kind === k).sort((a, b) => aES(b) - aES(a) || !!b.gifts - !!a.gifts); return l.length ? `<h2 class="ph2">${h}</h2><div class="pmgrid">${l.map(promoCard).join("")}</div>` : ""; }).join("");
  pages.push({ path, title: "Códigos descuento y promociones de drones y FPV hoy · RadarFPV", desc: "Regalos por compra, códigos de descuento, rebajas de Navidad y envío gratis en tiendas de drones, FPV e impresoras 3D de Europa. Leídos hoy en la web de cada tienda.", scripts: [], ld: [breadcrumbLd([[null, "Promociones"]])],
    body: `<section class="band"><div class="wrap">${crumbs([[null, "Promociones"]], L)}<h1 class="ph1">Regalos, códigos y promociones de las tiendas</h1><p class="lead">Lo que cada tienda anuncia hoy en su propia web. Antes de pagar, comprueba allí las condiciones y la fecha de fin.</p>${up ? `<p class="sample">Leído hace ${up} h</p>` : ""}${secs || "<p>Ahora mismo no hay ninguna promoción activa. En cuanto aparezca una, saldrá aquí.</p>"}<h2 class="ph2">¿Has visto otra promoción?</h2><p>Escríbenos a info@radarfpv.com con el enlace y la añadimos.</p></div></section>` });
}

// ---------- Tiendas que seguimos: quiénes son, desde dónde envían y cómo leemos los precios ----------
if (CAT) {
  const path = "tiendas", L = linker(path), nd = {}, np = {};
  for (const d of ALL) nd[d.store] = (nd[d.store] || 0) + 1; for (const it of CAT.items) np[it[2]] = (np[it[2]] || 0) + 1;
  const host = {}; for (const it of CAT.items) host[it[2]] ||= (() => { try { return new URL(it[3]).origin; } catch { return ""; } })();
  const CN = { ES: "España", FR: "Francia", DE: "Alemania", IT: "Italia", PT: "Portugal", NL: "Países Bajos", BE: "Bélgica", PL: "Polonia", CZ: "Chequia", SK: "Eslovaquia", AT: "Austria", LT: "Lituania", LV: "Letonia", EE: "Estonia", SI: "Eslovenia", HR: "Croacia", RO: "Rumanía", BG: "Bulgaria", HU: "Hungría", GR: "Grecia", IE: "Irlanda", SE: "Suecia", DK: "Dinamarca", FI: "Finlandia", EU: "Almacén en la UE" };
  const g = {}; CAT.stores.forEach((x, i) => { if (!np[i]) return; const k = x[4] ? "W" : CN[x[2]] ? x[2] : "EU"; (g[k] ||= []).push([x[0], i]); });
  const ord = ["ES", ...Object.keys(g).filter((k) => !["ES", "EU", "W"].includes(k)).sort((a, b) => g[b].length - g[a].length), "EU", "W"].filter((k) => g[k]), tot = Object.values(g).flat().length;
  pages.push({ path, title: `Tiendas de drones y FPV en Europa: las ${tot} que comparamos · RadarFPV`, desc: `Lista de las ${tot} tiendas de drones y FPV que RadarFPV revisa cada 4 horas, por país, con su número de productos y de rebajas. Y cómo leemos los precios.`, scripts: [], ld: [breadcrumbLd([[null, "Tiendas"]])],
    body: `<section class="band"><div class="wrap">${crumbs([[null, "Tiendas"]], L)}<h1 class="ph1">Las ${tot} tiendas que comparamos</h1><p class="lead">Todas se revisan cada 4 horas. No cobramos por aparecer ni por subir puestos: el orden lo decide el precio.</p>
${ord.map((k) => `<h2 class="ph2">${k === "W" ? "Fuera de la UE (con aviso de aduanas)" : CN[k]}</h2><div class="tlist">${g[k].sort((a, b) => np[b[1]] - np[a[1]]).map(([n, i]) => `<a href="${esc(host[i] || "#")}" target="_blank" rel="noopener nofollow"><b>${esc(n)}</b><span>${np[i]} productos</span>${nd[n] ? `<em>${nd[n]} en oferta</em>` : ""}${(() => { const x = PROMO.items.find((x) => x.store === n); return x ? `<i>${byLang((l) => esc(promoTitle(x, l)))}</i>` : ""; })()}</a>`).join("")}</div>`).join("")}
<h2 class="ph2">Cómo leemos los precios</h2><p>Un programa visita cada tienda varias veces al día, solo en las páginas que la propia tienda permite leer, y guarda el precio final con IVA. Descartamos productos usados, reacondicionados, sin stock y repuestos que se hacen pasar por el producto completo.</p>
<h2 class="ph2">¿Tienes una tienda de drones?</h2><p>Aparecer es gratis. Escríbenos a info@radarfpv.com con la dirección de tu web y la añadimos.</p></div></section>` });
}

// ---------- Escribir ----------
await rm(OUT, { recursive: true, force: true });
await mkdir(OUT, { recursive: true });
await cp(new URL("assets/", SRC), new URL("assets/", OUT), { recursive: true });
if (T.files.length) { await mkdir(new URL("t/", OUT), { recursive: true }); for (const f of T.files) { try { await cp(new URL(f, T.dir), new URL(`t/${f}`, OUT)); } catch {} } }
await cp(new URL("assets/icon-192.png", SRC), new URL("favicon.ico", OUT));
const MANI = (lg, name, description, sc) => { const pre = lg === "es" ? "/" : `/${lg}/`; return JSON.stringify({ id: "/", name, short_name: "RadarFPV", description, start_url: `${pre}?app=1`, scope: "/", related_applications: [{ platform: "webapp", url: `${SITE_URL}/${lg === "es" ? "app" : `app-${lg}`}.webmanifest` }], display: "standalone", background_color: "#0a0c10", theme_color: "#121418", lang: lg, categories: ["shopping"], icons: [192, 512].map((n) => ({ src: `/assets/icon-${n}.png`, sizes: `${n}x${n}`, type: "image/png", purpose: "any" })).concat([{ src: "/assets/icon-mask.png", sizes: "512x512", type: "image/png", purpose: "maskable" }]), shortcuts: [[sc[0], `${pre}#ofertas`], [sc[1], `${pre}buscar/`], [sc[2], `${pre}favoritos/`]].map(([name, url]) => ({ name, url })) }); };
for (const [lg, ...x] of [
  ["es", "RadarFPV: chollos de drones y FPV", "Ofertas y precios de drones y material FPV en más de 100 tiendas de Europa.", ["Ofertas", "Comparar precios", "Mis favoritos"]],
  ["en", "RadarFPV: drone and FPV deals", "Drone and FPV deals and prices in more than 100 European shops.", ["Deals", "Compare prices", "My favourites"]],
  ["fr", "RadarFPV : bons plans drones et FPV", "Offres et prix drones et FPV dans plus de 100 boutiques européennes.", ["Offres", "Comparer les prix", "Mes favoris"]],
  ["de", "RadarFPV: Drohnen- und FPV-Angebote", "Angebote und Preise für Drohnen und FPV in über 100 europäischen Shops.", ["Angebote", "Preise vergleichen", "Meine Favoriten"]],
  ["it", "RadarFPV: offerte droni e FPV", "Offerte e prezzi di droni e FPV in oltre 100 negozi europei.", ["Offerte", "Confronta prezzi", "I miei preferiti"]],
  ["pt", "RadarFPV: promoções de drones e FPV", "Promoções e preços de drones e FPV em mais de 100 lojas europeias.", ["Promoções", "Comparar preços", "Os meus favoritos"]],
]) await writeFile(new URL(lg === "es" ? "app.webmanifest" : `app-${lg}.webmanifest`, OUT), MANI(lg, ...x));
// Direcciones antiguas que Google aún visita: llevan a la página que las sustituye
const REDIR = { "ofertas/fpv/cargadores-y-taller": "ofertas/fpv/basicos-para-pilotos", "precio/happymodel-ep2-elrs": "precio/happymodel-ep1-elrs", "precio/toolkitrc-m6ac": "precio/toolkitrc-m7", "precio/qidi-plus4": "precio/qidi-q2", "precio/tattu-r-line-v5-1400mah-6s": "precio/tattu-r-line-1400mah-6s", "precio/qidi-x-max-3": "precio/qidi-q2" };
for (const [de, a] of Object.entries(REDIR)) {
  if (pages.some((p) => p.path === de)) continue;
  const to = pages.some((p) => p.path === a) ? a : a.split("/")[0] === "precio" ? "precio" : "", up = "../".repeat(depth(de)) + (to ? to + "/" : "");
  await mkdir(new URL(`${de}/`, OUT), { recursive: true });
  await writeFile(new URL(`${de}/index.html`, OUT), `<!DOCTYPE html>\n<html lang="es"><head><meta charset="utf-8"><title>RadarFPV</title><meta http-equiv="refresh" content="0; url=${up}"><link rel="canonical" href="${SITE_URL}/${to ? to + "/" : ""}"></head><body><a href="${up}">RadarFPV</a></body></html>`);
}
// Datos que la web lee en el navegador: se sirven desde radarfpv.com (sin pedir nada a GitHub ni a otros servidores)
await mkdir(new URL("data/", OUT), { recursive: true });
for (const f of ["normativa.json"]) { try { await cp(new URL(`data/${f}`, ROOT), new URL(`data/${f}`, OUT)); } catch {} }
{
  const S = [], sk = new Map(), K = [], kk = new Map();
  const at = (arr, map, key, val) => { if (!map.has(key)) { map.set(key, arr.length); arr.push(val); } return map.get(key); };
  const d = ALL.map((x) => [x.title, x.url, pic(x)?.src || "", x.price, x.was, x.discount, at(S, sk, JSON.stringify([x.store, x.shipping, x.ships]), [x.store, x.shipping, x.ships || 0]), at(K, kk, x.section + x.sub, [x.section, x.sub]), (x.also || []).length ? 1 : 0, x.lowest ? 1 : 0, x.tag || 0, String(x.firstSeen || "").slice(0, 16), +(x.score || 0).toFixed(1), x.mk ? 1 : 0]);
  await writeFile(new URL("data/ofertas.json", OUT), JSON.stringify({ u: UPDATED, s: S, k: K, d }));
  await writeFile(new URL("data/modelos.json", OUT), JSON.stringify(PRICE_PAGES.map((o) => [o.m.n, o.sl, o.m.q, o.lo[1], o.shops, o.m.x || 0])));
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
const lastmod = (p) => p.mod || (p.path === "normativa" ? norma.reviewed : p.path === "" || /^(ofertas|marcas|buscar|noticias|precio$)/.test(p.path) ? UPDATED.slice(0, 10) : "");
await writeFile(new URL("sitemap.xml", OUT), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.filter((p) => !p.noindex).map((p) => `<url><loc>${SITE_URL}/${p.path ? p.path + "/" : ""}</loc>${lastmod(p) ? `<lastmod>${lastmod(p)}</lastmod>` : ""}</url>`).join("\n")}\n</urlset>\n`);
await writeFile(new URL("robots.txt", OUT), `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /favoritos/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`);
// Clave de IndexNow (Bing, Yandex, Seznam…): avisamos de los cambios en cuanto se publican
await writeFile(new URL("0ddd77a62e3c76e6b475fbb2f50947f0.txt", OUT), "0ddd77a62e3c76e6b475fbb2f50947f0");
const langs = await buildLanguages({ OUT, SRC, SITE_URL, PREVIEW });
console.log(`Idiomas: ${langs.join(", ")}`);
console.log(`Web generada: ${pages.length} páginas (${subPages.length} subcategorías FPV) en ${OUT.pathname}`);
