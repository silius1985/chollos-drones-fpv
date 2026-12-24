// Promociones de las tiendas: regalos por compra, códigos de descuento, envío gratis, 2x1… Se leen de los avisos que cada
// tienda pone en su portada (barra superior, banners y ventanas), una página por tienda y solo si su robots.txt lo permite.
import { readFile, writeFile } from "node:fs/promises";
import { SOURCES, SHIPS } from "./sources.mjs";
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
const SHIP = /\b(free (\w+ )?(shipping|delivery)|envio gratis|envios? gratuitos?|(livraison|port|frais de port) (gratuite?|offerte?s?)|kostenlosen? versand|spedizion[ei] (in [^.]{0,20})?gratuit[ae]|spedizione gratis|versandkostenfrei|kostenlose[rn]? versand|gratis ?versand|gratis verzending|spedizione gratuita|doprava zdarma|darmowa (dostawa|wysylka)|gratis (frakt|fragt|levering)|livrare gratuita|nemokamas pristatymas|bezmaksas piegade|ingyenes szallitas|postovne zadarmo|besplatna dostava)\b/;
const SALE = /\b(black friday|cyber (monday|week)|christmas|xmas|navidad|navidena|noel|weihnacht\w*|natale|vanoc\w*|vianoc\w*|swiat\w*|kaled\w*|joulu|jul(en|e|e?rea)?|new year|ano nuevo|rebajas|soldes|sale|promo(tion|cion|zione)?s?|rabat\w*|rabatt\w*|korting|sconto|sconti|slev\w+|zlav\w+|znizk\w*|descuento|discount|remise|reduction|off|save|ahorra)\b/;
// Ruido: cuentas, boletines, cookies, textos legales, fichas de producto…
const NOISE = /\b(cookie|cookies|newsletter|subscri\w+|suscri\w+|abonn\w*|discord|membership|congratulations|unlocked|spend [^.]{0,14}more|noch [^.]{0,14}aus|gift ?cards?|gift (certificates?|finder|guide|ideas?)|tarjetas? (de )?regalo|certificados? de regalo|cheques? cadeaux?|cartes? cadeaux?|idees? cadeaux?|geschenk(gutschein\w*|karte\w*|ideen?)|idee regalo|buon[oi] regalo|cadeaubon\w*|gavekort|presentkort|na prezent|jaki prezent|darkov\w+|anmeld\w*|iscriv\w*|sign ?up|log ?in|register|registr\w*|password|contrasena|privacy|privacidad|datenschutz|terms|condiciones generales|widerruf|returns?|devoluci\w+|retour|warranty|garantia|garantie|qr ?code|source code|zip ?code|postal|postcode|code promo \?|have a (coupon|code)|enter (your )?(coupon|code)|apply|aplicar|einlosen|tax|incl|vat|btw|mwst|iva|dph|pvm|reviews?|rating|satisfied|customers|positive|financ\w+|klarna|interest|zinsen|battery|charge|efficien\w+|faster|lighter|brightness|carbon|throttle|humidity|zoom|affiliate|loyalty|points|bodov|punkt\w*)\b/;
const AMT = /(?:(€|\$|£)\s?(\d{2,4})(?:[.,]\d{2})?|(\d{2,4})(?:[.,]\d{2})?\s?(€|\$|£|eur\b|euros?\b|zł|kč|kr\b|lei\b))/i;
const kind = (t) => {
  const n = nrm(t);
  if (SHIP.test(n)) return AMT.test(t) || /\b(all orders|todos los pedidos|toutes? (les )?commandes?|alle bestellungen|worldwide)\b/.test(n) ? "envio" : "";
  if (GIFT.test(n)) return "regalo";
  if (CODE.test(n) && (PCT.test(n) || AMT.test(t))) return "codigo";
  if (MULTI.test(n)) return "pack";
  if (PCT.test(n) && SALE.test(n) && !/first order|primer pedido|premiere commande|erste bestellung|primo ordine/.test(n)) return "rebaja";
  return "";
};
// Datos sueltos de la frase, para poder escribirla clara en cualquier idioma
export function facts(t) {
  const n = nrm(t), o = {}, pc = [...t.matchAll(/(\d{1,2}) ?%/g)].map((m) => +m[1]).filter((x) => x >= 3), a = t.match(AMT);
  if (pc.length) { o.pct = Math.max(...pc); if (/\b(up to|hasta( un| el)?|bis zu|jusqu.{0,3}|fino al?|az|do|tot|upp till|op til|iki)\s*-?\s*\d{1,2} ?%/.test(n) || pc.length > 1) o.upto = 1; }
  if (a) { o.min = +(a[2] || a[3]); o.cur = /\$/.test(a[1] || a[4]) ? "$" : /£/.test(a[1] || a[4]) ? "£" : /zł/i.test(a[4] || "") ? "zł" : /kč/i.test(a[4] || "") ? "Kč" : /kr/i.test(a[4] || "") ? "kr" : /lei/i.test(a[4] || "") ? "lei" : "€"; }
  const c = t.match(/(?:c[oó]digo|\bcode|coupon|cup[oó]n|codice|gutschein(?:code)?|rabattcode|kortingscode|\bk[oó]d|kupon)(\s*[:=»"“'-]+\s*|\s+)([A-Za-z0-9_-]{3,20})\b/i);
  if (c && (/[:=]/.test(c[1]) || /^[A-Z0-9_-]+$/.test(c[2])) && !/^\d{1,2}$/.test(c[2])) o.code = c[2];
  if (/christmas|xmas|navid|noel|weihnacht|natale|kerst|vanoc|vianoc|swiat|kaled|joulu|\bjul/.test(n)) o.ev = "navidad"; else if (/black friday/.test(n)) o.ev = "black"; else if (/cyber/.test(n)) o.ev = "cyber"; else if (/new year|ano nuevo|neujahr|nouvel an/.test(n)) o.ev = "nuevo";
  return o;
}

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
// Regalos a elegir (módulo «Free Gifts» de WooCommerce, como en Torvol): qué productos dan regalo y entre cuáles se elige
async function giftRules(j, html, prev) {
  if (!/fgf-eligible-gifts-modal-\d+/.test(html)) return [];
  if (prev?.length && NOW - new Date(prev[0].deep || 0) < 20 * 36e5) return prev; // una vez al día basta
  const pr = JSON.parse((await get(new URL("/wp-json/wc/store/v1/products?per_page=100", j.url).href, "application/json", j.cookie)).txt).filter((p) => +p.prices?.price > 3000).slice(0, 25), rules = new Map();
  for (const p of pr) {
    let h; try { h = (await get(p.permalink, undefined, j.cookie)).txt; } catch { continue; }
    await new Promise((r) => setTimeout(r, 900));
    // solo cuenta si la propia ficha ofrece «View Gifts» (no los productos relacionados), con la frase y la lista de ese regalo
    const tr = h.match(/<a[^>]*fgf-eligible-gifts-popup-trigger[^>]*href=["']#fgf-eligible-gifts-modal-(\d+)["']/); if (!tr || tr.index > h.search(/class="[^"]*related-and-upsells|class="[^"]*\brelated products/) && h.search(/class="[^"]*related-and-upsells|class="[^"]*\brelated products/) > 0) continue;
    const id = tr[1], say = clean(h.slice(Math.max(0, tr.index - 700), tr.index).replace(/^[\s\S]*<p\b[^>]*>/, "")).replace(/[\s—–-]+$/, "");
    const at = h.search(new RegExp(`id=["']fgf-eligible-gifts-modal-${id}["']`)), rest = at < 0 ? "" : h.slice(at + 40), next = rest.search(/id=["']fgf-eligible-gifts-modal-\d+["']/), box = next > 0 ? rest.slice(0, next) : rest.slice(0, 16000);
    const gifts = [...new Set([...box.matchAll(/<h5[^>]*>([\s\S]*?)<\/h5>/g)].map((m) => clean(m[1])))].filter((g) => g.length > 2 && g.length < 70).slice(0, 8);
    if (gifts.length < 1) continue;
    const g = rules.get(id) || { gifts, buy: [], say }; g.buy.push([clean(p.name), +p.prices.price / 100, p.permalink]); rules.set(id, g);
  }
  return [...rules.values()].map((g) => ({ store: j.name, country: j.country, home: j.url, kind: "regalo", text: g.say.length > 15 && g.say.length < 230 ? g.say.replace(/\s*\([^)]*\)/g, "") : `${g.buy.map((b) => b[0]).join(", ")} → ${g.gifts.join(" / ")}`, url: g.buy[0][2], z: 1, buy: g.buy, gifts: g.gifts, deep: NOW.toISOString() }));
}
let old = { items: [] }; try { old = JSON.parse(await readFile(OUT, "utf8")); } catch {}
const oldBy = (st, f = () => true) => old.items.filter((x) => x.store === st && f(x));
const list = SOURCES.filter((s) => (s.base || s.url) && !s.off);
const byHost = new Map(); for (const s of list) { const u = new URL(s.home || s.base || s.url), h = u.host.replace(/^www\./, "") + u.pathname; if (!byHost.has(h)) byHost.set(h, { name: s.name, url: u.href, country: s.country || "", cookie: s.cookie, ships: SHIPS[new URL(u).host.replace(/^www\./, "")] || s.ships || null }); }
const jobs = [...byHost.values()], res = []; let ok = 0, bad = [];
await Promise.all(Array.from({ length: 10 }, async () => {
  for (let j; (j = jobs.shift()); ) {
    try {
      let rb = ""; try { rb = (await get(new URL("/robots.txt", j.url).href, "text/plain")).txt; } catch {}
      if (!/<html/i.test(rb) && !robotsAllows(rb, new URL(j.url).pathname)) { bad.push(`${j.name}: robots.txt`); continue; }
      const p = await get(j.url, undefined, j.cookie); ok++;
      const f = readPage(p.txt).map((x) => { let u = j.url; try { const y = new URL(dec(x.href), p.url); if (/^https?:$/.test(y.protocol) && x.href && !x.href.startsWith("#")) u = y.href; } catch {} return { store: j.name, country: j.country, home: j.url, kind: x.k, text: x.t, url: u, z: x.z }; });
      let gift = []; try { gift = await giftRules(j, p.txt, oldBy(j.name, (x) => x.deep)); } catch (e) { bad.push(`${j.name} regalos: ${e.message}`); gift = oldBy(j.name, (x) => x.deep); }
      // de cada tienda, lo mejor de cada tipo: con código o importe, con enlace propio y frase corta
      const pick = [...gift]; const sc = (x) => (facts(x.text).code ? 4 : 0) + (facts(x.text).min ? 2 : 0) + (x.url !== j.url ? 2 : 0) + (x.text.length < 110 ? 1 : 0) + (facts(x.text).pct || 0) / 100;
      for (const [k, max] of [["regalo", 2], ["codigo", 2], ["rebaja", 2], ["pack", 1], ["envio", 1]]) { const used = new Set(); for (const x of f.filter((x) => x.kind === k && !(k === "regalo" && x.text.length > 130)).sort((a, b) => sc(b) - sc(a))) { const F = facts(x.text), key = k === "regalo" ? nrm(x.text).split(" ").slice(0, 2).join(" ") : F.code || F.pct || "x"; if (used.size >= max || used.has(key)) continue; used.add(key); pick.push(x); } }
      res.push(...pick.map((x) => ({ ...x, ships: j.ships || undefined })));
    } catch (e) { bad.push(`${j.name}: ${e.message}`); res.push(...oldBy(j.name, (x) => NOW - new Date(x.seen) < 3 * 864e5).map((x) => ({ ...x, viejo: 1 }))); }
  }
}));
console.log(`Portadas leídas: ${ok}/${byHost.size} · promociones encontradas: ${res.length}`);
// Cuándo se vio por primera vez y traducción al español (MyMemory, gratuito: solo se envía la frase de la tienda)
const key = (x) => `${x.store}|${x.kind}|${x.text}`, O = new Map(old.items.map((x) => [key(x), x]));
let tr = 0;
const items = res.map((x) => { const { z, viejo, ...y } = x, o = O.get(key(x)); return { ...y, ...facts(x.gifts ? "" : x.text), es: o?.es || undefined, first: o?.first || NOW.toISOString(), seen: viejo ? x.seen : NOW.toISOString() }; });
for (const x of items) {
  if (x.es || x.kind === "envio" || tr >= 40 || /[¿¡ñ]|\b(envío|desde|compra|hasta|regalo|código)\b/i.test(x.text)) continue;
  try { tr++; const j = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(x.text.replace(/\p{Extended_Pictographic}/gu, "").trim())}&langpair=Autodetect|es`, { signal: AbortSignal.timeout(12000) }).then((r) => r.json()); const t = clean(j?.responseData?.translatedText || ""); if (j?.responseStatus == 200 && t && !/MYMEMORY|QUERY LENGTH|INVALID/i.test(t)) x.es = t.slice(0, 240); } catch {}
}
const ORDER = { regalo: 0, codigo: 1, pack: 2, rebaja: 3, envio: 4 };
items.sort((a, b) => ORDER[a.kind] - ORDER[b.kind] || (b.pct || 0) - (a.pct || 0) || a.store.localeCompare(b.store));
if (ok >= 20) await writeFile(OUT, JSON.stringify({ updated: NOW.toISOString(), read: ok, items }, null, 1) + "\n"); // si casi nada responde, se queda lo anterior
if (DEBUG) { for (const x of items) console.log(`@@ ${JSON.stringify({ ...x, home: undefined, ships: undefined, first: undefined, seen: undefined })}`); console.log("## " + bad.join(" ; ")); }
