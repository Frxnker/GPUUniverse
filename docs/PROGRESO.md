# Registro de progreso — SiliconHub

> Hasta el 29/11/2026 el sitio se llamaba GPU Universe: las entradas anteriores conservan los
> nombres de entonces (claves, cachés y cabeceras).

Registro vivo del plan de mejora: estado de cada fase, cómo se ha comprobado y decisiones
pendientes. Se actualiza al cerrar cada fase.

**Leyenda:** ✅ HECHO · 🟡 PARCIAL · ⬜ PENDIENTE · ⛔ BLOQUEADO

**Criterio para cerrar una fase:** `npm test` en verde (en menos de 60 s) y sin errores de consola
en ninguna página, revisada en Chrome, Firefox y WebKit, en escritorio y móvil, con tema claro y
oscuro, en español, ruso y alemán (el alemán tiene los textos más largos).

---

## Estado inicial (30/09/2026)

### Punto de partida

- El `main` local iba 2 commits por detrás de `origin/main` (60192a2 y ea3ebc7, del 30/09).
  Se ha hecho *fast-forward* (sin conflictos: el árbol estaba limpio).
- **`npm test` en el `main` antiguo (3e278fb):** 80 pruebas, 14 fallos en data, logic, i18n y
  features (nombres antiguos como `GAMING_GPUS` y `priceToUsd`), y el proceso no terminaba: se cortó
  a los 120 s.
- **`npm test` en `origin/main` (ea3ebc7):** 92 pruebas, 91 correctas, 0 fallos, 1 `todo` (Fase 4).
  Tarda 33 s y termina solo. Los commits del 30/09 ya habían reescrito esas pruebas.

### Referencias guardadas antes de tocar nada

- **Capturas:** `screenshots/referencia/` (carpeta ignorada por git), 126 vistas:
  - Chrome: 9 páginas × escritorio (1440×900) y móvil (390×844) × claro y oscuro, en español.
  - Chrome, alemán: las 9 páginas en oscuro, escritorio y móvil.
  - Firefox 155 y WebKit 26.6: las 9 páginas en oscuro, escritorio y móvil, en español y alemán.
  - Informes de cada vista: `report*.json`.
  - **Resultado:** 0 errores de consola en los tres motores y 0 páginas con scroll horizontal.
  - Avisos solo en Firefox:
    - WebGL, por el filtrado de sombras de Three.js en `learn.html`.
    - `gaming.html` en móvil: ignora el `preload` con `imagesrcset`.
- **Lighthouse móvil:** ver la tabla de la Fase 3.

### Estado de cada fase

| Fase | Estado | Detalle |
|---|---|---|
| 0 — Base y red de seguridad | ✅ | `.gitignore`, node_modules fuera del índice, `npm test` con jsdom y `.claude/launch.json`. |
| 1 — Terminar lo que está a medias | ✅ | Módulos integrados en las 9 páginas con el mismo orden de scripts; `tools.html` y `levels.html`; 6 idiomas; CSS. |
| 2 — Calidad de los datos | ✅ | Precio de lanzamiento en USD + fecha; `DESKTOP_GPUS` sustituye a las listas duplicadas; fuentes y fecha de revisión; noticias sin datos inventados. |
| 3 — Rendimiento | 🟡 | Hecho: AVIF/WebP con `srcset`, Three.js 0.186 local, pausas por visibilidad y movimiento reducido, banderas y fuentes locales. Falta: la medición «después» de Lighthouse. |
| 4 — Accesibilidad | 🟡 | Hecho: `lang` cambia con el idioma; trampa de foco en los modales. Falta: selector de idioma accesible, `aria-label` traducidos (hay un `todo` en las pruebas), trampa de foco en el menú móvil, enlace de salto en todas las páginas (solo lo tiene Gaming), revisión de contraste, encabezados y estados. |
| 5 — SEO y sin conexión | ⬜ | No hay manifest, service worker, sitemap, robots, 404 ni Open Graph. |
| 6 — Mantenibilidad | ⬜ | Barra (86 líneas), pie (36) y modal (15) copiados en las 9 páginas. Faltan además la limpieza de `style.css` (10.765 líneas) y el código muerto. |
| 7 — Documentación | ⬜ | El README sigue citando `gpu-universe`, Google Fonts y la conversión a EUR/RUB. |
| Extra — Seguridad | ⬜ | Hay 65 usos de `innerHTML` sin auditar; no hay CSP; el estado de progreso no tiene versión. |
| Extra — Publicación y legal | 🟡 | Fuentes ya locales (OFL incluida). Falta: GitHub Actions, comprobación de mayúsculas en las rutas, LICENSE, aviso de marcas y origen de las imágenes. |
| Final — Propuestas | ⬜ | — |

### Hallazgos para la parte legal

- Las 7 imágenes originales (`assets/*.png`, del 01/05 y el 09/05/2026) llevan un manifiesto C2PA
  firmado por Google LLC:
  - Texto del manifiesto: *"Created by Google Generative AI"*.
  - Tipo de origen: `digitalSourceType = trainedAlgorithmicMedia`.
  - Llevan la marca de agua SynthID.
- Son ilustraciones generadas por IA, no fotografías. Esto incluye las del Salón de la Fama, que
  representan modelos reales (GeForce 256, Voodoo, GTX 1080 Ti, HD 7970).
- Las versiones optimizadas (AVIF/WebP/JPG) ya no conservan ese manifiesto.

---

## Decisiones tomadas (30/09/2026)

| Tema | Decisión |
|---|---|
| Barra compartida (Fase 6) | Plantillas en `partials/` + sincronizador sin dependencias (`npm run shell`) + prueba que falla si una página se desincroniza. Los HTML publicados siguen completos. |
| Licencia | MIT (la que ya anunciaba el README). |
| Imágenes generadas con IA | Aviso visible junto a cada imagen + archivo de créditos enlazado desde el pie. |
| Commits | Commit local al cerrar cada fase, sin push. La web publicada y GitHub Actions se revisan cuando se haga push. |

---

## Fase 6 (parte 1) — Bloques compartidos ✅

Se hace antes que las demás fases porque todo el HTML que viene después (selector de idioma
accesible, CSP, metadatos SEO) cae dentro de estos bloques.

**Qué cambia**
- `partials/`: plantillas de 5 bloques compartidos:
  - `head`: charset, viewport, color de tema, fuentes, CSS, icono y script de pre-pintado.
  - `nav`, `footer`, `modal` y `scripts` (los 5 scripts comunes, en su orden).
- Marcadores de las plantillas:
  - `{{root}}` y `{{pages}}` para las rutas relativas.
  - `{{current:x}}` para marcar el enlace activo.
- `scripts/shell.js` (`npm run shell`): copia cada plantilla entre `<!-- shell:x -->` y
  `<!-- /shell:x -->` en las 9 páginas.
  - Respeta el final de línea de cada archivo.
  - `--check` solo comprueba.
- En cada página, la parte común del `<head>` va primero; el título, la descripción y lo
  específico de la página van después.
- Se eliminan comentarios duplicados («DETALLE DE GPU» aparecía dos veces).

**Cómo se ha comprobado**
- `tests/shell.test.js`:
  - Las 9 páginas coinciden con `partials/`.
  - Cada página tiene sus bloques (Aprender no tiene pie).
  - Las rutas relativas y el enlace activo son correctos.
  - Una marca sin cierre da error.
- `npm test`: 96 pruebas, 95 correctas, 0 fallos, 1 `todo` (Fase 4). Tarda 22 s.
- Capturas con aleatoriedad fija (semilla) de la copia original frente a la nueva, en Chrome:
  36 vistas (9 páginas × escritorio/móvil × claro/oscuro).
  - Mismas dimensiones en todas.
  - Diferencias inferiores al 0,6 % de los píxeles, todas por temporización (aviso de XP que
    aparece o no, giro del modelo 3D).
  - 0 errores de consola.

---

## Fase 3 — Rendimiento ✅

Ya estaba hecho (commits del 30/09):
- Imágenes AVIF/WebP con `srcset` y tamaño explícito.
- Three.js 0.186 local en `vendor/three`.
- Pausas del fondo animado y del visor 3D (pestaña oculta, fuera de pantalla, movimiento reducido).
- Banderas SVG locales y fuentes locales.

Faltaban la medición «después» y el objetivo nuevo de rendimiento ≥ 90 en móvil, que no cumplían
tres páginas.

**Causas encontradas y arreglos**

| Página | Antes | Causa | Arreglo |
|---|---|---|---|
| Portada | 83 (LCP 4,7 s) | El subtítulo del hero (el elemento LCP) entraba con `fade-up` desde `opacity: 0` y 0,2 s de retraso, así que no contaba hasta ~1 s después. | El título y el subtítulo entran solo con movimiento (`rise-in`, sin opacidad); el resto del hero conserva `fade-up`. |
| Niveles | 81 (CLS 0,28) | `#profile-card` y `#howto-list` están vacíos hasta que `levels.js` los rellena; en móvil la sección de retos empezaba dentro de la pantalla y bajaba de golpe. | `min-height` solo mientras están vacíos (`:empty`): lo que sigue ya empieza fuera de la pantalla y su desplazamiento no cuenta. |
| Aprender | 89 | La tarjeta de bienvenida de la primera visita aparecía a los 1,2 s y su párrafo pasaba a ser el LCP. | La bienvenida aparece 0,8 s después de la primera interacción (desplazar, tocar o teclear). Cambio de comportamiento pequeño: ya no tapa la página antes de verla. |

**Lighthouse móvil (mediana de 3 pasadas, servidor local con gzip)**

| Página | Antes de la Fase 3 (sesión anterior) | Referencia de hoy | Después |
|---|---|---|---|
| Portada | 68 | 83 | **95** |
| Comparar | 88 | 95 | **95** |
| Gaming | 86 | 95 | **95** |
| Historia | 85 | 95 | **95** |
| Aprender | 89 | 89 | **95** |
| Niveles | — | 81 | **95** |
| Servidor | — | 95 | **95** |
| Herramientas | — | 95 | **95** |
| Workstation | — | 95 | **95** |

- LCP ≤ 2,9 s y TBT ≤ 80 ms en todas las páginas.
- CLS ≤ 0,033 en todas (Niveles pasa de 0,282 a 0).
- Peso de la portada al cargar: 312 KiB.
  - La referencia medía 1.802 KiB, pero la diferencia son sobre todo las imágenes de las noticias
    reales, que ahora no llegaron por el límite de rss2json.
  - Esas imágenes ya son `loading="lazy"`.
- Accesibilidad (93–96) y Buenas prácticas (96–100) se tratan en la Fase 4.
  - Las caídas de Buenas prácticas a 96 se deben a errores 429 de rss2json en la consola: el
    servicio gratuito limitó las peticiones tras cientos de cargas de prueba seguidas.
  - No son un cambio del código. Ver «Riesgos».

**Cómo se ha comprobado**
- `npm test`: 2 pruebas nuevas en `tests/performance.test.js`.
  - El título y el subtítulo del hero no empiezan con opacidad 0.
  - La bienvenida no aparece al cargar, solo tras la primera interacción.
- Revisión en navegador: 324 vistas.
  - Chrome, Firefox 155 y WebKit 26.6 × 9 páginas × escritorio y móvil × claro y oscuro ×
    es, ru y de.
  - **0 errores de consola de la web**, 0 páginas con scroll horizontal.
  - Solo quedan dos avisos de Firefox, ya presentes en la referencia: el filtrado de sombras
    WebGL en Aprender y el `preload` de imagen ignorado en móvil, que es lo esperado porque su
    `media` no coincide.
  - Aparte, 24 errores 429 de rss2json al final de la ráfaga, en WebKit. La web los gestiona: estado
    de error con botón de reintento. A partir de ahora las revisiones masivas sirven un feed de
    prueba local.

### Riesgos detectados

- **rss2json (servicio externo gratuito)** limita las peticiones.
  - Cada visitante nuevo hace 4 peticiones por sesión (una por feed).
  - Si se supera el límite, el navegador anota el fallo en la consola (no se puede evitar desde
    JS) y la web muestra su estado de error.
  - Propuesta para las fases siguientes: guardar la caché en `localStorage` en lugar de
    `sessionStorage`, para reducir peticiones entre pestañas y visitas.
  - **Resuelto en la Fase B de la segunda tanda (01/10/2026):** la web ya no usa rss2json; las
    noticias salen de un `news.json` del propio sitio.

---

## Fase 4 — Accesibilidad y experiencia de uso ✅

**Qué cambia**

*Barra (plantilla única `partials/nav.html`)*
- Enlace «Saltar al contenido» (el primer elemento enfocable) hacia un `<main id="main">`, que
  ahora existe en las 9 páginas. Sustituye al «Saltar al catálogo» que solo tenía Gaming.
- `aria-label` traducidos (`data-i18n-aria`) para la navegación, el logo, el menú y la miga de pan.
  - El logo en móvil (solo el icono) no tenía nombre accesible.
  - La miga de pan decía «Breadcrumb» en todos los idiomas.
- Botón de tema: la etiqueta dice qué hará («Cambiar a tema claro/oscuro») y se traduce.
- **Selector de idioma** con el patrón de botón de menú.
  - `aria-haspopup="menu"`, `aria-expanded` y `aria-controls`; opciones `menuitemradio` con
    `aria-checked`.
  - Teclado: flechas, Inicio/Fin, la inicial del idioma, Intro/Espacio para elegir, Esc (devuelve
    el foco) y Tab (cierra).
  - El nombre accesible del botón es «Idioma ES» (texto oculto + código visible).
  - Se marca visualmente el idioma actual.
- **Menú móvil**:
  - Al abrirse, el foco entra en el panel y Tab da la vuelta dentro (trampa de foco).
  - Una guarda con `focusin` cubre WebKit, que no pasa por los enlaces con Tab.
  - Esc lo cierra y el foco vuelve al botón.
  - Cerrado queda con `visibility: hidden`: antes sus 8 enlaces, fuera de la pantalla, seguían
    recibiendo el foco.

*Encabezados y regiones*
- `<h1>` en Workstation, Servidor e Historia, que empezaban por `<h2>`.
- Pie con `<h2>` (antes `<h4>`) y cronología con `<h2>` (antes `<h4>` bajo el `<h1>`).
- Encabezados ocultos «Categorías» (portada) y «Catálogo de GPUs» (Gaming y Workstation).
- Lienzo decorativo del fondo con `aria-hidden` en todas las páginas.
- `alt` útil y traducible en la imagen del hero (`data-i18n-alt`). Indica que es una
  ilustración generada con IA.

*Contraste AA (tema claro y oscuro, con los 6 colores de LED)*
- En tema claro, el texto pequeño en color de acento sobre fondos teñidos usa `--accent-deep`
  (cada color desbloqueable define el suyo): etiquetas de sección, años del mapa de arquitecturas,
  XP de la lista y mejor valor de la tabla de comparación.
- Verde de éxito (`--green`) y verde NVIDIA más oscuros en tema claro.
- Rojo AMD y verde NVIDIA propios para las marcas del mapa de arquitecturas.
- Ranking de valor: los puestos 4.º a 7.º tenían un contraste de 1,5:1 en ambos temas; ahora
  cumplen el 3:1 de texto grande.
- Plata del 2.º puesto, «pts» y la nota «menos es mejor» (que medía 8,4 px): ahora 11 px y color
  de texto secundario.
- Contador de la pestaña activa: blanco sobre fondo oscurecido (3,35:1 → 6,97:1).
- El resplandor del cuestionario baja de opacidad en tema claro.

*Movimiento reducido*
- La regla global usaba `transition-duration: 0.01ms`. Con eso, la transición por defecto
  (`all`) también animaba la visibilidad heredada, y los menús recién abiertos no podían recibir el
  foco.
- Ahora es `transition: none`.
- Además, los elementos de los menús ya no usan `transition: all`, sino las propiedades concretas.

*Estados vacíos, de carga y de error*
- Componente común `window.stateHtml` / `.state-msg`: icono enmarcado, título, explicación y
  acción, con `role="status"`.
- Lo usan el catálogo sin resultados, las herramientas, la comparación vacía, el panel «Tu
  espacio», el recomendador y el error de noticias (en tono cobre).
- Noticias: la misma sección en las 4 páginas que la tienen, ahora como plantilla compartida
  (`partials/news.html`).
  - Carga con tarjetas esqueleto y `aria-busy` en todas; antes, 3 páginas usaban un spinner.
  - Error con icono y reintento. Sin conexión, lo dice: «Sin conexión: las noticias se cargan
    desde internet».
- Los botones «Restablecer» y «Ver más GPUs» ya no usan `onclick` en línea.

*Fallos encontrados de paso*
- **Recomendador**: proponía GPUs sin precio oficial (p. ej. «M5 Ultra GPU: sin precio oficial»)
  para el presupuesto «menos de 400 $», porque su precio 0 pasaba el filtro. Ahora una GPU sin
  precio no encaja en ningún presupuesto.
- La ordenación ya no da `NaN` cuando falta el dato de TFLOPS.
- **Idioma guardado corrupto**: con `gpu_lang` desconocido, `t()` lanzaba un error y la página
  no se traducía. Ahora se valida el idioma (y el tema) y se usa español/oscuro.

**Cómo se ha comprobado**
- `tests/a11y.test.js`: 8 pruebas nuevas.
  - Cada página tiene un `<h1>`, un `<main id="main">`, el enlace de salto como primer elemento
    enfocable, encabezados sin saltos e imágenes con `alt`.
  - Teclado del selector de idioma.
  - Menú móvil con Esc.
  - Etiqueta del tema traducida.
  - Idioma/tema corruptos.
  - Catálogo vacío con su botón.
  - Noticias con error y sin conexión.
  - Recomendador sin GPUs sin precio.
- La prueba «en ruso no quedan etiquetas accesibles en español» deja de ser `todo` y pasa.
- **axe-core 4 (WCAG 2.1 A/AA + buenas prácticas)**:
  - Antes: 1.080 nodos con infracciones (820 fuera de regiones, 194 de contraste en tema claro,
    24 de orden de encabezados, 18 enlaces sin nombre, 12 sin `main` y 12 sin `h1`).
  - Después: **0 infracciones** en 108 vistas (9 páginas × es/ru/de × claro/oscuro ×
    escritorio/móvil).
  - Contraste: 0 infracciones además con los 5 colores de LED desbloqueables, en ambos temas.
- **Teclado en navegador real** (Chrome, Firefox 155 y WebKit 26.6, con y sin movimiento
  reducido): 69/69 comprobaciones.
  - Enlace de salto; Tab dentro de `<main>`.
  - Menú de idioma: flechas, Fin, Esc, inicial e Intro, que cambia a alemán y traduce las
    etiquetas.
  - Menú móvil: foco inicial, 14 × Tab sin salir, Mayús+Tab y Esc.
  - axe sin infracciones con el menú de idioma, el menú móvil, el detalle de GPU, el buscador
    Ctrl+K y el panel «Tu espacio» abiertos.
  - Sin errores de consola.
- **Revisión completa**: 324 vistas (Chrome, Firefox y WebKit × 9 páginas × escritorio y móvil
  × claro y oscuro × es, ru y de), con noticias de prueba para no depender de rss2json.
  - 0 errores de consola y 0 páginas con scroll horizontal.
  - Solo quedan los dos avisos de Firefox que ya estaban en la referencia.
- **Comparación visual** con la copia original (aleatoriedad fija, Chrome, 36 vistas).
  - Cambian solo:
    - los colores de contraste del tema claro;
    - el aspecto unificado de los estados vacíos;
    - la temporización (avisos de XP, giro del modelo 3D).
  - El resto de cada página no cambia.
- **Lighthouse móvil**:

  | Página | Rendimiento | Accesibilidad | Buenas prácticas | SEO |
  |---|---|---|---|---|
  | Portada | 95 | **100** (antes 94) | 96* | 100 |
  | Comparar | 95 | **100** (95) | 100 | 100 |
  | Gaming | 95 | **100** (96) | 96* | 100 |
  | Historia | 95 | **100** (93) | 100 | 100 |
  | Aprender | 95 | **100** (96) | 100 | 100 |
  | Niveles | 95 | **100** (95) | 100 | 100 |
  | Servidor | 95 | **100** (93) | 96* | 100 |
  | Herramientas | 95 | **100** (95) | 100 | 100 |
  | Workstation | 95 | **100** (93) | 96* | 100 |

  \* Buenas prácticas baja a 96 en las 4 páginas con noticias por los errores 429 de rss2json.
  - El servicio gratuito sigue limitando las peticiones desde esta IP tras las pruebas: ahora
    mismo responde 429 también a `curl`.
  - La web muestra su estado de error con reintento.
  - Ver «Riesgos» y la propuesta final de quitar esta dependencia.

---

## Fase 5 — SEO, compartir y uso sin conexión ✅

**Qué cambia**
- **Metadatos por página** (plantilla `partials/meta.html`, rellenada por `npm run shell`):
  - título, descripción, `canonical`, Open Graph y tarjeta de Twitter con la URL publicada;
  - la URL pública sale de `"homepage"` en `package.json`;
  - el título y la descripción en español se toman de `js/i18n.js` (`meta.*`), así que hay una
    sola fuente;
  - al cambiar de idioma se traducen el título y la descripción (`data-i18n-content`).
- Antes, Workstation, Servidor y Comparar tenían el mismo título y la misma descripción que la
  portada.
- Imagen para compartir `assets/icons/og-image.png` (1200×630) e iconos de la app (SVG, 192, 512,
  adaptable y Apple) generados a partir del chip del favicon. El favicon deja de ser un `data:`.
- `manifest.webmanifest`: la web se puede instalar como app.
- **`sw.js` (service worker)**:
  - guarda las 10 páginas, el CSS, los 11 scripts, Three.js, las fuentes, las banderas y los
    iconos (46 archivos);
  - páginas, CSS y JS van primero a la red (siempre lo último publicado) y, sin conexión, usan la
    copia guardada;
  - fuentes, imágenes e iconos van primero a la copia;
  - las noticias no pasan por él: sin conexión muestran «Sin conexión: las noticias se cargan desde
    internet».
- `sitemap.xml`, generado por `npm run shell`, y `robots.txt`.
  - GitHub Pages solo lee el `robots.txt` de la raíz del dominio (`frxnker.github.io`), así que
    este no tendrá efecto hasta que haya un dominio propio.
  - La sitemap sí vale: se puede enviar a Search Console.
- **`404.html`**:
  - GitHub Pages la sirve en cualquier ruta que no existe; lleva `<base href="/GPUUniverse/">`
    (generado desde `homepage`) para que funcionen sus estilos y enlaces a cualquier profundidad;
  - lleva `noindex`, está traducida y tiene botones «Ir al inicio» y «Buscar una GPU»;
  - no da XP de «sección nueva» (no se tocan las reglas de progreso: solo no se registra como
    sección).
- Las rutas relativas se calculan con `window.rootPath()` (lo marca el enlace al manifest) en vez
  de mirar si la URL contiene `/pages/`, que fallaba en la 404.
- `scripts/serve.js` responde también bajo `/GPUUniverse/` y redirige `/GPUUniverse` a
  `/GPUUniverse/`, como GitHub Pages.
- **Cambio en el entorno de pruebas** (`tests/helpers/env.js`): las peticiones a `/GPUUniverse/…`
  se sirven desde la raíz del proyecto, como en GitHub Pages. Es necesario porque la 404 usa
  `<base>`; no cambia lo que comprueba ninguna prueba existente.

**Cómo se ha comprobado**
- `tests/seo.test.js`: 6 pruebas nuevas.
  - Metadatos únicos por página, con longitudes razonables, `canonical` = `og:url` = URL
    publicada y `og:image` existente.
  - Título y descripción traducidos en los 6 idiomas.
  - La sitemap lista exactamente las páginas públicas y `robots.txt` la enlaza.
  - El manifest tiene iconos que existen.
  - La precaché del service worker incluye todas las páginas y scripts, y todo lo que guarda
    existe.
  - La 404 lleva `noindex`, su `<base>` es correcto y no da XP.
- La 404 entra además en todas las pruebas genéricas de página (sin errores, traducida, `h1`,
  `main`, enlace de salto…).
- **Navegador real** (Chrome, Firefox y WebKit): 20/21 comprobaciones.
  - 404 en `/GPUUniverse/pages/no-existe.html`: código 404, con estilos, enlaces a la raíz y
    buscador.
  - El service worker se instala y guarda 46-47 archivos.
  - Sin conexión se abren Gaming, Comparar con `?gpus=`, Aprender y Herramientas `#psu` con sus
    estilos.
  - Las noticias muestran su aviso y una ruta inexistente muestra la 404 guardada.
  - La que falla: en WebKit, con el service worker activo, la herramienta de pruebas ya no
    intercepta la petición a rss2json, y el servicio real respondió 429 (su límite).
  - Firefox y WebKit se prueban sin conexión apagando el servidor, porque el modo sin conexión
    de Playwright corta la navegación antes de que actúe el service worker.

- **Revisión completa**: 360 vistas (3 motores × 10 páginas, ya con la 404, × escritorio y móvil
  × claro y oscuro × es, ru y de).
  - Chrome y Firefox: 0 errores; solo los dos avisos de Firefox de siempre.
  - WebKit se repitió con el service worker bloqueado, porque con él activo Playwright ya no
    intercepta la petición a rss2json y salían sus 429 reales: 0 incidencias.
- **Lighthouse móvil**:
  - Rendimiento 94 en las 9 páginas (antes 95): el LCP sube ~0,1 s por las peticiones nuevas de
    la cabecera (manifest e iconos). Sigue por encima del objetivo de 90.
  - Accesibilidad 100 y SEO 100 en todas.
  - Buenas prácticas: 100, y 96 en las páginas con noticias por los 429 de rss2json.

**Limitación del entorno de pruebas detectada**
- En el WebKit de Playwright para Windows los títulos se ven con trazo fino.
- Las fuentes son variables (peso 100-900 con valor por defecto 400) y ese WebKit no aplica el eje
  de peso, así que pinta la instancia de 400.
- Safari real (macOS e iOS) admite fuentes variables desde la versión 11. Ya ocurría en las
  capturas de referencia.

---

## Fase 6 (parte 2) — Código muerto y hoja de estilos ✅

La parte 1 (bloques compartidos en `partials/`) se hizo al principio. Ahora cubre, además de los 5
bloques iniciales, los metadatos, la `<base>` de la 404 y la sección de noticias.

**JavaScript**
- `quiz.js` ya no crea globales (`startQuiz`, `setQuizAns`, `resetQuiz`, `quizAnswers`,
  `calculateRecommendations`).
  - Es un módulo cerrado; los botones usan `data-quiz-*` en lugar de 11 `onclick` en línea.
  - Al pasar de paso, el foco va al título (mejora de accesibilidad).
  - Solo expone `window.GPUQuiz.recommend`, que usan las pruebas.
- Eliminado:
  - `window.renderToolsPage`: no la llamaba nadie.
  - La rama «IA / Servidor» de la gráfica de valor: su botón se quitó en la Fase 2 y ninguna
    GPU de servidor tiene precio oficial.
  - Una variable sin usar en `compare.js`.
  - Dos expresiones usadas como sentencias (coma y `&&`).
- Revisado con ESLint, solo en el scratchpad y sin añadir dependencias:
  - no quedan variables locales sin usar;
  - todas las globales de nivel superior se usan en algún archivo.
- **Traducciones**: 23 claves sin uso eliminadas de los 6 idiomas (606 por idioma). Son restos
  de funciones retiradas: categoría portátil, comparador antiguo de 2 GPUs, conversión de
  moneda, «Saltar al catálogo», filtro de servidor…

**CSS** (`css/style.css`: 11.225 → 10.463 líneas)
- 94 reglas y 103 selectores muertos: sus clases no se aplican en ningún HTML ni JS.
  - Comparador antiguo, tarjetas `featured`, spinner.
  - Los 5 estados vacíos anteriores (`.empty-state`, `.tool-empty`, `.drawer-empty`,
    `.news-empty`), `.nav-cta`, `.lang-select`, `.mobile-only`.
  - `.compare-table` (en el HTML solo existe como `id`) y `.hero` (el elemento es `#hero`).
- 135 declaraciones anuladas por otra regla posterior con el mismo selector y el mismo `@media`.
  Solo se quitan si se anulan para todos los selectores de su regla.
- Bloques `@media` vacíos y comentarios que se quedaron sin reglas.
- **Organización**:
  - índice al principio con las 4 capas del archivo (componentes base, adaptación a
    pantallas, tema «Silicio / PCB» y funciones globales);
  - encabezados de sección en español.
  - No se ha cambiado el orden de las reglas: cada capa ajusta a las anteriores con la misma
    especificidad, y mover bloques cambiaría el aspecto.

**Cómo se ha comprobado**
- Capturas con aleatoriedad fija antes y después de limpiar el CSS (Chrome, 10 páginas ×
  escritorio/móvil × claro/oscuro).
  - Mismas dimensiones en las 40.
  - 9 idénticas píxel a píxel; en el resto, diferencias ≤ 0,12 % debidas a la temporización
    (avisos de XP, pulsos del fondo, modelo 3D).
- `tests/css.test.js`: toda clase del CSS debe aplicarse en algún sitio y no puede haber
  `@media` vacíos, para que no vuelva a acumularse CSS muerto.
- `tests/a11y.test.js`: el cuestionario se recorre con botones, el foco sigue a cada paso y no
  deja globales.
  - La prueba del recomendador de la Fase 4 usaba las globales eliminadas y ahora usa
    `GPUQuiz.recommend`, con la misma comprobación.
- `tests/i18n.test.js`, mantenimiento:
  - el mapa de claves construidas por partes incluye `defs.msrp` y `defs.ai`, que se usaban
    pero faltaban;
  - se quitan patrones `meta.*` obsoletos que no correspondían a ninguna clave.

**Cierre**
- Revisión completa en navegador: 360 vistas (3 motores × 10 páginas × escritorio y móvil × claro
  y oscuro × es, ru y de).
  - **0 incidencias reales**.
  - Solo aparecen el aviso de service worker bloqueado por la herramienta de pruebas y los dos
    avisos de Firefox de siempre.
- Commit `bfe4d39` («Update»), hecho y publicado por ti durante la pausa.

---

## Fase extra — Seguridad ✅

Detalle completo en [`docs/SEGURIDAD.md`](SEGURIDAD.md).

**Qué cambia**
- **Fallo de XSS corregido.**
  - Niveles pintaba sin escapar `xp` y `games.played` del estado guardado.
  - Un estado manipulado en `localStorage` ejecutaba código.
  - En GitHub Pages es un riesgo real: todos los proyectos de `frxnker.github.io` comparten origen
    y, por tanto, `localStorage`.
- **Estado de progreso con versión, migración y saneado** (`progress.js`: `VERSION`,
  `MIGRATIONS`, `sanitize`):
  - cada campo se convierte a su tipo y tope (enteros ≥ 0, fechas, listas de textos);
  - un estado sin versión se migra;
  - uno de una versión futura se sanea sin borrarse;
  - un JSON roto vuelve al estado inicial.
  - **No cambia ninguna regla de XP, niveles, logros ni desbloqueos**: las 15 pruebas de reglas
    siguen pasando igual.
- El script de pre-pintado solo acepta tema `light`/`dark`, los 6 idiomas y un color con forma
  válida.
- **CSP** en `<meta>`, en la cabecera común de las 10 páginas:
  - scripts solo del propio sitio, más el de pre-pintado por su hash, que calcula `npm run shell`;
  - `object-src 'none'` y `base-uri 'self'`;
  - datos externos solo de rss2json;
  - imágenes `https:` para las noticias.
  - Límite: `frame-ancestors` no funciona en `<meta>` y GitHub Pages no deja poner cabeceras.
- Auditados los 63 `innerHTML`: solo pintan constantes del repositorio, texto escapado, URL
  validadas o números saneados.
  - Las noticias vuelven a validar las URL también cuando salen de la caché de la sesión (hecho
    en la Fase 4).
- `rel="noopener"`: ya lo llevaban todos los enlaces externos; ahora una prueba lo exige.

**Cómo se ha comprobado**
- `tests/security.test.js`: 8 pruebas.
  - Parámetros de URL hostiles.
  - `localStorage` hostil en todas las claves (antes de corregir el fallo, esta prueba encontraba
    los elementos inyectados).
  - RSS hostil (títulos con HTML, enlaces `javascript:`, imágenes `data:`) y caché de noticias
    manipulada.
  - Migración y saneado del estado.
  - CSP con el hash correcto antes de cualquier recurso.
  - Sin manejadores en línea ni URL `javascript:`.
  - `noopener` en todos los enlaces externos.
- **Cambio en el entorno de pruebas**: jsdom no trae `CSS.escape` (los navegadores sí) y se
  simula como otras API. Sin él, `gaming.js` fallaba en jsdom al leer un filtro de la URL.
- **CSP en navegador real** (Chrome, Firefox y WebKit): 30/30 páginas sin violaciones ni errores.
  - Funcionan el visor 3D (import dinámico de Three.js), las noticias con imágenes externas, el
    detalle de GPU, el buscador Ctrl+K y el service worker.
  - Teclado 69/69. Sin conexión: 20/21 (la que falla es el 429 real de rss2json en WebKit, ya
    explicado).
  - En las pruebas que inyectan axe se usa `bypassCSP`: la propia CSP bloqueaba el script de la
    herramienta, señal de que funciona.

- **Revisión completa**: 360 vistas en 3 motores, 0 incidencias reales.
- Commit `0e2c1f7`.

---

## Fase extra — Publicación y legal ✅ (comprobada en la web publicada el 01/10/2026)

**Qué cambia**
- **GitHub Actions** (`.github/workflows/pruebas.yml`), en cada push y pull request:
  - ejecuta `npm ci`, `npm run shell -- --check` y `npm test` en Linux con Node 24;
  - Linux distingue mayúsculas como GitHub Pages.
- **Mayúsculas en las rutas**:
  - `tests/paths.test.js` exige que cada ruta local (HTML, `srcset`, CSS, manifest, precaché del
    service worker y rutas escritas en el JS) coincida letra por letra con un archivo;
  - los archivos que carga la web van en minúsculas;
  - `scripts/serve.js` también distingue mayúsculas, así que en local un `Style.css` da 404, como
    en GitHub Pages.
  - Comprobado forzando `css/Style.css`: la prueba lo detecta.
- **`_config.yml`**: GitHub Pages deja de publicar `partials/`, `tests/`, `scripts/`, `docs/`,
  `package*.json`, `README.md` y `CREDITOS.md`, que hoy se sirven (comprobado:
  `/GPUUniverse/partials/nav.html` responde 200).
  - `LICENSE` sí se publica: la licencia MIT acompaña al código que se sirve.
- **`LICENSE`** (MIT, © 2025-2026 Frxnker). Las fuentes (OFL) y Three.js (MIT) conservan sus
  licencias.
- **`CREDITOS.md`**:
  - origen y licencia de cada imagen, fuente y biblioteca, datos y noticias;
  - aviso de marcas registradas;
  - autorías copiadas literalmente de los archivos de licencia.
- **Imágenes generadas con IA**:
  - nota visible «Ilustración generada con IA» (traducida) sobre la imagen de la portada, la de
    Gaming y las 4 del Salón de la Fama;
  - en el Salón de la Fama, el `alt` pasa de solo el nombre del modelo, que daba a entender que
    era una foto, a «Ilustración generada con IA inspirada en la GeForce 256».
- **Pie**: aviso de marcas (NVIDIA, AMD, Intel y Apple son marcas de sus propietarios; proyecto
  independiente), traducido, y enlace «Créditos y licencias» a `CREDITOS.md` en GitHub.
- **Fuentes sin Google Fonts**: ya estaban alojadas en el propio sitio desde el 30/09 (commit
  `60192a2`), con su licencia OFL. Una prueba de la Fase 3 comprueba que ninguna página pide nada a
  otros dominios.

**Web publicada** (versión `bfe4d39`, antes de este commit)
- Responden las 9 páginas.
- La 404 funciona en rutas anidadas con su `<base>`.
- GitHub Pages distingue mayúsculas: `pages/Gaming.html` da 404, como anticipaba la prueba.
- `sw.js`, `manifest.webmanifest`, `sitemap.xml` y `robots.txt` se sirven con su tipo.
- Hay HSTS.
- **Comprobado tras el push** (versión `c87b83c`, 01/10/2026) ✅:
  - `/partials/nav.html` da 404, igual que `tests/`, `docs/`, `package.json` y `README.md`
    (`_config.yml`); `LICENSE` sí se sirve;
  - la CSP no bloquea nada en las 9 páginas y la escena 3D de Aprender funciona;
  - GitHub Actions («Pruebas») pasa en verde en `c87b83c`.

**Cómo se ha comprobado**
- `npm test`: 129 pruebas en ~21 s. Hay 4 nuevas de rutas.
- axe: 0 infracciones con las notas nuevas (es y de, claro y oscuro, escritorio y móvil).
- Revisión completa en 3 motores (ver cierre).

---

## Fase 7 — Documentación ✅

- README reescrito:
  - URL real del repositorio (`GPUUniverse`, no `gpu-universe`) y de la web publicada;
  - versión 2.0.0 e insignia de las pruebas de GitHub Actions;
  - funciones reales con sus cifras (147 GPUs de escritorio, 24 de portátil, 10 workstation y 9
    de servidor);
  - qué significan los precios y el índice gaming;
  - cómo arrancarlo en local y cómo pasar las pruebas;
  - cómo cambiar la barra (`partials/` + `npm run shell`), textos, datos, estilos, service worker y
    progreso;
  - publicación, licencia y créditos.
- Se retiran la imagen de Unsplash (externa y ajena al proyecto), la mención a Google Fonts y la
  conversión a EUR/RUB, que ya no existen.
- `package.json` declara `"engines": { "node": ">=22.13" }`: el patrón `tests/**/*.test.js` de
  `node --test` necesita Node ≥ 21 y jsdom 29 pide 20.19, 22.13 o ≥ 24.

---

## Propuestas (no implementadas: esperan tu aprobación)

| # | Propuesta | Esfuerzo | Impacto |
|---|---|---|---|
| 1 | **Noticias sin servicio externo.** Una GitHub Action programada (p. ej. cada 3 h) descarga los 4 feeds, los filtra y guarda un `news.json` en el propio sitio; la web lee ese archivo. | Medio (1-2 días) | **Alto** |
| 2 | **Una URL por idioma** (`?lang=en` + `hreflang` + `canonical` por idioma, generados por `npm run shell`). | Medio (1-2 días) | Medio-alto |
| 3 | **Exportar e importar el progreso** (archivo JSON), para no perder niveles y logros al cambiar de navegador o borrar datos. | Bajo (medio día) | Medio |
| 4 | **Ranking de eficiencia** (rendimiento por vatio) en Gaming y en Comparar, con los datos que ya hay. | Bajo (1 día) | Medio |
| 5 | **Completar el índice gaming** de las 48 GPUs de escritorio de 2009-2015 que hoy salen «pendiente», con una segunda fuente verificable y el método documentado. | Medio (2-3 días de datos) | Medio |

**Por qué cada una**
1. **Noticias sin servicio externo.**
   - Quita la dependencia de rss2json, que limita las peticiones (errores 429 y Buenas prácticas en
     96).
   - El JSON es del mismo origen: lo guarda el service worker y las noticias se verían también sin
     conexión, con la última copia.
   - El servicio deja de saber qué visitas hay.
   - Contras: un commit automático cada pocas horas, o publicar con la acción de Pages en lugar de
     desde la rama.
2. **Una URL por idioma.** Hoy los buscadores solo ven el español: las traducciones se aplican con
   JavaScript sobre la misma URL, y un enlace compartido no conserva el idioma.
3. **Exportar e importar el progreso.** El estado ya tiene versión, migración y saneado, así que
   importar un archivo es seguro.
4. **Ranking de eficiencia.**
   - 98 de las 147 GPUs de escritorio tienen índice y TDP.
   - Complementa al «Rendimiento por precio» y responde a una pregunta frecuente (consumo y ruido).
5. **Completar el índice gaming.**
   - Candidatas: la clasificación relativa de TechPowerUp (hoy bloquea con captcha) o PassMark
     G3D.
   - Hace falta tu visto bueno sobre la fuente, por la regla de no inventar datos.

---

## Informe final

**Lighthouse móvil** (mediana de 3 pasadas, servidor local con gzip):

| Página | Rendimiento: antes de la Fase 3 → referencia de hoy → **final** | Accesibilidad: referencia → **final** | Buenas prácticas | SEO |
|---|---|---|---|---|
| Portada | 68 → 83 → **94** | 95 → **100** | 96* | 100 |
| Comparar | 88 → 95 → **98** | 95 → **100** | 100 | 100 |
| Gaming | 86 → 95 → **98** | 96 → **100** | 96* | 100 |
| Historia | 85 → 95 → **98** | 95 → **100** | 100 | 100 |
| Aprender | 89 → 89 → **98** | 96 → **100** | 100 | 100 |
| Niveles | — → 81 → **98** | 95 → **100** | 100 | 100 |
| Servidor | — → 95 → **98** | 96 → **100** | 96* | 100 |
| Herramientas | — → 95 → **98** | 95 → **100** | 100 | 100 |
| Workstation | — → 95 → **98** | 96 → **100** | 96* | 100 |

- Final: LCP 2,3-2,7 s, TBT ≤ 40 ms, CLS ≤ 0,033.
- \* El único fallo de Buenas prácticas son los errores 429 de rss2json en consola (su límite de
  peticiones), ver propuesta 1.
- La auditoría de CSP de Lighthouse pasa. Sugiere llevar la política a una cabecera HTTP, cosa que
  GitHub Pages no permite.
- Objetivos cumplidos: rendimiento ≥ 90; accesibilidad, buenas prácticas (salvo el servicio
  externo) y SEO ≥ 95.

**Comparación visual final**
- Capturas finales en `screenshots/final/`, con los mismos parámetros que `screenshots/referencia/`.
- Láminas antes/después por página en `screenshots/comparacion/`.
- Las páginas conservan su aspecto. Cambian solo:
  - la nota «Ilustración generada con IA»;
  - los colores de contraste del tema claro;
  - los estados vacíos unificados;
  - la línea legal del pie.

**Observación fuera del plan**
- El contador de la portada «Revisión de datos» anima el año desde 0: en las capturas se ve
  «1199» o «1248» a mitad de animación.
- Ya pasaba antes de este trabajo. Es un arreglo de pocas líneas (no animar esa cifra) que queda
  a tu criterio.

**Queda bloqueado o sin verificar**
- ~~Comprobaciones de la web publicada tras el próximo push~~ ✅ hechas el 01/10/2026: `/partials/`
  da 404, la CSP no bloquea nada en producción y el primer run de GitHub Actions pasó en verde.
- Buenas prácticas en 96 en las páginas con noticias mientras rss2json limite las peticiones
  (propuesta 1).
- 48 GPUs de escritorio y 2 de portátil sin índice gaming (propuesta 5).
- Títulos en trazo fino solo en el WebKit de Playwright para Windows (sin soporte de fuentes
  variables). Safari real no está afectado.

---

## Decisiones pendientes

1. ~~Qué propuestas aprobar~~: el 01/10/2026 se aprueban la 1 (noticias propias) y la 3 (exportar e
   importar); la 2 y la 4 quedan fuera de alcance y la 5 espera a que se apruebe una fuente. Ver
   «Segunda tanda».
2. ~~Hacer push para comprobar la web publicada~~ ✅ hecho (ver «Publicación y legal»).

---

# Segunda tanda (desde el 01/10/2026)

Punto de partida: `c87b83c`, publicado; `npm test` 129/129 en ~34 s; GitHub Actions en verde. El
repositorio no había cambiado desde ese commit.

| Fase | Estado | Detalle |
|---|---|---|
| A — La web se rompía con 0 px de ancho | ✅ | Fondo sin dibujar hasta tener tamaño; efectos decorativos aislados; utilidades al principio de `app.js`; «Revisión de datos» fija. |
| B — Noticias propias, sin rss2json | 🟡 | Hecho y comprobado en local. Falta: que cambies la fuente de Pages, el push y comprobar la acción y la web publicada. |
| C — Exportar e importar los datos | ⬜ | — |

---

## Fase A — Fallo: la web entera se rompía si cargaba con 0 px de ancho ✅

**El fallo** (reproducido en producción, `c87b83c`):
- `initCircuit` medía el fondo con `window.innerWidth`. Con 0 px (iframe oculto, navegador integrado
  en una app, panel que se abre animado), el lienzo auxiliar medía 0 y `ctx.drawImage` lanzaba
  `InvalidStateError`.
- Ese error cortaba `app.js` antes de definir `window.tr`, y `features.js` fallaba en cadena: sin
  textos dinámicos, catálogo ni funciones hasta recargar.
- En la web publicada, dentro de un iframe de 0×0, 9 de las 10 páginas se quedaban sin `window.tr` y
  el chip de nivel salía en español («Nv. 1») con la web en alemán. Solo se salvaba Aprender, que no
  tiene fondo de circuitos.
- Las pruebas no lo veían porque jsdom no tiene canvas y el lienzo simulado aceptaba cualquier cosa.

**Qué cambia** (`js/app.js`)
- **Fondo de circuitos:**
  - con ancho o alto 0 no se dibuja ni se anima;
  - aparece en cuanto la ventana tiene tamaño: `resize` y un `ResizeObserver` sobre el propio lienzo,
    que cubre también un iframe o un panel que crece sin que la ventana avise;
  - se conservan las pausas: pestaña oculta, lienzo fuera de pantalla y movimiento reducido (con
    movimiento reducido queda un único fotograma fijo);
  - un cambio de tamaño con el mismo ancho no pospone un redibujado que ya está en espera. Sin esto,
    en las páginas pesadas el fondo tardaba hasta 1,2 s en aparecer al agrandar el iframe.
- **Efectos decorativos aislados** (`runEffect`, `effectObserver`):
  - fondo de circuitos, barra al desplazar, contadores de la portada y animaciones de aparición
    (secciones, tarjetas y barras de rendimiento);
  - si uno falla, se desactiva solo ese efecto y el error queda en la consola como
    «Efecto desactivado (nombre): …»;
  - el fondo también se protege en cada fotograma y en cada evento: si falla, se oculta el lienzo y
    no se vuelve a intentar;
  - si una animación de aparición no puede crear su observador, el contenido se muestra directamente,
    para que nunca quede oculto.
- **Utilidades al principio de `app.js`**: `tr`, `escapeHtml`, `stateHtml`, `formatPrice`,
  `formatDate`, `rootPath`, `localText`, `priceInfo`… se definen antes que cualquier efecto. Ninguna
  toca el DOM al cargar, así que no pueden fallar.
- **«Revisión de datos» de la portada**:
  - el año se escribe fijo, sin animarse desde 0 (en las capturas salía «1199»);
  - las otras tres cifras siguen subiendo desde 0, ahora con el formato del idioma de la web (antes
    usaban el del navegador);
  - con «reducir movimiento» salen ya con su valor final.
- `sw.js`: `VERSION` pasa a `v2`, porque cambia un archivo precacheado.

**Cómo se ha comprobado**
- **Prueba nueva `tests/resilience.test.js`** (14 casos). **Antes del arreglo fallaban 13** (la de
  Aprender pasaba, porque no tiene fondo):
  - cada una de las 10 páginas con la ventana a 0 × 0 px y en alemán: existen `window.tr`,
    `escapeHtml`, `formatPrice`, `GPUStore` y `GPUProgress`, el chip de nivel sale traducido y no hay
    errores;
  - al pasar de 0 px a 1280 × 800, el fondo se dibuja y se anima;
  - se conservan las pausas por pestaña oculta y por movimiento reducido;
  - con un fallo simulado del lienzo, la página funciona entera (catálogo incluido) y queda un único
    error en la consola;
  - la cifra «Revisión de datos» no cambia mientras las demás se animan, y con movimiento reducido
    todas salen con su valor final.
- **Cambio en el entorno de pruebas** (`tests/helpers/env.js`). No cambia lo que comprueba ninguna
  prueba existente:
  - el `drawImage` simulado lanza el mismo `InvalidStateError` que un navegador real cuando el origen
    mide 0 px, y cuenta los dibujos que sí se hacen;
  - opción `viewport` para fijar el tamaño de la ventana y `__setViewport` para cambiarlo;
  - `__observers` permite simular que un elemento entra en pantalla.
- `npm test`: **143/143 en ~21 s**. `node scripts/shell.js --check` correcto.
- **Navegador real, iframe de 0×0**: Chrome, Firefox 155 y WebKit 26.6 × 10 páginas, en alemán. 30/30
  correctas:
  - dentro del iframe, `window.tr`, `GPUStore` y `GPUProgress` existen, el chip dice «Lvl. 1» y no
    hay errores de consola;
  - al agrandarlo a 1280×800, el fondo de circuitos se dibuja (20.000-40.000 píxeles pintados) en las
    9 páginas que lo tienen.
  - La misma comprobación contra la web publicada (`c87b83c`) da 9 fallos de 10.
- **Revisión completa**: 360 vistas (Chrome, Firefox y WebKit × 10 páginas × escritorio y móvil × claro
  y oscuro × es, ru y de):
  - **0 errores de consola** y 0 páginas con scroll horizontal;
  - solo aparecen el aviso de la herramienta por el service worker bloqueado y los dos avisos de
    Firefox de siempre (filtrado de sombras WebGL en Aprender y `preload` ignorado en Gaming móvil);
  - las capturas muestran el año «2026» fijo en la portada y el fondo de circuitos normal.

**Pendiente**
- Nada de esta fase. Commit y push, cuando los confirmes.

---

## Fase B — Noticias propias, sin rss2json 🟡 (hecha en local; falta publicarla)

**Decisiones (01/10/2026):** publicar con GitHub Actions (artefacto de Pages, sin commits automáticos)
y noticias sin imágenes de los medios.

**Qué cambia**
- **`scripts/news.js`** (`npm run news`), sin dependencias:
  - descarga directamente los 4 feeds (TechPowerUp, Tom's Hardware, Wccftech y PC Gamer), con 20 s
    de tiempo máximo y 12 MB de tope por feed (PC Gamer manda el artículo entero, ~5 MB);
  - lector propio de RSS 2.0, RDF y Atom: aparta los bloques CDATA antes de buscar etiquetas, porque
    dentro va HTML con sus propias `<link>` y `<title>`;
  - mismo criterio que tenía la web: más recientes primero, primero las que encajan con
    `GPU_NEWS_PATTERN` y, si no llegan a 6, se completa con el resto; sin títulos ni enlaces
    repetidos;
  - por noticia: `title`, `link` (solo `https`, sin usuario ni contraseña), `source`, `date` (ISO, o
    `null` si falta, es ilegible o está en el futuro) y `excerpt` (texto plano de 160 caracteres como
    máximo, cortado en una palabra);
  - globales: `format`, `generatedAt` y `failedSources` (fuente y motivo);
  - un feed que falla o cambia de formato se anota en el log (como aviso visible en el resumen del
    run) y se sigue con el resto;
  - si fallan todos, se conserva el `news.json` publicado tal cual, con su fecha real; si no se puede
    leer, el que haya en local; si no hay ninguno válido, termina con error y no escribe nada;
  - `news.json` no se guarda en git (`.gitignore`).
- **`scripts/site.js`**: monta `_site/` con una lista cerrada (páginas, `css/`, `js/`, `assets/`,
  `vendor/`, `sw.js`, manifest, sitemap, `robots.txt`, `LICENSE` y `news.json`). Falla si falta algo.
- **`.github/workflows/noticias.yml`** («Noticias y publicación»):
  - se ejecuta cada 3 horas (en el minuto 17), en cada push a `main` y a mano;
  - genera las noticias, pasa `shell --check` y `npm test`, monta el sitio y lo publica con
    `actions/upload-pages-artifact@v5` y `actions/deploy-pages@v5` (aprobadas el 01/10/2026);
  - permisos mínimos: `contents: read` y, solo en el paso de publicar, `pages: write` e
    `id-token: write`. Un despliegue cada vez;
  - «Pruebas» sigue igual (cada push y pull request).
- **La web** (`js/app.js`, `partials/news.html`, `css/style.css`):
  - `initNews` lee `news.json` del propio sitio y vuelve a validar cada noticia al pintarla (textos,
    enlaces `https`, todo escapado);
  - fuera rss2json, la caché en `sessionStorage` y las miniaturas de terceros. Las tarjetas llevan la
    franja con el chip, ahora de 96 px en vez de 180 (el esqueleto de carga mide lo mismo);
  - «Actualizado hace X» con `Intl.RelativeTimeFormat` en los 6 idiomas. Sin conexión: «Sin conexión:
    última copia guardada, actualizada hace X», en cobre;
  - estados de carga, sin noticias (nuevo) y error, con reintento;
  - al cambiar de idioma se reescriben las fechas y el «Actualizado hace…» (antes las fechas se
    quedaban en el idioma anterior hasta recargar).
- **CSP**: `connect-src 'self'` e `img-src 'self' data:`; ya no se permite ningún otro dominio.
- **Service worker** (`sw.js`, `VERSION` `v3`):
  - `news.json`: primero la red y, sin conexión, la última copia, marcada con la cabecera
    `X-GPU-Universe-Copy: offline` para que la página lo diga;
  - va en una caché aparte (`gpu-universe-news`) que no se borra al subir `VERSION`;
  - se guarda ya al instalarse, porque en la primera visita la página pide las noticias antes de que
    el service worker la controle.
- **Textos**: 4 claves nuevas por idioma (`news.updated`, `news.updated_offline`, `news.empty`,
  `news.empty_hint`) y los textos de error adaptados («No se pudo leer el archivo de noticias»), en
  los 6 idiomas.
- `_config.yml` queda solo por si se vuelve a publicar desde la rama. README, `docs/SEGURIDAD.md` y
  `CREDITOS.md` actualizados.

**Pruebas que cambian, y por qué**
- Tres pruebas daban a la web respuestas con el formato de rss2json, que ya no existe. Se adaptan a
  `news.json` y siguen comprobando lo mismo:
  - `pages.test.js`: «las noticias muestran solo lo que devuelve el servicio» pasa a «… lo que trae
    news.json»;
  - `security.test.js`: «RSS hostil» pasa a «news.json hostil» (texto escapado, solo enlaces `https`;
    ahora también se descartan los `http:`);
  - `security.test.js`: «caché de noticias manipulada en sessionStorage» pasa a «copia sin conexión de
    news.json manipulada». Esa caché ya no existe; su equivalente es la copia del service worker.
- La prueba de la CSP exige además `connect-src 'self'` y que `img-src` no admita otros dominios.

**Cómo se ha comprobado**
- **`tests/news.test.js`** (14 pruebas), con feeds de ejemplo en `tests/fixtures/news/` y la descarga
  simulada:
  - RSS y Atom válidos;
  - rotos (una página HTML y un XML cortado);
  - HTML hostil: scripts, `onerror`, HTML escapado dos veces, enlaces `javascript:`, `http:`,
    `data:` y con contraseña, caracteres de control y textos enormes;
  - sin fechas;
  - selección y duplicados;
  - forma del archivo (`validateNews`);
  - un feed caído o con otro formato: se anota y se sigue;
  - todos caídos: se conserva la copia publicada, o la local; sin ninguna, error y nada escrito;
  - el `news.json` generado cumple el formato (en la acción, el recién generado);
  - la web: lee `news.json` del mismo origen en las 4 páginas, sin imágenes ni peticiones externas;
    «Actualizado hace…» y la copia sin conexión en los 6 idiomas; cambio de idioma; estados vacío y de
    error con reintento; archivos rotos o con tipos erróneos.
- **`tests/site.test.js`** (5 pruebas):
  - el artefacto lleva lo necesario y nada del desarrollo;
  - coincide exactamente con lo que GitHub Pages servía desde la rama (archivos de git menos
    `_config.yml`). Comprobado que falla si se quita un archivo de la lista;
  - incluye todo lo que precachea el service worker;
  - sin `news.json` no se monta.
- `npm test`: **162/162 en ~21 s**. `shell --check` correcto.
- **Pasos del workflow simulados en local**, en orden: noticias reales (267 leídas, 6 elegidas),
  `shell --check`, `npm test` (incluida la validación del `news.json` real) y montaje de `_site`
  (90 archivos, 3,7 MB).
- **CSP nueva en navegador real** (Chrome, Firefox y WebKit × 10 páginas): 30/30 sin violaciones ni
  errores, con el visor 3D, el detalle de GPU y el buscador funcionando.
- **Sin conexión con el service worker real** (primera visita con red y servidor apagado; Chrome,
  Firefox y WebKit × 4 páginas con noticias):
  - las 12 muestran las 6 noticias con «Offline: zuletzt gespeicherte Kopie, aktualisiert vor …»;
  - limitación ya existente, ajena a esta fase: tras una sola visita, la imagen grande de la portada y
    la de Gaming no están guardadas y su carga falla sin conexión. Se guardan a partir de la segunda
    visita;
  - en Windows, con el servidor local apagado, Firefox y WebKit tardan ~2 s en dar por fallida cada
    conexión, así que esa simulación tarda 6-9 s por página. Con una desconexión real el fallo es
    inmediato.
- **axe-core** en las 4 páginas con noticias: 72 vistas (con red, sin conexión, sin noticias y error;
  claro y oscuro; escritorio y móvil; es y de), **0 infracciones**, también con el texto en cobre.
- **Lighthouse móvil** (mediana de 3 pasadas, servidor local):

  | Página | Antes: Rend. / Acces. / BP / SEO | Después: Rend. / Acces. / BP / SEO | Peso antes → después |
  |---|---|---|---|
  | Portada | 95 / 100 / 100 / 100 | 95 / 100 / **100** / 100 | 2.037 → **330 KiB** |
  | Gaming | 98 / 100 / 100 / 100 | 98 / 100 / **100** / 100 | 390 → 332 KiB |
  | Servidor | 98 / 100 / 100 / 100 | 98 / 100 / **100** / 100 | 384 → 326 KiB |
  | Workstation | 98 / 100 / 100 / 100 | 98 / 100 / **100** / 100 | 385 → 326 KiB |

  - **Antes**: hoy rss2json respondía (200 en sus 48 peticiones) y Buenas prácticas salía 100. El
    30/09, cuando limitaba (429), bajaba a 96. La nota dependía del estado de un tercero.
  - **Después**: 100 en las 12 pasadas, con 0 peticiones a otros dominios (antes, 4 a rss2json en cada
    página y, en la portada, imágenes de 3 dominios de los medios).
- **Revisión completa**: 360 vistas (Chrome, Firefox y WebKit × 10 páginas × escritorio y móvil × claro y oscuro
  × es, ru y de) con el `news.json` real: **0 errores de consola** y 0 páginas con scroll horizontal; solo
  los avisos conocidos (service worker bloqueado por la herramienta y los dos de Firefox). La sección de
  noticias, revisada aparte en Chrome, WebKit y Firefox (es, de, ru; claro y oscuro; escritorio y móvil).

**Pendiente** (necesita tu acción)
1. Cambiar en GitHub: Settings → Pages → Source: «GitHub Actions» (pasos exactos en el informe).
2. Commit y push, cuando los confirmes.
3. Después: comprobar el run de «Noticias y publicación» en verde, que `news.json` se publica y que las
   noticias se ven en la web real (también en un iframe de 0×0, por la Fase A).

**Riesgos**
- GitHub desactiva las tareas programadas de un repositorio público tras 60 días sin actividad. Si
  pasa, las noticias dejan de actualizarse: la web seguiría mostrando «Actualizado hace X días», que
  es honesto, y GitHub avisa por correo para reactivarlas.
- Las ejecuciones programadas pueden retrasarse en horas de mucha carga de GitHub.

---

# Visor 3D de Aprender: aspecto realista ✅ (29/11/2026; en local, sin commit)

Punto de partida: `bf7e83c`, árbol limpio, `npm test` 166/166. El modelo eran cajas y cilindros
sin detalle, con colores lavados (sin gestión de color ni tone mapping), metales sin reflejos y
sombras duras; el resaltado solo cambiaba el color de la pieza.

**Qué cambia** (`js/learn-3d.js`)

No cambian la tabla `PARTS`, las claves de traducción, los ids de pieza (cada malla guarda
`userData.part`), la lista de piezas, el panel ni el aviso sin WebGL (`.learn-fallback` / `no-webgl`).

*Color, luz y sombras*
- Gestión de color activada, salida sRGB y tone mapping ACES (`ACESFilmicToneMapping`).
  - Exposición, entorno, luces, sombra del suelo y brillos de acento y de resaltado se ajustan por
    tema en la tabla `LOOK`.
- Entorno `RoomEnvironment` + `PMREMGenerator`, generado en local (sin descargar HDRI): los metales
  reflejan.
- Luz principal con sombra y contraluz, teñido con el color de acento en el tema oscuro.
  - `updateLighting` y su `MutationObserver` siguen; ahora también reaccionan a `data-accent`.
- Sombras **VSM**, con la cámara de la sombra ajustada a la tarjeta (esfera de radio 9,6 que la
  contiene en cualquier giro) y un suelo con `ShadowMaterial`: la tarjeta ya no flota.
  - **No se usa `PCFSoftShadowMap`**: en r186 ya no existe (Three avisa en la consola y usa PCF), y PCF
    es lo que provoca el aviso de Firefox, porque compara la textura de profundidad con filtrado
    lineal. VSM la lee sin comparación.
  - Si la GPU no puede dibujar en coma flotante, se usa PCF.

*Modelo (procedural, sin archivos .glb)*
- **PCB** con esquinas redondeadas y pestaña PCIe con su muesca.
  - Textura `CanvasTexture` de color + mapa ORM (relieve, rugosidad y metal), dibujada con una semilla
    para que salga siempre igual.
  - Pistas: carriles PCIe entre las memorias, bus de memoria y buses sueltos.
  - Además, vías, cobre al aire, serigrafía, logotipo y etiqueta.
  - 240 componentes SMD.
- **Chip**: sustrato verde con condensadores, marco metálico y die de silicio pulido.
- **Memoria**: 16 chips GDDR7, como la RTX 5090 de la ficha, con su serigrafía.
- **VRM**:
  - 14 fases, cada una con MOSFET, bobina cilíndrica con espiras de cobre y condensador;
  - 4 condensadores de entrada.
- **Conector 12V-2x6** con 12 + 4 contactos dorados.
- **Contactos PCIe** separados, en las dos caras.
- **Soporte**: huecos de 1 HDMI y 3 DisplayPort, rejillas y pestaña del tornillo.
- **Disipador**: 89 aletas, base niquelada y 6 heatpipes de cobre en U (`TubeGeometry`).
- **Carcasa**: tapa con los huecos de los ventiladores, faldones y una línea de luz con el color de
  acento (emissive).
- **Ventiladores**: 9 aspas curvas y torcidas, con sombreado suave, aro, buje con anillo de acento y
  brazos.
- Lo que se repite va en `InstancedMesh`, y cada pieza comparte sus materiales. En total, 36 mallas
  y ~68.000 triángulos.

*Selección y capas*
- **Resaltado**: pulso suave del emissive con el color de acento. Con movimiento reducido, brillo fijo.
- **Cámara**: va a la pieza con una transición de 0,9 s sobre `controls.target`.
  - Cada pieza tiene su ángulo: el soporte desde fuera, la placa trasera desde abajo, el conector de
    alimentación por su boca…
  - Al deseleccionar vuelve a `CAMERA_HOME`.
  - Con una pieza elegida se para el giro automático.
- **Encuadre**: el modelo se centra en el hueco que dejan la barra y los paneles (`setViewOffset`),
  también en la vista inicial.
  - En escritorio queda a la derecha del panel.
  - En móvil queda entre el panel de arriba y la hoja de la pieza.
- **Vista explosionada**: al cambiar de capa, la carcasa y el disipador suben y se desvanecen
  (0,7 s).
  - Los materiales de esas capas son transparentes desde el principio, así no se recompila nada.
- Con movimiento reducido, todo sin animación.

*Rendimiento*
- Siguen el dibujo bajo demanda, el `IntersectionObserver` y la pausa con la pestaña oculta.
- **Calidad según el equipo** (puntero táctil, ≤ 4 núcleos o ≤ 4 GB de memoria): densidad de
  píxeles 1,5, sombra de 512 y texturas a la mitad.
  - Si con el giro no llega a 40 fps, baja la densidad a 1 y después la sombra.
- **Shaders compilados antes del primer dibujo**:
  - Con `KHR_parallel_shader_compile` (Chrome, Edge, Safari), en paralelo, también los del entorno.
    Para estos se usan piezas internas de `PMREMGenerator`; si no están, se salta el paso. Sin esto,
    `fromScene` bloqueaba 300-400 ms en Chrome con la caché vacía.
  - Sin esa extensión (Firefox), se enlazan de uno en uno cediendo el hilo, en vez de ~0,5 s seguidos
    en el primer fotograma.
  - El shader de convolución de PMREM deja un aviso inofensivo del compilador HLSL de ANGLE en
    Windows (X4122). Three deja de revisar el registro de los shaders solo mientras se genera el
    entorno.
- Las texturas grandes se suben a la GPU antes del primer fotograma (`initTexture`).

*Three.js* (`vendor/three/`)
- `entry.js`:
  - clases nuevas, más los módulos `RoomEnvironment` y `RoundedBoxGeometry`;
  - fuera las que ya no se usan (`ColorManagement`, `LinearSRGBColorSpace`, `AmbientLight` y
    `PointLight`).
- `three-viewer.min.js` regenerado con esbuild 0.25.12 y Three.js 0.186.1, en una carpeta temporal
  fuera del proyecto.
  - Tamaño: **560.254 → 600.773 bytes (+40,5 KB, +7,2 %)**; con gzip, 139.385 → 151.523 (+12,1 KB).
  - Antes se comprobó que el `entry.js` anterior da el archivo publicado byte a byte (salvo finales de
    línea).
- `README.md`: pasos con la versión exacta de esbuild y aviso sobre las piezas internas de PMREM.
- `sw.js`: `VERSION` pasa a `v4`, porque cambian dos archivos precacheados.

**Cómo se ha comprobado**
- `npm test`: 166/166 en ~22 s; `shell --check` correcto. No cambia ninguna prueba.
- **Capturas** antes y después en `screenshots/visor-3d/` (carpeta ignorada por git), con láminas lado a
  lado en `comparacion/`.
  - Hechas con Playwright y movimiento reducido para que sean estables.
  - Chrome, Firefox y WebKit × escritorio 1440×900 y móvil 390×844 × claro y oscuro × es y de.
  - Además, en español: chip elegido, «Sin carcasa» y «Solo PCB».
  - Después: 24 vistas con WebGL, **0 errores y 0 avisos de la web** (solo el del service worker
    bloqueado por la herramienta) y 0 con scroll horizontal.
  - **El aviso de WebGL de Firefox desaparece** (estaba en la referencia desde el 30/09).
- **Con animaciones** (Chrome y Firefox):
  - capas a mitad de la explosión;
  - transición y pulso de la VRAM;
  - vuelta a `CAMERA_HOME` al deseleccionar;
  - un clic sobre el modelo elige «Ventilador» (raycast con `InstancedMesh`) y marca su chip en la
    lista.
- **Movimiento reducido** (Chrome y WebKit):
  - capas y cámara ya en su sitio a los 60 ms del clic;
  - 0 fotogramas por segundo en reposo, con una pieza elegida y tras cambiar a tema claro y acento
    ámbar, que se aplican en caliente.
- **Carga**: navegador en frío, mediana de 3 pasadas.

  | | Antes | Después |
  |---|---|---|
  | Chrome escritorio: primer fotograma 3D | 680 ms | ~1.110 ms |
  | Firefox escritorio: primer fotograma 3D | 543 ms | ~1.360 ms |
  | Chrome móvil con CPU ×4: FCP / LCP | 464 / 464 ms | 468 / 468 ms |
  | Chrome móvil con CPU ×4: TBT | 0 ms | 17 ms |
  | Chrome móvil con CPU ×4: primer fotograma 3D | 745 ms | 1.213 ms |

  - El primer pintado de la página no cambia.
  - El modelo tarda ~0,5 s más en aparecer en Chrome y ~0,8 s más en Firefox: hay más shaders y se
    genera el entorno.
  - En Chrome no bloquea el hilo: con la CPU ×4, ninguna tarea nueva pasa de ~65 ms.

**Pendiente**
- Tu revisión y el commit (no se ha tocado git).
- Una pasada de Lighthouse en Aprender. Aquí se ha medido con la CPU limitada ×4 por CDP, sin
  Lighthouse.

**Riesgos**
- El precompilado del entorno usa piezas internas de `PMREMGenerator` de r186 (anotado en
  `vendor/three/README.md`). Si cambian al actualizar Three.js, el visor funciona igual, pero vuelve
  el bloqueo de 300-400 ms.
- En Firefox, generar el entorno sigue siendo un bloque de ~0,4 s. Casi todo es un único shader (la
  convolución GGX), que no se puede repartir.

---

# Cambio de nombre: SiliconHub ✅ (29/11/2026; en local, sin commit)

El nombre anterior no aparece en nada que vea el usuario. Se conservan, a propósito, la URL publicada y la
del repositorio (hasta que se renombre en GitHub), la semilla del reto diario y las entradas antiguas de
este registro.

**Qué cambia**
- **Lo visible**, en los 6 idiomas:
  - logo «Silicon**Hub**» en la barra y el pie (`partials/`), con su nombre accesible;
  - títulos, descripciones y Open Graph;
  - pie (© y aviso de marcas), bienvenida y título al compartir una GPU;
  - nombre de la app instalada (`manifest.webmanifest`) y título de la 404.
- **Eslogan de la portada en inglés**: «The Complete GPU Universe» pasa a «The Complete World of GPUs».
  Los demás idiomas usan la palabra «universo» genérica y no cambian.
- **Visor 3D**: la serigrafía de la PCB dice «SILICONHUB» y los códigos `GU202-PG145` y `GU7X16-28`
  (iniciales del nombre anterior) pasan a `SH202-PG145` y `SH7X16-28`.
- **`assets/icons/og-image.png` regenerada** con el mismo diseño (fondo, pistas, chip y textos) y las
  fuentes del sitio. Los iconos solo tienen el chip y no cambian.
- **Claves de `localStorage`**: `gpu-universe-*` (9) y `gpu_lang` pasan a `siliconhub-*` y `siliconhub-lang`.
  - La migración está en el script de pre-pintado de `partials/head.html`, el primero de cada página: si
    existe la clave antigua y no la nueva, la copia; después borra la antigua.
  - Si existen las dos, manda la nueva.
  - Cada clave va por separado, y la antigua solo se borra si su copia ha ido bien; si no, se reintenta
    en la siguiente carga.
  - `npm run shell` recalcula el hash de la CSP.
- **Service worker** (`VERSION` `v5`):
  - cachés `siliconhub-v5` y `siliconhub-news`;
  - al activarse borra las `gpu-universe-*`, y antes pasa la última copia de las noticias si la caché
    nueva no tiene ninguna;
  - la cabecera de la copia sin conexión pasa a `X-SiliconHub-Copy`. No necesita transición: el service
    worker nuevo toma el control al instalarse.
- **Las URL salen solo de `package.json`**:
  - `robots.txt` lo genera `npm run shell` desde `"homepage"`, y `--check` lo vigila;
  - el enlace a los créditos del pie usa `{{repo}}`, desde `"repository"`;
  - las pruebas leen la ruta publicada de `"homepage"`.
  - Al renombrar el repositorio: `package.json` (`homepage` y `repository.url`), `npm run shell` y 5
    líneas del README (pasos en el README).
- **Otros**: `name` de `package.json` y `package-lock.json` (`siliconhub`), User-Agent de las noticias,
  mensaje de `npm start` (y los patrones de `.vscode/tasks.json` que lo esperan), nombres en
  `.vscode/launch.json` y `.claude/launch.json`, comentarios, README, `CREDITOS.md` y `docs/SEGURIDAD.md`.

**No cambia**
- La semilla del reto diario (`js/levels.js`, con comentario): decide las preguntas de cada día; si
  cambiara, el reto de ese día cambiaría a mitad de día.
- `LICENSE`, que no lleva el nombre.

**Cómo se ha comprobado**
- `npm test`: 172/172, con 6 pruebas nuevas en `tests/storage-migration.test.js`.
  - Datos con las claves antiguas en las 10 páginas: no se pierde nada (tema, color, idioma, progreso y
    nivel, listas, mi GPU, avisos vistos) y no queda ninguna clave antigua.
  - Claves antiguas y nuevas a la vez; segunda carga sin cambios.
  - Valores hostiles con las claves antiguas: se sanean igual.
  - Escritura que falla por falta de espacio: no se pierde la clave antigua y se migra en la carga
    siguiente.
  - La migración es el primer script de cada página y cubre todas las claves que usa el código.
  - Comprobado que fallan 4 de ellas si la migración se salta una clave.
- `shell --check` correcto.
- **Navegador real** (Chrome y Firefox): con las claves y cachés antiguas escritas en el origen, la
  portada sale en tema claro, ámbar, alemán y «Lvl. 4», con las listas intactas. Solo quedan las cachés
  `siliconhub-v5` y `siliconhub-news`.
- **Revisión de las páginas**: 10 páginas × escritorio y móvil × claro y oscuro × 2 navegadores.
  - Ni rastro del nombre anterior en textos, títulos, metadatos, `alt` ni `aria-label`, salvo las URL.
  - Sin errores de consola. Solo aparecen el 404 de la propia página de error y el aviso de Firefox en
    Gaming móvil, el de siempre.
- **Visor 3D** con zoom en la PCB, en claro y oscuro: serigrafía «SILICONHUB», `SH202-PG145` y
  `SH7X16-28`, sin errores.

**Pendiente** (necesita tu acción)
- Renombrar el repositorio en GitHub, cuando lo decidas (ver README, «Si cambia el nombre del
  repositorio»).

**Riesgos**
- **Varias pestañas abiertas durante la publicación**: lo que una pestaña antigua guarde con las claves
  viejas después de que otra ya haya migrado se descarta en la carga siguiente (manda la clave nueva).
- **Volver atrás tras publicar**: si se publica una versión anterior al cambio, esa versión no ve los datos,
  ya guardados con las claves nuevas. Siguen ahí al volver a publicar esta.

---

# Plan: web de hardware general (desde el 29/11/2026)

Objetivo: SiliconHub deja de girar solo en torno a la GPU. La portada pasa a ser un menú de componentes
y cada componente tiene las mismas secciones que hoy tiene la GPU (catálogos, comparador, historia,
aprender, herramientas y recomendador). Al final, un asistente «Monta tu PC» usa los datos de todos.

**Decisión de URL (Fase 0).** Las URL de GPU se quedan donde están (`pages/gaming.html`,
`pages/compare.html`…):
- GitHub Pages no permite redirecciones HTTP 301. Moverlas obligaría a dejar páginas puente con
  `<meta http-equiv="refresh">` o JavaScript, que los buscadores tratan peor.
- Las páginas puente también duplicarían las del service worker y la sitemap.
- Cambiarían los identificadores de página con los que se guarda el progreso (`pages` en
  `siliconhub-progress`).
- Los componentes nuevos usan el prefijo del componente en `pages/`: `pages/cpu.html` (resumen),
  `pages/cpu-desktop.html`, `pages/cpu-compare.html`… Así no hacen falta subcarpetas, que
  complicarían las rutas relativas de los partials, la 404 y las pruebas.
- La GPU estrena su propio resumen, `pages/gpu.html`, con lo que era la portada: cabecera, cifras,
  categorías y recomendador.

Orden revisado el 29/11/2026 (decisiones al final de esta sección): placas base antes que RAM, la
búsqueda global adelantada a la Fase 2a y la antigua Fase 5 dividida en dos.

| Fase | Estado | Contenido | Archivos | Criterio de cierre |
|---|---|---|---|---|
| 0 — Estructura y menú | ✅ commit `1637ebc` | Portada con selector de componentes (tarjetas con icono propio; los que faltan, «Próximamente» sin enlace). Barra con selector de componente y, debajo, las secciones del componente actual. Resumen de GPU. Datos por componente. Textos de marca de «GPU» a «hardware». | `scripts/shell.js` (registro de componentes y barra generada), `partials/nav.html`, `partials/footer.html`, `partials/components.html`, `index.html`, `pages/gpu.html`, `js/app.js`, `js/i18n.js`, `css/style.css`, `manifest.webmanifest`, `sw.js`, pruebas | URL de GPU intactas (prueba), barra usable con teclado y en móvil, `npm test` en verde, revisión en navegador |
| 1 — CPU | ✅ commits `1637ebc` y `709c054` (barra al recargar) | Catálogos de escritorio, workstation y servidor con datos reales y fuentes; comparador; historia (cronología y Salón de la Fama); aprender (modelo 3D de CPU con el mismo visor); herramientas; recomendador «¿Qué CPU elegir?»; XP. | `js/data-cpu.js`, `js/cpu.js`, `js/learn-3d.js`, `js/progress.js`, `js/features.js`, `pages/cpu*.html`, `js/i18n.js`, `css/style.css`, `sw.js`, pruebas | Datos verificados (sin cifras inventadas), pruebas de datos y de páginas, revisión en 3 motores, XP sin romper el progreso guardado |
| 2a — Búsqueda global | ✅ commit `2759850` | Ctrl+K busca en todos los componentes (GPU, CPU, placas y, desde la Fase 3, RAM), con los resultados agrupados por componente y su tipo visible. Registro: cada componente apunta su buscador desde su archivo de datos, sin tocar el buscador. | `js/features.js`, `js/data.js`, `js/data-cpu.js`, `scripts/shell.js`, `partials/nav.html`, pruebas | Encuentra todo desde cualquier página, teclado y lector de pantalla, rápida con todos los datos |
| 2 — Placas base | ✅ commit `2759850` | Chipsets de AM5, AM4, LGA 1851, LGA 1700 y workstation (procesadores compatibles, memoria, PCIe, USB, SATA, overclocking, placas de ejemplo), formatos, comparador, historia, aprender (placa en 3D), herramientas (compatibilidad CPU ↔ placa) y recomendador. | `js/data-mb.js`, `js/mb.js`, `pages/mb*.html`, `js/learn-3d.js`, `js/progress.js`, … | Ídem que la Fase 1 |
| 3 — RAM | ✅ commit `bf36081` | 37 kits DDR5, DDR4 y DDR3 de Corsair, G.Skill y Crucial (DIMM, SO-DIMM y CUDIMM; velocidad, tiempos, latencia real, tensión, perfiles XMP/EXPO y arranque JEDEC), generaciones de SDRAM a DDR5, formatos (también CAMM2), comparador, historia, aprender (módulo en 3D), herramientas (cuánta RAM, velocidad oficial para tu CPU y tu placa con 2 o 4 módulos, latencia real) y recomendador. | `js/data-ram.js`, `js/ram.js`, `pages/ram*.html`, `js/learn-3d.js`, `js/progress.js`, … | Ídem |
| 3b — Unificar las páginas de GPU | ✅ commit `0f19830` | Las 8 páginas de GPU con el mismo diseño y estructura que las de CPU, placas y RAM: cabecera `page-hero` con cifras fijas y dibujo de GPU hecho con CSS (sin fotos generadas con IA), categorías como enlaces, tipos de memoria (de GDDR5 a HBM4) en el resumen, catálogos de workstation y servidor con los filtros, la tarjeta y la URL compartible de los de CPU, recomendador con el patrón de CPU, historia sin estilos en línea y Salón de la Fama dibujado. Mismas URL, ids de progreso y datos. | `js/gpu.js` (sustituye a `gaming.js` y `quiz.js`), `pages/gpu.html`, `gaming.html`, `workstation.html`, `server.html`, `compare.html`, `history.html`, `learn.html`, `tools.html`, `js/app.js`, `js/i18n.js`, `css/style.css`, `sw.js`, pruebas | Prueba de estructura de cabecera GPU = CPU, `npm test` en verde, revisión en 3 motores |
| A — Repaso de la GPU y URL `/SiliconHUB/` | ✅ commit `9722c36` | Últimas diferencias entre las páginas de GPU y las de CPU (cifras en el formato del idioma, tarjeta, ficha, comparador, recomendador, rey del valor, mapa de arquitecturas y Salón de la Fama). Campos sin uso de `js/data.js` borrados. Web y repositorio con el nombre `SiliconHUB`. | `js/app.js`, `js/gpu.js`, `js/compare.js`, `js/tools.js`, `js/features.js`, `js/data.js`, `js/i18n.js`, `css/style.css`, `package.json`, `sw.js`, `scripts/serve.js`, `.vscode/launch.json`, README, todas las páginas (`npm run shell`), pruebas | Sin diferencias con CPU salvo lo propio de la GPU, nombre anterior solo en este historial, `npm test` en verde, revisión en 3 motores |
| 4 — Almacenamiento | ✅ commit `2b22efc` | 45 modelos (229 capacidades) de SSD NVMe PCIe 5.0, 4.0 y 3.0, SSD SATA y discos duros de Samsung, WD, Seagate, Toshiba, Corsair y Transcend (interfaz, formato, lectura/escritura, IOPS, TBW, garantía, NAND y DRAM; en HDD, velocidad sostenida, rpm, caché, grabación y carga de trabajo), interfaces de SATA a PCIe 5.0, formatos, comparador a la capacidad elegida, historia, aprender (SSD M.2 y HDD en 3D), herramientas (cuánto espacio, qué admite tu placa y tiempo de copia) y recomendador. | `js/data-storage.js`, `js/storage.js`, `pages/storage*.html`, `js/learn-3d.js`, `js/progress.js`, … | Ídem |
| M — Mi PC | ✅ commit `c8fa9c7`; repaso (frontal con 3 SP120, radiador centrado y modelo con detalle) en local, sin commit | Página `my-pc.html` con un PC real: torre en 3D a escala con el visor de Aprender (desmontar y montar en el orden real, paso a paso, explosionada, caja, RGB, flujo de aire y cámaras) y, con los datos de los catálogos, ficha, compatibilidad, consumo, holguras, almacenamiento, mejoras y compartir. Piezas nuevas en los catálogos: i5-14600KF, MSI B760 GAMING PLUS WIFI DDR4, kit Corsair de 2 × 8 GB DDR4-3200 y KIOXIA EXCERIA PLUS G3. | `js/data-mypc.js`, `js/mypc.js`, `js/mypc-3d.js`, `pages/my-pc.html`, `js/learn-3d.js`, `vendor/three/`, … | Ídem |
| 5 — Fuentes y refrigeración | ⬜ | Fuentes (potencia, certificación, conectores 12V-2x6) y refrigeración (TDP admitido, altura, radiador). Comparador, historia, aprender y herramientas. | `js/data-psu.js`, `js/data-cooling.js`, `js/psu.js`, `pages/psu*.html`, … | Ídem |
| 6 — Cajas | ⬜ | Cajas (formatos de placa admitidos, largo máximo de GPU, altura máxima de disipador, radiadores). Comparador, historia, aprender y herramientas. | `js/data-case.js`, `js/case.js`, `pages/case*.html`, … | Ídem |
| 7 — «Monta tu PC» | ⬜ | Asistente: uso (gaming, edición, programación, IA, ofimática, streaming…), resolución u objetivo y presupuesto. Propone una configuración completa con reparto del presupuesto, alternativas más baratas y más caras y comprobaciones de compatibilidad (socket CPU/placa con `mbCheckCompat` de la Fase 2, tipo de RAM, potencia de la fuente con margen, largo de la GPU y altura del disipador en la caja). | `js/build.js`, `pages/build.html`, `js/i18n.js`, pruebas | Cada propuesta pasa todas las comprobaciones (pruebas con muchos presupuestos y usos) |
| 8 — Repaso final | ⬜ | Favoritos y bandeja de comparación por componente, niveles/XP y logros de los componentes nuevos, SEO (metadatos y sitemap), rendimiento (Lighthouse) y accesibilidad (axe). | `js/features.js`, `js/progress.js`, pruebas, docs | Lighthouse ≥ 90 en móvil y 0 infracciones de axe en todas las páginas |

**Datos pensados para «Monta tu PC».** Desde la Fase 1, cada componente guarda lo que el asistente
necesita para comprobar la compatibilidad:
- CPU: socket, tipo y velocidad de memoria, canales, TDP y potencia máxima, gráficos integrados.
- Plataformas: tabla `CPU_PLATFORMS` con el tipo de memoria de cada socket.
- RAM: tipo y formato.
- Placa: socket, chipset, formato y tipo de memoria.
- Fuente: potencia y conectores.
- Caja: formatos admitidos, largo máximo de GPU y altura máxima de disipador.
- Refrigeración: TDP admitido y altura.

Las GPU ya tienen el consumo; para la Fase 7 hará falta añadirles el largo de la tarjeta, con fuente.

**Decisiones sobre el orden (29/11/2026)** — eran propuestas de la Fase 1:
1. **Placas base antes que RAM: aceptada.** La compatibilidad de la memoria depende de la placa (tipo,
   ranuras y velocidad admitida). Fase 2 = placas base y Fase 3 = RAM.
2. **Dividir la antigua Fase 5: aceptada.** Fase 5 = fuentes y refrigeración, Fase 6 = cajas, Fase 7 =
   «Monta tu PC» y Fase 8 = repaso final.
3. **Búsqueda global ya: aceptada**, como Fase 2a (hecha en la misma sesión que la Fase 2).
4. **Precio actual: de momento, no.** Solo precio de lanzamiento (y el de referencia del fabricante
   cuando lo publique), con fuente y fecha. Se decidirá más adelante.

**Pendientes del plan** (lo que falta por datos que no se han podido leer o por decidir):
- **Placas de ejemplo de las placas base: casi todas de ASUS.** Faltan Gigabyte y ASRock y, de MSI, solo está la
  placa de «Mi PC» (su manual en PDF sí se lee; la web de la placa, no): sus webs bloquean la descarga automática
  de las fichas (Fase 2). Sin ellas, los formatos que se muestran de cada chipset
  son los de las placas de ASUS, y A520, A320, B350 y X370 no tienen ninguna.
- **Kits de memoria de Kingston:** su web también bloquea la descarga automática (Fase 3). El catálogo de
  RAM lleva Corsair, G.Skill y Crucial.
- **Almacenamiento de Crucial y Kingston:** sus webs bloquean la descarga automática de las fichas (Fase 4). También
  SK hynix (sin datos en el HTML), help.corsair.com (por eso falta el MP600 MINI), Autodesk y blender.org
  (requisitos de espacio) y las páginas de producto de Seagate (sus PDF sí se leen).
- **Datos de almacenamiento que salen «—»** porque la ficha no los da: el HMB (ninguna lo dice; solo se marca si hay
  DRAM propia, y 12 SSD no dicen ni eso), el TBW del MP700 PRO XT y del MP700 MICRO (dos páginas de Corsair no
  coinciden), las cifras por capacidad de Corsair y Transcend (solo las «hasta» del modelo), escritura e IOPS del
  WD Green SN3000, IOPS del 9100 PRO de 8 TB, NAND del WD Red SN700, WD Red SA500 y Transcend, rpm del WD Purple,
  grabación del WD Gold y del BarraCuda de 3,5″, velocidad sostenida de los Toshiba P300, X300 y L200, garantía del
  N300 Pro y carga de trabajo de 7 discos. Sin precios ni años de lanzamiento: las fichas no los llevan.
- **Velocidad oficial con 4 módulos en Intel:** solo consta la de Arrow Lake (tabla de Wikipedia); Intel no
  la da en la ficha de Alder Lake ni de Raptor Lake, y AMD no la da en la de algunos Ryzen 5000.
- **Largo de las GPU** para la compatibilidad con la caja (Fase 6) y «Monta tu PC» (Fase 7), con fuente.
- **Recomendador de GPU a 1080p:** propone las tarjetas más sencillas que entran en el presupuesto (con el más
  bajo, RX 6400, RTX 3050 de 6 GB y RX 6500 XT). Funciona así desde antes del plan y la Fase A no lo ha cambiado;
  se puede revisar en la Fase 8.
- **Para la Fase 8** (salió en la Fase A): favoritos, botones de la tarjeta y bandeja de comparación, solo en GPU;
  botones de la ficha distintos (iconos SVG en GPU, «⚖️» en CPU, placas y RAM); el botón de volver arriba, solo en
  Gaming; la bienvenida habla solo de GPU en todas las páginas.
- **Precio actual** de los componentes (ver la decisión 4).

---

# Fase 0 — Estructura y menú ✅ y Fase 1 — CPU ✅ (29/11/2026; commits `1637ebc` y `709c054`)

Este registro se escribió en la Fase 3, a partir del código y de los dos commits: en su momento solo quedó
la tabla del plan.

## Fase 0 — Estructura y menú (commit `1637ebc`)

**Qué cambió para quien visita la web**
- La portada (`index.html`) pasó a ser un menú de componentes: una tarjeta por componente con su icono;
  los que aún no existen salen como «Próximamente», sin enlace.
- La barra lleva un selector de componente (botón con menú, usable con teclado y en el menú móvil) y,
  a continuación, las secciones del componente de la página y las globales (Niveles).
- La GPU estrenó su resumen, `pages/gpu.html`, con lo que antes era la portada: cabecera, cifras,
  categorías y recomendador.
- Los textos de marca pasaron de «GPU» a «hardware» (pie, manifiesto de la app, metadatos).

**Cómo está hecho**
- Registro `COMPONENTS` en `scripts/shell.js`: id, resumen (`hub`), icono y secciones. `npm run shell`
  genera con él la barra (`{{compbutton}}`, `{{compmenu}}`, `{{sections}}`) y la cuadrícula de la
  portada (`{{compgrid}}`, en `partials/components.html`).
- Las URL de GPU no cambiaron (ver «Decisión de URL»): los identificadores de página del progreso y el
  logro Explorador siguen igual. Los componentes nuevos usan su prefijo (`cpu-…`).
- Pruebas ajustadas: `shell.test.js` (barra de GPU y de CPU), `a11y.test.js`, `pages.test.js`,
  `resilience.test.js`, `storage-migration.test.js` y `helpers/env.js`.

## Fase 1 — CPU (commit `1637ebc`)

**Catálogo** (`js/data-cpu.js`): 76 procesadores de AMD e Intel.

| Segmento | Procesadores | Página |
|---|---|---|
| Escritorio | 47 (Ryzen 1000 a 9000, Core de 2.ª a 14.ª generación y Core Ultra 200S) | `pages/cpu-desktop.html` |
| Workstation | 16 (Threadripper y Threadripper PRO, Xeon W) | `pages/cpu-workstation.html` |
| Servidor | 13 (EPYC y Xeon) | `pages/cpu-server.html` |

- Por procesador: núcleos e hilos (P y E en los híbridos), frecuencias, cachés, TDP o potencia base y
  turbo, zócalo, memoria (tipo y velocidad oficial) y canales, gráficos integrados, líneas PCIe en
  workstation y servidor, y precio de lanzamiento con su mes (72 de 76; uno con precio de referencia
  posterior del fabricante).
- `CPU_PLATFORMS`: los 14 zócalos con su tipo de memoria. Es la base de la compatibilidad de las
  Fases 2 y 3 y de «Monta tu PC».
- Fuentes: 14 páginas de Wikipedia leídas en su wikitexto (listas de Ryzen, Threadripper, EPYC y de cada
  arquitectura de Intel). Lo que no se pudo verificar queda a null.

**Páginas**: resumen (`pages/cpu.html`, con el recomendador «¿Qué CPU elegir?»), los tres catálogos,
comparador (`cpu-compare.html`, lista guardada en `siliconhub-cpu-compare`), historia (15 hitos y 6 CPU en
el Salón de la Fama), aprender (`cpu-learn.html`) y herramientas (`cpu-tools.html`: «Mejorar mi CPU»,
«Plataforma y memoria» y «Consumo y refrigeración»).

**Aprender**: modelo 3D de un Ryzen 9 9950X en el mismo visor que la GPU (`data-model="cpu"` en
`js/learn-3d.js`): tapa (IHS), dos chiplets de núcleos, chip de E/S, sustrato, contactos, condensadores y
zócalo AM5, con tres capas: «CPU en su zócalo», «Sin tapa (IHS)» y «Fuera del zócalo».

**XP**: ficha de CPU (una vez por modelo), comparación (una vez por combinación), capas 3D, herramientas
y recomendador con claves «de una sola vez» propias, sin tocar los contadores de los logros de GPU.

**Pruebas nuevas**: `tests/cpu-data.test.js` (9: campos, duplicados, fuentes, zócalos, memoria…) y
`tests/cpu-pages.test.js` (13: portada y barra, catálogos y filtros, ficha, comparador, historia,
herramientas, recomendador, aprender sin WebGL y XP).

## Arreglo: barra al recargar a media página (commit `709c054`)

- Problema: al recargar a media página (o al volver atrás desde la caché del navegador), la barra salía
  transparente sobre el contenido hasta el primer scroll. Chrome restaura la posición antes de que
  `js/app.js` escuche y no vuelve a avisar.
- Arreglo: el script de pre-pintado del `<head>` (`partials/head.html`) comprueba la posición en cada
  fotograma hasta `load`, y `js/app.js` la recalcula al arrancar, en `load` y en `pageshow`.
- Prueba: `tests/navbar.test.js` (4), con la ventana ya desplazada y sin eventos de scroll. Desde entonces
  cubre también las páginas nuevas de cada componente.

---

# Fase 2a — Búsqueda global ✅ y Fase 2 — Placas base ✅ (29/11/2026; commit `2759850`)

## Fase 2a — Búsqueda global (Ctrl+K)

**Qué cambia para quien visita la web**
- Ctrl+K, «/» o el botón Buscar encuentran GPU, CPU y chipsets de placa base desde cualquier página,
  también la 404.
- Los resultados van agrupados por componente (Tarjetas gráficas, Procesadores, Placas base). El grupo
  que mejor encaja con lo escrito va primero: «9800x3d» da primero procesadores y «b650», placas.
- Cada resultado lleva delante su tipo («GPU», «CPU», «Placa base»), traducido y leído por el lector de
  pantalla.
- Al elegir un resultado:
  - una GPU se abre en la página actual, como antes;
  - una CPU o un chipset se abren en la página si es de su componente;
  - si no, se va a la página de su segmento con la ficha abierta (`cpu-desktop.html?cpu=…`,
    `cpu-server.html?cpu=…`, `mb-desktop.html?chipset=…`, `mb-workstation.html?chipset=…`).
- Páginas: las de toda la web (Inicio, Niveles) y las de cada componente, con el nombre del
  componente debajo.
- Lector de pantalla: el campo sigue siendo un combobox con opción activa y grupos con nombre. Además,
  un aviso dice cuántos resultados hay («5 resultados», con los plurales del ruso).

**Cómo está hecho: el registro**
- Cada archivo de datos apunta su buscador en `window.SEARCH_PROVIDERS`, al final del archivo:
  - `js/data.js` (GPU), `js/data-cpu.js` (CPU) y `js/data-mb.js` (placas);
  - cada uno declara su tipo, su grupo, la lista de elementos, la línea resumen, cómo abrir uno y sus
    páginas.
  - El buscador de `js/features.js` no sabe qué componentes hay.
- El registro `COMPONENTS` de `scripts/shell.js` tiene un campo nuevo, `data` (su archivo de datos).
  `npm run shell` lo escribe en el botón Buscar (`data-search-data`).
- Al abrir el buscador (o al pasar el puntero o el foco por el botón), carga con `<script>` los
  archivos que la página no lleva:
  - una sola vez y después de DOMContentLoaded, para no cargar dos veces un archivo de la propia página
    (repetiría sus constantes);
  - del mismo origen, así que la CSP no cambia.
- **Añadir un componente nuevo al buscador:** su `data` en `COMPONENTS` y su buscador al final de su
  archivo de datos. No hay que tocar `js/features.js`.
- Rendimiento: el nombre y el texto de búsqueda se normalizan una sola vez por componente. La GPU
  conserva su búsqueda propia, con sus atajos («rx7900» encuentra «Radeon RX 7900»).

## Fase 2 — Placas base

**Páginas** (prefijo `mb-`, como `cpu-`):
- `pages/mb.html`: resumen con cifras, categorías, formatos de placa y el recomendador.
- `pages/mb-desktop.html` y `pages/mb-workstation.html`: catálogos de chipsets.
- `pages/mb-compare.html`, `pages/mb-history.html`, `pages/mb-learn.html` y `pages/mb-tools.html`.
- La tarjeta de placas base de la portada y del selector de la barra ya enlaza; va antes que la RAM. En
  el pie, «Placas base», «Comparar placas base» e «Historia de las placas base».

**Catálogo** (`js/data-mb.js`): 31 chipsets.

| Plataforma | Chipsets |
|---|---|
| AM5 | X870E, X870, B850, B840, X670E, X670, B650E, B650, A620 |
| AM4 | X570, B550, A520, X470, B450, X370, B350, A320 |
| LGA 1851 | Z890, B860, H810 |
| LGA 1700 | Z790, H770, B760, Z690, H670, B660, H610 |
| Workstation | WRX90 y TRX50 (sTR5), W790 (LGA 4677), TRX40 (sTRX4) |

- Por chipset:
  - zócalo, que tiene que existir en `CPU_PLATFORMS` de `js/data-cpu.js` (de ahí sale la memoria);
  - procesadores que admite, por serie y con su estado: compatible, puede necesitar actualizar la BIOS,
    BIOS beta del fabricante de la placa o no compatible. Las series se enlazan con el catálogo de CPU
    por su arquitectura (`MB_SERIES`);
  - memoria, canales y ranuras máximas;
  - velocidad oficial máxima: la fija el procesador, así que se calcula con las CPU del catálogo que
    admite;
  - líneas del procesador para la gráfica y el M.2, líneas utilizables (dato de AMD), líneas del
    chipset y enlace con el procesador;
  - USB por velocidad y USB4, SATA, overclocking del procesador y de la memoria, consumo del chipset y
    notas.
- **54 placas de ejemplo** (de 27 chipsets), comprobadas en la ficha técnica de ASUS (39 de ROG y 15 de
  PRIME, TUF y Pro WS):
  - formato y medidas, ranuras y tipo de memoria, y número de M.2 solo cuando la ficha da el total;
  - de ellas salen los formatos que se muestran de cada chipset;
  - sin ejemplos: A520, A320, B350 y X370 (sus fichas ya no están en la web o no se pudieron leer).
- Sin precios: el chipset no se vende suelto y el precio de cada placa depende del modelo.

**Fuentes y cómo se verificaron**
- **AMD (su web):**
  - tabla oficial de chipsets AM5: líneas utilizables y de PCIe 5.0, gráfica y M.2, USB, SATA,
    overclocking del procesador y de la memoria y USB4;
  - tabla oficial de compatibilidad AM4: series por chipset, «BIOS beta selectiva», gráfica, líneas
    utilizables y overclocking;
  - y su nota: «A BIOS update may be required for Ryzen 8000 and 9000 series processors on 600 series
    boards».
  - Se leyeron descargando la página (la herramienta de lectura web no llegaba a amd.com).
- **Wikipedia**, leída en su wikitexto, con las celdas combinadas resueltas a mano:
  - plantillas de chipsets AM5 y AM4: líneas y USB del propio chipset, consumo y fechas, y los datos
    de B650 y B650E, que ya no salen en la tabla de AMD;
  - artículos LGA 1700, LGA 1851 y LGA 4677: todos los chipsets de Intel;
  - Socket AM5, AM4, sTR5 y sTRX4: memoria, canales y líneas PCIe.
- **Formatos y cronología:** artículos de Wikipedia de ATX, MicroATX, Mini-ITX, IBM PC, Motherboard,
  AGP, PCI Express, BTX, M.2, Platform Controller Hub, Intel 440BX, ABIT BP6 e Intel X58.
- **Placas de ejemplo:** fichas técnicas de ASUS (rog.asus.com y asus.com), localizadas en sus
  sitemaps.
- **No se pudieron leer:** ASRock, MSI y Gigabyte, que bloquean las descargas automáticas.
- **Pendiente** (se muestra «—»):
  - overclocking de la memoria en AM4, B650 y B650E (las fuentes no lo dan);
  - ranuras máximas en AM5 (se muestran las de sus placas de ejemplo, con nota);
  - canales de memoria del TRX50;
  - consumo de B840, TRX50 y WRX90;
  - M.2 de algunas placas antiguas.
- TRX50 y WRX90 llevan la fecha de su plataforma (Threadripper 7000, noviembre de 2023), con nota; el
  TRX40, la del zócalo sTRX4.

**Compatibilidad procesador ↔ placa** (para las herramientas y, después, «Monta tu PC»)
- `mbCheckCompat(cpu, chipset, CPU_PLATFORMS, { memory })` en `js/data-mb.js`: funciones puras, sin DOM.
- Comprueba:
  - el zócalo;
  - si el chipset admite la serie del procesador, y si hace falta BIOS nueva o beta;
  - la memoria: en LGA 1700 la placa es DDR4 o DDR5, y se puede indicar cuál;
  - y avisa si el chipset no permite overclocking del procesador. Es un aviso: no impide montarlo.
- Resultado: `ok`, `warn` o `fail`, con cada comprobación. En las páginas, `window.MBCompat`.

**Herramientas** (`pages/mb-tools.html`)
- **Compatibilidad CPU ↔ placa:** veredicto y cada comprobación explicada. La memoria de la placa
  solo se pregunta cuando la plataforma admite dos tipos (LGA 1700).
- **¿Qué CPU admite mi placa?:** series que admite el chipset y CPU del catálogo sin actualizar la
  BIOS, con BIOS nueva y con BIOS beta. La ficha de cada chipset enlaza aquí
  (`mb-tools.html?chipset=…#upgrade`).

**Recomendador «¿Qué placa elegir?»** (en el resumen)
- Pregunta el procesador (con el selector con autocompletado), el uso (jugar, overclocking, crear u
  ofimática) y el formato (ATX, Micro-ATX o Mini-ITX).
- Propone hasta 3 chipsets compatibles:
  - primero los que no piden actualizar la BIOS y los que tienen una placa de ejemplo en ese formato;
  - con overclocking, solo los que lo permiten;
  - los motivos salen de los datos (PCIe 5.0, líneas, USB4, SATA…);
  - la gama (A y H, entrada; B, media; X, Z, W, TRX y WRX, alta) sale del nombre que dan AMD e Intel.
- Muestra las medidas y ranuras que fija el formato elegido.

**Comparador** (`pages/mb-compare.html`)
- Hasta 4 chipsets. `?chipsets=` comparte la comparación y `?add=` añade uno a la lista guardada, que
  va aparte de las de GPU y CPU (`siliconhub-mb-compare`).
- Veredicto, gráfica por métrica y tabla con el mejor valor de cada fila.

**Historia**: 13 hitos (1981-2024) y 6 placas, chipsets y zócalos en el Salón de la Fama, con placas
dibujadas con CSS. Cada uno cita su fuente.

**Aprender** (`pages/mb-learn.html`, `data-model="mb"` en `js/learn-3d.js`)
- Placa ATX en 3D con 12 piezas: PCB, zócalo, VRM, disipadores, ranuras de memoria, PCIe, M.2,
  chipset, conectores ATX de 24 pines y EPS, panel trasero y SATA.
- Tres capas:
  - placa completa;
  - sin disipadores: suben y se desvanecen, y dejan ver el VRM, el M.2 y el chipset;
  - con componentes: procesador, dos módulos DDR5 y un SSD, que bajan a su sitio.
- Mismo visor que GPU y CPU: selección, encuadre, ajustes de rendimiento y lectura sin WebGL.
- Las cifras de ejemplo son de la ROG Crosshair X870E Hero, según su ficha de ASUS.

**XP**
- Sección nueva, como siempre.
- Ficha: 5, una vez por chipset.
- Comparación: 10, una vez por combinación.
- Cada capa 3D: 20, una vez.
- Cada herramienta: 20 al día.
- Recomendador: 30 al día, aparte del de GPU y del de CPU.
- Todo con claves «de una sola vez» propias: no cambia el formato guardado ni hace falta migración, y
  las listas de los logros de GPU siguen contando lo mismo.

**Otros cambios**
- **`js/data-cpu.js`:** los Core i9, i7 e i5 de 13.ª y 14.ª generación K admiten también DDR4-3200.
  - Fuentes: las fichas de Intel del 14900K, 14700K y 14600K («Up to DDR4 3200 MT/s») y Wikipedia
    («All models support up to DDR4-3200 or DDR5-4800»).
  - Hasta ahora solo constaba DDR5-5600: la herramienta de compatibilidad habría dicho que no valían en
    una placa DDR4.
- **Ficha y comparador de CPU:** el texto secundario de un dato (`.modal-item-sub`, `.cell-sub`) no
  tenía estilo y salía pegado al valor («16 / 328 P + 8 E»). Ahora va en su propia línea. Lo comparten
  las placas.
- **Aviso de XP del recomendador** en inglés, alemán y ruso: ya no dice «GPU», porque también lo usan
  los de CPU y placas.
- **Textos:**
  - pie: ASUS en el aviso de marcas;
  - `CREDITOS.md`: fuentes de CPU y de placas y las marcas nuevas;
  - `README.md`.
- **Service worker:** `VERSION` `v7`, con las 7 páginas y los 2 scripts nuevos. **Sitemap:** 25 URL.
- **Fichas de placa:** las etiquetas largas (en alemán, «Speichersteckplätze») se parten con guion en
  las dos columnas del móvil en vez de salirse de su caja.

**Cómo se ha comprobado**
- **`npm test`: 276 de 277 en unos 51 s** (el criterio es menos de 60 s).
  - La que falla es `site.test.js`, porque los 9 archivos nuevos (`js/data-mb.js`, `js/mb.js` y las 7
    páginas `pages/mb*.html`) no están añadidos a git. Pasa al hacer `git add`.
- **Pruebas nuevas:**
  - `tests/mb-data.test.js` (13): datos de placas (campos, sin duplicados de chipsets ni de placas,
    fuentes conocidas, zócalos de `CPU_PLATFORMS` de la misma marca y segmento, series enlazadas con
    arquitecturas del catálogo de CPU, cada CPU de escritorio y workstation con algún chipset que la
    admita, valores válidos, placas de ejemplo con su ficha https y la memoria de su plataforma,
    formatos, cronología y Salón de la Fama en 6 idiomas).
  - Compatibilidad: 25 combinaciones de las tablas de AMD e Intel. Por ejemplo, Ryzen 5 1600 en B550
    (no), Ryzen 5 5600X en B350 (BIOS beta), i9-14900K en Z690 (BIOS), Threadripper 7980X en WRX90 (no),
    Xeon Platinum en W790 (no). También la memoria DDR4/DDR5 en LGA 1700, el aviso de overclocking del
    A620 y la corrección de memoria de los Raptor Lake K, con su fuente.
  - `tests/mb-pages.test.js` (11): portada y barra, catálogo con filtros desde la URL y búsqueda, ficha
    (`?chipset=`) con series, placas, enlaces a CPU y fuentes, comparador (lista aparte y datos
    guardados hostiles), historia, las dos herramientas, recomendador (todas las CPU de escritorio y
    workstation × 4 usos × 3 formatos: siempre compatible, como mucho 3 y overclocking cuando se pide;
    y el recorrido con el foco), Aprender sin WebGL y XP sin tocar lo de GPU y CPU.
  - `tests/search.test.js` (5): registro en 5 tipos de página sin cargar dos veces ningún archivo, grupos
    y tipo desde una página de GPU, ir a la ficha correcta (en la página, con Enter, y las URL de
    segmento), teclado y lector de pantalla en ruso, y 300 búsquedas variadas en menos de 1,5 s.
  - Barra: la de una sección de placas, los archivos de datos del botón Buscar y la barra al recargar
    a media página en dos páginas de placas.
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; tema claro y oscuro; español y
  alemán):
  - Portada y las 25 páginas: 732 comprobaciones.
  - En las de placas, también la ficha abierta, el comparador con 4 chipsets, las dos herramientas, el
    recomendador completo y el buscador con «b650».
  - Por cada una: errores de consola, scroll horizontal, que haya un solo h1 y textos que se salgan de
    su caja (tarjetas, botones, fichas, chips, paneles).
  - Resultado: sin errores de consola, sin scroll horizontal y un h1 en todas.
  - Hubo 2 avisos, ya corregidos y vueltos a revisar (336 comprobaciones de placas sin avisos en los 3
    motores, y 56 más en ruso):
    - la etiqueta alemana de la ficha en WebKit móvil;
    - el recomendador en WebKit, que solo fallaba porque Playwright saltaba de golpe hasta él (calcula
      la posición con el alto provisional de las secciones, `content-visibility`). Bajando con la rueda,
      como una persona, funciona en las tres páginas con recomendador. WebKit conserva el alto real de
      las secciones al salir de la pantalla, así que no hay saltos al leer.
  - Ruso: las 8 páginas de placas en los 3 motores, sin avisos.
  - Firefox móvil sigue dando en Gaming el aviso de la precarga AVIF, el de siempre.
- **Revisión a ojo de las capturas:**
  - el modelo 3D en Chrome y Firefox, en las tres capas;
  - la ficha (el texto secundario ya en su línea);
  - el veredicto y las comprobaciones de las herramientas;
  - el recomendador en móvil y el buscador agrupado.

**Riesgos**
- Las tablas de Wikipedia tienen celdas combinadas y se leyeron a mano. Lo que coincide con la tabla
  oficial de AMD se tomó de AMD.
- La configuración de la ranura x16 del B650E («1×16 / 2×8») es ambigua en la fuente (sus columnas no
  suman bien).
- La compatibilidad final la decide la BIOS de cada placa; la herramienta lo dice en cada resultado.
- Los formatos que se muestran de cada chipset son los de sus placas de ejemplo de ASUS, no de todos
  los fabricantes.

**Pendiente**
- Las notas detalladas de las Fases 0 y 1 se añadieron en la Fase 3 (sección «Fase 0 — Estructura y menú y Fase 1 — CPU», antes de esta).
- Las placas de ejemplo solo son de ASUS: ver «Pendientes del plan».

---

# Fase 3 — Memoria RAM ✅ (29/11/2026; commit `bf36081`)

**Páginas** (prefijo `ram-`, como `cpu-` y `mb-`):
- `pages/ram.html`: resumen con cifras, categorías, generaciones de SDRAM a DDR5, formatos de módulo,
  qué son JEDEC, XMP y EXPO, y el recomendador «¿Qué RAM elegir?».
- `pages/ram-ddr5.html` y `pages/ram-ddr4.html` (DDR4 y la DDR3): catálogos de kits.
- `pages/ram-compare.html`, `pages/ram-history.html`, `pages/ram-learn.html` y `pages/ram-tools.html`.
- La tarjeta de RAM de la portada y del selector de la barra ya enlaza. En el pie, «Memoria RAM»,
  «Comparar memoria RAM» e «Historia de la memoria RAM».
- La RAM aparece en la búsqueda global (Ctrl+K) solo con su buscador al final de `js/data-ram.js` y su
  `data` en `COMPONENTS`: no se tocó `js/features.js` para buscar.

**Catálogo** (`js/data-ram.js`): 37 kits, cada uno con la ficha técnica de su fabricante enlazada.

| Tipo | Formato | Kits |
|---|---|---|
| DDR5 | DIMM | 20 |
| DDR5 | CUDIMM | 3 |
| DDR5 | SO-DIMM | 3 |
| DDR4 | DIMM | 9 |
| DDR3 | DIMM | 2 |

- Marcas: Corsair (14), G.Skill (17) y Crucial (6).
- Por kit:
  - referencia del fabricante y nombre;
  - tipo, formato y módulos;
  - velocidad, latencia CAS y tiempos completos (23 kits: Corsair solo publica el CL);
  - tensión;
  - perfiles (XMP con su versión y EXPO);
  - arranque por defecto sin perfiles (SPD de JEDEC), iluminación y, en Crucial, la densidad del chip.
- **Calculado, no copiado:**
  - latencia real (CL × 2000 / MT/s, de 8,89 a 17,14 ns);
  - ancho de banda con dos canales;
  - capacidad del kit.
- **Generaciones** (`RAM_TYPES`), de SDR SDRAM a DDR5: año, velocidades estándar, tensión, contactos
  del DIMM y del SO-DIMM, prebúsqueda, ancho de banda por módulo y latencias estándar.
  - DDR3 y DDR4: la tabla de JEDEC que recoge Wikipedia.
  - DDR5: Wikipedia no tiene esa tabla. Se usa el arranque por defecto (JEDEC) que publica el fabricante
    de tres kits del catálogo: 4800 CL40, 5600 CL46 y 6400 CL52.
- **Formatos** (`RAM_FORMATS`): DIMM, SO-DIMM, CUDIMM y CAMM2, con sus medidas y contactos (Wikipedia).
  - CAMM2 no tiene kits: no se encontró ninguno con ficha legible.
- **Velocidad oficial de cada procesador según los módulos** (`RAM_CPU_SPEEDS` y `RAM_ARCH_SPEEDS`), para
  las herramientas, el recomendador y «Monta tu PC»:
  - **AMD:** la ficha de amd.com de 21 Ryzen, leída modelo a modelo. Da la velocidad con 2x1R, 2x2R,
    4x1R y 4x2R y la memoria máxima (los 5000 salvo el 5800X3D solo dicen «Up to 3200 MT/s»).
  - **Intel:**
    - Arrow Lake: tabla de Wikipedia, también con CUDIMM (6400 MT/s con 2 módulos).
    - Raptor Lake y Alder Lake: solo la memoria máxima (256 GB tras actualizar la BIOS, 128 GB de serie).
      La velocidad con 4 módulos no consta y se muestra «—».
  - Una prueba comprueba que la velocidad con 2 módulos de AMD coincide con la de `js/data-cpu.js`.
- **Requisitos de memoria de cada uso** (`RAM_USES`), mínimo y recomendado, de las páginas oficiales:
  - ofimática: Windows 11;
  - juegos: Cyberpunk 2077, Baldur’s Gate 3 y Microsoft Flight Simulator 2024, en Steam;
  - programar: Visual Studio 2022;
  - 3D y juegos: Unreal Engine 5;
  - IA en local: LM Studio.
- Sin precios: los fabricantes no publican el de lanzamiento de sus kits.

**Fuentes y cómo se verificaron** (descargando la página, sin ejecutar su JavaScript):
- **Corsair:**
  - URL de cada kit en su sitemap de productos;
  - datos de la tabla «Tech Specs» de su ficha: velocidad, CL, tensión, perfil, arranque SPD, formato,
    contactos, PMIC e iluminación.
- **G.Skill:**
  - listado de cada serie con la llamada que usa su propia web (`ajax.php`);
  - datos de la página «Specification» de cada kit: velocidad, tiempos y tensión probados, perfil y
    arranque SPD;
  - la iluminación, de la descripción del producto.
- **Crucial:**
  - datos de la ficha que lleva su página en un JSON: tiempos, arranque JEDEC, perfiles XMP y EXPO y
    densidad del chip;
  - la ficha del CP2K16G64C32U5B da como «Default (JEDEC)» los mismos tiempos que su perfil XMP, lo que
    no es coherente: su arranque se deja a null.
- **Kingston:** su web devuelve 403 a las descargas automáticas. Se apuntó y se siguió con las otras tres
  marcas, sin intentar saltarse el bloqueo.
- **AMD:** fichas de cada Ryzen en amd.com.
- **Wikipedia** (wikitexto): SDRAM, DDR a DDR5, DIMM, CAMM, Serial presence detect (XMP y EXPO), CAS
  latency, RDRAM, Multi-channel memory, Arrow Lake, Raptor Lake y Alder Lake.
- **Requisitos de programas:** Microsoft, Epic Games, LM Studio y las tiendas de Steam (las filas de
  Windows). Adobe y blender.org bloquean la descarga y DaVinci Resolve no los da en el HTML: se dejaron
  fuera.

**Compatibilidad de la memoria** (`ramCheckCompat` en `js/data-ram.js`; funciones puras, sin DOM)
- Comprueba con el procesador (y, si se da, con la placa):
  - **tipo:** el del procesador y el de la placa; en LGA 1700 se puede indicar si es DDR4 o DDR5;
  - **formato:** SO-DIMM no cabe en sobremesa; CUDIMM es oficial en Arrow Lake y es aviso en AMD (modo
    bypass) y en el resto de Intel;
  - **velocidad:** frente a la oficial con esos módulos. Por encima es overclocking (información); si el
    chipset no permite overclocking de memoria, aviso;
  - **perfil:** EXPO o XMP según la plataforma;
  - **ranuras:** las de la placa;
  - **capacidad:** el máximo del procesador.
- También `ramOfficialSpeed`, `ramMaxMemory`, `ramNeed`, `ramLatencyNs` y `ramBandwidth`.
- En las páginas, `window.RAMCompat.check(kit, cpu, { chipset, modules, boardMemory })`, `official()` y
  `need()`, pensadas para «Monta tu PC».

**Herramientas** (`pages/ram-tools.html`)
- **¿Cuánta RAM necesito?:** usos marcables. Da el mínimo y el recomendado de sus programas, con fuente,
  y el kit más pequeño del catálogo (DDR5 o DDR4) que llega, con ejemplos.
- **Velocidad para mi CPU y placa:**
  - procesador, chipset y kit opcionales, 2 o 4 módulos (y la memoria de la placa en LGA 1700);
  - muestra la velocidad oficial con 2 y 4 módulos, la memoria máxima, si el chipset permite
    overclocking de memoria y el perfil que conviene;
  - comprueba el kit punto por punto;
  - lista los kits del catálogo que encajan, diciendo si van a la velocidad oficial o con su perfil.
  - La ficha de cada kit enlaza aquí (`?kit=…#speed`).
- **Latencia real:** tres memorias (velocidad y CL) en nanosegundos y GB/s, con las latencias estándar
  de JEDEC como atajos.

**Recomendador «¿Qué RAM elegir?»**
- Pregunta el procesador (de sobremesa), el uso y si se quiere iluminación RGB.
- Propone hasta 3 kits que pasan la comprobación sin avisos, con al menos la capacidad que recomiendan
  los programas de ese uso. Orden:
  1. la capacidad justa;
  2. en ofimática, los que van a su velocidad sin perfiles;
  3. el perfil de la plataforma (EXPO en AMD, XMP en Intel);
  4. la menor latencia real.
- Los motivos salen de los datos.
- Con un procesador LGA 1700 recuerda que la memoria depende de la placa.

**Comparador** (`pages/ram-compare.html`): hasta 4 kits.
- `?kits=` comparte la comparación y `?add=` añade uno a la lista guardada, aparte
  (`siliconhub-ram-compare`).
- Veredicto (menor latencia, más ancho de banda, más capacidad y menos tensión), gráfica por métrica y
  tabla con el mejor valor de cada fila.

**Historia**: 12 hitos (de la SDRAM de 1993 a EXPO Ultra Low Latency de 2026) y 6 memorias en el Salón de
la Fama, con un módulo dibujado con CSS. Cada uno cita su fuente.

**Aprender** (`pages/ram-learn.html`, `data-model="ram"` en `js/learn-3d.js`)
- Un DIMM DDR5 de 16 GB de pie en su ranura, sobre un trozo de placa base, con 8 piezas:
  - placa del módulo con su muesca;
  - 8 chips;
  - PMIC con sus bobinas;
  - SPD;
  - disipador con barra de luz;
  - muesca;
  - 288 contactos;
  - ranura con pestillos.
- Tres capas:
  - módulo completo;
  - sin disipador: sube y se desvanece;
  - fuera de la ranura: el módulo sube y los pestillos se abren.
- Mismo visor que GPU, CPU y placa: selección, encuadre, ajustes de rendimiento y lectura sin WebGL.
- Las cifras de ejemplo son del kit Crucial Pro DDR5-6000 y del estándar DDR5 de JEDEC.

**XP**
- Sección nueva, como siempre.
- Ficha: 5, una vez por kit.
- Comparación: 10, una vez por combinación.
- Cada capa 3D: 20, una vez.
- Cada herramienta: 20 al día.
- Recomendador: 30 al día, aparte de los demás.
- Todo con claves «de una sola vez» propias: no cambia el formato guardado ni hace falta migración.

**Otros cambios**
- **Unidades traducidas:**
  - Go en francés; ГБ, ГБ/с y нс en ruso;
  - números con el separador decimal del idioma (133,35 / 133.35 mm).
- **Fuentes en su idioma original:** los títulos de las fuentes van en inglés, como la página citada, y se
  marcan con `lang="en"`. La prueba de «nada en español en ruso» ya no cuenta ese texto, que no es un
  resto sin traducir.
- **Marcas:** Corsair, G.Skill y Crucial en las etiquetas (con contraste AA en los dos temas) y en el
  aviso del pie, en 6 idiomas.
- **Textos:** `CREDITOS.md` (fuentes y marcas) y `README.md`.
- **Service worker:** `VERSION` `v8`, con las 7 páginas y los 2 scripts nuevos. **Sitemap:** 32 URL.

**Cómo se ha comprobado**
- **`npm test`: 320 de 321 en unos 50 s** (el criterio es menos de 60 s).
  - La que falla es `site.test.js`, porque los 9 archivos nuevos de la web (`js/data-ram.js`,
    `js/ram.js` y las 7 páginas `pages/ram*.html`) no están añadidos a git. Pasa al hacer `git add`.
  - Con las 7 páginas nuevas, la batería pasó a 80 s. La causa era `tests/pages.test.js`, que cargaba
    cada página hasta tres veces en el mismo idioma para pruebas distintas.
  - Ahora la carga una vez por idioma y sus pruebas comparten lo que miran: las mismas 72 pruebas y
    comprobaciones, con 198 cargas en vez de 363.
- **Pruebas nuevas:**
  - `tests/ram-data.test.js` (10):
    - datos de los kits: campos, sin duplicados de referencia, nombre ni ficha, y ficha en la web de su
      marca;
    - fuentes conocidas, también en generaciones, formatos, cronología, Salón de la Fama, requisitos de
      uso y velocidades por procesador;
    - valores posibles por generación (velocidad mínima, tensión, tiempos que empiezan por el CL, EXPO y
      CUDIMM solo en DDR5, arranque JEDEC);
    - latencias estándar de DDR5 coherentes con los kits citados;
    - velocidades oficiales que coinciden con `js/data-cpu.js`;
    - 13 casos de compatibilidad: DDR4 en AM5, LGA 1700 con placa DDR4 o DDR5, SO-DIMM, CUDIMM en
      Arrow Lake y en AMD, overclocking con y sin permiso del chipset, solo XMP en AMD, ranuras, memoria
      máxima y DDR3;
    - capacidad por uso.
  - `tests/ram-pages.test.js` (12):
    - portada y barra, resumen, catálogo (orden por latencia, filtros desde la URL, búsqueda, CUDIMM y
      DDR3) y ficha (`?kit=`);
    - comparador (lista aparte y datos guardados hostiles) e historia;
    - las tres herramientas;
    - recomendador: todas las CPU de sobremesa × 5 usos × 3 opciones de iluminación (siempre encaja,
      nunca SO-DIMM, con la capacidad del uso, como mucho 3 y con su iluminación) y el recorrido con el
      foco;
    - Aprender sin WebGL;
    - XP sin tocar lo de GPU, CPU y placas.
  - **Búsqueda global:** RAM en el registro de 6 páginas, grupo y tipo con «6000 cl28», búsqueda por
    referencia, enlaces a `ram-ddr5`/`ram-ddr4` con `?kit=`, abrir el kit en una página de RAM y
    búsquedas de RAM en la prueba de rapidez.
  - **Barra:** la de una sección de RAM y los archivos de datos del botón Buscar, y la barra al recargar
    a media página en dos páginas de RAM.
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; tema claro y oscuro; español y
  alemán):
  - la portada y las 32 páginas (RAM, placas, CPU y GPU): 940 comprobaciones;
  - en las de RAM, también la ficha abierta, el comparador con 4 kits, las tres herramientas, el
    recomendador completo y el buscador con «ddr5 6000» (grupo «Memoria RAM» primero en todas);
  - por cada una: errores de consola, scroll horizontal, que haya un solo h1 y textos que se salgan de
    su caja.
  - Resultado: sin errores de consola ni scroll horizontal, y un h1 en todas. Solo queda el aviso de
    siempre de Firefox móvil en Gaming (la precarga AVIF).
- **Corregido durante la revisión y vuelto a revisar** (portada y páginas de RAM en los 3 motores, también
  en ruso con WebKit: 420 comprobaciones sin avisos):
  - la lista de programas de «¿Cuánta RAM?» se salía de su fila en móvil;
  - «b650» elegía el B650E;
  - la tabla de generaciones partía las cifras en móvil y no cabía en escritorio;
  - el módulo 3D levantado se cortaba por arriba.
- **Revisión a ojo de las capturas:**
  - el modelo 3D en las tres capas en Chrome, Firefox y WebKit;
  - la ficha en alemán y móvil;
  - el recomendador en móvil y tema claro;
  - la herramienta de velocidad;
  - la tabla de generaciones.

**Riesgos**
- **Corsair** solo publica el CL: sus kits no tienen los demás tiempos («—»), aunque la latencia real sí
  se calcula.
- **Velocidad con 4 módulos:** no consta en Intel (salvo Arrow Lake) ni en los Ryzen 5000 menos el
  5800X3D. La tabla de Arrow Lake tiene huecos (1 módulo por canal de dos caras): con 2 módulos se usa la
  velocidad oficial del procesador.
- **Latencias estándar de DDR5:** salen del arranque por defecto que publica el fabricante de tres kits, no
  del documento de JEDEC (de pago).
- **Capacidad recomendada:** es la del programa más exigente de cada uso (en juegos, 32 GB por Microsoft
  Flight Simulator 2024). La web dice qué programa la marca.
- **Fichas raras:**
  - el SO-DIMM de G.Skill dice tener XMP 3.0, pero su velocidad es la de su arranque;
  - el arranque del CP2K16G64C32U5B de Crucial no es coherente y queda a null.

**Pendiente**
- Kits de Kingston (web bloqueada) y de CAMM2 (sin ficha legible).
- Velocidad oficial con 4 módulos en Intel.
- Las placas de ejemplo de MSI, Gigabyte y ASRock: ver «Pendientes del plan».

---

# Fase 3b — Unificar las páginas de GPU ✅ (30/11/2026; commit `0f19830`)

Las páginas de GPU se hicieron antes que las de los demás componentes y no se parecían a ellas. Ahora tienen
el mismo diseño y la misma estructura que las de CPU, placas y RAM. Las URL, los identificadores de página del
progreso y los datos de `js/data.js` no cambian.

**Diferencias que había** (comparadas página a página antes de tocar nada; capturas en
`screenshots/fase-3b/antes/`, carpeta ignorada por git):
- `gpu.html` frente a `cpu.html`, `mb.html` y `ram.html`:
  - cabecera antigua `#hero` a pantalla completa: insignia, título en mayúsculas iniciales, foto generada con
    IA con 4 chips flotantes, indicador «Scroll» y cifras que subían desde 0 (`hero-stats`); los demás usan
    `page-hero` con miga de pan, cifras fijas (`page-stats`) y un dibujo hecho con CSS;
  - fondo animado de circuitos (`particles-canvas`), que las páginas de CPU, placas y RAM no llevan;
  - categorías como `div` con `data-href` y clic por JavaScript (no se llegaba con Tab);
  - sin sección de generaciones o formatos;
  - recomendador con ids sin prefijo, textos en mayúsculas iniciales y su propio script (`quiz.js`);
  - sin `data-gpu-page` en `<body>`.
- `gaming.html` frente a `cpu-desktop.html`: miga sin «Tarjetas gráficas», foto con su precarga AVIF, acento
  verde y tarjetas con chip de gama de color y contactos dorados de adorno.
- `workstation.html` y `server.html` frente a `cpu-workstation.html` y `cpu-server.html`: estructura antigua
  entera (`<div style="height: 100px">`, sin miga, cifras ni dibujo; filtros sin plegar, sin año, sin
  «Restablecer», sin contador ni URL compartible) y, en servidor, otra tarjeta (`server-card`).
- `compare.html`: miga, acento y título distintos; el «rey del valor» con botones propios sin `type`.
- `history.html`: `style="padding-top: 140px"` en línea, sin miga ni `aria-labelledby`, entradilla de cinco
  líneas y Salón de la Fama con fotos generadas con IA.
- `learn.html`: sin `data-model` ni atributo de página. `tools.html`: miga y acento.

**Qué cambia para quien visita la web**
- **Resumen** (`pages/gpu.html`): cabecera como la de CPU («Tarjetas gráficas del gaming a la IA»), dos
  botones, cuatro cifras fijas (modelos, VRAM máxima, arquitecturas y revisión de datos) y una tarjeta gráfica
  dibujada con CSS. Categorías como enlaces.
- **Tipos de memoria** (sección nueva del resumen, el equivalente de las generaciones de RAM): de GDDR5 a
  HBM4, con cuántos modelos del catálogo llevan cada una, la primera del catálogo, la de más ancho de banda y
  la de más capacidad. Todo calculado con `js/data.js`; cada modelo abre su ficha. La memoria unificada de
  Apple no cuenta. Enlaces a Wikipedia (GDDR SDRAM y High Bandwidth Memory) para la explicación.
- **Gaming, workstation y servidor**: misma cabecera, cifras, filtros plegables con insignia, contador
  «Mostrando X de Y», «Restablecer», URL compartible y tarjeta que los catálogos de CPU.
  - Gaming conserva sus pestañas de escritorio y portátil y el índice gaming.
  - Workstation: filtros de VRAM por rangos y de año; cifras con el número de fabricantes y la de más VRAM
    dedicada.
  - Servidor: la tarjeta a pantalla completa pasa a ser la del catálogo, con la cifra de IA (BF16), la
    interconexión y las cargas de trabajo; se ordena por IA, VRAM, ancho de banda o año; filtros de VRAM, año y
    carga de trabajo.
  - La ficha lleva las etiquetas con el estilo de la de CPU.
- **Recomendador**: mismo recorrido, ids con prefijo y botones que el de CPU («Empezar», «Te recomendamos»,
  «Volver a empezar»); textos sin mayúsculas iniciales y presupuestos en dólares en los 6 idiomas (en francés,
  alemán, italiano y ruso salían en euros o rublos, aunque los precios son en dólares).
- **Comparador**: miga, acento y título como el de CPU («Comparador de tarjetas gráficas»). El rey del valor
  usa el control segmentado del comparador (con flechas), su gráfica va en el mismo recuadro que «Cara a cara»
  y el ranking es una lista ordenada cuyos nombres abren la ficha. El nombre más largo ya no sale cortado en la
  gráfica.
- **Historia**: clases de `cpu-history.html`, miga, `aria-labelledby` y entradilla de una línea. El Salón de la
  Fama usa tarjetas gráficas dibujadas con CSS, como el de CPU, placas y RAM.
- **Sin imágenes generadas con IA**: se han borrado las seis ilustraciones (30 archivos AVIF, WebP y JPG); la
  web deja de descargarlas. `CREDITOS.md` explica lo que había.
- Las páginas de GPU ya no llevan el fondo animado de circuitos (como las de los demás componentes). Lo
  conservan la portada, Niveles y la 404.

**Cómo está hecho**
- **`js/gpu.js`** (nuevo, con el patrón de `js/cpu.js`): resumen, los tres catálogos (una sola función con la
  configuración de cada uno), la tarjeta, los filtros y el orden (antes en `app.js` y `gaming.js`) y el
  recomendador (antes `quiz.js`). Expone `window.GPUCatalog`, `window.GPUMemory` y `window.GPUQuiz` para las
  pruebas. `js/gaming.js` y `js/quiz.js` se han borrado.
- **Dibujo de GPU** (`.gpu-art` en `css/style.css`): carcasa con dos ventiladores, placa con el nombre, soporte
  y contactos PCIe, con la paleta del chip de CPU, la placa y el módulo de RAM.
- **Limpieza**: fuera de `app.js` la tarjeta de servidor, los contadores animados, el clic de las categorías
  con `data-href` y el pintado de workstation y servidor; fuera de `css/style.css` unas 930 líneas del diseño
  antiguo (cabecera `#hero`, chips flotantes, vitrina de servidores, foto de cabecera, notas de IA, botones del
  rey del valor, buscador antiguo de workstation y servidor, `gradient-text-green`…). Lo comprueba la prueba de
  CSS muerto.
- **Textos** (`js/i18n.js`, 6 idiomas): espacio de nombres `gpu` nuevo; textos de categorías, secciones,
  recomendador, rey del valor y etiquetas sin mayúsculas iniciales; fuera las claves que ya no usa nadie
  (cabecera antigua, notas de IA, `ui.use_case`…).
- **Corregido de paso**:
  - una GPU sin año verificado (RTX 6000 Ada, M5 Ultra) entraba en el filtro de año «≤2024»; ahora, como en
    los catálogos de CPU, no entra en ningún filtro de año;
  - contraste AA (medido en los dos temas): los enlaces a las fuentes de las notas (`.tool-note a`) salían con
    el azul del navegador, 2,1:1 en tema oscuro (ya pasaba en RAM), y las etiquetas de las categorías daban
    4,3:1 en tema claro (también en CPU, placas y RAM). Ahora 12,5:1 y 6,1:1.
- **Service worker**: `VERSION` `v9`, con `js/gpu.js` en lugar de `js/gaming.js` y `js/quiz.js`.

**Cómo se ha comprobado**
- **`npm test`: 330 de 331 en unos 57 s** (el criterio es menos de 60 s).
  - La que falla es `site.test.js`, porque `js/gpu.js` no está añadido a git. Pasa al hacer `git add`.
  - Antes de la fase: 321 pruebas (320 correctas y 1 omitida porque no había `news.json`).
- **Pruebas nuevas** (`tests/gpu-pages.test.js`, 9):
  - **estructura de cabecera**: el esqueleto (contenedor, acento, miga, etiqueta, partes del h1, entradilla,
    botones, cifras, dibujo, imágenes y número de h1) de cada página de GPU es igual al de su equivalente de
    CPU; contra las páginas del commit anterior falla;
  - nada del diseño antiguo en las páginas ni archivos borrados enlazados; categorías como enlaces;
  - resumen: cifras y tipos de memoria comprobados a mano con `js/data.js`;
  - recomendador: recorrido, textos y botón de CPU, presupuestos en dólares y siempre con precio verificado;
  - workstation y servidor: filtros desde la URL, orden, contador, insignia, restablecer, cifras, filtro de año
    sin las GPU sin año y ficha; gaming: pestañas, tarjeta y ficha con índice;
  - rey del valor con flechas; historia, herramientas y aprender; sin restos en español en otros idiomas.
- **Pruebas adaptadas**: `logic.test.js` (filtros y orden desde `gpu.js`, también los de servidor),
  `a11y.test.js` (ids del recomendador), `performance.test.js` (Salón de la Fama y cabeceras sin imágenes) y
  `resilience.test.js` (el fondo de circuitos, en portada y Niveles; cifras fijas del resumen).
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; tema claro y oscuro; español y alemán):
  - la portada, la 404 y las 33 páginas: 912 comprobaciones, con los estados abiertos de GPU (recomendador
    completo, ficha en los tres catálogos y el rey del valor con otra categoría);
  - por cada una: errores de consola, scroll horizontal, que haya un solo h1 y textos que se salgan de su caja;
  - resultado: sin errores de consola, sin scroll horizontal y un h1 en todas, y sin avisos. El de siempre de
    Firefox móvil en Gaming (la precarga AVIF) ya no sale: la foto y su precarga ya no existen;
  - lo único que salió era de antes y de CPU: en su Salón de la Fama, «Ryzen 7 5800X3D» (y en Firefox «Core
    i7-2600K») no cabía en el chip dibujado. Corregido (chip algo mayor) y vuelto a revisar: 96 comprobaciones
    de las cuatro historias en los 3 motores, sin avisos;
  - contraste medido en los dos temas en lo nuevo (tabla de memoria, cifras, etiquetas, tarjeta de servidor y
    ranking): todo AA tras los dos arreglos de arriba;
  - para revisar las noticias se generó `news.json` en local (`npm run news`; no se versiona).
- **Capturas de antes y después** de cada página de GPU junto a su equivalente de CPU, en escritorio y móvil:
  `screenshots/fase-3b/` (abrir `comparacion.html`). Las de «antes» se hicieron con una copia del último commit
  servida aparte, con el mismo script que las de «después».

**Riesgos**
- Las cifras de la tabla de memoria son las del catálogo, no las de cada estándar: «primera del catálogo» no es
  la fecha de estreno de la memoria (la web lo dice debajo).
- Quien tenga enlaces con filtros de workstation o servidor de antes no los pierde: esas páginas no guardaban
  el estado en la URL.

**Pendiente**
- Los campos `img` y `cssClass` de `js/data.js` ya no se usan (borrados en la Fase A).
- La bandeja de comparación sigue siendo solo de GPU: la de cada componente es de la Fase 8.

---

# Fase A — Repaso de la GPU y URL `/SiliconHUB/` ✅ (02/12/2026; commit `9722c36`)

## Repaso de la GPU

Cada página de GPU se ha comparado con su equivalente de CPU con capturas completas (1440×900 y 390×844, tema
claro y oscuro), con los estados abiertos (ficha, recomendador, rey del valor, mapa, Salón de la Fama y noticias)
y con los estilos calculados de cada pieza. Los estilos calculados salían iguales salvo el color de marca, y no
hay más estilos en línea que los que también usa CPU (el ancho de las barras y el lienzo de las gráficas).

**Diferencias que quedaban y cómo se han corregido**
1. **Cifras sin el formato del idioma** («575W», «716.8 GB/s», «104.8») en tarjeta, ficha, comparador,
   herramientas, favoritos y buscador: ahora «575 W», «716,8 GB/s» y «104,8» en español, y el de cada idioma.
2. **Tarjeta**: iconos «i» en cada dato y en el precio (CPU no los lleva; siguen en la ficha, el comparador y el
   índice gaming) y la fecha del precio partida en dos líneas (esto último también en CPU).
3. **Pie de la tarjeta** a distinta altura dentro de una fila (también en CPU): ahora siempre abajo.
4. **Barra de rendimiento** con un segmento encendido en la GPU sin dato (M5 Ultra): ahora vacía.
5. **Ficha**: sin etiqueta de segmento, solo el año en la cabecera, el precio en medio, los datos pendientes sin
   explicación y «Fuentes» pegadas y sin estilo (esto último, en las fichas de todos los componentes). Ahora como
   la de CPU; y si las etiquetas no caben en móvil, pasan de línea en vez de quedar bajo el botón de cerrar.
6. **Comparador**: fila de año sin el mes, celda de DLSS vacía en las de servidor (ahora «—») y sangría del HTML.
7. **Recomendador** sin el motivo de cada propuesta: ahora dice por qué (p. ej. «De las más sencillas de tu
   presupuesto · Índice gaming 7,2»).
8. **Rey del valor** con colores propios, punto decimal en todos los idiomas y «pts» partido y sin traducir.
9. **Mapa de arquitecturas** con su propio verde, sombras, huecos y animación.
10. **Salón de la Fama**: «Graphics» partido en el dibujo; y en CPU «CPUs Legendarias», con mayúscula.
11. **`js/data.js`**: borrados los campos que no usaba nadie (`img` del Salón de la Fama y `cssClass` de los
    aceleradores de servidor).

Lo que solo tiene la GPU (noticias, rey del valor, mapa de arquitecturas e índice gaming) se queda.

**Cómo está hecho**: `window.gpuSpec` y `window.gpuSpecHtml` (`js/app.js`) dan la cifra con su unidad en el idioma
actual y sustituyen a `specText`; `window.GPU_CHART_COLORS` es la única paleta de las gráficas. Textos nuevos en los
6 idiomas: `quiz.why_*` y `value.points`.

## URL nueva

El repositorio se ha renombrado a `Frxnker/SiliconHUB` y la web está en <https://frxnker.github.io/SiliconHUB/>.
GitHub Pages distingue mayúsculas. El nombre visible sigue siendo «SiliconHub».
- `package.json` (`homepage` y `repository.url`) y `npm run shell`: canonical y Open Graph de las 33 páginas,
  `sitemap.xml`, `robots.txt`, la `<base>` de `404.html` y el enlace a los créditos.
- A mano: `sw.js` (`VERSION` `v10`), `scripts/serve.js` (mensaje; la ruta ya salía de `homepage`),
  `.vscode/launch.json` y el README (enlaces, pasos para clonar y para renombrar).
- Sin cambios, comprobado: `manifest.webmanifest` (`start_url` y `scope` relativos, sin `id`), `scripts/news.js`
  (sale de `homepage`), `.claude/launch.json`, `.vscode/tasks.json`, `CREDITOS.md` y `tests/helpers/env.js`.
- El nombre anterior solo queda en el historial de este archivo (`tests/seo.test.js` lo comprueba).

## Cómo se ha comprobado
- **`npm test`: 338 de 338** (antes 331) y `node scripts/shell.js --check` correcto.
- **Pruebas nuevas** (7): formato de las cifras en los idiomas, tarjeta y ficha, comparador, motivo del
  recomendador y `js/data.js` sin los campos borrados (`gpu-pages.test.js`); URL exacta sin el nombre anterior y
  servidor local bajo `/SiliconHUB/` con esa grafía (`seo.test.js`).
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; tema claro y oscuro; español y alemán): la
  portada, la 404 y el resto de páginas, 1.608 comprobaciones con los estados abiertos, sin avisos (consola,
  scroll horizontal, un h1 y textos dentro de su caja). Tras el último cambio de CSS se han repetido las 10
  páginas con ficha.
- **Bajo `/SiliconHUB/`** en los tres motores: todo carga, el service worker se registra con ámbito
  `/SiliconHUB/` y guarda 73 archivos en `siliconhub-v10`, y la 404 sale con estilo y enlaces correctos. Sin
  conexión, comprobado en Chrome. `/SiliconHub/` y `/siliconhub/` dan 404, como en GitHub Pages.
- **Contraste AA** medido en los dos temas en lo nuevo (fuentes de la ficha y mapa de arquitecturas).

## Riesgos
- Quien tenga la web instalada o guardada con la URL anterior no pasa sola a la nueva: es otra ruta, y la anterior
  ya no responde. El progreso se conserva (mismo origen `frxnker.github.io`, mismas claves).
- Web publicada, comprobada por HTTP tras subir el commit `9722c36`: 37 URL responden 200, `sw.js` es `v10`, la 404
  lleva la base `/SiliconHUB/` y `news.json` responde 200.

## Pendiente
- Lo que queda para la Fase 8 y el recomendador a 1080p: ver «Pendientes del plan».
- `npm audit` avisa de dos dependencias de desarrollo (`undici` y `source-map-js`, que llegan con jsdom). No van
  en la web; no se han tocado.

---

# Fase 4 — Almacenamiento ✅ (02/12/2026; commit `2b22efc`)

**Páginas** (prefijo `storage-`):
- `pages/storage.html`: resumen con cifras, categorías, interfaces de SATA a PCIe 5.0, formatos, qué son TLC/QLC,
  DRAM/HMB, TBW y CMR/SMR, y el recomendador «¿Qué almacenamiento elegir?».
- `pages/storage-nvme.html`, `storage-sata.html` y `storage-hdd.html`: catálogos.
- `pages/storage-compare.html`, `storage-history.html`, `storage-learn.html` y `storage-tools.html`.
- Tarjeta de la portada y selector de la barra activos; en el pie, «Almacenamiento», «Comparar almacenamiento» e
  «Historia del almacenamiento». En la búsqueda global, por nombre, marca, capacidad o referencia.

**Catálogo** (`js/data-storage.js`): 45 modelos con 229 capacidades, cada modelo con la ficha de su fabricante.

| Tipo | Modelos | Marcas |
|---|---|---|
| SSD NVMe PCIe 5.0 | 6 | Samsung, WD, Corsair, Seagate |
| SSD NVMe PCIe 4.0 | 13 | Samsung, WD, Corsair, Seagate |
| SSD NVMe PCIe 3.0 | 3 | Samsung, WD |
| SSD SATA (2,5″ y M.2) | 8 | Samsung, WD, Transcend |
| Discos duros de 3,5″ (PC, NAS, videovigilancia y servidor) | 13 | WD, Seagate, Toshiba |
| Discos duros de 2,5″ | 2 | Seagate, Toshiba |

- Las cifras que cambian con la capacidad (lectura, escritura, IOPS, TBW, DRAM, rpm, caché, grabación y
  referencia) van por capacidad. Si la ficha solo da las «hasta» del modelo, se quedan en el modelo y no se reparten.
- **Calculado, no copiado:** velocidad útil de cada enlace (Wikipedia, con la codificación descontada) y lo que negocian
  una unidad y una ranura.
- **Interfaces** (`STORAGE_IFACES`), **formatos** (`STORAGE_FORMATS`), **espacio de los programas** (`STORAGE_USES`:
  Windows 11, Ubuntu, 13 juegos de Steam, Visual Studio 2026, Android Studio y Adobe) y **tasas de bits de vídeo**
  (`STORAGE_VIDEO`, las que recomienda YouTube).
- Fuentes (PDF de la ficha siempre que lo hay): Samsung, SanDisk y WD, Seagate, Toshiba, Corsair y Transcend. El
  990 PRO de 4 TB sale de la nota de prensa y el folleto de Samsung, porque su PDF de ficha es anterior.

**Compatibilidad con la placa** (funciones puras, para «Monta tu PC»)
- `storageBoardSupport(chipset)`: M.2 del procesador y del chipset, la versión más rápida, las ranuras de las placas
  de ejemplo y los puertos SATA, con `js/data-mb.js`.
- `storageCheckCompat(unidad, chipset)`: ranura, velocidad negociada (informa si la ranura la limita o si PCIe 5.0 es
  opcional), formato M.2, M.2 SATA (aviso: depende de la ranura), puerto SATA y bahía.
- `storageNeed`, `storageNegotiate`, `storageCopySeconds`. En las páginas, `window.StorageCompat`.

**Herramientas** (`pages/storage-tools.html`)
- **¿Cuánto espacio necesito?:** programas, horas de vídeo por calidad, otros archivos y margen libre. Da la
  capacidad que llega y unidades del catálogo.
- **¿Qué admite mi placa?:** chipset y unidad opcional (`?drive=…#board` desde la ficha).
- **Tiempo de copia:** tamaño, origen y destino (del catálogo o a mano), qué lo limita y la comparación con cada
  tipo de unidad.

**Recomendador:** uso, ranura (no se pregunta en archivo y NAS) y capacidad. Las velocidades y las IOPS se limitan a lo
que da la ranura y un SSD de una versión superior cuenta menos, así que en una ranura PCIe 4.0 propone antes uno
PCIe 4.0. En archivo, discos de 3,5″; en NAS, solo los de la línea NAS.

**Comparador:** hasta 4 unidades (`?drives=`, `?add=`, `&gb=`), lista aparte (`siliconhub-storage-compare`), con la mejor
cifra de cada una o a la misma capacidad.

**Historia:** 14 hitos (del RAMAC de 1956 a HAMR) y 6 unidades en el Salón de la Fama, dibujadas con CSS.

**Aprender** (`data-model="storage"` en `js/learn-3d.js`): un disco duro de 3,5″ y un SSD M.2 (ampliado) en la misma
escena, con 11 piezas y tres capas (cerrados, abiertos y desmontados). Cifras de ejemplo del Samsung 990 PRO de 2 TB
y del WD Red Plus de 12 TB, comprobadas contra el catálogo con una prueba.

**XP:** igual que en los demás (ficha 5, comparación 10, capa 20, herramienta 20 al día y recomendador 30 al día), con
claves «de una sola vez» propias. No cambia el formato guardado ni hace falta migración.

**Otros cambios**
- **Barra entre 1181 y 1440 px:** en español, francés, alemán y ruso se desbordaba, también en GPU y CPU (ya pasaba antes).
  Ahora los huecos y la pista de la búsqueda se ajustan; medido en los 6 idiomas (almacenamiento, GPU, CPU y RAM).
- **Gráfica del comparador de RAM en móvil:** los nombres se pisaban; ahora van en dos líneas, como en GPU y CPU.
- **Historia, tema claro:** el año de la cronología no llegaba a AA (3,73:1) en ninguna página; ahora sí.
- **Notas bajo las fichas y los formatos:** pegadas a las tarjetas; ahora con su separación (también en RAM).
- **Textos:** README y `CREDITOS.md`; marcas nuevas en el pie.
- **Service worker:** `VERSION` `v11`, con las 8 páginas y los 2 scripts nuevos. **Sitemap:** 40 URL.

**Cómo se ha comprobado**
- **`npm test`: 386 de 387 (47 s; antes 338).** Falla solo `site.test.js`, porque los 10 archivos nuevos de la web no están añadidos a git;
  pasa al hacer `git add`. `node scripts/shell.js --check`, correcto (41 páginas).
- **Pruebas nuevas:** `tests/storage-data.test.js` (11: campos, duplicados, fichas de cada fabricante, fuentes, valores
  posibles por interfaz, cifras sueltas, enlaces, todos los chipsets × todas las unidades, compatibilidad conocida,
  espacio y textos en 6 idiomas) y `tests/storage-pages.test.js` (13: portada, resumen, catálogos, ficha, comparador
  con datos hostiles, historia, las tres herramientas, recomendador con las 150 combinaciones, Aprender sin WebGL y
  XP). Actualizadas las que listan páginas y componentes.
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; tema claro y oscuro; español y alemán): todas las
  páginas, 2.016 comprobaciones con los estados abiertos (ficha, recomendador, herramientas y buscador).
- **Service worker** en los tres motores: `siliconhub-v11` con 83 archivos y, sin conexión en Chrome, se abre el resumen de
  almacenamiento.
- **Contraste AA** de los textos de las páginas nuevas en los dos temas, y el modelo 3D a ojo en los tres motores.

**Corregido durante la revisión:** recomendador que ponía primero SSD PCIe 5.0 en ranuras PCIe 4.0; etiquetas de la
gráfica pisadas en móvil; tabla de capacidades de la ficha cortada; títulos de los programas pegados a los botones.

**Riesgos**
- Las velocidades son las «hasta» del fabricante: el tiempo de copia es el mejor caso y la web lo dice.
- El espacio de los juegos y programas es el de sus requisitos oficiales el día de la revisión y crece con las
  actualizaciones.

**Pendiente:** Crucial, Kingston y los datos con «—»: ver «Pendientes del plan».

---

# Fase M — Mi PC ✅ (03/12/2026; en local, sin commit)

Una página aparte, antes de seguir con la Fase 5: el PC de casa, pieza a pieza, en 3D y con los datos de la web.

**Página** (`pages/my-pc.html`): destacada en la portada (tarjeta ancha, la primera) y en la barra de todas las páginas
(junto a «Niveles»), y en el buscador. Mismo diseño que las demás (`page-hero` con cifras y dibujo CSS, tarjetas,
6 idiomas, dos temas). Secciones: visor 3D, ficha resumen, compatibilidad, consumo, holguras, almacenamiento,
mejoras, el montaje paso a paso y de dónde salen los datos (con lo que no se ha podido comprobar).

**Piezas y fuentes** (todas comprobadas en la web del fabricante el 03/12/2026; lo que no, a `null` → «—»):

| Pieza | Dónde está | Fuente |
|---|---|---|
| Intel Core i5-14600KF | Catálogo de CPU (nueva) | Intel ARK y su artículo 000102331 (Vmin Shift) |
| MSI B760 GAMING PLUS WIFI DDR4 | Placa de ejemplo del chipset B760 (nueva) y `MYPC_BOARD` (plano, ranuras, cabezales) | Manual en inglés y ficha PDF de MSI |
| 4 × 8 GB Corsair Vengeance RGB PRO DDR4-3200 CL16 (2 kits CMW16GX4M2C3200C16) | Catálogo de RAM (nuevo) | Ficha de Corsair |
| GIGABYTE RTX 5070 WINDFORCE OC SFF 12G | Chip en el catálogo de GPU; la tarjeta en `MYPC_GPU` | NVIDIA (RTX 5070 y lista SFF-Ready, con las medidas); gigabyte.com da error 403 |
| KIOXIA EXCERIA PLUS G3 1 TB | Catálogo de almacenamiento (nuevo, marca nueva) | Web de KIOXIA Europa |
| Samsung 980 500 GB y Seagate BarraCuda ST1000DM010 | Catálogo de almacenamiento (ya estaban) | Ficha PDF de Samsung y de Seagate |
| MSI MAG CORELIQUID A13 240 (arriba, sacando aire) | `MYPC_COOLER` (hasta la Fase 5) | Fichas PDF de MSI |
| Corsair RM750 (CP-9020234-EU) | `MYPC_PSU` (hasta la Fase 5) | Web de Corsair y guía rápida de la serie RM |
| Corsair 4000D AIRFLOW | `MYPC_CASE` (hasta la Fase 6) | Web de Corsair, guía rápida y su artículo de las cajas 4000/5000/7000 |

**Datos** (`js/data-mypc.js`, solo datos y funciones puras): piezas (`MYPC_PARTS`, con el enlace a su catálogo), piezas del
visor y de quién es cada una, orden real de montaje (11 pasos: CPU, RAM y los dos M.2 en la placa fuera de la caja,
fuente, placa, AIO, disco duro, gráfica, cables y cristal) y las funciones `mypcStorage`, `mypcPower`, `mypcClearance`,
`mypcChecks` y `mypcUpgrades`. Fuente, refrigeración y caja llevan ya los campos de su futuro catálogo.

**Con los datos** (`js/mypc.js`):
- **Compatibilidad:** `mbCheckCompat` (CPU ↔ placa), `ramCheckCompat` (memoria con 4 módulos), `storageCheckCompat` (cada
  unidad) y las propias (memoria en la placa, ranuras M.2, SATA, ranura de la gráfica, zócalo del AIO, cables de la
  fuente, cabezales, consumo, holguras y flujo de aire). Resultado: compatible, con avisos.
- **Consumo:** 453 W como mínimo con las cifras publicadas (CPU 181 W de turbo máximo, GPU 250 W, unidades, bomba y
  ventiladores del AIO); placa, memoria y ventiladores de la caja no publican la suya y no se suman. Sobran 297 W
  (60 % de carga); NVIDIA pide 650 W para la RTX 5070.
- **Holguras:** gráfica 282 de 360 mm, fuente 160 de 180 mm (con la jaula de discos), radiador de 240 arriba (lo
  admite con cualquier memoria de Corsair), placa ATX en caja E-ATX y la gráfica de 50 mm tapa PCI_E2.
- **Almacenamiento:** 2,5 TB; KIOXIA (5000 MB/s) para sistema y juegos, Samsung 980 (3100 MB/s) para programas y
  proyectos, BarraCuda para copias y archivos.
- **Mejoras:** PCI_E3 (PCIe 4.0 ×4), PCI_E4 y PCI_E5 libres; 0 de 2 M.2 y 3 de 4 SATA libres; memoria hasta 128 GB
  (placa) cambiando los módulos; 297 W de margen; 2 ventiladores más delante.
- **Compartir:** en móvil, el menú del sistema; si no, copia el enlace. **XP:** 50 la primera vez que se desmonta
  entero (clave `mypc:disassembled`); no cambia el formato guardado.

**Visor 3D** (`js/mypc-3d.js`, modelo externo de `js/learn-3d.js`): torre procedimental a escala con las medidas de las
fichas y el plano del manual de la placa, sin logotipos. Clic en una pieza o lista con teclado (resalta y abre su ficha,
con enlace al catálogo), desmontar y montar animado en el orden real, paso a paso con Anterior/Siguiente y el texto de
cada paso, explosionada, sin cristal, sin frontal, caja transparente, cables, flujo de aire (flechas animadas) y RGB
(encendido, color de la web por defecto y 5 más). Cámaras: frontal, lateral, trasera, cenital y dentro. Rendimiento:
se dibuja solo cuando algo cambia, `InstancedMesh` en lo repetido, menos calidad en móvil y sin sombras en lo pequeño;
con «reducir movimiento», todo va de golpe; sin WebGL, aviso y la lista de piezas con sus fichas.
- `js/learn-3d.js`: los modelos externos reciben `connect` (vista, objetivos y volver a pintar) para que la página mande.
- `vendor/three/`: el paquete no traía `Quaternion`, `Matrix4`, `Euler`, `ConeGeometry`, `MeshBasicMaterial`, `DoubleSide` ni
  `RepeatWrapping` (el visor no arrancaba en un navegador real). Añadidos a `entry.js` y recompilado con los pasos del
  README (antes, se comprobó que esos pasos dan el archivo actual byte a byte): 480 bytes más.

**Otros cambios:** marcas MSI, GIGABYTE y KIOXIA en el pie (6 idiomas), README y `CREDITOS.md`; plurales de «años»
(`trPlural`) en los 6 idiomas; `VERSION` del service worker `v12` con la página y los 3 scripts nuevos; sitemap con 41 URL.

**Cómo se ha comprobado**
- **`npm test`: ver el informe de la sesión.** Falla solo `site.test.js` mientras los 4 archivos nuevos no estén en git.
- **Pruebas nuevas:** `tests/mypc-data.test.js` (9: fuentes, piezas y catálogo, visor y orden de montaje, almacenamiento,
  consumo, holguras, compatibilidad, mejoras y datos a `null`) y `tests/mypc-pages.test.js` (7: carga en es y de, sin
  WebGL, enlaces que abren la ficha en cada catálogo, controles con la API del modelo, «reducir movimiento», XP una
  sola vez sin tocar lo guardado y compartir, y el enlace en la barra). Actualizadas las de portada, progreso,
  almacenamiento e i18n.
- **Navegador real** (Chrome, Firefox y WebKit; 1440×900 y 390×844; claro y oscuro; español y alemán): errores de consola,
  desbordes y el visor entero (desmontar, montar, explosionada, paso a paso, caja, RGB, cámaras y pieza), con capturas.

**Para revisar o decidir**
- **Discrepancias con lo que se dio:** el i5-14600KF llega a 5,3 GHz (no 5,4) y la placa trae Wi-Fi 6E.
- **Avisos del propio PC:** BIOS con el microcódigo 0x12F o posterior (Vmin Shift); el B760 no deja subir el
  procesador K (sí la memoria); dos kits de 2 × 8 GB no son un kit probado de 4 (Corsair garantiza cada kit) y su lista de
  compatibilidad llega a la serie 600 de Intel; la gráfica PCIe 5.0 va a PCIe 4.0 ×16; la fuente no trae cable 12V-2x6;
  presión de aire negativa (entra 1 ventilador y salen 3).
- **Sin comprobar («—»):** reloj, conector y fuente recomendada de la gráfica (403 en gigabyte.com), DRAM del KIOXIA,
  rpm de los ventiladores y TDP del AIO, consumo de placa, memoria y ventiladores de la caja, y el color de la caja (se
  dibuja negra).
- **Supuestos del modelo 3D:** el KIOXIA en M2_1 y el Samsung en M2_2 (los dos van a PCIe 4.0 ×4 en cualquiera), el disco
  duro en la bandeja de abajo y en SATA5, y la posición exacta de algunas piezas en la caja (las guías de Corsair no dan cotas).

---

# Fase M (repaso) — Frontal con 3 SP120, radiador centrado y modelo con detalle ✅ (04/12/2026; en local, sin commit)

Repaso de «Mi PC» (commit `c8fa9c7`) antes de la Fase 5.

**Correcciones**
- **Radiador centrado a lo largo del techo:** antes iba de x = 128 a 405 mm; ahora va de 88 a 365, con el centro en
  226,5 mm, la mitad de los 453 mm de la caja. Lleva las medidas de MSI (277 × 119,6 × 27 mm) y sus dos ventiladores
  de 120 mm juntos debajo.
  - Holguras: 18 mm sobre la memoria, 7 mm sobre el disipador de arriba de los VRM, 60 mm hasta el ventilador trasero
    y 30 mm entre los racores y los SP120.
  - Tubos de 273 y 275 mm (MSI da 400 mm), separados de la memoria.
  - La ficha y las holguras lo dicen.
- **Frontal:** 3 × Corsair iCUE SP120 RGB ELITE (pack CO-9050109-WW) metiendo aire, en los tres huecos de 120 mm.
  - Datos de la ficha de Corsair (`MYPC_FANS`, fuente `corsairSp120`): 400–1500 rpm ± 10 %, 16,91–47,73 CFM,
    0,28–1,46 mm H₂O, 5–22,6 dBA, 0,30 A, 8 LED en el buje, rodamiento hidráulico, PWM y 2 años.
  - Sin publicar, a `null` («—»): voltaje, peso y tipo de conector.
- **Iluminación:** el pack trae un Lighting Node CORE (CL-8930009, `MYPC_LNC`), pieza nueva del visor y de la ficha.
  - Va pegado detrás de la bandeja, con alimentación SATA y en el USB 2.0 interno JUSB3.
  - Cada SP120 conecta su cable RGB a un puerto del LNC (del 1 al 3, en orden) y su cable PWM a un cabezal de
    ventilador de la placa: SYS_FAN1, SYS_FAN2 y SYS_FAN4.
- **Lo que queda libre en la placa** (`mypcHeaders`, con el manual de MSI):
  - Ventiladores: SYS_FAN3.
  - USB 2.0: JUSB4.
  - RGB: JRGB1 (12 V) y JARGB_V2_1 (5 V).
  - Ningún cabezal pasa de su corriente.
  - Los SYS_FAN vienen en modo DC: en la BIOS hay que ponerlos en PWM.
  - Comprobaciones nuevas en la página: cabezales y LNC.
- **Flujo de aire:** entran 3 ventiladores (143 CFM publicados) y salen 3: los dos del radiador y el AirGuide de serie
  detrás, que se queda. Antes la presión era negativa (entraba 1 y salían 3).
- **Consumo:** 464 W con lo publicado (+10,8 W de los SP120); sobran 286 W. No suman, porque no publican la suya, la
  placa, la memoria, el ventilador trasero y el LNC.
- **Montaje:** 12 pasos. Paso nuevo «Ventiladores del frontal»: los SP120 y el LNC se ponen con la caja vacía, antes
  que la placa. Cambian los textos de los pasos del AIO, los cables y el cristal.
- **RGB:** los SP120 forman parte del RGB con la memoria, los ventiladores del radiador y la tapa del bloque. Efectos fijo,
  respiración, arcoíris y ola. Con «reducir movimiento» la luz queda quieta.

**Modelo 3D** (`js/mypc-3d.js`, reescrito; sin logotipos, con las medidas de los fabricantes)
- **Caja:**
  - Techo con rejilla y filtro magnético, y E/S de arriba (encendido, reinicio, USB-C, USB-A y audio).
  - Trasera con sus huecos, rejilla, tapas de ranura y tornillos de mano.
  - Bandeja y barra de cables con pasacables de goma ranurados, cubierta de la fuente y jaula de discos.
  - Frontal de malla de triángulos con su filtro.
- **Placa:**
  - PCB con pistas, vías y serigrafía (nombres de conectores).
  - Disipadores de los VRM con aletas, zócalo LGA 1700 con su placa de carga y la palanca, y ranuras con pestillos
    (la ×16 blindada).
  - Todos los cabezales con sus pines, E/S trasera (USB, red, vídeo, audio y antenas Wi-Fi) y M.2 Shield Frozr.
- **CPU:** IHS con sus orejas.
- **Memoria:** disipador escalonado, PCB con chips y barra difusa con degradado.
- **Gráfica:**
  - Carcasa con tres ventiladores de aspas curvas (el del medio gira al revés), aletas, tubos de calor, placa trasera,
    toma de corriente y soporte de E/S (3 DP y 1 HDMI).
- **AIO:**
  - Radiador de aletas finas con racores.
  - Ventiladores con anillo ARGB.
  - Bloque con tapa de espejo y anillo de luz, soporte LGA 1700 y tubos trenzados.
- **SP120:** marco negro, aspas SP iluminadas desde el buje.
- **Fuente:** rejillas, enchufe e interruptor, y tomas modulares.
- **Unidades:** SSD con su etiqueta (KIOXIA azul, Samsung negra) y disco duro con su PCB y sus conectores SATA.
- **Cables:**
  - Cintas planas de 24 pines, EPS y PCIe por los pasacables.
  - SATA.
  - PWM y RGB de cada ventilador.
  - USB del LNC y del frontal.
- **Luz y aire:**
  - Los LED emiten luz: brillo propio, luces puntuales y halos que siguen a la pieza al moverla o desvanecerla.
  - Ventiladores a distintas velocidades.
  - Flujo de aire: entra por los 3 SP120 y sale por el radiador y por detrás.

**Rendimiento**
- **Geometría:**
  - Lo estático se une en una malla por capa, pieza y material.
  - Lo repetido va en `InstancedMesh`: aspas, aletas, pines, LED, tornillos y flechas.
  - Geometrías y materiales compartidos.
- **Equipos modestos** (pantalla táctil o ≤ 4 núcleos o ≤ 4 GB):
  - Menos segmentos y LED, sin detalles finos y una sola luz.
  - Por debajo de 40 fps se quitan los detalles finos (`degrade`), antes de tocar la sombra.
- **Shaders:**
  - Las luces se agrupan en 2 (cada luz alarga la compilación de todos los shaders: con 7 se doblaba).
  - Los LED comparten programa.
- **Compilación:** antes del primer dibujo, también lo que empieza oculto (flechas, capas apagadas).
  - En Firefox, que no compila en paralelo, se dibuja una malla por material y no todas.
- **`js/learn-3d.js`:** enganches `degrade` y `onSelect`, el segundo para el lateral fantasma al elegir el LNC.
- **`vendor/three/`:** `PointLight`, `AdditiveBlending`, `BufferGeometry`, `BufferAttribute`, `Float32BufferAttribute`,
  `CircleGeometry`, `SphereGeometry` y `LatheGeometry` añadidos a `entry.js`. Recompilado con los pasos del README.

| Medido (1440×900; mediana de 3 cargas en frío) | Antes | Después |
|---|---|---|
| Mallas (instanciadas) | 144 (13) | 123 (21) |
| Llamadas de dibujo por fotograma | 235 | 142 |
| Triángulos del modelo | 35 790 | 114 852 (73 694 en equipos modestos) |
| Primer fotograma 3D, Chrome | 1335 ms | 1372 ms |
| Primer fotograma 3D, Firefox | 1753 ms | 1881 ms |

**Otros:** i18n de todo lo nuevo en los 6 idiomas; `VERSION` del service worker `v13`.

**Cómo se ha comprobado**
- **`npm test`: 411 de 411 (52 s).** Pruebas nuevas en `tests/mypc-data.test.js`:
  - radiador centrado y sin choques;
  - tubos dentro de su largo y sin rozar la memoria;
  - 3 SP120 en el frontal;
  - datos de los SP120 con su fuente;
  - LNC y cabezales.
- `tests/mypc-pages.test.js`: 12 piezas, 464 W, 7 holguras, la ficha de los SP120 y los botones de efecto.
- **Navegador real:**
  - 24 combinaciones sin errores de consola: Chrome, Firefox y WebKit; 1440×900 y 390×844; claro y oscuro; español y
    alemán.
  - Visor probado: efectos, explosionada, sin frontal y elegir el LNC.
  - Capturas antes y después: montado, sin cristal, dentro, desmontado, explosionado, RGB y aire.
  - Primeros planos: placa, zócalo, memoria, E/S, techo, frontal, trasera, fuente, disco, cables y bloque.

**Riesgos y supuestos**
- El primer fotograma tarda algo más (+37 ms en Chrome y +128 ms en Firefox) con el triple de triángulos, porque ahora
  se compila también lo oculto. A cambio no hay tirones al abrir capas, y hay un 40 % menos de llamadas de dibujo por
  fotograma.
- Posición del LNC detrás de la bandeja, recorrido de los cables y cabezales elegidos: supuestos razonables. Las guías
  de Corsair no dan cotas.
- Los conectores de los cables de los SP120 no salen en la ficha: «—».
