// RadarFPV · Worker de vídeos (Cloudflare). Recibe las subidas directas de los pilotos y sirve los vídeos desde R2.
// Necesita un binding R2 llamado VIDEOS -> bucket "radarfpv-videos".
// POST /upload  (cabecera Authorization: Bearer <token de sesión de Supabase>, cuerpo = el archivo de vídeo)
// GET  /v/<clave>  (reproducción, con soporte de Range para poder avanzar en el vídeo)
const SUPABASE_URL = "https://tazczpgmyztfzwdforah.supabase.co";
const SUPABASE_KEY = "sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR"; // clave pública
const ORIGINS = ["https://radarfpv.com", "https://www.radarfpv.com"];
const MAX = 95 * 1024 * 1024; // subida en un solo envío (límite de Workers gratis: 100 MB)
const MAX_TOTAL = 520 * 1024 * 1024; // subida por partes: 30 s de DJI O4 Pro en 4K caben de sobra
const PART = 50 * 1024 * 1024;
const PER_DAY = 5;
const TYPES = { "video/mp4": "mp4", "video/quicktime": "mov", "video/webm": "webm" };
const IMG = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" }; // fotos de noticias (solo administradores)

const cors = (o) => ({
  "Access-Control-Allow-Origin": o,
  "Access-Control-Allow-Methods": "GET,HEAD,POST,PUT,OPTIONS",
  "Access-Control-Allow-Headers": "Authorization,Content-Type,Range",
  "Access-Control-Expose-Headers": "Content-Length,Content-Range,Accept-Ranges,ETag",
  "Vary": "Origin",
});
async function who(req) {
  const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
  if (!tok) return null;
  const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${tok}` } });
  return u.ok ? u.json() : null;
}
const json = (o, status, ao) => new Response(JSON.stringify(o), { status, headers: { ...cors(ao), "Content-Type": "application/json; charset=utf-8" } });

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const origin = req.headers.get("Origin") || "";
    const ao = ORIGINS.includes(origin) ? origin : ORIGINS[0];
    if (req.method === "OPTIONS") return new Response(null, { headers: cors(url.pathname.startsWith("/v/") ? "*" : ao) });

    // ---- Subida por partes (vídeos de hasta ~500 MB) ----
    if (url.pathname.startsWith("/mpu/")) {
      if (!ORIGINS.includes(origin)) return json({ error: "Origen no permitido" }, 403, ao);
      const user = await who(req);
      if (!user) return json({ error: "Tu sesión ha caducado. Vuelve a entrar." }, 401, ao);
      const step = url.pathname.slice(5);
      if (step === "create" && req.method === "POST") {
        const { type, size } = await req.json().catch(() => ({}));
        const ext = TYPES[String(type || "").toLowerCase()];
        if (!ext) return json({ error: "Formato no válido: sube un vídeo MP4, MOV o WebM" }, 415, ao);
        if (!(size > 0) || size > MAX_TOTAL) return json({ error: "El vídeo puede pesar como máximo 500 MB" }, 413, ao);
        const day = new Date().toISOString().slice(0, 10);
        const prev = await env.VIDEOS.list({ prefix: `u/${user.id}/${day}` });
        if (prev.objects.length >= PER_DAY) return json({ error: `Máximo ${PER_DAY} subidas al día` }, 429, ao);
        const key = `u/${user.id}/${day}-${crypto.randomUUID().slice(0, 12)}.${ext}`;
        const up = await env.VIDEOS.createMultipartUpload(key, { httpMetadata: { contentType: type }, customMetadata: { user: user.id } });
        return json({ key, uploadId: up.uploadId, partSize: PART }, 200, ao);
      }
      const key = url.searchParams.get("key") || "", uploadId = url.searchParams.get("uploadId") || "";
      if (!key.startsWith(`u/${user.id}/`) || !uploadId) return json({ error: "Subida no válida" }, 400, ao);
      const up = env.VIDEOS.resumeMultipartUpload(key, uploadId);
      if (step === "part" && req.method === "PUT") {
        const n = Number(url.searchParams.get("part"));
        const len = Number(req.headers.get("Content-Length") || 0);
        if (!(n >= 1 && n <= 12) || !len || len > PART) return json({ error: "Trozo de vídeo no válido" }, 400, ao);
        const part = await up.uploadPart(n, req.body);
        return json({ partNumber: part.partNumber, etag: part.etag }, 200, ao);
      }
      if (step === "complete" && req.method === "POST") {
        const { parts } = await req.json().catch(() => ({}));
        if (!Array.isArray(parts) || !parts.length) return json({ error: "Subida incompleta" }, 400, ao);
        const obj = await up.complete(parts);
        if (obj.size > MAX_TOTAL) { await env.VIDEOS.delete(key); return json({ error: "El vídeo puede pesar como máximo 500 MB" }, 413, ao); }
        return json({ key, url: `${url.origin}/v/${key}` }, 200, ao);
      }
      if (step === "abort" && req.method === "POST") { try { await up.abort(); } catch {} return json({ ok: true }, 200, ao); }
      return json({ error: "No encontrado" }, 404, ao);
    }

    // ---- Subida en un solo envío ----
    if (url.pathname === "/upload" && req.method === "POST") {
      if (!ORIGINS.includes(origin)) return json({ error: "Origen no permitido" }, 403, ao);
      const tok = (req.headers.get("Authorization") || "").replace(/^Bearer\s+/i, "");
      if (!tok) return json({ error: "Inicia sesión para subir vídeos" }, 401, ao);
      const u = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${tok}` } });
      if (!u.ok) return json({ error: "Tu sesión ha caducado. Vuelve a entrar." }, 401, ao);
      const user = await u.json();
      const ct = (req.headers.get("Content-Type") || "").split(";")[0].trim().toLowerCase();
      const len = Number(req.headers.get("Content-Length") || 0);
      if (IMG[ct]) {
        const pr = await fetch(`${SUPABASE_URL}/rest/v1/profiles?id=eq.${user.id}&select=is_admin`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${tok}` } }).then((r) => r.json()).catch(() => []);
        if (!pr?.[0]?.is_admin) return json({ error: "Solo administradores" }, 403, ao);
        if (!len || len > 8 * 1024 * 1024) return json({ error: "La foto puede pesar como máximo 8 MB" }, 413, ao);
        const key = `u/${user.id}/n-${Date.now()}-${crypto.randomUUID().slice(0, 8)}.${IMG[ct]}`;
        await env.VIDEOS.put(key, req.body, { httpMetadata: { contentType: ct } });
        return json({ key, url: `${url.origin}/v/${key}` }, 200, ao);
      }
      const ext = TYPES[ct];
      if (!ext) return json({ error: "Formato no válido: sube un vídeo MP4, MOV o WebM" }, 415, ao);
      if (!len) return json({ error: "No se ha recibido el vídeo" }, 411, ao);
      if (len > MAX) return json({ error: "El vídeo puede pesar como máximo 95 MB" }, 413, ao);
      const day = new Date().toISOString().slice(0, 10);
      const prev = await env.VIDEOS.list({ prefix: `u/${user.id}/${day}` });
      if (prev.objects.length >= PER_DAY) return json({ error: `Máximo ${PER_DAY} subidas al día` }, 429, ao);
      const key = `u/${user.id}/${day}-${crypto.randomUUID().slice(0, 12)}.${ext}`;
      await env.VIDEOS.put(key, req.body, { httpMetadata: { contentType: ct }, customMetadata: { user: user.id } });
      return json({ key, url: `${url.origin}/v/${key}` }, 200, ao);
    }

    // ---- Reproducción ----
    // Miniaturas de YouTube servidas desde aquí: así YouTube/Google no ve la IP de quien visita RadarFPV
    const yt = url.pathname.match(/^\/yt\/([\w-]{11})$/);
    if (yt && req.method === "GET") {
      const r = await fetch(`https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, { cf: { cacheTtl: 604800, cacheEverything: true } });
      if (!r.ok) return new Response("No encontrada", { status: 404 });
      return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800", "Access-Control-Allow-Origin": "*" } });
    }
    if (url.pathname.startsWith("/v/") && (req.method === "GET" || req.method === "HEAD")) {
      const key = decodeURIComponent(url.pathname.slice(3));
      if (!/^u\/[0-9a-f-]{36}\/[\w.-]+$/.test(key)) return new Response("No encontrado", { status: 404, headers: cors("*") });
      const opts = {};
      const range = req.headers.get("Range");
      const m = range && range.match(/bytes=(\d*)-(\d*)/);
      if (m && (m[1] || m[2])) {
        if (m[1]) opts.range = m[2] ? { offset: +m[1], length: +m[2] - +m[1] + 1 } : { offset: +m[1] };
        else opts.range = { suffix: +m[2] };
      }
      const obj = req.method === "HEAD" ? await env.VIDEOS.head(key) : await env.VIDEOS.get(key, opts);
      if (!obj) return new Response("No encontrado", { status: 404, headers: cors("*") });
      const h = new Headers(cors("*"));
      obj.writeHttpMetadata(h);
      h.set("Accept-Ranges", "bytes");
      h.set("Cache-Control", "public, max-age=86400");
      h.set("ETag", obj.httpEtag);
      if (opts.range && obj.range && req.method !== "HEAD") {
        const off = obj.range.offset ?? obj.size - obj.range.suffix;
        const ln = obj.range.length ?? obj.size - off;
        h.set("Content-Range", `bytes ${off}-${off + ln - 1}/${obj.size}`);
        h.set("Content-Length", String(ln));
        return new Response(obj.body, { status: 206, headers: h });
      }
      h.set("Content-Length", String(obj.size));
      return new Response(req.method === "HEAD" ? null : obj.body, { headers: h });
    }

    return new Response("RadarFPV · vídeos", { headers: cors("*") });
  },
};
