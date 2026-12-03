// ===== BASE DE DATOS DE ALMACENAMIENTO =====
// Mismas reglas que js/data.js, js/data-cpu.js, js/data-mb.js y js/data-ram.js: cada dato indica de dónde
// sale y lo que no se ha podido verificar queda a null («pendiente», se muestra «—»), nunca inventado.
// El catálogo es de modelos (una ficha del fabricante por modelo) y cada modelo lleva sus capacidades en
// `variants`, porque la velocidad, la resistencia y la caché cambian con la capacidad.
// Campos de un modelo:
//   id, brand, name         identificador en la web (?drive=…), marca y nombre para mostrar (únicos)
//   kind                    'nvme' (SSD PCIe), 'sata' (SSD SATA) o 'hdd' (disco duro SATA)
//   form                    '2280', '2242' o '2230' (M.2, ancho × largo en mm), '25' (2,5") o '35' (3,5")
//   pcie, lanes, nvme       solo NVMe: versión y líneas de PCIe y versión de NVMe; alt: otra forma de
//                           conectarse ({ pcie, lanes }), como PCIe 5.0 ×2 en los 990 EVO
//   nand, dram              SSD: 'tlc' o 'qlc' y DRAM propia (true, false); null si la ficha no lo da
//                           (nandBig: otra memoria a partir de esa capacidad)
//   years                   años de garantía; en los SSD, o hasta agotar los TBW (lo que llegue antes)
//   line, load              HDD: para qué lo vende el fabricante ('pc', 'nas', 'video', 'server') y carga
//                           de trabajo al año (TB)
//   max                     cifras «hasta» de las fichas que no las dan por capacidad: read, write, iopsR,
//                           iopsW, tbw
//   variants (SSD)          gb, read y write (MB/s, secuencial), iopsR e iopsW (miles de IOPS, lectura y
//                           escritura aleatoria), tbw, cache (MB de DRAM), part (referencia)
//   variants (HDD)          gb, part, rate (MB/s, transferencia sostenida máxima), cache (MB), rpm,
//                           rec ('CMR' o 'SMR') y mm (grosor, en los de 2,5")
//   url, src                ficha técnica del fabricante y claves de STORAGE_SOURCES
// Si una ficha lista varias referencias de la misma capacidad, se usa la primera. No hay precios ni años de
// lanzamiento: las fichas no los dan (ver docs/PROGRESO.md). 1 TB = 1000 GB, como en las fichas.

const STORAGE_DATA_META = {
  reviewed: '2026-12-03'
};

const STORAGE_SOURCES = {
  // Fabricantes (la ficha de cada modelo va en su `url`)
  samsung: { name: 'Samsung Semiconductor — Internal SSD', url: 'https://semiconductor.samsung.com/consumer-storage/internal-ssd/' },
  samsung990Pro: { name: 'Samsung Newsroom — 990 PRO 4 TB', url: 'https://news.samsung.com/de/ssd-990-pro-und-990-pro-heatsink-mit-4-tb' },
  sandisk: { name: 'SanDisk — Internal SSD', url: 'https://www.sandisk.com/products/ssd/internal-ssd' },
  wd: { name: 'Western Digital — Internal drives', url: 'https://www.westerndigital.com/products/internal-drives' },
  seagate: { name: 'Seagate — Hard drives', url: 'https://www.seagate.com/products/hard-drives/' },
  toshiba: { name: 'Toshiba — Internal hard drives', url: 'https://www.toshiba-storage.com/products/internal-hard-drives/' },
  corsair: { name: 'Corsair — Storage', url: 'https://www.corsair.com/us/en/c/data-storage' },
  transcend: { name: 'Transcend — Internal SSD', url: 'https://www.transcend-info.com/product/internal-ssd' },
  kioxia: { name: 'KIOXIA — EXCERIA PLUS G3 NVMe SSD', url: 'https://europe.kioxia.com/en-mea/personal/ssd/exceria-plus-g3-nvme-ssd.html' },
  corsairMp700: { name: 'Corsair — MP700 ELITE vs MP700 PRO vs MP700 PRO SE', url: 'https://www.corsair.com/us/en/explorer/diy-builder/storage/mp700-elite-vs-mp700-pro-vs-mp700-pro-se/' },
  corsairMicro: { name: 'Corsair — MP700 MICRO vs MP600 MICRO', url: 'https://www.corsair.com/us/en/explorer/diy-builder/storage/mp700-micro-vs-mp600-micro-whats-the-difference/' },
  corsairDram: { name: 'Corsair — Which CORSAIR SSDs have a DRAM cache', url: 'https://www.corsair.com/us/en/explorer/diy-builder/storage/which-corsair-ssds-have-a-dram-cache/' },
  // Estándares e historia
  wikiPcie: { name: 'Wikipedia — PCI Express', url: 'https://en.wikipedia.org/wiki/PCI_Express' },
  wikiNvme: { name: 'Wikipedia — NVM Express', url: 'https://en.wikipedia.org/wiki/NVM_Express' },
  wikiM2: { name: 'Wikipedia — M.2', url: 'https://en.wikipedia.org/wiki/M.2' },
  wikiSata: { name: 'Wikipedia — SATA', url: 'https://en.wikipedia.org/wiki/SATA' },
  wikiAta: { name: 'Wikipedia — Parallel ATA', url: 'https://en.wikipedia.org/wiki/Parallel_ATA' },
  wikiHdd: { name: 'Wikipedia — Hard disk drive', url: 'https://en.wikipedia.org/wiki/Hard_disk_drive' },
  wikiHddHistory: { name: 'Wikipedia — History of hard disk drives', url: 'https://en.wikipedia.org/wiki/History_of_hard_disk_drives' },
  wikiSsd: { name: 'Wikipedia — Solid-state drive', url: 'https://en.wikipedia.org/wiki/Solid-state_drive' },
  wikiRamac: { name: 'Wikipedia — IBM 305 RAMAC', url: 'https://en.wikipedia.org/wiki/IBM_305_RAMAC' },
  wikiSt506: { name: 'Wikipedia — ST-506/ST-412', url: 'https://en.wikipedia.org/wiki/ST-506/ST-412' },
  wikiRaptor: { name: 'Wikipedia — Western Digital Raptor', url: 'https://en.wikipedia.org/wiki/Western_Digital_Raptor' },
  wikiX25m: { name: 'Wikipedia — X25-M', url: 'https://en.wikipedia.org/wiki/X25-M' },
  wikiHamr: { name: 'Wikipedia — Heat-assisted magnetic recording', url: 'https://en.wikipedia.org/wiki/Heat-assisted_magnetic_recording' },
  wikiMlc: { name: 'Wikipedia — Multi-level cell', url: 'https://en.wikipedia.org/wiki/Multi-level_cell' },
  wikiSmr: { name: 'Wikipedia — Shingled magnetic recording', url: 'https://en.wikipedia.org/wiki/Shingled_magnetic_recording' },
  // Espacio que piden los programas (herramienta «¿Cuánto espacio?»)
  msWin11: { name: 'Microsoft — Windows 11 specifications', url: 'https://www.microsoft.com/en-us/windows/windows-11-specifications' },
  ubuntu: { name: 'Ubuntu — Download Ubuntu Desktop', url: 'https://ubuntu.com/download/desktop' },
  msVs2026: { name: 'Microsoft Learn — Visual Studio 2026 system requirements', url: 'https://learn.microsoft.com/en-us/visualstudio/releases/2026/vs-system-requirements' },
  androidStudio: { name: 'Android Developers — Install Android Studio', url: 'https://developer.android.com/studio/install' },
  photoshop: { name: 'Adobe — Photoshop system requirements', url: 'https://helpx.adobe.com/photoshop/system-requirements.html' },
  premiere: { name: 'Adobe — Premiere system requirements', url: 'https://helpx.adobe.com/premiere-pro/system-requirements.html' },
  lightroom: { name: 'Adobe — Lightroom Classic system requirements', url: 'https://helpx.adobe.com/lightroom-classic/system-requirements.html' },
  youtube: { name: 'YouTube Help — Recommended upload encoding settings', url: 'https://support.google.com/youtube/answer/1722171' }
};
const steamGame = (key, name, id) => [key, { name: `Steam — ${name} (system requirements)`, url: `https://store.steampowered.com/app/${id}/` }];
Object.assign(STORAGE_SOURCES, Object.fromEntries([
  steamGame('steamCyberpunk', 'Cyberpunk 2077', 1091500),
  steamGame('steamBg3', 'Baldur’s Gate 3', 1086940),
  steamGame('steamMsfs2024', 'Microsoft Flight Simulator 2024', 2537590),
  steamGame('steamStarfield', 'Starfield', 1716740),
  steamGame('steamWukong', 'Black Myth: Wukong', 2358720),
  steamGame('steamGta5', 'Grand Theft Auto V Enhanced', 3240220),
  steamGame('steamElden', 'Elden Ring', 1245620),
  steamGame('steamCs2', 'Counter-Strike 2', 730),
  steamGame('steamRdr2', 'Red Dead Redemption 2', 1174180),
  steamGame('steamMhWilds', 'Monster Hunter Wilds', 2246340),
  steamGame('steamCod', 'Call of Duty', 1938090),
  steamGame('steamRivals', 'Marvel Rivals', 2767030),
  steamGame('steamAcShadows', 'Assassin’s Creed Shadows', 3159330)
]));

// ===== INTERFACES Y FORMATOS =====
// Velocidad máxima útil de cada línea PCIe (MB/s), ya descontada la codificación, por versión (Wikipedia).
// Un SSD M.2 usa hasta 4 líneas. SATA de 6 Gbit/s, con codificación 8b/10b: 600 MB/s.
const STORAGE_PCIE_LANE = { 1: 250, 2: 500, 3: 984.6, 4: 1969.2, 5: 3938.5 };
const STORAGE_SATA_MBS = 600;
// Interfaces de la tabla del resumen: gts = GT/s por línea (Gbit/s en SATA); year: año de la especificación
const STORAGE_IFACES = [
  { id: 'sata', name: 'SATA 6 Gbit/s', pcie: null, lanes: null, gts: 6, year: 2009, proto: 'AHCI', src: ['wikiSata'] },
  { id: 'pcie3', name: 'PCIe 3.0 ×4', pcie: 3, lanes: 4, gts: 8, year: 2010, proto: 'NVMe', src: ['wikiPcie'] },
  { id: 'pcie4', name: 'PCIe 4.0 ×4', pcie: 4, lanes: 4, gts: 16, year: 2017, proto: 'NVMe', src: ['wikiPcie'] },
  { id: 'pcie5', name: 'PCIe 5.0 ×4', pcie: 5, lanes: 4, gts: 32, year: 2019, proto: 'NVMe', src: ['wikiPcie'] }
];
// Formatos: medidas (mm) de las tarjetas M.2 (ancho × largo: es lo que significa el número)
const STORAGE_FORMATS = [
  { id: '2280', name: 'M.2 2280', size: [22, 80], kinds: ['nvme', 'sata'], src: ['wikiM2'] },
  { id: '2242', name: 'M.2 2242', size: [22, 42], kinds: ['nvme'], src: ['wikiM2'] },
  { id: '2230', name: 'M.2 2230', size: [22, 30], kinds: ['nvme'], src: ['wikiM2'] },
  { id: '25', name: '2.5″', size: null, kinds: ['sata', 'hdd'], src: ['wikiHdd'] },
  { id: '35', name: '3.5″', size: null, kinds: ['hdd'], src: ['wikiHdd'] }
];

// ===== CATÁLOGO =====
const SAMSUNG_PDF = file => `https://download.semiconductor.samsung.com/resources/${file}`;
const SANDISK_PDF = file => `https://www.sandisk.com/tools/documentRequestHandler?docPath=/content/dam/asset-library/en_us/assets/public/sandisk/product/internal-drives/${file}`;
const SANDISK_DOC = file => `https://documents.sandisk.com/content/dam/asset-library/en_us/assets/public/sandisk/product/internal-drives/${file}`;
const WD_PDF = file => `https://documents.westerndigital.com/content/dam/doc-library/en_us/assets/public/western-digital/product/internal-drives/${file}`;
const CORSAIR_SSD = path => `https://www.corsair.com/us/en/p/data-storage/${path}`;
// Capacidades de un SSD: [gb, lectura, escritura, IOPS lectura, IOPS escritura, TBW, caché DRAM (MB), referencia]
const ssd = rows => rows.map(([gb, read = null, write = null, iopsR = null, iopsW = null, tbw = null, cache = null, part = null]) => ({ gb, read, write, iopsR, iopsW, tbw, cache, part }));
// Solo capacidad y referencia (fichas con cifras «hasta», sin desglose por capacidad)
const ssdParts = rows => rows.map(([gb, part = null]) => ({ gb, read: null, write: null, iopsR: null, iopsW: null, tbw: null, cache: null, part }));
// Capacidades de un disco duro: [gb, referencia, transferencia, caché (MB), rpm, grabación, grosor (mm)]
const hdd = rows => rows.map(([gb, part, rate = null, cache = null, rpm = null, rec = null, mm = null]) => ({ gb, part, rate, cache, rpm, rec, mm }));

const STORAGE_DRIVES = [
  // ---------- NVMe PCIe 5.0 ----------
  { id: 'samsung-9100-pro', brand: 'samsung', name: '9100 PRO', kind: 'nvme', form: '2280', pcie: 5, lanes: 4, nvme: '2.0', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_NVMe_SSD_9100_PRO_Datasheet_Rev.1.0.pdf'), src: ['samsung'], variants: ssd([
    [1000, 14700, 13300, 1850, 2600, 600, 1024, 'MZ-VAP1T0BW'], [2000, 14700, 13400, 1850, 2600, 1200, 2048, 'MZ-VAP2T0BW'], [4000, 14800, 13400, 2200, 2600, 2400, 4096, 'MZ-VAP4T0BW'],
    // La ficha (Rev. 1.0) deja las IOPS de la de 8 TB por determinar
    [8000, 14800, 13400, null, null, 4800, 8192, 'MZ-VAP8T0BW']]) },
  { id: 'wd-black-sn8100', brand: 'wd', name: 'WD_BLACK SN8100', kind: 'nvme', form: '2280', pcie: 5, lanes: 4, nvme: '2.0', nand: 'tlc', dram: true, years: 5, url: SANDISK_DOC('wd-black-ssd/data-sheet-wd-black-sn8100-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [1000, 14900, 11000, 1600, 2400, 600, null, 'WDS100T1X0M'], [2000, 14900, 14000, 2300, 2400, 1200, null, 'WDS200T1X0M'], [4000, 14900, 14000, 2300, 2400, 2400, null, 'WDS400T1X0M'], [8000, 14900, 13200, 2200, 2400, 4800, null, 'WDS800T1X0M']]) },
  { id: 'corsair-mp700-pro-xt', brand: 'corsair', name: 'MP700 PRO XT', kind: 'nvme', form: '2280', pcie: 5, lanes: 4, nvme: null, nand: 'tlc', dram: true, years: 5, max: { read: 14900, write: 14500, iopsR: 2700, iopsW: 3300 }, url: CORSAIR_SSD('cssd-f20gbmp700pxnh/mp700-pro-xt-2tb-pcie-5-0-x4-nvme-m-2-ssd'), src: ['corsair', 'corsairMp700', 'corsairDram'], variants: ssdParts([[1000], [2000], [4000]]) },
  { id: 'corsair-mp700-elite', brand: 'corsair', name: 'MP700 ELITE', kind: 'nvme', form: '2280', pcie: 5, lanes: 4, nvme: '2.0', nand: 'tlc', dram: false, years: 5, max: { read: 10000, write: 8500, iopsR: 1300, iopsW: 1400, tbw: 1200 }, url: CORSAIR_SSD('cssd-f1000gbmp700enh/mp700-elite-1tb-pcie-5-0-gen-5-x4-nvme-m-2-ssd-cssd-f1000gbmp700enh'), src: ['corsair', 'corsairMp700', 'corsairDram'], variants: ssdParts([[1000], [2000]]) },
  { id: 'corsair-mp700-micro', brand: 'corsair', name: 'MP700 MICRO', kind: 'nvme', form: '2242', pcie: 5, lanes: 4, nvme: null, nand: 'tlc', dram: false, years: 5, max: { read: 10000, write: 8500, iopsR: 1300, iopsW: 1400 }, url: CORSAIR_SSD('cssd-f2000gbmp700mcr/mp700-micro-2tb-pcie-5-0-x4-nvme-m-2-2242-ssd-cssd-f2000gbmp700mcr'), src: ['corsair', 'corsairMicro', 'corsairDram'], variants: ssdParts([[2000], [4000]]) },
  { id: 'seagate-firecuda-540', brand: 'seagate', name: 'FireCuda 540', kind: 'nvme', form: '2280', pcie: 5, lanes: 4, nvme: '2.0', nand: 'tlc', dram: true, years: 5, url: 'https://www.seagate.com/content/dam/seagate/assets/support/internal-hard-drive/ssd/firecuda-540-ssd/_shared/files/Seagate_FireCuda_540_SSD_Product_Manual-204962300A.pdf', src: ['seagate'], variants: ssd([
    [1000, 9500, 8500, 1300, 1500, 1000, null, 'ZP1000GM30004'], [2000, 10000, 10000, 1490, 1500, 2000, null, 'ZP2000GM30004']]) },
  // ---------- NVMe PCIe 4.0 ----------
  { id: 'samsung-990-pro', brand: 'samsung', name: '990 PRO', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: '2.0', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_NVMe_SSD_990_PRO_Datasheet_Rev.1.0.pdf'), src: ['samsung', 'samsung990Pro'], variants: ssd([
    [1000, 7450, 6900, 1200, 1550, 600, 1024, 'MZ-V9P1T0BW'], [2000, 7450, 6900, 1400, 1550, 1200, 2048, 'MZ-V9P2T0BW'], [4000, 7450, 6900, 1600, 1550, 2400, 4096, 'MZ-V9P4T0BW']]) },
  { id: 'samsung-990-evo-plus', brand: 'samsung', name: '990 EVO Plus', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, alt: { pcie: 5, lanes: 2 }, nvme: '2.0', nand: 'tlc', dram: null, years: 5, url: SAMSUNG_PDF('brochure/Samsung_990_EVO_Plus_Brochure.pdf'), src: ['samsung'], variants: ssd([
    [1000, 7150, 6300, 850, 1350, 600, null, 'MZ-V9S1T0'], [2000, 7250, 6300, 1000, 1350, 1200, null, 'MZ-V9S2T0'], [4000, 7250, 6300, 1050, 1400, 2400, null, 'MZ-V9S4T0']]) },
  { id: 'samsung-990-evo', brand: 'samsung', name: '990 EVO', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, alt: { pcie: 5, lanes: 2 }, nvme: '2.0', nand: 'tlc', dram: null, years: 5, url: SAMSUNG_PDF('brochure/990_evo_brochure_web.pdf'), src: ['samsung'], variants: ssd([
    [1000, 5000, 4200, 680, 800, 600, null, 'MZ-V9E1T0BW'], [2000, 5000, 4200, 700, 800, 1200, null, 'MZ-V9E2T0BW']]) },
  { id: 'samsung-980-pro', brand: 'samsung', name: '980 PRO', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: '1.3c', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung-NVMe-SSD-980-PRO-Data-Sheet_Rev.2.1_10129504060695.pdf'), src: ['samsung'], variants: ssd([
    [250, 6400, 2700, 500, 600, 150, 512, 'MZ-V8P250BW'], [500, 6900, 5000, 800, 1000, 300, 512, 'MZ-V8P500BW'], [1000, 7000, 5000, 1000, 1000, 600, 1024, 'MZ-V8P1T0BW'], [2000, 7000, 5100, 1000, 1000, 1200, 2048, 'MZ-V8P2T0BW']]) },
  { id: 'wd-black-sn850x', brand: 'wd', name: 'WD_BLACK SN850X', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', dram: null, years: 5, url: SANDISK_PDF('wd-black-ssd/data-sheet-wd-black-sn850x-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [1000, 7300, 6300, 800, 1100, 600, null, 'WDS100T2X0E'], [2000, 7300, 6600, 1200, 1100, 1200, null, 'WDS200T2X0E'], [4000, 7300, 6600, 1200, 1100, 2400, null, 'WDS400T2X0E'], [8000, 7200, 6600, 1200, 1200, 4800, null, 'WDS800T2X0E']]) },
  { id: 'wd-black-sn7100', brand: 'wd', name: 'WD_BLACK SN7100', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', dram: false, years: 5, url: SANDISK_DOC('wd-black-ssd/data-sheet-wd-black-sn7100-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [500, 6800, 5800, 760, 1200, 300, null, 'WDS500G4X0E'], [1000, 7250, 6900, 1000, 1400, 600, null, 'WDS100T4X0E'], [2000, 7250, 6900, 1000, 1400, 1200, null, 'WDS200T4X0E'], [4000, 7000, 6700, 900, 1350, 2400, null, 'WDS400T4X0E']]) },
  { id: 'wd-black-sn770m', brand: 'wd', name: 'WD_BLACK SN770M', kind: 'nvme', form: '2230', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', dram: null, years: 5, url: SANDISK_PDF('wd-black-ssd/data-sheet-wd-black-sn770m-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [500, 5000, 4000, 460, 800, 300, null, 'WDS500G3X0G'], [1000, 5150, 4900, 740, 800, 600, null, 'WDS100T3X0G'], [2000, 5150, 4850, 650, 800, 1200, null, 'WDS200T3X0G']]) },
  { id: 'wd-blue-sn5100', brand: 'wd', name: 'WD Blue SN5100', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: null, nand: 'qlc', dram: null, years: 5, url: SANDISK_PDF('wd-blue-sn5100-nvme-ssd/data-sheet-wd-blue-sn5100-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [500, 6600, 5600, 660, 1100, 300, null, 'WDS500G5B0E'], [1000, 7100, 6700, 1000, 1300, 600, null, 'WDS100T5B0E'], [2000, 7100, 6700, 1000, 1300, 900, null, 'WDS200T5B0E'], [4000, 6900, 6700, 900, 1100, 1200, null, 'WDS400T5B0E']]) },
  { id: 'wd-blue-sn5000', brand: 'wd', name: 'WD Blue SN5000', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', nandBig: { gb: 4000, nand: 'qlc' }, dram: null, years: 5, url: 'https://www.sandisk.com/tools/documentRequestHandler?docPath=/content/dam/doc-library/en_us/assets/public/western-digital/product/internal-drives/wd-blue-nvme-ssd/data-sheet-wd-blue-sn5000-nvme-ssd.pdf', src: ['sandisk'], variants: ssd([
    [500, 5000, 4000, 460, 770, 300, null, 'WDS500G4B0E'], [1000, 5150, 4900, 730, 770, 600, null, 'WDS100T4B0E'], [2000, 5150, 4850, 650, 770, 900, null, 'WDS200T4B0E'], [4000, 5500, 5000, 690, 900, 1200, null, 'WDS400T4B0E']]) },
  // SN3000: la ficha da también una versión QLC (…4G0E); esta es la TLC (…5G0E). No da escritura ni IOPS
  { id: 'wd-green-sn3000', brand: 'wd', name: 'WD Green SN3000', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', dram: null, years: 3, url: SANDISK_PDF('wd-green-ssd/data-sheet-wd-green-sn3000-nvme-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [250, 4000, null, null, null, 50, null, 'WDS250G5G0E'], [500, 5000, null, null, null, 100, null, 'WDS500G5G0E'], [1000, 5000, null, null, null, 150, null, 'WDS100T5G0E'], [2000, 5000, null, null, null, 250, null, 'WDS200T5G0E']]) },
  { id: 'seagate-firecuda-530r', brand: 'seagate', name: 'FireCuda 530R', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: '1.4', nand: 'tlc', dram: null, years: 5, url: 'https://www.seagate.com/content/dam/seagate/en/content-fragments/products/datasheets/firecuda-530r-ssd/firecuda-530r-ssd-DS7-1-2403US-en_US.pdf', src: ['seagate'], variants: ssd([
    [1000, 7400, 7000, 1300, 1300, 1100, null, 'ZP1000GM30063'], [2000, 7400, 6900, 1300, 1300, 2400, null, 'ZP2000GM30063'], [4000, 7400, 6800, 1300, 1300, 5050, null, 'ZP4000GM30063']]) },
  { id: 'seagate-firecuda-530', brand: 'seagate', name: 'FireCuda 530', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: '1.4', nand: 'tlc', dram: null, years: 5, url: 'https://www.seagate.com/files/www-content/datasheets/pdfs/firecuda-530-ssd-DS2059-3-2112GB-en_GB.pdf', src: ['seagate'], variants: ssd([
    [500, 7000, 3000, 400, 700, 640, null, 'ZP500GM30013'], [1000, 7300, 6000, 800, 1000, 1275, null, 'ZP1000GM30013'], [2000, 7300, 6900, 1000, 1000, 2550, null, 'ZP2000GM30013'], [4000, 7250, 6900, 1000, 1000, 5100, null, 'ZP4000GM30013']]) },
  // KIOXIA EXCERIA PLUS G3 (Fase M, el SSD de «Mi PC»): la web lista HMB entre sus funciones, pero no dice
  // si lleva DRAM propia (null). Ficha leída el 03/12/2026
  { id: 'kioxia-exceria-plus-g3', brand: 'kioxia', name: 'EXCERIA PLUS G3', kind: 'nvme', form: '2280', pcie: 4, lanes: 4, nvme: '1.4', nand: 'tlc', dram: null, years: 5, url: 'https://europe.kioxia.com/en-mea/personal/ssd/exceria-plus-g3-nvme-ssd.html', src: ['kioxia'], variants: ssd([
    [1000, 5000, 3900, 770, 950, 600, null, 'LSD10Z001TG8'], [2000, 5000, 3900, 680, 950, 1200, null, 'LSD10Z002TG8']]) },
  { id: 'corsair-mp600-micro', brand: 'corsair', name: 'MP600 MICRO', kind: 'nvme', form: '2242', pcie: 4, lanes: 4, nvme: null, nand: 'tlc', dram: false, years: 5, max: { read: 7000, write: 6200, iopsR: 1000, iopsW: 1200, tbw: 1200 }, url: CORSAIR_SSD('cssd-f2000gbmp600mcr2/mp600-micro-2tb-pcie-4-0-gen4-x4-nvme-m-2-2242-ssd-cssd-f2000gbmp600mcr2'), src: ['corsair', 'corsairMicro', 'corsairDram'], variants: ssdParts([[1000], [2000]]) },
  // ---------- NVMe PCIe 3.0 ----------
  { id: 'samsung-980', brand: 'samsung', name: '980', kind: 'nvme', form: '2280', pcie: 3, lanes: 4, nvme: '1.4', nand: 'tlc', dram: false, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_NVMe_SSD_980_Data_Sheet_Rev.1.1.pdf'), src: ['samsung'], variants: ssd([
    [250, 2900, 1300, 230, 320, 150, null, 'MZ-V8V250BW'], [500, 3100, 2600, 400, 470, 300, null, 'MZ-V8V500BW'], [1000, 3500, 3000, 500, 480, 600, null, 'MZ-V8V1T0BW']]) },
  { id: 'samsung-970-evo-plus', brand: 'samsung', name: '970 EVO Plus', kind: 'nvme', form: '2280', pcie: 3, lanes: 4, nvme: '1.3', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_NVMe_SSD_970_EVO_Plus_Data_Sheet_Rev.3.0.pdf'), src: ['samsung'], variants: ssd([
    [250, 3500, 2300, 250, 550, 150, 512, 'MZ-V7S250BW'], [500, 3500, 3200, 480, 550, 300, 512, 'MZ-V7S500BW'], [1000, 3500, 3300, 600, 550, 600, 1024, 'MZ-V7S1T0BW'], [2000, 3500, 3300, 620, 560, 1200, 2048, 'MZ-V7S2T0BW']]) },
  { id: 'wd-red-sn700', brand: 'wd', name: 'WD Red SN700', kind: 'nvme', form: '2280', pcie: 3, lanes: 4, nvme: null, nand: null, dram: null, years: 5, url: 'https://www.sandisk.com/products/ssd/internal-ssd/wd-red-sn700-nvme-ssd', src: ['sandisk'], variants: ssd([
    [250, 3100, 1600, 220, 180, 500, null, 'WDS250G1R0C'], [500, 3430, 2600, 420, 380, 1000, null, 'WDS500G1R0C'], [1000, 3430, 3000, 515, 560, 2000, null, 'WDS100T1R0C'], [2000, 3400, 2900, 480, 540, 2500, null, 'WDS200T1R0C'], [4000, 3400, 3100, 550, 520, 5100, null, 'WDS400T1R0C']]) },
  // ---------- SSD SATA ----------
  { id: 'samsung-870-evo', brand: 'samsung', name: '870 EVO', kind: 'sata', form: '25', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_SSD_870_EVO_Data_Sheet_Rev1.1.pdf'), src: ['samsung'], variants: ssd([
    [250, 560, 530, 98, 88, 150, 512, 'MZ-77E250BW'], [500, 560, 530, 98, 88, 300, 512, 'MZ-77E500BW'], [1000, 560, 530, 98, 88, 600, 1024, 'MZ-77E1T0BW'], [2000, 560, 530, 98, 88, 1200, 2048, 'MZ-77E2T0BW'], [4000, 560, 530, 98, 88, 2400, 4096, 'MZ-77E4T0BW']]) },
  { id: 'samsung-870-qvo', brand: 'samsung', name: '870 QVO', kind: 'sata', form: '25', nand: 'qlc', dram: true, years: 3, url: SAMSUNG_PDF('data-sheet/Samsung_SSD_870_QVO_Data_Sheet_Rev1.1.pdf'), src: ['samsung'], variants: ssd([
    [1000, 560, 530, 98, 88, 360, 1024, 'MZ-77Q1T0BW'], [2000, 560, 530, 98, 88, 720, 2048, 'MZ-77Q2T0BW'], [4000, 560, 530, 98, 88, 1440, 4096, 'MZ-77Q4T0BW'], [8000, 560, 530, 98, 88, 2880, 8192, 'MZ-77Q8T0BW']]) },
  { id: 'samsung-860-evo', brand: 'samsung', name: '860 EVO', kind: 'sata', form: '25', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_SSD_860_EVO_Data_Sheet_Rev1.pdf'), src: ['samsung'], variants: ssd([
    [250, 550, 520, 98, 90, 150, 512, 'MZ-76E250BW'], [500, 550, 520, 98, 90, 300, 512, 'MZ-76E500BW'], [1000, 550, 520, 98, 90, 600, 1024, 'MZ-76E1T0BW'], [2000, 550, 520, 98, 90, 1200, 2048, 'MZ-76E2T0BW'], [4000, 550, 520, 98, 90, 2400, 4096, 'MZ-76E4T0BW']]) },
  { id: 'samsung-860-evo-m2', brand: 'samsung', name: '860 EVO M.2', kind: 'sata', form: '2280', nand: 'tlc', dram: true, years: 5, url: SAMSUNG_PDF('data-sheet/Samsung_SSD_860_EVO_M2_Data_Sheet_Rev1.pdf'), src: ['samsung'], variants: ssd([
    [250, 550, 520, 97, 88, 150, 512, 'MZ-N6E250BW'], [500, 550, 520, 97, 88, 300, 512, 'MZ-N6E500BW'], [1000, 550, 520, 97, 88, 600, 1024, 'MZ-N6E1T0BW'], [2000, 550, 520, 97, 88, 1200, 2048, 'MZ-N6E2T0BW']]) },
  { id: 'wd-blue-sa510', brand: 'wd', name: 'WD Blue SA510', kind: 'sata', form: '25', nand: 'tlc', dram: null, years: 5, url: SANDISK_PDF('wd-blue-ssd/data-sheet-wd-blue-sa510-sata-ssd.pdf'), src: ['sandisk'], variants: ssd([
    [500, 560, 510, 78, 73, 300, null, 'WDS500G5B0A'], [1000, 560, 520, 89, 74, 400, null, 'WDS100T5B0A'], [2000, 560, 520, 89, 75, 700, null, 'WDS200T5B0A'], [4000, 560, 525, 85, 76, 1000, null, 'WDS400T5B0A']]) },
  { id: 'wd-red-sa500', brand: 'wd', name: 'WD Red SA500', kind: 'sata', form: '25', nand: null, dram: null, years: 5, url: 'https://www.sandisk.com/products/ssd/internal-ssd/wd-red-sata-2-5-ssd', src: ['sandisk'], variants: ssd([
    [500, 560, 530, 95, 85, 350, null, 'WDS500G1R0A'], [1000, 560, 530, 95, 85, 600, null, 'WDS100T1R0A'], [2000, 560, 520, 87, 83, 1300, null, 'WDS200T2R0A'], [4000, 560, 520, 87, 83, 2500, null, 'WDS400T2R0A']]) },
  // Transcend: cifras «hasta», sin desglose por capacidad
  { id: 'transcend-ssd230s', brand: 'transcend', name: 'SSD230S', kind: 'sata', form: '25', nand: null, dram: true, years: 5, max: { read: 560, write: 520, iopsR: 90, iopsW: 85, tbw: 2240 }, url: 'https://cdn.transcend-info.com/products/images/modelpic/756/Transcend-SSD230S-202207.pdf', src: ['transcend'], variants: ssdParts([
    [128, 'TS128GSSD230S'], [256, 'TS256GSSD230S'], [512, 'TS512GSSD230S'], [1000, 'TS1TSSD230S'], [2000, 'TS2TSSD230S'], [4000, 'TS4TSSD230S']]) },
  { id: 'transcend-mts830s', brand: 'transcend', name: 'MTS830S', kind: 'sata', form: '2280', nand: null, dram: true, years: 5, max: { read: 560, write: 520, iopsR: 90, iopsW: 85, tbw: 2240 }, url: 'https://cdn.transcend-info.com/products/images/modelpic/982/Transcend-MTS830S_202302.pdf', src: ['transcend'], variants: ssdParts([
    [128, 'TS128GMTS830S'], [256, 'TS256GMTS830S'], [512, 'TS512GMTS830S'], [1000, 'TS1TMTS830S'], [2000, 'TS2TMTS830S'], [4000, 'TS4TMTS830S']]) },
  // ---------- Discos duros de 3,5" ----------
  { id: 'wd-blue-35', brand: 'wd', name: 'WD Blue', kind: 'hdd', form: '35', line: 'pc', years: 2, load: null, url: WD_PDF('wd-blue-hdd/product-brief-western-digital-wd-blue-pc-hdd.pdf'), src: ['wd'], variants: hdd([
    [500, 'WD5000AZRZ', 150, 64, 5400, 'CMR'], [1000, 'WD10EARZ', 180, 64, 5400, 'CMR'], [2000, 'WD20EARZ', 180, 64, 5400, 'CMR'], [3000, 'WD30EZAX', 180, 256, 5400, 'CMR'], [4000, 'WD40EZAX', 180, 256, 5400, 'CMR'], [6000, 'WD60EZAX', 180, 256, 5400, 'CMR'], [8000, 'WD80EAZZ', 185, 128, 5640, 'CMR'], [10000, 'WD100EAGZ', 260, 512, 7200, 'CMR'], [12000, 'WD120EAGZ', 260, 512, 7200, 'CMR']]) },
  { id: 'wd-black-35', brand: 'wd', name: 'WD_BLACK', kind: 'hdd', form: '35', line: 'pc', years: 5, load: null, url: WD_PDF('wd-black-hdd/data-sheet-western-digital-wd-black-pc-hdd.pdf'), src: ['wd'], variants: hdd([
    [500, 'WD5003AZEX', 150, 64, 7200, 'CMR'], [1000, 'WD1003FZEX', 150, 64, 7200, 'CMR'], [2000, 'WD2003FZEX', 164, 64, 7200, 'CMR'], [4000, 'WD4006FZBX', 267, 256, 7200, 'CMR'], [6000, 'WD6004FZBX', 267, 256, 7200, 'CMR'], [8000, 'WD8002FZBX', 267, 256, 7200, 'CMR'], [10000, 'WD102FZBX', 267, 512, 7200, 'CMR']]) },
  { id: 'wd-red-plus', brand: 'wd', name: 'WD Red Plus', kind: 'hdd', form: '35', line: 'nas', years: 3, load: 180, url: WD_PDF('wd-red-plus-hdd/product-brief-western-digital-wd-red-plus-hdd.pdf'), src: ['wd'], variants: hdd([
    [2000, 'WD20EFPX', 180, 64, 5400, 'CMR'], [4000, 'WD40EFPX', 180, 256, 5400, 'CMR'], [6000, 'WD60EFPX', 180, 256, 5400, 'CMR'], [8000, 'WD80EFPX', 215, 256, 5640, 'CMR'], [10000, 'WD100EFGX', 260, 512, 7200, 'CMR'], [12000, 'WD120EFGX', 260, 512, 7200, 'CMR']]) },
  { id: 'wd-red-pro', brand: 'wd', name: 'WD Red Pro', kind: 'hdd', form: '35', line: 'nas', years: 5, load: 550, url: WD_PDF('wd-red-pro-hdd/data-sheet-wd-red-pro-hdd.pdf'), src: ['wd'], variants: hdd([
    [2000, 'WD2002FFSX', 164, 64, 7200, 'CMR'], [4000, 'WD4005FFBX', 267, 256, 7200, 'CMR'], [6000, 'WD6005FFBX', 267, 256, 7200, 'CMR'], [8000, 'WD8005FFBX', 267, 256, 7200, 'CMR'], [10000, 'WD103KFBX', 267, 512, 7200, 'CMR'], [12000, 'WD122KFBX', 267, 512, 7200, 'CMR'], [14000, 'WD142KFGX', 265, 512, 7200, 'CMR'], [16000, 'WD161KFGX', 259, 512, 7200, 'CMR'], [18000, 'WD181KFGX', 272, 512, 7200, 'CMR'], [20000, 'WD202KFGX', 285, 512, 7200, 'CMR'], [22000, 'WD221KFGX', 265, 512, 7200, 'CMR'], [24000, 'WD241KFGX', 287, 512, 7200, 'CMR'], [26000, 'WD260KFGX', 287, 512, 7200, 'CMR']]) },
  // WD Purple: la ficha no da las revoluciones
  { id: 'wd-purple', brand: 'wd', name: 'WD Purple', kind: 'hdd', form: '35', line: 'video', years: 3, load: 180, url: WD_PDF('wd-purple-hdd/data-sheet-wd-purple-hdd.pdf'), src: ['wd'], variants: hdd([
    [1000, 'WD11PURZ', 180, 64, null, 'CMR'], [2000, 'WD23PURZ', 180, 64, null, 'CMR'], [3000, 'WD34PURZ', 180, 128, null, 'CMR'], [4000, 'WD44PURZ', 180, 128, null, 'CMR'], [6000, 'WD64PURZ', 180, 256, null, 'CMR'], [8000, 'WD85PURZ', 215, 256, null, 'CMR']]) },
  // WD Gold: la ficha no dice si es CMR o SMR
  { id: 'wd-gold', brand: 'wd', name: 'WD Gold', kind: 'hdd', form: '35', line: 'server', years: 5, load: 550, url: WD_PDF('wd-gold/product-brief-wd-gold-hdd.pdf'), src: ['wd'], variants: hdd([
    [1000, 'WD1005FBYZ', 184, 128, 7200], [2000, 'WD2005FBYZ', 200, 128, 7200], [4000, 'WD4004FRYZ', 267, 256, 7200], [6000, 'WD6004FRYZ', 267, 256, 7200], [8000, 'WD8005FRYZ', 267, 256, 7200], [10000, 'WD103KRYZ', 267, 512, 7200], [12000, 'WD122KRYZ', 267, 512, 7200], [14000, 'WD142KRYZ', 262, 512, 7200], [16000, 'WD161KRYZ', 262, 512, 7200], [18000, 'WD181KRYZ', 269, 512, 7200], [20000, 'WD203KRYZ', 285, 512, 7200], [22000, 'WD221KRYZ', 291, 512, 7200], [24000, 'WD242KRYZ', 279, 512, 7200], [26000, 'WD261KRYZ', 285, 512, 7200]]) },
  // BarraCuda de 3,5": la ficha no dice si es CMR o SMR
  { id: 'seagate-barracuda-35', brand: 'seagate', name: 'BarraCuda 3.5″', kind: 'hdd', form: '35', line: 'pc', years: 2, load: 55, url: 'https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-11-1806US-en_US.pdf', src: ['seagate'], variants: hdd([
    [500, 'ST500DM009', 210, 32, 7200], [1000, 'ST1000DM010', 210, 64, 7200], [2000, 'ST2000DM005', 190, 256, 5400], [3000, 'ST3000DM007', 185, 256, 5400], [4000, 'ST4000DM004', 190, 256, 5400], [6000, 'ST6000DM003', 185, 256, 5400], [8000, 'ST8000DM004', 190, 256, 5400]]) },
  { id: 'seagate-ironwolf-pro', brand: 'seagate', name: 'IronWolf Pro', kind: 'hdd', form: '35', line: 'nas', years: 5, load: 550, url: 'https://seagate.com/files/www-content/datasheets/pdfs/ironwolf-pro-20tb-DS1914-21-2206US-en_US.pdf', src: ['seagate'], variants: hdd([
    [2000, 'ST2000NT001', 226, 256, 7200, 'CMR'], [4000, 'ST4000NT001', 250, 256, 7200, 'CMR'], [6000, 'ST6000NT001', 250, 256, 7200, 'CMR'], [8000, 'ST8000NT001', 255, 256, 7200, 'CMR'], [10000, 'ST10000NT001', 263, 256, 7200, 'CMR'], [12000, 'ST12000NT001', 270, 256, 7200, 'CMR'], [14000, 'ST14000NT001', 270, 256, 7200, 'CMR'], [16000, 'ST16000NT001', 270, 256, 7200, 'CMR'], [18000, 'ST18000NT001', 285, 256, 7200, 'CMR'], [20000, 'ST20000NT001', 285, 256, 7200, 'CMR']]) },
  { id: 'seagate-exos-x24', brand: 'seagate', name: 'Exos X24', kind: 'hdd', form: '35', line: 'server', years: 5, load: null, url: 'https://www.seagate.com/content/dam/seagate/en/content-fragments/products/datasheets/exos-x24/exos-x24-DS2080-2307US-en_US.pdf', src: ['seagate'], variants: hdd([
    [12000, 'ST12000NM002H', 285, 512, 7200, 'CMR'], [16000, 'ST16000NM002H', 285, 512, 7200, 'CMR'], [20000, 'ST20000NM002H', 285, 512, 7200, 'CMR'], [24000, 'ST24000NM002H', 285, 512, 7200, 'CMR']]) },
  // Toshiba P300, X300 y L200: las fichas no dan la velocidad de transferencia
  { id: 'toshiba-p300', brand: 'toshiba', name: 'P300', kind: 'hdd', form: '35', line: 'pc', years: 2, load: null, url: 'https://www.toshiba-storage.com/wp/wp-content/uploads/2017/08/TOSH_16046_P300_GB_30_11.pdf', src: ['toshiba'], variants: hdd([
    [1000, 'HDWD110UZSVA', null, 64, 7200, 'CMR'], [2000, 'HDWD320UZSVA', null, 256, 7200, 'SMR'], [3000, 'HDWD130UZSVA', null, 64, 7200, 'CMR'], [4000, 'HDWD240UZSVA', null, 128, 5400, 'SMR'], [6000, 'HDWD260UZSVA', null, 128, 5400, 'SMR']]) },
  { id: 'toshiba-x300', brand: 'toshiba', name: 'X300', kind: 'hdd', form: '35', line: 'pc', years: 2, load: null, url: 'https://www.toshiba-storage.com/wp/wp-content/uploads/2024/11/TOSHIBA-Datasheet-X300-barrierfree-EN.pdf', src: ['toshiba'], variants: hdd([
    [4000, 'HDWR740EZSTA', null, 512, 7200, 'CMR'], [6000, 'HDWR760EZSTA', null, 512, 7200, 'CMR'], [8000, 'HDWR780EZSTA', null, 512, 7200, 'CMR'], [10000, 'HDWR71AEZSTA', null, 512, 7200, 'CMR'], [12000, 'HDWR51CEZSTA', null, 512, 7200, 'CMR'], [14000, 'HDWR51EEZSTA', null, 512, 7200, 'CMR'], [16000, 'HDWR51GUZSVA', null, 512, 7200, 'CMR'], [18000, 'HDWR51JUZSVA', null, 512, 7200, 'CMR'], [20000, 'HDWR62AUZSVA', null, 512, 7200, 'CMR']]) },
  { id: 'toshiba-n300', brand: 'toshiba', name: 'N300', kind: 'hdd', form: '35', line: 'nas', years: 3, load: 180, url: 'https://www.toshiba-storage.com/wp/wp-content/uploads/2024/11/TOSHIBA-Datasheet-2026-N300-barrierfree-EN_180526.pdf', src: ['toshiba'], variants: hdd([
    [4000, 'HDWG740EZSTC', 281, 512, 7200, 'CMR'], [6000, 'HDWG760EZSTA', 281, 512, 7200, 'CMR'], [8000, 'HDWG780EZSTA', 281, 512, 7200, 'CMR'], [10000, 'HDWG71AEZSTA', 281, 512, 7200, 'CMR'], [12000, 'HDWG51CEZSTA', 281, 512, 7200, 'CMR'], [14000, 'MN11ACA14TS', 294, 1024, 7200, 'CMR'], [16000, 'MN11ACA16TS', 294, 1024, 7200, 'CMR'], [18000, 'MN11ACA18TS', 294, 1024, 7200, 'CMR'], [20000, 'MN11ACA20TS', 294, 1024, 7200, 'CMR'], [22000, 'MN11ACA22TS', 298, 1024, 7200, 'CMR']]) },
  // N300 Pro: la ficha no da la garantía
  { id: 'toshiba-n300-pro', brand: 'toshiba', name: 'N300 Pro', kind: 'hdd', form: '35', line: 'nas', years: null, load: 300, url: 'https://toshiba.semicon-storage.com/content/dam/toshiba-ss-v3/master/en/storage/product/internal-specialty/HDD-NPENA.pdf', src: ['toshiba'], variants: hdd([
    [4000, 'HDWG740UZSVD', 281, 512, 7200, 'CMR'], [6000, 'HDWG760UZSVB', 281, 512, 7200, 'CMR'], [8000, 'HDWG780UZSVB', 281, 512, 7200, 'CMR'], [10000, 'HDWG71AUZSVB', 281, 512, 7200, 'CMR'], [12000, 'HDWG51CUZSVB', 281, 512, 7200, 'CMR'], [14000, 'HDWG51EUZSVB', 281, 512, 7200, 'CMR'], [16000, 'HDWG51GUZSVB', 281, 512, 7200, 'CMR'], [18000, 'HDWG51JUZSVB', 281, 512, 7200, 'CMR'], [20000, 'HDWG62AUZSVB', 281, 512, 7200, 'CMR'], [22000, 'HDWG62CUZSVB', 281, 512, 7200, 'CMR']]) },
  // ---------- Discos duros de 2,5" ----------
  // BarraCuda: la serie de 5400 rpm de la ficha (la BarraCuda Pro, de 7200 rpm, es otra)
  { id: 'seagate-barracuda-25', brand: 'seagate', name: 'BarraCuda 2.5″', kind: 'hdd', form: '25', line: 'pc', years: 2, load: null, url: 'https://www.seagate.com/files/www-content/datasheets/pdfs/barracuda-2-5-DS1907-3-2005GB-en_GB.pdf', src: ['seagate'], variants: hdd([
    [500, 'ST500LM030', 140, 128, 5400, 'SMR', 7], [1000, 'ST1000LM048', 140, 128, 5400, 'SMR', 7], [2000, 'ST2000LM015', 140, 128, 5400, 'SMR', 7], [3000, 'ST3000LM024', 140, 128, 5400, 'SMR', 15], [4000, 'ST4000LM024', 140, 128, 5400, 'SMR', 15], [5000, 'ST5000LM000', 140, 128, 5400, 'SMR', 15]]) },
  { id: 'toshiba-l200', brand: 'toshiba', name: 'L200', kind: 'hdd', form: '25', line: 'pc', years: 2, load: null, url: 'https://www.toshiba-storage.com/wp/wp-content/uploads/2017/08/TOSHIBA-Datasheet-L200-barrierfree-EN.pdf', src: ['toshiba'], variants: hdd([
    [1000, 'HDWL110UZSVA', null, 128, 5400, 'SMR', 7], [2000, 'HDWL120UZSVA', null, 128, 5400, 'SMR', 9.5]]) }
];

// ===== ¿CUÁNTO ESPACIO NECESITAS? =====
// Espacio (GB) que piden los requisitos oficiales de cada programa; si dan un intervalo o un mínimo y un
// recomendado, se usa la cifra más alta.
const STORAGE_USES = [
  { id: 'system', apps: [
    { id: 'win11', name: 'Windows 11', gb: 64, src: ['msWin11'] },
    { id: 'ubuntu', name: 'Ubuntu Desktop', gb: 25, src: ['ubuntu'] }
  ] },
  { id: 'gaming', apps: [
    { id: 'cod', name: 'Call of Duty', gb: 115, src: ['steamCod'] },
    { id: 'bg3', name: 'Baldur’s Gate 3', gb: 150, src: ['steamBg3'] },
    { id: 'rdr2', name: 'Red Dead Redemption 2', gb: 150, src: ['steamRdr2'] },
    { id: 'wukong', name: 'Black Myth: Wukong', gb: 130, src: ['steamWukong'] },
    { id: 'starfield', name: 'Starfield', gb: 125, src: ['steamStarfield'] },
    { id: 'acshadows', name: 'Assassin’s Creed Shadows', gb: 115, src: ['steamAcShadows'] },
    { id: 'gta5', name: 'GTA V Enhanced', gb: 105, src: ['steamGta5'] },
    { id: 'cs2', name: 'Counter-Strike 2', gb: 85, src: ['steamCs2'] },
    { id: 'mhwilds', name: 'Monster Hunter Wilds', gb: 75, src: ['steamMhWilds'] },
    { id: 'cyberpunk', name: 'Cyberpunk 2077', gb: 70, src: ['steamCyberpunk'] },
    { id: 'rivals', name: 'Marvel Rivals', gb: 70, src: ['steamRivals'] },
    { id: 'elden', name: 'Elden Ring', gb: 60, src: ['steamElden'] },
    { id: 'msfs', name: 'Flight Simulator 2024', gb: 50, src: ['steamMsfs2024'] }
  ] },
  { id: 'dev', apps: [
    { id: 'vs', name: 'Visual Studio 2026', gb: 50, src: ['msVs2026'] },
    { id: 'android', name: 'Android Studio', gb: 16, src: ['androidStudio'] }
  ] },
  { id: 'create', apps: [
    { id: 'photoshop', name: 'Photoshop', gb: 10, src: ['photoshop'] },
    { id: 'premiere', name: 'Premiere', gb: 8, src: ['premiere'] },
    { id: 'lightroom', name: 'Lightroom Classic', gb: 8, src: ['lightroom'] }
  ] }
];
// Vídeo: tasa de bits (Mbit/s) que recomienda YouTube para subir en SDR; de cada intervalo, la más alta
const STORAGE_VIDEO = [
  { id: '1080p30', name: '1080p 30', mbps: 8 },
  { id: '1080p60', name: '1080p 60', mbps: 12 },
  { id: '1440p60', name: '1440p 60', mbps: 24 },
  { id: '4k30', name: '4K 30', mbps: 45 },
  { id: '4k60', name: '4K 60', mbps: 68 }
];

// ===== CRONOLOGÍA =====
const STORAGE_TIMELINE = [
  { year: '1956', title: 'IBM 350 (RAMAC)', src: ['wikiRamac', 'wikiHddHistory'], desc: {
    es: 'IBM anuncia el 305 RAMAC con la unidad 350, el primer disco duro comercial: 50 platos de 24 pulgadas para 5 millones de caracteres de 6 bits (3,75 MB). Se alquilaba por 3.200 dólares al mes.',
    en: 'IBM announces the 305 RAMAC with the 350 unit, the first commercial hard drive: fifty 24-inch platters for 5 million 6-bit characters (3.75 MB). It was leased for $3,200 a month.',
    fr: 'IBM annonce le 305 RAMAC avec l’unité 350, premier disque dur commercial : 50 plateaux de 24 pouces pour 5 millions de caractères de 6 bits (3,75 Mo). Il se louait 3 200 dollars par mois.',
    de: 'IBM kündigt den 305 RAMAC mit der Einheit 350 an, der ersten kommerziellen Festplatte: 50 Scheiben mit 24 Zoll für 5 Millionen 6-Bit-Zeichen (3,75 MB). Die Miete betrug 3.200 Dollar im Monat.',
    it: 'IBM annuncia il 305 RAMAC con l’unità 350, il primo disco rigido commerciale: 50 piatti da 24 pollici per 5 milioni di caratteri a 6 bit (3,75 MB). Si noleggiava a 3.200 dollari al mese.',
    ru: 'IBM анонсирует 305 RAMAC с блоком 350 — первый коммерческий жёсткий диск: 50 пластин по 24 дюйма на 5 миллионов 6-битных символов (3,75 МБ). Аренда стоила 3200 долларов в месяц.' } },
  { year: '1973', title: 'IBM 3340 Winchester', src: ['wikiHddHistory'], desc: {
    es: 'Primer uso comercial importante de cabezales de poca masa y poca carga con platos lubricados. La técnica Winchester y sus derivadas pasaron a ser la norma en los discos duros.',
    en: 'The first significant commercial use of low-mass, low-load heads with lubricated platters. Winchester technology and its derivatives became the standard for hard drives.',
    fr: 'Premier grand usage commercial de têtes légères et à faible charge avec des plateaux lubrifiés. La technique Winchester et ses dérivées sont devenues la norme des disques durs.',
    de: 'Der erste bedeutende kommerzielle Einsatz leichter Köpfe mit geringer Auflagekraft und geschmierten Scheiben. Die Winchester-Technik und ihre Abwandlungen wurden zum Standard der Festplatten.',
    it: 'Primo uso commerciale importante di testine leggere e a basso carico con piatti lubrificati. La tecnica Winchester e le sue derivate diventano lo standard dei dischi rigidi.',
    ru: 'Первое значимое коммерческое применение лёгких головок с малой нагрузкой и смазанных пластин. Технология «винчестер» и её производные стали стандартом жёстких дисков.' } },
  { year: '1980', title: 'Seagate ST-506', src: ['wikiSt506'], desc: {
    es: 'El primer disco duro de 5,25 pulgadas: 5 MB por 1.500 dólares. Llevó el disco duro al tamaño de los ordenadores personales.',
    en: 'The first 5.25-inch hard drive: 5 MB for $1,500. It brought hard drives down to personal-computer size.',
    fr: 'Le premier disque dur de 5,25 pouces : 5 Mo pour 1 500 dollars. Il a ramené le disque dur à la taille des ordinateurs personnels.',
    de: 'Die erste 5,25-Zoll-Festplatte: 5 MB für 1.500 Dollar. Sie brachte die Festplatte auf PC-Größe.',
    it: 'Il primo disco rigido da 5,25 pollici: 5 MB a 1.500 dollari. Portò il disco rigido alle dimensioni dei personal computer.',
    ru: 'Первый 5,25-дюймовый жёсткий диск: 5 МБ за 1500 долларов. Он сделал жёсткие диски подходящими по размеру для персональных компьютеров.' } },
  { year: '1986', title: 'IDE / ATA', src: ['wikiAta'], desc: {
    es: 'Western Digital y Compaq ponen la controladora dentro del propio disco (IDE). El estándar ATA-1 llega en 1994.',
    en: 'Western Digital and Compaq put the controller on the drive itself (IDE). The ATA-1 standard follows in 1994.',
    fr: 'Western Digital et Compaq placent le contrôleur dans le disque lui-même (IDE). La norme ATA-1 suit en 1994.',
    de: 'Western Digital und Compaq setzen den Controller auf das Laufwerk selbst (IDE). Der Standard ATA-1 folgt 1994.',
    it: 'Western Digital e Compaq mettono il controller nel disco stesso (IDE). Lo standard ATA-1 arriva nel 1994.',
    ru: 'Western Digital и Compaq размещают контроллер на самом диске (IDE). Стандарт ATA-1 появляется в 1994 году.' } },
  { year: '1991', title: 'SanDisk SSD', src: ['wikiSsd'], desc: {
    es: 'SanDisk entrega un SSD de memoria flash de 20 MB para los portátiles de IBM, por unos 1.000 dólares.',
    en: 'SanDisk ships a 20 MB flash SSD for IBM laptops, priced at around $1,000.',
    fr: 'SanDisk livre un SSD flash de 20 Mo pour les portables d’IBM, pour environ 1 000 dollars.',
    de: 'SanDisk liefert eine 20-MB-Flash-SSD für IBM-Laptops aus, zum Preis von rund 1.000 Dollar.',
    it: 'SanDisk consegna un SSD flash da 20 MB per i portatili IBM, a circa 1.000 dollari.',
    ru: 'SanDisk поставляет флеш-SSD на 20 МБ для ноутбуков IBM примерно за 1000 долларов.' } },
  { year: '1997', title: 'GMR', src: ['wikiHddHistory'], desc: {
    es: 'Llegan los cabezales de magnetorresistencia gigante, con el primer disco práctico de Toshiba y el IBM Deskstar 16 GB «Titan», que alcanzaba 16,8 GB.',
    en: 'Giant magnetoresistance heads arrive, with Toshiba’s first practical drive and the IBM Deskstar 16 GB “Titan”, which reached 16.8 GB.',
    fr: 'Arrivée des têtes à magnétorésistance géante, avec le premier disque pratique de Toshiba et l’IBM Deskstar 16 GB « Titan », qui atteignait 16,8 Go.',
    de: 'Köpfe mit Riesenmagnetowiderstand erscheinen: Toshibas erste praxistaugliche Festplatte und die IBM Deskstar 16 GB „Titan“ mit 16,8 GB.',
    it: 'Arrivano le testine a magnetoresistenza gigante, con il primo disco pratico di Toshiba e l’IBM Deskstar 16 GB «Titan», che raggiungeva 16,8 GB.',
    ru: 'Появляются головки на гигантском магнитосопротивлении: первый практичный диск Toshiba и IBM Deskstar 16 GB «Titan» на 16,8 ГБ.' } },
  { year: '2003', title: 'SATA', src: ['wikiSata', 'wikiRaptor'], desc: {
    es: 'Sale SATA 1.0, con un cable fino en lugar de la cinta de ATA. Ese febrero, Western Digital anuncia el Raptor, el primer disco de consumo a 10.000 rpm.',
    en: 'SATA 1.0 arrives, with a thin cable instead of ATA’s ribbon. That February, Western Digital announces the Raptor, the first consumer drive at 10,000 rpm.',
    fr: 'Sortie du SATA 1.0, avec un câble fin au lieu de la nappe ATA. En février, Western Digital annonce le Raptor, premier disque grand public à 10 000 tr/min.',
    de: 'SATA 1.0 erscheint, mit dünnem Kabel statt ATA-Flachband. Im Februar kündigt Western Digital die Raptor an, die erste Consumer-Festplatte mit 10.000 U/min.',
    it: 'Esce SATA 1.0, con un cavo sottile al posto della piattina ATA. A febbraio Western Digital annuncia il Raptor, il primo disco consumer a 10.000 giri/min.',
    ru: 'Выходит SATA 1.0 с тонким кабелем вместо шлейфа ATA. В феврале Western Digital анонсирует Raptor — первый потребительский диск на 10 000 об/мин.' } },
  { year: '2007', title: '1 TB', src: ['wikiHddHistory'], desc: {
    es: 'Hitachi es la primera en ofrecer un disco duro de 1 TB en formato de 3,5 pulgadas.',
    en: 'Hitachi is the first to offer a 1 TB hard drive in the 3.5-inch form factor.',
    fr: 'Hitachi est le premier à proposer un disque dur de 1 To au format 3,5 pouces.',
    de: 'Hitachi bietet als Erster eine 1-TB-Festplatte im 3,5-Zoll-Format an.',
    it: 'Hitachi è la prima a offrire un disco rigido da 1 TB in formato 3,5 pollici.',
    ru: 'Hitachi первой предлагает жёсткий диск на 1 ТБ в формате 3,5 дюйма.' } },
  { year: '2008', title: 'Intel X25-M', src: ['wikiX25m'], desc: {
    es: 'Intel entra en los SSD para ordenadores personales: 2,5 pulgadas, SATA, memoria MLC y 80 o 160 GB.',
    en: 'Intel enters SSDs for personal computers: 2.5-inch, SATA, MLC memory and 80 or 160 GB.',
    fr: 'Intel arrive dans les SSD pour ordinateurs personnels : 2,5 pouces, SATA, mémoire MLC et 80 ou 160 Go.',
    de: 'Intel steigt bei SSDs für PCs ein: 2,5 Zoll, SATA, MLC-Speicher und 80 oder 160 GB.',
    it: 'Intel entra negli SSD per personal computer: 2,5 pollici, SATA, memoria MLC e 80 o 160 GB.',
    ru: 'Intel выходит на рынок SSD для персональных компьютеров: 2,5 дюйма, SATA, память MLC, 80 или 160 ГБ.' } },
  { year: '2009', title: 'SATA 6 Gbit/s', src: ['wikiSata'], desc: {
    es: 'SATA 3.0 sube a 6 Gbit/s (600 MB/s útiles). Sigue siendo el tope de los SSD y discos duros SATA.',
    en: 'SATA 3.0 moves up to 6 Gbit/s (600 MB/s usable). It is still the ceiling for SATA SSDs and hard drives.',
    fr: 'Le SATA 3.0 passe à 6 Gbit/s (600 Mo/s utiles). C’est toujours la limite des SSD et disques durs SATA.',
    de: 'SATA 3.0 steigt auf 6 Gbit/s (600 MB/s nutzbar). Das ist bis heute die Grenze für SATA-SSDs und -Festplatten.',
    it: 'SATA 3.0 sale a 6 Gbit/s (600 MB/s utili). È ancora il limite degli SSD e dei dischi SATA.',
    ru: 'SATA 3.0 поднимается до 6 Гбит/с (600 МБ/с полезных). Это до сих пор предел SSD и жёстких дисков SATA.' } },
  { year: '2011', title: 'NVMe 1.0', src: ['wikiNvme'], desc: {
    es: 'El 1 de marzo se publica NVM Express, una interfaz pensada desde cero para SSD conectados por PCI Express, en lugar de AHCI, pensada para discos con platos.',
    en: 'NVM Express is published on 1 March: an interface designed from scratch for SSDs connected over PCI Express, instead of AHCI, which was designed for spinning disks.',
    fr: 'Le 1er mars paraît NVM Express, une interface conçue de zéro pour les SSD reliés en PCI Express, à la place de l’AHCI, pensé pour les disques à plateaux.',
    de: 'Am 1. März erscheint NVM Express: eine von Grund auf für SSDs an PCI Express entworfene Schnittstelle statt AHCI, das für rotierende Platten gedacht war.',
    it: 'Il 1° marzo esce NVM Express, un’interfaccia pensata da zero per gli SSD collegati via PCI Express, al posto di AHCI, pensata per i dischi a piatti.',
    ru: '1 марта выходит NVM Express — интерфейс, созданный с нуля для SSD на шине PCI Express, вместо AHCI, рассчитанного на вращающиеся диски.' } },
  { year: '2013', title: 'M.2 · helio · SMR', src: ['wikiM2', 'wikiNvme', 'wikiHddHistory', 'wikiSmr'], titles: { en: 'M.2 · helium · SMR', fr: 'M.2 · hélium · SMR', de: 'M.2 · Helium · SMR', it: 'M.2 · elio · SMR', ru: 'M.2 · гелий · SMR' }, desc: {
    es: 'Samsung presenta el XS1715, la primera unidad NVMe (3 GB/s de lectura); HGST vende el He6 de 6 TB, relleno de helio y con siete platos; Seagate entrega discos SMR, con las pistas solapadas, y en diciembre sale la especificación M.2.',
    en: 'Samsung presents the XS1715, the first NVMe drive (3 GB/s reads); HGST sells the 6 TB He6, filled with helium and with seven platters; Seagate ships SMR drives, with overlapping tracks, and the M.2 specification comes out in December.',
    fr: 'Samsung présente le XS1715, premier disque NVMe (3 Go/s en lecture) ; HGST vend le He6 de 6 To, rempli d’hélium et à sept plateaux ; Seagate livre des disques SMR, à pistes superposées, et la spécification M.2 sort en décembre.',
    de: 'Samsung stellt die XS1715 vor, das erste NVMe-Laufwerk (3 GB/s lesend); HGST verkauft die mit Helium gefüllte He6 mit 6 TB und sieben Scheiben; Seagate liefert SMR-Platten mit überlappenden Spuren aus, und im Dezember erscheint die M.2-Spezifikation.',
    it: 'Samsung presenta l’XS1715, la prima unità NVMe (3 GB/s in lettura); HGST vende l’He6 da 6 TB, riempito di elio e con sette piatti; Seagate consegna dischi SMR, con tracce sovrapposte, e a dicembre esce la specifica M.2.',
    ru: 'Samsung представляет XS1715 — первый накопитель NVMe (чтение 3 ГБ/с); HGST продаёт He6 на 6 ТБ с гелием и семью пластинами; Seagate поставляет диски SMR с перекрывающимися дорожками, а в декабре выходит спецификация M.2.' } },
  { year: '2021', title: 'NVMe 2.0', src: ['wikiNvme'], desc: {
    es: 'En mayo se publica NVMe 2.0, la versión que citan los SSD PCIe 5.0 de este catálogo.',
    en: 'NVMe 2.0 is published in May, the version quoted by the PCIe 5.0 SSDs in this catalogue.',
    fr: 'NVMe 2.0 paraît en mai ; c’est la version citée par les SSD PCIe 5.0 de ce catalogue.',
    de: 'Im Mai erscheint NVMe 2.0, die Version, die die PCIe-5.0-SSDs dieses Katalogs angeben.',
    it: 'A maggio esce NVMe 2.0, la versione citata dagli SSD PCIe 5.0 di questo catalogo.',
    ru: 'В мае выходит NVMe 2.0 — версия, которую указывают SSD PCIe 5.0 из этого каталога.' } },
  { year: '2024', title: 'HAMR', src: ['wikiHamr'], desc: {
    es: 'Seagate lanza en enero Mozaic 3+, discos duros que calientan un punto del plato al grabar (HAMR), con 28 y 30 TB.',
    en: 'In January Seagate launches Mozaic 3+, hard drives that heat a spot on the platter while writing (HAMR), with 28 and 30 TB.',
    fr: 'En janvier, Seagate lance Mozaic 3+, des disques durs qui chauffent un point du plateau à l’écriture (HAMR), de 28 et 30 To.',
    de: 'Im Januar bringt Seagate Mozaic 3+ heraus: Festplatten, die beim Schreiben einen Punkt der Scheibe erhitzen (HAMR), mit 28 und 30 TB.',
    it: 'A gennaio Seagate lancia Mozaic 3+, dischi rigidi che scaldano un punto del piatto in scrittura (HAMR), da 28 e 30 TB.',
    ru: 'В январе Seagate выпускает Mozaic 3+ — жёсткие диски, нагревающие точку пластины при записи (HAMR), на 28 и 30 ТБ.' } }
];

// ===== SALÓN DE LA FAMA =====
// art: dibujo con CSS ('disk' = disco con platos, 'ssd' = 2,5", 'm2' = tarjeta)
const STORAGE_HALL_OF_FAME = [
  { name: 'IBM 350 (RAMAC)', year: '1956', label: 'RAMAC', art: 'disk', src: ['wikiRamac'],
    desc: {
      es: 'El primer disco duro comercial: 50 platos de 24 pulgadas para 3,75 MB.',
      en: 'The first commercial hard drive: fifty 24-inch platters for 3.75 MB.',
      fr: 'Le premier disque dur commercial : 50 plateaux de 24 pouces pour 3,75 Mo.',
      de: 'Die erste kommerzielle Festplatte: 50 Scheiben mit 24 Zoll für 3,75 MB.',
      it: 'Il primo disco rigido commerciale: 50 piatti da 24 pollici per 3,75 MB.',
      ru: 'Первый коммерческий жёсткий диск: 50 пластин по 24 дюйма на 3,75 МБ.' },
    impact: {
      es: 'Con él nació el acceso directo a los datos: se puede ir a cualquiera sin leer todos los anteriores.',
      en: 'It brought direct access to data: you can go to any record without reading all the earlier ones.',
      fr: 'Il a apporté l’accès direct : on peut aller à n’importe quelle donnée sans lire toutes les précédentes.',
      de: 'Mit ihr kam der direkte Zugriff: Jeder Datensatz ist erreichbar, ohne alle vorherigen zu lesen.',
      it: 'Ha portato l’accesso diretto: si raggiunge qualsiasi dato senza leggere tutti i precedenti.',
      ru: 'С ним появился прямой доступ: к любым данным можно перейти, не читая все предыдущие.' } },
  { name: 'Seagate ST-506', year: '1980', label: 'ST-506', art: 'disk', src: ['wikiSt506'],
    desc: {
      es: 'El primer disco duro de 5,25 pulgadas: 5 MB y 1.500 dólares.',
      en: 'The first 5.25-inch hard drive: 5 MB and $1,500.',
      fr: 'Le premier disque dur de 5,25 pouces : 5 Mo et 1 500 dollars.',
      de: 'Die erste 5,25-Zoll-Festplatte: 5 MB und 1.500 Dollar.',
      it: 'Il primo disco rigido da 5,25 pollici: 5 MB e 1.500 dollari.',
      ru: 'Первый 5,25-дюймовый жёсткий диск: 5 МБ и 1500 долларов.' },
    impact: {
      es: 'Su interfaz (ST-506/ST-412) fue la habitual en los primeros discos duros de los PC.',
      en: 'Its interface (ST-506/ST-412) was the usual one on the first PC hard drives.',
      fr: 'Son interface (ST-506/ST-412) était la plus courante sur les premiers disques durs de PC.',
      de: 'Ihre Schnittstelle (ST-506/ST-412) war bei den ersten PC-Festplatten üblich.',
      it: 'La sua interfaccia (ST-506/ST-412) era quella abituale sui primi dischi dei PC.',
      ru: 'Её интерфейс (ST-506/ST-412) был обычным для первых жёстких дисков ПК.' } },
  { name: 'SanDisk 20 MB', year: '1991', label: '20 MB', art: 'ssd', src: ['wikiSsd'],
    desc: {
      es: 'Un SSD de memoria flash de 20 MB para los portátiles de IBM, por unos 1.000 dólares.',
      en: 'A 20 MB flash SSD for IBM laptops, at around $1,000.',
      fr: 'Un SSD flash de 20 Mo pour les portables d’IBM, à environ 1 000 dollars.',
      de: 'Eine 20-MB-Flash-SSD für IBM-Laptops, für rund 1.000 Dollar.',
      it: 'Un SSD flash da 20 MB per i portatili IBM, a circa 1.000 dollari.',
      ru: 'Флеш-SSD на 20 МБ для ноутбуков IBM примерно за 1000 долларов.' },
    impact: {
      es: 'La memoria flash sustituye al disco con platos en un ordenador: sin piezas móviles.',
      en: 'Flash memory replaces the spinning disk in a computer: no moving parts.',
      fr: 'La mémoire flash remplace le disque à plateaux dans un ordinateur : aucune pièce mobile.',
      de: 'Flash-Speicher ersetzt die rotierende Platte im Computer: keine beweglichen Teile.',
      it: 'La memoria flash sostituisce il disco a piatti in un computer: nessuna parte in movimento.',
      ru: 'Флеш-память заменяет вращающийся диск в компьютере: никаких движущихся частей.' } },
  { name: 'Western Digital Raptor', year: '2003', label: '10 000 rpm', art: 'disk', src: ['wikiRaptor'],
    desc: {
      es: 'El primer disco duro de consumo a 10.000 rpm, en versiones de 36 y 74 GB.',
      en: 'The first consumer hard drive at 10,000 rpm, in 36 and 74 GB versions.',
      fr: 'Le premier disque dur grand public à 10 000 tr/min, en versions de 36 et 74 Go.',
      de: 'Die erste Consumer-Festplatte mit 10.000 U/min, in Versionen mit 36 und 74 GB.',
      it: 'Il primo disco rigido consumer a 10.000 giri/min, nelle versioni da 36 e 74 GB.',
      ru: 'Первый потребительский жёсткий диск на 10 000 об/мин, в версиях на 36 и 74 ГБ.' },
    impact: {
      es: 'La serie se vendió hasta 2016, cuando los SSD ya hacían inútil girar más rápido.',
      en: 'The series was sold until 2016, when SSDs had made spinning faster pointless.',
      fr: 'La série s’est vendue jusqu’en 2016, quand les SSD rendaient inutile de tourner plus vite.',
      de: 'Die Serie wurde bis 2016 verkauft, als SSDs schnelleres Drehen überflüssig machten.',
      it: 'La serie fu venduta fino al 2016, quando gli SSD rendevano inutile girare più in fretta.',
      ru: 'Серия продавалась до 2016 года, когда SSD сделали более быстрое вращение бессмысленным.' } },
  { name: 'Intel X25-M', year: '2008', label: 'X25-M', art: 'ssd', src: ['wikiX25m'],
    desc: {
      es: 'SSD SATA de 2,5 pulgadas con memoria MLC, de 80 y 160 GB.',
      en: 'A 2.5-inch SATA SSD with MLC memory, in 80 and 160 GB.',
      fr: 'SSD SATA de 2,5 pouces à mémoire MLC, de 80 et 160 Go.',
      de: 'Eine 2,5-Zoll-SATA-SSD mit MLC-Speicher, mit 80 und 160 GB.',
      it: 'SSD SATA da 2,5 pollici con memoria MLC, da 80 e 160 GB.',
      ru: 'SATA SSD 2,5 дюйма с памятью MLC на 80 и 160 ГБ.' },
    impact: {
      es: 'Hasta entonces, los SSD MLC eran la misma unidad con distinto logotipo; Intel desarrolló la suya.',
      en: 'Until then, MLC SSDs were the same drive with a different logo; Intel developed its own.',
      fr: 'Jusque-là, les SSD MLC étaient le même produit avec un autre logo ; Intel a développé le sien.',
      de: 'Bis dahin waren MLC-SSDs dasselbe Laufwerk mit anderem Logo; Intel entwickelte ein eigenes.',
      it: 'Fino ad allora gli SSD MLC erano la stessa unità con un logo diverso; Intel sviluppò la propria.',
      ru: 'До этого MLC SSD были одним и тем же накопителем с разными логотипами; Intel разработала свой.' } },
  { name: 'Samsung XS1715', year: '2013', label: 'NVMe', art: 'm2', src: ['wikiNvme'],
    desc: {
      es: 'La primera unidad NVMe, para servidores: 3 GB/s de lectura según Samsung.',
      en: 'The first NVMe drive, for servers: 3 GB/s reads according to Samsung.',
      fr: 'Le premier disque NVMe, pour serveurs : 3 Go/s en lecture selon Samsung.',
      de: 'Das erste NVMe-Laufwerk, für Server: 3 GB/s lesend laut Samsung.',
      it: 'La prima unità NVMe, per server: 3 GB/s in lettura secondo Samsung.',
      ru: 'Первый накопитель NVMe, для серверов: чтение 3 ГБ/с по данным Samsung.' },
    impact: {
      es: 'Seis veces más rápida que las unidades de empresa anteriores de Samsung.',
      en: 'Six times faster than Samsung’s previous enterprise drives.',
      fr: 'Six fois plus rapide que les précédents disques professionnels de Samsung.',
      de: 'Sechsmal schneller als Samsungs vorherige Enterprise-Laufwerke.',
      it: 'Sei volte più veloce delle precedenti unità aziendali di Samsung.',
      ru: 'В шесть раз быстрее предыдущих корпоративных накопителей Samsung.' } }
];

// ===== CÁLCULOS Y COMPATIBILIDAD (funciones puras, sin DOM) =====
// Las usan el catálogo, el comparador, las herramientas, el recomendador y, más adelante, «Monta tu PC».

// Capacidades de un modelo (GB) y la mayor
const storageSizes = drive => drive.variants.map(v => v.gb);
const storageMaxGb = drive => Math.max(...storageSizes(drive));
// Memoria NAND de un modelo en una capacidad ('tlc', 'qlc' o null)
function storageNand(drive, gb) {
  return drive.nandBig && gb && gb >= drive.nandBig.gb ? drive.nandBig.nand : drive.nand || null;
}
// Cifra de un modelo (read, write, iopsR, iopsW, tbw, cache, rpm) en una capacidad; sin capacidad, la mejor
// del modelo. Los discos duros dan una sola cifra de transferencia sostenida: vale para leer y escribir.
// null si la ficha no la da.
function storageFigure(drive, key, gb) {
  const field = drive.kind === 'hdd' && (key === 'read' || key === 'write') ? 'rate' : key;
  const values = drive.variants.filter(v => !gb || v.gb === gb).map(v => v[field]).filter(v => v > 0);
  if (values.length) return Math.max(...values);
  // Las cifras «hasta» de la ficha valen para el modelo, no para una capacidad concreta
  return !gb && drive.max && drive.max[key] ? drive.max[key] : null;
}
// Velocidad máxima útil (MB/s) de un enlace PCIe y de una unidad según su interfaz
function storagePcieMbs(gen, lanes) {
  return STORAGE_PCIE_LANE[gen] && lanes ? Math.round(STORAGE_PCIE_LANE[gen] * lanes) : null;
}
function storageLinkMbs(drive) {
  if (drive.kind !== 'nvme') return STORAGE_SATA_MBS;
  return Math.max(...[drive, drive.alt].filter(Boolean).map(o => storagePcieMbs(o.pcie, o.lanes)));
}
// Enlace que negocian una unidad NVMe y una ranura ({ gen, lanes }): el mejor de las formas de conectarse
// que tiene la unidad, con la versión y las líneas que tengan en común
function storageNegotiate(drive, slot) {
  return [drive, drive.alt].filter(Boolean)
    .map(o => ({ gen: Math.min(o.pcie, slot.gen), lanes: Math.min(o.lanes, slot.lanes || 4) }))
    .map(o => ({ ...o, mbs: storagePcieMbs(o.gen, o.lanes) }))
    .sort((a, b) => b.mbs - a.mbs)[0];
}
// Tiempo de una copia (segundos) de un tamaño (GB) entre dos velocidades (MB/s), en el mejor de los casos
function storageCopySeconds(gb, readMbs, writeMbs) {
  return gb > 0 && readMbs > 0 && writeMbs > 0 ? (gb * 1000) / Math.min(readMbs, writeMbs) : null;
}

// Lo que admite un chipset de js/data-mb.js para el almacenamiento:
//   cpu     M.2 por líneas del procesador: [{ gen, lanes, optional }] (vacío: no hay; null: según la placa)
//   chipset versión de PCIe más rápida de las líneas del chipset (para el resto de ranuras M.2)
//   best    la versión más rápida de una ranura M.2 ×4 (null si depende de la placa)
//   boards  [mínimo, máximo] de ranuras M.2 en las placas de ejemplo (null si no hay dato)
//   sata    puertos SATA máximos del chipset
function storageBoardSupport(chipset) {
  const lanesOf = m => Number(String(m.lanes).split('×')[1]) || 4;
  const cpu = chipset.m2 === null || chipset.m2 === undefined ? null
    : chipset.m2 === false ? []
      : [chipset.m2, chipset.m2.extra].filter(Boolean).map(m => ({ gen: m.gen, lanes: lanesOf(m), optional: !!m.optional }));
  const chipsetGen = (chipset.lanes || []).length ? Math.max(...chipset.lanes.map(l => l.gen)) : null;
  const counts = (chipset.boards || []).map(b => b.m2).filter(n => n > 0);
  const best = cpu === null ? null : cpu.length ? Math.max(...cpu.map(m => m.gen)) : chipsetGen;
  return { cpu, chipsetGen, best, optional: !!(cpu && cpu[0] && cpu[0].optional), boards: counts.length ? [Math.min(...counts), Math.max(...counts)] : null, sata: chipset.sata || null };
}

// Comprobación de una unidad con un chipset. Devuelve { status: 'ok' | 'warn' | 'fail', checks: [{ id, status, … }] }
function storageCheckCompat(drive, chipset) {
  const support = storageBoardSupport(chipset);
  const checks = [];
  if (drive.kind === 'nvme') {
    // El M.2 NVMe encaja en cualquier ranura M.2 con líneas PCIe; si la ranura es de una versión anterior,
    // funciona a la velocidad que tengan en común
    if (support.best === null) checks.push({ id: 'slot', status: 'info', reason: 'board', boards: support.boards });
    else {
      const link = storageNegotiate(drive, { gen: support.best, lanes: 4 });
      const read = storageFigure(drive, 'read');
      checks.push({ id: 'slot', status: 'ok', best: support.best, viaCpu: support.cpu.length > 0, boards: support.boards });
      // Con PCIe 5.0 opcional (B650) depende de la placa
      const limited = read && link.mbs < read;
      checks.push({ id: 'link', status: limited ? 'info' : support.optional && drive.pcie > 4 ? 'info' : 'ok', gen: link.gen, lanes: link.lanes, mbs: link.mbs, read, limited: !!limited, optional: support.optional && drive.pcie > 4 });
    }
    checks.push({ id: 'form', status: drive.form === '2280' ? 'ok' : 'warn', form: drive.form });
  } else if (drive.form === '2280') {
    // M.2 SATA: la ranura tiene que llevar SATA (muchas solo llevan PCIe); lo dice el manual de la placa
    checks.push({ id: 'm2sata', status: 'warn' });
    checks.push({ id: 'form', status: 'ok', form: drive.form });
  } else {
    checks.push({ id: 'sata', status: support.sata ? 'ok' : 'info', ports: support.sata });
    checks.push({ id: 'bay', status: 'info', form: drive.form });
  }
  const status = checks.some(c => c.status === 'fail') ? 'fail' : checks.some(c => c.status === 'warn') ? 'warn' : 'ok';
  return { status, support, checks };
}

// Espacio que hace falta: programas elegidos, horas de vídeo, otros archivos (GB) y margen libre (%).
// Devuelve null si no se ha pedido nada; size: la capacidad más pequeña del catálogo que llega.
function storageNeed({ apps = [], videoHours = 0, videoId = '4k30', otherGb = 0, margin = 0 } = {}) {
  const chosen = STORAGE_USES.flatMap(u => u.apps).filter(a => apps.includes(a.id));
  const appsGb = chosen.reduce((sum, a) => sum + a.gb, 0);
  const video = STORAGE_VIDEO.find(v => v.id === videoId) || STORAGE_VIDEO[0];
  // Mbit/s × 3600 s ÷ 8 = MB por hora
  const videoGb = (Math.max(0, videoHours) * video.mbps * 3600) / 8 / 1000;
  const used = appsGb + videoGb + Math.max(0, otherGb);
  if (!used) return null;
  const total = used / (1 - Math.min(Math.max(margin, 0), 90) / 100);
  const sizes = kinds => [...new Set(STORAGE_DRIVES.filter(d => kinds.includes(d.kind)).flatMap(storageSizes))].sort((a, b) => a - b);
  const ssdSize = sizes(['nvme', 'sata']).filter(s => [250, 500, 1000, 2000, 4000, 8000].includes(s)).find(s => s >= total) || null;
  const hddSize = sizes(['hdd']).find(s => s >= total) || null;
  return { apps: chosen, appsGb, videoGb, otherGb: Math.max(0, otherGb), used, total, ssd: ssdSize, hdd: hddSize };
}

// ===== BÚSQUEDA GLOBAL (Ctrl+K) =====
// Cada componente apunta su buscador en window.SEARCH_PROVIDERS (ver js/features.js); así el buscador
// no cambia al añadir componentes. Solo en el navegador (las pruebas leen este archivo sin window).
if (typeof window !== 'undefined') {
  const size = gb => (gb >= 1000 ? `${Number(gb / 1000).toLocaleString(window.currentLang || 'es')} ${window.tr('storage.unit_tb')}` : `${gb} ${window.tr('ram.unit_gb')}`);
  (window.SEARCH_PROVIDERS = window.SEARCH_PROVIDERS || []).push({
    id: 'storage',
    order: 5,
    type: 'comp.storage_short',
    group: 'comp.storage',
    items: () => STORAGE_DRIVES,
    keywords: d => `${d.brand} ${d.kind} ${d.kind === 'hdd' ? 'hdd disco duro hard drive' : 'ssd'} ${d.kind === 'nvme' ? `nvme pcie ${d.pcie}.0 m.2 ${d.form}` : 'sata'} ${d.nand || ''} ${d.variants.map(v => `${v.part || ''} ${v.gb >= 1000 ? `${v.gb / 1000}tb` : `${v.gb}gb`}`).join(' ')}`,
    meta: d => [d.kind === 'nvme' ? `NVMe PCIe ${d.pcie}.0` : d.kind === 'sata' ? 'SSD SATA' : 'HDD', (STORAGE_FORMATS.find(f => f.id === d.form) || { name: '' }).name, `${size(d.variants[0].gb)} – ${size(storageMaxGb(d))}`].join(' · '),
    open: d => (typeof window.openStorageModal === 'function' ? (window.openStorageModal(d.id), true) : false),
    href: d => `${window.pageHref(`storage-${d.kind}`)}?drive=${encodeURIComponent(d.id)}`,
    pages: [
      { id: 'storage', key: 'comp.storage', icon: 'drive' },
      { id: 'storage-nvme', key: 'storage.nvme_title', icon: 'drive' },
      { id: 'storage-compare', key: 'comp.cmp_storage', icon: 'compare' },
      { id: 'storage-tools', key: 'storage_tools.tab_space', icon: 'tool' }
    ]
  });
}
