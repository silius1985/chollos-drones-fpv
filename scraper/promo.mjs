// Lector de "páginas de ofertas": muchas tiendas no publican el precio anterior en sus datos, pero sí en su página de
// promociones. Una sola página trae decenas de ofertas con precio nuevo y antiguo, así que se piden pocas y salen al día.
const ENT = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;|\u00a0/g, " ").replace(/&euro;/g, "€").replace(/&amp;/g, "&").replace(/&quot;|&#34;/g, '"').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&[a-z]+;/gi, " ").replace(/\s+/g, " ").trim();
export const money = (s) => {
  const m = ENT(s).match(/\d[\d\s.,']*/); if (!m) return NaN;
  let t = m[0].replace(/[\s']/g, "").replace(/[.,]$/, "");
  const c = t.lastIndexOf(","), d = t.lastIndexOf(".");
  if (c > d) t = /,\d{1,2}$/.test(t) ? t.replace(/\./g, "").replace(",", ".") : t.replace(/,/g, "");
  else if (d > c) t = /\.\d{1,2}$/.test(t) ? t.replace(/,/g, "") : t.replace(/[.,]/g, "");
  return parseFloat(t);
};
const cur = (s) => (/€|&euro;|EUR/i.test(s) ? "EUR" : /zł|z&#322;|PLN/i.test(s) ? "PLN" : /Kč|K&#269;|CZK/i.test(s) ? "CZK" : /\blei\b|RON/i.test(s) ? "RON" : /£|GBP/.test(s) ? "GBP" : /\bkr\b|DKK|SEK/i.test(s) ? null : null);
// Cada plataforma: dónde empieza un producto, precio viejo, precio nuevo y cómo es la página siguiente
const PLAT = {
  prestashop: { item: /<(?:article|div|li|a)[^>]*class="(?:[^"]*\s)?(?:js-product-miniature|product-miniature|ajax_block_product|product-container)(?:\s[^"]*)?"/gi, old: /class="[^"]*(?:regular-price|old-price)[^"]*"[^>]*>([\s\S]*?)<\/span>/i, now: [/class="(?![^"]*(?:regular-price|old-price|discount-percentage))[^"]*\b(?:price|current-price-discount)\b[^"]*"[^>]*>\s*([^<]*\d[^<]*)</i, /itemprop="price"[^>]*content="([\d.,]+)"/i], next: (u, n) => u + (u.includes("?") ? "&" : "?") + "page=" + n },
  prestashop16: { item: /<(?:div|li)[^>]*class="[^"]*(?:ajax_block_product|product-container)[^"]*"/gi, old: /class="[^"]*old-price[^"]*"[^>]*>([\s\S]*?)<\/span>/i, now: [/itemprop="price"[^>]*>([\s\S]*?)<\/span>/i, /class="price product-price"[^>]*>([\s\S]*?)<\/span>/i], next: (u, n) => u + "?p=" + n },
  shoptet: { item: /<div[^>]*class="[^"]*\bproduct\b(?!-|s)[^"]*"/gi, old: /class="price-standard"[^>]*>([\s\S]*?<\/span>)/i, now: [/class="price price-final"[^>]*>([\s\S]*?)<\/(?:strong|div)>/i, /class="price-final"[^>]*>([\s\S]*?)<\/(?:strong|div)>/i, /class="price-final-holder"[^>]*>([\s\S]*?)<\/span>/i], next: (u, n) => u.replace(/\/$/, "") + `/strana-${n}/` },
  shopware: { item: /<div[^>]*class="[^"]*(?:product--box|product-box)[^"]*"/gi, old: /class="price--discount[^"]*"[^>]*>([\s\S]*?)<\/span>|class="list-price-price"[^>]*>([\s\S]*?)<\/span>/i, now: [/class="price--default[^"]*"[^>]*>([\s\S]*?)<\/span>/i, /class="product-price[^"]*"[^>]*>([\s\S]*?)<(?:span|\/span)/i], next: (u, n) => u + "?p=" + n },
  shopgold: { item: /<(?:article|div|section)[^>]*class="[^"]*(?:Okno|ProdCena|LiniaProd|OknoRwd|Produkt|ElementListingProduktow)[^"]*"/gi, old: /class="CenaPoprzednia"[^>]*>([\s\S]*?)<\/em>/i, now: [/class="CenaAktualna"[^>]*>([\s\S]*?)<\/span>/i, /class="Brutto"[^>]*>([\s\S]*?)<(?:small|\/em)/i, /<\/em>\s*([^<]*\d[^<]*)</i], next: (u, n) => u + "/s=" + n },
};
function links(block, base) {
  const out = []; for (const m of block.matchAll(/<a\b([^>]*)href="([^"#]+)"([^>]*)>([\s\S]*?)<\/a>/gi)) { let u; try { u = new URL(m[2].replace(/&amp;/g, "&"), base).href; } catch { continue; } out.push({ u, at: m[1] + m[3], in: m[4] }); } return out;
}
export function parseList(html, plat, base) {
  const P = PLAT[plat]; html = html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "");
  let starts = [...html.matchAll(P.item)].map((m) => m.index), out = [];
  if (plat === "shopgold") { // el marcado varía: se corta entre un precio anterior y el siguiente
    const olds = [...html.matchAll(/class="CenaPoprzednia"/g)].map((m) => m.index); let prev = 0;
    for (const o of olds) { const end = Math.min(html.length, o + 500), b = html.slice(Math.max(prev, o - 5000), end); out.push(b); prev = o + 100; }
  } else { starts.push(html.length); for (let i = 0; i < starts.length - 1; i++) out.push(html.slice(starts[i], Math.min(starts[i + 1], starts[i] + 14000))); }
  const items = [], seen = new Set();
  for (const b of out) {
    const o = b.match(P.old); if (!o) continue;
    const oldTxt = o[1] || o[2], was = money(oldTxt); if (!(was > 0)) continue;
    const rest = plat === "shopgold" ? b.slice(b.lastIndexOf('class="CenaPoprzednia"')) : b.replace(o[0], " ");
    let price = NaN, nowTxt = ""; for (const re of P.now) { const m = rest.match(re); if (m) { nowTxt = m[1]; price = money(nowTxt); if (price > 0 && price < was) break; } }
    if (!(price > 0) || !(price < was)) continue;
    const as = links(b, base).filter((l) => !/cart|basket|kosik|koszyk|login|wishlist|compare|quick|#|javascript|\/s=|add=1/i.test(l.u));
    const pool = plat === "shopgold" ? as.slice(-6) : as;
    const nm = (l) => { const t = ENT(l.in), a = ENT((l.at.match(/title="([^"]+)"/) || [])[1]); return (/\.\.\.$|…$/.test(t) || !/\p{L}{3}/u.test(t) || /^[\d\s.,]+(?:Kč|€|zł)/.test(t)) && a.length > 5 ? a : t; };
    const score = (l) => { const t = nm(l); return t.length > 8 && /\p{L}{3}/u.test(t) && !/^[-–\d\s.,%]+(?:Kč|€|zł|%)/.test(t) ? Math.min(t.length, 160) : 0; };
    const best = [...pool].sort((a, c) => score(c) - score(a))[0]; if (!best) continue;
    const img = [...b.matchAll(/<(?:img|source)\b[^>]*>/gi)].flatMap((m) => [...m[0].matchAll(/(?:src|srcset|data-[\w-]+)="([^"\s,]+\.(?:jpe?g|png|webp)[^"\s,]*)/gi)].map((x) => x[1])).find((x) => !/loader|blank|placeholder|spacer|logo|flag|icon|lazy/i.test(x));
    let title = nm(best); if (score(best) === 0 || title.length > 160) title = ENT((b.match(/class="[^"]*(?:product-miniature-title|product-title|name)[^"]*"[^>]*>([\s\S]*?)<\/(?:h\d|a|span|div)>/i) || b.match(/<img[^>]*alt="([^"]{8,})"/i) || [])[1]);
    if (!title || title.length < 6 || seen.has(best.u)) continue; seen.add(best.u);
    let image = ""; try { image = img ? new URL(img.replace(/&amp;/g, "&"), base).href : ""; } catch {}
    const soldOut = /out of stock|rupture|ausverkauft|vypredan|vyprodán|niedostęp|brak w magazynie|agotado|esaurito|εξαντλ/i.test(ENT(b));
    items.push({ title: title.slice(0, 200), url: best.u.replace(/[?&](?:utm_[^&]+|variantId=\d+|c=\d+)/g, ""), image, price, was, currency: cur(nowTxt + " " + oldTxt), inStock: !soldOut, cats: "" });
  }
  return items;
}
// robots.txt con comodines: si la tienda no quiere que se lea esa página, no se lee
export function robotsAllows(txt, path) {
  let on = false, dis = [], al = [];
  for (const raw of txt.split(/\r?\n/)) { const l = raw.replace(/#.*/, "").trim(), m = l.match(/^(user-agent|disallow|allow)\s*:\s*(.*)$/i); if (!m) continue; const k = m[1].toLowerCase(), v = m[2].trim(); if (k === "user-agent") on = v === "*" || /radarfpv/i.test(v); else if (on && v) (k === "allow" ? al : dis).push(v); }
  const hit = (p) => new RegExp("^" + p.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\\\$$/, "$")).test(path);
  const len = (a) => Math.max(-1, ...a.filter(hit).map((x) => x.length));
  return len(al) >= len(dis);
}
export async function readPromo(p, get) {
  const items = [], seen = new Set(), rb = {}; let pages = 0, denied = 0;
  for (const list of [].concat(p.list)) {
    const o = new URL(list).origin; if (rb[o] == null) { try { rb[o] = await get(o + "/robots.txt"); } catch { rb[o] = ""; } }
    for (let n = 1; n <= (p.pages || 6); n++) {
      const u = n === 1 ? list : PLAT[p.plat].next(list, n), U = new URL(u);
      if (!robotsAllows(rb[o], U.pathname + U.search)) { denied++; break; }
      let html; try { html = await get(u); } catch { break; } pages++;
      const got = parseList(html, p.plat, u).filter((i) => !seen.has(i.url)); if (!got.length) break;
      for (const i of got) { seen.add(i.url); items.push(i); }
      await new Promise((r) => setTimeout(r, 700));
    }
  }
  items.meta = { pages, denied }; return items;
}
// Página de ofertas de cada tienda (id de sources.mjs → plataforma y direcciones)
export const PROMOS = {
  nobshop_pl: { plat: "shopgold", pages: 12, list: "https://www.nobshop.pl/promocje.html" },
  dronexpert_eu: { plat: "shopgold", pages: 12, list: "https://dronexpert.eu/promocje.html" },
  hobbydrone_cz: { plat: "shoptet", pages: 6, list: ["https://www.hobbydrone.cz/sale/", "https://www.hobbydrone.cz/sale-djidrones/", "https://www.hobbydrone.cz/sale-fpv-drones/"] },
  "6sfull_cz": { plat: "shoptet", pages: 6, list: "https://www.6sfull.cz/akce/" },
  dfr: { plat: "prestashop", pages: 10, list: "https://www.drone-fpv-racer.com/promotions" },
  drone_doctors_fr: { plat: "prestashop", pages: 8, list: "https://www.drone-doctors.fr/promotions" },
  dronavista_pl: { plat: "prestashop", pages: 8, list: "https://dronavista.pl/promocje" },
  aerial_shop_com: { plat: "prestashop", pages: 5, list: "https://www.aerial-shop.com/fr/promotions" },
  ariesrc_gr: { plat: "prestashop16", pages: 5, list: "https://www.ariesrc.gr/gr/specials" },
  premium_modellbau_de: { plat: "shopware", pages: 6, list: "https://www.premium-modellbau.de/sonderangebote/" },
  fpvcopter_de: { plat: "shopware", pages: 5, list: "https://fpvcopter.de/sale/" },
  flashrc_com: { plat: "prestashop", pages: 8, list: "https://www.flashrc.com/fr/promotions" },
  camforpro_com: { plat: "shopware", pages: 5, list: "https://www.camforpro.com/sale/" },
};
