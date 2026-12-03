// ===== BASE DE DATOS DE CPUS =====
// Mismas reglas que js/data.js (GPU): cada CPU indica en `src` de dónde salen sus datos (claves de
// CPU_SOURCES) y lo que no se ha podido verificar queda a null («pendiente»), nunca inventado.
// Campos:
//   cores/threads   núcleos e hilos; p/e: núcleos de rendimiento y de eficiencia (Intel híbridos)
//   base/boost      frecuencia base y turbo máxima (GHz); en los híbridos, la de los núcleos P
//   l2/l3           caché total (MB); l2 solo cuando la ficha da la caché por núcleo y se puede sumar
//   tdp             TDP de AMD o «potencia base» de Intel (W); maxPower: potencia turbo máxima de Intel
//   socket, mem, memCh   zócalo, memoria admitida (tipo y velocidad oficial máxima) y canales
//   igpu            gráficos integrados ('none' si no tiene; null si no está verificado)
//   pcie            líneas PCIe del procesador (solo workstation y servidor)
//   msrp, launch    precio de lanzamiento en dólares de EE. UU. sin impuestos y mes (AAAA-MM)
//   later           precio de referencia posterior publicado por el fabricante, con su fecha
// No hay precio actual de tienda: no se ha encontrado una fuente fechada y revisable para cada modelo
// (ver docs/PROGRESO.md). El socket, la memoria y el consumo están pensados también para el asistente
// «Monta tu PC» (comprobaciones de compatibilidad).

const CPU_DATA_META = {
  reviewed: '2026-12-03'
};

// Tablas de Wikipedia, que citan las fichas de AMD e Intel. Se leyeron en su wikitexto (con las celdas
// combinadas explícitas) para atribuir cada valor a su modelo.
const CPU_SOURCES = {
  wikiRyzen: { name: 'Wikipedia — List of AMD Ryzen processors', url: 'https://en.wikipedia.org/wiki/List_of_AMD_Ryzen_processors' },
  wikiThreadripper: { name: 'Wikipedia — Threadripper', url: 'https://en.wikipedia.org/wiki/Threadripper' },
  wikiEpyc: { name: 'Wikipedia — Epyc', url: 'https://en.wikipedia.org/wiki/Epyc' },
  wikiArrowLake: { name: 'Wikipedia — Arrow Lake', url: 'https://en.wikipedia.org/wiki/Arrow_Lake_(microprocessor)' },
  wikiRaptorLake: { name: 'Wikipedia — Raptor Lake', url: 'https://en.wikipedia.org/wiki/Raptor_Lake' },
  wikiAlderLake: { name: 'Wikipedia — Alder Lake', url: 'https://en.wikipedia.org/wiki/Alder_Lake' },
  wikiRocketLake: { name: 'Wikipedia — Rocket Lake', url: 'https://en.wikipedia.org/wiki/Rocket_Lake' },
  wikiCometLake: { name: 'Wikipedia — Comet Lake', url: 'https://en.wikipedia.org/wiki/Comet_Lake' },
  wikiCoffeeLake: { name: 'Wikipedia — Coffee Lake', url: 'https://en.wikipedia.org/wiki/Coffee_Lake' },
  wikiSandyBridge: { name: 'Wikipedia — Sandy Bridge', url: 'https://en.wikipedia.org/wiki/Sandy_Bridge' },
  wikiSapphireRapids: { name: 'Wikipedia — Sapphire Rapids', url: 'https://en.wikipedia.org/wiki/Sapphire_Rapids' },
  wikiEmeraldRapids: { name: 'Wikipedia — Emerald Rapids', url: 'https://en.wikipedia.org/wiki/Emerald_Rapids' },
  wikiGraniteRapids: { name: 'Wikipedia — Granite Rapids', url: 'https://en.wikipedia.org/wiki/Granite_Rapids' },
  wikiSierraForest: { name: 'Wikipedia — Sierra Forest', url: 'https://en.wikipedia.org/wiki/Sierra_Forest' },
  // Fichas de Intel: «Memory Types: Up to DDR5 5600 MT/s, Up to DDR4 3200 MT/s»
  arkI914900K: { name: 'Intel — Core i9-14900K (specifications)', url: 'https://www.intel.com/content/www/us/en/products/sku/236773/intel-core-i9-processor-14900k-36m-cache-up-to-6-00-ghz/specifications.html' },
  arkI714700K: { name: 'Intel — Core i7-14700K (specifications)', url: 'https://www.intel.com/content/www/us/en/products/sku/236783/intel-core-i7-processor-14700k-33m-cache-up-to-5-60-ghz/specifications.html' },
  arkI514600K: { name: 'Intel — Core i5-14600K (specifications)', url: 'https://www.intel.com/content/www/us/en/products/sku/236799/intel-core-i5-processor-14600k-24m-cache-up-to-5-30-ghz/specifications.html' },
  // Fase M («Mi PC»): sin gráficos integrados en la ficha; precio recomendado 294 $ (bandeja) y 304 $ (caja)
  arkI514600KF: { name: 'Intel — Core i5-14600KF (specifications)', url: 'https://www.intel.com/content/www/us/en/products/sku/236778/intel-core-i5-processor-14600kf-24m-cache-up-to-5-30-ghz/specifications.html' }
};

// Plataformas: el tipo de memoria que admite cada zócalo (para la compatibilidad CPU, placa y RAM).
// LGA 1700 admite DDR4 o DDR5 según la placa (Alder Lake y Raptor Lake funcionan con las dos).
const CPU_PLATFORMS = {
  'AM5': { brand: 'amd', memory: ['DDR5'], segment: 'desktop', src: ['wikiRyzen'] },
  'AM4': { brand: 'amd', memory: ['DDR4'], segment: 'desktop', src: ['wikiRyzen'] },
  'LGA 1851': { brand: 'intel', memory: ['DDR5'], segment: 'desktop', src: ['wikiArrowLake'] },
  'LGA 1700': { brand: 'intel', memory: ['DDR5', 'DDR4'], segment: 'desktop', src: ['wikiAlderLake', 'wikiRaptorLake'] },
  'LGA 1200': { brand: 'intel', memory: ['DDR4'], segment: 'desktop', src: ['wikiCometLake', 'wikiRocketLake'] },
  'LGA 1151': { brand: 'intel', memory: ['DDR4'], segment: 'desktop', src: ['wikiCoffeeLake'] },
  'LGA 1155': { brand: 'intel', memory: ['DDR3'], segment: 'desktop', src: ['wikiSandyBridge'] },
  'sTR5': { brand: 'amd', memory: ['DDR5'], segment: 'workstation', src: ['wikiThreadripper'] },
  'sTRX4': { brand: 'amd', memory: ['DDR4'], segment: 'workstation', src: ['wikiThreadripper'] },
  'LGA 4677': { brand: 'intel', memory: ['DDR5'], segment: 'workstation', src: ['wikiSapphireRapids', 'wikiEmeraldRapids'] },
  'SP5': { brand: 'amd', memory: ['DDR5'], segment: 'server', src: ['wikiEpyc'] },
  'SP3': { brand: 'amd', memory: ['DDR4'], segment: 'server', src: ['wikiEpyc'] },
  'LGA 7529': { brand: 'intel', memory: ['DDR5'], segment: 'server', src: ['wikiGraniteRapids'] },
  'LGA 4710': { brand: 'intel', memory: ['DDR5'], segment: 'server', src: ['wikiSierraForest'] }
};

// Escritorio (gaming y uso general)
const DESKTOP_CPUS = [
  // AMD Ryzen 9000 (Zen 5 / Granite Ridge, AM5)
  { brand: 'amd', name: 'Ryzen 9 9950X3D', arch: 'Zen 5 / Granite Ridge', year: 2025, launch: '2025-03', cores: 16, threads: 32, base: 4.3, boost: 5.7, l2: 16, l3: 128, tdp: 170, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 699, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 9950X', arch: 'Zen 5 / Granite Ridge', year: 2024, launch: '2024-08', cores: 16, threads: 32, base: 4.3, boost: 5.7, l2: 16, l3: 64, tdp: 170, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 649, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 9900X3D', arch: 'Zen 5 / Granite Ridge', year: 2025, launch: '2025-03', cores: 12, threads: 24, base: 4.4, boost: 5.5, l2: 12, l3: 128, tdp: 120, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 599, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 9900X', arch: 'Zen 5 / Granite Ridge', year: 2024, launch: '2024-08', cores: 12, threads: 24, base: 4.4, boost: 5.6, l2: 12, l3: 64, tdp: 120, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 499, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 9800X3D', arch: 'Zen 5 / Granite Ridge', year: 2024, launch: '2024-11', cores: 8, threads: 16, base: 4.7, boost: 5.2, l2: 8, l3: 96, tdp: 120, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 479, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 9700X', arch: 'Zen 5 / Granite Ridge', year: 2024, launch: '2024-08', cores: 8, threads: 16, base: 3.8, boost: 5.5, l2: 8, l3: 32, tdp: 65, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 359, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 9600X', arch: 'Zen 5 / Granite Ridge', year: 2024, launch: '2024-08', cores: 6, threads: 12, base: 3.9, boost: 5.4, l2: 6, l3: 32, tdp: 65, socket: 'AM5', mem: ['DDR5-5600'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 279, src: ['wikiRyzen'] },
  // AMD Ryzen 8000G (Zen 4 / Phoenix, AM5): procesadores con gráficos integrados potentes
  { brand: 'amd', name: 'Ryzen 7 8700G', arch: 'Zen 4 / Phoenix', year: 2024, launch: '2024-01', cores: 8, threads: 16, base: 4.2, boost: 5.1, l2: 8, l3: 16, tdp: 65, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon 780M', msrp: 329, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 8600G', arch: 'Zen 4 / Phoenix', year: 2024, launch: '2024-01', cores: 6, threads: 12, base: 4.3, boost: 5.0, l2: 6, l3: 16, tdp: 65, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon 760M', msrp: 229, src: ['wikiRyzen'] },
  // AMD Ryzen 7000 (Zen 4 / Raphael, AM5)
  { brand: 'amd', name: 'Ryzen 9 7950X3D', arch: 'Zen 4 / Raphael', year: 2023, launch: '2023-02', cores: 16, threads: 32, base: 4.2, boost: 5.7, l2: 16, l3: 128, tdp: 120, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 699, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 7950X', arch: 'Zen 4 / Raphael', year: 2022, launch: '2022-09', cores: 16, threads: 32, base: 4.5, boost: 5.7, l2: 16, l3: 64, tdp: 170, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 699, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 7900X', arch: 'Zen 4 / Raphael', year: 2022, launch: '2022-09', cores: 12, threads: 24, base: 4.7, boost: 5.6, l2: 12, l3: 64, tdp: 170, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 549, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 7800X3D', arch: 'Zen 4 / Raphael', year: 2023, launch: '2023-04', cores: 8, threads: 16, base: 4.2, boost: 5.0, l2: 8, l3: 96, tdp: 120, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 449, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 7700X', arch: 'Zen 4 / Raphael', year: 2022, launch: '2022-09', cores: 8, threads: 16, base: 4.5, boost: 5.4, l2: 8, l3: 32, tdp: 105, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 399, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 7600X', arch: 'Zen 4 / Raphael', year: 2022, launch: '2022-09', cores: 6, threads: 12, base: 4.7, boost: 5.3, l2: 6, l3: 32, tdp: 105, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 299, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 7600', arch: 'Zen 4 / Raphael', year: 2023, launch: '2023-01', cores: 6, threads: 12, base: 3.8, boost: 5.1, l2: 6, l3: 32, tdp: 65, socket: 'AM5', mem: ['DDR5-5200'], memCh: 2, igpu: 'Radeon (2 CU)', msrp: 229, src: ['wikiRyzen'] },
  // AMD Ryzen 5000 (Zen 3 / Vermeer, AM4)
  { brand: 'amd', name: 'Ryzen 9 5950X', arch: 'Zen 3 / Vermeer', year: 2020, launch: '2020-11', cores: 16, threads: 32, base: 3.4, boost: 4.9, l2: 8, l3: 64, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 799, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 9 5900X', arch: 'Zen 3 / Vermeer', year: 2020, launch: '2020-11', cores: 12, threads: 24, base: 3.7, boost: 4.8, l2: 6, l3: 64, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 549, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 5800X3D', arch: 'Zen 3 / Vermeer', year: 2022, launch: '2022-04', cores: 8, threads: 16, base: 3.4, boost: 4.5, l2: 4, l3: 96, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 449, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 5800X', arch: 'Zen 3 / Vermeer', year: 2020, launch: '2020-11', cores: 8, threads: 16, base: 3.8, boost: 4.7, l2: 4, l3: 32, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 449, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 5700X3D', arch: 'Zen 3 / Vermeer', year: 2024, launch: '2024-01', cores: 8, threads: 16, base: 3.0, boost: 4.1, l2: 4, l3: 96, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 249, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 5600X', arch: 'Zen 3 / Vermeer', year: 2020, launch: '2020-11', cores: 6, threads: 12, base: 3.7, boost: 4.6, l2: 3, l3: 32, tdp: 65, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 299, src: ['wikiRyzen'] },
  // AMD Ryzen 3000 (Zen 2 / Matisse, AM4) y Ryzen 1000 (Zen / Summit Ridge, AM4)
  { brand: 'amd', name: 'Ryzen 9 3900X', arch: 'Zen 2 / Matisse', year: 2019, launch: '2019-07', cores: 12, threads: 24, base: 3.8, boost: 4.6, l2: 6, l3: 64, tdp: 105, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 499, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 3700X', arch: 'Zen 2 / Matisse', year: 2019, launch: '2019-07', cores: 8, threads: 16, base: 3.6, boost: 4.4, l2: 4, l3: 32, tdp: 65, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 329, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 3600', arch: 'Zen 2 / Matisse', year: 2019, launch: '2019-07', cores: 6, threads: 12, base: 3.6, boost: 4.2, l2: 3, l3: 32, tdp: 65, socket: 'AM4', mem: ['DDR4-3200'], memCh: 2, igpu: 'none', msrp: 199, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 7 1800X', arch: 'Zen / Summit Ridge', year: 2017, launch: '2017-03', cores: 8, threads: 16, base: 3.6, boost: 4.0, l2: 4, l3: 16, tdp: 95, socket: 'AM4', mem: ['DDR4-2666'], memCh: 2, igpu: 'none', msrp: 499, src: ['wikiRyzen'] },
  { brand: 'amd', name: 'Ryzen 5 1600', arch: 'Zen / Summit Ridge', year: 2017, launch: '2017-04', cores: 6, threads: 12, base: 3.2, boost: 3.6, l2: 3, l3: 16, tdp: 65, socket: 'AM4', mem: ['DDR4-2666'], memCh: 2, igpu: 'none', msrp: 219, src: ['wikiRyzen'] },
  // Intel Core Ultra 200S (Arrow Lake, LGA 1851): sin Hyper-Threading
  { brand: 'intel', name: 'Core Ultra 9 285K', arch: 'Arrow Lake', year: 2024, launch: '2024-10', cores: 24, threads: 24, p: 8, e: 16, base: 3.7, boost: 5.7, l3: 36, tdp: 125, maxPower: 250, socket: 'LGA 1851', mem: ['DDR5-5600'], memCh: 2, igpu: 'Arc (4 Xe)', msrp: 589, src: ['wikiArrowLake'] },
  { brand: 'intel', name: 'Core Ultra 7 265K', arch: 'Arrow Lake', year: 2024, launch: '2024-10', cores: 20, threads: 20, p: 8, e: 12, base: 3.9, boost: 5.5, l3: 30, tdp: 125, maxPower: 250, socket: 'LGA 1851', mem: ['DDR5-5600'], memCh: 2, igpu: 'Arc (4 Xe)', msrp: 394, src: ['wikiArrowLake'] },
  { brand: 'intel', name: 'Core Ultra 5 245K', arch: 'Arrow Lake', year: 2024, launch: '2024-10', cores: 14, threads: 14, p: 6, e: 8, base: 4.2, boost: 5.2, l3: 24, tdp: 125, maxPower: 159, socket: 'LGA 1851', mem: ['DDR5-5600'], memCh: 2, igpu: 'Arc (4 Xe)', msrp: 309, src: ['wikiArrowLake'] },
  // Intel 14.ª generación (Raptor Lake Refresh, LGA 1700). Los K admiten también DDR4-3200 (ficha de Intel);
  // hasta la Fase 2 solo constaba DDR5-5600
  { brand: 'intel', name: 'Core i9-14900K', arch: 'Raptor Lake Refresh', year: 2023, launch: '2023-10', cores: 24, threads: 32, p: 8, e: 16, base: 3.2, boost: 6.0, l3: 36, tdp: 125, maxPower: 253, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 589, src: ['wikiRaptorLake', 'arkI914900K'] },
  { brand: 'intel', name: 'Core i7-14700K', arch: 'Raptor Lake Refresh', year: 2023, launch: '2023-10', cores: 20, threads: 28, p: 8, e: 12, base: 3.4, boost: 5.6, l3: 33, tdp: 125, maxPower: 253, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 409, src: ['wikiRaptorLake', 'arkI714700K'] },
  { brand: 'intel', name: 'Core i5-14600K', arch: 'Raptor Lake Refresh', year: 2023, launch: '2023-10', cores: 14, threads: 20, p: 6, e: 8, base: 3.5, boost: 5.3, l3: 24, tdp: 125, maxPower: 181, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: null, msrp: 319, src: ['wikiRaptorLake', 'arkI514600K'] },
  { brand: 'intel', name: 'Core i5-14600KF', arch: 'Raptor Lake Refresh', year: 2023, launch: '2023-10', cores: 14, threads: 20, p: 6, e: 8, base: 3.5, boost: 5.3, l3: 24, tdp: 125, maxPower: 181, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: 'none', msrp: 294, src: ['wikiRaptorLake', 'arkI514600KF'] },
  { brand: 'intel', name: 'Core i5-14400', arch: 'Raptor Lake Refresh', year: 2024, launch: '2024-01', cores: 10, threads: 16, p: 6, e: 4, base: 2.5, boost: 4.7, l3: 20, tdp: 65, maxPower: 148, socket: 'LGA 1700', mem: ['DDR5-4800', 'DDR4-3200'], memCh: 2, igpu: 'UHD 730', msrp: 221, src: ['wikiRaptorLake'] },
  // Intel 13.ª generación (Raptor Lake, LGA 1700)
  { brand: 'intel', name: 'Core i9-13900K', arch: 'Raptor Lake', year: 2022, launch: '2022-10', cores: 24, threads: 32, p: 8, e: 16, base: 3.0, boost: 5.8, l3: 36, tdp: 125, maxPower: 253, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 589, src: ['wikiRaptorLake'] },
  { brand: 'intel', name: 'Core i7-13700K', arch: 'Raptor Lake', year: 2022, launch: '2022-10', cores: 16, threads: 24, p: 8, e: 8, base: 3.4, boost: 5.4, l3: 30, tdp: 125, maxPower: 253, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 409, src: ['wikiRaptorLake'] },
  { brand: 'intel', name: 'Core i5-13600K', arch: 'Raptor Lake', year: 2022, launch: '2022-10', cores: 14, threads: 20, p: 6, e: 8, base: 3.5, boost: 5.1, l3: 24, tdp: 125, maxPower: 181, socket: 'LGA 1700', mem: ['DDR5-5600', 'DDR4-3200'], memCh: 2, igpu: null, msrp: 319, src: ['wikiRaptorLake'] },
  { brand: 'intel', name: 'Core i5-13400', arch: 'Raptor Lake', year: 2023, launch: '2023-01', cores: 10, threads: 16, p: 6, e: 4, base: 2.5, boost: 4.6, l3: 20, tdp: 65, maxPower: 148, socket: 'LGA 1700', mem: ['DDR5-4800', 'DDR4-3200'], memCh: 2, igpu: 'UHD 730', msrp: 221, src: ['wikiRaptorLake'] },
  // Intel 12.ª generación (Alder Lake, LGA 1700): estreno de los núcleos híbridos
  { brand: 'intel', name: 'Core i9-12900K', arch: 'Alder Lake', year: 2021, launch: '2021-11', cores: 16, threads: 24, p: 8, e: 8, base: 3.2, boost: 5.2, l3: 30, tdp: 125, maxPower: 241, socket: 'LGA 1700', mem: ['DDR5-4800', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 589, src: ['wikiAlderLake'] },
  { brand: 'intel', name: 'Core i7-12700K', arch: 'Alder Lake', year: 2021, launch: '2021-11', cores: 12, threads: 20, p: 8, e: 4, base: 3.6, boost: 5.0, l3: 25, tdp: 125, maxPower: 190, socket: 'LGA 1700', mem: ['DDR5-4800', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 409, src: ['wikiAlderLake'] },
  { brand: 'intel', name: 'Core i5-12600K', arch: 'Alder Lake', year: 2021, launch: '2021-11', cores: 10, threads: 16, p: 6, e: 4, base: 3.7, boost: 4.9, l3: 20, tdp: 125, maxPower: 150, socket: 'LGA 1700', mem: ['DDR5-4800', 'DDR4-3200'], memCh: 2, igpu: 'UHD 770', msrp: 289, src: ['wikiAlderLake'] },
  // Intel 11.ª, 10.ª, 9.ª y 8.ª generación y Sandy Bridge (sin núcleos híbridos)
  { brand: 'intel', name: 'Core i9-11900K', arch: 'Rocket Lake', year: 2021, launch: '2021-03', cores: 8, threads: 16, base: 3.5, boost: 5.3, l3: 16, tdp: 125, socket: 'LGA 1200', mem: ['DDR4-3200'], memCh: 2, igpu: 'UHD 750', msrp: 539, src: ['wikiRocketLake'] },
  { brand: 'intel', name: 'Core i9-10900K', arch: 'Comet Lake', year: 2020, launch: null, cores: 10, threads: 20, base: 3.7, boost: 5.3, l3: 20, tdp: 125, socket: 'LGA 1200', mem: ['DDR4-2933'], memCh: 2, igpu: 'UHD 630', msrp: 488, src: ['wikiCometLake'] },
  { brand: 'intel', name: 'Core i5-10400', arch: 'Comet Lake', year: 2020, launch: null, cores: 6, threads: 12, base: 2.9, boost: 4.3, l3: 12, tdp: 65, socket: 'LGA 1200', mem: ['DDR4-2666'], memCh: 2, igpu: 'UHD 630', msrp: 182, src: ['wikiCometLake'] },
  { brand: 'intel', name: 'Core i9-9900K', arch: 'Coffee Lake', year: 2018, launch: null, cores: 8, threads: 16, base: 3.6, boost: 5.0, l3: 16, tdp: 95, socket: 'LGA 1151', mem: ['DDR4-2666'], memCh: 2, igpu: 'UHD 630', msrp: 488, src: ['wikiCoffeeLake'] },
  { brand: 'intel', name: 'Core i7-8700K', arch: 'Coffee Lake', year: 2017, launch: '2017-10', cores: 6, threads: 12, base: 3.7, boost: 4.7, l3: 12, tdp: 95, socket: 'LGA 1151', mem: ['DDR4-2666'], memCh: 2, igpu: 'UHD 630', msrp: 359, src: ['wikiCoffeeLake'] },
  { brand: 'intel', name: 'Core i7-2600K', arch: 'Sandy Bridge', year: 2011, launch: '2011-01', cores: 4, threads: 8, base: 3.4, boost: 3.8, l3: 8, tdp: 95, socket: 'LGA 1155', mem: ['DDR3-1333'], memCh: 2, igpu: 'HD Graphics 3000', msrp: 317, src: ['wikiSandyBridge'] }
];

// Workstation (estaciones de trabajo): muchos núcleos, más canales de memoria y más líneas PCIe.
// Los Threadripper PRO 7995WX y 7985WX y el 7980X no tienen precio: la tabla lo marca «cita requerida».
const WORKSTATION_CPUS = [
  { brand: 'amd', name: 'Threadripper PRO 9995WX', arch: 'Zen 5 / Shimada Peak', year: 2025, launch: '2025-07', cores: 96, threads: 192, base: 2.5, boost: 5.4, l3: 384, tdp: 350, socket: 'sTR5', mem: ['DDR5-6400'], memCh: 8, pcie: '128 × PCIe 5.0', msrp: 11699, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper PRO 9985WX', arch: 'Zen 5 / Shimada Peak', year: 2025, launch: '2025-07', cores: 64, threads: 128, base: 3.2, boost: 5.4, l3: 256, tdp: 350, socket: 'sTR5', mem: ['DDR5-6400'], memCh: 8, pcie: '128 × PCIe 5.0', msrp: 7999, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 9980X', arch: 'Zen 5 / Shimada Peak', year: 2025, launch: '2025-07', cores: 64, threads: 128, base: 3.2, boost: 5.4, l3: 256, tdp: 350, socket: 'sTR5', mem: ['DDR5-6400'], memCh: 4, pcie: '80 × PCIe 5.0', msrp: 4999, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 9970X', arch: 'Zen 5 / Shimada Peak', year: 2025, launch: '2025-07', cores: 32, threads: 64, base: 4.0, boost: 5.4, l3: 128, tdp: 350, socket: 'sTR5', mem: ['DDR5-6400'], memCh: 4, pcie: '80 × PCIe 5.0', msrp: 2499, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 9960X', arch: 'Zen 5 / Shimada Peak', year: 2025, launch: '2025-07', cores: 24, threads: 48, base: 4.2, boost: 5.4, l3: 128, tdp: 350, socket: 'sTR5', mem: ['DDR5-6400'], memCh: 4, pcie: '80 × PCIe 5.0', msrp: 1499, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper PRO 7995WX', arch: 'Zen 4 / Storm Peak', year: 2023, launch: '2023-11', cores: 96, threads: 192, base: 2.5, boost: 5.1, l3: 384, tdp: 350, socket: 'sTR5', mem: ['DDR5-5200'], memCh: 8, pcie: '128 × PCIe 5.0', msrp: null, priceNote: 'pending', src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper PRO 7985WX', arch: 'Zen 4 / Storm Peak', year: 2023, launch: '2023-11', cores: 64, threads: 128, base: 3.2, boost: 5.1, l3: 256, tdp: 350, socket: 'sTR5', mem: ['DDR5-5200'], memCh: 8, pcie: '128 × PCIe 5.0', msrp: null, priceNote: 'pending', src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 7980X', arch: 'Zen 4 / Storm Peak', year: 2023, launch: '2023-11', cores: 64, threads: 128, base: 3.2, boost: 5.1, l3: 256, tdp: 350, socket: 'sTR5', mem: ['DDR5-5200'], memCh: 4, pcie: '48 × PCIe 5.0 + 24 × PCIe 4.0', msrp: null, priceNote: 'pending', src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 7970X', arch: 'Zen 4 / Storm Peak', year: 2023, launch: '2023-11', cores: 32, threads: 64, base: 4.0, boost: 5.3, l3: 128, tdp: 350, socket: 'sTR5', mem: ['DDR5-5200'], memCh: 4, pcie: '48 × PCIe 5.0 + 24 × PCIe 4.0', msrp: 2499, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 7960X', arch: 'Zen 4 / Storm Peak', year: 2023, launch: '2023-11', cores: 24, threads: 48, base: 4.2, boost: 5.3, l3: 128, tdp: 350, socket: 'sTR5', mem: ['DDR5-5200'], memCh: 4, pcie: '48 × PCIe 5.0 + 24 × PCIe 4.0', msrp: 1499, src: ['wikiThreadripper'] },
  { brand: 'amd', name: 'Threadripper 3990X', arch: 'Zen 2 / Castle Peak', year: 2020, launch: '2020-02', cores: 64, threads: 128, base: 2.9, boost: 4.3, l3: 256, tdp: 280, socket: 'sTRX4', mem: ['DDR4-3200'], memCh: 4, pcie: '64 × PCIe 4.0', msrp: 3990, src: ['wikiThreadripper'] },
  // Xeon W: la tabla da el zócalo (LGA 4677) y las líneas PCIe por familia; la fecha, por serie
  { brand: 'intel', name: 'Xeon w9-3595X', arch: 'Sapphire Rapids', year: null, launch: null, cores: 60, threads: 120, base: 2.0, boost: 4.8, l3: 112.5, tdp: 385, maxPower: 462, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 8, pcie: '≤ 112 × PCIe 5.0', msrp: 5889, src: ['wikiSapphireRapids'] },
  { brand: 'intel', name: 'Xeon w9-3495X', arch: 'Sapphire Rapids', year: 2023, launch: '2023-02', cores: 56, threads: 112, base: 1.9, boost: 4.8, l3: 105, tdp: 350, maxPower: 420, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 8, pcie: '≤ 112 × PCIe 5.0', msrp: 5889, src: ['wikiSapphireRapids'] },
  { brand: 'intel', name: 'Xeon w7-3465X', arch: 'Sapphire Rapids', year: 2023, launch: '2023-02', cores: 28, threads: 56, base: 2.5, boost: 4.8, l3: 75, tdp: 300, maxPower: 360, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 8, pcie: '≤ 112 × PCIe 5.0', msrp: 2889, src: ['wikiSapphireRapids'] },
  { brand: 'intel', name: 'Xeon w7-2495X', arch: 'Sapphire Rapids', year: 2023, launch: '2023-02', cores: 24, threads: 48, base: 2.5, boost: 4.8, l3: 45, tdp: 225, maxPower: 270, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 4, pcie: '≤ 64 × PCIe 5.0', msrp: 2189, src: ['wikiSapphireRapids'] },
  { brand: 'intel', name: 'Xeon w5-2455X', arch: 'Sapphire Rapids', year: 2023, launch: '2023-02', cores: 12, threads: 24, base: 3.2, boost: 4.6, l3: 30, tdp: 200, maxPower: 240, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 4, pcie: '≤ 64 × PCIe 5.0', msrp: 1039, src: ['wikiSapphireRapids'] }
];

// Servidor / centro de datos
const SERVER_CPUS = [
  { brand: 'amd', name: 'EPYC 9965', arch: 'Zen 5c / Turin Dense', year: 2024, launch: '2024-10', cores: 192, threads: 384, base: 2.25, boost: 3.7, l3: 384, tdp: 500, socket: 'SP5', mem: ['DDR5-6400'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 14813, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9755', arch: 'Zen 5 / Turin', year: 2024, launch: '2024-10', cores: 128, threads: 256, base: 2.7, boost: 4.1, l3: 512, tdp: 500, socket: 'SP5', mem: ['DDR5-6400'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 12984, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9655', arch: 'Zen 5 / Turin', year: 2024, launch: '2024-10', cores: 96, threads: 192, base: 2.5, boost: 4.5, l3: 384, tdp: 400, socket: 'SP5', mem: ['DDR5-6400'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 11852, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9575F', arch: 'Zen 5 / Turin', year: 2024, launch: '2024-10', cores: 64, threads: 128, base: 3.3, boost: 5.0, l3: 256, tdp: 400, socket: 'SP5', mem: ['DDR5-6400'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 11791, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9684X', arch: 'Zen 4 / Genoa-X', year: 2023, launch: '2023-06', cores: 96, threads: 192, base: 2.55, boost: 3.7, l3: 1152, tdp: 400, socket: 'SP5', mem: ['DDR5-4800'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 14756, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9754', arch: 'Zen 4c / Bergamo', year: 2023, launch: '2023-06', cores: 128, threads: 256, base: 2.25, boost: 3.1, l3: 256, tdp: 360, socket: 'SP5', mem: ['DDR5-4800'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 11900, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9654', arch: 'Zen 4 / Genoa', year: 2022, launch: '2022-11', cores: 96, threads: 192, base: 2.4, boost: 3.7, l3: 384, tdp: 360, socket: 'SP5', mem: ['DDR5-4800'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 11805, src: ['wikiEpyc'] },
  { brand: 'amd', name: 'EPYC 9554', arch: 'Zen 4 / Genoa', year: 2022, launch: '2022-11', cores: 64, threads: 128, base: 3.1, boost: 3.75, l3: 256, tdp: 360, socket: 'SP5', mem: ['DDR5-4800'], memCh: 12, pcie: '128 × PCIe 5.0', msrp: 9087, src: ['wikiEpyc'] },
  // L3 del 7763: 32 MB por CCX con 8 CCX (8 núcleos cada uno en Zen 3) = 256 MB
  { brand: 'amd', name: 'EPYC 7763', arch: 'Zen 3 / Milan', year: 2021, launch: '2021-03', cores: 64, threads: 128, base: 2.45, boost: 3.4, l3: 256, tdp: 280, socket: 'SP3', mem: ['DDR4-3200'], memCh: 8, pcie: '128 × PCIe 4.0', msrp: 7890, src: ['wikiEpyc'] },
  { brand: 'intel', name: 'Xeon 6980P', arch: 'Granite Rapids', year: 2024, launch: '2024-09', cores: 128, threads: 256, base: 2.0, boost: 3.9, l3: 504, tdp: 500, socket: 'LGA 7529', mem: ['DDR5-6400'], memCh: 12, pcie: '136 × PCIe 5.0', msrp: 17800, src: ['wikiGraniteRapids'] },
  // 6780E: la única cifra publicada es el precio recomendado a 27/02/2025, no el de lanzamiento
  { brand: 'intel', name: 'Xeon 6780E', arch: 'Sierra Forest', year: 2024, launch: '2024-06', cores: 144, threads: 144, base: 2.2, boost: 3.0, l3: 108, tdp: 330, socket: 'LGA 4710', mem: ['DDR5-6400'], memCh: 8, pcie: '88 × PCIe 5.0', msrp: null, priceNote: 'no-official', later: { usd: 8513, date: '2025-02-27' }, src: ['wikiSierraForest'] },
  { brand: 'intel', name: 'Xeon Platinum 8592+', arch: 'Emerald Rapids', year: 2023, launch: '2023-12', cores: 64, threads: 128, base: 1.9, boost: 3.9, l3: 320, tdp: 350, socket: 'LGA 4677', mem: ['DDR5-5600'], memCh: 8, pcie: '80 × PCIe 5.0', msrp: 11600, src: ['wikiEmeraldRapids'] },
  { brand: 'intel', name: 'Xeon Platinum 8490H', arch: 'Sapphire Rapids', year: 2023, launch: '2023-01', cores: 60, threads: 120, base: 1.9, boost: 3.5, l3: 112.5, tdp: 350, socket: 'LGA 4677', mem: ['DDR5-4800'], memCh: 8, pcie: '80 × PCIe 5.0', msrp: 17000, src: ['wikiSapphireRapids'] }
];

// ===== LÍNEA TEMPORAL DE LAS CPUS =====
const CPU_TIMELINE = [
  { year: '1971', title: 'Intel 4004', desc: {
    es: 'El primer microprocesador comercial: una CPU completa de 4 bits en un solo chip, pensada para una calculadora.',
    en: 'The first commercial microprocessor: a complete 4-bit CPU on a single chip, designed for a calculator.',
    fr: 'Le premier microprocesseur commercial : un processeur 4 bits complet sur une seule puce, conçu pour une calculatrice.',
    de: 'Der erste kommerzielle Mikroprozessor: eine vollständige 4-Bit-CPU auf einem einzigen Chip, entwickelt für einen Taschenrechner.',
    it: 'Il primo microprocessore commerciale: una CPU completa a 4 bit su un solo chip, pensata per una calcolatrice.',
    ru: 'Первый коммерческий микропроцессор: полноценный 4-битный процессор на одном кристалле, созданный для калькулятора.' } },
  { year: '1978', title: 'Intel 8086', desc: {
    es: 'Nace la arquitectura x86, la que siguen usando hoy los PC de Intel y AMD.',
    en: 'The x86 architecture is born — the one Intel and AMD PCs still use today.',
    fr: 'Naissance de l’architecture x86, celle qu’utilisent encore aujourd’hui les PC d’Intel et d’AMD.',
    de: 'Die x86-Architektur entsteht – die, die PCs von Intel und AMD bis heute verwenden.',
    it: 'Nasce l’architettura x86, quella che i PC Intel e AMD usano ancora oggi.',
    ru: 'Рождается архитектура x86, на которой до сих пор работают ПК с процессорами Intel и AMD.' } },
  { year: '1985', title: 'Intel 80386', desc: {
    es: 'El x86 pasa a 32 bits y con él llegan la memoria virtual y la multitarea moderna en el PC.',
    en: 'x86 goes 32-bit, bringing virtual memory and modern multitasking to the PC.',
    fr: 'Le x86 passe à 32 bits, apportant la mémoire virtuelle et le multitâche moderne au PC.',
    de: 'x86 wird 32-bittig und bringt virtuellen Speicher und modernes Multitasking auf den PC.',
    it: 'L’x86 passa a 32 bit e porta sul PC la memoria virtuale e il multitasking moderno.',
    ru: 'x86 становится 32-битной, а вместе с ней на ПК приходят виртуальная память и современная многозадачность.' } },
  { year: '1993', title: 'Intel Pentium', desc: {
    es: 'El primer x86 superescalar: ejecuta dos instrucciones a la vez.',
    en: 'The first superscalar x86: it executes two instructions at once.',
    fr: 'Le premier x86 superscalaire : il exécute deux instructions à la fois.',
    de: 'Der erste superskalare x86: Er führt zwei Befehle gleichzeitig aus.',
    it: 'Il primo x86 superscalare: esegue due istruzioni alla volta.',
    ru: 'Первый суперскалярный x86: выполняет две инструкции одновременно.' } },
  { year: '2000', title: 'AMD Athlon 1 GHz', desc: {
    es: 'AMD gana la carrera del gigahercio: el primer x86 a 1 GHz para el PC.',
    en: 'AMD wins the gigahertz race: the first 1 GHz x86 for the PC.',
    fr: 'AMD remporte la course au gigahertz : le premier x86 à 1 GHz pour PC.',
    de: 'AMD gewinnt das Gigahertz-Rennen: der erste x86 mit 1 GHz für den PC.',
    it: 'AMD vince la corsa al gigahertz: il primo x86 a 1 GHz per PC.',
    ru: 'AMD выигрывает гонку за гигагерц: первый x86 для ПК с частотой 1 ГГц.' } },
  { year: '2003', title: 'AMD Athlon 64 / Opteron', desc: {
    es: 'AMD lleva el x86 a 64 bits (AMD64) sin romper la compatibilidad; Intel acaba adoptándolo.',
    en: 'AMD takes x86 to 64 bits (AMD64) without breaking compatibility; Intel ends up adopting it.',
    fr: 'AMD fait passer le x86 en 64 bits (AMD64) sans rompre la compatibilité ; Intel finit par l’adopter.',
    de: 'AMD bringt x86 auf 64 Bit (AMD64), ohne die Kompatibilität zu brechen; Intel übernimmt es schließlich.',
    it: 'AMD porta l’x86 a 64 bit (AMD64) senza rompere la compatibilità; Intel finisce per adottarlo.',
    ru: 'AMD переводит x86 на 64 бита (AMD64) без потери совместимости; в итоге Intel перенимает это решение.' } },
  { year: '2005', title: 'Athlon 64 X2 / Pentium D', desc: {
    es: 'Los primeros procesadores de doble núcleo para el PC de casa: empieza la era multinúcleo.',
    en: 'The first dual-core processors for home PCs: the multi-core era begins.',
    fr: 'Les premiers processeurs double cœur pour le PC familial : l’ère multicœur commence.',
    de: 'Die ersten Doppelkernprozessoren für Heim-PCs: Die Mehrkern-Ära beginnt.',
    it: 'I primi processori dual core per il PC di casa: inizia l’era multicore.',
    ru: 'Первые двухъядерные процессоры для домашних ПК: начинается многоядерная эпоха.' } },
  { year: '2006', title: 'Intel Core 2', desc: {
    es: 'Intel abandona la carrera de los gigahercios por la eficiencia: más trabajo por ciclo y menos consumo.',
    en: 'Intel drops the gigahertz race for efficiency: more work per clock and lower power.',
    fr: 'Intel abandonne la course aux gigahertz pour l’efficacité : plus de travail par cycle et moins de consommation.',
    de: 'Intel gibt das Gigahertz-Rennen zugunsten der Effizienz auf: mehr Arbeit pro Takt bei weniger Verbrauch.',
    it: 'Intel abbandona la corsa ai gigahertz per l’efficienza: più lavoro per ciclo e meno consumi.',
    ru: 'Intel отказывается от гонки гигагерц в пользу эффективности: больше работы за такт и меньшее энергопотребление.' } },
  { year: '2008', title: 'Intel Core i7 (Nehalem)', desc: {
    es: 'El controlador de memoria pasa al procesador y llega Turbo Boost, que sube la frecuencia cuando hay margen.',
    en: 'The memory controller moves into the processor and Turbo Boost arrives, raising clocks when there is headroom.',
    fr: 'Le contrôleur mémoire passe dans le processeur et Turbo Boost arrive, augmentant la fréquence quand il y a de la marge.',
    de: 'Der Speichercontroller wandert in den Prozessor, und Turbo Boost erhöht den Takt, wenn Spielraum besteht.',
    it: 'Il controller di memoria passa nel processore e arriva Turbo Boost, che alza la frequenza quando c’è margine.',
    ru: 'Контроллер памяти переезжает в процессор, а Turbo Boost повышает частоту, когда есть запас.' } },
  { year: '2011', title: 'Intel Sandy Bridge', desc: {
    es: 'Gráficos integrados en el mismo chip que los núcleos; el i7-2600K se convierte en un clásico.',
    en: 'Integrated graphics on the same die as the cores; the i7-2600K becomes a classic.',
    fr: 'Graphismes intégrés sur la même puce que les cœurs ; le i7-2600K devient un classique.',
    de: 'Integrierte Grafik auf demselben Chip wie die Kerne; der i7-2600K wird zum Klassiker.',
    it: 'Grafica integrata sullo stesso chip dei core; l’i7-2600K diventa un classico.',
    ru: 'Встроенная графика на одном кристалле с ядрами; i7-2600K становится классикой.' } },
  { year: '2017', title: 'AMD Ryzen (Zen)', desc: {
    es: 'AMD vuelve a la primera línea con ocho núcleos y dieciséis hilos al alcance del PC doméstico.',
    en: 'AMD returns to the front line with eight cores and sixteen threads within reach of home PCs.',
    fr: 'AMD revient au premier plan avec huit cœurs et seize threads à la portée du PC familial.',
    de: 'AMD kehrt mit acht Kernen und sechzehn Threads für den Heim-PC an die Spitze zurück.',
    it: 'AMD torna in prima linea con otto core e sedici thread alla portata del PC di casa.',
    ru: 'AMD возвращается в лидеры: восемь ядер и шестнадцать потоков становятся доступны домашним ПК.' } },
  { year: '2019', title: 'AMD Zen 2 (Ryzen 3000)', desc: {
    es: 'Los chiplets llegan al escritorio: núcleos en chips de 7 nm y la entrada/salida en un chip aparte.',
    en: 'Chiplets reach the desktop: cores on 7 nm dies and input/output on a separate chip.',
    fr: 'Les chiplets arrivent sur le bureau : les cœurs sur des puces 7 nm et les entrées/sorties sur une puce à part.',
    de: 'Chiplets erreichen den Desktop: Kerne auf 7-nm-Chips, Ein- und Ausgabe auf einem eigenen Chip.',
    it: 'I chiplet arrivano sul desktop: core su chip a 7 nm e input/output su un chip separato.',
    ru: 'Чиплеты приходят в настольные ПК: ядра на 7-нм кристаллах, ввод-вывод — на отдельном кристалле.' } },
  { year: '2021', title: 'Intel Alder Lake', desc: {
    es: 'Núcleos híbridos en el escritorio: núcleos de rendimiento (P) y de eficiencia (E) en el mismo procesador.',
    en: 'Hybrid cores on the desktop: performance (P) and efficiency (E) cores in the same processor.',
    fr: 'Cœurs hybrides sur le bureau : cœurs de performance (P) et d’efficacité (E) dans le même processeur.',
    de: 'Hybride Kerne auf dem Desktop: Performance- (P) und Effizienzkerne (E) im selben Prozessor.',
    it: 'Core ibridi sul desktop: core ad alte prestazioni (P) ed efficienti (E) nello stesso processore.',
    ru: 'Гибридные ядра в настольных ПК: производительные (P) и энергоэффективные (E) ядра в одном процессоре.' } },
  { year: '2022', title: 'AMD Ryzen 7 5800X3D', desc: {
    es: 'Estrena la 3D V-Cache: una capa de caché apilada sobre el chip triplica la L3 y dispara el rendimiento en juegos.',
    en: 'It debuts 3D V-Cache: a cache layer stacked on the die triples the L3 and boosts gaming performance.',
    fr: 'Il inaugure la 3D V-Cache : une couche de cache empilée sur la puce triple le L3 et dope les performances en jeu.',
    de: 'Er führt den 3D V-Cache ein: Eine auf den Chip gestapelte Cache-Schicht verdreifacht den L3 und steigert die Spieleleistung.',
    it: 'Debutta la 3D V-Cache: uno strato di cache impilato sul chip triplica la L3 e fa volare le prestazioni nei giochi.',
    ru: 'Дебют 3D V-Cache: слой кэша, уложенный на кристалл, утраивает L3 и резко повышает игровую производительность.' } },
  { year: '2024', title: 'AMD Zen 5 / Intel Arrow Lake', desc: {
    es: 'Ryzen 9000 frente a Core Ultra 200S. Intel prescinde del Hyper-Threading en su escritorio y pasa a los chiplets.',
    en: 'Ryzen 9000 versus Core Ultra 200S. Intel drops Hyper-Threading on its desktop chips and moves to chiplets.',
    fr: 'Ryzen 9000 contre Core Ultra 200S. Intel renonce à l’Hyper-Threading sur ses processeurs de bureau et passe aux chiplets.',
    de: 'Ryzen 9000 gegen Core Ultra 200S. Intel verzichtet auf dem Desktop auf Hyper-Threading und setzt auf Chiplets.',
    it: 'Ryzen 9000 contro Core Ultra 200S. Intel rinuncia all’Hyper-Threading sul desktop e passa ai chiplet.',
    ru: 'Ryzen 9000 против Core Ultra 200S. Intel отказывается от Hyper-Threading в настольных процессорах и переходит на чиплеты.' } }
];

// ===== SALÓN DE LA FAMA DE LAS CPUS =====
// Sin ilustraciones: cada tarjeta lleva un chip dibujado con CSS (ver .hof-chip en css/style.css)
const CPU_HALL_OF_FAME = [
  { name: 'Intel 4004', year: '1971',
    desc: {
      es: 'Unos 2300 transistores en un chip que cabía en la yema de un dedo. Demostró que una CPU entera podía fabricarse en una sola pieza de silicio.',
      en: 'About 2,300 transistors on a chip that fit on a fingertip. It proved that a whole CPU could be built on a single piece of silicon.',
      fr: 'Environ 2 300 transistors sur une puce qui tenait sur le bout d’un doigt. Il a prouvé qu’un processeur entier pouvait tenir sur un seul morceau de silicium.',
      de: 'Rund 2.300 Transistoren auf einem Chip, der auf eine Fingerkuppe passte. Er bewies, dass eine ganze CPU auf ein einziges Stück Silizium passt.',
      it: 'Circa 2300 transistor su un chip grande quanto un polpastrello. Ha dimostrato che un’intera CPU poteva stare su un unico pezzo di silicio.',
      ru: 'Около 2300 транзисторов на кристалле размером с кончик пальца. Он доказал, что целый процессор можно сделать на одном куске кремния.' },
    impact: { es: 'El origen de todos los procesadores actuales.', en: 'The origin of every modern processor.', fr: 'L’origine de tous les processeurs actuels.', de: 'Der Ursprung aller heutigen Prozessoren.', it: 'L’origine di tutti i processori moderni.', ru: 'Предок всех современных процессоров.' } },
  { name: 'AMD Athlon 64', year: '2003',
    desc: {
      es: 'Llevó los 64 bits al PC sin dejar atrás los programas de 32 bits e integró el controlador de memoria en el procesador.',
      en: 'It brought 64-bit computing to the PC without leaving 32-bit software behind, and integrated the memory controller into the processor.',
      fr: 'Il a apporté le 64 bits au PC sans abandonner les logiciels 32 bits et a intégré le contrôleur mémoire au processeur.',
      de: 'Er brachte 64 Bit auf den PC, ohne 32-Bit-Software zurückzulassen, und integrierte den Speichercontroller in den Prozessor.',
      it: 'Ha portato i 64 bit sul PC senza abbandonare i programmi a 32 bit e ha integrato il controller di memoria nel processore.',
      ru: 'Принёс 64-битные вычисления на ПК, не отказавшись от 32-битных программ, и встроил контроллер памяти в процессор.' },
    impact: { es: 'Su AMD64 es la base del x86 de 64 bits de hoy.', en: 'Its AMD64 is the basis of today’s 64-bit x86.', fr: 'Son AMD64 est la base du x86 64 bits actuel.', de: 'Sein AMD64 ist die Grundlage des heutigen 64-Bit-x86.', it: 'Il suo AMD64 è la base dell’x86 a 64 bit di oggi.', ru: 'Его AMD64 лежит в основе современного 64-битного x86.' } },
  { name: 'Intel Core 2 Duo', year: '2006',
    desc: {
      es: 'Tras la era del Pentium 4, apostó por hacer más trabajo en cada ciclo de reloj en lugar de subir la frecuencia, con mucho menos consumo.',
      en: 'After the Pentium 4 era, it focused on doing more work per clock cycle instead of raising clocks, with far lower power.',
      fr: 'Après l’ère du Pentium 4, il a misé sur plus de travail par cycle d’horloge plutôt que sur la fréquence, avec une consommation bien plus faible.',
      de: 'Nach der Pentium-4-Ära setzte er auf mehr Arbeit pro Takt statt auf höhere Frequenzen – bei deutlich geringerem Verbrauch.',
      it: 'Dopo l’era del Pentium 4, ha puntato a fare più lavoro per ciclo di clock invece di alzare la frequenza, con consumi molto più bassi.',
      ru: 'После эпохи Pentium 4 сделал ставку на больший объём работы за такт вместо роста частоты — при гораздо меньшем энергопотреблении.' },
    impact: { es: 'Fijó el rumbo de la eficiencia que siguen los procesadores de hoy.', en: 'It set the efficiency course today’s processors still follow.', fr: 'Il a fixé le cap de l’efficacité que suivent encore les processeurs actuels.', de: 'Er gab den Effizienzkurs vor, dem Prozessoren bis heute folgen.', it: 'Ha tracciato la rotta dell’efficienza che seguono ancora i processori di oggi.', ru: 'Задал курс на эффективность, которому следуют современные процессоры.' } },
  { name: 'Intel Core i7-2600K', year: '2011',
    desc: {
      es: 'Cuatro núcleos y ocho hilos con el multiplicador desbloqueado: se podía subir mucho de frecuencia y siguió siendo suficiente para jugar durante años.',
      en: 'Four cores and eight threads with an unlocked multiplier: it overclocked very well and stayed good enough for gaming for years.',
      fr: 'Quatre cœurs et huit threads avec un coefficient débloqué : il s’overclockait très bien et est resté suffisant pour jouer pendant des années.',
      de: 'Vier Kerne und acht Threads mit freiem Multiplikator: Er ließ sich stark übertakten und blieb jahrelang spieletauglich.',
      it: 'Quattro core e otto thread con moltiplicatore sbloccato: si overcloccava molto bene ed è rimasto adatto al gaming per anni.',
      ru: 'Четыре ядра и восемь потоков с разблокированным множителем: отлично разгонялся и годами оставался достаточным для игр.' },
    impact: { es: 'Uno de los procesadores más longevos de la historia del PC.', en: 'One of the longest-lived processors in PC history.', fr: 'L’un des processeurs les plus durables de l’histoire du PC.', de: 'Einer der langlebigsten Prozessoren der PC-Geschichte.', it: 'Uno dei processori più longevi della storia del PC.', ru: 'Один из самых долгоживущих процессоров в истории ПК.' } },
  { name: 'AMD Ryzen 7 1800X', year: '2017',
    desc: {
      es: 'La primera CPU con arquitectura Zen: ocho núcleos y dieciséis hilos por una fracción de lo que costaban hasta entonces.',
      en: 'The first Zen-based CPU: eight cores and sixteen threads for a fraction of what they had cost until then.',
      fr: 'Le premier processeur Zen : huit cœurs et seize threads pour une fraction de leur prix d’alors.',
      de: 'Die erste Zen-CPU: acht Kerne und sechzehn Threads zu einem Bruchteil des bis dahin üblichen Preises.',
      it: 'La prima CPU Zen: otto core e sedici thread per una frazione di quanto costavano fino ad allora.',
      ru: 'Первый процессор на архитектуре Zen: восемь ядер и шестнадцать потоков за долю прежней цены.' },
    impact: { es: 'Devolvió la competencia al procesador de escritorio.', en: 'It brought competition back to desktop processors.', fr: 'Il a ramené la concurrence sur les processeurs de bureau.', de: 'Er brachte den Wettbewerb bei Desktop-Prozessoren zurück.', it: 'Ha riportato la concorrenza tra i processori desktop.', ru: 'Вернул конкуренцию на рынок настольных процессоров.' } },
  { name: 'AMD Ryzen 7 5800X3D', year: '2022',
    desc: {
      es: 'Apiló 64 MB de caché sobre el chip de núcleos y alcanzó 96 MB de L3: en muchos juegos superó a procesadores más caros y rápidos.',
      en: 'It stacked 64 MB of cache on top of the core die, reaching 96 MB of L3: in many games it beat pricier, faster-clocked processors.',
      fr: 'Il a empilé 64 Mo de cache sur la puce des cœurs pour atteindre 96 Mo de L3 : dans de nombreux jeux, il a battu des processeurs plus chers et plus rapides.',
      de: 'Er stapelte 64 MB Cache auf den Kern-Chip und kam so auf 96 MB L3: In vielen Spielen schlug er teurere, höher getaktete Prozessoren.',
      it: 'Ha impilato 64 MB di cache sul chip dei core, arrivando a 96 MB di L3: in molti giochi ha battuto processori più cari e veloci.',
      ru: 'На кристалл с ядрами уложили 64 МБ кэша, и L3 выросла до 96 МБ: во многих играх он обходил более дорогие и высокочастотные процессоры.' },
    impact: { es: 'Demostró que la caché importa tanto como la frecuencia en juegos.', en: 'It proved that cache matters as much as clock speed in games.', fr: 'Il a prouvé qu’en jeu le cache compte autant que la fréquence.', de: 'Er bewies, dass Cache in Spielen so wichtig ist wie der Takt.', it: 'Ha dimostrato che nei giochi la cache conta quanto la frequenza.', ru: 'Доказал, что в играх кэш важен не меньше частоты.' } }
];

// ===== BÚSQUEDA GLOBAL (Ctrl+K) =====
// Cada componente apunta su buscador en window.SEARCH_PROVIDERS (ver js/features.js); así el buscador
// no cambia al añadir componentes. Solo en el navegador (las pruebas leen este archivo sin window).
if (typeof window !== 'undefined') {
  (window.SEARCH_PROVIDERS = window.SEARCH_PROVIDERS || []).push({
    id: 'cpu',
    order: 2,
    type: 'comp.cpu_short',
    group: 'comp.cpu',
    items: () => [
      ...DESKTOP_CPUS.map(c => ({ ...c, segment: 'desktop' })),
      ...WORKSTATION_CPUS.map(c => ({ ...c, segment: 'workstation' })),
      ...SERVER_CPUS.map(c => ({ ...c, segment: 'server' }))
    ],
    keywords: c => `${c.arch} ${c.brand} ${c.socket} ${c.cores} ${c.year || ''}`,
    meta: c => [window.tr(`cpu.seg_${c.segment}`), `${c.cores}C / ${c.threads}T`, c.socket].join(' · '),
    open: c => (typeof window.openCpuModal === 'function' ? (window.openCpuModal(c.name), true) : false),
    href: c => `${window.pageHref(`cpu-${c.segment}`)}?cpu=${encodeURIComponent(c.name)}`,
    pages: [
      { id: 'cpu', key: 'comp.cpu', icon: 'chip' },
      { id: 'cpu-desktop', key: 'cpu.catalog_title', icon: 'chip' },
      { id: 'cpu-compare', key: 'comp.cmp_cpu', icon: 'compare' },
      { id: 'cpu-tools', key: 'cpu_tools.tab_upgrade', icon: 'tool' }
    ]
  });
}
