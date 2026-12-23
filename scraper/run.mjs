// Buscador de chollos de drones y FPV. Se ejecuta cada 4 h en GitHub Actions.
// Lee las tiendas de sources.mjs, guarda el histórico de precios y publica data/deals.json.
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { createHmac } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { isActionCam, isCamAccessory, SOURCES, COMMERCIAL_BRANDS, DJI_FPV, EXCLUDE, TOY, FPV_SUB, DRONE_CTX, OBSOLETE, STABILIZED, ACCESSORY, OUTLET, TRENDING, FPV_BRANDS, SHIPS, WORLD, MODERN, OUTDATED, TOOLS_KEEP, TOOLS_DROP, isEssential } from "./sources.mjs";
import { PROMOS, readPromo } from "./promo.mjs";
import { GRANDES, readLists } from "./grandes.mjs";

const DATA = new URL("../data/", import.meta.url);
const MIN_DISCOUNT = 10;          // % mínimo sobre el precio de antes
const HISTORY_DAYS = 60;
const UA = "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com/anunciate/#tiendas)";
const now = new Date();
const log = [];

// Tiendas que cambian la moneda según el país: se les pide el precio en euros para España, como lo ve un comprador de aquí
const COOKIES = Object.fromEntries(SOURCES.filter((s) => s.cookie).map((s) => [new URL(s.base).host, s.cookie]));
async function get(url, asJson = false) {
  const ck = COOKIES[new URL(url).host];
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: asJson ? "application/json" : "text/html", ...(ck ? { Cookie: ck } : {}) }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`);
  return asJson ? res.json() : res.text();
}

const num = (s) => {
  if (s == null) return NaN;
  let t = String(s).replace(/[^\d.,]/g, "");
  if (t.includes(",") && t.lastIndexOf(",") > t.lastIndexOf(".")) t = t.replace(/\./g, "").replace(",", ".");
  else t = t.replace(/,/g, "");
  return parseFloat(t);
};
const ENTS = {amp:"&",quot:'"',apos:"'",nbsp:" ",lt:"<",gt:">",ndash:"–",mdash:"—",hellip:"…",rsquo:"’",lsquo:"‘",rdquo:"”",ldquo:"“",deg:"°",times:"×",euro:"€",reg:"®",trade:"™",copy:"©",aacute:"á",eacute:"é",iacute:"í",oacute:"ó",uacute:"ú",ntilde:"ñ",Aacute:"Á",Eacute:"É",Iacute:"Í",Oacute:"Ó",Uacute:"Ú",Ntilde:"Ñ",uuml:"ü",ouml:"ö",auml:"ä",Uuml:"Ü",Ouml:"Ö",Auml:"Ä",szlig:"ß",ccedil:"ç",egrave:"è",agrave:"à",ecirc:"ê",ocirc:"ô",acirc:"â",icirc:"î",ucirc:"û",euml:"ë",iuml:"ï",ograve:"ò",ugrave:"ù",igrave:"ì",Egrave:"È"};
const unent = (s) => { s = String(s ?? ""); for (let i = 0; i < 3 && /&(#x?[0-9a-f]+|[a-z]+);/i.test(s); i++) s = s.replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&([a-z]+);/gi, (m, n) => ENTS[n] ?? m); return s.replace(/\s+/g, " ").trim(); };
const decode = (s) => unent(String(s ?? "").replace(/<[^>]+>/g, ""));

// Catálogo completo (todos los productos, en oferta o no) para el comparador de precios
const CATALOG = [];
const BEST = new Map();   // url -> puesto en la lista de más vendidos de su tienda
const NEWP = new Set();   // url de productos publicados hace menos de 45 días
const OLDP = new Set();   // url de productos publicados hace más de 2 años (suelen ser modelos superados)
const cleanUrl = (u) => String(u || "").replace(/[?#].*$/, "").replace(/\/$/, "");
const MAX_CATALOG_PER_STORE = 5000;

// ---------- Adaptadores por tipo de tienda ----------
// Tiendas de una sola marca que no la ponen en el nombre del producto
const conMarca = (src, t) => src.brand && !t.toLowerCase().includes(src.brand.toLowerCase()) ? `${src.brand} ${t}` : t;
async function woo(src) {
  const out = [];
  await wooBest(src);
  for (let page = 1; page <= 10; page++) {
    const list = await get(`${src.base}/wp-json/wc/store/v1/products?on_sale=true&per_page=100&page=${page}`, true);
    if (!Array.isArray(list) || !list.length) break;
    for (const p of list) {
      const d = 10 ** (p.prices?.currency_minor_unit ?? 2);
      out.push({
        title: conMarca(src, decode(p.name)), url: p.permalink, image: p.images?.[0]?.src || "",
        price: +p.prices.price / d, was: +p.prices.regular_price / d, currency: p.prices.currency_code || "EUR",
        inStock: p.is_in_stock !== false, cats: (p.categories || []).map((c) => c.name).join(" "),
      });
    }
    if (list.length < 100) break;
  }
  return out;
}

async function wooBest(src) {
  try {
    const list = await get(`${src.base}/wp-json/wc/store/v1/products?orderby=popularity&order=desc&per_page=60`, true);
    if (Array.isArray(list)) list.forEach((p, i) => { const u = cleanUrl(p.permalink); if (!BEST.has(u)) BEST.set(u, i + 1); });
  } catch {}
}

async function wooCatalog(src) {
  let n = 0;
  for (let page = 1; page <= 50 && n < MAX_CATALOG_PER_STORE; page++) {
    const list = await get(`${src.base}/wp-json/wc/store/v1/products?per_page=100&page=${page}&stock_status=instock`, true);
    if (!Array.isArray(list) || !list.length) break;
    for (const p of list) {
      const d = 10 ** (p.prices?.currency_minor_unit ?? 2);
      if (p.is_in_stock === false) continue;
      CATALOG.push({ src, title: conMarca(src, decode(p.name)), url: p.permalink, price: +p.prices.price / d, was: +p.prices.regular_price / d, currency: p.prices.currency_code || "EUR", cats: (p.categories || []).map((c) => c.name).join(" "), image: p.images?.[0]?.src || "" });
      n++;
    }
    if (list.length < 100) break;
  }
}

async function shopify(src) {
  const out = [];
  // Si no se puede saber la moneda de una tienda de fuera del euro, sus precios se descartan
  let currency = ["CZ", "PL", "HU", "RO", "SE", "DK"].includes(src.country) || src.world ? "DESCONOCIDA" : "EUR";
  try { currency = (await get(`${src.base}/cart.js`, true)).currency || currency; } catch {}
  for (const h of ["best-sellers", "bestsellers", "best-seller", "bestseller", "best-selling", "top-sellers", "mas-vendidos", "los-mas-vendidos", "meilleures-ventes", "bestseller-1", "topseller"]) {
    try {
      const { products } = await get(`${src.base}/collections/${h}/products.json?limit=60`, true);
      if (products?.length) { products.forEach((p, i) => { const u = cleanUrl(`${src.base}/products/${p.handle}`); if (!BEST.has(u)) BEST.set(u, i + 1); }); break; }
    } catch {}
  }
  for (let page = 1; page <= 20; page++) {
    const { products } = await get(`${src.base}${src.collection ? `/collections/${src.collection}` : ""}/products.json?limit=250&page=${page}`, true);
    if (!products?.length) break;
    for (const p of products) {
      if (src.skip && new RegExp(src.skip, "i").test(p.title)) continue;
      if (src.variant) p.variants = (p.variants || []).filter((x) => new RegExp(src.variant, "i").test(x.title)); // solo la opción que sale del almacén de la UE
      const vq = (x) => (src.variant && x?.id ? `?variant=${x.id}` : "");
      const avail = (p.variants || []).filter((x) => x.available && +x.price > 0).sort((a, b) => +a.price - +b.price)[0];
      if (Date.now() - new Date(p.published_at || p.created_at || 0).getTime() < 45 * 864e5) NEWP.add(cleanUrl(`${src.base}/products/${p.handle}`));
      else if (p.published_at && Date.now() - new Date(p.published_at).getTime() > 730 * 864e5) OLDP.add(cleanUrl(`${src.base}/products/${p.handle}`));
      if (avail) CATALOG.push({ src, title: decode(p.title), url: `${src.base}/products/${p.handle}${vq(avail)}`, price: +avail.price, was: +avail.compare_at_price || 0, currency, cats: `${p.product_type || ""} ${(p.tags || []).join(" ")} ${p.vendor || ""}`, image: p.images?.[0]?.src || "" });
      const v = p.variants?.find((x) => x.available && +x.compare_at_price > +x.price) || null;
      if (!v) continue;
      out.push({
        title: decode(p.title), url: `${src.base}/products/${p.handle}${vq(v)}`, image: p.images?.[0]?.src || "",
        price: +v.price, was: +v.compare_at_price, currency, inStock: true,
        cats: `${p.product_type || ""} ${(p.tags || []).join(" ")} ${p.vendor || ""}`,
      });
    }
    if (products.length < 250) break;
  }
  return out;
}

async function prestashop(src) {
  const out = [];
  for (const path of src.pages) {
    for (let page = 1; page <= 6; page++) {
      let html;
      try { html = await get(`${src.base}${path}${page > 1 ? `?page=${page}` : ""}`); } catch (e) { if (page === 1 && path === src.pages[0]) throw e; break; }
      const blocks = html.split(/<article[^>]*product-miniature/i).slice(1);
      if (!blocks.length) break;
      for (const b of blocks) {
        const link = b.match(/class="[^"]*product-title[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) || b.match(/<a[^>]*href="([^"]+)"[^>]*class="[^"]*product-title/i);
        const price = b.match(/class="(?:[^"]*\s)?price(?:\s[^"]*)?"[^>]*>([^<]+)</i);
        const was = b.match(/class="[^"]*regular-price[^"]*"[^>]*>([^<]+)</i);
        const img = b.match(/<img[^>]*(?:data-src|src)="([^"]+)"/i);
        if (!link || !price || !was) continue;
        const title = decode(link[2] || (b.match(/alt="([^"]+)"/i) || [])[1] || "");
        out.push({ title, url: link[1], image: img ? img[1] : "", price: num(price[1]), was: num(was[1]), currency: "EUR", inStock: !/out-of-stock|agotado|rupture/i.test(b), cats: "" });
      }
      if (!/rel="next"/i.test(html)) break;
    }
  }
  // Catálogo completo: todas las categorías de la tienda, para el comparador y para encontrar más rebajas
  const seen = new Set(out.map((o) => o.url));
  try {
    const home = await get(src.base + "/");
    const esc = src.base.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const cats = [...new Set([...home.matchAll(new RegExp(`href="(${esc}/(?:[a-z]{2}/)?\\d+-[a-z0-9-]+)"`, "gi"))].map((m) => m[1]))].slice(0, 80);
    let pages = 0;
    for (let i = 0; i < cats.length && pages < 600; i += 4) {
      await Promise.all(cats.slice(i, i + 4).map(async (cat) => {
        for (let page = 1; page <= 30 && pages < 600; page++) {
          let html; try { html = await get(`${cat}${page > 1 ? `?page=${page}` : ""}`); } catch { break; }
          pages++;
          const blocks = html.split(/<article[^>]*product-miniature/i).slice(1);
          if (!blocks.length) break;
          for (const b of blocks) {
            const link = b.match(/class="[^"]*product-title[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i);
            const price = b.match(/class="(?:[^"]*\s)?price(?:\s[^"]*)?"[^>]*>([^<]+)</i);
            if (!link || !price || seen.has(link[1])) continue;
            seen.add(link[1]);
            const was = b.match(/class="[^"]*regular-price[^"]*"[^>]*>([^<]+)</i);
            const img = b.match(/<img[^>]*(?:data-src|src)="([^"]+)"/i);
            const title = decode(link[2]); const p = num(price[1]); const inStock = !/out-of-stock|agotado|rupture|epuise|épuisé/i.test(b);
            if (!(p > 0) || !title) continue;
            if (inStock) CATALOG.push({ src, title, url: link[1], price: p, currency: "EUR", cats: "" });
            if (was && num(was[1]) > p) out.push({ title, url: link[1], image: img ? img[1] : "", price: p, was: num(was[1]), currency: "EUR", inStock, cats: "" });
          }
          if (!/rel="next"/i.test(html)) break;
        }
      }));
    }
    log.push(`    ${src.name}: catálogo de ${cats.length} categorías, ${pages} páginas`);
  } catch (e) { log.push(`    ${src.name}: sin catálogo completo (${e.message})`); }
  return out;
}

// ---------- Cualquier otra tienda (Shopware, Magento, PrestaShop, webs propias) ----------
// Lee el mapa de productos (sitemap) y los datos de producto que las tiendas publican para Google (schema.org).
const MAX_PAGES_PER_STORE = 8000;
const PRICE_OLD_RE = [
  /class="price-original"[^>]*>\s*([\d\s.,]+)\s*</i,
  /data-price-type="oldPrice"[^>]*data-price-amount="([\d.]+)"/i,
  /data-price-amount="([\d.]+)"[^>]*data-price-type="oldPrice"/i,
  /class="[^"]*(?:list-price|old-price|price-old|regular-price|was-price|price--compare|compare-at|strike|crossed|uvp|product-price-old|price-before|precio-anterior|prix-barre|streichpreis)[^"]*"[^>]*>\s*(?:<[^>]+>\s*)*([^<]*\d[^<]*)</i,
  /<(?:del|s)\b[^>]*>\s*(?:<[^>]+>\s*)*([^<]*\d[.,]\d{2}[^<]*)</i,
];
function ldProducts(html) {
  const out = [];
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    let j; try { j = JSON.parse(m[1].trim()); } catch { continue; }
    const walk = (o) => { if (!o || typeof o !== "object") return; if (Array.isArray(o)) return o.forEach(walk);
      const t = [].concat(o["@type"] || []); if (t.includes("Product") || t.includes("ProductGroup")) out.push(o);
      if (o["@graph"]) walk(o["@graph"]); if (o.hasVariant) walk(o.hasVariant); };
    walk(j);
  }
  return out;
}
const robotsCache = new Map();
async function robots(base) {
  if (robotsCache.has(base)) return robotsCache.get(base);
  let txt = ""; try { txt = await get(`${base}/robots.txt`); } catch {}
  const sitemaps = [...txt.matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
  let blockAll = false, ua = false;
  for (const line of txt.split(/\r?\n/)) {
    const l = line.trim().toLowerCase();
    if (l.startsWith("user-agent:")) ua = l.slice(11).trim() === "*" || l.includes("chollosdronesbot");
    else if (ua && /^disallow:\s*\/\s*$/.test(l)) blockAll = true;
  }
  const r = { sitemaps, blockAll }; robotsCache.set(base, r); return r;
}
async function getXml(url) {
  const res = await fetch(url, { headers: { "User-Agent": UA, Accept: "application/xml,text/xml,*/*" }, signal: AbortSignal.timeout(25000) });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const txt = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf).toString("utf8") : buf.toString("utf8");
  if (!/<(urlset|sitemapindex)/i.test(txt)) throw new Error("no es un sitemap");
  return txt;
}
async function productUrls(src) {
  const rb = await robots(src.base);
  if (rb.blockAll) throw new Error("la tienda no permite robots");
  const guesses = ["/sitemap.xml", "/sitemap_index.xml", "/sitemap-index.xml", "/1_index_sitemap.xml", "/sitemap.xml.gz", "/media/sitemap.xml", "/sitemap/sitemap.xml", "/product-sitemap.xml", "/sitemap_products_1.xml", "/sitemaps/sitemap.xml", "/pub/sitemap.xml"].map((p) => src.base + p);
  let queue = [...new Set([...rb.sitemaps, ...guesses])];
  const urls = []; const seen = new Set();
  for (let i = 0; i < queue.length && i < 60 && urls.length < 12000; i++) {
    let xml; try { xml = await getXml(queue[i]); } catch { continue; }
    const isIndex = /<sitemapindex/i.test(xml.slice(0, 2000));
    // Recorrido ligero del sitemap (sin cargar todas las coincidencias a la vez)
    const locs = []; const reLoc = /<loc>\s*(?:<!\[CDATA\[)?([^<\]]+?)(?:\]\]>)?\s*<\/loc>\s*(?:<lastmod>([^<]+)<\/lastmod>)?/gi; let mm;
    while ((mm = reLoc.exec(xml)) && locs.length < 15000) locs.push([null, mm[1], mm[2]]);
    xml = null;
    if (isIndex) {
      const subs = locs.map((m) => m[1]).filter((u) => !seen.has(u));
      subs.forEach((u) => seen.add(u));
      const prod = subs.filter((u) => /product|produkt|prodotti|producto|artikel|article|item/i.test(u));
      queue = queue.concat(prod.length ? prod : subs.filter((u) => !/categor|cms|blog|page|image|manufacturer|supplier|tag/i.test(u)));
    } else {
      for (const m of locs) {
        const u = m[1].trim();
        if (/\.(jpe?g|png|webp|gif|pdf)$/i.test(u) || /\/(blog|news|category|categoria|kategorie|cms|content|tag|brand|marca)s?\//i.test(u)) continue;
        urls.push({ u, d: m[2] || "" });
      }
    }
  }
  if (!urls.length) throw new Error("sin mapa de productos");
  urls.sort((a, b) => String(b.d).localeCompare(String(a.d)));   // primero lo más reciente
  return [...new Set(urls.map((x) => x.u))].slice(0, MAX_PAGES_PER_STORE);
}
// Catálogo completo de estas tiendas sin cargarlas de golpe: en cada búsqueda se leen como mucho
// SCHEMA_PER_RUN fichas por tienda (primero las nuevas y las más antiguas en caché) y el resto sale de la caché.
const SCHEMA_PER_RUN = 450, SCHEMA_TTL = 3 * 864e5, SCHEMA_MAX_AGE = 9 * 864e5;
const SCHEMA_VER = 2; // al mejorar el lector, las fichas leídas con la versión anterior se vuelven a leer
const CACHE_FILE = new URL("../.cache/schema.json", import.meta.url);
let SC = {};
try { SC = JSON.parse(await readFile(CACHE_FILE, "utf8")); } catch {}
function parseProduct(html) {
      let p = ldProducts(html)[0];
      if (!p) {   // sin JSON-LD: microdatos o metadatos de producto
        const pr = (html.match(/itemprop="price"[^>]*content="([\d.,]+)"/i) || html.match(/property="(?:product|og):price:amount"[^>]*content="([\d.,]+)"/i) || [])[1];
        const nm = (html.match(/property="og:title"[^>]*content="([^"]+)"/i) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1];
        if (!pr || !nm) return null;
        const cur = (html.match(/itemprop="priceCurrency"[^>]*content="([A-Z]{3})"/i) || html.match(/property="(?:product|og):price:currency"[^>]*content="([A-Z]{3})"/i) || [, "EUR"])[1];
        const av = /itemprop="availability"[^>]*(?:content|href)="[^"]*OutOfStock/i.test(html) ? "OutOfStock" : "InStock";
        const im = (html.match(/property="og:image"[^>]*content="([^"]+)"/i) || [])[1];
        p = { name: nm, image: im, offers: { price: pr, priceCurrency: cur, availability: av } };
      }
      const offers = [].concat(p.offers || (p.hasVariant ? [].concat(p.hasVariant).map((v) => v.offers).flat() : []) || []).flatMap((o) => o?.["@type"] === "AggregateOffer" ? [].concat(o.offers || o) : [o]).filter(Boolean);
      const of = offers.find((o) => /InStock|LimitedAvailability|OnlineOnly|PreSale/i.test(o.availability || "")) || offers[0];
      if (!of) return null;
      const price = num(of.price ?? of.lowPrice ?? of.priceSpecification?.price);
      if (!(price > 0)) return null;
      const inStock = !of.availability || /InStock|LimitedAvailability|OnlineOnly/i.test(of.availability);
      let was = 0;
      for (const ps of [].concat(of.priceSpecification || [])) if (/Strikethrough|ListPrice|SRP|MSRP/i.test(`${ps.priceType || ""}`)) was = Math.max(was, num(ps.price));
      if (!was) {
        // Solo en la ficha principal: fuera carruseles de relacionados, que traen sus propios precios tachados
        const main = html.split(/class="[^"]*(?:related|upsell|up-sell|crosssell|cross-sell|similar|recommend|recently|accessor)/i)[0];
        for (const re of PRICE_OLD_RE) { const m = main.match(re); if (m) { const v = num(m[1]); if (v > price && v < price * 4) { was = v; break; } } }
      }
      const title = decode(String(p.name || "")).slice(0, 200);
      const image = [].concat(p.image || [])[0]; const img = typeof image === "string" ? image : image?.url || "";
      const cats = `${p.category || ""} ${p.brand?.name || p.brand || ""}`;
      return [title, price, was, of.priceCurrency || "EUR", inStock ? 1 : 0, img, cats];
}
async function schema(src) {
  const urls = await productUrls(src);
  const now = Date.now();
  const todo = urls.filter((u) => !SC[u] || SC[u].v !== SCHEMA_VER || now - SC[u].t > SCHEMA_TTL).sort((x, y) => (SC[x]?.t || 0) - (SC[y]?.t || 0)).slice(0, SCHEMA_PER_RUN);
  let fetched = 0;
  for (let i = 0; i < todo.length; i += 5) {
    await Promise.all(todo.slice(i, i + 5).map(async (url) => {
      let html; try { html = await get(url); } catch { return; }
      fetched++;
      const r = parseProduct(html);
      // Si la tienda baja el precio, guardamos el anterior: es una rebaja real aunque ella no la anuncie (dura 14 días)
      const old = SC[url], keep = old?.drop && now - old.drop.t < 14 * 864e5 && r && r[1] < old.drop.was * 0.97 ? old.drop : null;
      const drop = old?.r && r && old.r[3] === r[3] && r[1] <= old.r[1] * 0.9 && r[1] >= old.r[1] * 0.3 ? { was: old.r[1], t: now } : keep;
      SC[url] = { t: now, r, v: SCHEMA_VER, ...(drop ? { drop } : {}) };
    }));
  }
  const out = []; let known = 0;
  for (const url of urls) {
    const c = SC[url]; if (!c || !c.r || now - c.t > SCHEMA_MAX_AGE) continue;
    known++;
    let [title, price, was, currency, inStock, image, cats] = c.r;
    if (!(was > price) && c.drop && now - c.drop.t < 14 * 864e5 && c.drop.was > price) was = c.drop.was;
    if (inStock) CATALOG.push({ src, title, url, price, was, currency, cats, image });
    if (was > price) out.push({ title, url, image, price, was, currency, inStock: !!inStock, cats });
  }
  if (!known && !fetched) throw new Error("sin datos de producto legibles");
  log.push(`    ${src.name}: ${urls.length} productos en su mapa, ${known} leídos (${todo.length} actualizados ahora)`);
  if (!known) throw new Error("sin datos de producto legibles");
  return out;
}

async function auto(src) {
  try { const r = await shopify(src); src.detected = "shopify"; return r; } catch (e1) {
    try { const r = await woo(src); src.detected = "woo"; return r; } catch (e2) {
      try { const r = await schema(src); src.detected = "schema"; return r; } catch (e3) { throw new Error(`no se puede leer (${String(e3.message).slice(0, 60)})`); }
    }
  }
}


// ---------- AliExpress (API oficial de afiliados) ----------
// Solo productos que salen de un almacén de la UE hacia España; al precio se le suma el envío.
// Necesita los secretos ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET y ALIEXPRESS_TRACKING_ID.
const CNAME = { ES: "España", PT: "Portugal", FR: "Francia", DE: "Alemania", IT: "Italia", NL: "Países Bajos", BE: "Bélgica", PL: "Polonia", CZ: "Chequia" };
const EU = new Set(["ES","PT","FR","DE","IT","NL","BE","LU","AT","IE","DK","SE","FI","PL","CZ","SK","SI","HR","HU","RO","BG","GR","CY","MT","EE","LV","LT"]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function aliCall(method, params) {
  const { ALIEXPRESS_APP_KEY: key, ALIEXPRESS_APP_SECRET: secret } = process.env;
  const p = { app_key: key, method, sign_method: "sha256", timestamp: String(Date.now()), format: "json", v: "2.0", ...params };
  const base = Object.keys(p).sort().map((k) => k + p[k]).join("");
  p.sign = createHmac("sha256", secret).update(base).digest("hex").toUpperCase();
  const r = await fetch("https://api-sg.aliexpress.com/sync", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" }, body: new URLSearchParams(p), signal: AbortSignal.timeout(25000) });
  const j = await r.json();
  const body = j[method.replace(/\./g, "_") + "_response"];
  if (!body) throw new Error(JSON.stringify(j).slice(0, 160));
  const rr = body.resp_result;
  if (rr && String(rr.resp_code) !== "200") throw new Error(`${rr.resp_code} ${rr.resp_msg}`);
  return rr?.result;
}
async function aliexpress(src) {
  if (!process.env.ALIEXPRESS_APP_KEY || !process.env.ALIEXPRESS_APP_SECRET) throw new Error("sin claves de AliExpress (falta la cuenta de afiliado)");
  const out = [];
  for (const kw of src.keywords) {
    let res;
    try {
      res = await aliCall("aliexpress.affiliate.product.query", { keywords: kw, ship_to_country: "ES", target_currency: "EUR", target_language: "ES", tracking_id: process.env.ALIEXPRESS_TRACKING_ID || "", page_size: "50", sort: "LAST_VOLUME_DESC", delivery_days: "7" });
    } catch (e) { console.log(`AliExpress "${kw}": ${e.message}`); continue; }
    const list = res?.products?.product || res?.products || [];
    for (const p of list.slice(0, src.perKeyword || 25)) {
      const id = `aliexpress:/item/${p.product_id}`;
      const h = history[id] || {};
      let ship = h.ship && Date.now() - new Date(h.ship.t).getTime() < 7 * 864e5 ? h.ship : null;
      if (!ship) {
        try {
          const s = await aliCall("aliexpress.affiliate.product.shipping.get", { product_id: String(p.product_id), sku_id: String(p.sku_id || ""), ship_to_country: "ES", target_currency: "EUR", target_sale_price: String(p.target_sale_price), target_language: "ES", tax_rate: String(p.tax_rate || "0") });
          ship = { from: s?.ship_from_country || "?", fee: +s?.shipping_fee || 0, days: s?.max_delivery_days || s?.delivery_days || "", t: new Date().toISOString() };
        } catch { ship = { from: "?", fee: 0, t: new Date().toISOString() }; }
        await sleep(150);
      }
      if (!EU.has(ship.from)) continue;
      const price = +p.target_sale_price + ship.fee;
      out.push({
        title: String(p.product_title || "").slice(0, 160), url: p.promotion_link || p.product_detail_url, key: `/item/${p.product_id}`, image: p.product_main_image_url || "",
        price, listed: +p.target_original_price, currency: "EUR", inStock: true, cats: `${p.first_level_category_name || ""} ${p.second_level_category_name || ""}`,
        strict: true, ship, shipping: `Almacén en ${CNAME[ship.from] || ship.from}${ship.fee ? `, envío ${ship.fee.toFixed(2).replace(".", ",")} € incluido` : ", envío gratis"}${ship.days ? `, ${ship.days} días` : ""}`,
      });
    }
  }
  return out;
}

// Feed de productos que nos manda una tienda (Google Shopping XML/RSS/Atom, o CSV/TSV con cabeceras).
// En sources.mjs: { id, name, country, base, type: "feed", feed: "https://…/feed.xml" }
async function feed(src) {
  const res = await fetch(src.feed, { headers: { "User-Agent": UA, Accept: "*/*" }, signal: AbortSignal.timeout(90000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} (feed)`);
  const buf = Buffer.from(await res.arrayBuffer());
  const txt = buf[0] === 0x1f && buf[1] === 0x8b ? gunzipSync(buf).toString("utf8") : buf.toString("utf8");
  const rows = [];
  if (/^\s*</.test(txt)) {
    const tag = (blk, n) => { const m = blk.match(new RegExp(`<(?:g:)?${n}(?:\\s[^>]*)?>([\\s\\S]*?)</(?:g:)?${n}>`, "i")); return m ? decode(m[1].replace(/^<!\[CDATA\[|\]\]>$/g, "")) : ""; };
    for (const m of txt.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)) {
      const b = m[0];
      rows.push({ title: tag(b, "title"), link: tag(b, "link") || (b.match(/<link[^>]+href="([^"]+)"/i) || [])[1] || "", image_link: tag(b, "image_link"), price: tag(b, "price"), sale_price: tag(b, "sale_price"), availability: tag(b, "availability"), product_type: tag(b, "product_type"), google_product_category: tag(b, "google_product_category"), brand: tag(b, "brand"), condition: tag(b, "condition") });
    }
  } else {
    const lines = txt.replace(/^\uFEFF/, "").split(/\r?\n/).filter(Boolean);
    const sep = (lines[0].match(/\t/g) || []).length > (lines[0].match(/;/g) || []).length ? "\t" : (lines[0].match(/;/g) || []).length > (lines[0].match(/,/g) || []).length ? ";" : ",";
    const split = (l) => { const o = []; let cur = "", q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { o.push(cur); cur = ""; } else cur += ch; } o.push(cur); return o.map((x) => x.trim()); };
    const head = split(lines[0]).map((h) => h.toLowerCase().replace(/^g:/, "").replace(/\s+/g, "_"));
    for (const l of lines.slice(1)) { const v = split(l), r = {}; head.forEach((h, i) => (r[h] = v[i] || "")); r.link ||= r.url || r.product_url || ""; r.image_link ||= r.image || r.image_url || ""; rows.push(r); }
  }
  const out = [];
  for (const r of rows) {
    if (!r.title || !r.link || /out.of.stock|agotado|sin.stock|outofstock/i.test(r.availability || "") || /used|refurb|usado/i.test(r.condition || "")) continue;
    const cur = (String(r.price).match(/[A-Z]{3}/) || ["EUR"])[0];
    const base = num(r.price), sale = num(r.sale_price);
    const price = sale > 0 && sale < base ? sale : base;
    if (!(price > 0)) continue;
    const was = sale > 0 && sale < base ? base : 0;
    const cats = `${r.product_type || ""} ${r.google_product_category || ""} ${r.brand || ""}`;
    CATALOG.push({ src, title: r.title, url: r.link, price, was, currency: cur, cats, image: r.image_link || "" });
    if (was) out.push({ title: r.title, url: r.link, image: r.image_link || "", price, was, currency: cur, inStock: true, cats });
  }
  if (!rows.length) throw new Error("el feed no tiene productos legibles");
  return out;
}

// Tiendas sin catálogo abierto (Shopify "headless", Prusa…): se leen sus fichas una a una desde una página de listado.
// En sources.mjs: { type: "ldcollection", list: "https://…/collections/3d-printers", links: "regex opcional", max: 40 }
async function ldcollection(src) {
  const html = await get(src.list);
  const origin = new URL(src.list).origin;
  const re = new RegExp(src.links || `(?:${origin.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&")})?(?:/[a-z]{2}(?:-[a-z]{2})?)?/products/[a-z0-9-]+`, "gi");
  const urls = [...new Set((html.match(re) || []).map((u) => (u.startsWith("http") ? u : origin + u).replace(/[?#].*$/, "")))].slice(0, src.max || 40);
  if (!urls.length) throw new Error("no se encuentran fichas de producto");
  const out = [];
  for (const url of urls) {
    let page;
    try { page = await get(url); } catch { continue; }
    const lds = [];
    for (const m of page.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { const j = JSON.parse(m[1].trim()); lds.push(...(Array.isArray(j) ? j : j["@graph"] || [j])); } catch {} }
    const prod = lds.find((x) => /^(Product|ProductGroup)$/.test(x?.["@type"]));
    if (!prod) continue;
    const offers = [prod.offers, ...(prod.hasVariant || []).map((v) => v.offers)].flat(3).filter(Boolean).flatMap((o) => (o.offers ? [o.offers].flat() : [o]));
    const live = offers.filter((o) => +o.price > 0 && !/OutOfStock|SoldOut|Discontinued/i.test(o.availability || ""));
    if (!live.length) continue;
    const best = live.sort((a, b) => +a.price - +b.price)[0];
    const price = +best.price, currency = best.priceCurrency || "EUR";
    // Precio tachado: Shopify headless lo trae como "price":X,"compareAtPrice":Y en los datos de la página
    const flat = page.replace(/\\+"/g, '"');
    let was = 0;
    for (const m of flat.matchAll(/"price":"?([\d.]+)"?,"compareAtPrice":"?([\d.]+)/g)) if (Math.abs(+m[1] - price) < 0.01 && +m[2] > price) { was = +m[2]; break; }
    const ps = [best.priceSpecification].flat().find((x) => x && /Strikethrough|ListPrice/i.test(x.priceType || ""));
    if (!was && ps && +ps.price > price) was = +ps.price;
    const title = decode(String(prod.name || ""));
    const image = [prod.image].flat()[0]?.url || [prod.image].flat()[0] || [(prod.hasVariant || [])[0]?.image].flat()[0] || (page.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i) || page.match(/<meta[^>]+content="([^"]+)"[^>]+property="og:image"/i) || [])[1] || "";
    CATALOG.push({ src, title, url, price, was, currency, cats: `${prod.category || ""} ${prod.brand?.name || ""}`, image: typeof image === "string" ? image : "" });
    if (was > price) out.push({ title, url, image: typeof image === "string" ? image : "", price, was, currency, inStock: true, cats: prod.brand?.name || "" });
    await new Promise((r) => setTimeout(r, 400));
  }
  return out;
}

// Grandes tiendas: sus páginas de categoría. Si bajan un precio un 10 % o más respecto a lo que vimos, también es chollo
async function listas(src) {
  const out = [], t = Date.now();
  for (const it of await readLists(src, get)) {
    if (!it.inStock) continue;
    const old = SC[it.url], keep = old?.drop && t - old.drop.t < 14 * 864e5 && it.price < old.drop.was * 0.97 ? old.drop : null;
    const drop = old?.r && it.price <= old.r[1] * 0.9 && it.price >= old.r[1] * 0.3 ? { was: old.r[1], t } : keep;
    SC[it.url] = { t, r: [it.title, it.price, it.was, it.currency, 1, it.image, ""], v: SCHEMA_VER, ...(drop ? { drop } : {}) };
    if (!it.was && drop) it.was = drop.was;
    CATALOG.push({ src, title: it.title, url: it.url, price: it.price, was: it.was, currency: it.currency, cats: "", image: it.image || "" });
    if (it.was > it.price) out.push(it);
  }
  log.push(`    ${src.name}: ${src.lists.length} categorías leídas`);
  return out;
}

const ADAPTERS = { listas, woo, shopify, prestashop, auto, aliexpress, schema, feed, ldcollection };

// Cambio de divisa (BCE) para tiendas que no cobran en euros
let FX = { EUR: 1 };
try {
  const xml = await get("https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml");
  for (const m of xml.matchAll(/currency='([A-Z]{3})' rate='([\d.]+)'/g)) FX[m[1]] = +m[2];
} catch { console.log("Sin tipos de cambio del BCE: solo se usarán tiendas en euros"); }

// ---------- Clasificación ----------
const has = (t, words) => words.some((w) => t.includes(w));
function classify(item) {
  const t = ` ${item.title} ${item.cats} `.toLowerCase();
  if (has(t, EXCLUDE)) return null;
  if (isActionCam(item.title, item.price)) return { section: "accion", sub: "Cámaras de acción" };
  if (isCamAccessory(item.title, item.price)) return null;
  if (has(t, TOY)) return { section: "juguete", sub: "Juguete" };
  if (has(t, STABILIZED) && !has(t, DJI_FPV)) {
    if (has(t, ACCESSORY) || !has(t, COMMERCIAL_BRANDS)) return null; // solo marcas buenas en "Drones con cámara"
    return { section: "comercial", sub: "Drones con cámara" };
  }
  const isDJI = t.includes("dji");
  if (has(t, COMMERCIAL_BRANDS) && !(isDJI && has(t, DJI_FPV)) && /drone|dron|mini|air|mavic|neo|flip|lito|evo|atom|antigravity|hoverair/.test(t))
    return { section: "comercial", sub: "Drones con cámara" };
  for (const [sub, words] of FPV_SUB) if (has(t, words)) return { section: "fpv", sub };
  return { section: "fpv", sub: "Otros" };
}

// ---------- Principal ----------
const readJson = async (f, def) => { try { return JSON.parse(await readFile(new URL(f, DATA), "utf8")); } catch { return def; } };
const history = await readJson("history.json", {});
const deals = [];
const stores = [];

const hostOf = (u) => String(u || "").replace(/^https?:\/\/(www\.)?/, "").replace(/\/.*$/, "");
async function shopifyShips(src) {
  try { const m = await get(`${src.base}/meta.json`, true); const c = m?.ships_to_countries; if (Array.isArray(c) && c.length && !c.includes("*")) return c.map((x) => String(x).toUpperCase()); } catch {}
  return null;
}
async function processSource(src) {
  try {
    src.ships = SHIPS[hostOf(src.base)] || src.ships || null;
    // Además de los datos de cada producto, se lee la página de ofertas de la tienda (ahí sí viene el precio anterior)
    let items = [], fallo = null;
    // (primero la página de ofertas: si se piden antes cientos de fichas, algunas tiendas cortan el acceso)
    let pr = null; if (PROMOS[src.id]) { try { pr = await readPromo(PROMOS[src.id], get); } catch (e) { log.push(`    (página de ofertas de ${src.name}: ${e.message})`); } }
    try { items = await ADAPTERS[src.type](src); } catch (e) { fallo = e; }
    if (pr) {
      try {
        const have = new Set(items.map((x) => cleanUrl(x.url))), inCat = new Set(CATALOG.filter((c) => c.src === src).map((c) => cleanUrl(c.url)));
        const imgs = new Map(Object.entries(SC).filter(([u]) => u.startsWith(src.base)).map(([u, c]) => [cleanUrl(u), c.r?.[5]]));
        for (const x of pr) {
          const cu = cleanUrl(x.url), cur = x.currency || src.currency || "EUR";
          const it = { ...x, currency: cur, image: x.image || imgs.get(cu) || "" };
          if (x.inStock && !inCat.has(cu)) CATALOG.push({ src, title: x.title, url: x.url, price: x.price, was: x.was, currency: cur, cats: "", image: x.image || "" });
          if (!have.has(cu)) { have.add(cu); items.push(it); }
        }
        log.push(`    ${src.name}: ${pr.length} en su página de ofertas`);
      } catch (e) { log.push(`    (página de ofertas de ${src.name}: ${e.message})`); }
    }
    if (fallo && !items.length) throw fallo;
    if (!src.ships && (src.type === "shopify" || src.detected === "shopify")) src.ships = await shopifyShips(src);
    let kept = 0;
    for (const it of src.world || src.soloCat ? [] : items) { // las tiendas de fuera de la UE solo van al comparador
      const id = `${src.id}:${(it.key || it.url.replace(/^https?:\/\/[^/]+/, "")).replace(/[?#].*$/, "")}`;
      if (it.strict) {
        // AliExpress infla el "precio original": solo cuenta como chollo si baja respecto a lo que hemos visto nosotros
        const hh = (history[id] ||= { first: now.toISOString(), prices: [] });
        if (it.ship) hh.ship = it.ship;
        const recent = hh.prices.filter((x) => Date.now() - new Date(x.d).getTime() < 30 * 864e5).map((x) => x.p);
        it.was = recent.length ? Math.max(...recent) : 0;
        if (!(it.was > it.price)) { const last = hh.prices.at(-1); if (!last || last.p !== +it.price.toFixed(2)) hh.prices.push({ d: now.toISOString().slice(0, 10), p: +it.price.toFixed(2) }); hh.seen = now.toISOString(); continue; }
      }
      if (!it.title || !(it.price > 0) || !(it.was > it.price) || !it.inStock) continue;
      if (it.currency && it.currency !== "EUR") {
        const rate = FX[it.currency]; if (!rate) continue;
        it.price = it.price / rate; it.was = it.was / rate;
      }
      const discount = Math.round((1 - it.price / it.was) * 100);
      // Lo que está de moda entra aunque el descuento sea pequeño: es lo que la gente busca
      const hotNow = TRENDING.some(([ws, w]) => w >= 25 && ws.some((x) => ` ${it.title.toLowerCase()} `.includes(` ${x} `)));
      if (discount < (hotNow ? 3 : MIN_DISCOUNT) || discount > 85) continue;
      // Nada de secciones de outlet, liquidación o fin de serie: suelen ser productos desfasados
      if (/\b(curso|cursos|carnet de dron|examen aesa|formaci[oó]n|schulung|lehrgang|szkolenie|kurz|corso)\b/i.test(it.title)) continue;
      if (/\b(open box|demo unit|demo-?ger|reconditionn|refurb|renewed|vystavn|rozbalen|powystaw|gebraucht|occasion|usato|used)/i.test(it.title)) continue;
      if (OUTLET.some((w) => ` ${it.title} ${it.cats} ${it.url} `.toLowerCase().includes(w))) continue;
      let cls = classify(it);
      if (!cls) continue;
      if (src.tools) { if ((!src.printersOnly && !TOOLS_KEEP.test(it.title)) || TOOLS_DROP.test(it.title)) continue; cls = { section: "fpv", sub: "Básicos para pilotos" }; }
      if (!src.fpv && src.type !== "aliexpress") {
        // En tiendas generalistas entra todo lo de marcas FPV (potentes, de moda o emergentes) y lo que tenga contexto de dron
        const t = ` ${it.title} ${it.cats} `.toLowerCase();
        const fpvBrand = FPV_BRANDS.some((b) => t.includes(b)) || TRENDING.some(([ws]) => ws.some((w) => t.includes(w)));
        if (!fpvBrand && (cls.sub === "Otros" || !DRONE_CTX.some((w) => t.includes(w)))) continue;
      }
      if (it.price < 1 || it.price > 6000) continue;
      // Piezas baratas: solo si son actuales (tecnología de hoy, de moda, más vendidas o recién salidas)
      const tl = ` ${it.title.toLowerCase()} `, cu = cleanUrl(it.url);
      const modern = MODERN.some((w) => tl.includes(` ${w.trim()}`) || tl.includes(w.trim() + " ") );
      const outdated = OUTDATED.some((w) => tl.includes(w));
      if (outdated && !hotNow) continue;
      if (it.price < 5 && !(hotNow || modern || BEST.has(cu) || NEWP.has(cu))) continue;
      // Fuera lo desfasado y las liquidaciones de restos viejos
      if (OBSOLETE.some((w) => ` ${it.title.toLowerCase()} `.includes(w))) continue;
      if (discount >= 70 && it.price < 10 && !(hotNow || BEST.has(cu) || NEWP.has(cu))) continue;
      const h = (history[id] ||= { first: now.toISOString(), prices: [] });
      const last = h.prices.at(-1);
      if (!last || last.p !== +it.price.toFixed(2)) h.prices.push({ d: now.toISOString().slice(0, 10), p: +it.price.toFixed(2) });
      h.seen = now.toISOString();
      const min = Math.min(...h.prices.map((x) => x.p));
      deals.push({
        id, store: src.name, storeCountry: src.country, shipping: it.shipping || src.shipping, ...cls,
        title: it.title, url: it.url, image: it.image, price: +it.price.toFixed(2), was: +it.was.toFixed(2), discount,
        lowest: it.price <= min, firstSeen: h.first, ...(src.ships ? { ships: src.ships } : {}),
        ...(cls.section === "fpv" && cls.sub !== "Básicos para pilotos" && isEssential(it.title) ? { also: ["Básicos para pilotos"] } : {}),
      });
      kept++;
    }
    if (src.type === "woo" || src.detected === "woo") { try { await wooCatalog(src); } catch (e) { log.push(`    (catálogo de ${src.name} no disponible: ${e.message})`); } }
    stores.push({ name: src.name, ok: true, items: items.length, deals: kept, ships: src.ships || null });
    log.push(`OK  ${src.name}: ${items.length} en oferta, ${kept} chollos`);
    console.log(`OK  ${src.name}: ${items.length} en oferta, ${kept} chollos · memoria ${Math.round(process.memoryUsage().heapUsed / 1e6)} MB · catálogo ${CATALOG.length}`);
  } catch (e) {
    stores.push({ name: src.name, ok: false, error: String(e.message || e).slice(0, 120) });
    log.push(`ERR ${src.name}: ${e.message || e}`);
    console.log(`ERR ${src.name}: ${String(e.message || e).slice(0, 80)}`);
  }
}


const queue = [...GRANDES, ...SOURCES, ...WORLD];
await Promise.all(Array.from({ length: 8 }, async () => { while (queue.length) await processSource(queue.shift()); }));

// ---------- Si una tienda falla hoy, se mantiene lo último que leímos (máximo 24 h) ----------
// Algunas tiendas cortan de vez en cuando el acceso a la dirección que nos toca en GitHub; a la siguiente vuelta suelen ir bien.
{
  const KEEP = 24 * 36e5, LAST = new URL("../.cache/ultimo.json", import.meta.url), iso = now.toISOString();
  let prev = { stores: [], deals: [] }, last = {};
  try { prev = JSON.parse(await readFile(new URL("deals.json", DATA), "utf8")); } catch {}
  try { last = JSON.parse(await readFile(LAST, "utf8")); } catch {}
  const byName = new Map(prev.stores.map((x) => [x.name, x])), srcOf = new Map([...GRANDES, ...SOURCES, ...WORLD].map((x) => [x.name, x]));
  const bySrc = {}; for (const c of CATALOG) (bySrc[c.src.id] ||= []).push([c.title, c.url, c.price, c.was, c.currency, c.cats]);
  for (const st of stores) {
    const src = srcOf.get(st.name), old = byName.get(st.name);
    if (st.ok) { st.at = iso; if (src && bySrc[src.id]) last[src.id] = { t: Date.now(), c: bySrc[src.id] }; continue; }
    const at = old?.ok ? old.at || prev.updated : null, L = src && last[src.id];
    if (at && Date.now() - new Date(at) < KEEP) {
      const mine = prev.deals.filter((d) => d.store === st.name); deals.push(...mine);
      Object.assign(st, { ok: true, stale: true, at, items: old.items, deals: mine.length, ships: old.ships || null }); delete st.error;
      console.log(`    ${st.name}: falla hoy, se mantienen ${mine.length} ofertas de ${at.slice(0, 16)}`);
    }
    if (L && Date.now() - L.t < KEEP && !bySrc[src.id]) for (const [title, url, price, was, currency, cats] of L.c) CATALOG.push({ src, title, url, price, was, currency, cats });
  }
  for (const k of Object.keys(last)) if (Date.now() - last[k].t > KEEP) delete last[k];
  try { await mkdir(new URL("../.cache/", import.meta.url), { recursive: true }); await writeFile(LAST, JSON.stringify(last)); } catch {}
}

// Limpieza del histórico
const cutoff = Date.now() - HISTORY_DAYS * 864e5;
for (const [k, v] of Object.entries(history)) if (new Date(v.seen).getTime() < cutoff) delete history[k];

// ---------- Lo más vendido, novedades y lo que está de moda, primero ----------
{
  const norm = (t) => ` ${String(t).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, " ")} `;
  const STOP = new Set(["fpv","drone","dron","kit","pack","set","new","nuevo","pcs","pc","with","con","for","para","and","the","de","la","el","version","edition","black","white","red","blue","negro","blanco","rojo","azul","mm","inch","pulgadas"]);
  // En cuántas tiendas distintas está el mismo modelo (si lo venden muchas, es que se vende)
  const catalog = CATALOG.map((c) => [norm(c.title), c.src.id]);
  const keyOf = (t) => norm(t).trim().split(" ").filter((w) => w.length > 2 && !STOP.has(w)).slice(0, 3);
  // Lo que sale en las noticias de FPV de las últimas 2 semanas (Oscar Liang, Bardwell…) también es tendencia
  const NEWSW = new Map();
  try {
    const nj = JSON.parse(await readFile(new URL("noticias.json", DATA), "utf8"));
    for (const n of nj.items || []) if (Date.now() - new Date(n.date) < 14 * 864e5 && (n.fpv || n.tag === "FPV" || n.hot))
      for (const w of new Set(norm(n.title).trim().split(" "))) if (/[a-z]/.test(w) && /\d/.test(w) && w.length >= 3) NEWSW.set(w, (NEWSW.get(w) || 0) + (n.hot ? 3 : 1));
  } catch {}
  for (const d of deals) {
    const t = norm(`${d.title}`);
    let trend = 0;
    for (const [words, w] of TRENDING) if (words.some((x) => t.includes(` ${x} `))) trend = Math.max(trend, w);
    const u = cleanUrl(d.url);
    const rank = BEST.get(u);
    const best = rank ? Math.round(40 * (1 - (rank - 1) / 60)) : 0;
    const isNew = NEWP.has(u);
    const key = keyOf(d.title);
    let shops = 1;
    if (key.length >= 2) { const s = new Set(); for (const [ct, id] of catalog) if (key.every((k) => ct.includes(` ${k} `))) s.add(id); shops = Math.max(1, s.size); }
    const fpvB = FPV_BRANDS.some((b) => t.includes(` ${b.trim()} `));
    const brand = fpvB ? 15 : COMMERCIAL_BRANDS.some((b) => t.includes(` ${b} `)) ? 4 : 0;
    const part = /(chassis|charniere|couvercle|hinge|shell|carcasa|cover|replacement|repuesto|recambio|ersatz|ricambio|piece detach|spare|screw|tornill| vis |cable flex|flex cable|nappe|gimbal arm| bras | arm |housing|frame plate|bottom plate|top plate)/.test(t) && !trend;
    const ent = /(zenmuse|matrice|agras|enterprise|thermal|dock 2|dock 3|mavic 3e|mavic 3t)/.test(t);
    const news = Math.min(25, t.trim().split(" ").filter((w) => /\d/.test(w) && NEWSW.has(w)).reduce((a, w) => a + NEWSW.get(w) * 6, 0));
    const old = OLDP.has(u) && !trend && best < 20;
    const modern = MODERN.some((w) => t.includes(` ${w.trim()} `)) ? 8 : 0;
    // Manda lo que está de moda (tendencias, más vendidos, novedades, noticias, muchas tiendas); el descuento solo desempata
    d.score = (ent ? -30 : 0) + (part ? 0 : 1) * (trend * 1.6 + best * 0.8 + news + (isNew ? (fpvB || trend ? 25 : 6) : 0)) + (part ? -20 : 0) + (old ? -25 : 0) + modern + Math.min(shops - 1, 6) * 6 + brand + Math.min(d.discount, 40) * 0.15 + (d.lowest ? 2 : 0);
    if (!part) { if (trend >= 25 || news >= 12) d.tag = "tendencia"; if (best >= 20) d.tag = "top"; if (isNew) d.tag = "nuevo"; }
  }
}
deals.sort((a, b) => b.score - a.score || b.discount - a.discount);
await mkdir(DATA, { recursive: true });
await writeFile(new URL("deals.json", DATA), JSON.stringify({ updated: now.toISOString(), stores, deals }, null, 1));
await writeFile(new URL("history.json", DATA), JSON.stringify(history));
try { await mkdir(new URL("../.cache/", import.meta.url), { recursive: true }); await writeFile(CACHE_FILE, JSON.stringify(SC)); } catch (e) { console.log("Sin caché:", e.message); }
// ---------- Catálogo para el comparador ----------
{
  const storeIdx = new Map(), storesOut = [], items = [], imgs = {};
  const seenUrl = new Set();
  for (const c of CATALOG) {
    if (seenUrl.has(c.url)) continue;
    let price = c.price, was = c.was;
    if (c.currency && c.currency !== "EUR") { const r = FX[c.currency]; if (!r) continue; price /= r; was /= r; }
    if (!(price >= 1) || !c.title) continue;
    const t = ` ${c.title} ${c.cats} `.toLowerCase();
    if (EXCLUDE.some((w) => t.includes(w)) || OUTLET.some((w) => `${t} ${c.url}`.toLowerCase().includes(w)) || OBSOLETE.some((w) => ` ${c.title.toLowerCase()} `.includes(w))) continue;
    if (!c.src.fpv && !DRONE_CTX.some((w) => t.includes(w)) && !FPV_BRANDS.some((b) => t.includes(b))) continue;
    if (!storeIdx.has(c.src.id)) { storeIdx.set(c.src.id, storesOut.length); storesOut.push([c.src.name, c.src.shipping, c.src.country, c.src.ships || null, c.src.world ? 1 : 0]); }
    seenUrl.add(c.url); if (c.image) imgs[c.url] = c.image;
    items.push([c.title.slice(0, 140), +price.toFixed(2), storeIdx.get(c.src.id), c.url, was > price ? Math.round((1 - price / was) * 100) : 0]);
  }
  await mkdir(new URL("../build/", import.meta.url), { recursive: true });
  await writeFile(new URL("../build/catalog.json", import.meta.url), JSON.stringify({ updated: now.toISOString(), stores: storesOut, items }));
  await writeFile(new URL("../build/catimg.json", import.meta.url), JSON.stringify(imgs)); // fotos para las fichas de precio (no se publica)
  log.push(`Catálogo del comparador: ${items.length} productos de ${storesOut.length} tiendas`);
}
console.log(log.join("\n"));
console.log(`Total: ${deals.length} chollos`);
if (!stores.some((s) => s.ok)) process.exit(1);
