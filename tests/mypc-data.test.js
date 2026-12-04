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
  [PARTS, D.MYPC_CPU, D.MYPC_BOARD, D.MYPC_GPU, D.MYPC_PSU, D.MYPC_COOLER, D.MYPC_CASE, D.MYPC_FANS, D.MYPC_LNC].forEach(walk);
  D.mypcPower(cat).rows.forEach(r => used.add(r.src));
  assert.deepEqual([...used].filter(k => !D.MYPC_SOURCES[k]), [], 'fuentes que no existen');
  assert.deepEqual(Object.keys(D.MYPC_SOURCES).filter(k => !used.has(k)), [], 'fuentes sin usar');
});

test('mi pc: doce piezas, cada una con su ficha en el catálogo de la web si la tiene', () => {
  assert.deepEqual(PARTS.map(p => p.id), ['cpu', 'aio', 'mb', 'ram', 'gpu', 'm2a', 'm2b', 'hdd', 'psu', 'case', 'sp120', 'lnc']);
  assert.ok(PARTS.every(p => p.name && p.kind && Array.isArray(p.src) && p.src.length));
  const found = PARTS.filter(p => entry(p.id)).map(p => p.id);
  assert.deepEqual(found, ['cpu', 'mb', 'ram', 'gpu', 'm2a', 'm2b', 'hdd'], 'fuente, refrigeración, caja y ventiladores aún no tienen catálogo');
  assert.deepEqual(PARTS.filter(p => !p.catalog).map(p => p.id), ['aio', 'psu', 'case', 'sp120', 'lnc']);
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
  // Los SP120 y el Lighting Node CORE van juntos en la caja vacía, antes que la placa (sus cables pasan por detrás)
  assert.equal(at('lnc'), at('sp120'));
  assert.ok(at('sp120') > at('psu') && at('sp120') < at('mb'));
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
  assert.deepEqual([p.total, p.psu, p.spare], [464, 750, 286]);
  // Los tres SP120: 0,30 A a 12 V cada uno (la ficha da la corriente; los 12 V son los del cabezal en PWM)
  const front = p.rows.find(r => r.id === 'frontFans');
  assert.deepEqual([front.watts, front.src], [Math.round(D.MYPC_FANS.n * D.MYPC_FANS.amps * 12 * 10) / 10, 'corsairSp120']);
  assert.ok(p.load > 0.55 && p.load < 0.65);
  assert.equal(p.meetsNvidia, true, 'NVIDIA pide 650 W');
  assert.ok(p.amps12 < p.rail12);
  // Lo que el fabricante no publica no se inventa: no se suma y se avisa
  assert.deepEqual(plain(p.unknown), ['mb', 'ram', 'rearFan', 'lnc']);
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
  assert.deepEqual(plain(checks.map(c => c.id)), ['ramBoard', 'ramKits', 'm2', 'm2', 'sata', 'gpuSlot', 'cooler', 'psuBoard', 'psuGpu', 'headers', 'lnc']);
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
  assert.deepEqual(plain(u.power), { spare: 286, total: 464 });
  // El frontal y el techo están llenos; el Lighting Node CORE aún admite tres ventiladores más
  assert.deepEqual(plain(u.fans), { front: 0, top: 0, rear: 0, lnc: 3 });
  assert.deepEqual(plain(u.headers), { fan: ['SYS_FAN3'], usb2: ['JUSB4'], rgb: ['JRGB1', 'JARGB_V2_1'] });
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

// ----- Fase M: radiador centrado, frontal con 3 SP120 RGB ELITE y su Lighting Node CORE -----
const LY = D.mypcLayout();
const overlap = (a, b) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1 && a.z0 < b.z1 && b.z0 < a.z1;
// Distancia de un punto a una caja
const distBox = ([x, y, z], b) => Math.hypot(Math.max(b.x0 - x, 0, x - b.x1), Math.max(b.y0 - y, 0, y - b.y1), Math.max(b.z0 - z, 0, z - b.z1));

test('mi pc: radiador de 240 mm centrado a lo largo del techo, sin chocar con la memoria, los VRM ni los ventiladores', () => {
  const [L, W, H] = D.MYPC_CASE.size;
  const R = LY.radiator;
  // Medidas de MSI (277 × 119,6 × 27 mm), centrado en x y en el hueco del techo, pegado a la chapa de arriba
  assert.deepEqual([R.x1 - R.x0, +(R.z1 - R.z0).toFixed(1), R.y1 - R.y0], plain(D.MYPC_COOLER.radiator));
  assert.equal((R.x0 + R.x1) / 2, L / 2, 'centrado a lo largo de la caja');
  assert.ok(R.y1 <= H - 10 && R.z0 > 0 && R.z1 < W);
  // Dos ventiladores de 120 mm debajo, juntos (240 mm) y también centrados
  assert.equal(LY.radFans.length, D.MYPC_COOLER.fans.n);
  assert.equal(LY.radFans[1].x - LY.radFans[0].x, 120);
  assert.equal((LY.radFans[0].x + LY.radFans[1].x) / 2, L / 2);
  assert.ok(LY.radFans.every(f => f.box.y1 <= R.y0 && f.box.x0 >= R.x0 && f.box.x1 <= R.x1));
  // Nada se toca: memoria, disipadores de los VRM, ventilador trasero, SP120 y racores
  const others = [...LY.ram.map((b, i) => [`ram${i}`, b]), ...LY.vrm.map((b, i) => [`vrm${i}`, b]), ['rearFan', LY.rearFan.box], ...LY.frontFans.map((f, i) => [`sp120-${i}`, f.box])];
  const mine = [['radiator', R], ...LY.radFans.map((f, i) => [`radFan${i}`, f.box]), ['fittings', LY.fittings]];
  const clashes = mine.flatMap(([a, ba]) => others.filter(([, bb]) => overlap(ba, bb)).map(([b]) => `${a}-${b}`));
  assert.deepEqual(clashes, []);
  // Hueco libre sobre la memoria (Corsair permite 240 mm arriba con cualquier memoria suya)
  assert.ok(Math.min(...LY.radFans.map(f => f.box.y0)) - Math.max(...LY.ram.map(b => b.y1)) >= 15);
  const clear = D.mypcClearance().find(c => c.id === 'radiator');
  assert.deepEqual([clear.status, clear.size, clear.max], ['ok', 240, D.MYPC_CASE.radiators.top]);
});

test('mi pc: tubos del radiador dentro de su largo, sin rozar la memoria, y racores en el radiador', () => {
  LY.tubes.forEach((t, i) => {
    const length = t.slice(1).reduce((n, p, k) => n + Math.hypot(p[0] - t[k][0], p[1] - t[k][1], p[2] - t[k][2]), 0);
    assert.ok(length <= D.MYPC_COOLER.tube, `tubo ${i}: ${Math.round(length)} mm`);
    // Cada tramo, a lo largo, separado de los módulos al menos el radio del tubo
    for (let k = 1; k < t.length; k++) {
      for (let f = 0; f <= 20; f++) {
        const p = t[k - 1].map((v, j) => v + (t[k][j] - v) * (f / 20));
        LY.ram.forEach((b, m) => assert.ok(distBox(p, b) >= LY.tubeRadius, `tubo ${i} toca el módulo ${m}`));
      }
    }
    // Sale del bloque y acaba en los racores del radiador
    const end = t[t.length - 1];
    assert.ok(end[0] >= LY.fittings.x0 && end[0] <= LY.fittings.x1 && end[1] === LY.fittings.y0, 'entra por debajo del racor');
    assert.ok(end[2] >= LY.fittings.z0 && end[2] <= LY.fittings.z1);
    assert.ok(t[0][2] >= LY.block.z0 && t[0][2] <= LY.block.z1);
  });
});

test('mi pc: tres Corsair iCUE SP120 RGB ELITE metiendo aire por el frontal, en los tres huecos de 120 mm', () => {
  const F = D.MYPC_FANS;
  assert.deepEqual([F.brand, F.name, F.part, F.n, F.size, F.thick], ['corsair', 'iCUE SP120 RGB ELITE', 'CO-9050109-WW', 3, 120, 25]);
  assert.deepEqual(plain(D.MYPC_COOLING.front), { fan: 'sp120', n: 3, dir: 'in' });
  assert.deepEqual(plain(D.MYPC_COOLING.rear), { fan: 'stock', n: 1, dir: 'out' }, 'el AirGuide de serie sigue detrás, sacando aire');
  assert.equal(D.MYPC_CASE.fans.front.n120, 3, 'el frontal admite tres de 120 mm');
  const [L, , H] = D.MYPC_CASE.size;
  assert.equal(LY.frontFans.length, 3);
  // De canto contra el frontal, uno encima de otro sin solaparse, dentro de la caja
  assert.ok(LY.frontFans.every(f => f.axis === 'x' && f.box.x1 <= L - 10 && f.box.y0 >= 15 && f.box.y1 <= H - 15));
  const ys = LY.frontFans.map(f => f.y).sort((a, b) => a - b);
  assert.ok(ys[1] - ys[0] >= 120 && ys[2] - ys[1] >= 120);
  const front = D.mypcClearance().find(c => c.id === 'frontFans');
  assert.deepEqual([front.status, front.size, front.max], ['ok', 3, 3]);
  // Entra más aire del que sale: presión positiva (los SP120 con su ficha; el trasero de serie no la tiene)
  const air = D.mypcAirflow();
  assert.deepEqual([air.inFans, air.outFans, plain(air.outUnknown)], [3, 3, ['rearFan']]);
  assert.equal(air.inCfm, Math.round(F.n * F.cfm[1] * 100) / 100);
});

test('mi pc: datos de los SP120 con su fuente de Corsair; lo que la ficha no da queda a null', () => {
  const F = D.MYPC_FANS;
  // Fuente: la ficha del pack en corsair.com
  assert.deepEqual(plain(F.src), ['corsairSp120']);
  F.src.forEach(k => assert.match(D.MYPC_SOURCES[k].url, /^https:\/\/www\.corsair\.com\/.*co-9050109-ww/i));
  assert.match(F.url, /^https:\/\/www\.corsair\.com\//);
  // Cifras publicadas
  assert.deepEqual([F.rpm, F.rpmTol, F.rpmMin, F.amps, F.leds, F.ledsAt, F.bearing, F.pwm], [1500, 10, 400, 0.3, 8, 'hub', 'hydraulic', true]);
  assert.deepEqual(plain([F.cfm, F.pressure, F.dba]), [[16.91, 47.73], [0.28, 1.46], [5, 22.6]]);
  assert.ok(F.cfm[0] < F.cfm[1] && F.pressure[0] < F.pressure[1] && F.dba[0] < F.dba[1]);
  // No publicadas: salen «—»
  assert.deepEqual([F.volts, F.kg, F.fanPlug, F.lightPlug], [null, null, null, null]);
});

test('mi pc: Lighting Node CORE del pack, en un USB 2.0 interno libre, y cada SP120 en su cabezal de ventilador', () => {
  const N = D.MYPC_LNC;
  assert.ok(part('lnc') && part('sp120'));
  assert.deepEqual([N.part, N.inBox, N.maxFans, N.usb, N.power, N.mount, N.speedControl], ['CL-8930009', D.MYPC_FANS.part, 6, 'usb2', 'sata', 'tape', false]);
  N.src.forEach(k => assert.match(D.MYPC_SOURCES[k].url, /^https:\/\/www\.corsair\.com\//));
  const h = D.mypcHeaders();
  // USB 2.0 interno: el LNC en JUSB3 y JUSB4 libre; JUSB1 y JUSB2 son los del frontal de la caja
  assert.deepEqual(plain(h.usb.map(u => [u.id, u.kind, u.what])), [['JUSB1', 'usbC', 'caseUsbC'], ['JUSB2', 'usb5g', 'caseUsb3'], ['JUSB3', 'usb2', 'lnc'], ['JUSB4', 'usb2', null]]);
  assert.deepEqual(plain(h.lnc), { usb: 'JUSB3', usbOk: true, fans: 3, max: 6, free: 3 });
  // El LNC no controla la velocidad: cada SP120 en un SYS_FAN propio, sin pasarse de su corriente, en PWM
  const sp = h.fan.filter(f => f.devices.includes('sp120'));
  assert.deepEqual(plain(sp.map(f => f.id)), ['SYS_FAN1', 'SYS_FAN2', 'SYS_FAN4']);
  assert.ok(sp.every(f => f.devices.length === 1 && f.load <= f.max && f.setPwm && f.status === 'ok'));
  assert.ok(h.fan.every(f => f.load <= f.max), 'ningún cabezal pasa de su corriente');
  assert.deepEqual(plain(h.free), { fan: ['SYS_FAN3'], usb2: ['JUSB4'], rgb: ['JRGB1', 'JARGB_V2_1'] });
  const lnc = D.mypcChecks(cat).find(c => c.id === 'lnc');
  assert.deepEqual([lnc.status, lnc.usb, lnc.fans, lnc.max, plain(lnc.freeUsb)], ['ok', 'JUSB3', 3, 6, ['JUSB4']]);
});
