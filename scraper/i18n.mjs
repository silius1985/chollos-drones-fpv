// Genera las versiones en otros idiomas a partir de la web en español ya generada en site/.
// Cada idioma vive en site/<código>/ con la misma estructura, así los enlaces relativos siguen funcionando.
// Diccionarios: web/src/i18n/<código>.json  { phrases: {es: tr}, patterns: [[regex, plantilla]], js: {es: tr}, months: [...] }
import { readFile, writeFile, readdir, mkdir, cp, stat } from "node:fs/promises";

export const LANGS = {
  es: ["Español", "es-ES"], en: ["English", "en-GB"], fr: ["Français", "fr-FR"], de: ["Deutsch", "de-DE"], it: ["Italiano", "it-IT"], pt: ["Português", "pt-PT"],
  nl: ["Nederlands", "nl-NL"], pl: ["Polski", "pl-PL"], ro: ["Română", "ro-RO"], cs: ["Čeština", "cs-CZ"], sk: ["Slovenčina", "sk-SK"], sl: ["Slovenščina", "sl-SI"],
  hr: ["Hrvatski", "hr-HR"], hu: ["Magyar", "hu-HU"], bg: ["Български", "bg-BG"], el: ["Ελληνικά", "el-GR"], sv: ["Svenska", "sv-SE"], da: ["Dansk", "da-DK"],
  fi: ["Suomi", "fi-FI"], et: ["Eesti", "et-EE"], lv: ["Latviešu", "lv-LV"], lt: ["Lietuvių", "lt-LT"], ga: ["Gaeilge", "ga-IE"], mt: ["Malti", "mt-MT"],
};
const ES_MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const unesc = (s) => s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");
const escH = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Trozos propios de un idioma: <!--L:it-->…<!--/L--> solo queda en la versión italiana
const pickLang = (h, lang) => h.replace(/<!--L:([a-z]{2})-->([\s\S]*?)<!--\/L-->/g, (_, l, t) => (l === lang ? t : ""));

async function walk(dir, base = dir) {
  const out = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = new URL(e.name + (e.isDirectory() ? "/" : ""), dir);
    if (e.isDirectory()) out.push(...(await walk(p, base)));
    else out.push(p.href.slice(base.href.length));
  }
  return out;
}

function makeTr(dict) {
  const phrases = dict.phrases || {};
  const lower = Object.fromEntries(Object.entries(phrases).map(([k, v]) => [k.toLowerCase(), v]));
  const pats = (dict.patterns || []).map(([re, tpl]) => [new RegExp(re), tpl]);
  const tr = (raw) => {
    const s = raw.trim();
    if (!s) return raw;
    const lead = raw.match(/^\s*/)[0], trail = raw.match(/\s*$/)[0];
    if (phrases[s] != null) return lead + phrases[s] + trail;
    for (const [re, tpl] of pats) {
      const m = s.match(re);
      if (m) {
        const out = tpl.replace(/\{(\d+)(\|[a-z]+)?\}/g, (_, i, f) => {
          let g = m[+i] ?? "";
          if (f === "|t") g = phrases[g] ?? lower[g.toLowerCase()] ?? g;
          if (f === "|tl") g = (phrases[g] ?? lower[g.toLowerCase()] ?? g).toLowerCase();
          if (f === "|m") g = (dict.months || [])[ES_MONTHS.indexOf(g)] ?? g;
          return g;
        });
        return lead + out + trail;
      }
    }
    return raw;
  };
  return tr;
}

function translateHtml(html, tr) {
  // Partes que no se traducen: scripts (salvo datos JSON), estilos y SVG
  const keep = [];
  html = html.replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, (m) => {
    if (/^<script type="application\/(json|ld\+json)"/.test(m)) {
      // traducir valores de texto dentro de los datos
      m = m.replace(/"((?:[^"\\]|\\.)*)"/g, (q, inner) => {
        if (!/[a-záéíóúñ]{3,}/i.test(inner) || /^https?:/.test(inner)) return q;
        const t = tr(JSON.parse(`"${inner}"`));
        return JSON.stringify(t).replace(/</g, "\\u003c");
      });
    }
    keep.push(m);
    return `\u0000${keep.length - 1}\u0000`;
  });
  html = html.replace(/(placeholder|aria-label|title|alt|content|data-on|data-off)="([^"]*)"/g, (m, a, v) => (a === "content" && !/[a-záéíóúñ]{3,} /i.test(v) && !/[a-záéíóúñ]{4,}/i.test(v) ? m : `${a}="${escH(tr(unesc(v)))}"`));
  html = html.replace(/>([^<>\u0000]+)</g, (m, t) => (/[A-Za-zÁÉÍÓÚáéíóúñ]/.test(t) ? `>${escH(tr(unesc(t)))}<` : m));
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => keep[+i]);
}

function translateJs(src, dict, locale) {
  const entries = Object.entries(dict.js || {}).sort((a, b) => b[0].length - a[0].length);
  for (const [k, v] of entries) src = src.split(k).join(v.replace(/(?<=\p{L})'(?=\p{L})/gu, "’"));
  return src.replace(/'es-ES'/g, `'${locale}'`);
}

export async function buildLanguages({ OUT, SRC, SITE_URL, PREVIEW }) {
  const dir = new URL("i18n/", SRC);
  let codes = [];
  try { codes = (await readdir(dir)).filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5)).filter((c) => LANGS[c] && c !== "es"); } catch {}
  const all = ["es", ...codes];
  const files = (await walk(OUT)).filter((f) => !/^([a-z]{2})\//.test(f) || !LANGS[f.slice(0, 2)]);
  const htmlFiles = files.filter((f) => f.endsWith(".html"));
  const pagePath = (f) => f.replace(/index\.html$/, "").replace(/\.html$/, ".html");

  // Selector de idioma y hreflang en cada página (también en las de español)
  const selector = (f, lang) => {
    const depth = f.split("/").length - 1 + (lang === "es" ? 0 : 1);
    const up = "../".repeat(depth) || "./";
    const p = pagePath(f);
    const href = (c) => up + (c === "es" ? "" : c + "/") + (p === "404.html" ? "" : p) + (PREVIEW && !p.endsWith(".html") ? "index.html" : "");
    return `<details class="langsel"><summary aria-label="Idioma">${lang.toUpperCase()}</summary><div>${all.map((c) => `<a href="${href(c)}" hreflang="${c}" lang="${c}"${c === lang ? ' aria-current="true"' : ""}>${LANGS[c][0]}</a>`).join("")}</div></details>`;
  };
  const onlyEs = (f) => /^noticias\/[^/]+\//.test(f); // los artículos propios solo están en español
  const hreflang = (f) => {
    const p = pagePath(f);
    if (p === "404.html" || onlyEs(f)) return "";
    return all.map((c) => `<link rel="alternate" hreflang="${c}" href="${SITE_URL}/${c === "es" ? "" : c + "/"}${p}">`).join("") + `<link rel="alternate" hreflang="x-default" href="${SITE_URL}/${p}">`;
  };
  // Google corta los títulos a ~60 letras y las descripciones a ~160: se recortan ya traducidos
  const clip = (t, n) => (t.length <= n ? t : t.slice(0, n - 1).replace(/\s+\S*$/, "").replace(/[,;:.·]$/, "") + "…");
  const seo = (html) => html.replace(/<title>([^<]*)<\/title>/, (m, t) => `<title>${t.length > 60 ? t.replace(/ · RadarFPV$/, "") : t}</title>`)
    .replace(/(<meta name="description" content=")([^"]*)"/, (m, a, t) => `${a}${escH(clip(unesc(t), 160))}"`);
  const inject = (html, f, lang) => seo(html).replace("</head>", `${hreflang(f)}\n</head>`).replace(/(<button class="btn" id="authBtn" data-open="login">)/, `${selector(f, lang)}$1`);

  for (const lang of codes) {
    const dict = JSON.parse(await readFile(new URL(`${lang}.json`, dir), "utf8"));
    const tr = makeTr(dict);
    const L = new URL(`${lang}/`, OUT);
    await mkdir(L, { recursive: true });
    for (const f of files) {
      if (f.startsWith("data/") || f.startsWith("t/") || /^app(-[a-z]{2})?\.webmanifest$/.test(f) || f === "assets/style.css" || /^assets\/[^/]+\.png$|\.woff2$/.test(f)) continue; // el catálogo se comparte
      const src = new URL(f, OUT), dst = new URL(f, L);
      await mkdir(new URL("./", dst), { recursive: true });
      if (f.endsWith(".html")) {
        let h = await readFile(src, "utf8");
        // quitar el selector/hreflang de la versión española antes de traducir
        h = pickLang(h, lang).replace(/<details class="langsel">[\s\S]*?<\/details>/, "").replace(/(<link rel="alternate" hreflang[^>]*>)+/, "");
        h = translateHtml(h, tr).replace('<html lang="es">', `<html lang="${lang}">`)
          .replace(/(data-fu="https:\/\/radarfpv\.com\/)(precio\/)/g, `$1${lang}/$2`)
          .replace(/(rel="canonical" href="|property="og:url" content=")([^"]+)"/g, (m, a, url) => onlyEs(f) ? m : `${a}${url.replace(SITE_URL + "/", `${SITE_URL}/${lang}/`)}"`)
          .replace('href="/app.webmanifest"', `href="/app-${lang}.webmanifest"`)
          .replace('content="es_ES"', `content="${LANGS[lang][1].replace("-", "_")}"`)
          .replace(/<script>window\.OF=/, `<script>window.LANG="${lang}";window.OF=`);
        await writeFile(dst, inject(h, f, lang));
      } else if (f.endsWith(".js")) {
        let j = translateJs(await readFile(src, "utf8"), dict, LANGS[lang][1]);
        if (f.endsWith("buscar.js")) j = j.replace("||'../data/'", "||'../../data/'");
        await writeFile(dst, j);
      } else if (f === "sitemap.xml" || f === "robots.txt") continue;
      else await cp(src, dst);
    }
  }
  // La versión en español se remata al final: los otros idiomas se traducen desde el texto completo
  for (const f of htmlFiles) {
    const u = new URL(f, OUT);
    await writeFile(u, inject(pickLang(await readFile(u, "utf8"), "es"), f, "es"));
  }
  // Sitemap con todos los idiomas
  try {
    const sm = await readFile(new URL("sitemap.xml", OUT), "utf8");
    const urls = [...sm.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
    const extra = codes.flatMap((c) => urls.filter((u) => !/<loc>[^<]*\/noticias\/[^/<]+\//.test(u)).map((u) => `<url>${u.replace(`<loc>${SITE_URL}/`, `<loc>${SITE_URL}/${c}/`)}</url>`));
    await writeFile(new URL("sitemap.xml", OUT), sm.replace("</urlset>", extra.join("\n") + "\n</urlset>"));
  } catch {}
  return all;
}
