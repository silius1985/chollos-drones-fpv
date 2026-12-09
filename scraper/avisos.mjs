// Avisos al administrador: si hay algo nuevo en el panel (pendientes, denuncias, miembros, camisetas)
// manda un WhatsApp (CallMeBot) y/o un correo. Lo lanza .github/workflows/avisos.yml cada 30 minutos.
// Secretos de GitHub (opcionales, cada canal funciona si están sus datos):
//   WHATSAPP_PHONE (con prefijo, p. ej. +34600111222) y CALLMEBOT_KEY  → WhatsApp
//   SMTP_PASS (contraseña de info@radarfpv.com)                          → correo a siliusfpv@gmail.com
import { readFile, writeFile, mkdir } from "node:fs/promises";

const SB = "https://tazczpgmyztfzwdforah.supabase.co", KEY = "sb_publishable_vXxmtYhi7p4aLRZN-vl_QA_fv_A98TR";
const STATE = new URL("../.cache/avisos.json", import.meta.url);
let since = new Date(Date.now() - 35 * 60e3).toISOString();
try { since = JSON.parse(await readFile(STATE, "utf8")).since || since; } catch {}
const now = new Date().toISOString();

const r = await fetch(`${SB}/rest/v1/rpc/notify_counts`, { method: "POST", headers: { apikey: KEY, "Content-Type": "application/json" }, body: JSON.stringify({ since }) });
if (!r.ok) { console.log("No se pudo consultar Supabase:", r.status, await r.text()); process.exit(0); }
const c = await r.json();
const L = [
  [c.videos, "vídeo", "vídeos", "pendiente de aprobar", "pendientes de aprobar"],
  [c.spots, "spot", "spots", "pendiente", "pendientes"],
  [c.anuncios, "anuncio de segunda mano", "anuncios de segunda mano", "pendiente", "pendientes"],
  [c.eventos, "evento", "eventos", "pendiente", "pendientes"],
  [c.posts, "publicación de la comunidad", "publicaciones de la comunidad", "pendiente", "pendientes"],
  [c.denuncias, "denuncia nueva", "denuncias nuevas", "", ""],
  [c.miembros, "piloto nuevo registrado", "pilotos nuevos registrados", "", ""],
  [c.camisetas, "camiseta nueva que enviar", "camisetas nuevas que enviar", "", ""],
].filter(([n]) => n > 0).map(([n, s, p, ss, pp]) => `• ${n} ${n === 1 ? s : p}${(n === 1 ? ss : pp) ? " " + (n === 1 ? ss : pp) : ""}`);

if (!L.length) { console.log("Nada nuevo desde", since); }
else {
  const text = `🛰️ RadarFPV: novedades en el panel\n${L.join("\n")}\n\nRevísalo en https://radarfpv.com/admin/`;
  console.log(text);
  const { WHATSAPP_PHONE: phone, CALLMEBOT_KEY: wkey, SMTP_PASS: pass } = process.env;
  if (phone && wkey) {
    try {
      const w = await fetch(`https://api.callmebot.com/whatsapp.php?phone=${encodeURIComponent(phone)}&text=${encodeURIComponent(text)}&apikey=${encodeURIComponent(wkey)}`, { signal: AbortSignal.timeout(20000) });
      console.log("WhatsApp:", w.status);
    } catch (e) { console.log("WhatsApp falló:", e.message); }
  }
  if (pass) {
    try {
      const { default: nodemailer } = await import("nodemailer");
      const t = nodemailer.createTransport({ host: "smtp.dondominio.com", port: 587, secure: false, auth: { user: "info@radarfpv.com", pass } });
      await t.sendMail({ from: "RadarFPV <info@radarfpv.com>", to: "siliusfpv@gmail.com", subject: `RadarFPV: ${L.length === 1 ? L[0].slice(2) : "novedades en el panel"}`, text });
      console.log("Correo enviado");
    } catch (e) { console.log("Correo falló:", e.message); }
  }
}
await mkdir(new URL("../.cache/", import.meta.url), { recursive: true });
await writeFile(STATE, JSON.stringify({ since: now }));
