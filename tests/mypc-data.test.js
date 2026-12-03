// Datos de «Mi PC» (js/data-mypc.js) con los catálogos de la web: fuentes del fabricante, enlaces a las fichas,
// piezas del visor y pasos de montaje, y las cifras que la página calcula (almacenamiento, consumo, holguras,
// comprobaciones y mejoras). Los archivos se cargan juntos en un mismo contexto, como en el navegador.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.join(__dirname, '..');
const FILES = ['data.js', 'data-cpu.js', 'data-mb.js', 'data-ram.js', 'data-storage.js', 'data-mypc.js'];

// Todas las constantes y funciones de los archivos de datos en un mismo contexto (si dos archivos declararan la
// misma constante, fallaría aquí igual que en el navegador)
function loadAll() {
  const ctx = vm.createContext({});
  const names = [];
  FILES.forEach(file => {
    const src = fs.readFileSync(path.join(ROOT, 'js', file), 'utf8');
    names.push(...[...src.matchAll(/^(?:const|let|var)\s+([A-Z_][A-Z0-9_]*)\s*=/gm)].map(m => m[1]));
    names.push(...[...src.matchAll(/^(?:function\s+([A-Za-z_]\w*)|const\s+([a-z]\w*)\s*=)/gm)].map(m => m[1] || m[2]));
    vm.runInContext(src, ctx, { filename: file });
  });
  return vm.runInContext(`({ ${[...new Set(names)].join(', ')} })`, ctx);
}
const D = loadAll();
const plain = v => JSON.parse(JSON.stringify(v));
const cat = { cpus: D.DESKTOP_CPUS, chipsets: D.MB_CHIPSETS, platforms: D.CPU_PLATFORMS, kits: D.RAM_KITS, drives: D.STORAGE_DRIVES, gpus: D.DESKTOP_GPUS };
const PARTS = Array.from(D.MYPC_PARTS);
const part = id => PARTS.find(p => p.id === id);
const entry = id => D.mypcCatalogEntry(part(id), cat);
const statusOf = (checks, id) => (checks.find(c => c.id === id) || {}).status;

test('mi pc: fecha de revisión y fuentes del fabricante con nombre y URL https, todas usadas', () => {
  assert.match(D.MYPC_META.reviewed, /^\d{4}-\d{2}-\d{2}$/);
  const sources = Object.entries(D.MYPC_SOURCES);
  assert.deepEqual(sources.filter(([, s]) => !s.name || !/^https:\/\//.test(s.url)).map(([k]) => k), []);
  // Cada fuente es de la web del fabricante de su pieza
  const MAKERS = /^https:\/\/([a-z0-9-]+\.)*(intel|msi|corsair|nvidia|kioxia|samsung|seagate)\.com\//;
  assert.deepEqual(sources.filter(([, s]) => !MAKERS.test(s.url)).map(([k]) => k), []);
  // Las claves src de las piezas y de los bloques existen, y no sobra ninguna fuente
  const used = new Set();
  const walk = v => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === 'object') Object.entries(v).forEach(([k, x]) => (k === 'src' ? [].concat(x).forEach(s => used.add(s)) : walk(x)));
  };
  [PARTS, D.MYPC_CPU, D.MYPC_BOARD, D.MYPC_GPU, D.MYPC_PSU, D.MYPC_COOLER, D.MYPC_CASE].forEach(walk);
  D.mypcPower(cat).rows.forEach(r => used.add(r.src));
  assert.deepEqual([...used].filter(k => !D.MYPC_SOURCES[k]), [], 'fuentes que no existen');
  assert.deepEqual(Object.keys(D.MYPC_SOURCES).filter(k => !used.has(k)), [], 'fuentes sin usar');
});

test('mi pc: diez piezas, cada una con su ficha en el catálogo de la web si la tiene', () => {
  assert.deepEqual(PARTS.map(p => p.id), ['cpu', 'aio', 'mb', 'ram', 'gpu', 'm2a', 'm2b', 'hdd', 'psu', 'case']);
  assert.ok(PARTS.every(p => p.name && p.kind && Array.isArray(p.src) && p.src.length));
  const found = PARTS.filter(p => entry(p.id)).map(p => p.id);
  assert.deepEqual(found, ['cpu', 'mb', 'ram', 'gpu', 'm2a', 'm2b', 'hdd'], 'fuente, refrigeración y caja aún no tienen catálogo');
  assert.deepEqual(PARTS.filter(p => !p.catalog).map(p => p.id), ['aio', 'psu', 'case']);
  // Lo que se añadió a los catálogos para este PC
  assert.equal(entry('cpu').name, 'Core i5-14600KF');
  assert.equal(entry('cpu').socket, 'LGA 1700');
  assert.equal(entry('mb').name, 'B760');
  assert.equal(entry('ram').type, 'DDR4');
  assert.equal(entry('ram').speed, 3200);
  assert.equal(entry('gpu').name, 'RTX 5070');
  assert.equal(entry('m2a').brand, 'kioxia');
  assert.ok(D.mypcVariant(entry('m2a'), 1000) && D.mypcVariant(entry('m2b'), 500) && D.mypcVariant(entry('hdd'), 1000), 'cada unidad tiene la capacidad de este PC');
  // La placa de este PC está en la lista de placas del chipset B760, con sus medidas y su memoria
  const board = Array.from(entry('mb').boards).find(b => b.name === D.MYPC_BOARD.name);
  assert.deepEqual(plain([board.form, board.size, board.dimms, board.mem]), ['atx', [304, 244], 4, 'DDR4']);
  assert.match(board.url, /^https:\/\/download-2\.msi\.com\//);
});

test('mi pc: piezas del visor, de quién es cada una y pasos de montaje en orden real', () => {
  const view = Array.from(D.MYPC_VIEW_PARTS);
  assert.equal(new Set(view).size, view.length);
  // Cada pieza comprada se ve; las demás del visor son de la caja o de la fuente
  assert.deepEqual(PARTS.map(p => p.id).filter(id => !view.includes(id)), []);
  assert.deepEqual(view.filter(id => !part(id)).sort(), Object.keys(D.MYPC_VIEW_OWNER).sort());
  assert.ok(Object.values(D.MYPC_VIEW_OWNER).every(id => part(id)));
  const steps = Array.from(D.MYPC_STEPS);
  const stepParts = steps.flatMap(s => Array.from(s.parts));
  assert.equal(new Set(stepParts).size, stepParts.length, 'cada pieza se monta una vez');
  assert.deepEqual(stepParts.filter(id => !view.includes(id)), []);
  assert.deepEqual(view.filter(id => !stepParts.includes(id)), ['case', 'front', 'fans'], 'la caja con su frontal y sus ventiladores no se desmonta');
  const at = id => steps.findIndex(s => s.parts.includes(id));
  // Procesador, memoria y SSD en la placa fuera de la caja; la fuente antes que la placa; la gráfica al final
  ['cpu', 'ram', 'm2a', 'm2b', 'psu'].forEach(id => assert.ok(at(id) < at('mb'), `${id} antes que la placa`));
  ['aio', 'hdd', 'gpu', 'cables'].forEach(id => assert.ok(at(id) > at('mb'), `${id} después de la placa`));
  assert.ok(at('gpu') < at('cables'));
  assert.equal(steps[steps.length - 1].id, 'glass', 'el cristal se pone lo último y se quita lo primero');
});

test('mi pc: 2,5 TB en tres unidades, con el uso propuesto de la más rápida a la más lenta', () => {
  const s = D.mypcStorage(cat);
  assert.equal(s.totalGb, 2500);
  assert.deepEqual(plain(s.drives.map(d => [d.part, d.kind, d.role, d.read])), [
    ['m2a', 'nvme', 'system', 5000],
    ['m2b', 'nvme', 'apps', 3100],
    ['hdd', 'hdd', 'archive', 210]
  ]);
});

test('mi pc: consumo estimado con las cifras publicadas y margen de la fuente', () => {
  const p = D.mypcPower(cat);
  assert.equal(p.rows.find(r => r.id === 'cpu').watts, entry('cpu').maxPower, 'potencia máxima de turbo de Intel');
  assert.equal(p.rows.find(r => r.id === 'gpu').watts, parseInt(entry('gpu').tdp, 10));
  assert.equal(p.total, Math.round(p.rows.reduce((n, r) => n + (r.watts || 0), 0)));
  assert.deepEqual([p.total, p.psu, p.spare], [453, 750, 297]);
  assert.ok(p.load > 0.55 && p.load < 0.65);
  assert.equal(p.meetsNvidia, true, 'NVIDIA pide 650 W');
  assert.ok(p.amps12 < p.rail12);
  // Lo que el fabricante no publica no se inventa: no se suma y se avisa
  assert.deepEqual(plain(p.unknown), ['mb', 'ram', 'caseFans']);
});

test('mi pc: holguras dentro de la caja con las medidas de los fabricantes', () => {
  const c = D.mypcClearance();
  assert.deepEqual(plain(c.filter(x => x.status !== 'ok').map(x => x.id)), []);
  const by = id => c.find(x => x.id === id);
  assert.deepEqual([by('gpu').size, by('gpu').max, by('gpu').margin], [282, 360, 78]);
  assert.deepEqual([by('psu').size, by('psu').max, by('psu').margin, by('psu').withoutCage], [160, 180, 20, 220]);
  assert.deepEqual(plain([by('board').size, by('board').max]), [[304, 244], [305, 277]]);
  assert.deepEqual(plain(by('slots').covers), ['PCI_E2'], 'la gráfica de 50 mm tapa la ranura de debajo');
});

test('mi pc: compatibilidad con las comprobaciones de la web (placa, memoria y almacenamiento) y las propias', () => {
  const cpu = entry('cpu');
  const chipset = entry('mb');
  const mb = D.mbCheckCompat(cpu, chipset, cat.platforms, { memory: 'DDR4' });
  assert.equal(mb.status, 'ok');
  const oc = mb.checks.find(c => c.id === 'oc');
  assert.deepEqual([oc.status, oc.ocCpu, oc.ocMem], ['info', false, true], 'B760: sin overclocking del procesador K');
  const ram = D.ramCheckCompat(entry('ram'), cpu, cat.platforms, { modules: 4, boardMemory: 'DDR4', slots: 4, ocMem: true });
  assert.equal(ram.status, 'ok');
  ['m2a', 'm2b', 'hdd'].forEach(id => assert.equal(D.storageCheckCompat(entry(id), chipset).status, 'ok', id));

  const checks = D.mypcChecks(cat);
  assert.deepEqual(plain(checks.filter(c => c.status === 'fail').map(c => c.id)), []);
  assert.deepEqual(plain(checks.map(c => c.id)), ['ramBoard', 'ramKits', 'm2', 'm2', 'sata', 'gpuSlot', 'cooler', 'psuBoard', 'psuGpu', 'headers']);
  const ramBoard = checks.find(c => c.id === 'ramBoard');
  assert.deepEqual([ramBoard.status, ramBoard.speed, ramBoard.total, ramBoard.max], ['ok', 3200, 32, 128]);
  assert.equal(statusOf(checks, 'ramKits'), 'info', 'dos kits de 2 × 8 GB no son un kit probado de 4');
  const m2 = checks.filter(c => c.id === 'm2').map(c => [c.part, c.slot, c.from, c.heatsink, c.gen, c.lanes, c.status]);
  assert.deepEqual(plain(m2), [['m2a', 'M2_1', 'cpu', true, 4, 4, 'ok'], ['m2b', 'M2_2', 'chipset', false, 3, 4, 'ok']]);
  const gpuSlot = checks.find(c => c.id === 'gpuSlot');
  assert.deepEqual([gpuSlot.gen, gpuSlot.lanes, gpuSlot.cardGen], [4, 16, 5], 'PCIe 5.0 en una ranura PCIe 4.0 ×16');
  assert.equal(checks.find(c => c.id === 'cooler').socket, 'LGA 1700');
  const psuGpu = checks.find(c => c.id === 'psuGpu');
  assert.deepEqual([psuGpu.status, psuGpu.h12v2x6], ['info', 0], 'conector de la gráfica sin comprobar y la fuente sin cable de 16 pines');
});

test('mi pc: mejoras posibles con los huecos libres reales', () => {
  const u = D.mypcUpgrades(cat);
  assert.deepEqual(plain(u.pcie.map(p => p.id)), ['PCI_E3', 'PCI_E4', 'PCI_E5']);
  assert.deepEqual(plain([u.m2, u.sata, u.bays]), [{ free: 0, total: 2 }, { free: 3, total: 4 }, { hdd: 1, ssd: 2 }]);
  assert.deepEqual(plain(u.ram), { gb: 32, slotsFree: 0, boardMax: 128, cpuMax: 192 });
  assert.deepEqual(plain(u.power), { spare: 297, total: 453 });
  assert.equal(u.fans.front, 2);
});

test('mi pc: lo que no se ha podido comprobar queda a null (sale «—»), nunca inventado', () => {
  assert.deepEqual([D.MYPC_GPU.boost, D.MYPC_GPU.connector, D.MYPC_GPU.psuRec], [null, null, null], 'la web de GIGABYTE no dejó abrir la ficha');
  assert.equal(D.MYPC_COOLER.fans.rpm, null);
  assert.equal(D.MYPC_COOLER.tdp, null);
  assert.equal(D.MYPC_CPU.boxCooler, null);
  assert.equal(entry('m2a').dram, null, 'KIOXIA no publica si lleva DRAM');
  // Las piezas que sí tienen cifra en su ficha
  assert.equal(D.MYPC_PSU.watts, 750);
  assert.equal(D.MYPC_PSU.connectors.h12v2x6, 0);
  assert.equal(D.MYPC_CASE.maxGpu, 360);
  assert.ok(D.MYPC_COOLER.sockets.includes('LGA 1700'));
});
