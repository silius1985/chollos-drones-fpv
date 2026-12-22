// Grandes tiendas y tiendas de fotografía: se leen sus páginas de categoría (drones y cámaras de acción), que traen
// nombre, precio y a veces el precio anterior. Pocas peticiones, con pausa y solo lo que su robots.txt permite.
import { robotsAllows, money } from "./promo.mjs";
const txt = (s) => String(s || "").replace(/<[^>]+>/g, " ").replace(/&nbsp;|&#160;|\u00a0/g, " ").replace(/&amp;/g, "&").replace(/&quot;|&#34;/g, '"').replace(/&#0?39;|&apos;|&rsquo;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/\s+/g, " ").trim();
const NOSTOCK = /OutOfStock|SoldOut|Discontinued/i;
function walk(o, out) { if (!o || typeof o !== "object") return; if (Array.isArray(o)) { for (const x of o) walk(x, out); return; } if (o["@type"] === "Product" && o.offers && o.name) { out.push(o); return; } for (const k of Object.keys(o)) walk(o[k], out); }
// Datos estructurados de la lista (schema.org): MediaMarkt, Casanova Foto, LDLC, Tradeinn…
export function fromLd(html, base) {
  const ps = []; for (const m of html.matchAll(/<script[^>]+ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) { try { walk(JSON.parse(m[1]), ps); } catch {} }
  // Magento: precio anterior de cada producto de la lista
  const olds = new Map(); for (const b of html.split(/<li[^>]*class="[^"]*product-item\b/i).slice(1)) { const u = (b.match(/href="([^"]+)"[^>]*class="product/i) || [])[1], o = +(b.match(/data-price-amount="([\d.]+)"[^>]*data-price-type="oldPrice"/i) || [])[1]; if (u && o) olds.set(u, o); }
  return ps.map((p) => {
    const of = [p.offers].flat()[0] || {}, price = +(of.price ?? of.lowPrice); let u; try { u = new URL(p.url || of.url || p["@id"], base).href.replace(/#.*$/, ""); } catch { return null; }
    if (!(price > 0) || u.replace(/\/$/, "") === base.replace(/\/$/, "")) return null;
    const im = [p.image].flat()[0], was = olds.get(u) || 0;
    return { title: txt(p.name), url: u, image: (typeof im === "string" ? im : im?.url || "") || "", price, was: was > price ? was : 0, currency: of.priceCurrency || "EUR", inStock: !NOSTOCK.test(of.availability || ""), cats: "" };
  }).filter(Boolean);
}
// PrestaShop: Foto Ruano, Fotok, Visanta, Camara.net…
export function fromPs(html, base) {
  html = html.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, ""); const out = [];
  for (const b of html.split(/<(?:article|div)[^>]*class="[^"]*\b(?:js-)?product-miniature(?=[\s"])/i).slice(1).map((x) => x.slice(0, 16000))) {
    const l = b.match(/class="[^"]*product-(?:miniature__)?(?:title|name)[^"]*"[^>]*>\s*<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/i) || b.match(/<a[^>]*href="([^"]+)"[^>]*class="[^"]*product-(?:title|name)[^"]*"[^>]*>([\s\S]*?)<\/a>/i); if (!l) continue;
    const pr = b.match(/class="(?:[^"]*\s)?(?:price|product-price|current-price)(?:\s[^"]*)?"[^>]*(?:content="([\d.]+)")?[^>]*>([\s\S]{0,700}?)<\//i); if (!pr) continue;
    const price = pr[1] ? +pr[1] : money(pr[2]), was = money((b.match(/class="[^"]*regular-price[^"]*"[^>]*>([\s\S]*?)<\//i) || [])[1]) || 0; if (!(price > 0)) continue;
    const im = b.match(/<img[^>]*\s(?:data-src|src)\s*=\s*"([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i); let u; try { u = new URL(l[1], base).href.replace(/#.*$/, ""); } catch { continue; }
    out.push({ title: txt(l[2]), url: u, image: im ? im[1] : "", price, was: was > price ? was : 0, currency: "EUR", inStock: !/out[- _]of[- _]stock|agotado|sin stock|no disponible|consultar disponibilidad|rupture|épuisé|réapprovisionnement/i.test(txt(b)), cats: "" });
  }
  return out;
}
const NEXT = { ps: (u, n) => u + (u.includes("?") ? "&" : "?") + "page=" + n, mag: (u, n) => u + "?p=" + n, mm: (u, n) => u + "?page=" + n };
export async function readLists(src, get) {
  const o = new URL(src.base).origin; let rb = ""; try { rb = await get(o + "/robots.txt"); } catch {}
  const seen = new Set(), items = []; let ok = 0, last = "";
  for (const path of src.lists) for (let n = 1; n <= (src.pages || 4); n++) {
    const base = o + path, u = n === 1 ? base : NEXT[src.next || "ps"](base, n), U = new URL(u);
    if (!robotsAllows(rb, U.pathname + U.search)) { last = "su robots.txt no lo permite"; break; }
    let html; try { html = await get(u); ok++; } catch (e) { last = e.message; break; }
    const got = (src.mode === "ps" ? fromPs : fromLd)(html, base).filter((i) => i.title.length > 4 && !seen.has(i.url)); if (!got.length) break;
    for (const i of got) { seen.add(i.url); items.push(i); }
    await new Promise((r) => setTimeout(r, 900));
  }
  if (!items.length) throw new Error(ok ? "sin productos legibles en sus categorías" : last);
  // Fuera reacondicionados y reservas (el precio que sale es solo la señal)
  return items.filter((i) => !/reacondicionad|seminuev|usado|segunda mano|reserva|precio final|ocasion|occasion|refurb/i.test(i.title)).map((i) => ({ ...i, title: i.title.replace(/^[^-]{3,25} - (?=\S)/, "").replace(/, \d+(?:[.,]\d+)? ?(?:megap|mp|min|k\b).*$/i, "").slice(0, 160) }));
}
const G = (id, name, country, base, mode, lists, extra = {}) => ({ id, name, country, base, type: "listas", grande: true, fpv: true, mode, lists, shipping: country === "ES" ? "Envío desde España" : country === "FR" ? "Envío desde Francia, sin aduanas" : "Envío desde la UE, sin aduanas", ...extra });
export const GRANDES = [
  G("mediamarkt_es", "MediaMarkt", "ES", "https://www.mediamarkt.es", "ld", ["/es/brand/dji/drones", "/es/brand/dji/camaras-deportivas", "/es/brand/dji", "/es/brand/gopro/videocamaras-deportivas", "/es/brand/gopro", "/es/brand/insta360/camaras-insta360", "/es/brand/insta360"], { next: "mm", pages: 3, ships: ["ES"] }),
  G("casanovafoto", "Casanova Foto", "ES", "https://www.casanovafoto.com", "ld", ["/video/drones", "/dji", "/fotografia/camaras/de-accion", "/gopro", "/insta360", "/accesorios/para-video/para-drones"], { next: "mag", pages: 5 }),
  G("fotoruano", "Foto Ruano", "ES", "https://fotoruanopro.com", "ps", ["/598-drones-con-camara", "/157-camaras-de-accion", "/230-accesorios-drones-con-camara", "/161-accesorios-camaras-de-accion"], { pages: 5 }),
  G("fotok", "Fotok", "ES", "https://fotok.es", "ps", ["/fotografia/camaras-todoterreno/camaras-insta360", "/fotografia/camaras-todoterreno/camaras-gopro", "/fotografia/camaras-todoterreno", "/fotografia/camaras-todoterreno/camaras-todo-terreno", "/accion/drones", "/dji", "/gopro", "/insta360"], { pages: 4 }),
  G("visanta", "Visanta", "ES", "https://visanta.com", "ps", ["/320-drones", "/64-videocamaras-deportivas", "/347-accesorios-para-drones"], { pages: 5 }),
  G("camara_net", "Camara.net", "FR", "https://www.camara.net", "ps", ["/238-drones", "/246-drones", "/234-video-drones", "/248-autres-accessoires-drones", "/brand/133-insta360", "/brand/85-dji"], { pages: 4 }),
  G("ldlc_es", "LDLC", "FR", "https://www.ldlc.com", "ld", ["/es-es/objetos-conectados/ocio/drone/c7412/", "/es-es/objetos-conectados/ocio/accesorio-drone/c7413/"], { pages: 1 }),
];
