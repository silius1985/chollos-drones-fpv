// RadarFPV · servidor de miniaturas de YouTube (sin subida de archivos).
// GET /yt/<id de 11 caracteres> → miniatura de YouTube servida desde nuestro dominio (caché 7 días)
export default {
  async fetch(req) {
    const url = new URL(req.url);
    const yt = url.pathname.match(/^\/yt\/([\w-]{11})$/);
    if (yt && req.method === "GET") {
      const r = await fetch(`https://i.ytimg.com/vi/${yt[1]}/hqdefault.jpg`, { cf: { cacheTtl: 604800, cacheEverything: true } });
      if (!r.ok) return new Response("No encontrada", { status: 404 });
      return new Response(r.body, { headers: { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=604800", "Access-Control-Allow-Origin": "*" } });
    }
    return new Response("No encontrado", { status: 404 });
  },
};
