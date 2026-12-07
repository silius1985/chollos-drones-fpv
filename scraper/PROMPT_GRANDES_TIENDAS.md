# Búsqueda en grandes tiendas (tarea programada de Claude, cada 4 h)

Objetivo: actualizar `data/curated.json` del repositorio silius1985/chollos-drones-fpv con ofertas de
**drones con cámara** y **drones de juguete** en tiendas que no se pueden leer automáticamente desde GitHub.

Tiendas a revisar (web search + abrir la ficha de cada producto):
- Comerciales: El Corte Inglés, Fnac, PcComponentes, MediaMarkt, Amazon.es (vendido y enviado por Amazon), Carrefour, Worten, DJI Store España, Alcampo, Coolmod, Mi Store.
- Juguete: Amazon.es (vendido por Amazon), Toys R Us España, Juguettos, Juguetilandia, Carrefour, El Corte Inglés, Fnac, Imaginarium, Alcampo, Lidl, Decathlon.

Además, cualquier otra tienda de España o de la UE que aparezca en la búsqueda, siempre que cumpla las reglas.

Reglas:
1. Solo ofertas que sigan activas, verificadas en la página del producto en esta ejecución.
2. Precio FINAL: IVA incluido, vendido y enviado desde España/UE por la propia tienda. Nada de vendedores de marketplace que envían desde fuera de la UE (aranceles/aduanas). Si el envío no es gratis, súmalo al precio.
3. Descuento real ≥10% sobre el precio habitual de esa tienda (no sobre un PVPR inflado). Si dudas, descártalo.
4. Comerciales: solo marcas buenas (DJI, Autel, Insta360/Antigravity, HOVERAir, Potensic Atom). Juguete: drones infantiles o de iniciación de marcas conocidas (Holy Stone, Potensic, Syma, DEERC, Ninco, Silverlit, etc.).
5. Quitar del fichero las ofertas que hayan caducado.

Formato de `data/curated.json`:
{"updated":"<ISO>","deals":[{"id":"<tienda>:<slug>","store":"PcComponentes","storeCountry":"ES","shipping":"Envío gratis desde España",
 "section":"comercial"|"juguete","sub":"Drones con cámara"|"Juguete","title":"...","url":"<ficha>","image":"<url imagen o vacío>",
 "price":0,"was":0,"discount":0,"lowest":false,"firstSeen":"<ISO>"}]}

Luego commit y push a main con el mensaje "Grandes tiendas actualizadas <fecha>".

## Normativa (en la misma ejecución)
Abre `data/normativa.json`. Si `needsReview` es true:
1. Lee las páginas oficiales que han cambiado (los enlaces del historial con "automatico": true) y, si hace falta, el BOE.
2. Reescribe en `guia` solo los apartados afectados, en lenguaje claro y sin copiar frases literales; cada apartado con su enlace oficial.
3. Si el cambio es relevante para los pilotos, sustituye el título automático del historial por uno claro (p. ej. "AESA cambia los requisitos del seguro").
4. Pon `needsReview` a false y `reviewed` a la fecha de hoy.
No inventes requisitos: si algo no está claro en la fuente oficial, deja el texto anterior y enlaza la fuente.
