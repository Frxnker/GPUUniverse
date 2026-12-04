// ===== MI PC (Fase M) =====
// El PC de casa, pieza a pieza (pages/my-pc.html). Mismas reglas que los demás datos: cada cifra sale de la
// ficha o el manual del fabricante (claves de MYPC_SOURCES) y lo que no se ha podido comprobar queda a null
// (se muestra «—» y se apunta en docs/PROGRESO.md), nunca inventado.
// Lo que ya tiene catálogo se enlaza y se lee de allí (`catalog`): el procesador (js/data-cpu.js), la placa y su
// chipset (js/data-mb.js), la memoria (js/data-ram.js), los dos SSD y el disco duro (js/data-storage.js) y la
// gráfica de referencia de NVIDIA (js/data.js). La fuente, la refrigeración líquida, la caja y los ventiladores
// viven aquí hasta que exista su fase (Fase 5): llevan los campos que tendrán en su catálogo, listas para moverlas.
// Este archivo solo trae datos y funciones puras (sin DOM): las pruebas lo leen sin navegador y las funciones
// reciben los catálogos como parámetros, igual que mbCheckCompat o ramCheckCompat.

const MYPC_META = {
  reviewed: '2026-12-04'
};

const MYPC_SOURCES = {
  intelArk: { name: 'Intel — Core i5-14600KF (specifications)', url: 'https://www.intel.com/content/www/us/en/products/sku/236778/intel-core-i5-processor-14600kf-24m-cache-up-to-5-30-ghz/specifications.html' },
  intelVmin: { name: 'Intel — Vmin Shift Instability in 13th/14th Gen desktop processors (000102331)', url: 'https://www.intel.com/content/www/us/en/support/articles/000102331/processors.html' },
  msiManual: { name: 'MSI — B760 GAMING PLUS WIFI DDR4 User Guide (EN)', url: 'https://download-2.msi.com/archive/mnu_exe/mb/B760GAMINGPLUSWIFIDDR4_EN.pdf' },
  msiSheet: { name: 'MSI — B760 GAMING PLUS WIFI DDR4 (datasheet)', url: 'https://storage-asset.msi.com/datasheet/mb/pl/B760-GAMING-PLUS-WIFI-DDR4.pdf' },
  corsairRam: { name: 'Corsair — VENGEANCE RGB PRO 16GB (2 x 8GB) DDR4 3200 C16 (CMW16GX4M2C3200C16)', url: 'https://www.corsair.com/p/CMW16GX4M2C3200C16' },
  nvidia5070: { name: 'NVIDIA — GeForce RTX 5070 Family', url: 'https://www.nvidia.com/en-me/geforce/graphics-cards/50-series/rtx-5070-family/' },
  nvidiaSff: { name: 'NVIDIA — SFF-Ready Enthusiast GeForce Graphics Cards', url: 'https://www.nvidia.com/en-us/geforce/news/small-form-factor-sff-ready/' },
  kioxia: { name: 'KIOXIA — EXCERIA PLUS G3 NVMe SSD', url: 'https://europe.kioxia.com/en-mea/personal/ssd/exceria-plus-g3-nvme-ssd.html' },
  samsung980: { name: 'Samsung — NVMe SSD 980 Data Sheet (Rev. 1.1)', url: 'https://download.semiconductor.samsung.com/resources/data-sheet/Samsung_NVMe_SSD_980_Data_Sheet_Rev.1.1.pdf' },
  seagate: { name: 'Seagate — BarraCuda 3.5 Data Sheet (DS1900.11)', url: 'https://www.seagate.com/www-content/datasheets/pdfs/3-5-barracudaDS1900-11-1806US-en_US.pdf' },
  msiA13: { name: 'MSI — MAG CORELIQUID A13 240 (datasheet)', url: 'https://storage-asset.msi.com/datasheet/liquid-cooling/sg/MAG-CORELIQUID-A13-240.pdf' },
  msiA13Tubes: { name: 'MSI — MAG CORELIQUID A13 240 (fiche technique, CA-FR)', url: 'https://storage-asset.msi.com/datasheet/liquid-cooling/ca-fr/MAG-CORELIQUID-A13-240.pdf' },
  corsairRm750: { name: 'Corsair — RM750 (CP-9020234-EU)', url: 'https://www.corsair.com/p/CP-9020234-EU' },
  corsairRmQsg: { name: 'Corsair — RM Series (2021) Quick Start Guide', url: 'https://assets.corsair.com/image/upload/v1750282016/content/49_002491_AA_WW_RM_Series_2021_QSG_Web.pdf' },
  corsair4000d: { name: 'Corsair — 4000D AIRFLOW (CC-9011200-WW)', url: 'https://www.corsair.com/p/CC-9011200-WW' },
  corsair4000dQsg: { name: 'Corsair — 4000D / 4000D AIRFLOW Quick Start Guide', url: 'https://assets.corsair.com/image/upload/corsairmedia/sys_master/productcontent/CN_4000D_4000D_Airflow_QSG_AB.pdf' },
  corsairCases: { name: 'Corsair — 4000, 5000 and 7000 Series PC cases', url: 'https://www.corsair.com/us/en/explorer/diy-builder/cases/corsair-4000-5000-and-7000-series-pc-cases/' },
  corsairSp120: { name: 'Corsair — iCUE SP120 RGB ELITE Performance 120mm PWM Fan — Triple Pack with Lighting Node CORE (CO-9050109-WW)', url: 'https://www.corsair.com/us/en/p/case-fans/co-9050109-ww/icue-sp120-rgb-elite-performance-120mm-pwm-fan-triple-pack-with-lighting-node-core-co-9050109-ww' },
  corsairLnc: { name: 'Corsair — iCUE Lighting Node CORE Digital Fan RGB Lighting Controller (CL-8930009)', url: 'https://www.corsair.com/ww/en/p/ambient-lights/cl-8930009/icue-lighting-node-core-digital-fan-rgb-lighting-controller-cl-8930009' },
  corsairControllers: { name: 'Corsair — CORSAIR RGB and fan controller overview', url: 'https://www.corsair.com/us/en/explorer/diy-builder/accessories/corsair-rgb-and-fan-controller-overview/' }
};

// ----- Piezas -----
// id: el del visor 3D y el de los textos (mypc.parts.<id>); kind: tipo de componente; name: nombre del
// fabricante (no se traduce); catalog: dónde está su ficha en la web; src: fuentes de los datos de aquí.
// Las piezas del visor que no son un componente que se compra (cristal, frontal, ventiladores de serie y
// cables) son parte de la caja o de la fuente: van en MYPC_VIEW_PARTS.
const MYPC_PARTS = [
  { id: 'cpu', kind: 'cpu', name: 'Intel Core i5-14600KF', ref: 'BX8071514600KF', catalog: { type: 'cpu', name: 'Core i5-14600KF' }, src: ['intelArk', 'intelVmin'] },
  { id: 'aio', kind: 'cooler', name: 'MSI MAG CORELIQUID A13 240', ref: null, catalog: null, src: ['msiA13', 'msiA13Tubes'] },
  { id: 'mb', kind: 'mb', name: 'MSI B760 GAMING PLUS WIFI DDR4', ref: null, catalog: { type: 'mb', chipset: 'B760' }, src: ['msiManual', 'msiSheet'] },
  { id: 'ram', kind: 'ram', name: 'Corsair VENGEANCE RGB PRO DDR4-3200 CL16', ref: 'CMW16GX4M2C3200C16', catalog: { type: 'ram', part: 'CMW16GX4M2C3200C16' }, kits: 2, src: ['corsairRam'] },
  { id: 'gpu', kind: 'gpu', name: 'GIGABYTE GeForce RTX 5070 WINDFORCE OC SFF 12G', ref: 'GV-N5070WF3OC-12GD', catalog: { type: 'gpu', name: 'RTX 5070' }, src: ['nvidia5070', 'nvidiaSff'] },
  { id: 'm2a', kind: 'storage', name: 'KIOXIA EXCERIA PLUS G3 1 TB', ref: 'LSD10Z001TG8', catalog: { type: 'storage', id: 'kioxia-exceria-plus-g3', gb: 1000 }, src: ['kioxia'] },
  { id: 'm2b', kind: 'storage', name: 'Samsung 980 500 GB', ref: 'MZ-V8V500BW', catalog: { type: 'storage', id: 'samsung-980', gb: 500 }, src: ['samsung980'] },
  { id: 'hdd', kind: 'storage', name: 'Seagate BarraCuda 1 TB', ref: 'ST1000DM010', catalog: { type: 'storage', id: 'seagate-barracuda-35', gb: 1000 }, src: ['seagate'] },
  { id: 'psu', kind: 'psu', name: 'Corsair RM750', ref: 'CP-9020234-EU', catalog: null, src: ['corsairRm750', 'corsairRmQsg'] },
  { id: 'case', kind: 'case', name: 'Corsair 4000D AIRFLOW', ref: 'CC-9011200-WW', catalog: null, src: ['corsair4000d', 'corsair4000dQsg', 'corsairCases'] },
  // Pack de 3: los tres ventiladores del frontal y el controlador de su iluminación, que viene en la caja
  { id: 'sp120', kind: 'fans', name: 'Corsair iCUE SP120 RGB ELITE', ref: 'CO-9050109-WW', qty: 3, catalog: null, src: ['corsairSp120'] },
  { id: 'lnc', kind: 'rgb', name: 'Corsair iCUE Lighting Node CORE', ref: 'CL-8930009', inBox: 'sp120', catalog: null, src: ['corsairSp120', 'corsairLnc', 'corsairControllers'] }
];
// Piezas del visor 3D (también la lista de piezas que se recorre con el teclado), en el orden de la lista.
// «fans» es el ventilador trasero que trae la caja (el de su frontal se ha cambiado por los tres SP120)
const MYPC_VIEW_PARTS = ['case', 'glass', 'front', 'fans', 'sp120', 'lnc', 'psu', 'mb', 'cpu', 'aio', 'ram', 'm2a', 'm2b', 'gpu', 'hdd', 'cables'];
// La pieza comprada a la que pertenece cada una del visor
const MYPC_VIEW_OWNER = { glass: 'case', front: 'case', fans: 'case', cables: 'psu' };

// ----- Procesador: lo que no está en el catálogo de CPU -----
// Frecuencias de los núcleos E y caché L2 de la ficha de Intel. La ficha no dice si la caja trae disipador:
// en el visor la CPU lleva el AIO, así que da igual.
const MYPC_CPU = {
  eBase: 2.6, eBoost: 4.0, l2: 20, maxGb: 192, lanes: 20, tjMax: 100, process: 'Intel 7', boxCooler: null,
  // Inestabilidad «Vmin Shift» (artículo 000102331): afecta a los 13.ª y 14.ª generación i5/i7/i9 de
  // sobremesa; Intel recomienda una BIOS con el microcódigo 0x12F o posterior y sus ajustes por defecto
  vmin: { microcode: '0x12F', extraYears: 2 },
  src: ['intelArk', 'intelVmin']
};

// ----- Placa base (manual en inglés, págs. 16–20 y plano de la pág. 26) -----
// layout: plano del manual en mm desde la esquina de arriba a la izquierda, con el panel trasero (E/S) a la
// izquierda. x crece hacia el frontal de la caja e y hacia abajo. Con él se colocan las piezas en el visor.
const MYPC_BOARD = {
  name: 'MSI B760 GAMING PLUS WIFI DDR4', chipset: 'B760', form: 'atx', size: [304, 244], memory: 'DDR4',
  dimms: 4, maxGb: 128, firstDimm: 'DIMMA2',
  // «2133/2666/3200 MHz by JEDEC & POR»; con overclocking: 1 o 2 módulos por canal (DPC), de 1 o 2 caras (R)
  memSpeeds: [2133, 2666, 3200], memOc: { '1DPC1R': 5333, '1DPC2R': 4800, '2DPC1R': 4400, '2DPC2R': 4000 },
  pcie: [
    { id: 'PCI_E1', gen: 4, lanes: 16, from: 'cpu' },
    { id: 'PCI_E2', gen: 3, lanes: 1, from: 'chipset' },
    { id: 'PCI_E3', gen: 4, lanes: 4, from: 'chipset' },
    { id: 'PCI_E4', gen: 3, lanes: 1, from: 'chipset' },
    { id: 'PCI_E5', gen: 3, lanes: 1, from: 'chipset' }
  ],
  m2: [
    { id: 'M2_1', gen: 4, lanes: 4, from: 'cpu', sizes: '2242–22110', heatsink: true, sata: false },
    { id: 'M2_2', gen: 4, lanes: 4, from: 'chipset', sizes: '2242–2280', heatsink: false, sata: true }
  ],
  // SATA5 a SATA8, del chipset; SATA8 se apaga si M2_2 lleva un SSD M.2 SATA
  sata: ['SATA5', 'SATA6', 'SATA7', 'SATA8'],
  power: { atx: 24, eps: [8, 4] },
  headers: { cpuFan: 1, pumpFan: 1, sysFan: 5, rgb: 1, argb: 2 },
  // Cabezales de ventilador (pág. 40): modo por defecto y máximo de cada uno. Los SYS_FAN vienen en modo DC y la
  // BIOS los pasa a PWM. Los de modo PWM dan 12 V fijos y regulan con la señal
  fanHeaders: {
    CPU_FAN1: { mode: 'pwm', amps: 2, watts: 24 },
    PUMP_FAN1: { mode: 'pwm', amps: 3, watts: 36 },
    SYS_FAN1: { mode: 'dc', amps: 1, watts: 12 },
    SYS_FAN2: { mode: 'dc', amps: 1, watts: 12 },
    SYS_FAN3: { mode: 'dc', amps: 1, watts: 12 },
    SYS_FAN4: { mode: 'dc', amps: 1, watts: 12 },
    SYS_FAN5: { mode: 'dc', amps: 1, watts: 12 }
  },
  fanVolts: 12,
  // USB internos (págs. 37–38): JUSB1 Type-C (5 Gbps), JUSB2 USB 5 Gbps y JUSB3–4 USB 2.0 (2 puertos cada uno)
  usbHeaders: { JUSB1: 'usbC', JUSB2: 'usb5g', JUSB3: 'usb2', JUSB4: 'usb2' },
  // Iluminación (págs. 42–43): JRGB1 para tiras 5050 de 12 V; JARGB_V2 para ARGB de 5 V (240 LED y 3 A cada uno)
  rgbHeaders: { JRGB1: { volts: 12 }, JARGB_V2_1: { volts: 5, leds: 240, amps: 3 }, JARGB_V2_2: { volts: 5, leds: 240, amps: 3 } },
  lan: 'Realtek 8125BG 2.5G', wifi: 'Wi-Fi 6E', bt: '5.3',
  socketToDimm: 52.5,
  box: { ioShield: true, sataCables: 1, wifiAntenna: true },
  layout: {
    socket: [127, 92],
    dimms: { DIMMA1: 183, DIMMA2: 192, DIMMB1: 201, DIMMB2: 210, top: 23, bottom: 165 },
    m2: { M2_1: { x: 154, y: 160 }, M2_2: { x: 218, y: 264 } },
    pcie: { PCI_E1: 183, PCI_E2: 202, PCI_E3: 242, PCI_E4: 262, PCI_E5: 282, x0: 42, x1: 146 },
    chipset: [174, 204, 200, 229],
    atx: [231, 52, 240, 101],
    eps: [42, 2, 71, 12],
    sata: [229, 223, 244, 259],
    io: [0, 2, 32, 151],
    // Cabezales (centro, medido en el plano de la pág. 26)
    fanHeaders: { CPU_FAN1: [190, 3], PUMP_FAN1: [204, 3], SYS_FAN1: [236, 18], SYS_FAN2: [236, 32], SYS_FAN3: [70, 299], SYS_FAN4: [84, 299], SYS_FAN5: [63, 141] },
    usb: { JUSB1: [236, 147], JUSB2: [236, 120], JUSB3: [165, 299], JUSB4: [183, 299] },
    rgb: { JRGB1: [43, 299], JARGB_V2_1: [55, 299], JARGB_V2_2: [228, 8] },
    panel: { JFP1: [222, 299], JFP2: [221, 288], JAUD1: [24, 299], JTPM1: [239, 270], JCOM1: [108, 299], JLPT1: [137, 299], JCI1: [183, 289], JTBT1: [200, 299], JBAT1: [59, 292] },
    battery: [27, 219],
    // Panel trasero (pág. 22), de arriba abajo: PS/2 y 2 USB 2.0 · DisplayPort y HDMI · LAN y 2 USB 10 Gbps ·
    // 2 USB 2.0 y USB-C 10 Gbps · las 2 antenas Wi-Fi · 5 jacks de audio y S/PDIF óptico (y desde, y hasta, en mm)
    ioBlocks: [[2, 19, 'ps2usb2'], [25, 47, 'video'], [52, 73, 'lanusb'], [79, 100, 'usb2c'], [105, 117, 'wifi'], [124, 151, 'audio']]
  },
  src: ['msiManual', 'msiSheet']
};

// ----- Gráfica: la tarjeta de GIGABYTE -----
// gigabyte.com no dejó abrir la ficha de esta tarjeta (error 403): su reloj, su conector de alimentación y la
// fuente que recomienda quedan a null. Las medidas salen de la lista SFF-Ready de NVIDIA, que la incluye
// (110 × 282 × 50 mm). Lo demás es del chip (RTX 5070, js/data.js y la web de NVIDIA).
const MYPC_GPU = {
  brand: 'gigabyte', name: 'GeForce RTX 5070 WINDFORCE OC SFF 12G', part: 'GV-N5070WF3OC-12GD', chip: 'RTX 5070',
  length: 282, height: 110, thickness: 50, boost: null, connector: null, psuRec: null,
  pcie: 5, lanes: 16, systemPower: 650,
  src: ['nvidiaSff', 'nvidia5070']
};

// ----- Fuente, refrigeración y caja (hasta su catálogo, Fase 5) -----
const MYPC_PSU = {
  brand: 'corsair', series: 'RM', name: 'RM750', part: 'CP-9020234-EU', watts: 750, efficiency: '80 PLUS Gold',
  modular: 'full', standard: 'ATX12V v2.4', rail12: 62.5, size: [160, 150, 86], kg: 3,
  fan: { size: 140, bearing: 'rifle', zeroRpm: true }, years: 10,
  // Conectores de los cables que trae (guía rápida): 24 pines (610 mm), EPS 4+4, PCIe 6+2, SATA y Molex.
  // No trae cable 12V-2x6 (16 pines)
  connectors: { atx24: 1, eps: 3, pcie: 4, h12v2x6: 0, sata: 14, molex: 4 },
  atxCable: 610,
  url: 'https://www.corsair.com/p/CP-9020234-EU', src: ['corsairRm750', 'corsairRmQsg']
};
const MYPC_COOLER = {
  brand: 'msi', name: 'MAG CORELIQUID A13 240', kind: 'aio', radiator: [277, 119.6, 27], radiatorMaterial: 'aluminium',
  block: [70.9, 69.3, 56.98], coldPlate: 'copper', tube: 400, tubeMaterial: 'EPDM',
  fans: { n: 2, size: 120, thick: 25, cfm: 62.6, pressure: 4.29, watts: 1.8, wattsMax: 2.16, amps: 0.15, ampsMax: 0.18, rpm: null, bearing: 'rifle', argb: true },
  pump: { rpm: 3800, watts: 2.88, amps: 0.24, dba: 20, pins: 3, argb: true },
  sockets: ['LGA 1851', 'LGA 1700', 'AM5', 'AM4'], tdp: null,
  url: 'https://www.msi.com/Liquid-Cooling/MAG-CORELIQUID-A13-240', src: ['msiA13', 'msiA13Tubes']
};
const MYPC_CASE = {
  brand: 'corsair', name: '4000D AIRFLOW', part: 'CC-9011200-WW', form: 'mid', size: [453, 230, 466], kg: 9,
  maxGpu: 360, maxCooler: 170, maxPsu: 220, maxPsuWithCage: 180,
  // De serie, dos AirGuide de 120 mm (uno delante y otro detrás); Corsair no publica sus cifras
  fans: { front: { n120: 3, n140: 2, included: 1 }, top: { n120: 2, n140: 2, included: 0 }, rear: { n120: 1, included: 1 }, stock: 'AirGuide', stockData: null },
  // Radiadores: arriba, 280 mm con memoria Corsair LPX (perfil bajo) y 240 mm con cualquier memoria de Corsair
  radiators: { front: [360, 280, 240], top: 240, topLowProfile: 280, rear: 120 },
  bays: { hdd: 2, ssd: 2 }, slots: 7, vertical: 2, cable: 25, filters: 3, maxBoard: [305, 277],
  url: 'https://www.corsair.com/p/CC-9011200-WW', src: ['corsair4000d', 'corsair4000dQsg', 'corsairCases']
};

// ----- Ventiladores del frontal: pack de 3 Corsair iCUE SP120 RGB ELITE (CO-9050109-WW) -----
// Cifras de la ficha de Corsair: velocidad 1500 ± 10 % (de 400 a 1500 rpm), caudal, presión, ruido, 0,30 A, 8 LED
// direccionables en el buje (iluminan las aspas desde el centro, no un anillo), rodamiento hidráulico, PWM y 2 años.
// La ficha no da el voltaje, el peso ni el tipo de conector de cada cable (null): el de la luz va al Lighting Node
// CORE que trae el pack y el del motor, a un cabezal de ventilador de la placa (que da 12 V en modo PWM)
const MYPC_FANS = {
  brand: 'corsair', name: 'iCUE SP120 RGB ELITE', part: 'CO-9050109-WW', n: 3, size: 120, thick: 25,
  rpm: 1500, rpmTol: 10, rpmMin: 400, cfm: [16.91, 47.73], pressure: [0.28, 1.46], dba: [5, 22.6],
  amps: 0.3, volts: null, kg: null, leds: 8, ledsAt: 'hub', bearing: 'hydraulic', pwm: true, fanPlug: null, lightPlug: null,
  controller: 'lnc', screws: 12, years: 2,
  url: 'https://www.corsair.com/us/en/p/case-fans/co-9050109-ww/icue-sp120-rgb-elite-performance-120mm-pwm-fan-triple-pack-with-lighting-node-core-co-9050109-ww',
  src: ['corsairSp120']
};
// ----- Controlador de la iluminación: iCUE Lighting Node CORE (CL-8930009), incluido en el pack de 3 -----
// Hasta 6 ventiladores RGB iguales en serie (1 a 6); va a un cabezal USB 2.0 de la placa, se alimenta con un conector
// SATA de la fuente y se pega con cinta de doble cara; 72 × 45 × 12 mm. Solo controla la luz, no la velocidad
const MYPC_LNC = {
  brand: 'corsair', name: 'iCUE Lighting Node CORE', part: 'CL-8930009', inBox: 'CO-9050109-WW',
  // Un puerto RGB por ventilador, numerados del 1 al 6: Corsair pide conectarlos en serie (en orden, del 1 al 6)
  maxFans: 6, order: 'sequential', usb: 'usb2', power: 'sata', mount: 'tape', size: [72, 45, 12], speedControl: false,
  url: 'https://www.corsair.com/ww/en/p/ambient-lights/cl-8930009/icue-lighting-node-core-digital-fan-rgb-lighting-controller-cl-8930009',
  src: ['corsairSp120', 'corsairLnc', 'corsairControllers']
};

// ----- Ventilación del montaje -----
// Delante, los 3 SP120 metiendo aire (el AirGuide de serie del frontal se ha quitado); arriba, los 2 del radiador y
// detrás, el AirGuide de serie, sacándolo
const MYPC_COOLING = {
  front: { fan: 'sp120', n: 3, dir: 'in' },
  top: { fan: 'aio', n: 2, dir: 'out' },
  rear: { fan: 'stock', n: 1, dir: 'out' },
  removed: ['stockFront']
};

// ----- Qué va en cada conector de la placa -----
// Cada SP120 a su propio cabezal (0,30 A de 1 A; en la BIOS, en modo PWM); los dos ventiladores del radiador a
// CPU_FAN1 y la bomba a PUMP_FAN1, como pide la guía de MSI; el trasero (de 3 pines) a SYS_FAN5, junto a él.
// USB: los del frontal de la caja (USB-C y USB 3.0) a JUSB1 y JUSB2, y el Lighting Node CORE a JUSB3.
// Iluminación: la del AIO (ARGB de 5 V, bomba y ventiladores en cadena) a JARGB_V2_2; la RAM va por el bus de la
// placa (sin cable) y la de los SP120, por el Lighting Node CORE
const MYPC_WIRING = {
  fan: { CPU_FAN1: ['aioFan', 'aioFan'], PUMP_FAN1: ['pump'], SYS_FAN1: ['sp120'], SYS_FAN2: ['sp120'], SYS_FAN3: [], SYS_FAN4: ['sp120'], SYS_FAN5: ['rearFan'] },
  usb: { JUSB1: 'caseUsbC', JUSB2: 'caseUsb3', JUSB3: 'lnc', JUSB4: null },
  rgb: { JRGB1: null, JARGB_V2_1: null, JARGB_V2_2: 'aio' },
  lnc: { ports: ['sp120', 'sp120', 'sp120'] },
  sataPower: ['hdd', 'lnc']
};

// ----- Dónde va cada cosa dentro de la caja (mm) -----
// Ejes del visor: X desde la trasera (0) hacia el frontal (453), Y desde el suelo (0) hacia arriba y Z desde el
// lateral opaco (0) hacia el cristal (230). Corsair no publica las cotas de los agujeros de montaje del techo ni del
// frontal: el radiador va centrado en el techo a lo largo (sus rieles admiten varias posiciones) y los tres
// ventiladores del frontal, uno encima de otro a 120 mm entre centros, como en un radiador de 360 mm, que el frontal
// admite. La placa sigue su plano (manual de MSI): su borde trasero en X = 20, el de arriba en Y = 410 y su cara en
// Z = 35. La altura de la memoria es una aproximación del dibujo (Corsair no la da en la ficha del kit)
const MYPC_PLACE = {
  board: { x0: 20, top: 410, face: 35 },
  top: { y: 455, z: 155 },
  front: { x: 438, z: 115, ys: [380, 260, 140] },
  rear: { x: 3, y: 360, z: 150 },
  ramHeight: 51,
  // Bloque de la bomba sobre la tapa de la CPU (9,4 mm sobre la placa)
  blockZ: 9.4,
  // Lighting Node CORE pegado detrás de la bandeja de la placa (su cara de atrás está en Z = 25), cerca del frontal
  lnc: { x: 372, y: 250, z: 25 }
};

// ----- Dónde va cada cosa -----
// Se supone el reparto recomendado: el SSD más rápido en la ranura del procesador (con disipador). Los dos
// SSD van a PCIe 4.0 ×4 en cualquiera de las dos ranuras, así que el reparto no cambia su velocidad.
const MYPC_STORAGE = [
  { part: 'm2a', drive: 'kioxia-exceria-plus-g3', gb: 1000, slot: 'M2_1' },
  { part: 'm2b', drive: 'samsung-980', gb: 500, slot: 'M2_2' },
  { part: 'hdd', drive: 'seagate-barracuda-35', gb: 1000, port: 'SATA5' }
];
const MYPC_RAM = { kits: 2, modules: 4, slots: ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'] };
// Ranura de la gráfica y las que tapa (grosor de 50 mm: la siguiente ranura está 19 mm más abajo y la otra, a 59)
const MYPC_GPU_SLOT = { slot: 'PCI_E1', covers: ['PCI_E2'] };

// ----- Montaje -----
// Orden real de montaje de este PC. Desmontar es el mismo orden al revés. parts: piezas del visor que se
// colocan en ese paso (en el desmontaje salen en orden inverso).
const MYPC_STEPS = [
  { id: 'cpu', parts: ['cpu'] },
  { id: 'ram', parts: ['ram'] },
  { id: 'm2a', parts: ['m2a'] },
  { id: 'm2b', parts: ['m2b'] },
  { id: 'psu', parts: ['psu'] },
  // Con la caja vacía: los tres ventiladores del frontal y su controlador, pegado detrás de la bandeja
  { id: 'sp120', parts: ['sp120', 'lnc'] },
  { id: 'mb', parts: ['mb'] },
  { id: 'aio', parts: ['aio'] },
  { id: 'hdd', parts: ['hdd'] },
  { id: 'gpu', parts: ['gpu'] },
  { id: 'cables', parts: ['cables'] },
  { id: 'glass', parts: ['glass'] }
];

// ===== FUNCIONES =====
// Las usan la página (js/mypc.js) y las pruebas. `cat` lleva los catálogos: { cpus, chipsets, platforms,
// kits, drives, gpus } (DESKTOP_CPUS, MB_CHIPSETS, CPU_PLATFORMS, RAM_KITS, STORAGE_DRIVES y DESKTOP_GPUS).

// Ficha del catálogo de cada pieza (null si la pieza no tiene catálogo o no se encuentra)
function mypcCatalogEntry(part, cat) {
  const c = part.catalog;
  if (!c) return null;
  if (c.type === 'cpu') return (cat.cpus || []).find(x => x.name === c.name) || null;
  if (c.type === 'mb') return (cat.chipsets || []).find(x => x.name === c.chipset) || null;
  if (c.type === 'ram') return (cat.kits || []).find(x => x.part === c.part) || null;
  if (c.type === 'storage') return (cat.drives || []).find(x => x.id === c.id) || null;
  if (c.type === 'gpu') return (cat.gpus || []).find(x => x.name === c.name) || null;
  return null;
}
const mypcPart = id => MYPC_PARTS.find(p => p.id === id) || null;
const mypcDrive = (cat, id) => (cat.drives || []).find(d => d.id === id) || null;
const mypcVariant = (drive, gb) => (drive ? drive.variants.find(v => v.gb === gb) || null : null);

// Almacenamiento total (GB) y uso propuesto de cada unidad, de la más rápida a la más lenta:
// sistema y juegos, programas y proyectos, y copias de seguridad y archivos
function mypcStorage(cat) {
  const list = MYPC_STORAGE.map(s => {
    const drive = mypcDrive(cat, s.drive);
    const v = mypcVariant(drive, s.gb);
    const read = drive && drive.kind === 'hdd' ? (v && v.rate) || null : (v && v.read) || null;
    const write = drive && drive.kind === 'hdd' ? read : (v && v.write) || null;
    return { ...s, drive, kind: drive ? drive.kind : null, read, write };
  });
  const roles = ['system', 'apps', 'archive'];
  [...list].sort((a, b) => (b.read || 0) - (a.read || 0)).forEach((s, i) => { s.role = roles[Math.min(i, roles.length - 1)]; });
  return { totalGb: list.reduce((n, s) => n + s.gb, 0), drives: list };
}

// Consumo estimado (W): las cifras máximas publicadas de cada pieza. Las que el fabricante no publica (placa,
// memoria, el ventilador trasero de serie y la iluminación de los SP120 con su controlador, que va por SATA) quedan
// a null y no se suman: el total es un mínimo de lo que puede pedir.
// Ventiladores del frontal: 0,30 A cada uno (Corsair) a los 12 V del cabezal en modo PWM (manual de MSI)
const mypcFrontFansWatts = () => Math.round(MYPC_FANS.n * MYPC_FANS.amps * MYPC_BOARD.fanVolts * 10) / 10;
function mypcPower(cat) {
  const cpu = mypcCatalogEntry(mypcPart('cpu'), cat);
  const gpu = mypcCatalogEntry(mypcPart('gpu'), cat);
  const ssd = id => {
    const drive = mypcDrive(cat, id);
    return drive && drive.id === 'kioxia-exceria-plus-g3' ? 4.9 : drive && drive.id === 'samsung-980' ? 4.3 : null;
  };
  const rows = [
    { id: 'cpu', watts: cpu ? cpu.maxPower : null, src: 'intelArk' },
    { id: 'gpu', watts: gpu ? parseInt(gpu.tdp, 10) || null : null, src: 'nvidia5070' },
    // Activo, según sus fichas: KIOXIA 1 TB 4,9 W; Samsung 980 500 GB 4,3 W (lectura); disco duro 5,3 W (uso típico)
    { id: 'm2a', watts: ssd('kioxia-exceria-plus-g3'), src: 'kioxia' },
    { id: 'm2b', watts: ssd('samsung-980'), src: 'samsung980' },
    { id: 'hdd', watts: 5.3, src: 'seagate' },
    { id: 'pump', watts: MYPC_COOLER.pump.watts, src: 'msiA13' },
    { id: 'aioFans', watts: MYPC_COOLER.fans.n * MYPC_COOLER.fans.wattsMax, src: 'msiA13' },
    { id: 'frontFans', watts: mypcFrontFansWatts(), src: 'corsairSp120' },
    { id: 'mb', watts: null, src: 'msiManual' },
    { id: 'ram', watts: null, src: 'corsairRam' },
    { id: 'rearFan', watts: null, src: 'corsair4000d' },
    { id: 'lnc', watts: null, src: 'corsairLnc' }
  ];
  const total = Math.round(rows.reduce((n, r) => n + (r.watts || 0), 0));
  const psu = MYPC_PSU.watts;
  return {
    rows, total, psu, spare: psu - total, load: total / psu,
    // NVIDIA pide una fuente de 650 W para un PC con la RTX 5070
    systemPower: MYPC_GPU.systemPower, meetsNvidia: psu >= MYPC_GPU.systemPower,
    // CPU y GPU tiran de los 12 V: amperios que piden frente a los 62,5 A de la fuente
    amps12: Math.round(((rows[0].watts || 0) + (rows[1].watts || 0)) / 12 * 10) / 10, rail12: MYPC_PSU.rail12,
    unknown: rows.filter(r => r.watts === null).map(r => r.id)
  };
}

// Holguras físicas con las medidas de los fabricantes (mm). status: ok, warn o fail; margin: lo que sobra
function mypcClearance() {
  const room = (id, size, max, extra = {}) => ({ id, size, max, margin: max - size, status: size <= max ? 'ok' : 'fail', ...extra });
  const bigRam = true; // Vengeance RGB PRO: no es LPX (perfil bajo)
  const lay = mypcLayout();
  return [
    room('gpu', MYPC_GPU.length, MYPC_CASE.maxGpu),
    // Radiador de 240 mm arriba: la caja lo admite con cualquier memoria de Corsair (el de 280, solo con LPX). Va
    // centrado a lo largo del techo; `gaps`: lo que queda hasta el ventilador trasero y hasta los del frontal (mm)
    {
      id: 'radiator', size: 240, max: bigRam ? MYPC_CASE.radiators.top : MYPC_CASE.radiators.topLowProfile, margin: null, status: 'ok', ramBrand: 'corsair',
      centered: true, gaps: { rear: Math.round(lay.radiator.x0 - lay.rearFan.box.x1), front: Math.round(lay.frontFans[0].box.x0 - lay.fittings.x1) }
    },
    // Tres ventiladores de 120 mm delante: los tres huecos que tiene el frontal
    { id: 'frontFans', size: MYPC_COOLING.front.n, max: MYPC_CASE.fans.front.n120, margin: MYPC_CASE.fans.front.n120 - MYPC_COOLING.front.n, status: MYPC_COOLING.front.n <= MYPC_CASE.fans.front.n120 ? 'ok' : 'fail' },
    room('psu', MYPC_PSU.size[0], MYPC_CASE.maxPsuWithCage, { withoutCage: MYPC_CASE.maxPsu }),
    room('cooler', MYPC_COOLER.block[2], MYPC_CASE.maxCooler),
    // Placa ATX (304 × 244 mm) en una caja que admite hasta E-ATX de 305 × 277 mm: cabe de largo y de ancho
    { id: 'board', size: MYPC_BOARD.size, max: MYPC_CASE.maxBoard, margin: null, status: MYPC_BOARD.size[0] <= MYPC_CASE.maxBoard[0] && MYPC_BOARD.size[1] <= MYPC_CASE.maxBoard[1] ? 'ok' : 'fail', form: MYPC_BOARD.form },
    { id: 'slots', size: MYPC_GPU.thickness, max: null, margin: null, status: 'ok', covers: MYPC_GPU_SLOT.covers }
  ];
}

// Comprobaciones propias de este PC (las de catálogo, mbCheckCompat, ramCheckCompat y storageCheckCompat, se
// hacen en la página con estos mismos datos). Devuelve [{ id, status, … }]
function mypcChecks(cat) {
  const checks = [];
  const kit = mypcCatalogEntry(mypcPart('ram'), cat);
  // Memoria: con 4 módulos la placa da 3200 MT/s por JEDEC/POR (sin overclocking)
  if (kit) {
    const total = MYPC_RAM.modules * kit.moduleGb;
    checks.push({ id: 'ramBoard', status: kit.type === MYPC_BOARD.memory && MYPC_BOARD.memSpeeds.includes(kit.speed) ? 'ok' : 'warn', speed: kit.speed, modules: MYPC_RAM.modules, total, max: MYPC_BOARD.maxGb });
    // Dos kits iguales: Corsair garantiza cada kit por separado, no los cuatro módulos juntos
    checks.push({ id: 'ramKits', status: 'info', kits: MYPC_RAM.kits });
  }
  // SSD: cada uno en su ranura, con la versión y las líneas que tengan en común (storageNegotiate)
  MYPC_STORAGE.filter(s => s.slot).forEach(s => {
    const drive = mypcDrive(cat, s.drive);
    const slot = MYPC_BOARD.m2.find(m => m.id === s.slot);
    if (!drive || !slot) return;
    const link = typeof storageNegotiate === 'function' ? storageNegotiate(drive, { gen: slot.gen, lanes: slot.lanes }) : null;
    const v = mypcVariant(drive, s.gb);
    const full = link && drive.pcie <= slot.gen && drive.lanes <= slot.lanes;
    checks.push({ id: 'm2', part: s.part, slot: slot.id, from: slot.from, heatsink: slot.heatsink, status: full ? 'ok' : 'warn', gen: link ? link.gen : null, lanes: link ? link.lanes : null, mbs: link ? link.mbs : null, read: v ? v.read : null, drivePcie: drive.pcie });
  });
  // Disco duro: un puerto SATA de 4; quedan 3
  const sataUsed = MYPC_STORAGE.filter(s => s.port).length;
  checks.push({ id: 'sata', status: sataUsed <= MYPC_BOARD.sata.length ? 'ok' : 'fail', used: sataUsed, ports: MYPC_BOARD.sata.length });
  // Gráfica PCIe 5.0 ×16 en PCI_E1 (PCIe 4.0 ×16 del procesador): funciona a 4.0 ×16
  const slot = MYPC_BOARD.pcie.find(p => p.id === MYPC_GPU_SLOT.slot);
  checks.push({ id: 'gpuSlot', status: 'ok', gen: Math.min(MYPC_GPU.pcie, slot.gen), lanes: Math.min(MYPC_GPU.lanes, slot.lanes), cardGen: MYPC_GPU.pcie, slotGen: slot.gen });
  // Refrigeración: el AIO admite LGA 1700
  const cpu = mypcCatalogEntry(mypcPart('cpu'), cat);
  if (cpu) checks.push({ id: 'cooler', status: MYPC_COOLER.sockets.includes(cpu.socket) ? 'ok' : 'fail', socket: cpu.socket });
  // Fuente: cables para la placa (24 pines y EPS 8 + 4) y para la gráfica. El conector de esta gráfica no se ha
  // podido comprobar (null): se avisa de que la fuente no trae cable de 16 pines
  checks.push({ id: 'psuBoard', status: MYPC_PSU.connectors.atx24 >= 1 && MYPC_PSU.connectors.eps >= MYPC_BOARD.power.eps.length ? 'ok' : 'fail', eps: MYPC_PSU.connectors.eps });
  checks.push({ id: 'psuGpu', status: MYPC_GPU.connector ? 'ok' : 'info', pcie: MYPC_PSU.connectors.pcie, h12v2x6: MYPC_PSU.connectors.h12v2x6 });
  // Ventiladores y bomba: cada uno en su cabezal y sin pasar de su máximo (mypcHeaders)
  const h = mypcHeaders();
  checks.push({ id: 'headers', status: h.fan.every(f => f.status === 'ok') ? 'ok' : 'fail', pump: MYPC_BOARD.headers.pumpFan, argb: MYPC_BOARD.headers.argb, used: h.fan.filter(f => !f.free).length, total: h.fan.length, free: h.free.fan });
  // Iluminación de los SP120: el Lighting Node CORE en un USB 2.0 libre y con 3 de sus 6 ventiladores
  checks.push({ id: 'lnc', status: h.lnc.usbOk && h.lnc.fans <= h.lnc.max ? 'ok' : 'fail', usb: h.lnc.usb, fans: h.lnc.fans, max: h.lnc.max, freeUsb: h.free.usb2 });
  return checks;
}

// Cabezales de la placa: qué va en cada uno, la corriente que piden (A, con las cifras máximas publicadas) frente a la
// que da cada cabezal, y los que quedan libres. El ventilador trasero de serie no publica su consumo (known: false)
function mypcHeaders() {
  const amps = { aioFan: MYPC_COOLER.fans.ampsMax, pump: MYPC_COOLER.pump.amps, sp120: MYPC_FANS.amps, rearFan: null };
  const fan = Object.entries(MYPC_WIRING.fan).map(([id, devices]) => {
    const spec = MYPC_BOARD.fanHeaders[id];
    const load = Math.round(devices.reduce((n, d) => n + (amps[d] || 0), 0) * 100) / 100;
    return {
      id, devices: [...devices], mode: spec.mode, max: spec.amps, load, free: devices.length === 0,
      known: devices.every(d => amps[d] !== null && amps[d] !== undefined),
      // Los SP120 son PWM: en un SYS_FAN (DC de serie) hay que cambiarlo a PWM en la BIOS
      setPwm: devices.includes('sp120') && spec.mode !== 'pwm',
      status: load <= spec.amps ? 'ok' : 'fail'
    };
  });
  const usb = Object.entries(MYPC_WIRING.usb).map(([id, what]) => ({ id, kind: MYPC_BOARD.usbHeaders[id], what, free: !what }));
  const rgb = Object.entries(MYPC_WIRING.rgb).map(([id, what]) => ({ id, ...MYPC_BOARD.rgbHeaders[id], what, free: !what }));
  const lncUsb = usb.find(u => u.what === 'lnc') || null;
  const lncFans = MYPC_WIRING.lnc.ports.length;
  return {
    fan, usb, rgb,
    free: { fan: fan.filter(f => f.free).map(f => f.id), usb2: usb.filter(u => u.free && u.kind === 'usb2').map(u => u.id), rgb: rgb.filter(r => r.free).map(r => r.id) },
    lnc: { usb: lncUsb ? lncUsb.id : null, usbOk: !!lncUsb && lncUsb.kind === MYPC_LNC.usb, fans: lncFans, max: MYPC_LNC.maxFans, free: MYPC_LNC.maxFans - lncFans }
  };
}

// Flujo de aire con las cifras máximas publicadas (CFM): entra por los 3 SP120 del frontal y sale por los 2 ventiladores
// del radiador y el trasero (que no publica su caudal: no se suma). El caudal real del radiador es menor (sus aletas
// frenan el aire): estas cifras son de los ventiladores al aire libre
function mypcAirflow() {
  const round = n => Math.round(n * 100) / 100;
  return {
    inFans: MYPC_COOLING.front.n, outFans: MYPC_COOLING.top.n + MYPC_COOLING.rear.n,
    inCfm: round(MYPC_COOLING.front.n * MYPC_FANS.cfm[1]),
    outCfm: round(MYPC_COOLING.top.n * MYPC_COOLER.fans.cfm),
    outUnknown: ['rearFan']
  };
}

// Geometría de la caja (mm, ejes de MYPC_PLACE): cajas de las piezas que pueden chocar, ventiladores, tubos del AIO
// y cabezales de la placa. La usan el visor 3D (js/mypc-3d.js) y las pruebas (radiador centrado y sin choques)
function mypcLayout() {
  const L = MYPC_CASE.size[0];
  const B = MYPC_PLACE.board, F = B.face;
  const X = bx => B.x0 + bx, Y = by => B.top - by;
  const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 });
  const onBoard = (bx0, bx1, by0, by1, dz0, dz1) => box(X(bx0), X(bx1), Y(by1), Y(by0), F + dz0, F + dz1);
  const fanBox = f => {
    const r = f.size / 2, t = f.thick / 2;
    return f.axis === 'x' ? box(f.x - t, f.x + t, f.y - r, f.y + r, f.z - r, f.z + r) : box(f.x - r, f.x + r, f.y - t, f.y + t, f.z - r, f.z + r);
  };
  const withBox = f => ({ ...f, box: fanBox(f) });
  // Radiador centrado a lo largo del techo, pegado a él, con sus dos ventiladores debajo (uno junto a otro)
  const [rl, rw, rt] = MYPC_COOLER.radiator;
  const top = MYPC_PLACE.top;
  const cx = L / 2;
  const radiator = box(cx - rl / 2, cx + rl / 2, top.y - rt, top.y, top.z - rw / 2, top.z + rw / 2);
  const fs = MYPC_COOLER.fans.size, ft = MYPC_COOLER.fans.thick;
  const radFans = [-1, 1].map(s => withBox({ x: cx + s * fs / 2, y: radiator.y0 - ft / 2, z: top.z, size: fs, thick: ft, axis: 'y' }));
  // Racores en codo a la salida del depósito delantero, hacia abajo
  const fittings = box(radiator.x1, radiator.x1 + 18, radiator.y0 - 12, radiator.y1 - 6, top.z - 30, top.z + 30);
  const front = MYPC_PLACE.front;
  const frontFans = front.ys.map(y => withBox({ x: front.x - MYPC_FANS.thick / 2, y, z: front.z, size: MYPC_FANS.size, thick: MYPC_FANS.thick, axis: 'x' }));
  const rear = MYPC_PLACE.rear;
  const rearFan = withBox({ x: rear.x + 12.5, y: rear.y, z: rear.z, size: 120, thick: 25, axis: 'x' });
  // Bloque sobre la CPU
  const lay = MYPC_BOARD.layout;
  const [sx, sy] = lay.socket;
  const [bw, bh, bd] = MYPC_COOLER.block;
  const bz0 = F + MYPC_PLACE.blockZ;
  const block = box(X(sx) - bw / 2, X(sx) + bw / 2, Y(sy) - bh / 2, Y(sy) + bh / 2, bz0, bz0 + bd);
  // Memoria: los 4 módulos, desde 2 mm por debajo de lo alto de la ranura (sale de ella) y con la altura del dibujo
  const modTop = lay.dimms.top + 2, modLen = 133.35;
  const ram = ['DIMMA1', 'DIMMA2', 'DIMMB1', 'DIMMB2'].map(k => onBoard(lay.dimms[k] - 3.5, lay.dimms[k] + 3.5, modTop, modTop + modLen, 0, 2 + MYPC_PLACE.ramHeight));
  // Disipadores del VRM (los del dibujo) y conectores de corriente con su clavija
  const vrm = [onBoard(0, 36, 2, 150, 0, 40), onBoard(42, 82, 44, 140, 0, 32), onBoard(62, 152, 14, 42, 0, 30)];
  const eps = onBoard(lay.eps[0], lay.eps[2], lay.eps[1], lay.eps[3], 0, 26);
  const atx = onBoard(lay.atx[0], lay.atx[2], lay.atx[1], lay.atx[3], 0, 26);
  // Tubos del AIO: de los racores del bloque (en su lado delantero, arriba) a los del radiador. Puntos de paso (mm)
  const tubes = [-1, 1].map(s => {
    const a = [block.x1 + 6, Y(sy) + s * 12, block.z1 - 14];
    const b = [fittings.x1 - 6, fittings.y0, top.z + s * 22];
    return [a, [a[0] + 26, a[1] + 6, a[2] + 34], [a[0] + 118, Y(sy) + 52 + s * 4, top.z - 14 + s * 16], [b[0], b[1] - 52, b[2]], b];
  });
  // Lighting Node CORE (72 × 45 × 12) detrás de la bandeja
  const [lw, lh, lt] = MYPC_LNC.size;
  const lnc = box(MYPC_PLACE.lnc.x - lw / 2, MYPC_PLACE.lnc.x + lw / 2, MYPC_PLACE.lnc.y - lh / 2, MYPC_PLACE.lnc.y + lh / 2, MYPC_PLACE.lnc.z - lt, MYPC_PLACE.lnc.z);
  // Cabezales de la placa (centro, en la cara de la placa)
  const at = ([bx, by]) => [X(bx), Y(by), F];
  const headers = {};
  [lay.fanHeaders, lay.usb, lay.rgb, lay.panel].forEach(group => Object.entries(group).forEach(([id, p]) => { headers[id] = at(p); }));
  return { radiator, radFans, fittings, frontFans, rearFan, block, ram, vrm, eps, atx, tubes, tubeRadius: 6, lnc, headers, board: { x0: X(0), x1: X(MYPC_BOARD.size[1]), y0: Y(MYPC_BOARD.size[0]), y1: Y(0), z: F } };
}

// Mejoras posibles con datos reales: ranuras y puertos libres, memoria máxima, potencia sobrante y huecos
function mypcUpgrades(cat) {
  const usedPcie = [MYPC_GPU_SLOT.slot, ...MYPC_GPU_SLOT.covers];
  const freePcie = MYPC_BOARD.pcie.filter(p => !usedPcie.includes(p.id));
  const usedM2 = MYPC_STORAGE.filter(s => s.slot).length;
  const usedSata = MYPC_STORAGE.filter(s => s.port).length;
  const usedHdd = MYPC_STORAGE.filter(s => s.port).length;
  const kit = mypcCatalogEntry(mypcPart('ram'), cat);
  const power = mypcPower(cat);
  const headers = mypcHeaders();
  return {
    pcie: freePcie.map(p => ({ id: p.id, gen: p.gen, lanes: p.lanes })),
    covered: MYPC_GPU_SLOT.covers,
    m2: { free: MYPC_BOARD.m2.length - usedM2, total: MYPC_BOARD.m2.length },
    sata: { free: MYPC_BOARD.sata.length - usedSata, total: MYPC_BOARD.sata.length },
    bays: { hdd: MYPC_CASE.bays.hdd - usedHdd, ssd: MYPC_CASE.bays.ssd },
    ram: { gb: kit ? MYPC_RAM.modules * kit.moduleGb : null, slotsFree: MYPC_BOARD.dimms - MYPC_RAM.modules, boardMax: MYPC_BOARD.maxGb, cpuMax: MYPC_CPU.maxGb },
    power: { spare: power.spare, total: power.total },
    // Huecos de ventilador libres: delante (3 SP120), arriba (el radiador) y detrás (el de serie)
    fans: {
      front: MYPC_CASE.fans.front.n120 - MYPC_COOLING.front.n,
      top: MYPC_CASE.fans.top.n120 - MYPC_COOLING.top.n,
      rear: MYPC_CASE.fans.rear.n120 - MYPC_COOLING.rear.n,
      lnc: headers.lnc.free
    },
    headers: headers.free,
    gpuLength: MYPC_CASE.maxGpu
  };
}
