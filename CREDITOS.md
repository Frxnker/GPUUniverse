# Créditos, licencias y avisos

## Código

El código de SiliconHub (HTML, CSS, JavaScript, pruebas y scripts) se publica con la
[licencia MIT](LICENSE). © 2025-2026 Frxnker.

## Imágenes

Las ilustraciones de GPUs **están generadas con inteligencia artificial**. No son fotografías de
los modelos reales. Así lo indica la propia web junto a cada una («Ilustración generada con IA»)
y en su texto alternativo.

| Archivos | Qué muestra | Dónde se usa | Origen |
|---|---|---|---|
| `assets/gpu_hero-*` | Placa de una tarjeta gráfica de gama alta | Portada | Generada con IA de Google |
| `assets/gaming_gpu-*` | Tarjeta gráfica de gaming | Página Gaming | Generada con IA de Google |
| `assets/geforce_256-*` | Ilustración inspirada en la NVIDIA GeForce 256 | Salón de la Fama (Historia) | Generada con IA de Google |
| `assets/3dfx_voodoo-*` | Ilustración inspirada en la 3dfx Voodoo | Salón de la Fama | Generada con IA de Google |
| `assets/gtx_1080_ti-*` | Ilustración inspirada en la NVIDIA GTX 1080 Ti | Salón de la Fama | Generada con IA de Google |
| `assets/radeon_hd_7970-*` | Ilustración inspirada en la AMD Radeon HD 7970 | Salón de la Fama | Generada con IA de Google |

- **Cómo se ha comprobado el origen.** Los PNG originales, en el historial del repositorio hasta
  el commit `3e278fb`, llevan un manifiesto
  [C2PA](https://c2pa.org/) firmado por Google LLC:
  - acción `c2pa.created` con la descripción *«Created by Google Generative AI»*;
  - tipo de origen `trainedAlgorithmicMedia`;
  - una segunda acción que declara la marca de agua invisible SynthID.
- Las versiones optimizadas (AVIF, WebP y JPG en 480 y 960 px) se generaron a partir de esos PNG
  y ya no conservan el manifiesto.
- **Iconos e imagen para compartir** (`assets/icons/`): dibujados para el proyecto a partir del
  chip del logotipo, bajo la misma licencia MIT que el código.
- **Banderas** (`assets/flags/`):
  - SVG geométricos simplificados de banderas nacionales, cuyo diseño es de dominio público;
  - sustituyen a las imágenes que antes se cargaban de flagcdn.com;
  - no consta quién dibujó cada archivo (llegaron en el commit `60192a2`).

## Fuentes tipográficas

Copias locales en `assets/fonts/`, con la [SIL Open Font License 1.1](https://openfontlicense.org/):

| Familia | Autoría | Licencia |
|---|---|---|
| Exo 2 | © 2013 The Exo 2 Project Authors | `assets/fonts/OFL-exo2.txt` |
| IBM Plex Sans | © 2017 IBM Corp. (nombre reservado «Plex») | `assets/fonts/OFL-ibmplexsans.txt` |
| JetBrains Mono | © 2020 The JetBrains Mono Project Authors | `assets/fonts/OFL-jetbrainsmono.txt` |

## Bibliotecas

- **Three.js** 0.186.1 (visor 3D de la página Aprender).
  - Licencia MIT, © 2010-2026 three.js authors.
  - Ver `vendor/three/LICENSE`.

## Datos

- Las especificaciones, fechas y precios de lanzamiento proceden de las fuentes que cita cada GPU
  en su ficha («Fuentes de los datos»):
  - la jerarquía de GPUs de Tom's Hardware;
  - las fichas oficiales de NVIDIA, AMD, Intel y Apple.
- La lista completa está en `DATA_SOURCES` de `js/data.js`. Son datos orientativos: consulta
  siempre la fuente oficial.
- Procesadores: tablas de Wikipedia (que citan las fichas de AMD e Intel) y fichas de Intel; lista en
  `CPU_SOURCES` de `js/data-cpu.js`.
- Placas base: tablas oficiales de chipsets de AMD (AM5 y AM4), tablas de Wikipedia (chipsets de
  AMD e Intel, zócalos y formatos) y las fichas técnicas de ASUS de las placas de ejemplo, enlazadas
  en cada una; lista en `MB_SOURCES` y `boards` de `js/data-mb.js`.
- Memoria RAM: las fichas técnicas de Corsair, G.Skill y Crucial de cada kit (enlazadas en cada uno),
  las fichas de AMD de cada Ryzen (velocidad de la memoria con 2 y 4 módulos), Wikipedia (estándares de
  JEDEC, formatos, XMP y EXPO, Arrow Lake, Raptor Lake y Alder Lake) y los requisitos oficiales de
  Microsoft (Windows 11 y Visual Studio 2022), Epic Games (Unreal Engine), LM Studio y las páginas de
  Steam de Cyberpunk 2077, Baldur’s Gate 3 y Microsoft Flight Simulator 2024; lista en `RAM_SOURCES` de
  `js/data-ram.js`.

## Noticias

- Los titulares y resúmenes de «Últimas noticias» vienen de los feeds públicos de TechPowerUp,
  Tom's Hardware, Wccftech y PC Gamer. Una GitHub Action los descarga cada 3 horas y guarda en
  `news.json` el título, el enlace, la fuente, la fecha y un extracto corto (no los artículos ni sus
  imágenes).
- Pertenecen a sus autores; la web solo enlaza a la noticia original.

## Marcas registradas

- NVIDIA, GeForce, RTX, Quadro, CUDA y DLSS son marcas de NVIDIA Corporation.
- AMD, Radeon, Instinct, FSR, Ryzen, Threadripper y EPYC son marcas de Advanced Micro Devices, Inc.
- Intel, Arc, Gaudi, XeSS, Core y Xeon son marcas de Intel Corporation.
- ASUS, ROG, ROG Strix, TUF Gaming y PRIME son marcas de ASUSTeK Computer Inc.
- Corsair, Vengeance y Dominator son marcas de Corsair Memory, Inc.
- G.Skill, Trident Z, Ripjaws, Flare X y Aegis son marcas de G.Skill International Enterprise Co., Ltd.
- Crucial es marca de Micron Technology, Inc.
- JEDEC es marca de JEDEC Solid State Technology Association; XMP es marca de Intel Corporation y
  EXPO, de Advanced Micro Devices, Inc.
- Windows, Visual Studio y Microsoft Flight Simulator son marcas de Microsoft Corporation; Unreal Engine,
  de Epic Games, Inc.; Steam, de Valve Corporation; Cyberpunk 2077, de CD PROJEKT S.A.; Baldur’s Gate,
  de Wizards of the Coast LLC.
- IBM es marca de International Business Machines Corporation.
- Apple, Mac y MetalFX son marcas de Apple Inc.
- 3dfx y Voodoo pertenecen a sus respectivos titulares.
- Las demás marcas citadas son de sus propietarios.
- SiliconHub es un proyecto independiente, sin relación con ninguno de ellos ni patrocinado
  por ellos. Los nombres se usan solo para identificar los productos.
