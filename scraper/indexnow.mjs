// Avisa a los buscadores que usan IndexNow (Bing, Yandex, Seznam, Naver…) de las páginas que acabamos de publicar.
// Google no usa IndexNow: se entera por el sitemap y su propio rastreo.
import { readFile } from "node:fs/promises";
const KEY = "0ddd77a62e3c76e6b475fbb2f50947f0", HOST = "radarfpv.com";
let urls = [];
try { urls = [...(await readFile(new URL("../site/sitemap.xml", import.meta.url), "utf8")).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]); } catch {}
if (!urls.length) { console.log("Sin sitemap: no aviso a nadie"); process.exit(0); }
const r = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `https://${HOST}/${KEY}.txt`, urlList: urls.slice(0, 10000) }) }).catch((e) => ({ status: String(e.message) }));
console.log(`IndexNow: ${urls.length} URLs → ${r.status}`);
