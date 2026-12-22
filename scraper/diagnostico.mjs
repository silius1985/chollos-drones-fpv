// Diagnóstico 2: cómo marca cada tienda el precio rebajado (mira su página de ofertas y dos fichas)
import { SOURCES } from "./sources.mjs";
const UA = "Mozilla/5.0 (compatible; RadarFPVBot/1.0; +https://radarfpv.com/anunciate/#tiendas)";
const g = async (u) => { try { const r = await fetch(u, { headers: { "User-Agent": UA }, signal: AbortSignal.timeout(20000) }); return { s: r.status, u: r.url, t: await r.text() }; } catch (e) { return { s: 0, u, t: "" }; } };
const names = /dronefpvshop|mercadorc|HobbyDrone|aerial-shop|Drone-FPV-Racer|copterfarm|antennenfreund|gensace\.de|stefansliposhop|premium-modellbau|fpvcopter|peckamodel|lindinger|rcprofi|rcsvet|dronexpert|nobshop|dronshop|dronubode|onedrone|6sfull|koptery|n4q|fyft|flyfpv|dronavista|toprc|drone-doctors|ariesrc|farinsframes|kds-rc|dronist|drones\.nl|freakware|elefun|shop\.fpv\.ee|prodrone|hobbytrip|holte|HobbyRC|Prusa/;
const list = SOURCES.filter((s) => names.test(s.name) && s.base);
const PROMO = /(promo|sale|oferta|angebot|aktion|akce|wyprzed|rabat|saldi|offert|soldes|prices-drop|specials?|reduceri|zlavy|zľav|vypredaj|vyprodej|izpard|akcij|tilbud|rea|aanbieding|destockage|bons-plans)/i;
await Promise.all(Array.from({ length: 8 }, async () => { while (list.length) { const s = list.shift(), B = s.base; const h = await g(B + "/");
  const abs = (l, b) => { try { return new URL(l, b).href; } catch { return ""; } };
  const links = (p) => [...new Set([...p.t.matchAll(/<a\b[^>]*href="([^"#]+)"/g)].map((m) => abs(m[1].replace(/&amp;/g, "&"), p.u)))].filter((l) => { try { return new URL(l).hostname.replace(/^www\./, "") === new URL(h.u).hostname.replace(/^www\./, ""); } catch { return false; } });
  const pr = links(h).filter((l) => PROMO.test(new URL(l).pathname)).slice(0, 3); let out = `home ${h.s} promos: ${pr.join(" ")}`;
  const pg = pr[0] ? await g(pr[0]) : h; const base = new Set(links(h));
  const cand = links(pg).filter((l) => (pr[0] ? !base.has(l) : /\d|\.html|product|\/p\//.test(l)) && !/\?|page|login|cart|kosik|account|\.(jpg|png|css|js)/i.test(l)).slice(0, 40); let n = 0;
  const strike = (t) => { const m = [...t.matchAll(/<(?:del|s|span|div|p|strong|small|ins)\b[^>]*(?:class|id|data-[\w-]+)="[^"]*(?:old|was|regular|before|przek|strike|line-through|compare|original|discount|promo|uvp|standard|list|normal|skrt|puvod|pôvod|cross|saving|rrp|retail)[^"]*"[^>]*>[\s\S]{0,160}/gi)].map((x) => x[0].replace(/\s+/g, " ")).filter((x) => /\d[.,]\d\d|\d\s?(€|Kč|zł|kr|lei)/.test(x)); return [...new Set(m.map((x) => x.slice(0, 200)))].slice(0, 3); };
  out += `\n   LISTA ${strike(pg.t).join(" ¦¦ ")}`;
  for (const l of cand) { if (n >= 2) break; const q = await g(l); if (!/"@type"\s*:\s*"Product"|itemprop="price"|product:price:amount/i.test(q.t)) continue; const st = strike(q.t); n++; out += `\n   FICHA ${l.slice(0, 110)} ld:${/"@type"\s*:\s*"Product"/.test(q.t)} ${(q.t.match(/"price"\s*:\s*"?([\d.,]+)/) || [])[1]} => ${st.join(" ¦¦ ").slice(0, 520)}`; }
  console.log(`@@ ${s.name} | ${out.replace(/\n/g, "\n@@ ")}`); } }));
