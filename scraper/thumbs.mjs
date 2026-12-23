// Miniaturas propias: las fotos de las tiendas pesan hasta 1 MB y a veces fallan. Aquí se reducen a unos pocos KB
// (WebP, sin bordes blancos) y se sirven desde radarfpv.com/t/. Se guardan en .thumbs (caché de GitHub Actions)
// para no volver a pedirlas. Si algo falla, la web sigue usando la foto original de la tienda.
import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile, readdir, rm, access } from "node:fs/promises";

const DIR = new URL("../.thumbs/", import.meta.url), DAY = 864e5;
const UA = "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com/anunciate/#tiendas)";
const key = (u) => createHash("sha1").update(u).digest("hex").slice(0, 14);
const readJson = async (f) => { try { return JSON.parse(await readFile(new URL(f, DIR), "utf8")); } catch { return {}; } };
const exists = async (f) => { try { await access(new URL(f, DIR)); return true; } catch { return false; } };

// Fotos que no son del producto: logos, relleno, iconos… y direcciones mal formadas
export const BADIMG = /logo|placeholder|no[-_]?image|no[-_]?photo|default[-_]image|spacer|blank|pixel|sprite|stickers\/|\/category\/|\.svg(\?|$)|\.gif(\?|$)/i;
export const fixImg = (u) => { u = String(u || "").trim().replace(/^\/\//, "https://").replace(/^(https?:\/\/[^/]+)\/[\w-]+\.html\/+/i, "$1/"); return /^https?:\/\//.test(u) && !BADIMG.test(u.replace(/^https?:\/\/[^/]+/, "")) ? u : ""; };

let sharp = null;
async function down(u) {
  const r = await fetch(u, { headers: { "User-Agent": UA, Accept: "image/webp,image/*,*/*;q=0.5" }, signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error("HTTP " + r.status);
  if (+(r.headers.get("content-length") || 0) > 9e6) throw new Error("demasiado grande");
  const b = Buffer.from(await r.arrayBuffer()); if (b.length < 300) throw new Error("vacía");
  return b;
}
// Quita los márgenes blancos para que el producto llene la tarjeta
async function clean(buf) {
  const base = sharp(buf, { failOn: "none", limitInputPixels: 80e6 }).rotate().flatten({ background: "#ffffff" });
  const m0 = await base.clone().metadata(); if (!m0.width || Math.min(m0.width, m0.height) < 60) throw new Error("muy pequeña");
  let out = await base.clone().resize(1100, 1100, { fit: "inside", withoutEnlargement: true }).png({ compressionLevel: 1 }).toBuffer();
  try { const t = await sharp(out).trim({ background: "#ffffff", threshold: 14 }).toBuffer({ resolveWithObject: true }); if (t.info.width > 80 && t.info.height > 60) out = await sharp(t.data).extend({ top: Math.round(t.info.height * 0.04), bottom: Math.round(t.info.height * 0.04), left: Math.round(t.info.width * 0.04), right: Math.round(t.info.width * 0.04), background: "#ffffff" }).png({ compressionLevel: 1 }).toBuffer(); } catch {}
  const m = await sharp(out).metadata(); if (m.width / m.height > 4.5 || m.height / m.width > 4.5) throw new Error("parece un logo");
  return { buf: out, w: m.width, h: m.height, ow: Math.min(m0.width, m0.height) };
}
async function whiteness(buf) { // ¿fondo blanco? (media de las 4 esquinas)
  const { data } = await sharp(buf).resize(12, 12, { fit: "fill" }).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const px = (x, y) => { const i = (y * 12 + x) * 3; return (data[i] + data[i + 1] + data[i + 2]) / 3; }; return (px(0, 0) + px(11, 0) + px(0, 11) + px(11, 11)) / 4;
}

/** urls: fotos de las ofertas · models: [{sl, cands:[url…]}] · budget: tiempo máximo (ms). Devuelve { get(url), model(sl), files } */
export async function buildThumbs({ urls = [], models = [], budget = 0 }) {
  await mkdir(DIR, { recursive: true });
  const idx = await readJson("idx.json"), mod = await readJson("modelos.json"), now = Date.now(), stop = now + budget;
  if (budget) { try { sharp = (await import("sharp")).default; sharp.concurrency(1); } catch { console.log("Miniaturas: sin sharp, se usan las que ya hay"); } }
  let made = 0, bad = 0; const why = {};
  if (sharp && budget) {
    // Modelos primero: es la foto grande de las fichas de precio
    const mq = models.filter((m) => m.cands.length && !(mod[m.sl] && now - mod[m.sl].t < 45 * DAY)); // cada 45 días se vuelve a elegir
    await Promise.all(Array.from({ length: 6 }, async () => { while (mq.length && Date.now() < stop) { const m = mq.shift(); let best = null;
      for (const u of m.cands.slice(0, 5)) { try { const c = await clean(await down(u)), w = await whiteness(c.buf), r = c.w / c.h; const s = (w > 246 ? 3 : w > 235 ? 1.5 : 0) + (c.ow >= 700 ? 2 : c.ow >= 400 ? 1 : c.ow >= 250 ? 0 : -3) + (r > 0.7 && r < 1.9 ? 1 : 0) - (/watermark/i.test(u) ? 3 : 0); if (!best || s > best.s) best = { ...c, s, u }; if (s >= 6) break; } catch {} }
      if (!best || best.s < 0) { if (!mod[m.sl]) mod[m.sl] = { t: now - 40 * DAY, no: 1 }; continue; }
      const a = await sharp(best.buf).resize(720, 560, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer({ resolveWithObject: true });
      await writeFile(new URL(`m-${m.sl}.webp`, DIR), a.data); await writeFile(new URL(`s-${m.sl}.webp`, DIR), await sharp(best.buf).resize(132, 100, { fit: "inside" }).webp({ quality: 72 }).toBuffer());
      mod[m.sl] = { t: now, w: a.info.width, h: a.info.height, u: best.u }; made++; } }));
    const todo = [...new Set(urls)].filter((u) => { const e = idx[key(u)]; return !e || (e.e && now - e.t > Math.min(e.e, 5) * DAY); }), busy = new Map();
    await Promise.all(Array.from({ length: 20 }, async () => { while (todo.length && Date.now() < stop) {
      const i = todo.findIndex((u) => (busy.get(new URL(u).host) || 0) < 4); if (i < 0) { await new Promise((r) => setTimeout(r, 120)); continue; }
      const u = todo.splice(i, 1)[0], h = new URL(u).host, k = key(u); busy.set(h, (busy.get(h) || 0) + 1);
      try { const c = await clean(await down(u)), o = await sharp(c.buf).resize(380, 300, { fit: "inside", withoutEnlargement: true }).webp({ quality: 70 }).toBuffer({ resolveWithObject: true }); await writeFile(new URL(k + ".webp", DIR), o.data); idx[k] = { t: now, w: o.info.width, h: o.info.height }; made++; }
      catch (e) { idx[k] = { t: now, e: (idx[k]?.e || 0) + 1 }; bad++; const w = `${h} ${String(e.message).slice(0, 40)}`; why[w] = (why[w] || 0) + 1; }
      busy.set(h, busy.get(h) - 1);
    } }));
  }
  const used = new Set(urls.map(key)); for (const k of Object.keys(idx)) if (used.has(k) && !idx[k].e) idx[k].t = now; else if (now - idx[k].t > 12 * DAY) { delete idx[k]; await rm(new URL(k + ".webp", DIR), { force: true }); }
  const have = new Set(await readdir(DIR));
  if (budget) { await writeFile(new URL("idx.json", DIR), JSON.stringify(idx)); await writeFile(new URL("modelos.json", DIR), JSON.stringify(mod)); }
  const files = [...have].filter((f) => f.endsWith(".webp") && (/^[ms]-/.test(f) || used.has(f.slice(0, -5))));
  console.log(`Miniaturas: ${files.length} listas, ${made} nuevas, ${bad} con error`); if (bad) console.log("  fallos: " + Object.entries(why).sort((a, b) => b[1] - a[1]).slice(0, 12).map(([k, n]) => `${k} ×${n}`).join(" · "));
  return {
    dir: DIR, files,
    get: (u) => { const k = u && key(u), e = k && idx[k]; return e && !e.e && have.has(k + ".webp") ? { src: `/t/${k}.webp`, w: e.w, h: e.h } : null; },
    broken: (u) => { const e = u && idx[key(u)]; return !!(e && e.e >= 2); },
    model: (sl) => { const m = mod[sl]; return m && !m.no && have.has(`m-${sl}.webp`) ? { src: `/t/m-${sl}.webp`, sm: `/t/s-${sl}.webp`, w: m.w, h: m.h } : null; },
  };
}
