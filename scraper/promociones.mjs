// Promociones de las tiendas: regalos por compra, códigos de descuento, envío gratis, 2x1… Se leen de los avisos que cada
// tienda pone en su portada (barra superior, banners y ventanas), una página por tienda y solo si su robots.txt lo permite.
import { readFile, writeFile } from "node:fs/promises";
import { SOURCES } from "./sources.mjs";
import { robotsAllows } from "./promo.mjs";
const UA = "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com/anunciate/#tiendas)";
const OUT = new URL("../data/promociones.json", import.meta.url);
const DEBUG = process.argv.includes("--ver");
const NOW = new Date();
const ENTS = { amp: "&", quot: '"', apos: "'", nbsp: " ", euro: "€", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", ndash: "–", mdash: "—", hellip: "…", eacute: "é", egrave: "è", agrave: "à", auml: "ä", ouml: "ö", uuml: "ü", szlig: "ß", pound: "£", bull: "•", middot: "·" };
const dec = (s) => String(s || "").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => ENTS[n.toLowerCase()] ?? " ");
const clean = (s) => dec(dec(String(s || "").replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, " "))).replace(/[\u200b-\u200f\ufeff\u00ad]/g, "").replace(/\s+/g, " ").trim();
const nrm = (s) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ł/g, "l");

// Qué tipo de promoción es, en los idiomas de las tiendas
const GIFT = /\b(free (\w+ ){0,3}(gift|item|product|bag|case|strap|t-?shirt|sticker)s?|(free|surprise|mystery) gift|gifts? (with|for) (every|each|your|any)|(choose|pick|get|receive) (a|your|one|an?) (\w+ )?(free )?gift|regalo|de regalo|obsequio|cadeau|offert(e|s)? (pour|des|a partir)|geschenk|gratisartikel|gratis dazu|omaggio|in regalo|cadeautje|darek|darmowy prezent|prezent|gratis (gift|product)|brinde|dovana|gava|davana)\b/;
const CODE = /\b(code|codigo|cupon|coupon|promo ?code|gutschein(code)?|rabattcode|codice|kod( rabatowy)?|kupon|kodas|rabattkod|rabatkode|kortingscode|slevov\w+ kod|zlavov\w+ kod)\b/;
const PCT = /(^|[^\d.,])(-? ?\d{1,2}) ?%/;
const MULTI = /\b(2 ?x ?1|3 ?x ?2|buy (one|two|\d)[^.]{0,30}(get|save)|second[ao]? unidad|2nd|achete\w* [^.]{0,20}offert)\b/;
const SHIP = /\b(free (\w+ )?(shipping|delivery)|envio gratis|envios? gratuitos?|(livraison|port|frais de port) (gratuite?|offerte?s?)|versandkostenfrei|kostenlose[rn]? versand|gratis ?versand|gratis verzending|spedizione gratuita|doprava zdarma|darmowa (dostawa|wysylka)|gratis (frakt|fragt|levering)|livrare gratuita|nemokamas pristatymas|bezmaksas piegade|ingyenes szallitas|postovne zadarmo|besplatna dostava)\b/;
const SALE = /\b(black friday|cyber (monday|week)|christmas|xmas|navidad|navidena|noel|weihnacht\w*|natale|vanoc\w*|vianoc\w*|swiat\w*|kaled\w*|joulu|jul(en|e|e?rea)?|new year|ano nuevo|rebajas|soldes|sale|promo(tion|cion|zione)?s?|rabat\w*|rabatt\w*|korting|sconto|sconti|slev\w+|zlav\w+|znizk\w*|descuento|discount|remise|reduction|off|save|ahorra)\b/;
// Ruido: cuentas, boletines, cookies, textos legales, fichas de producto…
const NOISE = /\b(cookie|cookies|newsletter|subscri\w+|suscri\w+|abonne\w*|anmeld\w*|iscriv\w*|sign ?up|log ?in|register|registr\w*|password|contrasena|privacy|privacidad|datenschutz|terms|condiciones generales|widerruf|returns?|devoluci\w+|retour|warranty|garantia|garantie|qr ?code|source code|zip ?code|postal|postcode|code promo \?|have a (coupon|code)|enter (your )?(coupon|code)|apply|aplicar|einlosen|tax|incl|vat|btw|mwst|iva|dph|pvm|reviews?|rating|satisfied|customers|positive|financ\w+|klarna|interest|zinsen|battery|charge|efficien\w+|faster|lighter|brightness|carbon|throttle|humidity|zoom|affiliate|loyalty|points|bodov|punkt\w*)\b/;
const kind = (t) => { const n = nrm(t); if (GIFT.test(n)) return "regalo"; if (CODE.test(n) && (PCT.test(n) || /\d ?(€|eur|euro)/.test(n))) return "codigo"; if (MULTI.test(n)) return "pack"; if (SHIP.test(n)) return "envio"; if (PCT.test(n) && SALE.test(n)) return "rebaja"; return ""; };

// Trozos de la portada donde se anuncian promociones: barra superior, avisos y banners; en el resto, solo frases cortas y claras
const ZONE = /announce|top-?bar|topbar|promo|banner|notice|marquee|ticker|usp|hero|slide|popup|pop-up|modal|header-?(message|text|top)|store-?notice|infobar|info-bar|alert|shipping-bar|free-?gift|countdown|highlight|benefit/i;
export function readPage(html) {
  html = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|svg|select|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const out = [], seen = new Set(), stack = [];
  // recorre las etiquetas apuntando en qué zonas estamos y agrupa el texto por bloque
  let buf = "", href = "";
  const VOID = /^(img|br|hr|input|meta|link|source|area|base|col|embed|wbr|track|param)$/i, INL = /^(a|b|i|em|strong|span|u|small|font|mark|sup|sub|br|img|bdi|bdo|time|label)$/i;
  const flush = () => {
    const t = clean(buf); buf = ""; if (t.length < 10 || t.length > 230) return;
    const k = kind(t), n = nrm(t); if (!k || NOISE.test(n) || seen.has(n)) return; seen.add(n);
    const zone = stack.some((s) => s.z), prod = stack.some((s) => s.p);
    if (prod) return; if (!zone && k !== "regalo" && k !== "codigo") return;
    out.push({ k, t, href: href || "", z: zone ? 1 : 0 });
  };
  for (const m of html.matchAll(/<(\/?)([a-z][a-z0-9-]*)\b([^>]*)>|([^<]+)/gi)) {
    if (m[4] != null) { buf += m[4]; continue; }
    const tag = m[2].toLowerCase(), end = m[1] === "/";
    if (!INL.test(tag)) { flush(); if (!end) href = ""; }
    if (tag === "a" && !end) href = (m[3].match(/href="([^"]+)"/i) || [])[1] || "";
    if (tag === "img" && !end) { const alt = (m[3].match(/alt="([^"]{12,200})"/i) || [])[1]; if (alt) { const keep = buf; buf = alt; flush(); buf = keep; } }
    if (VOID.test(tag) || m[3].endsWith("/")) continue;
    if (!end) { const c = (m[3].match(/(?:class|id)="([^"]*)"/gi) || []).join(" "); stack.push({ tag, z: ZONE.test(c), p: /product-?(card|item|miniature|box|tile|grid)|\bproduct\b|card-product|js-product|price-?item|\bproducts?\b/i.test(c) }); }
    else { for (let i = stack.length - 1; i >= 0; i--) if (stack[i].tag === tag) { stack.length = i; break; } }
  }
  flush();
  return out;
}
async function get(url, accept = "text/html,application/xhtml+xml", cookie) {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: accept, "Accept-Language": "es-ES,es;q=0.9,en;q=0.7", ...(cookie ? { Cookie: cookie } : {}) }, redirect: "follow", signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`); return { txt: await r.text(), url: r.url };
}
const list = SOURCES.filter((s) => (s.base || s.url) && !s.off);
const byHost = new Map(); for (const s of list) { const u = new URL(s.home || s.base || s.url), h = u.host.replace(/^www\./, "") + u.pathname; if (!byHost.has(h)) byHost.set(h, { name: s.name, url: u.href, country: s.country || "", cookie: s.cookie }); }
const jobs = [...byHost.values()], res = []; let ok = 0, bad = [];
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let j; (j = jobs.shift()); ) {
    try {
      let rb = ""; try { rb = (await get(new URL("/robots.txt", j.url).href, "text/plain")).txt; } catch {}
      if (!/<html/i.test(rb) && !robotsAllows(rb, new URL(j.url).pathname)) { bad.push(`${j.name}: robots.txt`); continue; }
      const p = await get(j.url, undefined, j.cookie); ok++;
      const f = readPage(p.txt).map((x) => { let u = j.url; try { const y = new URL(dec(x.href), p.url); if (/^https?:$/.test(y.protocol) && x.href && !x.href.startsWith("#")) u = y.href; } catch {} return { store: j.name, country: j.country, home: j.url, kind: x.k, text: x.t, url: u, z: x.z }; });
      res.push(...f);
    } catch (e) { bad.push(`${j.name}: ${e.message}`); }
  }
}));
console.log(`Portadas leídas: ${ok}/${byHost.size} · promociones encontradas: ${res.length}`);
if (DEBUG) { for (const r of res.sort((a, b) => a.kind.localeCompare(b.kind) || a.store.localeCompare(b.store))) console.log(`@@ ${r.kind} | ${r.store} | ${r.z} | ${r.text} | ${r.url}`); console.log("## " + bad.join(" ; ")); process.exit(0); }
