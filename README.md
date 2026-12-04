# SiliconHub

[![Pruebas](https://github.com/Frxnker/SiliconHUB/actions/workflows/pruebas.yml/badge.svg)](https://github.com/Frxnker/SiliconHUB/actions/workflows/pruebas.yml)
![Versión](https://img.shields.io/badge/versión-2.0.0-19e6b4)
[![Licencia: MIT](https://img.shields.io/badge/licencia-MIT-blue)](LICENSE)

Guía del hardware de PC: tarjetas gráficas, procesadores, placas base, memoria RAM y almacenamiento,
cada uno con catálogo, comparador, historia, un visor 3D de sus piezas, calculadoras y recomendador.
Además, «Mi PC»: un PC real en 3D, pieza a pieza. Está en 6 idiomas, funciona sin conexión y no necesita
compilar nada. Fuentes, refrigeración y cajas llegarán por fases (plan en [`docs/PROGRESO.md`](docs/PROGRESO.md)).

**Web publicada:** <https://frxnker.github.io/SiliconHUB/>

![SiliconHub](assets/icons/og-image.png)

## Qué tiene

- **Portada con menú de componentes**: una tarjeta por componente; los que aún no están salen como
  «Próximamente», sin enlace. En la barra, un selector cambia de componente y muestra sus secciones.

### Tarjetas gráficas (GPU)

- **Resumen** (`pages/gpu.html`): cifras, categorías, tipos de memoria (de GDDR5 a HBM4, calculados con el
  catálogo) y recomendador «¿Qué GPU elegir?» (tres preguntas).
- Desde la Fase 3b, las páginas de GPU tienen el mismo diseño que las de CPU, placas y RAM: cabecera con
  cifras y dibujo hecho con CSS, catálogos con los mismos filtros y la misma tarjeta.
- **Catálogo**:
  - 147 GPUs de escritorio (2009-2025) y 24 de portátil en *Gaming*;
  - 10 profesionales en *Workstation*;
  - 9 aceleradores de IA en *Servidor*.
  - Filtros, ordenación y buscador; el estado se guarda en la URL para compartirlo.
  - Cada GPU tiene su ficha con las fuentes de sus datos.
- **Comparador** de hasta 4 GPUs: veredicto, gráfica por métrica, tabla con el mejor valor
  marcado y enlace para compartir (`?gpus=`).
- **Historia**: cronología, mapa de arquitecturas de NVIDIA y AMD y Salón de la Fama.
- **Aprender**: modelo 3D de una tarjeta gráfica con sus piezas explicadas. Si el equipo no tiene
  WebGL, las piezas se pueden leer igual.
- **Herramientas**: qué GPU mejora la tuya, qué fuente de alimentación necesitas y cuánta VRAM
  hace falta para jugar o para IA local.

### Procesadores (CPU)

- **Resumen** (`pages/cpu.html`) con el recomendador «¿Qué CPU elegir?».
- **Catálogo** de AMD e Intel con fuentes: 47 de escritorio (2011-2025), 16 de workstation y 13 de
  servidor. Filtros por fabricante, núcleos, zócalo, año y gráficos integrados; ficha con zócalo,
  memoria, consumo y procesadores del mismo zócalo (`?cpu=`).
- **Comparador** de hasta 4 CPUs (`?cpus=`), con su propia lista guardada.
- **Historia**: cronología del Intel 4004 a hoy y Salón de la Fama.
- **Aprender**: modelo 3D de una CPU en su zócalo (tapa, chiplets, chip de entrada y salida,
  sustrato, contactos y zócalo), en el mismo visor que la GPU.
- **Herramientas**: qué procesador mejora el tuyo, plataforma y memoria, y consumo y refrigeración.

### Placas base

- **Resumen** (`pages/mb.html`) con los formatos de placa (ATX, Micro-ATX, Mini-ITX y E-ATX) y el
  recomendador «¿Qué placa elegir?» (procesador, uso y tamaño).
- **Catálogo de chipsets** con fuentes: 27 de escritorio (AM5, AM4, LGA 1851 y LGA 1700) y 4 de
  workstation (TRX50, WRX90, W790 y TRX40). Ficha (`?chipset=`) con los procesadores que admite
  (enlazados al catálogo de CPU), memoria, líneas PCIe, USB, SATA, overclocking y placas de ejemplo
  comprobadas en la web de su fabricante.
- **Comparador** de hasta 4 chipsets (`?chipsets=`), con su propia lista guardada.
- **Historia**: cronología de la placa del IBM PC a AM5 y Salón de la Fama.
- **Aprender**: modelo 3D de una placa ATX (zócalo, VRM, disipadores, memoria, PCIe, M.2, chipset,
  conectores de alimentación y panel trasero), sin disipadores o con los componentes montados.
- **Herramientas**: compatibilidad procesador ↔ placa (zócalo, chipset, BIOS y memoria) y qué
  procesadores admite tu placa.

### Memoria RAM

- **Resumen** (`pages/ram.html`) con las generaciones de SDRAM a DDR5 (velocidades, tensión,
  contactos y latencias estándar de JEDEC), los formatos (DIMM, SO-DIMM, CUDIMM y CAMM2), qué son
  JEDEC, XMP y EXPO y el recomendador «¿Qué RAM elegir?» (procesador, uso e iluminación).
- **Catálogo de kits** con la ficha de su fabricante: DDR5 (`ram-ddr5.html`) y DDR4 con DDR3
  (`ram-ddr4.html`), de Corsair, G.Skill y Crucial. Ficha (`?kit=`) con capacidad, tiempos, latencia
  real en nanosegundos, ancho de banda, tensión, perfiles, arranque por defecto (JEDEC) y plataformas.
- **Comparador** de hasta 4 kits (`?kits=`), con su propia lista guardada.
- **Historia**: cronología de la SDRAM de 1993 a EXPO Ultra Low Latency y Salón de la Fama.
- **Aprender**: modelo 3D de un módulo DDR5 en su ranura (chips, PMIC, SPD, disipador, muesca y
  contactos), sin disipador o fuera de la ranura.
- **Herramientas**: cuánta RAM piden los programas de cada uso (según sus requisitos oficiales), la
  velocidad oficial de tu procesador con 2 o 4 módulos y si un kit encaja con tu procesador y tu placa,
  y la latencia real de cualquier memoria.

### Almacenamiento

- **Resumen** (`pages/storage.html`) con las interfaces (de SATA a PCIe 5.0), los formatos (M.2 2280, 2242 y
  2230, 2,5″ y 3,5″), qué son TLC, QLC, DRAM, HMB, TBW, CMR y SMR, y el recomendador «¿Qué almacenamiento
  elegir?» (uso, ranura y capacidad).
- **Catálogo** de 46 modelos con sus capacidades y la ficha de su fabricante: SSD NVMe (`storage-nvme.html`),
  SSD SATA (`storage-sata.html`) y discos duros (`storage-hdd.html`), de Samsung, WD, Seagate, Toshiba,
  Corsair, Transcend y KIOXIA. Ficha (`?drive=`) con lectura, escritura, IOPS, TBW, garantía, NAND y DRAM (en los
  discos duros: velocidad sostenida, rpm, caché, grabación y carga de trabajo) y la tabla por capacidad.
- **Comparador** de hasta 4 unidades (`?drives=`), a la capacidad que se elija, con su propia lista guardada.
- **Historia**: cronología del primer disco duro comercial (1956) a HAMR y Salón de la Fama.
- **Aprender**: modelo 3D de un SSD M.2 (disipador, controlador, NAND, DRAM y conector) y un disco duro
  (tapa, platos, cabezal, brazo, motor y placa), cerrados, abiertos o por piezas.
- **Herramientas**: cuánto espacio necesitas, qué M.2 y cuántos SATA admite tu placa (y si una unidad va a su
  velocidad) y cuánto tarda una copia.

### Mi PC

- **Un PC real** (`pages/my-pc.html`, destacado en la portada y en la barra): Intel Core i5-14600KF, MSI B760
  GAMING PLUS WIFI DDR4, 4 × 8 GB Corsair Vengeance RGB PRO DDR4-3200, GIGABYTE RTX 5070 WINDFORCE OC SFF,
  KIOXIA EXCERIA PLUS G3 1 TB, Samsung 980 500 GB, Seagate BarraCuda 1 TB, MSI MAG CORELIQUID A13 240 (centrado
  en el techo), Corsair RM750, Corsair 4000D AIRFLOW y 3 × Corsair iCUE SP120 RGB ELITE delante con su Lighting
  Node CORE. Cada pieza enlaza a su ficha del catálogo o a la web del fabricante.
- **Torre en 3D a escala real** (medidas de los fabricantes, sin logotipos): clic en una pieza o lista con
  teclado, desmontar y montar en el orden real, paso a paso con la explicación de cada paso, vista
  explosionada, sin cristal o sin frontal, caja transparente, cables, flujo de aire, RGB con color y efecto
  (fijo, respiración, arcoíris y ola) y cinco cámaras. Menos detalle en equipos modestos. Sin WebGL, la lista de
  piezas y sus fichas siguen funcionando.
- **Con los datos**: ficha resumen, compatibilidad (las comprobaciones de placa, memoria y almacenamiento de
  la web y las propias de este PC, también los cabezales de ventilador, USB y RGB libres), consumo estimado y margen de la fuente, holguras dentro de la caja,
  2,5 TB con el uso propuesto de cada unidad, mejoras posibles y botón de compartir.

### Para toda la web

- **Niveles**: experiencia, logros, retos diarios y colores de LED desbloqueables. El progreso se
  guarda en el navegador.
- **Buscador rápido** (Ctrl+K) de GPU, CPU, placas base, RAM y almacenamiento a la vez, con los resultados
  agrupados por componente; favoritas, recientes y bandeja de comparación.
- **Noticias** de TechPowerUp, Tom's Hardware, Wccftech y PC Gamer, con «Actualizado hace…». Las
  recoge cada 3 horas una GitHub Action y se sirven desde el propio sitio (`news.json`): el
  navegador no contacta con ningún servicio externo y, sin conexión, se ve la última copia guardada.
- **Idiomas**: español, inglés, francés, alemán, italiano y ruso, con plurales rusos correctos.
- **Aspecto**: tema claro y oscuro con estética de placa de circuito («Silicio / PCB»).
- **Sin conexión**: se puede instalar como app y, tras la primera visita, funciona sin red.

### Sobre los datos

- **Precios:** son el PVP de lanzamiento en EE. UU., en dólares y sin impuestos. Son orientativos:
  no es el precio actual ni hay conversión de moneda.
- **Índice gaming:** rendimiento a 1440p Ultra respecto a la RTX 5090 (= 100), según la jerarquía
  de Tom's Hardware.
- **Datos pendientes:** lo que no se ha podido verificar con una fuente aparece como «pendiente»,
  nunca inventado.
- **Revisión:** fecha y fuentes en `DATA_META` y `DATA_SOURCES` de `js/data.js` (GPU) y en
  `CPU_DATA_META` y `CPU_SOURCES` de `js/data-cpu.js` (CPU).
- **CPU:** sin índice de rendimiento (se comparan las especificaciones de la ficha) y sin precio
  actual de tienda: solo el de lanzamiento y, si el fabricante lo publica, uno de referencia posterior.
- **Placas base:** el catálogo es por chipset (`MB_DATA_META` y `MB_SOURCES` de `js/data-mb.js`). Lo
  que depende de cada placa (formato, ranuras, número de M.2) sale de placas de ejemplo con el
  enlace a su ficha técnica. Sin precios: el chipset no se vende suelto.
- **Memoria RAM:** cada kit enlaza a la ficha técnica de su fabricante (`RAM_DATA_META` y
  `RAM_SOURCES` de `js/data-ram.js`). La latencia real se calcula (CL × 2000 / MT/s). La velocidad
  oficial con 2 y 4 módulos sale de la ficha de AMD de cada Ryzen y, en Intel, de Wikipedia (solo
  Arrow Lake la da). Sin precios: los fabricantes no publican el de lanzamiento. Kingston no está
  porque su web bloquea la descarga automática de las fichas.
- **Almacenamiento:** cada modelo enlaza a su ficha (`STORAGE_DATA_META` y `STORAGE_SOURCES` de
  `js/data-storage.js`). Las velocidades son las «hasta» del fabricante; si solo las da para el modelo, no se
  reparten por capacidad. Sin precios. Crucial y Kingston no están porque sus webs bloquean la descarga.
- **Mi PC:** las piezas con catálogo se leen de él; la fuente, la refrigeración y la caja están en
  `js/data-mypc.js` (`MYPC_SOURCES`, con las fichas y manuales de Intel, MSI, Corsair, NVIDIA, KIOXIA, Samsung y
  Seagate) hasta que tengan su fase. Lo que no se ha podido comprobar (p. ej., el reloj y el conector de la
  gráfica: la web de GIGABYTE no dejó leer su ficha) sale como «—».

## Tecnología

- HTML, CSS y JavaScript sin frameworks ni compilación: lo que hay en el repositorio es lo que se
  publica.
- Nada se carga de otros dominios, tampoco las noticias:
  - noticias en `news.json`, del mismo origen (las genera `scripts/news.js`);
  - fuentes locales (Exo 2, IBM Plex Sans y JetBrains Mono);
  - Three.js 0.186 local para el visor 3D;
  - banderas e iconos propios.
- `sw.js` (service worker) y `manifest.webmanifest` para el uso sin conexión.
- Política de seguridad de contenido (CSP) en todas las páginas. Ver
  [`docs/SEGURIDAD.md`](docs/SEGURIDAD.md).
- Accesibilidad:
  - teclado completo;
  - enlace para saltar al contenido;
  - contraste AA en los dos temas;
  - respeta «reducir movimiento».

## Estructura

```text
├── index.html, 404.html        Portada (menú de componentes) y página de error
├── pages/                      gpu.html y las secciones de GPU (gaming.html, compare.html…, con sus
│                               URL de siempre), cpu*.html (procesadores), mb*.html (placas
│                               base), ram*.html (memoria), storage*.html
│                               (almacenamiento), my-pc.html (Mi PC) y levels.html
├── partials/                   Bloques comunes (cabecera, barra, pie, modal, noticias, metadatos)
├── css/style.css               Estilos (índice de secciones al principio)
├── js/                         i18n, datos, lógica común y un script por página
├── assets/                     Imágenes, fuentes, banderas e iconos
├── vendor/three/               Three.js (copia local)
├── sw.js, manifest.webmanifest Uso sin conexión e instalación
├── sitemap.xml, robots.txt     Buscadores
├── scripts/                    serve.js (servidor local), shell.js (bloques comunes),
│                               news.js (noticias) y site.js (lo que se publica)
├── tests/                      Pruebas automáticas
└── docs/                       Registro de progreso y auditoría de seguridad
```

## Cómo usarlo en local

Hace falta [Node.js](https://nodejs.org/) 22.13 o posterior, solo para el servidor local y las
pruebas; la web no lo necesita. GitHub Actions usa Node 24.

```bash
git clone https://github.com/Frxnker/SiliconHUB.git
cd SiliconHUB
npm install        # solo instala jsdom, que usan las pruebas
npm start          # http://localhost:8080/SiliconHUB/  (como GitHub Pages; también responde en la raíz)
npm run news       # opcional: descarga los feeds y genera news.json (no se guarda en git)
```

- Ábrela a través del servidor, no con doble clic en `index.html`: el service worker y las
  noticias necesitan `http://`.
- Sin `npm run news`, la sección de noticias muestra su aviso de error con el botón de reintentar.
- El servidor local distingue mayúsculas y minúsculas igual que GitHub Pages.

## Pruebas

```bash
npm test                   # alrededor de un minuto
npm run shell -- --check   # que las páginas coinciden con partials/ y sitemap.xml está al día
```

Las pruebas (jsdom con el test runner de Node) cubren:
- las páginas: sin errores y traducidas en los 6 idiomas;
- las traducciones (mismas claves, plurales);
- la coherencia de los datos;
- los filtros y precios;
- las reglas de niveles y logros;
- los flujos principales (comparar, favoritos, Ctrl+K, herramientas y retos);
- la accesibilidad (encabezados, teclado, etiquetas);
- los metadatos y el uso sin conexión;
- las noticias: el generador con feeds de ejemplo (válidos, rotos, con HTML hostil y sin fechas) y
  su sección en la web (estados, idiomas, copia sin conexión);
- lo que se publica (ni pruebas, ni scripts, ni documentación);
- que un efecto decorativo que falla (o una ventana de 0 px) no rompa la página;
- la seguridad (entradas hostiles, CSP);
- que no haya CSS muerto;
- las mayúsculas en las rutas.

GitHub Actions las ejecuta en cada push y pull request, y antes de cada publicación.

## Cómo cambiar cosas

- **Barra, pie, modal, cabecera o noticias:**
  - se editan en `partials/` y luego se ejecuta `npm run shell`, que los copia en todas las
    páginas;
  - una prueba falla si alguna página se queda desincronizada.
- **Textos:** en `js/i18n.js`, siempre en los 6 idiomas con las mismas claves.
  - El título y la descripción de cada página están en `meta.*`.
  - `npm run shell` los usa también para el HTML y los metadatos para compartir.
- **Datos:** GPUs en `js/data.js`, CPUs en `js/data-cpu.js`, chipsets de placa base en
  `js/data-mb.js`, kits de memoria en `js/data-ram.js`, unidades de almacenamiento en
  `js/data-storage.js` y el PC de «Mi PC» en `js/data-mypc.js`, cada uno con su fuente (`src`). Si no se puede verificar un dato, se deja en
  `null` (se muestra como pendiente).
- **Componentes de la barra y de la portada:** en el registro `COMPONENTS` de `scripts/shell.js`
  (resumen, secciones, archivo de datos e icono). Un componente sin páginas sale como «Próximamente»;
  al darle sus páginas (`pages/<id>.html`, `pages/<id>-….html`) y ejecutar `npm run shell` aparece en
  todas.
- **Búsqueda global (Ctrl+K):** cada archivo de datos apunta su buscador en `window.SEARCH_PROVIDERS`
  (ver el final de `js/data-mb.js`) y su archivo va en `data` del registro `COMPONENTS`. El buscador
  (`js/features.js`) no se toca: carga los datos que faltan al abrirse.
- **Estilos:** `css/style.css` está en capas y el orden importa (ver su índice).
- **Service worker:** si cambia la lista de archivos que guarda, sube `VERSION` en `sw.js`.
- **Noticias:** los feeds y el filtro de GPUs están en `scripts/news.js`; la forma de `news.json`
  la comprueba `validateNews` (y las pruebas).
- **Progreso guardado:** si cambia la forma del estado, sube `VERSION` en `js/progress.js` y añade
  la migración.

## Publicación

- La publica la GitHub Action «Noticias y publicación» (`.github/workflows/noticias.yml`): cada 3
  horas, en cada push a `main` y a mano desde la pestaña Actions.
  - Genera `news.json`, pasa `npm run shell -- --check` y `npm test`, monta el sitio con
    `scripts/site.js` y lo despliega en GitHub Pages. No hace commits.
  - Solo publica la web y su licencia: nada de `partials/`, `tests/`, `scripts/`, `docs/`,
    `package*.json`, `README.md` ni `CREDITOS.md`.
  - Si fallan todos los feeds, se conserva el `news.json` publicado; nunca se publica vacío.
  - Requisito en GitHub: Settings → Pages → Source: «GitHub Actions».
- `_config.yml` solo cuenta si se vuelve a publicar desde la rama; una prueba comprueba que coincide
  con lo que publica la acción.
- La URL pública está en `"homepage"` de `package.json` y la del repositorio en `"repository"`. De ahí
  salen el `canonical` y Open Graph de cada página, la sitemap, `robots.txt`, la ruta de la 404, el
  enlace a los créditos del pie, la ruta del servidor local y la de las pruebas.

### Si cambia el nombre del repositorio

GitHub Pages distingue mayúsculas: la ruta es exactamente el nombre del repositorio (hoy, `/SiliconHUB/`).
Por ejemplo, de `SiliconHUB` a `NuevoNombre` (la web pasaría a `https://frxnker.github.io/NuevoNombre/`):

1. En `package.json`, cambia `"homepage"` y `"repository".url`.
2. Ejecuta `npm run shell`: rehace todas las páginas (canonical, Open Graph, la `<base>` de la 404 y el
   enlace a los créditos), `sitemap.xml` y `robots.txt`.
3. Sube `VERSION` en `sw.js` y cambia a mano la ruta de `.vscode/launch.json` y la del comentario de
   `scripts/serve.js` (el servidor toma la suya de `"homepage"`).
4. En este README, cambia a mano la insignia de las pruebas (2 URL), «Web publicada», el `git clone`,
   el `cd`, la ruta que se cita en `npm start` y la de este apartado.
5. Pasa `npm test`.

El progreso guardado de los usuarios no se pierde: `localStorage` depende del dominio
(`frxnker.github.io`), no de la ruta. El service worker de la ruta antigua queda registrado pero sin
uso.

## Licencia y créditos

- Código con [licencia MIT](LICENSE).
- La web no usa imágenes generadas con IA desde la Fase 3b: las tarjetas gráficas, como los procesadores,
  las placas y los módulos de memoria, están dibujadas con CSS.
- El origen de cada imagen, fuente y biblioteca, y el aviso de marcas registradas, están en
  [CREDITOS.md](CREDITOS.md).
- SiliconHub es un proyecto independiente, sin relación con NVIDIA, AMD, Intel ni Apple.
