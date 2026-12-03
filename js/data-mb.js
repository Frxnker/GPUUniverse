// ===== BASE DE DATOS DE PLACAS BASE (chipsets) =====
// Mismas reglas que js/data.js y js/data-cpu.js: cada chipset indica en `src` de dónde salen sus datos
// (claves de MB_SOURCES) y lo que no se ha podido verificar queda a null («pendiente»), nunca inventado.
// El catálogo es por chipset: lo que fija el chipset (y la plataforma) es igual en todas sus placas; lo
// que depende de cada placa (formato, ranuras, número de M.2) sale de placas de ejemplo comprobadas en
// la ficha técnica de su fabricante (`boards`, cada una con su URL).
// Campos:
//   socket            zócalo: clave de CPU_PLATFORMS (js/data-cpu.js), de donde sale el tipo de memoria
//   segment           'desktop' o 'workstation'
//   year, launch      año y mes de lanzamiento (AAAA-MM); quarter: trimestre cuando la fuente solo da eso
//   support           procesadores que admite: [serie, estado]. Estado: 'yes' (compatible), 'bios'
//                     (puede hacer falta actualizar la BIOS), 'beta' (BIOS beta del fabricante de la
//                     placa) o 'no'. Las series se enlazan con el catálogo de CPU en MB_SERIES.
//   gpu               líneas del procesador para la gráfica: { lanes, gen } (versión de PCIe)
//   m2                líneas del procesador para el M.2: { lanes, gen, gpp (líneas de uso general
//                     extra), optional (PCIe 5.0 opcional, según la placa), extra (un segundo M.2) };
//                     false si el procesador no da líneas para el M.2 con ese chipset; en workstation,
//                     gpu y m2 son null (dependen del procesador: ver cpuLanes)
//   usable            líneas PCIe utilizables a la vez (procesador + chipset) según AMD; gen5: de ellas,
//                     cuántas pueden ser PCIe 5.0
//   lanes             líneas PCIe que da el propio chipset: [{ gen, n }]
//   link              enlace entre el chipset y el procesador
//   usb               puertos USB del chipset: usb4 ('std' de serie, 'opt' opcional), g20 / g10 / g5
//                     (20, 10 y 5 Gbit/s) y u2 (USB 2.0)
//   sata              puertos SATA 6 Gbit/s; dimms: ranuras de memoria máximas que admite el chipset
//   ocCpu, ocMem      overclocking del procesador y de la memoria (true, false o null si no consta)
//   ocNote            matiz del overclocking ('bclk': por BCLK en algunas placas; 'bclk12': solo con Core 12)
//   tdp               consumo del chipset (W)
//   notes             claves de texto con matices (mb.note_*)
// No hay precios: el chipset no se vende suelto y el precio de una placa depende del modelo.

const MB_DATA_META = {
  reviewed: '2026-12-03'
};

// AMD publica su tabla oficial de chipsets AM5 y la de compatibilidad AM4 (leídas en su web). Wikipedia
// cita esas mismas tablas y añade lo que AMD no publica (líneas PCIe y puertos USB de cada chipset).
// Las placas de ejemplo salen de las fichas técnicas de ASUS (cada una con su enlace en `boards`) y, la de
// «Mi PC» (Fase M), del manual de MSI.
const MB_SOURCES = {
  amdAm5: { name: 'AMD — Socket AM5 Chipsets', url: 'https://www.amd.com/en/products/processors/chipsets/am5.html' },
  amdAm4: { name: 'AMD — Socket AM4 Chipsets: Specs & CPU Compatibility', url: 'https://www.amd.com/en/products/processors/chipsets/am4.html' },
  wikiAmdChipsets: { name: 'Wikipedia — List of AMD chipsets', url: 'https://en.wikipedia.org/wiki/List_of_AMD_chipsets' },
  wikiSocketAm5: { name: 'Wikipedia — Socket AM5', url: 'https://en.wikipedia.org/wiki/Socket_AM5' },
  wikiSocketAm4: { name: 'Wikipedia — Socket AM4', url: 'https://en.wikipedia.org/wiki/Socket_AM4' },
  wikiStr5: { name: 'Wikipedia — Socket sTR5', url: 'https://en.wikipedia.org/wiki/Socket_sTR5' },
  wikiStrx4: { name: 'Wikipedia — Socket sTRX4', url: 'https://en.wikipedia.org/wiki/Socket_sTRX4' },
  wikiLga1700: { name: 'Wikipedia — LGA 1700', url: 'https://en.wikipedia.org/wiki/LGA_1700' },
  wikiLga1851: { name: 'Wikipedia — LGA 1851', url: 'https://en.wikipedia.org/wiki/LGA_1851' },
  wikiLga4677: { name: 'Wikipedia — LGA 4677', url: 'https://en.wikipedia.org/wiki/LGA_4677' },
  wikiAtx: { name: 'Wikipedia — ATX', url: 'https://en.wikipedia.org/wiki/ATX' },
  wikiMicroAtx: { name: 'Wikipedia — MicroATX', url: 'https://en.wikipedia.org/wiki/MicroATX' },
  wikiMiniItx: { name: 'Wikipedia — Mini-ITX', url: 'https://en.wikipedia.org/wiki/Mini-ITX' },
  wikiIbmPc: { name: 'Wikipedia — IBM Personal Computer', url: 'https://en.wikipedia.org/wiki/IBM_Personal_Computer' },
  wikiMotherboard: { name: 'Wikipedia — Motherboard', url: 'https://en.wikipedia.org/wiki/Motherboard' },
  wikiAgp: { name: 'Wikipedia — Accelerated Graphics Port', url: 'https://en.wikipedia.org/wiki/Accelerated_Graphics_Port' },
  wikiPcie: { name: 'Wikipedia — PCI Express', url: 'https://en.wikipedia.org/wiki/PCI_Express' },
  wikiBtx: { name: 'Wikipedia — BTX (form factor)', url: 'https://en.wikipedia.org/wiki/BTX_(form_factor)' },
  wikiM2: { name: 'Wikipedia — M.2', url: 'https://en.wikipedia.org/wiki/M.2' },
  wikiPch: { name: 'Wikipedia — Platform Controller Hub', url: 'https://en.wikipedia.org/wiki/Platform_Controller_Hub' },
  wiki440bx: { name: 'Wikipedia — Intel 440BX', url: 'https://en.wikipedia.org/wiki/Intel_440BX' },
  wikiBp6: { name: 'Wikipedia — ABIT BP6', url: 'https://en.wikipedia.org/wiki/ABIT_BP6' },
  wikiX58: { name: 'Wikipedia — Intel X58', url: 'https://en.wikipedia.org/wiki/Intel_X58' },
  wikiRyzen: { name: 'Wikipedia — List of AMD Ryzen processors', url: 'https://en.wikipedia.org/wiki/List_of_AMD_Ryzen_processors' }
};

// Series de procesadores que nombran las tablas de compatibilidad, enlazadas con el catálogo de CPU por
// su arquitectura (campo `arch` de js/data-cpu.js). Las que no tienen modelos en el catálogo (APU,
// Athlon…) se muestran en la ficha, pero no se pueden elegir en las herramientas.
//   pro: true / false  solo los Threadripper PRO o solo los que no lo son
//   segment            solo los procesadores de ese segmento (los Xeon W de workstation, no los de servidor)
const MB_SERIES = {
  'Athlon (Radeon)': { arch: [] },
  'Ryzen 1000': { arch: ['Zen / Summit Ridge'] },
  'Ryzen 2000 G': { arch: [] },
  'Ryzen 2000': { arch: [] },
  'Ryzen 3000 G': { arch: [] },
  'Ryzen 3000': { arch: ['Zen 2 / Matisse'] },
  'Ryzen 4000': { arch: [] },
  'Ryzen 5000': { arch: ['Zen 3 / Vermeer'] },
  'Ryzen 7000': { arch: ['Zen 4 / Raphael'] },
  'Ryzen 8000': { arch: ['Zen 4 / Phoenix'] },
  'Ryzen 9000': { arch: ['Zen 5 / Granite Ridge'] },
  'Alder Lake (Core 12000)': { arch: ['Alder Lake'] },
  'Raptor Lake (Core 13000 / 14000)': { arch: ['Raptor Lake', 'Raptor Lake Refresh'] },
  'Arrow Lake (Core Ultra 200S)': { arch: ['Arrow Lake'] },
  'Threadripper 3000': { arch: ['Zen 2 / Castle Peak'], pro: false },
  'Threadripper 7000': { arch: ['Zen 4 / Storm Peak'], pro: false },
  'Threadripper 9000': { arch: ['Zen 5 / Shimada Peak'], pro: false },
  'Threadripper PRO 7000 WX': { arch: ['Zen 4 / Storm Peak'], pro: true },
  'Threadripper PRO 9000 WX': { arch: ['Zen 5 / Shimada Peak'], pro: true },
  'Xeon W-2400 / W-3400': { arch: ['Sapphire Rapids'], segment: 'workstation' }
};

// Compatibilidad de AM4 según la tabla oficial de AMD (orden de sus columnas)
const AM4_SERIES = ['Athlon (Radeon)', 'Ryzen 1000', 'Ryzen 2000 G', 'Ryzen 2000', 'Ryzen 3000 G', 'Ryzen 3000', 'Ryzen 4000', 'Ryzen 5000'];
const am4 = statuses => AM4_SERIES.map((series, i) => [series, statuses[i]]);
// AM5: «todas las placas AM5 son compatibles con todos los procesadores AM5»; en las de la serie 600
// puede hacer falta actualizar la BIOS para los Ryzen 8000 y 9000 (AMD)
const AM5_600 = [['Ryzen 7000', 'yes'], ['Ryzen 8000', 'bios'], ['Ryzen 9000', 'bios']];
const AM5_800 = [['Ryzen 7000', 'yes'], ['Ryzen 8000', 'yes'], ['Ryzen 9000', 'yes']];
// LGA 1700: la serie 600 admite Raptor Lake «con una actualización de la BIOS si hace falta»; la 700, las dos
const LGA1700_600 = [['Alder Lake (Core 12000)', 'yes'], ['Raptor Lake (Core 13000 / 14000)', 'bios']];
const LGA1700_700 = [['Alder Lake (Core 12000)', 'yes'], ['Raptor Lake (Core 13000 / 14000)', 'yes']];
const LGA1851_800 = [['Arrow Lake (Core Ultra 200S)', 'yes']];

// Placas de ejemplo: datos de la ficha técnica de ASUS. form: atx, matx, itx, eatx, ceb o eeb; size en
// mm (ancho × fondo) tal como la da la ficha; m2: null cuando la ficha no da el total de ranuras M.2.
// La MSI B760 GAMING PLUS WIFI DDR4 (la placa de «Mi PC», Fase M) sale de su manual en inglés: «ATX Form
// Factor, 9.6 in. x 12 in. (244 mm x 304 mm)», 4 DIMM DDR4 y 2 ranuras M.2; va en el mismo orden que las demás.
const MSI_MANUAL = file => `https://download-2.msi.com/archive/mnu_exe/mb/${file}`;
const ROG = path => `https://rog.asus.com/motherboards/${path}/spec/`;
const ASUS = path => `https://www.asus.com/motherboards-components/motherboards/${path}/techspec/`;
const board = (name, form, size, dimms, mem, m2, url) => ({ name, form, size, dimms, mem, m2, url });

const MB_CHIPSETS = [
  // ---------- AM5 (DDR5; AMD «AM5 Chipsets» y Wikipedia) ----------
  { brand: 'amd', name: 'X870E', socket: 'AM5', segment: 'desktop', year: 2024, launch: '2024-09', support: AM5_800,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 5, gpp: 4 }, usable: 44, gen5: 24,
    lanes: [{ gen: 4, n: 12 }, { gen: 3, n: 8 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'std', g20: 2, g10: 12, g5: 2, u2: 12 },
    sata: 8, dimms: null, ocCpu: true, ocMem: true, tdp: 14, notes: ['two_chips'],
    boards: [
      board('ROG CROSSHAIR X870E HERO', 'atx', [305, 244], 4, 'DDR5', 5, ROG('rog-crosshair/rog-crosshair-x870e-hero')),
      board('ROG CROSSHAIR X870E EXTREME', 'eatx', [305, 277], 4, 'DDR5', null, ROG('rog-crosshair/rog-crosshair-x870e-extreme')),
      board('ROG STRIX X870E-E GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 5, ROG('rog-strix/rog-strix-x870e-e-gaming-wifi'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  { brand: 'amd', name: 'X870', socket: 'AM5', segment: 'desktop', year: 2024, launch: '2024-09', support: AM5_800,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 5, gpp: 4 }, usable: 36, gen5: 24,
    lanes: [{ gen: 4, n: 8 }, { gen: 3, n: 4 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'std', g20: 1, g10: 6, g5: 1, u2: 6 },
    sata: 4, dimms: null, ocCpu: true, ocMem: true, tdp: 7, notes: [],
    boards: [
      board('ROG STRIX X870-A GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 4, ROG('rog-strix/rog-strix-x870-a-gaming-wifi')),
      board('PRIME X870-P', 'atx', [305, 244], 4, 'DDR5', 4, ASUS('prime/prime-x870-p')),
      board('ROG STRIX X870-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-x870-i-gaming-wifi'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  { brand: 'amd', name: 'B850', socket: 'AM5', segment: 'desktop', year: 2025, launch: '2025-01', support: AM5_800,
    gpu: { lanes: '1×16 / 2×8', gen: 4 }, m2: { lanes: '1×4', gen: 5 }, usable: 36, gen5: 4,
    lanes: [{ gen: 4, n: 8 }, { gen: 3, n: 4 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 1, g10: 6, g5: 1, u2: 6 },
    sata: 4, dimms: null, ocCpu: true, ocMem: true, tdp: 7, notes: ['b850_gpu5'],
    boards: [
      board('ROG STRIX B850-F GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 4, ROG('rog-strix/rog-strix-b850-f-gaming-wifi')),
      board('ROG STRIX B850-G GAMING WIFI', 'matx', [244, 244], 4, 'DDR5', 4, ROG('rog-strix/rog-strix-b850-g-gaming-wifi')),
      board('ROG STRIX B850-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-b850-i-gaming-wifi'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  { brand: 'amd', name: 'B840', socket: 'AM5', segment: 'desktop', year: 2025, launch: '2025-01', support: AM5_800,
    gpu: { lanes: '1×16', gen: 4 }, m2: { lanes: '1×4', gen: 4 }, usable: 34, gen5: 0,
    lanes: [{ gen: 3, n: 10 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 0, g10: 2, g5: 2, u2: 6 },
    sata: 4, dimms: null, ocCpu: false, ocMem: true, tdp: null, notes: [],
    boards: [
      board('PRIME B840M-A', 'matx', [244, 244], 4, 'DDR5', 3, ASUS('prime/prime-b840m-a'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  { brand: 'amd', name: 'X670E', socket: 'AM5', segment: 'desktop', year: 2022, launch: '2022-09', support: AM5_600,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 5, gpp: 4 }, usable: 44, gen5: 24,
    lanes: [{ gen: 4, n: 12 }, { gen: 3, n: 8 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 2, g10: 12, g5: 2, u2: 12 },
    sata: 8, dimms: null, ocCpu: true, ocMem: true, tdp: 14, notes: ['two_chips', 'e_suffix'],
    boards: [
      board('ROG CROSSHAIR X670E HERO', 'atx', [305, 244], 4, 'DDR5', 5, ROG('rog-crosshair/rog-crosshair-x670e-hero-model')),
      board('ROG CROSSHAIR X670E GENE', 'matx', [244, 244], 2, 'DDR5', 3, ROG('rog-crosshair/rog-crosshair-x670e-gene-model')),
      board('ROG STRIX X670E-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-x670e-i-gaming-wifi-model'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  { brand: 'amd', name: 'X670', socket: 'AM5', segment: 'desktop', year: 2022, launch: '2022-09', support: AM5_600,
    gpu: { lanes: '1×16 / 2×8', gen: 4 }, m2: { lanes: '1×4', gen: 5, gpp: 4 }, usable: 44, gen5: 8,
    lanes: [{ gen: 4, n: 12 }, { gen: 3, n: 8 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 2, g10: 12, g5: 2, u2: 12 },
    sata: 8, dimms: null, ocCpu: true, ocMem: true, tdp: 14, notes: ['two_chips'],
    boards: [
      board('PRIME X670-P', 'atx', [305, 244], 4, 'DDR5', 3, ASUS('prime/prime-x670-p'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },
  // B650 y B650E ya no salen en la tabla de AMD: sus datos son los de Wikipedia (plantilla de chipsets AM5)
  { brand: 'amd', name: 'B650E', socket: 'AM5', segment: 'desktop', year: 2022, launch: '2022-10', support: AM5_600,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 5, gpp: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 8 }, { gen: 3, n: 4 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 1, g10: 6, g5: 0, u2: 6 },
    sata: 4, dimms: null, ocCpu: true, ocMem: null, tdp: 7, notes: ['e_suffix', 'usb_shared'],
    boards: [
      board('ROG STRIX B650E-F GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 3, ROG('rog-strix/rog-strix-b650e-f-gaming-wifi-model')),
      board('ROG STRIX B650E-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-b650e-i-gaming-wifi-model'))
    ],
    src: ['wikiAmdChipsets', 'wikiSocketAm5', 'amdAm5'] },
  { brand: 'amd', name: 'B650', socket: 'AM5', segment: 'desktop', year: 2022, launch: '2022-10', support: AM5_600,
    gpu: { lanes: '1×16 / 2×8', gen: 4 }, m2: { lanes: '1×4', gen: 5, optional: true }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 8 }, { gen: 3, n: 4 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 1, g10: 6, g5: 0, u2: 6 },
    sata: 4, dimms: null, ocCpu: true, ocMem: null, tdp: 7, notes: ['usb_shared'],
    boards: [
      board('ROG STRIX B650-A GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 3, ROG('rog-strix/rog-strix-b650-a-gaming-wifi-model')),
      board('TUF GAMING B650M-PLUS', 'matx', [244, 244], 4, 'DDR5', 2, ASUS('tuf-gaming/tuf-gaming-b650m-plus'))
    ],
    src: ['wikiAmdChipsets', 'wikiSocketAm5', 'amdAm5'] },
  { brand: 'amd', name: 'A620', socket: 'AM5', segment: 'desktop', year: 2023, launch: '2023-03', support: AM5_600,
    gpu: { lanes: '1×16', gen: 4 }, m2: { lanes: '1×4', gen: 4 }, usable: 32, gen5: 0,
    lanes: [{ gen: 3, n: 8 }], link: 'PCIe 4.0 ×4', usb: { usb4: 'opt', g20: 0, g10: 2, g5: 2, u2: 6 },
    sata: 4, dimms: null, ocCpu: false, ocMem: true, tdp: 4.5, notes: [],
    boards: [
      board('PRIME A620M-A', 'matx', [244, 244], 4, 'DDR5', 2, ASUS('prime/prime-a620m-a')),
      board('TUF GAMING A620-PRO WIFI', 'atx', [305, 244], 4, 'DDR5', 2, ASUS('tuf-gaming/tuf-gaming-a620-pro-wifi'))
    ],
    src: ['amdAm5', 'wikiAmdChipsets', 'wikiSocketAm5'] },

  // ---------- AM4 (DDR4; compatibilidad, gráfica, líneas y overclocking: tabla oficial de AMD; líneas,
  // USB y SATA del propio chipset: Wikipedia) ----------
  { brand: 'amd', name: 'X570', socket: 'AM4', segment: 'desktop', year: 2019, launch: '2019-07',
    support: am4(['no', 'no', 'no', 'yes', 'yes', 'yes', 'yes', 'yes']),
    gpu: { lanes: '1×16 / 2×8', gen: 4 }, m2: { lanes: '1×4', gen: 4 }, usable: 36, gen5: 0,
    lanes: [{ gen: 4, n: 16 }], link: null, usb: { usb4: null, g20: 0, g10: 8, g5: 0, u2: 4 },
    sata: 12, dimms: 4, ocCpu: true, ocMem: null, tdp: 15, notes: ['am4_pcie4', 'am4_bios'],
    boards: [
      board('ROG STRIX X570-E GAMING', 'atx', [305, 244], 4, 'DDR4', null, ROG('rog-strix/rog-strix-x570-e-gaming-model')),
      board('ROG STRIX X570-I GAMING', 'itx', [170, 170], 2, 'DDR4', null, ROG('rog-strix/rog-strix-x570-i-gaming-model'))
    ],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'B550', socket: 'AM4', segment: 'desktop', year: 2020, launch: '2020-06',
    support: am4(['no', 'no', 'no', 'no', 'no', 'yes', 'yes', 'yes']),
    gpu: { lanes: '1×16 / 2×8', gen: 4 }, m2: { lanes: '1×4', gen: 4 }, usable: 30, gen5: 0,
    lanes: [{ gen: 3, n: 10 }], link: null, usb: { usb4: null, g20: 0, g10: 2, g5: 2, u2: 6 },
    sata: 6, dimms: 4, ocCpu: true, ocMem: null, tdp: 7, notes: ['am4_pcie4', 'b550_cpu_only', 'am4_bios'],
    boards: [
      board('ROG STRIX B550-F GAMING', 'atx', [305, 244], 4, null, null, ROG('rog-strix/rog-strix-b550-f-gaming-model')),
      board('ROG STRIX B550-I GAMING', 'itx', [170, 170], 2, 'DDR4', 2, ROG('rog-strix/rog-strix-b550-i-gaming-model'))
    ],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'A520', socket: 'AM4', segment: 'desktop', year: 2020, launch: '2020-08',
    support: am4(['no', 'no', 'no', 'no', 'no', 'yes', 'yes', 'yes']),
    gpu: { lanes: '1×16', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 26, gen5: 0,
    lanes: [{ gen: 3, n: 6 }], link: null, usb: { usb4: null, g20: 0, g10: 1, g5: 2, u2: 6 },
    sata: 4, dimms: 4, ocCpu: false, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'X470', socket: 'AM4', segment: 'desktop', year: 2018, launch: '2018-03',
    support: am4(['yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes', 'yes']),
    gpu: { lanes: '1×16 / 2×8', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 32, gen5: 0,
    lanes: [{ gen: 2, n: 8 }], link: null, usb: { usb4: null, g20: 0, g10: 2, g5: 6, u2: 6 },
    sata: 8, dimms: 4, ocCpu: true, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [
      board('ROG STRIX X470-F GAMING', 'atx', [305, 244], 4, 'DDR4', null, ROG('rog-strix/rog-strix-x470-f-gaming-model')),
      board('ROG STRIX X470-I GAMING', 'itx', [170, 170], 2, 'DDR4', null, ROG('rog-strix/rog-strix-x470-i-gaming-model'))
    ],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'B450', socket: 'AM4', segment: 'desktop', year: 2018, launch: '2018-03',
    support: am4(['no', 'no', 'no', 'yes', 'yes', 'yes', 'yes', 'yes']),
    gpu: { lanes: '1×16', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 28, gen5: 0,
    lanes: [{ gen: 2, n: 6 }], link: null, usb: { usb4: null, g20: 0, g10: 2, g5: 2, u2: 6 },
    sata: 4, dimms: 4, ocCpu: true, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [
      board('ROG STRIX B450-F GAMING', 'atx', [305, 244], 4, 'DDR4', null, ROG('rog-strix/rog-strix-b450-f-gaming-model')),
      board('ROG STRIX B450-I GAMING', 'itx', [170, 170], 2, 'DDR4', null, ROG('rog-strix/rog-strix-b450-i-gaming-model'))
    ],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'X370', socket: 'AM4', segment: 'desktop', year: 2017, launch: '2017-02',
    support: am4(['no', 'yes', 'yes', 'yes', 'yes', 'beta', 'beta', 'beta']),
    gpu: { lanes: '1×16 / 2×8', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 32, gen5: 0,
    lanes: [{ gen: 2, n: 8 }], link: null, usb: { usb4: null, g20: 0, g10: 2, g5: 6, u2: 6 },
    sata: 8, dimms: 4, ocCpu: true, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'B350', socket: 'AM4', segment: 'desktop', year: 2017, launch: '2017-02',
    support: am4(['no', 'yes', 'yes', 'yes', 'yes', 'beta', 'beta', 'beta']),
    gpu: { lanes: '1×16', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 28, gen5: 0,
    lanes: [{ gen: 2, n: 6 }], link: null, usb: { usb4: null, g20: 0, g10: 2, g5: 2, u2: 6 },
    sata: 4, dimms: 4, ocCpu: true, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },
  { brand: 'amd', name: 'A320', socket: 'AM4', segment: 'desktop', year: 2017, launch: '2017-02',
    support: am4(['yes', 'yes', 'yes', 'yes', 'yes', 'no', 'beta', 'beta']),
    gpu: { lanes: '1×16', gen: 3 }, m2: { lanes: '1×4', gen: 3 }, usable: 24, gen5: 0,
    lanes: [{ gen: 2, n: 4 }], link: null, usb: { usb4: null, g20: 0, g10: 1, g5: 2, u2: 6 },
    sata: 4, dimms: 4, ocCpu: false, ocMem: null, tdp: 5.8, notes: ['am4_bios'],
    boards: [],
    src: ['amdAm4', 'wikiAmdChipsets', 'wikiSocketAm4'] },

  // ---------- LGA 1851 (DDR5; Wikipedia, tabla de chipsets Arrow Lake) ----------
  { brand: 'intel', name: 'Z890', socket: 'LGA 1851', segment: 'desktop', year: 2024, launch: null, quarter: 4, support: LGA1851_800,
    gpu: { lanes: '1×16 / 2×8 / 1×8 + 2×4', gen: 5 }, m2: { lanes: '1×4', gen: 5, extra: { lanes: '1×4', gen: 4 } }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 24 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 5, g10: 10, g5: 10, u2: 14 },
    sata: 8, dimms: 4, ocCpu: true, ocMem: true, tdp: 6, notes: [],
    boards: [
      board('ROG MAXIMUS Z890 HERO', 'atx', [305, 244], 4, 'DDR5', null, ROG('rog-maximus/rog-maximus-z890-hero')),
      board('ROG MAXIMUS Z890 EXTREME', 'eatx', [305, 277], 4, 'DDR5', null, ROG('rog-maximus/rog-maximus-z890-extreme')),
      board('ROG STRIX Z890-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-z890-i-gaming-wifi'))
    ],
    src: ['wikiLga1851'] },
  { brand: 'intel', name: 'B860', socket: 'LGA 1851', segment: 'desktop', year: 2025, launch: null, quarter: 1, support: LGA1851_800,
    gpu: { lanes: '1×16', gen: 5 }, m2: { lanes: '1×4', gen: 5, extra: { lanes: '1×4', gen: 4 } }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 14 }], link: 'DMI 4.0 ×4', usb: { usb4: null, g20: 2, g10: 4, g5: 6, u2: 12 },
    sata: 4, dimms: 4, ocCpu: false, ocMem: true, tdp: 6, notes: [],
    boards: [
      board('ROG STRIX B860-F GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 4, ROG('rog-strix/rog-strix-b860-f-gaming-wifi')),
      board('ROG STRIX B860-G GAMING WIFI', 'matx', [244, 244], 4, 'DDR5', 4, ROG('rog-strix/rog-strix-b860-g-gaming-wifi')),
      board('ROG STRIX B860-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-b860-i-gaming-wifi'))
    ],
    src: ['wikiLga1851'] },
  { brand: 'intel', name: 'H810', socket: 'LGA 1851', segment: 'desktop', year: 2025, launch: null, quarter: 1, support: LGA1851_800,
    gpu: { lanes: '1×16', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 8 }], link: 'DMI 4.0 ×4', usb: { usb4: null, g20: 0, g10: 2, g5: 4, u2: 10 },
    sata: 4, dimms: 2, ocCpu: false, ocMem: false, tdp: 6, notes: [],
    boards: [
      board('PRIME H810M-A', 'matx', [244, 222], 2, 'DDR5', 2, ASUS('prime/prime-h810m-a'))
    ],
    src: ['wikiLga1851'] },

  // ---------- LGA 1700 (DDR4 o DDR5 según la placa; Wikipedia, tablas de las series 600 y 700) ----------
  { brand: 'intel', name: 'Z790', socket: 'LGA 1700', segment: 'desktop', year: 2022, launch: null, quarter: 4, support: LGA1700_700,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 20 }, { gen: 3, n: 8 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 5, g10: 10, g5: 10, u2: 14 },
    sata: 8, dimms: 4, ocCpu: true, ocMem: true, tdp: 6, notes: ['ddr_board'],
    boards: [
      board('ROG MAXIMUS Z790 HERO', 'atx', [305, 244], 4, 'DDR5', 5, ROG('rog-maximus/rog-maximus-z790-hero-model')),
      board('ROG STRIX Z790-A GAMING WIFI D4', 'atx', [305, 244], 4, 'DDR4', 4, ROG('rog-strix/rog-strix-z790-a-gaming-wifi-d4-model')),
      board('ROG STRIX Z790-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-z790-i-gaming-wifi-model'))
    ],
    src: ['wikiLga1700'] },
  { brand: 'intel', name: 'H770', socket: 'LGA 1700', segment: 'desktop', year: 2023, launch: null, quarter: 1, support: LGA1700_700,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 16 }, { gen: 3, n: 8 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 2, g10: 4, g5: 8, u2: 14 },
    sata: 8, dimms: 4, ocCpu: false, ocMem: true, tdp: 6, notes: ['ddr_board'],
    boards: [
      board('PRIME H770-PLUS', 'atx', [305, 244], 4, 'DDR5', 3, ASUS('prime/prime-h770-plus'))
    ],
    src: ['wikiLga1700'] },
  { brand: 'intel', name: 'B760', socket: 'LGA 1700', segment: 'desktop', year: 2023, launch: null, quarter: 1, support: LGA1700_700,
    gpu: { lanes: '1×16', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 10 }, { gen: 3, n: 4 }], link: 'DMI 4.0 ×4', usb: { usb4: null, g20: 2, g10: 4, g5: 6, u2: 12 },
    sata: 4, dimms: 4, ocCpu: false, ocMem: true, ocNote: 'bclk12', tdp: 6, notes: ['ddr_board'],
    boards: [
      board('ROG STRIX B760-F GAMING WIFI', 'atx', [305, 244], 4, 'DDR5', 3, ROG('rog-strix/rog-strix-b760-f-gaming-wifi-model')),
      board('ROG STRIX B760-G GAMING WIFI D4', 'matx', [244, 244], 4, 'DDR4', 2, ROG('rog-strix/rog-strix-b760-g-gaming-wifi-d4-model')),
      board('ROG STRIX B760-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-b760-i-gaming-wifi-model')),
      board('MSI B760 GAMING PLUS WIFI DDR4', 'atx', [304, 244], 4, 'DDR4', 2, MSI_MANUAL('B760GAMINGPLUSWIFIDDR4_EN.pdf'))
    ],
    src: ['wikiLga1700'] },
  { brand: 'intel', name: 'Z690', socket: 'LGA 1700', segment: 'desktop', year: 2021, launch: null, quarter: 4, support: LGA1700_600,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 12 }, { gen: 3, n: 16 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 4, g10: 10, g5: 10, u2: 14 },
    sata: 8, dimms: 4, ocCpu: true, ocMem: true, tdp: 6, notes: ['ddr_board'],
    boards: [
      board('ROG MAXIMUS Z690 HERO', 'atx', [305, 244], 4, 'DDR5', 5, ROG('rog-maximus/rog-maximus-z690-hero-model'))
    ],
    src: ['wikiLga1700'] },
  { brand: 'intel', name: 'H670', socket: 'LGA 1700', segment: 'desktop', year: 2022, launch: null, quarter: 1, support: LGA1700_600,
    gpu: { lanes: '1×16 / 2×8', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 12 }, { gen: 3, n: 12 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 2, g10: 4, g5: 8, u2: 14 },
    sata: 8, dimms: 4, ocCpu: false, ocMem: true, tdp: 6, notes: ['ddr_board'],
    boards: [
      board('PRIME H670-PLUS D4', 'atx', [305, 244], 4, 'DDR4', null, ASUS('prime/prime-h670-plus-d4'))
    ],
    src: ['wikiLga1700'] },
  { brand: 'intel', name: 'B660', socket: 'LGA 1700', segment: 'desktop', year: 2022, launch: null, quarter: 1, support: LGA1700_600,
    gpu: { lanes: '1×16', gen: 5 }, m2: { lanes: '1×4', gen: 4 }, usable: null, gen5: null,
    lanes: [{ gen: 4, n: 6 }, { gen: 3, n: 8 }], link: 'DMI 4.0 ×4', usb: { usb4: null, g20: 2, g10: 4, g5: 6, u2: 12 },
    sata: 4, dimms: 4, ocCpu: false, ocMem: true, ocNote: 'bclk', tdp: 6, notes: ['ddr_board'],
    boards: [
      board('ROG STRIX B660-A GAMING WIFI D4', 'atx', [305, 244], 4, 'DDR4', 3, ROG('rog-strix/rog-strix-b660-a-gaming-wifi-d4-model')),
      board('ROG STRIX B660-G GAMING WIFI', 'matx', [244, 244], 4, 'DDR5', 2, ROG('rog-strix/rog-strix-b660-g-gaming-wifi-model')),
      board('ROG STRIX B660-I GAMING WIFI', 'itx', [170, 170], 2, 'DDR5', 2, ROG('rog-strix/rog-strix-b660-i-gaming-wifi-model'))
    ],
    src: ['wikiLga1700'] },
  // H610: sin líneas PCIe 4.0 del procesador para el M.2 (la tabla da «None»)
  { brand: 'intel', name: 'H610', socket: 'LGA 1700', segment: 'desktop', year: 2022, launch: null, quarter: 1, support: LGA1700_600,
    gpu: { lanes: '1×16', gen: 5 }, m2: false, usable: null, gen5: null,
    lanes: [{ gen: 3, n: 8 }], link: 'DMI 4.0 ×4', usb: { usb4: null, g20: 0, g10: 2, g5: 4, u2: 10 },
    sata: 4, dimms: 2, ocCpu: false, ocMem: false, tdp: 6, notes: ['ddr_board', 'h610_memory'],
    boards: [
      board('PRIME H610M-E', 'matx', [244, 211], 2, 'DDR5', 2, ASUS('prime/prime-h610m-e')),
      board('PRIME H610M-A D4', 'matx', [244, 211], 2, 'DDR4', 2, ASUS('prime/prime-h610m-a-d4'))
    ],
    src: ['wikiLga1700'] },

  // ---------- Workstation ----------
  // sTR5: TRX50 admite Threadripper y Threadripper PRO; WRX90, solo los PRO (8 canales y 128 líneas PCIe 5.0)
  { brand: 'amd', name: 'WRX90', socket: 'sTR5', segment: 'workstation', year: 2023, launch: '2023-11',
    support: [['Threadripper PRO 7000 WX', 'yes'], ['Threadripper PRO 9000 WX', 'yes'], ['Threadripper 7000', 'no'], ['Threadripper 9000', 'no']],
    gpu: null, m2: null, cpuLanes: '128 × PCIe 5.0', usable: null, gen5: null, memCh: 8,
    lanes: [{ gen: 4, n: 8 }], link: 'PCIe ×4', usb: { usb4: null, g20: 1, g10: 4, g5: null, u2: 4 },
    sata: 4, dimms: null, ocCpu: true, ocMem: null, tdp: null, notes: ['str5_launch', 'rdimm'],
    boards: [
      board('Pro WS WRX90E-SAGE SE', 'eeb', [305, 330], 8, 'DDR5', 4, ASUS('workstation/pro-ws-wrx90e-sage-se'))
    ],
    src: ['wikiStr5', 'wikiAmdChipsets'] },
  { brand: 'amd', name: 'TRX50', socket: 'sTR5', segment: 'workstation', year: 2023, launch: '2023-11',
    support: [['Threadripper 7000', 'yes'], ['Threadripper 9000', 'yes'], ['Threadripper PRO 7000 WX', 'yes'], ['Threadripper PRO 9000 WX', 'yes']],
    gpu: null, m2: null, cpuLanes: null, usable: null, gen5: null, memCh: null,
    lanes: [{ gen: 4, n: 8 }], link: null, usb: { usb4: null, g20: 1, g10: 4, g5: null, u2: 4 },
    sata: 4, dimms: null, ocCpu: true, ocMem: null, tdp: null, notes: ['str5_launch', 'rdimm'],
    boards: [
      board('Pro WS TRX50-SAGE WIFI', 'ceb', [305, 283], 4, 'DDR5', 3, ASUS('workstation/pro-ws-trx50-sage-wifi'))
    ],
    src: ['wikiStr5', 'wikiAmdChipsets'] },
  { brand: 'intel', name: 'W790', socket: 'LGA 4677', segment: 'workstation', year: 2023, launch: '2023-03',
    support: [['Xeon W-2400 / W-3400', 'yes']],
    gpu: null, m2: null, cpuLanes: '≤ 112 × PCIe 5.0', usable: null, gen5: null, memCh: null,
    lanes: [{ gen: 4, n: 16 }, { gen: 3, n: 12 }], link: 'DMI 4.0 ×8', usb: { usb4: null, g20: 5, g10: 10, g5: 10, u2: 14 },
    sata: 8, dimms: 16, ocCpu: true, ocMem: null, tdp: 6, notes: ['w790_dimms', 'rdimm'],
    boards: [
      board('Pro WS W790-ACE', 'ceb', [305, 267], 8, 'DDR5', 2, ASUS('workstation/pro-ws-w790-ace')),
      board('Pro WS W790E-SAGE SE', 'eeb', [305, 330], 8, 'DDR5', 3, ASUS('workstation/pro-ws-w790e-sage-se'))
    ],
    src: ['wikiLga4677'] },
  // sTRX4: el único chipset de la plataforma, que salió con ella (25/11/2019, Threadripper 3000)
  { brand: 'amd', name: 'TRX40', socket: 'sTRX4', segment: 'workstation', year: 2019, launch: '2019-11',
    support: [['Threadripper 3000', 'yes']],
    gpu: null, m2: null, cpuLanes: null, usable: null, gen5: null, memCh: null,
    lanes: [{ gen: 4, n: 8 }], link: 'PCIe ×8', usb: { usb4: null, g20: 0, g10: 8, g5: null, u2: 4 },
    sata: 4, dimms: null, ocCpu: true, ocMem: null, tdp: 15, notes: ['trx40_lanes'],
    boards: [
      board('ROG STRIX TRX40-E GAMING', 'atx', [305, 244], 8, 'DDR4', null, ROG('rog-strix/rog-strix-trx40-e-gaming-model'))
    ],
    src: ['wikiStrx4', 'wikiAmdChipsets'] }
];

// ===== FORMATOS DE PLACA =====
// Medidas máximas (ancho × fondo, mm) y ranuras de expansión máximas que fija cada estándar
const MB_FORMATS = [
  { id: 'atx', name: 'ATX', size: [305, 244], slots: 7, dimms: null, by: 'Intel', year: 1995, src: ['wikiAtx'] },
  { id: 'matx', name: 'Micro-ATX', size: [244, 244], slots: 4, dimms: 4, by: 'Intel', year: 1997, src: ['wikiMicroAtx'] },
  // Mini-ITX: «dos ranuras DIMM (o SO-DIMM)» es lo habitual, no un máximo (hay placas con cuatro SO-DIMM)
  { id: 'itx', name: 'Mini-ITX', size: [170, 170], slots: 1, dimms: 2, dimmsUsual: true, by: 'VIA', year: 2001, src: ['wikiMiniItx'] },
  // E-ATX no es un estándar cerrado: 305 × 330 mm es el «estándar»; muchas placas miden 305 × 257-272 mm
  { id: 'eatx', name: 'E-ATX', size: [305, 330], slots: 7, dimms: null, by: null, year: null, src: ['wikiAtx'] }
];
// Nombre de cada formato de las placas de ejemplo (CEB y EEB son formatos de workstation y servidor)
const MB_FORM_NAMES = { atx: 'ATX', matx: 'Micro-ATX', itx: 'Mini-ITX', eatx: 'E-ATX', ceb: 'CEB', eeb: 'EEB' };

// ===== LÍNEA TEMPORAL DE LAS PLACAS BASE =====
const MB_TIMELINE = [
  { year: '1981', title: 'IBM PC (5150)', src: ['wikiIbmPc', 'wikiMotherboard'], desc: {
    es: 'El IBM PC se monta sobre una única placa grande con el procesador, la memoria y cinco ranuras de expansión de 8 bits. IBM la llamaba «system board».',
    en: 'The IBM PC is built on a single large board with the processor, memory and five 8-bit expansion slots. IBM called it the “system board”.',
    fr: 'L’IBM PC repose sur une seule grande carte avec le processeur, la mémoire et cinq connecteurs d’extension 8 bits. IBM l’appelait « system board ».',
    de: 'Der IBM PC baut auf einer einzigen großen Platine mit Prozessor, Speicher und fünf 8-Bit-Erweiterungssteckplätzen auf. IBM nannte sie „System Board“.',
    it: 'L’IBM PC è costruito su un’unica grande scheda con il processore, la memoria e cinque slot di espansione a 8 bit. IBM la chiamava «system board».',
    ru: 'IBM PC собран на одной большой плате с процессором, памятью и пятью 8-битными слотами расширения. IBM называла её «system board».' } },
  { year: '1995', title: 'ATX', src: ['wikiAtx'], desc: {
    es: 'Intel publica en julio la especificación ATX: 305 × 244 mm, hasta siete ranuras y un panel trasero de conectores. Sigue siendo el formato más usado.',
    en: 'In July Intel publishes the ATX specification: 305 × 244 mm, up to seven slots and a rear connector panel. It is still the most common form factor.',
    fr: 'En juillet, Intel publie la spécification ATX : 305 × 244 mm, jusqu’à sept connecteurs et un panneau arrière. C’est toujours le format le plus répandu.',
    de: 'Im Juli veröffentlicht Intel die ATX-Spezifikation: 305 × 244 mm, bis zu sieben Steckplätze und ein rückseitiges Anschlussfeld. Sie ist bis heute das verbreitetste Format.',
    it: 'A luglio Intel pubblica la specifica ATX: 305 × 244 mm, fino a sette slot e un pannello posteriore di connettori. È ancora il formato più diffuso.',
    ru: 'В июле Intel публикует спецификацию ATX: 305 × 244 мм, до семи слотов и задняя панель разъёмов. Это до сих пор самый распространённый формат.' } },
  { year: '1997', title: 'AGP / Micro-ATX', src: ['wikiAgp', 'wikiMicroAtx'], desc: {
    es: 'En agosto llega el puerto AGP con el chipset Intel 440LX, una ranura solo para la tarjeta gráfica. En diciembre, el formato Micro-ATX (244 × 244 mm).',
    en: 'In August the AGP port arrives with the Intel 440LX chipset, a slot just for the graphics card. In December, the Micro-ATX form factor (244 × 244 mm).',
    fr: 'En août arrive le port AGP avec le chipset Intel 440LX, un connecteur réservé à la carte graphique. En décembre, le format Micro-ATX (244 × 244 mm).',
    de: 'Im August kommt mit dem Intel-440LX-Chipsatz der AGP-Port, ein Steckplatz nur für die Grafikkarte. Im Dezember folgt das Micro-ATX-Format (244 × 244 mm).',
    it: 'Ad agosto arriva la porta AGP con il chipset Intel 440LX, uno slot solo per la scheda grafica. A dicembre, il formato Micro-ATX (244 × 244 mm).',
    ru: 'В августе вместе с чипсетом Intel 440LX появляется порт AGP — слот только для видеокарты. В декабре — формат Micro-ATX (244 × 244 мм).' } },
  { year: '1998', title: 'Intel 440BX', src: ['wiki440bx'], desc: {
    es: 'En abril sale el 440BX, con bus frontal de 100 MHz para los Pentium II. Se convierte en uno de los chipsets más populares de Intel.',
    en: 'The 440BX arrives in April with a 100 MHz front-side bus for the Pentium II. It becomes one of Intel’s most popular chipsets.',
    fr: 'Le 440BX sort en avril, avec un bus système à 100 MHz pour les Pentium II. Il devient l’un des chipsets les plus populaires d’Intel.',
    de: 'Im April erscheint der 440BX mit 100-MHz-Frontsidebus für den Pentium II. Er wird zu einem der beliebtesten Chipsätze von Intel.',
    it: 'Ad aprile esce il 440BX, con bus di sistema a 100 MHz per i Pentium II. Diventa uno dei chipset Intel più popolari.',
    ru: 'В апреле выходит 440BX с системной шиной 100 МГц для Pentium II. Он становится одним из самых популярных чипсетов Intel.' } },
  { year: '2001', title: 'Mini-ITX', src: ['wikiMiniItx'], desc: {
    es: 'VIA presenta el Mini-ITX: 170 × 170 mm y una sola ranura de expansión, pensado al principio para equipos silenciosos y de salón.',
    en: 'VIA introduces Mini-ITX: 170 × 170 mm and a single expansion slot, first designed for quiet, living-room machines.',
    fr: 'VIA présente le Mini-ITX : 170 × 170 mm et un seul connecteur d’extension, pensé d’abord pour des machines silencieuses de salon.',
    de: 'VIA stellt Mini-ITX vor: 170 × 170 mm und ein einziger Erweiterungssteckplatz, zunächst für leise Wohnzimmer-PCs gedacht.',
    it: 'VIA presenta il Mini-ITX: 170 × 170 mm e un solo slot di espansione, pensato all’inizio per PC silenziosi da salotto.',
    ru: 'VIA представляет Mini-ITX: 170 × 170 мм и один слот расширения, изначально для тихих компьютеров для гостиной.' } },
  { year: '2004', title: 'PCI Express / BTX', src: ['wikiAgp', 'wikiPcie', 'wikiBtx'], desc: {
    es: 'PCI Express empieza a sustituir al AGP y al PCI. Intel anuncia el formato BTX para relevar al ATX, pero lo abandona en 2006.',
    en: 'PCI Express starts replacing AGP and PCI. Intel announces the BTX form factor to succeed ATX, but drops it in 2006.',
    fr: 'Le PCI Express commence à remplacer l’AGP et le PCI. Intel annonce le format BTX pour succéder à l’ATX, mais l’abandonne en 2006.',
    de: 'PCI Express beginnt AGP und PCI zu ersetzen. Intel kündigt das BTX-Format als ATX-Nachfolger an, gibt es aber 2006 auf.',
    it: 'Il PCI Express inizia a sostituire AGP e PCI. Intel annuncia il formato BTX per sostituire l’ATX, ma lo abbandona nel 2006.',
    ru: 'PCI Express начинает вытеснять AGP и PCI. Intel анонсирует формат BTX на смену ATX, но в 2006 году отказывается от него.' } },
  { year: '2009', title: 'Platform Controller Hub', src: ['wikiPch'], desc: {
    es: 'Con la serie 5 de Intel, el puente norte desaparece y un solo chip, el PCH, se encarga de lo que hacía el puente sur.',
    en: 'With Intel’s 5 Series, the northbridge disappears and a single chip, the PCH, takes over what the southbridge did.',
    fr: 'Avec la série 5 d’Intel, le pont nord disparaît et une seule puce, le PCH, reprend le rôle du pont sud.',
    de: 'Mit Intels 5er-Serie verschwindet die Northbridge, und ein einziger Chip, der PCH, übernimmt die Aufgaben der Southbridge.',
    it: 'Con la serie 5 di Intel il northbridge scompare e un solo chip, il PCH, svolge il lavoro del southbridge.',
    ru: 'С 5-й серией Intel северный мост исчезает, а один чип — PCH — берёт на себя работу южного моста.' } },
  { year: '2013', title: 'M.2', src: ['wikiM2'], desc: {
    es: 'Nace el conector M.2 para sustituir a mSATA y Mini PCIe: unidades SSD diminutas que se atornillan directamente a la placa.',
    en: 'The M.2 connector is born to replace mSATA and Mini PCIe: tiny SSDs that screw straight onto the board.',
    fr: 'Naissance du connecteur M.2 pour remplacer le mSATA et le Mini PCIe : de minuscules SSD vissés directement sur la carte.',
    de: 'Der M.2-Anschluss entsteht als Ersatz für mSATA und Mini PCIe: winzige SSDs, die direkt auf die Platine geschraubt werden.',
    it: 'Nasce il connettore M.2 per sostituire mSATA e Mini PCIe: SSD minuscoli che si avvitano direttamente sulla scheda.',
    ru: 'Появляется разъём M.2 на смену mSATA и Mini PCIe: крошечные SSD, которые прикручиваются прямо к плате.' } },
  { year: '2017', title: 'AMD AM4', src: ['wikiSocketAm4', 'amdAm4'], desc: {
    es: 'Los primeros Ryzen llegan al zócalo AM4, que acabará admitiendo cuatro arquitecturas (Zen, Zen+, Zen 2 y Zen 3) con actualizaciones de la BIOS.',
    en: 'The first Ryzen chips arrive on socket AM4, which ends up supporting four architectures (Zen, Zen+, Zen 2 and Zen 3) through BIOS updates.',
    fr: 'Les premiers Ryzen arrivent sur le socket AM4, qui finira par accepter quatre architectures (Zen, Zen+, Zen 2 et Zen 3) grâce aux mises à jour du BIOS.',
    de: 'Die ersten Ryzen kommen auf Sockel AM4, der per BIOS-Update am Ende vier Architekturen unterstützt (Zen, Zen+, Zen 2 und Zen 3).',
    it: 'I primi Ryzen arrivano sul socket AM4, che finirà per supportare quattro architetture (Zen, Zen+, Zen 2 e Zen 3) con aggiornamenti del BIOS.',
    ru: 'Первые Ryzen выходят под сокет AM4, который благодаря обновлениям BIOS в итоге поддержит четыре архитектуры: Zen, Zen+, Zen 2 и Zen 3.' } },
  { year: '2019', title: 'AMD X570', src: ['wikiAmdChipsets', 'amdAm4'], desc: {
    es: 'El X570 lleva PCIe 4.0 al chipset de AM4: 16 líneas propias y la gráfica y el M.2 a PCIe 4.0 con un Ryzen 3000 o posterior.',
    en: 'The X570 brings PCIe 4.0 to the AM4 chipset: 16 lanes of its own, plus PCIe 4.0 graphics and M.2 with a Ryzen 3000 or newer.',
    fr: 'Le X570 apporte le PCIe 4.0 au chipset AM4 : 16 lignes propres, et la carte graphique et le M.2 en PCIe 4.0 avec un Ryzen 3000 ou plus récent.',
    de: 'Der X570 bringt PCIe 4.0 in den AM4-Chipsatz: 16 eigene Lanes, dazu Grafik und M.2 mit PCIe 4.0 ab einem Ryzen 3000.',
    it: 'L’X570 porta il PCIe 4.0 nel chipset AM4: 16 linee proprie, più grafica e M.2 in PCIe 4.0 con un Ryzen 3000 o successivo.',
    ru: 'X570 приносит PCIe 4.0 в чипсет AM4: 16 собственных линий, а видеокарта и M.2 работают в PCIe 4.0 с Ryzen 3000 и новее.' } },
  { year: '2021', title: 'Intel Z690', src: ['wikiLga1700'], desc: {
    es: 'Con el zócalo LGA 1700, el procesador da 16 líneas PCIe 5.0 para la gráfica y la placa puede ser DDR4 o DDR5.',
    en: 'With socket LGA 1700, the processor provides 16 PCIe 5.0 lanes for the graphics card, and the board can be DDR4 or DDR5.',
    fr: 'Avec le socket LGA 1700, le processeur fournit 16 lignes PCIe 5.0 pour la carte graphique et la carte mère peut être DDR4 ou DDR5.',
    de: 'Mit Sockel LGA 1700 liefert der Prozessor 16 PCIe-5.0-Lanes für die Grafikkarte, und das Board kann DDR4 oder DDR5 nutzen.',
    it: 'Con il socket LGA 1700 il processore fornisce 16 linee PCIe 5.0 per la scheda grafica e la scheda madre può essere DDR4 o DDR5.',
    ru: 'С сокетом LGA 1700 процессор даёт 16 линий PCIe 5.0 для видеокарты, а плата может быть с DDR4 или DDR5.' } },
  { year: '2022', title: 'AMD AM5', src: ['wikiSocketAm5'], desc: {
    es: 'AMD estrena el AM5 en septiembre: su primer zócalo LGA de escritorio (1718 contactos), solo DDR5 y PCIe 5.0 desde el procesador.',
    en: 'AMD launches AM5 in September: its first desktop LGA socket (1718 contacts), DDR5 only and PCIe 5.0 from the processor.',
    fr: 'AMD lance l’AM5 en septembre : son premier socket LGA de bureau (1718 contacts), uniquement DDR5 et PCIe 5.0 depuis le processeur.',
    de: 'AMD bringt im September AM5: den ersten Desktop-LGA-Sockel (1718 Kontakte), nur DDR5 und PCIe 5.0 direkt vom Prozessor.',
    it: 'AMD lancia l’AM5 a settembre: il suo primo socket LGA desktop (1718 contatti), solo DDR5 e PCIe 5.0 dal processore.',
    ru: 'В сентябре AMD выпускает AM5: свой первый настольный LGA-сокет (1718 контактов), только DDR5 и PCIe 5.0 от процессора.' } },
  { year: '2024', title: 'AMD X870E / X870', src: ['amdAm5'], desc: {
    es: 'Los primeros chipsets de AMD con USB4 de serie y PCIe 5.0 para la gráfica y el M.2 en todas sus placas.',
    en: 'AMD’s first chipsets with USB4 as standard and PCIe 5.0 for graphics and M.2 on every board.',
    fr: 'Les premiers chipsets d’AMD avec l’USB4 de série et le PCIe 5.0 pour la carte graphique et le M.2 sur toutes leurs cartes.',
    de: 'AMDs erste Chipsätze mit serienmäßigem USB4 und PCIe 5.0 für Grafik und M.2 auf jedem Board.',
    it: 'I primi chipset AMD con USB4 di serie e PCIe 5.0 per grafica e M.2 su tutte le schede.',
    ru: 'Первые чипсеты AMD со штатным USB4 и PCIe 5.0 для видеокарты и M.2 на всех платах.' } }
];

// ===== SALÓN DE LA FAMA DE LAS PLACAS BASE =====
// Sin ilustraciones: cada tarjeta lleva una placa dibujada con CSS (ver .mb-art en css/style.css)
const MB_HALL_OF_FAME = [
  { name: 'IBM PC (5150)', year: '1981', src: ['wikiIbmPc', 'wikiMotherboard'],
    desc: {
      es: 'Su placa reunía en una sola pieza el procesador, la memoria y cinco ranuras de expansión. Se considera la primera que merece el nombre de placa base.',
      en: 'Its board put the processor, memory and five expansion slots on a single piece. It is considered the first to deserve the name motherboard.',
      fr: 'Sa carte réunissait en une seule pièce le processeur, la mémoire et cinq connecteurs d’extension. On la considère comme la première vraie carte mère.',
      de: 'Seine Platine vereinte Prozessor, Speicher und fünf Erweiterungssteckplätze auf einem Teil. Sie gilt als die erste, die den Namen Mainboard verdient.',
      it: 'La sua scheda riuniva in un solo pezzo il processore, la memoria e cinque slot di espansione. È considerata la prima a meritare il nome di scheda madre.',
      ru: 'Его плата объединяла процессор, память и пять слотов расширения. Её считают первой, которая заслуживает названия «материнская плата».' },
    impact: { es: 'El punto de partida de todas las placas del PC.', en: 'The starting point of every PC motherboard.', fr: 'Le point de départ de toutes les cartes mères de PC.', de: 'Der Ausgangspunkt aller PC-Mainboards.', it: 'Il punto di partenza di tutte le schede madri dei PC.', ru: 'Отправная точка всех материнских плат ПК.' } },
  { name: 'Intel 440BX', year: '1998', src: ['wiki440bx'],
    desc: {
      es: 'Subió el bus frontal a 100 MHz para que los Pentium II rindieran más y los aficionados lo adoraron por lo bien que aguantaba el overclocking.',
      en: 'It raised the front-side bus to 100 MHz so the Pentium II could perform better, and enthusiasts loved how well it overclocked.',
      fr: 'Il a porté le bus système à 100 MHz pour mieux exploiter les Pentium II, et les passionnés l’ont adoré pour sa facilité d’overclocking.',
      de: 'Er hob den Frontsidebus auf 100 MHz, damit der Pentium II mehr leisten konnte, und Enthusiasten liebten ihn für seine Übertaktbarkeit.',
      it: 'Ha portato il bus di sistema a 100 MHz per far rendere di più i Pentium II e gli appassionati lo hanno amato per quanto bene reggeva l’overclock.',
      ru: 'Он поднял системную шину до 100 МГц, чтобы Pentium II работали быстрее, а энтузиасты полюбили его за отличный разгон.' },
    impact: { es: 'Uno de los chipsets más populares de Intel.', en: 'One of Intel’s most popular chipsets.', fr: 'L’un des chipsets les plus populaires d’Intel.', de: 'Einer der beliebtesten Chipsätze von Intel.', it: 'Uno dei chipset Intel più popolari.', ru: 'Один из самых популярных чипсетов Intel.' } },
  { name: 'ABIT BP6', year: '1999', src: ['wikiBp6'],
    desc: {
      es: 'La primera placa que permitió usar dos Celeron sin modificar en multiprocesamiento simétrico (SMP), con el chipset 440BX.',
      en: 'The first board to run two unmodified Celeron processors in symmetric multiprocessing (SMP), built on the 440BX chipset.',
      fr: 'La première carte à faire tourner deux Celeron non modifiés en multitraitement symétrique (SMP), avec le chipset 440BX.',
      de: 'Das erste Board, das zwei unveränderte Celeron im symmetrischen Multiprocessing (SMP) betreiben konnte, auf Basis des 440BX.',
      it: 'La prima scheda a far funzionare due Celeron non modificati in multiprocessing simmetrico (SMP), con il chipset 440BX.',
      ru: 'Первая плата, позволившая запустить два немодифицированных Celeron в режиме симметричной многопроцессорности (SMP), на чипсете 440BX.' },
    impact: { es: 'Acercó los equipos con dos procesadores al gran público.', en: 'It made dual-processor machines affordable for mainstream users.', fr: 'Elle a rendu les machines biprocesseurs accessibles au grand public.', de: 'Es machte Doppelprozessor-Rechner für den Massenmarkt erschwinglich.', it: 'Ha reso accessibili al grande pubblico i PC con due processori.', ru: 'Сделала двухпроцессорные компьютеры доступными обычным пользователям.' } },
  { name: 'Intel X58', year: '2008', src: ['wikiX58'],
    desc: {
      es: 'El chipset de los primeros Core i7. El controlador de memoria pasó al procesador, así que el X58 ya no tenía interfaz de memoria: se unía a la CPU por QPI.',
      en: 'The chipset of the first Core i7. The memory controller moved into the processor, so the X58 no longer had a memory interface: it linked to the CPU over QPI.',
      fr: 'Le chipset des premiers Core i7. Le contrôleur mémoire est passé dans le processeur : le X58 n’avait plus d’interface mémoire et se reliait au CPU par QPI.',
      de: 'Der Chipsatz der ersten Core i7. Der Speichercontroller wanderte in den Prozessor, daher hatte der X58 keine Speicherschnittstelle mehr und war per QPI angebunden.',
      it: 'Il chipset dei primi Core i7. Il controller di memoria è passato nel processore, quindi l’X58 non aveva più un’interfaccia di memoria: si collegava alla CPU via QPI.',
      ru: 'Чипсет первых Core i7. Контроллер памяти переехал в процессор, поэтому у X58 уже не было интерфейса памяти: он связывался с CPU по QPI.' },
    impact: { es: 'Marcó el paso de la memoria del chipset al procesador.', en: 'It marked the move of memory from the chipset to the processor.', fr: 'Il a marqué le passage de la mémoire du chipset au processeur.', de: 'Er markierte den Umzug des Speichers vom Chipsatz in den Prozessor.', it: 'Ha segnato il passaggio della memoria dal chipset al processore.', ru: 'Ознаменовал переход памяти от чипсета к процессору.' } },
  { name: 'AMD AM4', year: '2017', src: ['wikiSocketAm4', 'amdAm4', 'wikiRyzen'],
    desc: {
      es: 'El zócalo de los primeros Ryzen (2017) siguió recibiendo procesadores nuevos años después, como el Ryzen 7 5700X3D de 2024. En 2022 AMD amplió oficialmente los Ryzen 5000 a las placas de la serie 300.',
      en: 'The socket of the first Ryzen chips (2017) kept getting new processors years later, such as the 2024 Ryzen 7 5700X3D. In 2022 AMD officially extended Ryzen 5000 support to 300-series boards.',
      fr: 'Le socket des premiers Ryzen (2017) a continué de recevoir de nouveaux processeurs des années plus tard, comme le Ryzen 7 5700X3D de 2024. En 2022, AMD a officiellement étendu la prise en charge des Ryzen 5000 aux cartes de la série 300.',
      de: 'Der Sockel der ersten Ryzen (2017) bekam noch Jahre später neue Prozessoren, etwa den Ryzen 7 5700X3D von 2024. 2022 erweiterte AMD die Unterstützung der Ryzen 5000 offiziell auf Boards der 300er-Serie.',
      it: 'Il socket dei primi Ryzen (2017) ha continuato a ricevere nuovi processori anni dopo, come il Ryzen 7 5700X3D del 2024. Nel 2022 AMD ha esteso ufficialmente il supporto dei Ryzen 5000 alle schede della serie 300.',
      ru: 'Сокет первых Ryzen (2017) продолжал получать новые процессоры и годы спустя — например, Ryzen 7 5700X3D 2024 года. В 2022 году AMD официально добавила поддержку Ryzen 5000 на платы 300-й серии.' },
    impact: { es: 'Demostró que una placa puede durar varias generaciones de procesadores.', en: 'It proved a board can last several processor generations.', fr: 'Il a prouvé qu’une carte mère peut durer plusieurs générations de processeurs.', de: 'Er bewies, dass ein Board mehrere Prozessorgenerationen überdauern kann.', it: 'Ha dimostrato che una scheda madre può durare diverse generazioni di processori.', ru: 'Доказал, что одна плата может пережить несколько поколений процессоров.' } },
  { name: 'AMD AM5', year: '2022', src: ['wikiSocketAm5', 'amdAm5'],
    desc: {
      es: 'El primer zócalo LGA de AMD para escritorio, con DDR5 y PCIe 5.0. AMD dice que todas las placas AM5 admiten todos los procesadores AM5.',
      en: 'AMD’s first desktop LGA socket, with DDR5 and PCIe 5.0. AMD states that every AM5 board supports every AM5 processor.',
      fr: 'Le premier socket LGA de bureau d’AMD, avec DDR5 et PCIe 5.0. AMD affirme que toutes les cartes AM5 acceptent tous les processeurs AM5.',
      de: 'AMDs erster Desktop-LGA-Sockel, mit DDR5 und PCIe 5.0. Laut AMD unterstützt jedes AM5-Board jeden AM5-Prozessor.',
      it: 'Il primo socket LGA desktop di AMD, con DDR5 e PCIe 5.0. AMD afferma che tutte le schede AM5 supportano tutti i processori AM5.',
      ru: 'Первый настольный LGA-сокет AMD с DDR5 и PCIe 5.0. По словам AMD, любая плата AM5 поддерживает любой процессор AM5.' },
    impact: { es: 'Ryzen 7000, 8000 y 9000 en las mismas placas.', en: 'Ryzen 7000, 8000 and 9000 on the same boards.', fr: 'Ryzen 7000, 8000 et 9000 sur les mêmes cartes.', de: 'Ryzen 7000, 8000 und 9000 auf denselben Boards.', it: 'Ryzen 7000, 8000 e 9000 sulle stesse schede.', ru: 'Ryzen 7000, 8000 и 9000 на одних и тех же платах.' } }
];

// ===== COMPATIBILIDAD PROCESADOR ↔ PLACA =====
// Funciones puras (sin DOM): las usan las herramientas de pages/mb-tools.html, el recomendador y, más
// adelante, «Monta tu PC». `cpu` es una CPU de js/data-cpu.js con su `segment`; `platforms`, CPU_PLATFORMS.

// Series del chipset en las que encaja un procesador del catálogo
function mbSeriesOf(cpu) {
  return Object.keys(MB_SERIES).filter(id => {
    const s = MB_SERIES[id];
    if (!s.arch.includes(cpu.arch)) return false;
    if (s.pro !== undefined && s.pro !== /\bPRO\b/.test(cpu.name)) return false;
    return !s.segment || s.segment === cpu.segment;
  });
}

// Estado de un procesador en un chipset: 'yes', 'bios', 'beta', 'no' o null (otro zócalo)
function mbSupportStatus(cpu, chipset) {
  if (!cpu || !chipset || cpu.socket !== chipset.socket) return null;
  const series = mbSeriesOf(cpu);
  const found = chipset.support.filter(([id]) => series.includes(id)).map(([, status]) => status);
  if (!found.length) return 'no';
  // Si encaja en varias series, la más favorable
  return ['yes', 'bios', 'beta', 'no'].find(s => found.includes(s));
}

// Tipos de memoria del procesador ('DDR5', 'DDR4'…), sacados de sus velocidades oficiales
const mbCpuMemory = cpu => [...new Set((cpu.mem || []).map(m => m.split('-')[0]))];

// Comprobación completa. options.memory: tipo de memoria de la placa cuando la plataforma admite dos
// (LGA 1700); si no se indica, se prueba con todos los de la plataforma.
// Devuelve { status: 'ok' | 'warn' | 'fail', checks: [{ id, status, … }] }
function mbCheckCompat(cpu, chipset, platforms, options = {}) {
  const checks = [];
  const sameSocket = cpu.socket === chipset.socket;
  checks.push({ id: 'socket', status: sameSocket ? 'ok' : 'fail', cpu: cpu.socket, board: chipset.socket });
  if (sameSocket) {
    const support = mbSupportStatus(cpu, chipset);
    checks.push({ id: 'chipset', status: support === 'yes' ? 'ok' : support === 'no' ? 'fail' : 'warn', support });
    const platform = (platforms || {})[chipset.socket] || { memory: [] };
    const boardMemory = options.memory && platform.memory.includes(options.memory) ? [options.memory] : platform.memory;
    const cpuMemory = mbCpuMemory(cpu);
    const shared = boardMemory.filter(m => cpuMemory.includes(m));
    checks.push({ id: 'memory', status: shared.length ? 'ok' : 'fail', board: boardMemory, cpu: cpuMemory, shared });
    // El overclocking no impide montar el procesador: es un aviso
    checks.push({ id: 'oc', status: chipset.ocCpu === false ? 'info' : 'ok', ocCpu: chipset.ocCpu, ocMem: chipset.ocMem });
  }
  const status = checks.some(c => c.status === 'fail') ? 'fail' : checks.some(c => c.status === 'warn') ? 'warn' : 'ok';
  return { status, checks };
}

// ===== BÚSQUEDA GLOBAL (Ctrl+K) =====
// Cada componente apunta su buscador en window.SEARCH_PROVIDERS (ver js/features.js); así el buscador
// no cambia al añadir componentes. Solo en el navegador (las pruebas leen este archivo sin window).
if (typeof window !== 'undefined') {
  (window.SEARCH_PROVIDERS = window.SEARCH_PROVIDERS || []).push({
    id: 'motherboard',
    order: 3,
    type: 'comp.motherboard_short',
    group: 'comp.motherboard',
    items: () => MB_CHIPSETS,
    keywords: c => `${c.brand} ${c.socket} ${c.year || ''} ${c.boards.map(b => b.name).join(' ')}`,
    meta: c => [window.tr(`mb.seg_${c.segment}`), c.socket, c.year].filter(Boolean).join(' · '),
    open: c => (typeof window.openMbModal === 'function' ? (window.openMbModal(c.name), true) : false),
    href: c => `${window.pageHref(`mb-${c.segment}`)}?chipset=${encodeURIComponent(c.name)}`,
    pages: [
      { id: 'mb', key: 'comp.motherboard', icon: 'board' },
      { id: 'mb-desktop', key: 'mb.catalog_title', icon: 'board' },
      { id: 'mb-compare', key: 'comp.cmp_mb', icon: 'compare' },
      { id: 'mb-tools', key: 'mb_tools.tab_compat', icon: 'tool' }
    ]
  });
}
