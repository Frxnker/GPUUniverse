// Coherencia de la base de datos de placas base (js/data-mb.js) y de su comprobación de compatibilidad
// con el catálogo de CPU (js/data-cpu.js): campos obligatorios, sin duplicados, fuentes conocidas, zócalos
// que existen en CPU_PLATFORMS y combinaciones procesador ↔ placa conocidas.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData, LANGS } = require('./helpers/env');

const mb = loadData('data-mb.js');
const cpu = loadData('data-cpu.js');
const CHIPSETS = Array.from(mb.MB_CHIPSETS);
const CPUS = [
  ...Array.from(cpu.DESKTOP_CPUS).map(c => ({ ...c, segment: 'desktop' })),
  ...Array.from(cpu.WORKSTATION_CPUS).map(c => ({ ...c, segment: 'workstation' })),
  ...Array.from(cpu.SERVER_CPUS).map(c => ({ ...c, segment: 'server' }))
];
const findCpu = name => CPUS.find(c => c.name === name);
const findMb = name => CHIPSETS.find(c => c.name === name);
const has = v => v !== null && v !== undefined;
const STATUSES = ['yes', 'bios', 'beta', 'no'];
// Lo que necesitan la ficha, las herramientas y «Monta tu PC»: la clave tiene que estar (un dato sin
// verificar va a null) y estas, además, con valor
const REQUIRED = ['brand', 'name', 'socket', 'segment', 'year', 'launch', 'support', 'gpu', 'm2', 'usable', 'lanes', 'link', 'usb', 'sata', 'dimms', 'ocCpu', 'ocMem', 'tdp', 'notes', 'boards', 'src'];
const NOT_NULL = ['brand', 'name', 'socket', 'segment', 'year', 'support', 'lanes', 'usb', 'notes', 'boards', 'src'];

test('placas: metadatos con fecha de revisión y fuentes con nombre y URL https', () => {
  assert.match(mb.MB_DATA_META.reviewed, /^\d{4}-\d{2}-\d{2}$/);
  const bad = Object.entries(mb.MB_SOURCES).filter(([, s]) => !s.name || !/^https:\/\//.test(s.url)).map(([k]) => k);
  assert.deepEqual(bad, []);
  assert.ok(CHIPSETS.length >= 25, 'catálogo con los chipsets de AM5, AM4, LGA 1851, LGA 1700 y workstation');
});

test('placas: campos obligatorios presentes y los imprescindibles, con valor', () => {
  const missing = CHIPSETS.map((c, i) => {
    const absent = REQUIRED.filter(f => c[f] === undefined || (NOT_NULL.includes(f) && !has(c[f])));
    return absent.length ? `[${i}] ${c.name || '?'}: ${absent.join(', ')}` : null;
  }).filter(Boolean);
  assert.deepEqual(missing, []);
});

test('placas: sin chipsets ni placas de ejemplo duplicados', () => {
  const key = s => s.toLowerCase().replace(/[\s-]+/g, '');
  const dup = list => list.filter((n, i) => list.findIndex(m => key(m) === key(n)) !== i);
  assert.deepEqual(dup(CHIPSETS.map(c => c.name)), []);
  assert.deepEqual(dup(CHIPSETS.flatMap(c => Array.from(c.boards, b => b.name))), []);
  assert.deepEqual(dup(CHIPSETS.flatMap(c => Array.from(c.boards, b => b.url))), []);
});

test('placas: cada dato cita fuentes conocidas (también la cronología y el Salón de la Fama)', () => {
  const unknown = list => list.flatMap(item => {
    const src = Array.from(item.src || []);
    return !src.length ? [`${item.name || item.title}: sin fuentes`] : src.filter(s => !mb.MB_SOURCES[s]).map(s => `${item.name || item.title}: ${s}`);
  });
  assert.deepEqual(unknown(CHIPSETS), []);
  assert.deepEqual(unknown(Array.from(mb.MB_TIMELINE)), []);
  assert.deepEqual(unknown(Array.from(mb.MB_HALL_OF_FAME)), []);
  assert.deepEqual(unknown(Array.from(mb.MB_FORMATS)), []);
});

test('placas: zócalo de CPU_PLATFORMS (js/data-cpu.js), de la misma marca y del mismo segmento', () => {
  const bad = CHIPSETS.map(c => {
    const platform = cpu.CPU_PLATFORMS[c.socket];
    if (!platform) return `${c.name}: zócalo desconocido ${c.socket}`;
    if (platform.brand !== c.brand) return `${c.name}: ${c.socket} es de ${platform.brand}`;
    if (!['desktop', 'workstation'].includes(c.segment)) return `${c.name}: segmento ${c.segment}`;
    if (platform.segment !== c.segment) return `${c.name}: ${c.socket} es de ${platform.segment}`;
    return null;
  }).filter(Boolean);
  assert.deepEqual(bad, []);
});

test('placas: series de procesadores conocidas, enlazadas con arquitecturas del catálogo de CPU', () => {
  const arches = new Set(CPUS.map(c => c.arch));
  const series = mb.MB_SERIES;
  const bad = [];
  Object.entries(series).forEach(([id, s]) => Array.from(s.arch).forEach(a => { if (!arches.has(a)) bad.push(`${id}: arquitectura ${a} no está en el catálogo`); }));
  CHIPSETS.forEach(c => Array.from(c.support).forEach(([id, status]) => {
    if (!series[id]) bad.push(`${c.name}: serie desconocida ${id}`);
    if (!STATUSES.includes(status)) bad.push(`${c.name}: estado ${status}`);
  }));
  assert.deepEqual(bad, []);
  // Cada chipset admite al menos un procesador del catálogo
  const empty = CHIPSETS.filter(c => !CPUS.some(p => ['yes', 'bios', 'beta'].includes(mb.mbSupportStatus(p, c)))).map(c => c.name);
  assert.deepEqual(empty, []);
});

test('placas: los procesadores de escritorio y workstation de zócalos con chipsets tienen alguno que los admita', () => {
  const sockets = new Set(CHIPSETS.map(c => c.socket));
  const orphans = CPUS.filter(p => p.segment !== 'server' && sockets.has(p.socket))
    .filter(p => !CHIPSETS.some(c => ['yes', 'bios', 'beta'].includes(mb.mbSupportStatus(p, c))))
    .map(p => p.name);
  assert.deepEqual(orphans, []);
});

test('placas: fechas, líneas PCIe, USB, SATA y overclocking con valores válidos', () => {
  const int = v => Number.isInteger(v) && v >= 0;
  const bad = CHIPSETS.map(c => {
    const issues = [];
    if (!(c.year >= 2017 && c.year <= 2026)) issues.push(`año ${c.year}`);
    if (has(c.launch)) {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(c.launch)) issues.push(`lanzamiento ${c.launch}`);
      else if (Number(c.launch.slice(0, 4)) !== c.year) issues.push('año ≠ lanzamiento');
    } else if (![1, 2, 3, 4].includes(c.quarter)) issues.push('sin mes ni trimestre');
    if (!Array.from(c.lanes).length || Array.from(c.lanes).some(l => ![2, 3, 4, 5].includes(l.gen) || !(l.n > 0))) issues.push('líneas del chipset');
    ['g20', 'g10', 'g5', 'u2'].forEach(k => { if (has(c.usb[k]) && !int(c.usb[k])) issues.push(`usb.${k}`); });
    if (has(c.usb.usb4) && !['std', 'opt'].includes(c.usb.usb4)) issues.push('usb4');
    if (has(c.sata) && !(int(c.sata) && c.sata > 0)) issues.push('SATA');
    if (has(c.dimms) && !(int(c.dimms) && c.dimms > 0)) issues.push('ranuras');
    ['ocCpu', 'ocMem'].forEach(k => { if (has(c[k]) && typeof c[k] !== 'boolean') issues.push(k); });
    if (has(c.tdp) && !(c.tdp > 0 && c.tdp < 30)) issues.push('TDP');
    // Escritorio: líneas del procesador para la gráfica y el M.2 (o false si no hay); workstation: dependen del procesador
    if (c.segment === 'desktop') {
      if (!c.gpu || ![3, 4, 5].includes(c.gpu.gen) || !c.gpu.lanes) issues.push('gráfica');
      if (c.m2 !== false && (!c.m2 || ![3, 4, 5].includes(c.m2.gen))) issues.push('M.2');
    } else if (c.gpu !== null || c.m2 !== null) issues.push('workstation con gpu/m2');
    if (has(c.usable) && !(int(c.usable) && c.usable >= lanesSum(c))) issues.push('líneas utilizables');
    return issues.length ? `${c.name}: ${issues.join(', ')}` : null;
  }).filter(Boolean);
  assert.deepEqual(bad, []);
});
const lanesSum = c => Array.from(c.lanes).reduce((n, l) => n + l.n, 0);

test('placas de ejemplo: ficha del fabricante (https), formato conocido y memoria de su plataforma', () => {
  const forms = Object.keys(mb.MB_FORM_NAMES);
  const bad = CHIPSETS.flatMap(c => Array.from(c.boards).map(b => {
    const issues = [];
    // ASUS y, la placa de «Mi PC» (Fase M), el manual de MSI
    if (!/^https:\/\/(rog\.asus\.com|www\.asus\.com|download-2\.msi\.com)\//.test(b.url)) issues.push(`URL ${b.url}`);
    if (!forms.includes(b.form)) issues.push(`formato ${b.form}`);
    if (!(Array.isArray(Array.from(b.size)) && b.size.length === 2 && b.size.every(v => v >= 150 && v <= 340))) issues.push('medidas');
    if (!(Number.isInteger(b.dimms) && b.dimms >= 2 && b.dimms <= 16)) issues.push('ranuras');
    if (has(b.mem) && !cpu.CPU_PLATFORMS[c.socket].memory.includes(b.mem)) issues.push(`memoria ${b.mem} en ${c.socket}`);
    if (has(b.m2) && !(Number.isInteger(b.m2) && b.m2 > 0)) issues.push('M.2');
    // Las Mini-ITX de ejemplo miden 170 × 170 mm y tienen como mucho 2 ranuras
    if (b.form === 'itx' && (b.size[0] !== 170 || b.dimms > 2)) issues.push('Mini-ITX');
    return issues.length ? `${c.name} / ${b.name}: ${issues.join(', ')}` : null;
  })).filter(Boolean);
  assert.deepEqual(bad, []);
});

test('placas: formatos, cronología y Salón de la Fama, con textos en los 6 idiomas', () => {
  assert.deepEqual(Array.from(mb.MB_FORMATS, f => f.id), ['atx', 'matx', 'itx', 'eatx']);
  const years = Array.from(mb.MB_TIMELINE, t => Number(t.year));
  assert.deepEqual(years, [...years].sort((a, b) => a - b));
  const missing = [];
  mb.MB_TIMELINE.forEach(t => LANGS.filter(l => !(t.desc && t.desc[l])).forEach(l => missing.push(`${t.year}: desc.${l}`)));
  mb.MB_HALL_OF_FAME.forEach(h => {
    if (!/^\d{4}$/.test(h.year)) missing.push(`${h.name}: año`);
    ['desc', 'impact'].forEach(f => LANGS.filter(l => !(h[f] && h[f][l])).forEach(l => missing.push(`${h.name}: ${f}.${l}`)));
  });
  assert.deepEqual(missing, []);
});

// ---------- Compatibilidad procesador ↔ placa ----------
const check = (cpuName, chipset, options) => {
  const p = findCpu(cpuName);
  const c = findMb(chipset);
  assert.ok(p && c, `${cpuName} / ${chipset}`);
  const result = mb.mbCheckCompat(p, c, cpu.CPU_PLATFORMS, options);
  return { status: result.status, failed: Array.from(result.checks).filter(x => x.status === 'fail').map(x => x.id) };
};

test('compatibilidad: zócalo, chipset y BIOS según las tablas de AMD e Intel', () => {
  const cases = [
    // AM5: los 800 admiten Ryzen 7000, 8000 y 9000; en los 600, los 8000 y 9000 pueden pedir BIOS nueva
    ['Ryzen 7 9800X3D', 'X870E', 'ok'], ['Ryzen 7 9800X3D', 'B650', 'warn'], ['Ryzen 5 8600G', 'A620', 'warn'],
    ['Ryzen 5 7600', 'A620', 'ok'], ['Ryzen 7 8700G', 'B850', 'ok'],
    // AM4 (tabla oficial de AMD): el B550 no admite Ryzen 1000; el X470 sí; la serie 300 necesita BIOS beta para los 5000
    ['Ryzen 5 1600', 'B550', 'fail'], ['Ryzen 5 1600', 'X470', 'ok'], ['Ryzen 5 5600X', 'B350', 'warn'],
    ['Ryzen 5 3600', 'A320', 'fail'], ['Ryzen 7 5800X3D', 'B450', 'ok'],
    // LGA 1700: la serie 600 puede pedir BIOS para Raptor Lake; la 700, no
    ['Core i9-14900K', 'Z690', 'warn'], ['Core i9-14900K', 'Z790', 'ok'], ['Core i5-12600K', 'H610', 'ok'],
    // LGA 1851
    ['Core Ultra 9 285K', 'Z890', 'ok'], ['Core Ultra 5 245K', 'H810', 'ok'],
    // Workstation: WRX90 solo los PRO; W790, los Xeon W y no los de servidor
    ['Threadripper PRO 9995WX', 'WRX90', 'ok'], ['Threadripper 7980X', 'WRX90', 'fail'], ['Threadripper 7980X', 'TRX50', 'ok'],
    ['Threadripper PRO 7995WX', 'TRX50', 'ok'], ['Xeon w9-3495X', 'W790', 'ok'], ['Xeon Platinum 8490H', 'W790', 'fail'],
    ['Threadripper 3990X', 'TRX40', 'ok'],
    // Zócalo distinto
    ['Ryzen 7 9800X3D', 'Z790', 'fail'], ['Core i9-14900K', 'X870E', 'fail'], ['Ryzen 9 5950X', 'B650', 'fail']
  ];
  const wrong = cases.map(([p, c, expected]) => [p, c, expected, check(p, c).status]).filter(([, , e, s]) => e !== s)
    .map(([p, c, e, s]) => `${p} + ${c}: ${s} (esperado ${e})`);
  assert.deepEqual(wrong, []);
  assert.deepEqual(check('Ryzen 7 9800X3D', 'Z790').failed, ['socket']);
  assert.deepEqual(check('Ryzen 5 1600', 'B550').failed, ['chipset']);
});

test('compatibilidad: memoria de la placa (LGA 1700, DDR4 o DDR5) y aviso de overclocking', () => {
  // Los Raptor Lake K admiten DDR4-3200 (ficha de Intel): una Z790 DDR4 les vale
  assert.equal(check('Core i9-14900K', 'Z790', { memory: 'DDR4' }).status, 'ok');
  assert.equal(check('Core i5-13600K', 'B760', { memory: 'DDR4' }).status, 'ok');
  assert.equal(check('Core i5-14400', 'B760', { memory: 'DDR5' }).status, 'ok');
  // Un procesador que solo admitiera DDR5 no sirve en una placa DDR4
  const ddr5Only = { name: 'Prueba DDR5', arch: 'Raptor Lake', socket: 'LGA 1700', segment: 'desktop', mem: ['DDR5-5600'] };
  const result = mb.mbCheckCompat(ddr5Only, findMb('B760'), cpu.CPU_PLATFORMS, { memory: 'DDR4' });
  assert.equal(result.status, 'fail');
  assert.equal(Array.from(result.checks).find(x => x.id === 'memory').status, 'fail');
  // Con la memoria sin elegir se prueba con las dos de la plataforma
  assert.equal(mb.mbCheckCompat(ddr5Only, findMb('B760'), cpu.CPU_PLATFORMS).status, 'ok');
  // El A620 no permite subir la frecuencia del procesador: es un aviso, no impide montarlo
  const a620 = mb.mbCheckCompat(findCpu('Ryzen 5 7600'), findMb('A620'), cpu.CPU_PLATFORMS);
  assert.equal(a620.status, 'ok');
  assert.equal(Array.from(a620.checks).find(x => x.id === 'oc').status, 'info');
});

test('la CPU: los Core 13.ª y 14.ª gen K admiten también DDR4-3200, con su fuente', () => {
  ['Core i9-14900K', 'Core i7-14700K', 'Core i5-14600K', 'Core i9-13900K', 'Core i7-13700K', 'Core i5-13600K'].forEach(name => {
    assert.deepEqual(Array.from(findCpu(name).mem), ['DDR5-5600', 'DDR4-3200'], name);
  });
  ['Core i9-14900K', 'Core i7-14700K', 'Core i5-14600K'].forEach(name => {
    assert.ok(Array.from(findCpu(name).src).some(s => /^ark/.test(s) && /^https:\/\/www\.intel\.com\//.test(cpu.CPU_SOURCES[s].url)), name);
  });
});
