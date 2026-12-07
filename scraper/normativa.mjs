// Vigila la normativa de drones: páginas de AESA y el texto consolidado del RD 517/2024 en el BOE.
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

data.checked = now;
data.historial = data.historial.slice(0, 30);
await writeFile(FILE, JSON.stringify(data, null, 1));
