// Noticias de drones: lee los titulares de webs especializadas (RSS) y los guarda en data/noticias.json.
// Solo se guarda titular, fuente, fecha, enlace e imagen: el texto es de sus autores y se lee en su web.
import { writeFile, readFile } from "node:fs/promises";

const FEEDS = [
  { name: "Oscar Liang", url: "https://oscarliang.com/feed/", fpv: true, lang: "en" },
  { name: "DroneDJ", url: "https://dronedj.com/feed/", lang: "en" },
  { name: "DroneXL", url: "https://dronexl.co/feed/", lang: "en" },
  { name: "DroneLife", url: "https://dronelife.com/feed/", lang: "en" },
  { name: "sUAS News", url: "https://www.suasnews.com/feed/", lang: "en" },
  { name: "Drone Rush", url: "https://dronerush.com/feed/", lang: "en" },
  { name: "Xataka", url: "https://www.xataka.com/tag/drones/rss2.xml", lang: "es" },
  { name: "Hipertextual", url: "https://hipertextual.com/tag/drones/feed", lang: "es" },
  { name: "Todrone", url: "https://www.todrone.com/feed/", lang: "es" },
  { name: "Drones.es", url: "https://www.drones.es/feed/", lang: "es" },
  // Gente influyente del FPV (blogs y canales de YouTube: el canal se busca por su @)
  { name: "Unmanned Tech", url: "https://blog.unmanned.tech/rss/", fpv: true, lang: "en" },
  { name: "Joshua Bardwell", yt: "JoshuaBardwell", fpv: true, lang: "en" },
  { name: "Oscar Liang (YouTube)", yt: "OscarLiang", fpv: true, lang: "en" },
  { name: "Mads Tech", yt: "MadsTech", fpv: true, lang: "en" },
  { name: "Rotor Riot", yt: "RotorRiot", fpv: true, lang: "en" },
  { name: "Mr Steele", yt: "MrSteeleFPV", fpv: true, lang: "en" },
  { name: "Botgrinder", yt: "Botgrinder", fpv: true, lang: "en" },
  { name: "Le Drib", yt: "LeDrib", fpv: true, lang: "en" },
  // Código abierto del FPV: nuevas versiones de Betaflight, ExpressLRS y EdgeTX (y el blog de Betaflight)
  { name: "Betaflight", url: "https://github.com/betaflight/betaflight/releases.atom", fpv: true, lang: "en", rel: "Betaflight" },
  { name: "Betaflight App", url: "https://github.com/betaflight/betaflight-configurator/releases.atom", fpv: true, lang: "en", rel: "Betaflight App" },
  { name: "Betaflight (blog)", url: "https://betaflight.com/blog/rss.xml", fpv: true, lang: "en" },
  { name: "ExpressLRS", url: "https://github.com/ExpressLRS/ExpressLRS/releases.atom", fpv: true, lang: "en", rel: "ExpressLRS" },
  { name: "EdgeTX", url: "https://github.com/EdgeTX/edgetx/releases.atom", fpv: true, lang: "en", rel: "EdgeTX" },
  { name: "r/fpv (lo más votado del día)", url: "https://www.reddit.com/r/fpv/top/.rss?t=day", fpv: true, lang: "en", max: 4 },
];
// Temas del momento: se marcan como "Tendencia", salen arriba del todo y se comprueban cada 30 minutos.
// Se editan en data/tendencias.json
let HOT = [];
try { HOT = JSON.parse(await readFile(new URL("../data/tendencias.json", import.meta.url), "utf8")).temas || []; } catch {}
const hotOf = (t) => (HOT.find((h) => h.palabras.some((w) => new RegExp(`\\b${w}\\b`, h.mayusculas ? "" : "i").test(t))) || {}).nombre || "";
const DRONE = /\b(drone|drones|dron|droni|drohne|fpv|uav|uas|dji|betafpv|quad|quadcopter|whoop|goggles|avata|mavic|aesa|easa|remote id|elrs|expresslrs|walksnail|hdzero|radiomaster|tbs)\b/i;
const TAGS = [
  ["Normativa", /\b(faa|easa|aesa|regulat|rule|rules|law|ley|normativa|ban|prohib|remote id|licen|permit|registro|certific|airspace|espacio a[eé]reo|zona|u-space)\b/i],
  ["FPV", /\b(fpv|whoop|betafpv|elrs|expresslrs|walksnail|hdzero|radiomaster|tbs|betaflight|freestyle|goggles|gafas|cinewhoop|iflight|geprc|speedybee|flywoo)\b/i],
  ["DJI", /\bdji\b/i],
  ["Lanzamientos", /\b(launch|launches|announc|unveil|release|new|nuevo|nueva|lanza|presenta|review|análisis|hands-on)\b/i],
];
const dec = (s) => String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").replace(/<[^>]+>/g, "").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
  .replace(/&(amp|lt|gt|quot|apos|nbsp|rsquo|lsquo|ldquo|rdquo|hellip|ndash|mdash);/g, (_, e) => ({ amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”", hellip: "…", ndash: "–", mdash: "—" }[e])).replace(/\s+/g, " ").trim();
const tag = (s, re) => { const m = s.match(re); return m ? m[1] : ""; };

async function readFeed(f) {
  if (f.yt && !f.url) {
    const page = await fetch(`https://www.youtube.com/@${f.yt}`, { headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" }, signal: AbortSignal.timeout(20000) }).then((r) => r.text());
    const id = (page.match(/"(?:externalId|channelId)":"(UC[\w-]{22})"/) || page.match(/channel\/(UC[\w-]{22})/) || [])[1];
    if (!id) throw new Error("canal no encontrado");
    f.url = `https://www.youtube.com/feeds/videos.xml?channel_id=${id}`;
  }
  const r = await fetch(f.url, { headers: { "User-Agent": "RadarFPVBot/1.0 (+https://radarfpv.com)", Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml" }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const xml = await r.text();
  const blocks = [...xml.matchAll(/<(item|entry)\b[\s\S]*?<\/\1>/g)].map((m) => m[0]).slice(0, f.max || 30);
  const out = [];
  for (const b of blocks) {
    let title = dec(tag(b, /<title[^>]*>([\s\S]*?)<\/title>/));
    let link = dec(tag(b, /<link>([\s\S]*?)<\/link>/)) || tag(b, /<link[^>]*rel="alternate"[^>]*href="([^"]+)"/) || tag(b, /<link[^>]*href="([^"]+)"/);
    const date = dec(tag(b, /<(?:pubDate|published|updated|dc:date)>([\s\S]*?)<\/(?:pubDate|published|updated|dc:date)>/));
    const img = tag(b, /<media:content[^>]*url="([^"]+)"/) || tag(b, /<media:thumbnail[^>]*url="([^"]+)"/) || tag(b, /<enclosure[^>]*url="([^"]+\.(?:jpe?g|png|webp)[^"]*)"/i) || tag(b, /<img[^>]*src="(https:[^"]+)"/);
    const cats = [...b.matchAll(/<category[^>]*>([\s\S]*?)<\/category>/g)].map((m) => dec(m[1])).join(" ");
    if (!title || !/^https:\/\//.test(link)) continue;
    if (f.rel) { if (/\b(rc\d*|beta\d*|alpha\d*|nightly|dev)\b/i.test(title)) continue; title = `Nueva versión de ${f.rel}: ${title.replace(new RegExp(f.rel.split(" ")[0], "i"), "").trim() || title}`; }
    const t = `${title} ${cats}`;
    if (!f.fpv && !DRONE.test(t) && !hotOf(t)) continue;
    const d = new Date(date);
    if (isNaN(d) || Date.now() - d > 21 * 864e5) continue;
    out.push({ title: title.slice(0, 200), url: link, source: f.name, lang: f.rel ? "es" : f.lang, date: d.toISOString(), image: /^https:\/\//.test(img) ? img : "", tag: (TAGS.find(([, re]) => re.test(title)) || [f.fpv ? "FPV" : "Drones"])[0], fpv: !!f.fpv, ...(hotOf(t) ? { hot: hotOf(t) } : {}), ...(f.yt ? { video: true } : {}) });
  }
  return out;
}

let prev = [];
try { prev = JSON.parse(await readFile(new URL("../data/noticias.json", import.meta.url), "utf8")).items || []; } catch {}
const all = [], log = [];
await Promise.all(FEEDS.map(async (f) => { try { const r = await readFeed(f); all.push(...r); log.push(`OK  ${f.name}: ${r.length}`); } catch (e) { log.push(`ERR ${f.name}: ${e.message}`); } }));
// mezcla con lo anterior (por si una fuente falla un día) y quita duplicados
prev = prev.filter((n) => !(/^Nueva versión de /.test(n.title) && /\b(rc\d*|beta\d*|alpha\d*)\b/i.test(n.title)));
for (const n of prev) { const h = hotOf(n.title); if (h) n.hot = h; else delete n.hot; }
const seen = new Set(), items = [];
for (const n of [...all, ...prev].sort((a, b) => b.date.localeCompare(a.date))) {
  const k = n.url.replace(/[?#].*$/, ""); const kt = n.title.toLowerCase().replace(/\W+/g, " ").trim();
  if (seen.has(k) || seen.has(kt) || Date.now() - new Date(n.date) > 30 * 864e5) continue;
  seen.add(k); seen.add(kt); items.push(n);
}
// Titulares en español: traducción automática gratuita (MyMemory, solo se envía el titular) de los titulares en inglés; se guarda para no repetirla
{
  const prevEs = new Map(prev.filter((n) => n.title_es).map((n) => [n.url, n.title_es]));
  const todo = items.slice(0, 150).filter((n) => n.lang !== "es" && !(n.title_es = n.title_es || prevEs.get(n.url) || "")).slice(0, 40);
  let ok = 0;
  for (const n of todo) {
    try {
      const j = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(n.title)}&langpair=en|es`, { signal: AbortSignal.timeout(12000) }).then((r) => r.json());
      const t = dec(j?.responseData?.translatedText || "");
      if (j?.responseStatus == 200 && t && !/MYMEMORY WARNING|QUERY LENGTH/i.test(t)) { n.title_es = t.slice(0, 220); ok++; }
    } catch {}
  }
  for (const n of items) if (!n.title_es) delete n.title_es;
  console.log(`Titulares traducidos: ${ok}/${todo.length}`);
}
// Foto de las noticias que llegan sin imagen en el RSS: se toma la imagen de portada (og:image) del artículo
{
  const prevImg = new Map(prev.filter((n) => n.image).map((n) => [n.url, n.image]));
  const need = items.slice(0, 150).filter((n) => !n.image && (n.image = prevImg.get(n.url) || "") === "").slice(0, 45);
  let k = 0;
  await Promise.all(Array.from({ length: 6 }, async () => {
    while (k < need.length) {
      const n = need[k++];
      try {
        const r = await fetch(n.url, { headers: { "User-Agent": "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com)" }, signal: AbortSignal.timeout(12000) });
        const h = (await r.text()).slice(0, 200000);
        const m = h.match(/<meta[^>]+property=["']og:image(?::secure_url)?["'][^>]+content=["']([^"']+)["']/i) || h.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) || h.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i);
        if (m && /^https:\/\//.test(m[1])) n.image = m[1].replace(/&amp;/g, "&");
      } catch {}
    }
  }));
  console.log(`Fotos añadidas: ${need.filter((n) => n.image).length}/${need.length}`);
}
await writeFile(new URL("../data/noticias.json", import.meta.url), JSON.stringify({ updated: new Date().toISOString(), items: items.slice(0, 150) }, null, 1));
console.log(log.sort().join("\n"), `\nNoticias guardadas: ${Math.min(items.length, 150)}`);
