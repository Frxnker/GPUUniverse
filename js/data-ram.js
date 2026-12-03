// ===== BASE DE DATOS DE MEMORIA RAM =====
// Mismas reglas que js/data.js, js/data-cpu.js y js/data-mb.js: cada dato indica de dónde sale y lo que no
// se ha podido verificar queda a null («pendiente», se muestra «—»), nunca inventado.
// El catálogo es de kits concretos (referencia del fabricante), cada uno con la URL de su ficha técnica,
// que es su fuente. Los estándares (generaciones, formatos, perfiles) salen de Wikipedia, que cita JEDEC;
// las velocidades oficiales de cada procesador, de la ficha de AMD o de Wikipedia (Intel).
// Campos de un kit:
//   brand, series, name     marca ('corsair', 'gskill', 'crucial'), serie y nombre para mostrar (único)
//   part                    referencia del fabricante (identificador del kit en la web: ?kit=…)
//   type, form              'DDR5', 'DDR4' o 'DDR3'; 'dimm' (UDIMM de sobremesa), 'sodimm' o 'cudimm'
//   modules, moduleGb       número de módulos del kit y capacidad de cada uno (GB)
//   speed, cl, timings      velocidad anunciada (MT/s), latencia CAS y tiempos completos (texto, o null
//                           si la ficha solo da el CL)
//   voltage                 tensión a la velocidad anunciada (V)
//   xmp, expo               perfiles: xmp = versión ('3.0', '2.0'), true si la ficha no la da o null;
//                           expo = true o false
//   spd                     arranque por defecto, sin perfiles (JEDEC): { speed, cl, voltage } (cl null si
//                           la ficha no lo da); null si la ficha no es coherente
//   rgb                     iluminación según la ficha (false: la ficha no habla de iluminación)
//   die                     densidad de cada chip en Gbit (solo Crucial la publica; [8, 16]: una de las dos)
//   url, src                ficha técnica del fabricante y clave de RAM_SOURCES de su web
// No hay precios: los kits no tienen un precio de lanzamiento publicado por el fabricante (ver
// docs/PROGRESO.md). La latencia real se calcula: ns = CL × 2000 / MT/s.

const RAM_DATA_META = {
  reviewed: '2026-12-03'
};

const RAM_SOURCES = {
  wikiSdram: { name: 'Wikipedia — Synchronous dynamic random-access memory', url: 'https://en.wikipedia.org/wiki/Synchronous_dynamic_random-access_memory' },
  wikiDdr: { name: 'Wikipedia — DDR SDRAM', url: 'https://en.wikipedia.org/wiki/DDR_SDRAM' },
  wikiDdr2: { name: 'Wikipedia — DDR2 SDRAM', url: 'https://en.wikipedia.org/wiki/DDR2_SDRAM' },
  wikiDdr3: { name: 'Wikipedia — DDR3 SDRAM', url: 'https://en.wikipedia.org/wiki/DDR3_SDRAM' },
  wikiDdr4: { name: 'Wikipedia — DDR4 SDRAM', url: 'https://en.wikipedia.org/wiki/DDR4_SDRAM' },
  wikiDdr5: { name: 'Wikipedia — DDR5 SDRAM', url: 'https://en.wikipedia.org/wiki/DDR5_SDRAM' },
  wikiDimm: { name: 'Wikipedia — DIMM', url: 'https://en.wikipedia.org/wiki/DIMM' },
  wikiCamm: { name: 'Wikipedia — CAMM (memory module)', url: 'https://en.wikipedia.org/wiki/CAMM_(memory_module)' },
  wikiSpd: { name: 'Wikipedia — Serial presence detect', url: 'https://en.wikipedia.org/wiki/Serial_presence_detect' },
  wikiCas: { name: 'Wikipedia — CAS latency', url: 'https://en.wikipedia.org/wiki/CAS_latency' },
  wikiMultiChannel: { name: 'Wikipedia — Multi-channel memory architecture', url: 'https://en.wikipedia.org/wiki/Multi-channel_memory_architecture' },
  wikiRdram: { name: 'Wikipedia — RDRAM', url: 'https://en.wikipedia.org/wiki/RDRAM' },
  wikiArrowLake: { name: 'Wikipedia — Arrow Lake', url: 'https://en.wikipedia.org/wiki/Arrow_Lake_(microprocessor)' },
  wikiRaptorLake: { name: 'Wikipedia — Raptor Lake', url: 'https://en.wikipedia.org/wiki/Raptor_Lake' },
  wikiAlderLake: { name: 'Wikipedia — Alder Lake', url: 'https://en.wikipedia.org/wiki/Alder_Lake' },
  // Fichas técnicas de los fabricantes (cada kit lleva la suya en `url`). Los nombres de las fuentes van en
  // inglés, como el título de la página citada (en las páginas se marcan con lang="en")
  corsair: { name: 'Corsair — Memory', url: 'https://www.corsair.com/us/en/c/memory' },
  gskill: { name: 'G.Skill — Desktop Memory', url: 'https://www.gskill.com/products/1/165/Desktop-Memory-U-DIMM-CU-DIMM' },
  crucial: { name: 'Crucial — Memory', url: 'https://www.crucial.com/catalog/memory' },
  // Requisitos oficiales de memoria de programas y juegos (herramienta «¿Cuánta RAM necesitas?»)
  msWin11: { name: 'Microsoft — Windows 11 specifications', url: 'https://www.microsoft.com/en-us/windows/windows-11-specifications' },
  msVs2022: { name: 'Microsoft Learn — Visual Studio 2022 system requirements', url: 'https://learn.microsoft.com/en-us/visualstudio/releases/2022/system-requirements' },
  epicUnreal: { name: 'Epic Games — Unreal Engine hardware and software specifications', url: 'https://dev.epicgames.com/documentation/en-us/unreal-engine/hardware-and-software-specifications-for-unreal-engine' },
  lmStudio: { name: 'LM Studio — System requirements', url: 'https://lmstudio.ai/docs/app/system-requirements' },
  steamCyberpunk: { name: 'Steam — Cyberpunk 2077 (system requirements)', url: 'https://store.steampowered.com/app/1091500/Cyberpunk_2077/' },
  steamBg3: { name: 'Steam — Baldur’s Gate 3 (system requirements)', url: 'https://store.steampowered.com/app/1086940/Baldurs_Gate_3/' },
  steamMsfs2024: { name: 'Steam — Microsoft Flight Simulator 2024 (system requirements)', url: 'https://store.steampowered.com/app/2537590/Microsoft_Flight_Simulator_2024/' }
};

// Ficha de AMD de cada Ryzen de escritorio: velocidad máxima de la memoria según los módulos (2x1R, 2x2R,
// 4x1R y 4x2R) y memoria máxima. Se leyeron en amd.com (no hay que deducirlas de la familia: cada modelo
// lleva su propia ficha).
const amdRyzen = (series, slug) => `https://www.amd.com/en/products/processors/desktops/ryzen/${series}-series/amd-ryzen-${slug}.html`;
Object.assign(RAM_SOURCES, Object.fromEntries([
  ['9000', '9-9950x3d'], ['9000', '9-9950x'], ['9000', '9-9900x3d'], ['9000', '9-9900x'], ['9000', '7-9800x3d'], ['9000', '7-9700x'], ['9000', '5-9600x'],
  ['8000', '7-8700g'], ['8000', '5-8600g'],
  ['7000', '9-7950x3d'], ['7000', '9-7950x'], ['7000', '9-7900x'], ['7000', '7-7800x3d'], ['7000', '7-7700x'], ['7000', '5-7600x'], ['7000', '5-7600'],
  ['5000', '9-5950x'], ['5000', '9-5900x'], ['5000', '7-5800x3d'], ['5000', '7-5800x'], ['5000', '5-5600x']
].map(([series, slug]) => [`amd${slug.replace(/^\d-/, '')}`, { name: `AMD — Ryzen ${slug.replace('-', ' ').toUpperCase()} (specifications)`, url: amdRyzen(series, slug) }])));

// ===== GENERACIONES (estándares JEDEC) =====
//   mts          velocidades estándar (MT/s), de la más lenta a la más rápida
//   voltage      tensión nominal (V); en DDR3, también la de la DDR3L
//   pins         contactos del DIMM de sobremesa y del SO-DIMM
//   prefetch     prebúsqueda; bandwidth: ancho de banda de un módulo (GB/s) a la velocidad mínima y máxima
//   jedec        latencias estándar a esa velocidad: { speed, cl, bin } (bin: nombre de JEDEC) o, en DDR5,
//                { speed, cl, kit }: el arranque por defecto (JEDEC) que publica el fabricante de ese kit
const RAM_TYPES = [
  { id: 'sdr', name: 'SDR SDRAM', year: 1993, mts: [66, 133], voltage: [3.3], pins: { dimm: 168, sodimm: 144 }, prefetch: null, bandwidth: null, jedec: [], src: ['wikiSdram', 'wikiDimm'] },
  { id: 'ddr', name: 'DDR', year: 1998, mts: [200, 400], voltage: [2.5, 2.6], pins: { dimm: 184, sodimm: 200 }, prefetch: '2n', bandwidth: [1.6, 3.2], jedec: [], src: ['wikiDdr', 'wikiDimm'] },
  { id: 'ddr2', name: 'DDR2', year: 2003, mts: [400, 1066], voltage: [1.8], pins: { dimm: 240, sodimm: 200 }, prefetch: '4n', bandwidth: [3.2, 8.5], jedec: [], src: ['wikiDdr2', 'wikiDdr', 'wikiDimm'] },
  { id: 'ddr3', name: 'DDR3', year: 2007, mts: [800, 2133], voltage: [1.5, 1.35], pins: { dimm: 240, sodimm: 204 }, prefetch: '8n', bandwidth: [6.4, 17.0],
    jedec: [{ speed: 1333, cl: 9, bin: 'DDR3-1333H' }, { speed: 1600, cl: 11, bin: 'DDR3-1600K' }, { speed: 1866, cl: 13, bin: 'DDR3-1866M' }, { speed: 2133, cl: 14, bin: 'DDR3-2133N' }],
    src: ['wikiDdr3', 'wikiDdr', 'wikiDimm'] },
  { id: 'ddr4', name: 'DDR4', year: 2014, mts: [1600, 3200], voltage: [1.2], pins: { dimm: 288, sodimm: 260 }, prefetch: '8n', bandwidth: [12.8, 25.6],
    jedec: [{ speed: 2133, cl: 15, bin: 'DDR4-2133P' }, { speed: 2400, cl: 16, bin: 'DDR4-2400R' }, { speed: 2666, cl: 19, bin: 'DDR4-2666V' }, { speed: 2933, cl: 21, bin: 'DDR4-2933Y' }, { speed: 3200, cl: 22, bin: 'DDR4-3200AA' }],
    src: ['wikiDdr4', 'wikiDdr', 'wikiDimm'] },
  { id: 'ddr5', name: 'DDR5', year: 2020, mts: [4000, 8800], voltage: [1.1], pins: { dimm: 288, sodimm: 262 }, prefetch: '16n', bandwidth: [32.0, 70.4],
    jedec: [{ speed: 4800, cl: 40, kit: 'CMK32GX5M2B6000C30' }, { speed: 5600, cl: 46, kit: 'CT2K16G56C46U5' }, { speed: 6400, cl: 52, kit: 'CT2K16G64C52CU5' }],
    src: ['wikiDdr5', 'wikiDdr', 'wikiDimm'] }
];

// ===== FORMATOS DE MÓDULO =====
// facts: [clave de texto, valor, unidad, matiz]. Los números se formatean según el idioma (133,35 / 133.35)
const RAM_FORMATS = [
  { id: 'dimm', name: 'DIMM (UDIMM)', facts: [['length', 133.35, 'mm'], ['height', 31.25, 'mm', 'DDR4 / DDR5'], ['pins', 288, '', 'DDR4 / DDR5']], src: ['wikiDimm', 'wikiDdr5'] },
  { id: 'sodimm', name: 'SO-DIMM', facts: [['length', 67.6, 'mm'], ['height', 30, 'mm'], ['pins', 262, '', 'DDR5'], ['pins', 260, '', 'DDR4']], src: ['wikiDimm'] },
  { id: 'cudimm', name: 'CUDIMM', year: 2024, facts: [['pins', 288, '', 'DDR5'], ['since', 2024, '']], src: ['wikiDdr5', 'wikiArrowLake', 'wikiCamm'] },
  { id: 'camm2', name: 'CAMM2', year: 2023, facts: [['pins', '646 / 666', ''], ['since', 2023, '']], src: ['wikiCamm'] }
];
const RAM_FORM_NAMES = { dimm: 'DIMM', sodimm: 'SO-DIMM', cudimm: 'CUDIMM', camm2: 'CAMM2' };

// ===== VELOCIDAD OFICIAL DE CADA PROCESADOR SEGÚN LOS MÓDULOS =====
// two: con un módulo por canal (2 en total); four: con 4 módulos, [de una cara (1R), de dos (2R)]; maxGb:
// memoria máxima. Con 2 módulos coincide con la de js/data-cpu.js (lo comprueban las pruebas).
// AMD: la ficha de cada modelo. Intel: Wikipedia, por arquitectura (Intel no publica la de 4 módulos en
// su ficha). Lo que la fuente no da queda a null.
const RAM_CPU_SPEEDS = {
  'Ryzen 9 9950X3D': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9950x3d'] },
  'Ryzen 9 9950X': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9950x'] },
  'Ryzen 9 9900X3D': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9900x3d'] },
  'Ryzen 9 9900X': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9900x'] },
  'Ryzen 7 9800X3D': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9800x3d'] },
  'Ryzen 7 9700X': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9700x'] },
  'Ryzen 5 9600X': { two: 5600, four: [3600, 3600], maxGb: 256, src: ['amd9600x'] },
  'Ryzen 7 8700G': { two: 5200, four: [3600, 3600], maxGb: 256, src: ['amd8700g'] },
  'Ryzen 5 8600G': { two: 5200, four: [3600, 3600], maxGb: 256, src: ['amd8600g'] },
  'Ryzen 9 7950X3D': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7950x3d'] },
  'Ryzen 9 7950X': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7950x'] },
  'Ryzen 9 7900X': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7900x'] },
  'Ryzen 7 7800X3D': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7800x3d'] },
  'Ryzen 7 7700X': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7700x'] },
  'Ryzen 5 7600X': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7600x'] },
  'Ryzen 5 7600': { two: 5200, four: [3600, 3600], maxGb: 128, src: ['amd7600'] },
  'Ryzen 7 5800X3D': { two: 3200, four: [2933, 2667], maxGb: 128, src: ['amd5800x3d'] },
  // Estas fichas solo dicen «Up to 3200 MT/s»
  'Ryzen 9 5950X': { two: 3200, four: null, maxGb: null, src: ['amd5950x'] },
  'Ryzen 9 5900X': { two: 3200, four: null, maxGb: null, src: ['amd5900x'] },
  'Ryzen 7 5800X': { two: 3200, four: null, maxGb: null, src: ['amd5800x'] },
  'Ryzen 5 5600X': { two: 3200, four: null, maxGb: null, src: ['amd5600x'] }
};
// Intel por arquitectura. Arrow Lake: tabla oficial de velocidades por módulos, también con CUDIMM (que
// solo admite oficialmente esta plataforma). Raptor Lake y Alder Lake: 256 GB tras actualizar la BIOS
// (128 GB de serie); la velocidad con 4 módulos no consta.
const RAM_ARCH_SPEEDS = {
  'Arrow Lake': { four: [4800, 4400], cudimm: { two: 6400, four: [4800, 4400] }, maxGb: 256, src: ['wikiArrowLake'] },
  'Raptor Lake Refresh': { four: null, maxGb: 256, biosGb: 128, src: ['wikiRaptorLake'] },
  'Raptor Lake': { four: null, maxGb: 256, biosGb: 128, src: ['wikiRaptorLake'] },
  'Alder Lake': { four: null, maxGb: 256, biosGb: 128, src: ['wikiAlderLake'] }
};

// ===== KITS =====
const CORSAIR = part => `https://www.corsair.com/us/en/p/memory/${part}`;
const GSKILL = path => `https://www.gskill.com/product/${path}`;
const CRUCIAL = path => `https://www.crucial.com/memory/${path}`;
// Arranque por defecto (sin perfiles): { speed, cl, voltage }
const spd = (speed, cl, voltage) => ({ speed, cl, voltage });

const RAM_KITS = [
  // ---------- Corsair (tabla «Tech Specs» de cada ficha: solo da el CL, no los demás tiempos) ----------
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-6000 CL30 32 GB', part: 'CMK32GX5M2B6000C30', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: false, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk32gx5m2b6000c30/vengeance-32gb-2x16gb-ddr5-dram-6000mt-s-c30-memory-kit-black-cmk32gx5m2b6000c30'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-6000 CL30 32 GB AMD EXPO', part: 'CMK32GX5M2B6000Z30', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: true, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk32gx5m2b6000z30/vengeance-32gb-2x16gb-ddr5-dram-6000mt-s-cl30-amd-expo-memory-black-cmk32gx5m2b6000z30'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-6000 CL30 64 GB', part: 'CMK64GX5M2B6000C30', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 32, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: false, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk64gx5m2b6000c30/vengeance-64gb-2x32gb-ddr5-dram-6000mt-s-cl30-memory-kit-black-cmk64gx5m2b6000c30'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-6000 CL30 48 GB', part: 'CMK48GX5M2B6000Z30', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 24, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: true, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk48gx5m2b6000z30/vengeance-48gb-2x24gb-ddr5-dram-6000mts-cl30-amd-expo-intel-xmp-memory-kit-cmk48gx5m2b6000z30'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-5600 CL36 32 GB', part: 'CMK32GX5M2B5600C36', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 5600, cl: 36, timings: null, voltage: 1.25, xmp: true, expo: false, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk32gx5m2b5600c36/vengeancea-32gb-2x16gb-ddr5-dram-5600mhz-c36-memory-kit-a-black-cmk32gx5m2b5600c36'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance', name: 'Vengeance DDR5-6400 CL32 32 GB', part: 'CMK32GX5M2B6400C32', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6400, cl: 32, timings: null, voltage: 1.40, xmp: true, expo: false, spd: spd(4800, 40, 1.1), rgb: false, url: CORSAIR('cmk32gx5m2b6400c32/vengeance-32gb-2x16gb-ddr5-dram-6400mhz-c32-memory-kit-black-cmk32gx5m2b6400c32'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance RGB', name: 'Vengeance RGB DDR5-6000 CL30 32 GB', part: 'CMH32GX5M2B6000C30', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: false, spd: spd(4800, 40, 1.1), rgb: true, url: CORSAIR('cmh32gx5m2b6000c30/vengeance-rgb-32gb-2x16gb-ddr5-dram-6000mt-s-c30-memory-kit-black-cmh32gx5m2b6000c30'), src: ['corsair'] },
  { brand: 'corsair', series: 'Dominator Titanium RGB', name: 'Dominator Titanium RGB DDR5-6000 CL30 32 GB', part: 'CMP32GX5M2B6000Z30W', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: null, voltage: 1.40, xmp: true, expo: true, spd: spd(4800, 40, 1.1), rgb: true, url: CORSAIR('cmp32gx5m2b6000z30w/dominator-titanium-rgb-32gb-2x16gb-ddr5-dram-6000mts-cl30-amd-expo-intel-xmp-memory-kit-white-cmp32gx5m2b6000z30w'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance CUDIMM', name: 'Vengeance CUDIMM DDR5-8200 CL40 48 GB', part: 'CMKC48GX5M2X8200C40', type: 'DDR5', form: 'cudimm', modules: 2, moduleGb: 24, speed: 8200, cl: 40, timings: null, voltage: 1.40, xmp: true, expo: false, spd: spd(5600, 48, 1.1), rgb: false, url: CORSAIR('cmkc48gx5m2x8200c40/vengeance-48gb-2x24gb-ddr5-cudimm-8200mts-cl40-memory-kit-silver-cmkc48gx5m2x8200c40'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance SO-DIMM', name: 'Vengeance SO-DIMM DDR5-5600 CL48 32 GB', part: 'CMSX32GX5M2A5600C48', type: 'DDR5', form: 'sodimm', modules: 2, moduleGb: 16, speed: 5600, cl: 48, timings: null, voltage: 1.10, xmp: null, expo: false, spd: spd(5600, 48, 1.1), rgb: false, url: CORSAIR('cmsx32gx5m2a5600c48/vengeance-ddr5-sodimm-32gb-2x16gb-ddr5-5600mts-pc5-44800-cl48-1-1v-cmsx32gx5m2a5600c48'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance LPX', name: 'Vengeance LPX DDR4-3200 CL16 16 GB', part: 'CMK16GX4M2B3200C16', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 8, speed: 3200, cl: 16, timings: null, voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, 15, 1.2), rgb: false, url: CORSAIR('cmk16gx4m2b3200c16/vengeancea-lpx-16gb-2-x-8gb-ddr4-dram-3200mhz-c16-memory-kit-black-cmk16gx4m2b3200c16'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance LPX', name: 'Vengeance LPX DDR4-3200 CL16 32 GB', part: 'CMK32GX4M2E3200C16', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3200, cl: 16, timings: null, voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, 15, 1.2), rgb: false, url: CORSAIR('cmk32gx4m2e3200c16/vengeance-lpx-32gb-2-x-16gb-ddr4-dram-3200mhz-c16-memory-kit-black-cmk32gx4m2e3200c16'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance LPX', name: 'Vengeance LPX DDR4-3600 CL18 32 GB', part: 'CMK32GX4M2D3600C18', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3600, cl: 18, timings: null, voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, 15, 1.2), rgb: false, url: CORSAIR('cmk32gx4m2d3600c18/vengeancea-lpx-32gb-2-x-16gb-ddr4-dram-3600mhz-c18-memory-kit-black-cmk32gx4m2d3600c18'), src: ['corsair'] },
  { brand: 'corsair', series: 'Vengeance RGB PRO', name: 'Vengeance RGB PRO DDR4-3200 CL16 32 GB', part: 'CMW32GX4M2E3200C16', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3200, cl: 16, timings: null, voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, 15, 1.2), rgb: true, url: CORSAIR('cmw32gx4m2e3200c16/vengeance-rgb-pro-32gb-2-x-16gb-ddr4-dram-3200mhz-c16-memory-kit-black-cmw32gx4m2e3200c16'), src: ['corsair'] },
  // Fase M («Mi PC»: dos de estos kits llenan las 4 ranuras). Ficha leída el 03/12/2026 en su URL corta
  { brand: 'corsair', series: 'Vengeance RGB PRO', name: 'Vengeance RGB PRO DDR4-3200 CL16 16 GB', part: 'CMW16GX4M2C3200C16', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 8, speed: 3200, cl: 16, timings: null, voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, 15, 1.2), rgb: true, url: 'https://www.corsair.com/p/CMW16GX4M2C3200C16', src: ['corsair'] },

  // ---------- G.Skill (página «Specification» de cada kit: tiempos completos y arranque SPD) ----------
  { brand: 'gskill', series: 'Trident Z5 Neo RGB', name: 'Trident Z5 Neo RGB DDR5-6000 CL30 32 GB', part: 'F5-6000J3038F16GX2-TZ5NR', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: '30-38-38-96', voltage: 1.35, xmp: '3.0', expo: true, spd: spd(4800, null, 1.1), rgb: true, url: GSKILL('165/390/1661410135/F5-6000J3038F16GX2-TZ5NR'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z5 Neo RGB', name: 'Trident Z5 Neo RGB DDR5-6000 CL28 32 GB', part: 'F5-6000J2836G16GX2-TZ5NR', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 28, timings: '28-36-36-96', voltage: 1.40, xmp: null, expo: true, spd: spd(4800, null, 1.1), rgb: true, url: GSKILL('165/390/1743132866/F5-6000J2836G16GX2-TZ5NR'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z5 Neo RGB', name: 'Trident Z5 Neo RGB DDR5-6000 CL30 64 GB', part: 'F5-6000J3040G32GX2-TZ5NR', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 32, speed: 6000, cl: 30, timings: '30-40-40-96', voltage: 1.40, xmp: '3.0', expo: true, spd: spd(4800, null, 1.1), rgb: true, url: GSKILL('165/390/1665020865/F5-6000J3040G32GX2-TZ5NR'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z5 RGB', name: 'Trident Z5 RGB DDR5-6400 CL32 32 GB', part: 'F5-6400J3239G16GX2-TZ5RK', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6400, cl: 32, timings: '32-39-39-102', voltage: 1.40, xmp: '3.0', expo: false, spd: spd(4800, null, 1.1), rgb: true, url: GSKILL('165/374/1642064699/F5-6400J3239G16GX2-TZ5RK-F5-6400J3239G16GA2-TZ5RK'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z5 RGB', name: 'Trident Z5 RGB DDR5-7200 CL34 32 GB', part: 'F5-7200J3445G16GX2-TZ5RK', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 7200, cl: 34, timings: '34-45-45-115', voltage: 1.40, xmp: '3.0', expo: false, spd: spd(4800, null, 1.1), rgb: true, url: GSKILL('165/374/1665644656/F5-7200J3445G16GX2-TZ5RK'), src: ['gskill'] },
  { brand: 'gskill', series: 'Flare X5', name: 'Flare X5 DDR5-6000 CL30 32 GB', part: 'F5-6000J3038F16GX2-FX5', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 30, timings: '30-38-38-96', voltage: 1.35, xmp: '3.0', expo: true, spd: spd(4800, null, 1.1), rgb: false, url: GSKILL('165/396/1673491242/F5-6000J3038F16GX2-FX5'), src: ['gskill'] },
  { brand: 'gskill', series: 'Flare X5', name: 'Flare X5 DDR5-6000 CL30 16 GB', part: 'F5-6000J3038F8GH2-FX5', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 8, speed: 6000, cl: 30, timings: '30-38-38-96', voltage: 1.35, xmp: null, expo: true, spd: spd(4800, null, 1.1), rgb: false, url: GSKILL('165/396/1765260507/F5-6000J3038F8GH2-FX5'), src: ['gskill'] },
  { brand: 'gskill', series: 'Ripjaws S5', name: 'Ripjaws S5 DDR5-5200 CL36 32 GB', part: 'F5-5200J3636C16GX2-RS5K', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 5200, cl: 36, timings: '36-36-36-83', voltage: 1.20, xmp: '3.0', expo: true, spd: spd(4800, null, 1.1), rgb: false, url: GSKILL('165/377/1640165108/F5-5200J3636C16GX2-RS5K-F5-5200J3636C16GA2-RS5K'), src: ['gskill'] },
  { brand: 'gskill', series: 'Ripjaws S5', name: 'Ripjaws S5 DDR5-6000 CL30 48 GB', part: 'F5-6000J3036F24GX2-RS5K', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 24, speed: 6000, cl: 30, timings: '30-36-36-96', voltage: 1.35, xmp: '3.0', expo: false, spd: spd(5600, null, 1.1), rgb: false, url: GSKILL('165/377/1731651991/F5-6000J3036F24GX2-RS5K'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z5 CK RGB', name: 'Trident Z5 CK RGB DDR5-8200 CL40 48 GB', part: 'F5-8200C4052G24GX2-TZ5CRK', type: 'DDR5', form: 'cudimm', modules: 2, moduleGb: 24, speed: 8200, cl: 40, timings: '40-52-52-131', voltage: 1.40, xmp: '3.0', expo: false, spd: spd(6400, null, 1.1), rgb: true, url: GSKILL('165/437/1730699700/F5-8200C4052G24GX2-TZ5CRK'), src: ['gskill'] },
  { brand: 'gskill', series: 'Ripjaws SO-DIMM', name: 'Ripjaws SO-DIMM DDR5-5600 CL40 32 GB', part: 'F5-5600S4040A16GX2-RS', type: 'DDR5', form: 'sodimm', modules: 2, moduleGb: 16, speed: 5600, cl: 40, timings: '40-40-40-89', voltage: 1.10, xmp: '3.0', expo: false, spd: spd(5600, null, 1.1), rgb: false, url: GSKILL('2/384/1683883142/F5-5600S4040A16GX2-RS'), src: ['gskill'] },
  { brand: 'gskill', series: 'Ripjaws V', name: 'Ripjaws V DDR4-3200 CL16 32 GB', part: 'F4-3200C16D-32GVK', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3200, cl: 16, timings: '16-18-18-38', voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, null, 1.2), rgb: false, url: GSKILL('165/184/1536110922/F4-3200C16D-32GVK'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z Neo', name: 'Trident Z Neo DDR4-3600 CL16 32 GB', part: 'F4-3600C16D-32GTZNC', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3600, cl: 16, timings: '16-19-19-39', voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, null, 1.2), rgb: true, url: GSKILL('165/326/1562840211/F4-3600C16D-32GTZNC'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z Neo', name: 'Trident Z Neo DDR4-3600 CL18 32 GB', part: 'F4-3600C18D-32GTZN', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3600, cl: 18, timings: '18-22-22-42', voltage: 1.35, xmp: '2.0', expo: false, spd: spd(2133, null, 1.2), rgb: true, url: GSKILL('165/326/1562840525/F4-3600C18D-32GTZN'), src: ['gskill'] },
  { brand: 'gskill', series: 'Trident Z RGB', name: 'Trident Z RGB DDR4-4000 CL18 32 GB', part: 'F4-4000C18D-32GTZR', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 4000, cl: 18, timings: '18-22-22-42', voltage: 1.40, xmp: '2.0', expo: false, spd: spd(2133, null, 1.2), rgb: true, url: GSKILL('165/166/1608538966/F4-4000C18D-32GTZR'), src: ['gskill'] },
  { brand: 'gskill', series: 'RipjawsX', name: 'RipjawsX DDR3-1600 CL9 16 GB', part: 'F3-1600C9D-16GXM', type: 'DDR3', form: 'dimm', modules: 2, moduleGb: 8, speed: 1600, cl: 9, timings: '9-9-9-24', voltage: 1.50, xmp: true, expo: false, spd: spd(1333, null, 1.5), rgb: false, url: GSKILL('165/176/1532078792/F3-1600C9D-16GXM'), src: ['gskill'] },
  { brand: 'gskill', series: 'Aegis', name: 'Aegis DDR3-1600 CL11 16 GB', part: 'F3-1600C11D-16GIS', type: 'DDR3', form: 'dimm', modules: 2, moduleGb: 8, speed: 1600, cl: 11, timings: '11-11-11', voltage: 1.50, xmp: null, expo: false, spd: spd(1600, 11, 1.5), rgb: false, url: GSKILL('165/177/1532067978/F3-1600C11D-16GIS'), src: ['gskill'] },

  // ---------- Crucial (ficha de cada kit: tiempos, arranque JEDEC, perfiles y densidad del chip) ----------
  { brand: 'crucial', series: 'Crucial DDR5', name: 'Crucial DDR5-5600 CL46 32 GB', part: 'CT2K16G56C46U5', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 5600, cl: 46, timings: '46-45-45', voltage: 1.10, xmp: '3.0', expo: true, spd: spd(5600, 46, 1.1), rgb: false, die: [16], url: CRUCIAL('ddr5/ct2k16g56c46u5'), src: ['crucial'] },
  { brand: 'crucial', series: 'Crucial Pro', name: 'Crucial Pro DDR5-6000 CL36 32 GB', part: 'CP2K16G60C36U5B', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6000, cl: 36, timings: '36-38-38-80', voltage: 1.35, xmp: '3.0', expo: true, spd: spd(5600, 46, 1.1), rgb: false, die: [16], url: CRUCIAL('ddr5/cp2k16g60c36u5b'), src: ['crucial'] },
  // Su ficha da como «Default (JEDEC)» los mismos tiempos que el perfil XMP: no es coherente, se deja a null
  { brand: 'crucial', series: 'Crucial Pro', name: 'Crucial Pro DDR5-6400 CL32 32 GB', part: 'CP2K16G64C32U5B', type: 'DDR5', form: 'dimm', modules: 2, moduleGb: 16, speed: 6400, cl: 32, timings: '32-40-40-103', voltage: 1.35, xmp: '3.0', expo: true, spd: null, rgb: false, die: [16], url: CRUCIAL('ddr5/cp2k16g64c32u5b'), src: ['crucial'] },
  { brand: 'crucial', series: 'Crucial CUDIMM', name: 'Crucial CUDIMM DDR5-6400 CL52 32 GB', part: 'CT2K16G64C52CU5', type: 'DDR5', form: 'cudimm', modules: 2, moduleGb: 16, speed: 6400, cl: 52, timings: '52-52-52-103', voltage: 1.10, xmp: null, expo: false, spd: spd(6400, 52, 1.1), rgb: false, die: [16], url: CRUCIAL('ddr5/ct2k16g64c52cu5'), src: ['crucial'] },
  { brand: 'crucial', series: 'Crucial SO-DIMM', name: 'Crucial SO-DIMM DDR5-5600 CL46 32 GB', part: 'CT2K16G56C46S5', type: 'DDR5', form: 'sodimm', modules: 2, moduleGb: 16, speed: 5600, cl: 46, timings: '46-45-45', voltage: 1.10, xmp: null, expo: false, spd: spd(5600, 46, 1.1), rgb: false, die: [16], url: CRUCIAL('ddr5/ct2k16g56c46s5'), src: ['crucial'] },
  { brand: 'crucial', series: 'Crucial DDR4', name: 'Crucial DDR4-3200 CL22 32 GB', part: 'CT2K16G4DFRA32A', type: 'DDR4', form: 'dimm', modules: 2, moduleGb: 16, speed: 3200, cl: 22, timings: '22-22-22', voltage: 1.20, xmp: null, expo: false, spd: spd(3200, 22, 1.2), rgb: false, die: [8, 16], url: CRUCIAL('ddr4/ct2k16g4dfra32a'), src: ['crucial'] }
];

// ===== ¿CUÁNTA RAM NECESITAS? =====
// Requisitos oficiales de memoria (GB) de programas de cada uso, en Windows: min y rec (recomendado; null
// si el fabricante no lo da)
const RAM_USES = [
  { id: 'basic', apps: [{ name: 'Windows 11', min: 4, rec: null, src: ['msWin11'] }] },
  { id: 'gaming', apps: [
    { name: 'Cyberpunk 2077', min: 12, rec: 16, src: ['steamCyberpunk'] },
    { name: 'Baldur’s Gate 3', min: 8, rec: 16, src: ['steamBg3'] },
    { name: 'Microsoft Flight Simulator 2024', min: 16, rec: 32, src: ['steamMsfs2024'] }
  ] },
  { id: 'dev', apps: [{ name: 'Visual Studio 2022', min: 4, rec: 16, src: ['msVs2022'] }] },
  { id: 'create', apps: [{ name: 'Unreal Engine 5', min: null, rec: 32, src: ['epicUnreal'] }] },
  { id: 'ai', apps: [{ name: 'LM Studio', min: null, rec: 16, src: ['lmStudio'] }] }
];

// ===== CRONOLOGÍA =====
const RAM_TIMELINE = [
  { year: '1993', title: 'SDRAM', src: ['wikiSdram'], desc: {
    es: 'JEDEC aprueba su primer estándar de SDRAM, memoria que trabaja al ritmo del reloj del sistema. El primer chip comercial, el KM48SL2000 de Samsung (16 Mbit), se fabrica en serie desde ese año.',
    en: 'JEDEC adopts its first SDRAM standard, memory that works in step with the system clock. The first commercial chip, Samsung’s 16 Mbit KM48SL2000, enters mass production that year.',
    fr: 'Le JEDEC adopte sa première norme SDRAM, une mémoire qui travaille au rythme de l’horloge du système. La première puce commerciale, la KM48SL2000 de Samsung (16 Mbit), est produite en série dès cette année-là.',
    de: 'JEDEC verabschiedet seinen ersten SDRAM-Standard: Speicher, der im Takt der Systemuhr arbeitet. Der erste kommerzielle Chip, Samsungs KM48SL2000 mit 16 Mbit, geht im selben Jahr in Serie.',
    it: 'Il JEDEC approva il suo primo standard SDRAM, una memoria che lavora al ritmo del clock di sistema. Il primo chip commerciale, il KM48SL2000 di Samsung da 16 Mbit, entra in produzione in serie quell’anno.',
    ru: 'JEDEC утверждает первый стандарт SDRAM — памяти, работающей в такт системной частоте. Первый коммерческий чип, Samsung KM48SL2000 на 16 Мбит, в том же году идёт в серию.' } },
  { year: '1998', title: 'DDR SDRAM', src: ['wikiDdr'], desc: {
    es: 'Samsung lanza en junio el primer chip comercial de DDR (64 Mbit): transfiere datos en los dos flancos del reloj. Los módulos de sobremesa pasan a 184 contactos.',
    en: 'In June Samsung releases the first commercial DDR chip (64 Mbit): it transfers data on both clock edges. Desktop modules move to 184 pins.',
    fr: 'En juin, Samsung lance la première puce DDR commerciale (64 Mbit) : elle transfère des données sur les deux fronts de l’horloge. Les barrettes de bureau passent à 184 contacts.',
    de: 'Im Juni bringt Samsung den ersten kommerziellen DDR-Chip (64 Mbit): Er überträgt Daten an beiden Taktflanken. Desktop-Module haben nun 184 Kontakte.',
    it: 'A giugno Samsung lancia il primo chip DDR commerciale (64 Mbit): trasferisce dati su entrambi i fronti del clock. I moduli desktop passano a 184 contatti.',
    ru: 'В июне Samsung выпускает первый коммерческий чип DDR (64 Мбит): он передаёт данные по обоим фронтам тактового сигнала. Настольные модули получают 184 контакта.' } },
  { year: '1999', title: 'Rambus RDRAM', src: ['wikiRdram'], desc: {
    es: 'A finales de año llegan las primeras placas de PC con RDRAM, tras dos retrasos. Fue polémica por sus licencias, su precio y por ser un estándar cerrado.',
    en: 'The first PC motherboards with RDRAM arrive in late 1999, after two delays. It was controversial for its licensing fees, its cost and for being a proprietary standard.',
    fr: 'Les premières cartes mères de PC avec RDRAM arrivent fin 1999, après deux retards. Elle a fait polémique pour ses licences, son prix et son caractère propriétaire.',
    de: 'Ende 1999 kommen nach zwei Verzögerungen die ersten PC-Mainboards mit RDRAM. Sie war umstritten wegen Lizenzgebühren, Preis und weil sie ein proprietärer Standard war.',
    it: 'A fine 1999 arrivano, dopo due ritardi, le prime schede madri per PC con RDRAM. Fu controversa per le licenze, il prezzo e per essere uno standard proprietario.',
    ru: 'В конце 1999 года после двух задержек выходят первые материнские платы ПК с RDRAM. Она вызывала споры из-за лицензионных отчислений, цены и закрытости стандарта.' } },
  { year: '2003', title: 'DDR2', src: ['wikiDdr2'], desc: {
    es: 'Llega en septiembre: 1,8 V, prebúsqueda de 4n y módulos de 240 contactos, de 400 a 1066 MT/s.',
    en: 'It arrives in September: 1.8 V, 4n prefetch and 240-pin modules, from 400 to 1066 MT/s.',
    fr: 'Elle arrive en septembre : 1,8 V, préchargement 4n et barrettes de 240 contacts, de 400 à 1066 MT/s.',
    de: 'Sie kommt im September: 1,8 V, 4n-Prefetch und Module mit 240 Kontakten, von 400 bis 1066 MT/s.',
    it: 'Arriva a settembre: 1,8 V, prefetch 4n e moduli da 240 contatti, da 400 a 1066 MT/s.',
    ru: 'Выходит в сентябре: 1,8 В, предвыборка 4n и модули на 240 контактов, от 400 до 1066 MT/s.' } },
  { year: '2007', title: 'DDR3 y XMP', src: ['wikiDdr3', 'wikiSpd'], desc: {
    es: 'DDR3: 1,5 V (1,35 V en la DDR3L), prebúsqueda de 8n y de 800 a 2133 MT/s. Intel crea para ella los perfiles XMP, que guardan en el módulo velocidades más altas que las de JEDEC.',
    en: 'DDR3: 1.5 V (1.35 V for DDR3L), 8n prefetch and 800 to 2133 MT/s. Intel creates XMP profiles for it, which store faster-than-JEDEC settings on the module.',
    fr: 'DDR3 : 1,5 V (1,35 V pour la DDR3L), préchargement 8n et de 800 à 2133 MT/s. Intel crée pour elle les profils XMP, qui enregistrent dans la barrette des réglages plus rapides que ceux du JEDEC.',
    de: 'DDR3: 1,5 V (1,35 V bei DDR3L), 8n-Prefetch und 800 bis 2133 MT/s. Intel schafft dafür die XMP-Profile, die schnellere Einstellungen als JEDEC im Modul speichern.',
    it: 'DDR3: 1,5 V (1,35 V nella DDR3L), prefetch 8n e da 800 a 2133 MT/s. Intel crea per lei i profili XMP, che salvano nel modulo impostazioni più veloci di quelle JEDEC.',
    ru: 'DDR3: 1,5 В (1,35 В у DDR3L), предвыборка 8n и от 800 до 2133 MT/s. Intel создаёт для неё профили XMP, которые хранят в модуле настройки быстрее стандартов JEDEC.' } },
  { year: '2014', title: 'DDR4', src: ['wikiDdr4'], desc: {
    es: 'Primero llega a los servidores (con ECC) y, en el tercer trimestre, al público con los Haswell-E: 1,2 V, 288 contactos y bancos agrupados para atender más peticiones a la vez.',
    en: 'It reaches servers first (with ECC) and, in the third quarter, consumers with Haswell-E: 1.2 V, 288 pins and bank groups to serve more requests at once.',
    fr: 'Elle arrive d’abord dans les serveurs (avec ECC) puis, au troisième trimestre, chez le grand public avec les Haswell-E : 1,2 V, 288 contacts et groupes de banques pour traiter plus de requêtes à la fois.',
    de: 'Sie kommt zuerst in Server (mit ECC) und im dritten Quartal mit Haswell-E zu den Privatkunden: 1,2 V, 288 Kontakte und Bankgruppen für mehr gleichzeitige Zugriffe.',
    it: 'Arriva prima nei server (con ECC) e, nel terzo trimestre, al grande pubblico con gli Haswell-E: 1,2 V, 288 contatti e gruppi di banchi per servire più richieste insieme.',
    ru: 'Сначала появляется в серверах (с ECC), а в третьем квартале — у обычных пользователей вместе с Haswell-E: 1,2 В, 288 контактов и группы банков для одновременной обработки запросов.' } },
  { year: '2020', title: 'DDR5', src: ['wikiDdr5'], desc: {
    es: 'JEDEC publica el estándar el 14 de julio: dos subcanales independientes por módulo, corrección de errores dentro de cada chip y regulador de tensión en el propio módulo.',
    en: 'JEDEC publishes the standard on 14 July: two independent subchannels per module, on-die error correction in every chip and a voltage regulator on the module itself.',
    fr: 'Le JEDEC publie la norme le 14 juillet : deux sous-canaux indépendants par barrette, correction d’erreurs dans chaque puce et régulateur de tension sur la barrette elle-même.',
    de: 'JEDEC veröffentlicht den Standard am 14. Juli: zwei unabhängige Subkanäle pro Modul, Fehlerkorrektur in jedem Chip und ein Spannungsregler direkt auf dem Modul.',
    it: 'Il JEDEC pubblica lo standard il 14 luglio: due sottocanali indipendenti per modulo, correzione degli errori in ogni chip e regolatore di tensione sul modulo stesso.',
    ru: '14 июля JEDEC публикует стандарт: два независимых подканала на модуль, исправление ошибок внутри каждого чипа и регулятор напряжения прямо на модуле.' } },
  { year: '2021', title: 'Intel Alder Lake', src: ['wikiAlderLake', 'wikiDdr5'], desc: {
    es: 'Los Core de 12.ª generación, a la venta desde noviembre, admiten DDR5 y DDR4; cada placa lleva ranuras de un tipo o del otro.',
    en: 'The 12th-generation Core processors, on sale from November, support both DDR5 and DDR4; each motherboard has slots for one type or the other.',
    fr: 'Les Core de 12e génération, en vente dès novembre, acceptent la DDR5 et la DDR4 ; chaque carte mère a des emplacements pour l’un ou l’autre type.',
    de: 'Die Core-Prozessoren der 12. Generation, ab November im Handel, unterstützen DDR5 und DDR4; jedes Mainboard hat Steckplätze für den einen oder den anderen Typ.',
    it: 'I Core di 12ª generazione, in vendita da novembre, supportano DDR5 e DDR4; ogni scheda madre ha slot per l’uno o per l’altro tipo.',
    ru: 'Процессоры Core 12-го поколения, продающиеся с ноября, поддерживают DDR5 и DDR4; на каждой плате слоты только под один из типов.' } },
  { year: '2022', title: 'AMD EXPO', src: ['wikiSpd'], desc: {
    es: 'AMD presenta en septiembre EXPO, su perfil de overclocking para DDR5: abierto y sin licencias, con 15 kits certificados de hasta 6400 MT/s al salir.',
    en: 'In September AMD introduces EXPO, its overclocking profile for DDR5: open and royalty-free, with 15 certified kits of up to 6400 MT/s at launch.',
    fr: 'En septembre, AMD présente EXPO, son profil d’overclocking pour la DDR5 : ouvert et sans redevance, avec 15 kits certifiés jusqu’à 6400 MT/s au lancement.',
    de: 'Im September stellt AMD EXPO vor, sein Übertaktungsprofil für DDR5: offen und lizenzfrei, mit 15 zertifizierten Kits bis 6400 MT/s zum Start.',
    it: 'A settembre AMD presenta EXPO, il suo profilo di overclock per DDR5: aperto e senza royalty, con 15 kit certificati fino a 6400 MT/s al lancio.',
    ru: 'В сентябре AMD представляет EXPO — профиль разгона для DDR5: открытый и без лицензионных отчислений, на старте 15 сертифицированных комплектов до 6400 MT/s.' } },
  { year: '2023', title: 'CAMM2', src: ['wikiCamm'], desc: {
    es: 'JEDEC aprueba el 5 de diciembre el CAMM2: un módulo que se atornilla plano sobre la placa, con contactos en rejilla (LGA) en lugar de un borde con contactos.',
    en: 'On 5 December JEDEC standardises CAMM2: a module screwed flat onto the board, with a grid of contacts (LGA) instead of an edge connector.',
    fr: 'Le 5 décembre, le JEDEC normalise le CAMM2 : un module vissé à plat sur la carte, avec une grille de contacts (LGA) au lieu d’un connecteur sur la tranche.',
    de: 'Am 5. Dezember standardisiert JEDEC CAMM2: ein Modul, das flach auf das Board geschraubt wird, mit Kontaktraster (LGA) statt Kontaktleiste.',
    it: 'Il 5 dicembre il JEDEC standardizza il CAMM2: un modulo avvitato in piano sulla scheda, con una griglia di contatti (LGA) invece di un connettore sul bordo.',
    ru: '5 декабря JEDEC стандартизирует CAMM2: модуль, который прикручивается плашмя к плате, с сеткой контактов (LGA) вместо краевого разъёма.' } },
  { year: '2024', title: 'CUDIMM', src: ['wikiDdr5', 'wikiArrowLake'], desc: {
    es: 'Con los Core Ultra 200S (Arrow Lake) llegan los CUDIMM: módulos con un chip que regenera la señal de reloj para llegar a más velocidad. Intel admite CUDIMM a 6400 MT/s de serie.',
    en: 'CUDIMMs arrive with Core Ultra 200S (Arrow Lake): modules with a chip that re-drives the clock signal to reach higher speeds. Intel officially supports CUDIMM at 6400 MT/s.',
    fr: 'Les CUDIMM arrivent avec les Core Ultra 200S (Arrow Lake) : des barrettes avec une puce qui régénère le signal d’horloge pour monter plus haut. Intel accepte officiellement les CUDIMM à 6400 MT/s.',
    de: 'Mit Core Ultra 200S (Arrow Lake) kommen CUDIMMs: Module mit einem Chip, der das Taktsignal auffrischt, um höhere Geschwindigkeiten zu erreichen. Intel unterstützt CUDIMM offiziell mit 6400 MT/s.',
    it: 'Con i Core Ultra 200S (Arrow Lake) arrivano i CUDIMM: moduli con un chip che rigenera il segnale di clock per salire di velocità. Intel supporta ufficialmente i CUDIMM a 6400 MT/s.',
    ru: 'Вместе с Core Ultra 200S (Arrow Lake) появляются CUDIMM — модули с чипом, восстанавливающим тактовый сигнал для более высоких частот. Intel официально поддерживает CUDIMM на 6400 MT/s.' } },
  { year: '2026', title: 'AMD EXPO ULL', src: ['wikiSpd'], desc: {
    es: 'En el Computex, AMD anuncia EXPO Ultra Low Latency: el perfil puede fijar más subtiempos (como el intervalo de refresco) para bajar la latencia.',
    en: 'At Computex, AMD announces EXPO Ultra Low Latency: the profile can set more sub-timings (such as the refresh interval) to lower latency.',
    fr: 'Au Computex, AMD annonce EXPO Ultra Low Latency : le profil peut fixer davantage de sous-timings (comme l’intervalle de rafraîchissement) pour réduire la latence.',
    de: 'Auf der Computex kündigt AMD EXPO Ultra Low Latency an: Das Profil kann mehr Subtimings (etwa das Refresh-Intervall) festlegen, um die Latenz zu senken.',
    it: 'Al Computex AMD annuncia EXPO Ultra Low Latency: il profilo può fissare più sotto-timing (come l’intervallo di refresh) per ridurre la latenza.',
    ru: 'На Computex AMD анонсирует EXPO Ultra Low Latency: профиль может задавать больше субтаймингов (например, интервал регенерации), чтобы снизить задержку.' } }
];

// ===== SALÓN DE LA FAMA DE LA MEMORIA =====
// Sin ilustraciones: cada tarjeta lleva un módulo dibujado con CSS (ver .ram-art en css/style.css)
const RAM_HALL_OF_FAME = [
  { name: 'Samsung KM48SL2000', year: '1993', label: 'SDRAM', src: ['wikiSdram'],
    desc: {
      es: 'El primer chip de SDRAM comercial: 16 Mbit, fabricado en 1992 y en serie desde 1993.',
      en: 'The first commercial SDRAM chip: 16 Mbit, made in 1992 and mass-produced from 1993.',
      fr: 'La première puce SDRAM commerciale : 16 Mbit, fabriquée en 1992 et produite en série dès 1993.',
      de: 'Der erste kommerzielle SDRAM-Chip: 16 Mbit, 1992 gefertigt und ab 1993 in Serie produziert.',
      it: 'Il primo chip SDRAM commerciale: 16 Mbit, prodotto nel 1992 e in serie dal 1993.',
      ru: 'Первый коммерческий чип SDRAM: 16 Мбит, изготовлен в 1992 году, в серии с 1993-го.' },
    impact: { es: 'Hacia el año 2000, la SDRAM ya había sustituido a casi toda la DRAM de los ordenadores.', en: 'By 2000, SDRAM had replaced virtually all other DRAM in computers.', fr: 'Vers l’an 2000, la SDRAM avait remplacé presque toute la DRAM des ordinateurs.', de: 'Um das Jahr 2000 hatte SDRAM fast alle anderen DRAM-Arten in Computern verdrängt.', it: 'Intorno al 2000 la SDRAM aveva sostituito quasi tutta la DRAM nei computer.', ru: 'К 2000 году SDRAM вытеснила почти все остальные виды DRAM в компьютерах.' } },
  { name: 'DDR SDRAM', year: '1998', label: 'DDR', src: ['wikiDdr'],
    desc: {
      es: 'Doble tasa de datos: dos transferencias por ciclo de reloj, sin subir la frecuencia.',
      en: 'Double data rate: two transfers per clock cycle without raising the frequency.',
      fr: 'Double débit de données : deux transferts par cycle d’horloge sans augmenter la fréquence.',
      de: 'Doppelte Datenrate: zwei Übertragungen pro Taktzyklus, ohne den Takt zu erhöhen.',
      it: 'Doppia velocità di trasferimento: due trasferimenti per ciclo di clock senza alzare la frequenza.',
      ru: 'Удвоенная скорость передачи: две передачи за такт без повышения частоты.' },
    impact: { es: 'Toda la memoria de PC posterior, de DDR2 a DDR5, parte de esta idea.', en: 'All later PC memory, from DDR2 to DDR5, builds on this idea.', fr: 'Toute la mémoire de PC qui a suivi, de la DDR2 à la DDR5, repose sur cette idée.', de: 'Aller spätere PC-Speicher, von DDR2 bis DDR5, baut auf dieser Idee auf.', it: 'Tutta la memoria per PC successiva, dalla DDR2 alla DDR5, parte da questa idea.', ru: 'Вся последующая память ПК, от DDR2 до DDR5, основана на этой идее.' } },
  { name: 'Rambus RDRAM', year: '1999', label: 'RIMM', src: ['wikiRdram'],
    desc: {
      es: 'Sus módulos RIMM se instalaban por parejas y las ranuras libres se tapaban con módulos de continuidad (CRIMM), sin memoria.',
      en: 'Its RIMM modules went in pairs, and empty slots had to be filled with continuity modules (CRIMMs) that held no memory.',
      fr: 'Ses barrettes RIMM s’installaient par paires et les emplacements libres devaient recevoir des modules de continuité (CRIMM), sans mémoire.',
      de: 'Ihre RIMM-Module wurden paarweise eingesetzt, freie Steckplätze mussten mit Durchgangsmodulen (CRIMM) ohne Speicher belegt werden.',
      it: 'I suoi moduli RIMM si installavano a coppie e gli slot liberi andavano chiusi con moduli di continuità (CRIMM), senza memoria.',
      ru: 'Её модули RIMM ставились парами, а свободные слоты закрывались модулями-заглушками (CRIMM) без памяти.' },
    impact: { es: 'Un estándar cerrado y caro que no logró imponerse.', en: 'A closed, expensive standard that failed to take hold.', fr: 'Une norme fermée et chère qui n’a pas réussi à s’imposer.', de: 'Ein geschlossener, teurer Standard, der sich nicht durchsetzen konnte.', it: 'Uno standard chiuso e costoso che non riuscì ad affermarsi.', ru: 'Закрытый и дорогой стандарт, который так и не прижился.' } },
  { name: 'DDR5', year: '2020', label: 'DDR5', src: ['wikiDdr5'],
    desc: {
      es: 'Cada módulo tiene dos subcanales de 32 bits, corrección de errores dentro de cada chip y su propio regulador de tensión (PMIC).',
      en: 'Each module has two 32-bit subchannels, on-die error correction and its own voltage regulator (PMIC).',
      fr: 'Chaque barrette possède deux sous-canaux de 32 bits, une correction d’erreurs dans chaque puce et son propre régulateur de tension (PMIC).',
      de: 'Jedes Modul hat zwei 32-Bit-Subkanäle, Fehlerkorrektur im Chip und einen eigenen Spannungsregler (PMIC).',
      it: 'Ogni modulo ha due sottocanali da 32 bit, correzione degli errori nel chip e un proprio regolatore di tensione (PMIC).',
      ru: 'У каждого модуля два 32-битных подканала, исправление ошибок внутри чипа и собственный регулятор напряжения (PMIC).' },
    impact: { es: 'La alimentación de la memoria pasa de la placa al módulo.', en: 'Memory power regulation moves from the motherboard to the module.', fr: 'La régulation de l’alimentation de la mémoire passe de la carte mère à la barrette.', de: 'Die Spannungsregelung des Speichers wandert vom Mainboard ins Modul.', it: 'La regolazione dell’alimentazione passa dalla scheda madre al modulo.', ru: 'Питание памяти переезжает с материнской платы на сам модуль.' } },
  { name: 'AMD EXPO', year: '2022', label: 'EXPO', src: ['wikiSpd'],
    desc: {
      es: 'Perfil de overclocking para DDR5 abierto y sin licencias, al contrario que el XMP de Intel; también se puede usar en placas Intel.',
      en: 'An open, royalty-free DDR5 overclocking profile, unlike Intel’s XMP; it can also be used on Intel boards.',
      fr: 'Un profil d’overclocking DDR5 ouvert et sans redevance, contrairement au XMP d’Intel ; il peut aussi servir sur cartes Intel.',
      de: 'Ein offenes, lizenzfreies DDR5-Übertaktungsprofil, anders als Intels XMP; es funktioniert auch auf Intel-Boards.',
      it: 'Un profilo di overclock DDR5 aperto e senza royalty, a differenza dell’XMP di Intel; si può usare anche su schede Intel.',
      ru: 'Открытый профиль разгона DDR5 без отчислений, в отличие от Intel XMP; его можно использовать и на платах Intel.' },
    impact: { es: 'La velocidad anunciada de un kit, con un solo ajuste en la BIOS de AM5.', en: 'A kit’s rated speed with a single BIOS setting on AM5.', fr: 'La fréquence annoncée d’un kit avec un seul réglage dans le BIOS AM5.', de: 'Die beworbene Geschwindigkeit eines Kits mit nur einer BIOS-Einstellung auf AM5.', it: 'La velocità dichiarata di un kit con una sola impostazione nel BIOS AM5.', ru: 'Заявленная скорость комплекта одной настройкой в BIOS платформы AM5.' } },
  { name: 'CAMM2', year: '2023', label: 'CAMM2', src: ['wikiCamm', 'wikiDimm'],
    desc: {
      es: 'Contactos en rejilla en vez de un borde: pistas más cortas, módulos más finos y más velocidad, sobre todo en portátiles.',
      en: 'A contact grid instead of an edge: shorter traces, thinner modules and higher speeds, above all in laptops.',
      fr: 'Une grille de contacts au lieu d’une tranche : pistes plus courtes, modules plus fins et vitesses plus élevées, surtout dans les portables.',
      de: 'Ein Kontaktraster statt einer Kontaktleiste: kürzere Leiterbahnen, dünnere Module und mehr Tempo, vor allem in Notebooks.',
      it: 'Una griglia di contatti al posto del bordo: piste più corte, moduli più sottili e velocità più alte, soprattutto nei portatili.',
      ru: 'Сетка контактов вместо краевого разъёма: короче дорожки, тоньше модули и выше скорость, особенно в ноутбуках.' },
    impact: { es: 'La primera alternativa estándar al SO-DIMM, que es de 1997.', en: 'The first standard alternative to the SO-DIMM, which dates from 1997.', fr: 'La première alternative normalisée au SO-DIMM, qui date de 1997.', de: 'Die erste standardisierte Alternative zum SO-DIMM von 1997.', it: 'La prima alternativa standard al SO-DIMM, che risale al 1997.', ru: 'Первая стандартная альтернатива SO-DIMM, появившемуся в 1997 году.' } }
];

// ===== CÁLCULOS Y COMPATIBILIDAD (funciones puras, sin DOM) =====
// Las usan el catálogo, el comparador, las herramientas, el recomendador y, más adelante, «Monta tu PC».

// Latencia real en nanosegundos: CL ciclos de un reloj que va a la mitad de la velocidad en MT/s
function ramLatencyNs(cl, speed) {
  return cl > 0 && speed > 0 ? (cl * 2000) / speed : null;
}
// Ancho de banda máximo (GB/s): 8 bytes por transferencia y canal (bus de 64 bits)
function ramBandwidth(speed, channels = 2) {
  return speed > 0 ? (speed * 8 * channels) / 1000 : null;
}
function ramCapacity(kit) {
  return kit.modules * kit.moduleGb;
}
// Tipos de memoria de un procesador ('DDR5', 'DDR4'…), de sus velocidades oficiales
function ramCpuMemory(cpu) {
  return [...new Set((cpu.mem || []).map(m => m.split('-')[0]))];
}

// Velocidad oficial de un procesador para un tipo de memoria y un número de módulos. ranks: 1 o 2 (caras);
// form: 'cudimm' usa la tabla de CUDIMM cuando la plataforma la tiene. Devuelve { speed, src } con speed
// null si la fuente no la da.
function ramOfficialSpeed(cpu, { type, modules = 2, ranks = 1, form = 'dimm' } = {}) {
  const memType = type || ramCpuMemory(cpu)[0];
  const base = (cpu.mem || []).map(m => m.split('-')).find(([t]) => t === memType);
  if (!base) return { speed: null, src: [] };
  const byCpu = RAM_CPU_SPEEDS[cpu.name];
  const byArch = RAM_ARCH_SPEEDS[cpu.arch];
  const table = byCpu || byArch || null;
  const src = table ? table.src : [];
  const channels = cpu.memCh || 2;
  const cudimm = form === 'cudimm' && byArch && byArch.cudimm;
  if (modules <= channels) {
    if (cudimm) return { speed: byArch.cudimm.two, src };
    return { speed: Number(base[1]), src };
  }
  const four = cudimm ? byArch.cudimm.four : table && table.four;
  // DDR4 en una plataforma que también admite DDR5 (LGA 1700): la tabla de 4 módulos es de DDR5
  const sameType = !byArch || memType === 'DDR5';
  return { speed: four && sameType ? four[Math.min(Math.max(ranks, 1), 2) - 1] : null, src };
}
// Memoria máxima del procesador (GB) según su ficha; null si no consta
function ramMaxMemory(cpu) {
  const t = RAM_CPU_SPEEDS[cpu.name] || RAM_ARCH_SPEEDS[cpu.arch];
  return t && t.maxGb ? { gb: t.maxGb, biosGb: t.biosGb || null, src: t.src } : null;
}

// Comprobación de un kit con un procesador (y, si se conoce, con la placa).
// options: { modules (módulos que vas a montar; por defecto los del kit), boardMemory (tipo de memoria de
// la placa en LGA 1700), slots (ranuras de la placa), ocMem (overclocking de memoria del chipset) }.
// Devuelve { status: 'ok' | 'warn' | 'fail', official, checks: [{ id, status, … }] }
function ramCheckCompat(kit, cpu, platforms, options = {}) {
  const checks = [];
  const platform = (platforms || {})[cpu.socket] || { memory: [] };
  const boardMemory = options.boardMemory && platform.memory.includes(options.boardMemory) ? [options.boardMemory] : platform.memory;
  const cpuMemory = ramCpuMemory(cpu);
  const typeOk = cpuMemory.includes(kit.type) && boardMemory.includes(kit.type);
  checks.push({ id: 'type', status: typeOk ? 'ok' : 'fail', kit: kit.type, cpu: cpuMemory, board: boardMemory });
  // Formato: las placas de sobremesa llevan ranuras DIMM; el CUDIMM solo lo admite oficialmente Arrow Lake
  // (AMD Zen 5 lo acepta en modo «bypass», sin su chip de reloj)
  let formStatus = 'ok';
  if (kit.form === 'sodimm') formStatus = 'fail';
  else if (kit.form === 'cudimm') formStatus = RAM_ARCH_SPEEDS[cpu.arch] && RAM_ARCH_SPEEDS[cpu.arch].cudimm ? 'ok' : 'warn';
  checks.push({ id: 'form', status: formStatus, form: kit.form, brand: cpu.brand });
  const modules = options.modules || kit.modules;
  if (typeOk && formStatus !== 'fail') {
    const official = ramOfficialSpeed(cpu, { type: kit.type, modules, ranks: options.ranks || 1, form: kit.form });
    let speedStatus;
    if (official.speed === null) speedStatus = 'info';
    else if (kit.speed <= official.speed) speedStatus = 'ok';
    else speedStatus = options.ocMem === false ? 'warn' : 'info';
    checks.push({ id: 'speed', status: speedStatus, kit: kit.speed, official: official.speed, modules, ocMem: options.ocMem, src: official.src });
    // Perfiles: EXPO es de AMD y XMP de Intel; las placas AMD leen XMP con otro nombre (DOCP, A-XMP, EOCP)
    const profile = !kit.xmp && !kit.expo ? 'none' : cpu.brand === 'amd' ? (kit.expo ? 'expo' : 'xmp_amd') : kit.xmp ? 'xmp' : 'expo_intel';
    checks.push({ id: 'profile', status: profile === 'xmp_amd' || profile === 'expo_intel' ? 'info' : 'ok', profile });
  }
  if (options.slots) checks.push({ id: 'slots', status: modules <= options.slots ? 'ok' : 'fail', modules, slots: options.slots });
  const max = ramMaxMemory(cpu);
  if (max) {
    const total = (modules / kit.modules) * ramCapacity(kit);
    checks.push({ id: 'capacity', status: total <= max.gb ? 'ok' : 'fail', total, max: max.gb, biosGb: max.biosGb });
  }
  const status = checks.some(c => c.status === 'fail') ? 'fail' : checks.some(c => c.status === 'warn') ? 'warn' : 'ok';
  return { status, checks };
}

// Capacidad que conviene para unos usos: el mínimo y el recomendado más altos de sus programas, y el kit
// más pequeño del catálogo (del tipo indicado, si se da) que llega al recomendado
function ramNeed(useIds, type) {
  const apps = RAM_USES.filter(u => useIds.includes(u.id)).flatMap(u => u.apps);
  if (!apps.length) return null;
  const pick = key => Math.max(0, ...apps.map(a => a[key] || 0)) || null;
  const min = pick('min');
  const rec = pick('rec');
  const target = rec || min;
  const sizes = [...new Set(RAM_KITS.filter(k => k.form !== 'sodimm' && (!type || k.type === type)).map(ramCapacity))].sort((a, b) => a - b);
  const kit = sizes.find(s => s >= target) || null;
  const by = apps.filter(a => (rec ? a.rec === rec : a.min === min)).map(a => a.name);
  return { min, rec, target, kit, by, apps };
}

// ===== BÚSQUEDA GLOBAL (Ctrl+K) =====
// Cada componente apunta su buscador en window.SEARCH_PROVIDERS (ver js/features.js); así el buscador
// no cambia al añadir componentes. Solo en el navegador (las pruebas leen este archivo sin window).
if (typeof window !== 'undefined') {
  (window.SEARCH_PROVIDERS = window.SEARCH_PROVIDERS || []).push({
    id: 'ram',
    order: 4,
    type: 'comp.ram_short',
    group: 'comp.ram',
    items: () => RAM_KITS,
    keywords: k => `${k.part} ${k.brand} ${k.series} ${k.type} ${k.speed} cl${k.cl} ${RAM_FORM_NAMES[k.form]} ${ramCapacity(k)}gb`,
    meta: k => [RAM_FORM_NAMES[k.form], `${k.modules} × ${k.moduleGb} ${window.tr('ram.unit_gb')}`, `${k.type}-${k.speed} CL${k.cl}`].join(' · '),
    open: k => (typeof window.openRamModal === 'function' ? (window.openRamModal(k.part), true) : false),
    href: k => `${window.pageHref(k.type === 'DDR5' ? 'ram-ddr5' : 'ram-ddr4')}?kit=${encodeURIComponent(k.part)}`,
    pages: [
      { id: 'ram', key: 'comp.ram', icon: 'memory' },
      { id: 'ram-ddr5', key: 'ram.catalog_title', icon: 'memory' },
      { id: 'ram-compare', key: 'comp.cmp_ram', icon: 'compare' },
      { id: 'ram-tools', key: 'ram_tools.tab_speed', icon: 'tool' }
    ]
  });
}
