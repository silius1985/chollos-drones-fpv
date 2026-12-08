// Vigila la normativa de drones: páginas de AESA, el RD 517/2024 en el BOE y la normativa europea (EASA y EUR-Lex).
// Si algo cambia, lo apunta en data/normativa.json (historial + needsReview) para que la guía se revise.
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const FILE = new URL("../data/normativa.json", import.meta.url);
const UA = "Mozilla/5.0 (compatible; RadarFPV/1.0; +https://github.com/silius1985/chollos-drones-fpv)";
const AESA = [
  ["Normativa de UAS/drones", "https://www.seguridadaerea.gob.es/es/ambitos/drones/normativa-de-uas-drones"],
  ["¿Tienes un UAS/dron?", "https://www.seguridadaerea.gob.es/es/ambitos/drones/tienes-un-uas-dron"],
  ["Zonas geográficas de UAS", "https://www.seguridadaerea.gob.es/es/ambitos/drones/zonas-geograficas-de-uas"],
  ["Operaciones con UAS/drones", "https://www.seguridadaerea.gob.es/es/ambitos/drones/operaciones-con-uas-drones"],
];
const BOE_ID = "BOE-A-2024-11377"; // Real Decreto 517/2024

const MONTHS = { enero: 1, febrero: 2, marzo: 3, abril: 4, mayo: 5, junio: 6, julio: 7, agosto: 8, septiembre: 9, octubre: 10, noviembre: 11, diciembre: 12 };
const now = new Date().toISOString();
const data = JSON.parse(await readFile(FILE, "utf8"));
data.sources ||= {};
data.historial ||= [];

async function get(url, accept = "text/html") {
  const r = await fetch(url, { headers: { "User-Agent": UA, Accept: accept }, signal: AbortSignal.timeout(25000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
}

function note(key, name, url, version, detail) {
  const prev = data.sources[key];
  data.sources[key] = { name, url, version, checked: now, ok: true };
  if (prev && prev.version && prev.version !== version) {
    data.historial.unshift({ fecha: now.slice(0, 10), titulo: `${name}: ${detail}`, url, automatico: true });
    data.needsReview = true;
    console.log(`CAMBIO ${name}: ${prev.version} -> ${version}`);
  } else console.log(`OK ${name}: ${version}`);
}

for (const [name, url] of AESA) {
  try {
    const html = await get(url);
    const main = (html.match(/<main[\s\S]*?<\/main>/i) || [html])[0].replace(/<script[\s\S]*?<\/script>/gi, "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    const m = main.match(/Última modificación:\s*\w+,\s*(\d{1,2})\s+(\w+)\s+(\d{4})/i);
    const date = m ? `${m[3]}-${String(MONTHS[m[2].toLowerCase()] || 0).padStart(2, "0")}-${m[1].padStart(2, "0")}` : null;
    const body = main.replace(/Última modificación:[^A-Z]*/i, "");
    const hash = createHash("sha256").update(body).digest("hex").slice(0, 16);
    note(url, `AESA · ${name}`, url, date ? `${date}#${hash}` : hash, date ? `AESA actualizó la página (${date})` : "el contenido ha cambiado");
    data.sources[url].lastModified = date;
  } catch (e) {
    data.sources[url] = { ...(data.sources[url] || {}), name: `AESA · ${name}`, url, checked: now, ok: false, error: String(e.message) };
    console.log(`ERR ${name}: ${e.message}`);
  }
}

try {
  const j = JSON.parse(await get(`https://www.boe.es/datosabiertos/api/legislacion-consolidada/id/${BOE_ID}/metadatos`, "application/json"));
  const meta = Array.isArray(j.data) ? j.data[0] : j.data || {};
  const upd = meta.fecha_actualizacion || meta.fecha_actualizacion_texto || JSON.stringify(meta).slice(0, 80);
  const url = `https://www.boe.es/buscar/act.php?id=${BOE_ID}`;
  note("boe", "BOE · Real Decreto 517/2024 (texto consolidado)", url, String(upd), `nueva versión consolidada en el BOE (${upd})`);
  data.sources.boe.lastModified = String(upd).replace(/^(\d{4})(\d{2})(\d{2}).*/, "$1-$2-$3");
} catch (e) {
  data.sources.boe = { ...(data.sources.boe || {}), name: "BOE · Real Decreto 517/2024", checked: now, ok: false, error: String(e.message) };
  console.log(`ERR BOE: ${e.message}`);
}

// ---------- Normativa europea ----------
// EUR-Lex: lista de actos que modifican los Reglamentos 2019/947 (operación) y 2019/945 (drones y clases C0–C6)
for (const [celex, name] of [["32019R0947", "UE · Reglamento de Ejecución 2019/947 (cómo se vuela)"], ["32019R0945", "UE · Reglamento Delegado 2019/945 (drones y clases C0–C6)"]]) {
  const url = `https://eur-lex.europa.eu/legal-content/ES/ALL/?uri=CELEX:${celex}`;
  try {
    const html = await get(url);
    const amend = [...new Set([...html.matchAll(/CELEX[:%3A]+(3\d{4}[RLD]\d{4})/g)].map((m) => m[1]).filter((c) => c !== celex && c > celex))].sort();
    if (!html.includes(celex.slice(1))) throw new Error("página sin datos");
    note(`eurlex-${celex}`, name, url, amend.join(",") || "sin modificaciones", `nueva modificación publicada en el Diario Oficial de la UE (${amend.at(-1) || "?"})`);
  } catch (e) { data.sources[`eurlex-${celex}`] = { ...(data.sources[`eurlex-${celex}`] || {}), name, url, checked: now, ok: false, error: String(e.message) }; console.log(`ERR ${name}: ${e.message}`); }
}
// EASA: página de UAS (reglamentos, AMC/GM con sus fechas), opiniones y consultas (NPA)
const EASA = [
  ["EASA · Normativa de drones (UAS)", "https://www.easa.europa.eu/en/regulations/unmanned-aircraft-systems-uas", /\b\d{2}\/\d{2}\/\d{4}\b[^<]{0,200}/g],
  ["EASA · Opinión 06/2026 (registro y Remote ID desde 100 g)", "https://www.easa.europa.eu/en/document-library/opinions/opinion-no-062026", /(Official publication|Publication)[^<]{0,120}|Status[^<]{0,80}/gi],
  ["EASA · Consultas abiertas (NPA)", "https://www.easa.europa.eu/en/document-library/notices-of-proposed-amendment", /NPA\s?20\d{2}-\d{2,3}[^<]{0,160}/g],
];
for (const [name, url, re] of EASA) {
  try {
    const html = (await get(url)).replace(/<script[\s\S]*?<\/script>/gi, "");
    const bits = [...html.matchAll(re)].map((m) => m[0].replace(/\s+/g, " ").trim());
    const relevant = name.includes("NPA") ? bits.filter((b) => /UAS|drone|unmanned|U-space|2019\/94[57]/i.test(b)) : bits;
    if (!relevant.length && !name.includes("NPA")) throw new Error("sin datos legibles");
    const hash = createHash("sha256").update(relevant.join("|")).digest("hex").slice(0, 16);
    note(url, name, url, hash, "EASA ha publicado novedades");
  } catch (e) { data.sources[url] = { ...(data.sources[url] || {}), name, url, checked: now, ok: false, error: String(e.message) }; console.log(`ERR ${name}: ${e.message}`); }
}

data.checked = now;
data.historial = data.historial.slice(0, 30);
await writeFile(FILE, JSON.stringify(data, null, 1));
