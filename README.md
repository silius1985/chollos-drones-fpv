# RadarFPV

Buscador automático de chollos de drones FPV, piezas, drones con cámara y drones de juguete en tiendas de España y la UE (precio final con IVA, sin aduanas), con comunidad FPV: spots, pilotos, segunda mano, eventos, normativa y recompensas.

## Cómo funciona
- `.github/workflows/buscar.yml` — cada 4 h: busca ofertas (`scraper/run.mjs`), guarda `data/deals.json`, genera la web (`scraper/build-site.mjs`) y la publica en GitHub Pages.
- `.github/workflows/normativa.yml` — cada 4 días: vigila AESA y el BOE (`scraper/normativa.mjs`) y apunta los cambios en `data/normativa.json`.
- Tarea programada de Claude (cada 4 h): grandes tiendas y jugueterías → `data/curated.json`, y revisión de la guía de normativa cuando hay cambios. Instrucciones en `scraper/PROMPT_GRANDES_TIENDAS.md`.

## Web
- `web/src/` — plantillas: `pages/*.html` (secciones), `assets/` (estilos, scripts, logo, imagen para redes).
- La web generada (`site/`) lleva las ofertas y la normativa ya escritas en el HTML (SEO), páginas por categoría y subcategoría, datos estructurados, `sitemap.xml` y `robots.txt`.
- `SITE_URL` (variable del repositorio) = dirección pública; cámbiala al tener dominio propio.
- Alternativa: Netlify con `netlify.toml` (ojo, el plan gratis solo da ~20 publicaciones al mes).

## Tiendas
`scraper/sources.mjs` — añade tiendas aquí (Shopify y WooCommerce se detectan solas).
