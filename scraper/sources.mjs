// Tiendas que se revisan cada 4 horas.
// Solo tiendas con almacén en la UE: precio con IVA incluido y sin aduanas al enviar a España.
// type: "woo" (WooCommerce Store API), "shopify" (/products.json), "prestashop" (HTML de listados), "auto" (prueba Shopify y luego WooCommerce)

export const SOURCES = [
  {
    id: "aliexpress",
    name: "AliExpress (almacén UE)",
    country: "EU",
    type: "aliexpress",
    shipping: "Almacén en la UE",
    perKeyword: 25,
    keywords: ["fpv drone bnf", "fpv motor 2207", "fpv flight controller stack", "fpv goggles", "fpv vtx", "elrs receiver", "radiomaster", "lipo 6s fpv", "fpv frame 5 inch", "fpv propeller", "dji drone", "drone niños"],
  },
  {
    id: "iharace",
    fpv: true,
    name: "Iha Race",
    country: "ES",
    type: "woo",
    base: "https://iha-race.com",
    shipping: "Envío desde España",
  },
  {
    id: "dfr",
    fpv: true,
    name: "Drone-FPV-Racer",
    country: "FR",
    type: "prestashop",
    base: "https://www.drone-fpv-racer.com",
    pages: ["/153-promotions", "/446-soldes-"],
    shipping: "Envío desde Francia, sin aduanas",
  },
  {
    id: "iflighteu",
    fpv: true,
    name: "iFlight Europe",
    country: "AT",
    type: "shopify",
    base: "https://iflight-rc.eu",
    shipping: "Envío desde Austria, sin aduanas",
  },
  {
    id: "konex",
    fpv: true,
    name: "KoneX Drone",
    country: "ES",
    type: "shopify",
    base: "https://konexdrone.com",
    shipping: "Envío desde España (gratis desde 149 €)",
  },
  // Resto de tiendas FPV de la UE: el buscador detecta solo si son Shopify o WooCommerce.
  // Si una tienda no se puede leer, se salta y queda apuntada en el registro.
  // CNHL: solo lo que sale de su almacén de la UE (el resto viene de China)
  { id: "cnhl_eu", fpv: true, name: "CNHL (almacén UE)", country: "EU", type: "shopify", base: "https://chinahobbyline.com", collection: "eu-warehouse", shipping: "Almacén en la UE, sin aduanas" },
  { id: "hobbydrone_cz", fpv: true, name: "HobbyDrone", country: "CZ", type: "auto", base: "https://www.hobbydrone.cz", shipping: "Envío desde Chequia a toda la UE" },
  // Básicos para pilotos: impresoras 3D (FDM) y filamento TPU de las tiendas oficiales con almacén en la UE
  { id: "elegoo_eu", fpv: true, tools: true, name: "ELEGOO (tienda UE)", country: "EU", type: "shopify", base: "https://eu.elegoo.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "anycubic_eu", fpv: true, tools: true, name: "Anycubic (tienda UE)", country: "EU", type: "shopify", base: "https://eu.anycubic3d.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "bambulab_eu", fpv: true, tools: true, name: "Bambu Lab (tienda UE)", country: "EU", type: "ldcollection", printersOnly: true, base: "https://eu.store.bambulab.com", list: "https://eu.store.bambulab.com/collections/3d-printer", shipping: "Almacén en la UE, sin aduanas" },
  { id: "creality_eu", fpv: true, tools: true, name: "Creality (tienda UE)", country: "EU", type: "ldcollection", printersOnly: true, base: "https://store.creality.com/eu", list: "https://store.creality.com/eu/collections/3d-printers", shipping: "Almacén en la UE, sin aduanas" },
  { id: "prusa", fpv: true, tools: true, name: "Prusa Research", country: "CZ", type: "ldcollection", base: "https://www.prusa3d.com", list: "https://www.prusa3d.com/es/", links: "https://www\\.prusa3d\\.com/es/producto/[a-z0-9-]*(?:prusa|core-one|mk4|mini|xl)[a-z0-9-]*/", max: 25, shipping: "Envío desde Chequia, sin aduanas" },
  { id: "qidi_eu", fpv: true, tools: true, name: "QIDI (tienda UE)", country: "EU", type: "shopify", base: "https://eu.qidi3d.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "flashforge_eu", fpv: true, tools: true, name: "Flashforge (tienda UE)", country: "EU", type: "shopify", base: "https://eu.flashforge.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "snapmaker_eu", fpv: true, tools: true, name: "Snapmaker (tienda UE)", country: "EU", type: "shopify", base: "https://eu.snapmaker.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "artillery_es", fpv: true, tools: true, name: "Artillery (tienda España)", country: "ES", type: "shopify", base: "https://es.artillery3d.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "itsfpv", fpv: true, name: "ITSFPV", country: "DE", type: "shopify", base: "https://itsfpv.de", shipping: "Envío desde Alemania" },
  { id: "fpvcapital",
    fpv: true, name: "FPV Capital", country: "ES", type: "woo", base: "https://fpvcapital.store", shipping: "Envío desde España" },
  { id: "dronefpvshop_com", name: "dronefpvshop.com", country: "ES", type: "auto", base: "https://www.dronefpvshop.com", shipping: "Envío desde España" },
  { id: "electroya_com", name: "electroya.com", country: "ES", type: "auto", base: "https://www.electroya.com", shipping: "Envío desde España" },
  { id: "maxterdrone_com", name: "maxterdrone.com", country: "ES", type: "auto", base: "https://www.maxterdrone.com", shipping: "Envío desde España" },
  { id: "mercadorc_es", name: "mercadorc.es", country: "ES", type: "auto", base: "https://www.mercadorc.es", shipping: "Envío desde España" },
  { id: "rc_innovations_es", name: "rc-innovations.es", country: "ES", type: "auto", base: "https://www.rc-innovations.es", shipping: "Envío desde España" },
  { id: "seriouslypro_com", name: "seriouslypro.com", country: "ES", type: "auto", base: "https://www.seriouslypro.com", shipping: "Envío desde España" },
  { id: "hpmodelismo_com", name: "hpmodelismo.com", country: "PT", type: "auto", base: "https://www.hpmodelismo.com", shipping: "Envío desde Portugal, sin aduanas" },
  { id: "myfpvworld_com", fpv: true, name: "myfpvworld.com", country: "PT", type: "auto", base: "https://www.myfpvworld.com", shipping: "Envío desde Portugal, sin aduanas" },
  { id: "maisondudrone_com", name: "maisondudrone.com", country: "FR", type: "auto", base: "https://www.maisondudrone.com", shipping: "Envío desde Francia, sin aduanas" },
  { id: "aerial_shop_com", name: "aerial-shop.com", country: "FR", type: "auto", base: "https://www.aerial-shop.com", shipping: "Envío desde Francia, sin aduanas" },
  { id: "all_drones_racers_fr", name: "all-drones-racers.fr", country: "FR", type: "auto", base: "https://www.all-drones-racers.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "dauch_fr", name: "dauch.fr", country: "FR", type: "auto", base: "https://www.dauch.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "fpv24_com", fpv: true, name: "fpv24.com", country: "DE", type: "auto", base: "https://www.fpv24.com", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "camforpro_com", name: "camforpro.com", country: "DE", type: "auto", base: "https://www.camforpro.com", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "globe_flight_de", name: "globe-flight.de", country: "DE", type: "auto", base: "https://www.globe-flight.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "drohnenstore24_de", name: "drohnenstore24.de", country: "DE", type: "auto", base: "https://www.drohnenstore24.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "droneprix_es", name: "droneprix.es", country: "ES", type: "auto", base: "https://droneprix.es", shipping: "Envío desde España" },
  { id: "flashrc_com", name: "flashrc.com", country: "FR", type: "auto", base: "https://www.flashrc.com", shipping: "Envío desde Francia, sin aduanas" },
  { id: "drone_elite_fr", name: "drone-elite.fr", country: "FR", type: "auto", base: "https://drone-elite.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "bizmodel_it", name: "bizmodel.it", country: "IT", type: "auto", base: "https://www.bizmodel.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "dronpro_cz", name: "dronpro.cz", country: "CZ", type: "auto", base: "https://dronpro.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "droneshop_lt", name: "droneshop.lt", country: "LT", type: "auto", base: "https://droneshop.lt", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "drone_doctors_fr", name: "drone-doctors.fr", country: "FR", type: "auto", base: "https://www.drone-doctors.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "fpv_fly_fr", name: "fpv-fly.fr", country: "FR", type: "auto", base: "https://www.fpv-fly.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "rc_drone_3d_com", name: "rc-drone-3d.com", country: "FR", type: "auto", base: "https://www.rc-drone-3d.com", shipping: "Envío desde Francia, sin aduanas" },
  { id: "studiosport_fr", name: "studiosport.fr", country: "FR", type: "auto", base: "https://www.studiosport.fr", shipping: "Envío desde Francia, sin aduanas" },
  { id: "flyingfolk_com", name: "flyingfolk.com", country: "DE", type: "auto", base: "https://www.flyingfolk.com", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "copterfarm_de", name: "copterfarm.de", country: "DE", type: "auto", base: "https://www.copterfarm.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "ampow_com", fpv: true, name: "AMPOW (Ovonic)", country: "DE", type: "auto", base: "https://www.ampow.com", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "antennenfreund_de", name: "antennenfreund.de", country: "DE", type: "auto", base: "https://www.antennenfreund.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "droneful_de", name: "droneful.de", country: "DE", type: "auto", base: "https://www.droneful.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "druckbaer_racing_frames_de", fpv: true, name: "druckbaer-racing-frames.de", country: "DE", type: "auto", base: "https://www.druckbaer-racing-frames.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "flyingmachines_de", name: "flyingmachines.de", country: "DE", type: "auto", base: "https://www.flyingmachines.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "fn_prototyping_com", name: "fn-prototyping.com", country: "DE", type: "auto", base: "https://www.fn-prototyping.com", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "fpv_power_de", name: "fpv-power.de", country: "DE", type: "auto", base: "https://www.fpv-power.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "fpvcopter_de", name: "fpvcopter.de", country: "DE", type: "auto", base: "https://www.fpvcopter.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "freakware_de", name: "freakware.de", country: "DE", type: "auto", base: "https://www.freakware.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "gensace_de", name: "gensace.de", country: "DE", type: "auto", base: "https://www.gensace.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "ka_nickel_eu", name: "ka-nickel.eu", country: "DE", type: "auto", base: "https://www.ka-nickel.eu", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "mylipo_de", name: "mylipo.de", country: "DE", type: "auto", base: "https://www.mylipo.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "n_factory_de", name: "n-factory.de", country: "DE", type: "auto", base: "https://www.n-factory.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "rcfox_de", name: "rcfox.de", country: "DE", type: "auto", base: "https://www.rcfox.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "rctech_de", name: "rctech.de", country: "DE", type: "auto", base: "https://www.rctech.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "shop_rc_hangar15_de", name: "shop.rc-hangar15.de", country: "DE", type: "auto", base: "https://shop.rc-hangar15.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "stefansliposhop_de", name: "stefansliposhop.de", country: "DE", type: "auto", base: "https://www.stefansliposhop.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "dynamrc_eu", name: "dynamrc.eu", country: "DE", type: "auto", base: "https://www.dynamrc.eu", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "premium_modellbau_de", name: "premium-modellbau.de", country: "DE", type: "auto", base: "https://www.premium-modellbau.de", shipping: "Envío desde Alemania, sin aduanas" },
  { id: "costruzionedroni_it", name: "costruzionedroni.it", country: "IT", type: "auto", base: "https://www.costruzionedroni.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "drone24hours_com", name: "drone24hours.com", country: "IT", type: "auto", base: "https://www.drone24hours.com", shipping: "Envío desde Italia, sin aduanas" },
  { id: "farinsframes_com", name: "farinsframes.com", country: "IT", type: "auto", base: "https://www.farinsframes.com", shipping: "Envío desde Italia, sin aduanas" },
  { id: "jonathan_it", name: "jonathan.it", country: "IT", type: "auto", base: "https://www.jonathan.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "personaldrones_it", name: "personaldrones.it", country: "IT", type: "auto", base: "https://www.personaldrones.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "rc_model_it", name: "rc-model.it", country: "IT", type: "auto", base: "https://www.rc-model.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "rhobbyfpv_it", fpv: true, name: "rhobbyfpv.it", country: "IT", type: "auto", base: "https://www.rhobbyfpv.it", shipping: "Envío desde Italia, sin aduanas" },
  { id: "drones_nl", name: "drones.nl", country: "NL", type: "auto", base: "https://www.drones.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "droneshop_nl", name: "droneshop.nl", country: "NL", type: "auto", base: "https://www.droneshop.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "kds_rc_helishop_nl", name: "kds-rc-helishop.nl", country: "NL", type: "auto", base: "https://www.kds-rc-helishop.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "quadcopter_shop_nl", name: "quadcopter-shop.nl", country: "NL", type: "auto", base: "https://www.quadcopter-shop.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "quadcoptersenzo_nl", name: "quadcoptersenzo.nl", country: "NL", type: "auto", base: "https://www.quadcoptersenzo.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "speeddrones_nl", name: "speeddrones.nl", country: "NL", type: "auto", base: "https://www.speeddrones.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "toemen_nl", name: "toemen.nl", country: "NL", type: "auto", base: "https://www.toemen.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "toprc_nl", name: "toprc.nl", country: "NL", type: "auto", base: "https://www.toprc.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  // Marcas con almacén en la UE. Zeee tiene varios almacenes por producto: solo se lee la opción "EU"
  { id: "zeee_eu", fpv: true, name: "Zeee (almacén UE)", country: "EU", type: "shopify", base: "https://zeeebattery.com", collection: "europe", variant: "^EU$", skip: "hard ?case|shorty|rc car", shipping: "Almacén en la UE, sin aduanas" },
  { id: "hoverair_eu", fpv: true, name: "HOVERAir (tienda UE)", country: "EU", type: "shopify", base: "https://eu.hoverair.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "telesin_eu", name: "Telesin (almacén UE)", country: "EU", type: "shopify", base: "https://www.telesinstore.com", collection: "eu-warehouse", skip: "phone|galaxy|iphone|fog|fill light|keyboard", shipping: "Almacén en la UE, sin aduanas" },
  { id: "neewer_eu", name: "Neewer (tienda UE)", country: "EU", type: "shopify", base: "https://eu.neewer.com", shipping: "Almacén en la UE, sin aduanas" },
  // FNIRSI (soldadores, multímetros): siempre "a mitad de precio", así que solo cuenta para comparar, no como chollo
  { id: "fnirsi_eu", fpv: true, soloCat: true, name: "FNIRSI (almacén UE)", country: "EU", type: "shopify", base: "https://www.fnirsi.com", collection: "in-stock-at-eu-warehouse", shipping: "Almacén en la UE, sin aduanas" },
  // Pidieron salir ellos mismos (19/12/2026). Envían a Países Bajos y Bélgica
  { id: "fpvshop_nl", fpv: true, name: "FPVshop.nl", country: "NL", type: "woo", base: "https://fpvshop.nl", shipping: "Envío desde Países Bajos, sin aduanas" },
  { id: "torvol", fpv: true, brand: "Torvol", cookie: "aelia_cs_selected_currency=EUR; aelia_customer_country=ES", name: "Torvol (tienda oficial)", country: "EU", type: "woo", base: "https://torvol.com", shipping: "Almacén en la UE, sin aduanas" },
  { id: "drone_parts_center_com", name: "drone-parts-center.com", country: "BE", type: "auto", base: "https://www.drone-parts-center.com", shipping: "Envío desde Bélgica, sin aduanas" },
  { id: "sastekwads_be", name: "sastekwads.be", country: "BE", type: "auto", base: "https://www.sastekwads.be", shipping: "Envío desde Bélgica, sin aduanas" },
  { id: "der_schweighofer_at", name: "der-schweighofer.at", country: "AT", type: "auto", base: "https://www.der-schweighofer.at", shipping: "Envío desde Austria, sin aduanas" },
  { id: "lindinger_at", name: "lindinger.at", country: "AT", type: "auto", base: "https://www.lindinger.at", shipping: "Envío desde Austria, sin aduanas" },
  { id: "modell_hubschrauber_at", name: "modell-hubschrauber.at", country: "AT", type: "auto", base: "https://www.modell-hubschrauber.at", shipping: "Envío desde Austria, sin aduanas" },
  { id: "rotorama_cz", name: "rotorama.cz", country: "CZ", type: "auto", base: "https://www.rotorama.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "4fpvquad_cz", fpv: true, name: "4fpvquad.cz", country: "CZ", type: "auto", base: "https://www.4fpvquad.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "6sfull_cz", name: "6sfull.cz", country: "CZ", type: "auto", base: "https://www.6sfull.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "flytime_cz", name: "flytime.cz", country: "CZ", type: "auto", base: "https://www.flytime.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "fyft_cz", name: "fyft.cz", country: "CZ", type: "auto", base: "https://www.fyft.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "koptery_cz", name: "koptery.cz", country: "CZ", type: "auto", base: "https://www.koptery.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "n4q_cz", name: "n4q.cz", country: "CZ", type: "auto", base: "https://www.n4q.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "rcstudio_cz", name: "rcstudio.cz", country: "CZ", type: "auto", base: "https://www.rcstudio.cz", shipping: "Envío desde Chequia, sin aduanas" },
  { id: "jbmodel_sk", name: "jbmodel.sk", country: "SK", type: "auto", base: "https://www.jbmodel.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "model_rc_sk", name: "model-rc.sk", country: "SK", type: "auto", base: "https://www.model-rc.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "peckamodel_sk", name: "peckamodel.sk", country: "SK", type: "auto", base: "https://www.peckamodel.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "rcprofi_sk", name: "rcprofi.sk", country: "SK", type: "auto", base: "https://www.rcprofi.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "rcsvet_sk", name: "rcsvet.sk", country: "SK", type: "auto", base: "https://www.rcsvet.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "tatramodel_sk", name: "tatramodel.sk", country: "SK", type: "auto", base: "https://www.tatramodel.sk", shipping: "Envío desde Eslovaquia, sin aduanas" },
  { id: "avifly_pl", name: "avifly.pl", country: "PL", type: "auto", base: "https://www.avifly.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "dronavista_pl", name: "dronavista.pl", country: "PL", type: "auto", base: "https://www.dronavista.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "dronexpert_eu", name: "dronexpert.eu", country: "PL", type: "auto", base: "https://www.dronexpert.eu", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "dronopedia_pl", name: "dronopedia.pl", country: "PL", type: "auto", base: "https://www.dronopedia.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "flyfpv_pl", fpv: true, name: "flyfpv.pl", country: "PL", type: "auto", base: "https://www.flyfpv.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "flyrabbit_pl", name: "flyrabbit.pl", country: "PL", type: "auto", base: "https://www.flyrabbit.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "fpv_pl", name: "fpv.pl", country: "PL", type: "auto", base: "https://www.fpv.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "megadron_pl", name: "megadron.pl", country: "PL", type: "auto", base: "https://www.megadron.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "nobshop_pl", name: "nobshop.pl", country: "PL", type: "auto", base: "https://www.nobshop.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "rcmaniak_pl", name: "rcmaniak.pl", country: "PL", type: "auto", base: "https://www.rcmaniak.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "shop_prodrone_pl", name: "shop.prodrone.pl", country: "PL", type: "auto", base: "https://shop.prodrone.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "tojalece_pl", name: "tojalece.pl", country: "PL", type: "auto", base: "https://www.tojalece.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "xorr_pl", name: "xorr.pl", country: "PL", type: "auto", base: "https://www.xorr.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "znowodronach_pl", name: "znowodronach.pl", country: "PL", type: "auto", base: "https://www.znowodronach.pl", shipping: "Envío desde Polonia, sin aduanas" },
  { id: "kopterworx_com", name: "kopterworx.com", country: "SI", type: "auto", base: "https://www.kopterworx.com", shipping: "Envío desde Eslovenia, sin aduanas" },
  { id: "lipo_si", name: "lipo.si", country: "SI", type: "auto", base: "https://www.lipo.si", shipping: "Envío desde Eslovenia, sin aduanas" },
  { id: "onedrone_com", name: "onedrone.com", country: "SI", type: "auto", base: "https://www.onedrone.com", shipping: "Envío desde Eslovenia, sin aduanas" },
  { id: "orqafpv_com", fpv: true, name: "orqafpv.com", country: "HR", type: "auto", base: "https://www.orqafpv.com", shipping: "Envío desde Croacia, sin aduanas" },
  { id: "fpvgarage_eu", fpv: true, name: "fpvgarage.eu", country: "HU", type: "auto", base: "https://www.fpvgarage.eu", shipping: "Envío desde Hungría, sin aduanas" },
  { id: "fpvracestore_eu", fpv: true, name: "fpvracestore.eu", country: "HU", type: "auto", base: "https://www.fpvracestore.eu", shipping: "Envío desde Hungría, sin aduanas" },
  { id: "cizfpv_ro", name: "cizfpv.ro", country: "RO", type: "auto", base: "https://www.cizfpv.ro", shipping: "Envío desde Rumanía, sin aduanas" },
  { id: "dronshop_ro", name: "dronshop.ro", country: "RO", type: "auto", base: "https://www.dronshop.ro", shipping: "Envío desde Rumanía, sin aduanas" },
  { id: "fxmodells_ro", name: "fxmodells.ro", country: "RO", type: "auto", base: "https://www.fxmodells.ro", shipping: "Envío desde Rumanía, sin aduanas" },
  { id: "idrones_ro", name: "idrones.ro", country: "RO", type: "auto", base: "https://www.idrones.ro", shipping: "Envío desde Rumanía, sin aduanas" },
  { id: "iflyfpv_ro", fpv: true, name: "iflyfpv.ro", country: "RO", type: "auto", base: "https://www.iflyfpv.ro", shipping: "Envío desde Rumanía, sin aduanas" },
  { id: "drones_bg", name: "drones.bg", country: "BG", type: "auto", base: "https://www.drones.bg", shipping: "Envío desde Bulgaria, sin aduanas" },
  { id: "fpvscape_com", fpv: true, name: "fpvscape.com", country: "BG", type: "auto", base: "https://www.fpvscape.com", shipping: "Envío desde Bulgaria, sin aduanas" },
  { id: "ariesrc_gr", name: "ariesrc.gr", country: "GR", type: "auto", base: "https://www.ariesrc.gr", shipping: "Envío desde Grecia, sin aduanas" },
  { id: "heliland_com", name: "heliland.com", country: "GR", type: "auto", base: "https://www.heliland.com", shipping: "Envío desde Grecia, sin aduanas" },
  { id: "hobbytrip_gr", name: "hobbytrip.gr", country: "GR", type: "auto", base: "https://www.hobbytrip.gr", shipping: "Envío desde Grecia, sin aduanas" },
  { id: "mydroneparts_eu", name: "mydroneparts.eu", country: "LT", type: "auto", base: "https://www.mydroneparts.eu", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "dronai_lt", name: "dronai.lt", country: "LT", type: "auto", base: "https://www.dronai.lt", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "1dronas_lt", name: "1dronas.lt", country: "LT", type: "auto", base: "https://www.1dronas.lt", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "rcdalys_lt", name: "rcdalys.lt", country: "LT", type: "auto", base: "https://www.rcdalys.lt", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "rcshop_lt", name: "rcshop.lt", country: "LT", type: "auto", base: "https://www.rcshop.lt", shipping: "Envío desde Lituania, sin aduanas" },
  { id: "brickracing_com", name: "brickracing.com", country: "LV", type: "auto", base: "https://www.brickracing.com", shipping: "Envío desde Letonia, sin aduanas" },
  { id: "dronubode_lv", name: "dronubode.lv", country: "LV", type: "auto", base: "https://www.dronubode.lv", shipping: "Envío desde Letonia, sin aduanas" },
  { id: "shop_fpv_ee", fpv: true, name: "shop.fpv.ee", country: "EE", type: "auto", base: "https://shop.fpv.ee", shipping: "Envío desde Estonia, sin aduanas" },
  { id: "emofpvdrones_com", fpv: true, name: "emofpvdrones.com", country: "FI", type: "auto", base: "https://www.emofpvdrones.com", shipping: "Envío desde Finlandia, sin aduanas" },
  { id: "verticalhobby_com", name: "verticalhobby.com", country: "FI", type: "auto", base: "https://www.verticalhobby.com", shipping: "Envío desde Finlandia, sin aduanas" },
  { id: "droneit_se", name: "droneit.se", country: "SE", type: "auto", base: "https://www.droneit.se", shipping: "Envío desde Suecia, sin aduanas" },
  { id: "elefun_se", name: "elefun.se", country: "SE", type: "auto", base: "https://www.elefun.se", shipping: "Envío desde Suecia, sin aduanas" },
  { id: "nordfpv_com", fpv: true, name: "nordfpv.com", country: "SE", type: "auto", base: "https://www.nordfpv.com", shipping: "Envío desde Suecia, sin aduanas" },
  { id: "rcflight_se", name: "rcflight.se", country: "SE", type: "auto", base: "https://www.rcflight.se", shipping: "Envío desde Suecia, sin aduanas" },
  { id: "skanehobby_se", name: "skanehobby.se", country: "SE", type: "auto", base: "https://www.skanehobby.se", shipping: "Envío desde Suecia, sin aduanas" },
  { id: "dronist_dk", name: "dronist.dk", country: "DK", type: "auto", base: "https://www.dronist.dk", shipping: "Envío desde Dinamarca, sin aduanas" },
  { id: "elefun_dk", name: "elefun.dk", country: "DK", type: "auto", base: "https://www.elefun.dk", shipping: "Envío desde Dinamarca, sin aduanas" },
  { id: "holte_modelhobby_dk", name: "holte-modelhobby.dk", country: "DK", type: "auto", base: "https://www.holte-modelhobby.dk", shipping: "Envío desde Dinamarca, sin aduanas" },
  { id: "rc_netbutik_dk", name: "rc-netbutik.dk", country: "DK", type: "auto", base: "https://www.rc-netbutik.dk", shipping: "Envío desde Dinamarca, sin aduanas" },
  { id: "radiocontrolledshop_ie", name: "radiocontrolledshop.ie", country: "IE", type: "auto", base: "https://www.radiocontrolledshop.ie", shipping: "Envío desde Irlanda, sin aduanas" },
];

// Drones comerciales: solo marcas buenas
// Tiendas de fuera de la UE: SOLO para el comparador (nunca en ofertas). Se avisa de aduanas e IVA de importación.
const W = (id, name, country, base, from) => ({ id, name, country, base, type: "auto", fpv: true, world: true, shipping: `Envío desde ${from}: aduanas e IVA al recibir` });
export const WORLD = [
  { ...W("sovol", "Sovol (oficial)", "CN", "https://www.sovol3d.com", "China/EE. UU."), tools: true },
  { ...W("kingroon", "Kingroon (oficial)", "CN", "https://kingroon.com", "China"), tools: true },
  // Tiendas oficiales de marcas
  W("w_betafpv", "BetaFPV (oficial)", "CN", "https://betafpv.com", "China/EE. UU."),
  W("w_radiomaster", "RadioMaster (oficial)", "CN", "https://www.radiomasterrc.com", "China"),
  W("w_tbs", "Team BlackSheep (oficial)", "HK", "https://www.team-blacksheep.com", "Hong Kong"),
  W("w_iflight", "iFlight (oficial)", "CN", "https://shop.iflight.com", "China"),
  W("w_geprc", "GEPRC (oficial)", "CN", "https://geprc.com", "China"),
  W("w_speedybee", "SpeedyBee (oficial)", "CN", "https://www.speedybee.com", "China"),
  W("w_flywoo", "Flywoo (oficial)", "CN", "https://flywoo.net", "China"),
  W("w_hdzero", "HDZero (oficial)", "US", "https://www.hd-zero.com", "EE. UU."),
  W("w_caddx", "Caddx / Walksnail (oficial)", "CN", "https://caddxfpv.com", "China"),
  W("w_foxeer", "Foxeer (oficial)", "CN", "https://www.foxeer.com", "China"),
  W("w_axisflying", "Axisflying (oficial)", "CN", "https://www.axisflying.com", "China"),
  W("w_hglrc", "HGLRC (oficial)", "CN", "https://www.hglrc.com", "China"),
  W("w_darwin", "DarwinFPV (oficial)", "CN", "https://darwinfpv.com", "China"),
  W("w_emax", "EMAX (oficial)", "CN", "https://emaxmodel.com", "China"),
  W("w_holybro", "Holybro (oficial)", "CN", "https://holybro.com", "China"),
  W("w_newbee", "NewBeeDrone (oficial)", "US", "https://newbeedrone.com", "EE. UU."),
  W("w_mepsking", "MEPS King / FPVware (oficial)", "CN", "https://www.fpvware.com", "China (o almacén de EE. UU./UE)"),
  W("w_tattu", "Tattu / Gens Ace (oficial)", "US", "https://genstattu.com", "EE. UU."),
  // Grandes tiendas FPV de EE. UU. y Reino Unido
  W("w_getfpv", "GetFPV", "US", "https://www.getfpv.com", "EE. UU."),
  W("w_rdq", "RaceDayQuads", "US", "https://www.racedayquads.com", "EE. UU."),
  W("w_pyrodrone", "Pyrodrone", "US", "https://pyrodrone.com", "EE. UU."),
  W("w_rotorriot", "Rotor Riot", "US", "https://rotorriot.com", "EE. UU."),
  W("w_myfpvstore", "MyFPVStore", "US", "https://myfpvstore.com", "EE. UU."),
  W("w_quadcopters_uk", "Quadcopters.co.uk", "GB", "https://www.quadcopters.co.uk", "Reino Unido"),
  W("w_unmanned", "Unmanned Tech", "GB", "https://www.unmannedtechshop.co.uk", "Reino Unido"),
  W("w_hobbyrc", "HobbyRC", "GB", "https://www.hobbyrc.co.uk", "Reino Unido"),
];

// Cámaras de acción (la cámara, no sus accesorios)
const CAMACC = /\b(for|para|pour|fur|per|voor|do|dla|pro insta360|mount|support|soporte|case|funda|carcasa|estuche|cage|jaula|filter|filters|filtro|filtros|filtre|filtres|nd\d*|bateria|battery|batterie|akku|cargador|charger|chargeur|lens|lente|protector|protecteur|protection|protege|cache|valise|cable|microfono|mic|selfie|stick|palo|tripode|tripod|adaptador|adapter|correa|strap|arnes|sujecion|montura|kit de accesorios|accessory|accesorios|accessories|lector|webcam|link|memoria|tarjeta|naked|mobile|gimbal|estabilizador|flow|remote|remoto|mando|remplacement|repuesto|cristal|tapa|bolsa|bag|mochila|ventosa|flotador|floaty|pole|monopie|grip|extension|luz|light|hub|dock|cap|guard|guards|cover|sticker|skin|holder|clip|clamp|suporte|hallter|halterung|schutz|tasche|pouch|handle|empunadura|modulo|module|antiempanamiento|anti|placa|protective|glass)\b/;
const CAMRE = /\b(osmo ?(action|360|nano|pocket)|gopro|hero ?1[0-9]|insta360 ?(x\d|ace|go|one|luna)|action ?cam(era)?|camara de(portiva| accion)|akaso|sjcam|akcni kamera insta360)\b/;
export function isActionCam(title, price) {
  const t = String(title).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, " ").replace(/\b(dual|extra|[23]) batter(y|ies)\b/g, " ").trim();
  return price >= 60 && CAMRE.test(t) && !CAMACC.test(t) && !/\b(dron|drone|drohne|antigravity|air unit|bnf|rtf|pnp)\b/.test(t);
}

export const isCamAccessory = (title, price) => { const t = String(title).toLowerCase(); return /\bosmo\b|insta360|gopro/.test(t) && !/\bfpv\b|drone|dron\b|tpu|naked|antigravity/.test(t) && !isActionCam(title, price); };
export const COMMERCIAL_BRANDS = ["dji", "autel", "insta360", "antigravity", "hoverair", "potensic atom"];
// Productos DJI que en realidad son FPV
export const DJI_FPV = ["avata", "goggles", "gafas", "dji fpv", "o4", "o3", "air unit", "motion controller", "integra", "rc motion", "fpv remote"];
// Productos que no son drones ni piezas (se descartan)
export const EXCLUDE = ["gift card","tarjeta regalo","kundenrückläufer","rückläufer"," grade a"," grade b"," grade c"," grade a+","jaar garantie","luxe tas","als nieuw","comme neuf","wie neu","gebraucht","d'occasion","gebruikt","tweedehands","occasion","used ","usado","segunda mano","second hand","b-ware","refurbished","reacondicionado","zonder accu","zonder zender","niet geactiveerd","demo-","ex-demo","defect","averiado","para piezas"," coche","coches ","rc car"," car ","truck","camión","camion ","crawler","buggy","monster truck","1/5 ","1/6 ","1/7 ","1/8 ","1/10","1/12","1/14","1/16","1/18","1/24","1/28","1/32","traxxas","arrma","losi ","axial ","tamiya","hpi ","voiture","rc-auto","rc auto","auto rc","barco","boat","bateau","boot ","helicop","hélicop","hubschrauber","heli ","align t-rex","t-rex ","tank ","panzer","excavat","bagger","tractor","lkw","short course","rock racer","touring","rally","drift car","servo saver","diferencial","differential","amortiguador","shock absorber","neumático","neumaticos","tyre"," tire ","pneu","reifen","llanta","wheel","power 1000", "power 2000", "power auro", "om 8", "mobile", "rs 4", "ronin", " mic ", "dji mic", "micrófono", "microfono", "microphone", "mikrofon", " mic2", "wireless mic", "osmo mobile", "drift", "lexan", "carrosserie", "hobbywing xerun", "1/10", "crawler", "camiseta", "t-shirt", "sticker", "pegatina"];
// Drones de juguete
export const TOY = ["toy", "juguete", "niños", "kids", "holy stone hs2", "hs210", "potensic a2", "mini drone para", "eachine e0"];

// Impresoras 3D y filamento: de las tiendas de impresión 3D solo entran impresoras FDM y TPU (lo que usamos para piezas)
export const TOOLS_KEEP = /\b(tpu|3d printer|printer|impresora|drucker|imprimante|stampante|kobra|centauri|neptune|ender|k1c?|k1 max|k2|k2 plus|a1|a1 mini|p1s|p1p|p2s|x1c|x1e|h2d|h2s|core one|mk4s?)\b/i;
export const TOOLS_DROP = /(resin|resina|photon|saturn|mars|halot|refurbished|reacondicionad|nozzle|hotend|hot end|build plate|plate|spare|replacement|ersatz|kit for|accessory|accesorio|enclosure|dryer|scanner|laser|engraver|falcon|sticker|gift card|egift|bundle \d+ ?kg|adapter|adaptador|filament system|\bcfs\b|\bams\b|webinar|seminario|curso)/i;
// Básicos para pilotos también muestra (sin quitarlas de su sección) las emisoras ELRS, las gafas FPV y las mochilas
export function isEssential(title) {
  const t = ` ${String(title).toLowerCase()} `;
  if (/(backpack|mochila|rucksack|sac à dos|zaino|plecak|batoh)/.test(t)) return true;
  const part = /(strap|correa|faceplate|face plate|foam|espuma|lens|lente|antenna|antena|antenne|battery|batería|bateria|batterie|akku|case|funda|estuche|cover|tapa|protector|fan|ventilador|cable|charger|cargador|screen protector|stick end|gimbal|hall|replacement|recambio|spare|module|módulo|modul|receiver|receptor|récepteur|empfänger|\brx\b|nano rx|lanyard|neck strap|skin|sticker|protection|protección|schutz|combo|fly more|bundle|\\bdrone|\\bdron\\b|avata|dji neo|dji flip|whoop|\\bbnf\\b|\\brtf\\b|kit|tape|pièce|piece|fixation|mount|soporte|halterung|pcb|upgrade|mise à niveau|sim controller|kundenrückläufer|helical|copertura|silicon|sets)/;
  if (part.test(t)) return false;
  if (/goggle|gafas fpv|fpv brille|lunettes fpv|occhiali fpv|gogle fpv/.test(t)) return true;
  if (/(radiomaster (pocket|boxer|zorro|tx12|tx15|tx16|gx12|mt12)|jumper (t-?pro|t20|t15|t14|t12|t-?lite|bumblebee)|betafpv literadio|tbs tango|tbs mambo|commando 8)/.test(t)) return true;
  if (/(transmitter|emisora|radio control|radiocontrol|fernsteuerung|radiocommande|radiocomando)/.test(t) && /(elrs|expresslrs)/.test(t)) return true;
  return false;
}
export const FPV_SUB = [
  ["Básicos para pilotos", ["impresora 3d","impresoras 3d","3d printer","3d-drucker","imprimante 3d","stampante 3d","drukarka 3d","bambu lab","prusa","creality","elegoo","anycubic","qidi","flashforge","filament","filamento","soldering","soldador","soldadura","estaño","lötkolben","fer à souder","saldatore","multimeter","multímetro","smoke stopper","pinecil","ts101","ts80","backpack","mochila","rucksack","sac à dos","zaino","plecak","batoh"]],
  ["Aviones y alas", ["mojito","chupito","caipirinha","flying wing","fixed wing","ala volante","ala fija","avión","avion ","aviones","airplane"," plane","aile volante","flugzeug","nurflügel","glider","planeador","velero rc","warbird","wingspan","envergadura"," wing "]],
  ["Drones", ["bnf", "pnp", "rtf", "drone", "dron ", "whoop", "cinewhoop", "toothpick", "avata", "cuadricóptero"]],
  ["Controladoras de vuelo", ["flight controller", "flightcontroller", "controladora", "contrôleur de vol", "controleur de vol", "flugcontroller", "flugsteuerung", "controllore di volo", "kontroler lotu", "letový kontrolér", " fc ", "stack", " aio", "f405", "f722", "f745", "f7 ", "h743", "h7 ", "g473", "at32f435", "kakute", "matek h7", "matek f4", "matek f7"]],
  ["Electrónica", ["stack", "aio", " esc", "flight controller", "contrôleur", "controlador", " f7", " h7", " f4", "f722", "4-in-1", "4in1"]],
  ["Vídeo y gafas", ["goggles", "gafas", "vtx", "camera", "cámara", "caméra", " o4", " o3", "walksnail", "hdzero", "antenna", "antenne", "antena", "air unit"]],
  ["Radios", ["radio", "elrs", "crossfire", "receiver", "récepteur", "receptor", "radiomaster", "commando", "tracer"]],
  ["Baterías", ["lipo", "li-ion", "battery", "batterie", "batería", "mah"]],
  ["Hélices", ["prop", "hélice", "helice"]],
  ["Motores", ["motor", "moteur", "kv"]],
  ["Frames", ["frame", "chasis", "châssis"]],
  ["Básicos para pilotos", ["charger", "chargeur", "cargador", "ladegerät", "solder", "soldador", "tool", "herramienta", "lipo bag", "bolsa lipo", "lipo safe", "power supply", "fuente de alimentación", "heat shrink", "termorretráctil", "hex driver", "destornillador"]],
];

// En tiendas generalistas de radiocontrol solo entran productos con alguna de estas palabras
export const DRONE_CTX = ["fpv","gemfan","hqprop","hq prop","5 inch","5\"","3 inch","whoop","flying wing","fixed wing","ala volante","avión","avion ","airplane"," plane","aile volante","flugzeug","nurflügel","glider","planeador","warbird","wingspan","envergadura"," wing ","drone","dron","quad","whoop","multicop","multirot","copter","dji","elrs","expresslrs","crossfire","vtx","goggle","gafas","walksnail","hdzero","caddx","runcam","betafpv","iflight","geprc","foxeer","radiomaster","tbs ","speedybee","t-motor","tmotor","emax","flywoo","diatone","holybro","matek","avata","cinewhoop","toothpick","2207","2306","2306.5","1404","1303","0802","1103","1204","1507","2004","2806","4in1","4-in-1","stack","blheli","bluejay","am32","betaflight","inav"];

// Productos y tecnologías desfasados: no se publican aunque estén muy rebajados
export const OBSOLETE = ["phantom 2","phantom 3","phantom 4","inspire 1","mavic pro ","mavic pro platinum","mavic air ","spark ","dji spark","mavic 2 ","tello","avata 1","avata (1","dji avata drone only","mini se ","mavic mini ","dji fpv drone","osmo action 3","qav230","qav250","qav-x","zmr250","zmr 250","qav210","x210","x220","wizard x220","mini 250","f330","f450","s500","naze32","naze 32","cc3d","sp racing f3","spracing f3"," f3 ","f3 flight","omnibus f3","betaflight f3","f1 flight","kiss fc v1","simonk","blheli_32 f3","600tvl","650tvl","700tvl","800tvl","ccd camera","cámara ccd","camera ccd","d4r","d8r","x4r","xm+","xm plus","accst","frsky d8","taranis x9d","x9d plus","flysky fs-i6","fs-i6","fs-ia6","mobius","runcam 2 ","runcam split 1","dji fpv goggles v1","fpv goggles v1","air unit lite","caddx vista","dji fpv system","eachine e58","eachine ev800","ev800d","eachine e010","2204 ","2205 ","2206 ","1806 ","2300kv 2204","5.8g 25mw","ts5823","ts832","rc832","rc805","fatshark dominator v2","fatshark hd2","fatshark attitude"];

// Tecnología FPV actual: si un producto barato la menciona, es una pieza que se usa hoy (entra aunque cueste poco)
export const MODERN = ["elrs","expresslrs","crsf","o4","o3","walksnail","avatar hd","hdzero","betaflight","inav","f722","f7 ","h743","h7 ","g473","at32","f405","aio","blheli_32","bluejay","am32","xt30","xt60","gnb","lava","51466","51477","d90","hq 5.1","t-mount","tpu","gps m10","m10","bmi270","icm42688","6s ","4s 1s","1s ","2s ","whoop","toothpick","cinewhoop","dji o4","goggles 3","goggles n3","goggles x","radiomaster","pocket","boxer","gx12","tx15","rp1","rp2","rp3","ep1","ep2","nano rx","ranger","bandit","ratel 2","phoenix 2","razer","reaper","speedybee","tbs","itsfpv","mojito","chupito","meteor","air65","air75","pavo","aquila"];
// Tecnología superada: abajo del todo (y fuera si es barata)
export const OUTDATED = ["frsky d8","d8 mode","d16","acst","afhds","flysky fs-i6","fs-i6","fs-ia6","spektrum dsm2","dsmx","pwm receiver","ppm receiver","f3 ","f1 ","naze32","cc3d","kiss f3","blheli_s 20a","20a esc","30a esc","simonk","600tvl","700tvl","800tvl","cmos 1000tvl","25mw","eachine","e010","e011","e013","ts5828","tx526","fatshark dominator","attitude v6","hd2","8.4v"];

// Drones estabilizados (con GPS y gimbal): nunca van a la sección FPV.
// Si es el dron, pasa a "Drones con cámara"; si es un accesorio suyo, se descarta.
export const STABILIZED = ["antigravity","insta360 x5","insta360 x4","mavic","dji mini","mini 2","mini 3","mini 4","mini 5","dji air","air 2s","air 3","phantom","inspire","matrice","agras","dji neo","dji flip","lito ","autel","evo lite","evo nano","evo ii","evo 2","potensic atom","atom se","hubsan zino","zino mini","fimi x8","fimi mini","holy stone hs","gimbal drone","drone con gimbal","dron con gimbal","4k gps","gps drone","drone gps","hoverair","antigravity","insta360 a1"];
export const ACCESSORY = ["battery","batería","bateria","batterie","akku","accu","propeller","hélice","helice","propeller guard","protector","filter","filtro","nd ","case","funda","maleta","bag","bolsa","tas ","charger","cargador","chargeur","charging hub","hub","cable","strap","landing pad","sticker","skin","mount","soporte","spare","repuesto","replacement","for dji","para dji","pour dji","compatible"];

// Secciones de outlet, liquidación y fin de serie: suelen ser restos desfasados, no se usan para ofertas
export const OUTLET = ["outlet","liquidaci","clearance","restposten","abverkauf","fin de serie","fin de série","end of line","discontinued","descatalogad","fuori produzione","b-stock","bstock","b stock","open box","openbox","caja abierta","ex demo","demo unit","renewed","reconditionn","ricondizionat","generalüberholt","seconda scelta","2. wahl","embalaje dañado","caja dañada","damaged box","verpackung beschädigt","last chance","ultima oportunidad","última oportunidad","derniere chance","dernière chance","fondo de armario","oportunidad-","/outlet","/liquidacion","/clearance","/restposten","/sale-outlet"];

// Lo que más se vende y está de moda ahora en FPV y drones (peso = cuánto sube en la lista).
// Se combina con las listas de "más vendidos" y las novedades que publican las propias tiendas.
export const TRENDING = [
  [["meteor75 pro","meteor 75 pro"],40],[["meteor65 pro","meteor 65 pro"],35],[["meteor85"],25],
  [["air75 ii","air75 2","air 75 ii","air65 ii","air65 2","air 65 ii"],40],[["aquila20"],20],[["pavo20 pro","pavo 20 pro"],25],[["pavo pico"],20],[["pavo35"],15],
  [["chupito"],45],[["mojito gt","mojito"],50],[["itsfpv","its fpv","era 5","era5","era 3.5","era 5.5"],35],[["betafpv air","air65","air75","air 65","air 75"],35],[["meteor65","meteor75","meteor 65","meteor 75"],35],[["tango 2","tango2"],20],[["crossfire nano","tracer nano"],15],
  [["radiomaster pocket"],35],[["radiomaster boxer"],30],[["tx16s mkii","tx16s mk ii"],25],[["radiomaster gx12","gx12"],30],[["zorro"],15],[["tx15"],25],
  [["elrs","expresslrs"],30],[["gemini"],15],
  [["o4 pro"],40],[["o4 air unit","o4 lite"],35],[["goggles n3"],35],[["goggles 3"],35],[["goggles integra"],20],[["goggles 2"],15],
  [["avata 2"],30],[["dji neo 2","neo 2"],25],[["dji flip"],25],[["mini 5 pro"],35],[["mini 4 pro"],25],[["air 3s"],30],[["mavic 4"],35],[["osmo 360"],20],[["osmo action 5","osmo action 6"],20],[["insta360 x5"],25],[["antigravity a1"],25],
  [["walksnail avatar","moonlight"],20],[["hdzero"],15],[["caddx ascent","caddx walnut"],15],[["runcam thumb"],15],[["gopro hero 13","gopro hero13"],15],
  [["nazgul evoque","nazgul eco","nazgul xl"],20],[["mark5","mark 5"],20],[["cinelog"],20],[["source one"],15],[["chimera"],15],[["cetus x","cetus pro"],20],[["mobula"],20],[["pyrodrone"],10],
  [["speedybee f405","speedybee f7","speedybee master"],20],[["f722"],10],[["aio"],5],
  [["xing2","xing 2"],15],[["velox"],10],[["ecii","eco ii"],10],
  [["gemfan 51466","gemfan 51477","hq 5.1x3","hqprop 5.1"],15],
  [["tattu r-line","r-line v5"],15],[["cnhl"],10],[["gnb"],10],
];
// Marcas FPV de referencia (también se usan para destacar)
export const FPV_BRANDS = ["sub250","newbeedrone","iflight","geprc","betafpv","darwinfpv","darwin fpv","hglrc","skystars","jhemcu","aikon","diatone mamba","mamba f","diatone","flywoo","happymodel","axisflying","hobbywing","xilo","uruav","rotorama","ethix","rotorriot","rotor riot","five33","five 33","newbee","pyrodrone","rush fpv","rushfpv","sequre","mepsking","iflight","truerc","true rc","lumenier","video aerial","vas ","triplefeather","pandarc","aokitec","eachine","holybro","matek","mateksys","brainfpv","flightone","kiss ","ummagawd","rcinpower"," xing","amaxinno","uangel","hyperlite","catalyst machineworks","ovonic","sunpadow","tattu","cnhl","gnb","auline","dogcom","dinogy","isdt","toolkitrc","skyrc","hota ","gemfan","hqprop","dalprop","azure power","ethix","emax","t-motor","tmotor","brotherhobby","sunnysky","foxeer","runcam","caddx","walksnail","hdzero","fatshark","skyzone","orqa","dji","tbs","team blacksheep","radiomaster","jumper","frsky","flysky","speedybee","iflight","geprc","tbs","team blacksheep","radiomaster","foxeer","speedybee","t-motor","tmotor","emax","happymodel","flywoo","diatone","gemfan","hqprop","tattu","caddx","runcam","walksnail","hdzero","dji","axisflying","holybro","rushfpv","rush fpv","brotherhobby","lumenier","jumper"];

// A qué países envía cada tienda (ISO de 2 letras). Si una tienda no está aquí y es Shopify, se lee de su /meta.json;
// si no se sabe, se da por hecho que envía a toda la UE. Revisado a mano en sus páginas de envío.
export const SHIPS = {
  "1dronas.lt": ["LT","LV","EE","FI","PL"],
  // Revisión manual de condiciones de envío (dic 2026)
  "lipo.si": ["SI","HR"],
  "emofpvdrones.com": ["FI"],
  "skanehobby.se": ["SE"],
  "iha-race.com": ["ES"],
  "fpvshop.nl": ["NL","BE"],
  "torvol.com": ["AT","BE","BG","HR","CZ","DK","EE","FI","FR","DE","GR","HU","IE","IT","LV","LT","LU","NL","PL","PT","RO","SK","SI","ES","SE","LI","NO","CH","GB"],
  "rotorama.cz": ["CZ","SK","PL","DE","AT","HU","BE","DK","HR","LU","NL","EE","LT","LV","RO","SI","IT","FR","SE","ES","PT","FI","LI","GR"],
};

// Afinado de la subcategoría por el título: gafas y unidades de vídeo no son "Drones", y "Otros" se reparte.
const CYR = /[\u0400-\u04FF]/;
export const isForeignScript = (t) => CYR.test(String(t || ""));
export function refineSub(title, sub) {
  if (!["Drones", "Otros", "Vídeo y gafas", "Electrónica"].includes(sub)) return sub;
  const t = ` ${String(title).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9.]+/g, " ")} `;
  const h = (re) => re.test(t);
  if (h(/\b(race pack|race gates?|landing pad|backpack|sling bag|rucksack)\b/) && !h(/\b(bnf|rtf|pnp|combo|fly more|elrs)\b/)) return "Otros";
  const set = h(/\b(bnf|rtf|pnp|combo|fly more|quadcopter|starter kit)\b/);
  if (!set) {
    if (h(/\b(mallette|hprc\d*|valise|koffer|case|hardcase|bag|cover|sticker|lanyard)\b/)) return "Otros";
    if (h(/\b(lipo|lihv|li ion|batter(y|ie|ies|ia)|bateria|baterias|akku|\d+ ?mah)\b/) && !h(/\b(charger|charge|cargador|chargeur|ladegerat)\b/)) return "Baterías";
    if (h(/\b(helices?|propellers?|props?|hqprop|gemfan|eliche|duct\w*)\b/)) return "Hélices";
    if (h(/\b(motors?|moteurs?|motores|motoren)\b/) && h(/\d ?kv\b/)) return "Motores";
    if (h(/\b(recepteur|receiver|receptor|ricevente|empfanger|emetteur|transmitter|radio drone controller)\b/) && !h(/\b(vtx|video)\b/)) return "Radios";
    if (h(/\b(controleur de vol|flight controller|controladora|flugcontroller|stack|aio)\b/)) return "Controladoras de vuelo";
    if (h(/\b(charger|charge rapide|cargador|chargeur|ladegerat)\b/)) return "Básicos para pilotos";
  }
  const whole = h(/\b(bnf|rtf|pnp|combo|fly more|quadcopter|quadricoptere|quad|starter kit|cinewhoop|whoop quadcopter|ready to fly)\b/) || (h(/\b(drone|dron|drohne)\b/) && !h(/\b(for|para|pour|fur|per|voor|pro) (\w+ ){0,2}(drone|dron|drohne)s?\b/));
  if (h(/\b(canopy|haube|frame|rahmen|chasis|chassis|bras|brazos?|arms?|source one|telaio|carcasa|shell|coque)\b/) && !h(/\b(bnf|rtf|pnp)\b/)) return "Frames";
  if (whole && sub !== "Vídeo y gafas") return "Drones";
  if (whole && sub === "Vídeo y gafas" && h(/\b(bnf|rtf|pnp|elrs|tbs|gps|[2-8]s|fly more)\b/) && !h(/^ (dji )?goggles/)) return "Drones";
  if (h(/\b(goggles?|gafas|brille|lunettes|gogle|air unit|vtx|unify|triumph|vista|runcam|caddx|foxeer|camera|kamera|camara|gopro|antenna|antenne|antena|lollipop|nd|filtre|filter|filtro|walksnail|hdzero|o3|o4)\b/)) return "Vídeo y gafas";
  if (h(/\b(tango|mambo|gimbal|radio|transmitter|emisora|controller elrs|gx12|tx1[256]s?|tx16|boxer|zorro|pocket|receiver|receptor|crossfire|tracer|rc n3|motion)\b/)) return "Radios";
  if (h(/\b(gps|glonass|flux|pcb|buzzer|esc|bec|pdb|capacitor|blackbox|receiver)\b/)) return "Electrónica";
  if (h(/\b(soldering|solder|si012|ts101|charger|cargador|chargeur|ladegerat)\b/)) return "Básicos para pilotos";
  return sub;
}
