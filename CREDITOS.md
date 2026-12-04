# Créditos, licencias y avisos

## Código

El código de SiliconHub (HTML, CSS, JavaScript, pruebas y scripts) se publica con la
[licencia MIT](LICENSE). © 2025-2026 Frxnker.

## Imágenes

- **Tarjetas gráficas, procesadores, placas y módulos de memoria** (cabeceras y Salón de la Fama):
  dibujados con CSS para el proyecto, bajo la misma licencia MIT que el código.
- **Hasta la Fase 3b** (30/11/2026) la web usaba seis ilustraciones de GPU generadas con IA
  (`assets/gpu_hero-*`, `gaming_gpu-*`, `geforce_256-*`, `3dfx_voodoo-*`, `gtx_1080_ti-*` y
  `radeon_hd_7970-*`). Ya no se usan y se han borrado; siguen en el historial del repositorio:
  - Los PNG originales (hasta el commit `3e278fb`) llevan un manifiesto [C2PA](https://c2pa.org/)
    firmado por Google LLC: acción `c2pa.created` con la descripción *«Created by Google Generative
    AI»*, tipo de origen `trainedAlgorithmicMedia` y una segunda acción que declara la marca de agua
    invisible SynthID.
  - Las versiones optimizadas (AVIF, WebP y JPG en 480 y 960 px) salieron de esos PNG y ya no
    conservaban el manifiesto.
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
  AMD e Intel, zócalos y formatos) y las fichas técnicas de ASUS (y el manual de MSI de la placa de «Mi PC»)
  de las placas de ejemplo, enlazadas en cada una; lista en `MB_SOURCES` y `boards` de `js/data-mb.js`.
- Memoria RAM: las fichas técnicas de Corsair, G.Skill y Crucial de cada kit (enlazadas en cada uno),
  las fichas de AMD de cada Ryzen (velocidad de la memoria con 2 y 4 módulos), Wikipedia (estándares de
  JEDEC, formatos, XMP y EXPO, Arrow Lake, Raptor Lake y Alder Lake) y los requisitos oficiales de
  Microsoft (Windows 11 y Visual Studio 2022), Epic Games (Unreal Engine), LM Studio y las páginas de
  Steam de Cyberpunk 2077, Baldur’s Gate 3 y Microsoft Flight Simulator 2024; lista en `RAM_SOURCES` de
  `js/data-ram.js`.
- Almacenamiento: las fichas técnicas de Samsung, SanDisk y Western Digital, Seagate, Toshiba, Corsair,
  Transcend y KIOXIA de cada modelo (enlazadas en cada uno), Wikipedia (PCI Express, NVM Express, M.2, SATA, discos
  duros y su historia, SSD, SMR, HAMR y los modelos del Salón de la Fama), los requisitos oficiales de
  Microsoft (Windows 11 y Visual Studio 2026), Ubuntu, Android Studio, Adobe y las páginas de Steam de los
  juegos, y las tasas de bits de YouTube; lista en `STORAGE_SOURCES` de `js/data-storage.js`.

- Mi PC: la ficha de Intel del Core i5-14600KF y su artículo sobre la inestabilidad «Vmin Shift», el manual y la
  ficha de MSI de la B760 GAMING PLUS WIFI DDR4, las fichas de Corsair (memoria, RM750 y su guía rápida, 4000D
  AIRFLOW, su guía y su artículo sobre las cajas 4000, 5000 y 7000, el pack iCUE SP120 RGB ELITE, el iCUE Lighting
  Node CORE y su guía de controladores RGB), de MSI (MAG CORELIQUID A13 240), de KIOXIA,
  Samsung y Seagate (unidades) y de NVIDIA (RTX 5070 y su lista SFF-Ready); lista en `MYPC_SOURCES` de
  `js/data-mypc.js`. El modelo 3D es propio, sin logotipos.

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
- MSI es marca de Micro-Star International Co., Ltd.; GIGABYTE, de GIGA-BYTE Technology Co., Ltd.
- Corsair, Vengeance, Dominator e iCUE son marcas de Corsair Memory, Inc.
- G.Skill, Trident Z, Ripjaws, Flare X y Aegis son marcas de G.Skill International Enterprise Co., Ltd.
- Crucial es marca de Micron Technology, Inc.
- Samsung es marca de Samsung Electronics Co., Ltd.
- SanDisk, WD, WD_BLACK, WD Red, WD Purple, WD Gold, WD Blue y WD Green son marcas de Western Digital
  Corporation, SanDisk Corporation o sus filiales.
- Seagate, BarraCuda, IronWolf, Exos y FireCuda son marcas de Seagate Technology LLC.
- Toshiba es marca de Toshiba Corporation; Transcend, de Transcend Information, Inc.; KIOXIA, de KIOXIA
  Corporation.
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
