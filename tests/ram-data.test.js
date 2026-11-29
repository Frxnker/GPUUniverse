// Coherencia de la base de datos de memoria RAM (js/data-ram.js) y de sus cálculos y comprobaciones con
// el catálogo de CPU (js/data-cpu.js): campos obligatorios, sin duplicados, fuentes conocidas y fichas del
// fabricante, valores posibles por generación, velocidades oficiales que coinciden con las de las CPU y
// combinaciones procesador ↔ kit conocidas.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData, LANGS } = require('./helpers/env');

const ram = loadData('data-ram.js');
const cpu = loadData('data-cpu.js');
const KITS = Array.from(ram.RAM_KITS);
const CPUS = Array.from(cpu.DESKTOP_CPUS).map(c => ({ ...c, segment: 'desktop' }));
const findKit = part => KITS.find(k => k.part === part);
const findCpu = name => CPUS.find(c => c.name === name);
const has = v => v !== null && v !== undefined;
const REQUIRED = ['brand', 'series', 'name', 'part', 'type', 'form', 'modules', 'moduleGb', 'speed', 'cl', 'timings', 'voltage', 'xmp', 'expo', 'spd', 'rgb', 'url', 'src'];
const NOT_NULL = ['brand', 'series', 'name', 'part', 'type', 'form', 'modules', 'moduleGb', 'speed', 'cl', 'voltage', 'expo', 'rgb', 'url', 'src'];
// Web de la ficha técnica de cada marca
const SITES = { corsair: /^https:\/\/www\.corsair\.com\//, gskill: /^https:\/\/www\.gskill\.com\//, crucial: /^https:\/\/www\.crucial\.com\// };
// Tensión con su perfil: de la nominal de JEDEC a lo que publican los kits de overclocking
const VOLTAGE = { DDR3: [1.35, 1.65], DDR4: [1.2, 1.45], DDR5: [1.1, 1.45] };
const check = (kit, cpuName, options) => ram.ramCheckCompat(findKit(kit), findCpu(cpuName), cpu.CPU_PLATFORMS, options);

test('RAM: metadatos con fecha de revisión, fuentes con nombre y URL https y un catálogo con varias marcas', () => {
  assert.match(ram.RAM_DATA_META.reviewed, /^\d{4}-\d{2}-\d{2}$/);
  const bad = Object.entries(ram.RAM_SOURCES).filter(([, s]) => !s.name || !/^https:\/\//.test(s.url)).map(([k]) => k);
  assert.deepEqual(bad, []);
  assert.ok(KITS.length >= 30, 'kits de DDR5, DDR4 y DDR3');
  assert.deepEqual([...new Set(KITS.map(k => k.brand))].sort(), ['corsair', 'crucial', 'gskill']);
  assert.deepEqual([...new Set(KITS.map(k => k.type))].sort(), ['DDR3', 'DDR4', 'DDR5']);
  assert.deepEqual([...new Set(KITS.map(k => k.form))].sort(), ['cudimm', 'dimm', 'sodimm']);
});

test('RAM: campos obligatorios presentes y los imprescindibles, con valor', () => {
  const missing = KITS.map((k, i) => {
    const absent = REQUIRED.filter(f => k[f] === undefined || (NOT_NULL.includes(f) && !has(k[f])));
    return absent.length ? `[${i}] ${k.part || '?'}: ${absent.join(', ')}` : null;
  }).filter(Boolean);
  assert.deepEqual(missing, []);
});

test('RAM: sin kits, nombres ni fichas duplicados', () => {
  const dup = list => list.filter((n, i) => list.indexOf(n) !== i);
  assert.deepEqual(dup(KITS.map(k => k.part)), []);
  assert.deepEqual(dup(KITS.map(k => k.name)), [], 'el buscador usa el nombre como título: tiene que ser único');
  assert.deepEqual(dup(KITS.map(k => k.url)), []);
});

test('RAM: cada kit enlaza a la ficha de su fabricante y cita fuentes conocidas (también la cronología y el Salón de la Fama)', () => {
  const bad = KITS.filter(k => !SITES[k.brand] || !SITES[k.brand].test(k.url) || !Array.from(k.src).includes(k.brand)).map(k => k.part);
  assert.deepEqual(bad, []);
  const unknown = list => list.flatMap(item => {
    const src = Array.from(item.src || []);
    return !src.length ? [`${item.part || item.name || item.title || item.id}: sin fuentes`] : src.filter(s => !ram.RAM_SOURCES[s]).map(s => `${item.part || item.name || item.title || item.id}: ${s}`);
  });
  assert.deepEqual(unknown(KITS), []);
  assert.deepEqual(unknown(Array.from(ram.RAM_TYPES)), []);
  assert.deepEqual(unknown(Array.from(ram.RAM_FORMATS)), []);
  assert.deepEqual(unknown(Array.from(ram.RAM_TIMELINE)), []);
  assert.deepEqual(unknown(Array.from(ram.RAM_HALL_OF_FAME)), []);
  assert.deepEqual(unknown(Array.from(ram.RAM_USES).flatMap(u => Array.from(u.apps))), []);
  assert.deepEqual(unknown(Object.entries(ram.RAM_CPU_SPEEDS).map(([name, v]) => ({ name, src: v.src }))), []);
  assert.deepEqual(unknown(Object.entries(ram.RAM_ARCH_SPEEDS).map(([name, v]) => ({ name, src: v.src }))), []);
});

test('RAM: valores posibles según la generación (velocidad, tensión, capacidad, perfiles y arranque JEDEC)', () => {
  const types = Object.fromEntries(Array.from(ram.RAM_TYPES).map(t => [t.name, t]));
  const bad = [];
  KITS.forEach(k => {
    const t = types[k.type];
    if (!t) { bad.push(`${k.part}: tipo ${k.type}`); return; }
    // La velocidad anunciada nunca es menor que la mínima estándar (puede pasar de la máxima: overclocking)
    if (k.speed < t.mts[0]) bad.push(`${k.part}: ${k.speed} MT/s por debajo del estándar`);
    const [vmin, vmax] = VOLTAGE[k.type];
    if (k.voltage < vmin || k.voltage > vmax) bad.push(`${k.part}: ${k.voltage} V`);
    if (k.timings !== null && Number(k.timings.split('-')[0]) !== k.cl) bad.push(`${k.part}: los tiempos no empiezan por el CL`);
    if (!(k.modules >= 1 && k.moduleGb >= 4)) bad.push(`${k.part}: módulos`);
    if (k.xmp !== null && k.xmp !== true && !/^\d\.\d$/.test(k.xmp)) bad.push(`${k.part}: XMP ${k.xmp}`);
    if (k.expo && k.type !== 'DDR5') bad.push(`${k.part}: EXPO solo existe en DDR5`);
    if (k.form === 'cudimm' && k.type !== 'DDR5') bad.push(`${k.part}: CUDIMM solo existe en DDR5`);
    if (k.spd) {
      if (k.spd.speed > k.speed) bad.push(`${k.part}: arranca más rápido que su velocidad anunciada`);
      if (k.spd.voltage !== t.voltage[0]) bad.push(`${k.part}: arranque a ${k.spd.voltage} V y no a la tensión de JEDEC`);
    }
    // Sin perfiles, el kit tiene que ir a su velocidad de serie
    if (!k.xmp && !k.expo && (!k.spd || k.spd.speed !== k.speed)) bad.push(`${k.part}: sin perfiles y por encima de su arranque`);
  });
  assert.deepEqual(bad, []);
  // La latencia real se calcula: CL × 2000 / MT/s
  assert.equal(ram.ramLatencyNs(30, 6000), 10);
  assert.equal(ram.ramLatencyNs(16, 3200), 10);
  assert.equal(ram.ramBandwidth(6000, 2), 96);
  assert.equal(ram.ramLatencyNs(0, 6000), null);
});

test('RAM: estándares de JEDEC por generación y latencias estándar coherentes con los kits citados', () => {
  const ddr5 = Array.from(ram.RAM_TYPES).find(t => t.id === 'ddr5');
  // En DDR5, la latencia estándar es el arranque por defecto que publica el fabricante del kit citado
  Array.from(ddr5.jedec).forEach(j => {
    const kit = findKit(j.kit);
    assert.ok(kit, `kit ${j.kit}`);
    assert.deepEqual([kit.spd.speed, kit.spd.cl], [j.speed, j.cl], j.kit);
  });
  const years = Array.from(ram.RAM_TYPES).map(t => t.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b), 'de la más antigua a la más nueva');
  // Contactos del DIMM de sobremesa: 288 en DDR4 y DDR5 (cambia la muesca)
  assert.deepEqual(Array.from(ram.RAM_TYPES).filter(t => ['ddr4', 'ddr5'].includes(t.id)).map(t => t.pins.dimm), [288, 288]);
});

test('RAM: velocidades oficiales por procesador, coherentes con el catálogo de CPU', () => {
  const bad = [];
  Object.entries(ram.RAM_CPU_SPEEDS).forEach(([name, v]) => {
    const c = findCpu(name);
    if (!c) { bad.push(`${name}: no está en el catálogo de CPU`); return; }
    // Con 2 módulos, la de la ficha de AMD es la misma que la de js/data-cpu.js
    const base = Number(c.mem[0].split('-')[1]);
    if (v.two !== base) bad.push(`${name}: ${v.two} y en data-cpu ${base}`);
    if (v.four && !(v.four[0] < v.two && v.four[1] <= v.four[0])) bad.push(`${name}: con 4 módulos no baja`);
  });
  Object.keys(ram.RAM_ARCH_SPEEDS).forEach(arch => { if (!CPUS.some(c => c.arch === arch)) bad.push(`arquitectura ${arch} sin CPU`); });
  assert.deepEqual(bad, []);
  const official = (name, opts) => ram.ramOfficialSpeed(findCpu(name), opts).speed;
  assert.equal(official('Ryzen 7 9800X3D', { modules: 2 }), 5600);
  assert.equal(official('Ryzen 7 9800X3D', { modules: 4 }), 3600);
  assert.equal(official('Ryzen 7 5800X3D', { modules: 4, ranks: 2 }), 2667);
  assert.equal(official('Ryzen 9 5950X', { modules: 4 }), null, 'su ficha no da la velocidad con 4 módulos');
  assert.equal(official('Core Ultra 9 285K', { modules: 2 }), 5600);
  assert.equal(official('Core Ultra 9 285K', { modules: 2, form: 'cudimm' }), 6400);
  assert.equal(official('Core Ultra 9 285K', { modules: 4, ranks: 2 }), 4400);
  assert.equal(official('Core i9-14900K', { type: 'DDR4' }), 3200);
  assert.equal(official('Core i9-14900K', { type: 'DDR5', modules: 4 }), null);
});

test('RAM: compatibilidad con el procesador (tipo, formato, velocidad, perfil, ranuras y capacidad)', () => {
  const statusOf = (r, id) => (r.checks.find(c => c.id === id) || {}).status;
  // DDR4 en AM5: no encaja
  assert.equal(check('CMK32GX4M2E3200C16', 'Ryzen 7 9800X3D').status, 'fail');
  // LGA 1700 admite DDR4 y DDR5, pero no si la placa es de la otra
  assert.equal(check('CMK32GX4M2E3200C16', 'Core i5-14400').status, 'ok');
  assert.equal(check('CMK32GX4M2E3200C16', 'Core i5-14400', { boardMemory: 'DDR5' }).status, 'fail');
  // SO-DIMM en una placa de sobremesa: no
  assert.equal(statusOf(check('CT2K16G56C46S5', 'Core i5-14400'), 'form'), 'fail');
  // CUDIMM: oficial en Arrow Lake; en AMD, aviso (modo bypass)
  assert.equal(check('CMKC48GX5M2X8200C40', 'Core Ultra 9 285K').status, 'ok');
  assert.equal(check('CMKC48GX5M2X8200C40', 'Ryzen 7 9800X3D').status, 'warn');
  // Por encima de la velocidad oficial es overclocking (información); sin overclocking de memoria, aviso
  const oc = check('F5-6000J3038F16GX2-TZ5NR', 'Ryzen 7 9800X3D');
  assert.deepEqual([oc.status, statusOf(oc, 'speed'), statusOf(oc, 'profile')], ['ok', 'info', 'ok']);
  assert.equal(statusOf(check('F5-6000J3038F16GX2-TZ5NR', 'Ryzen 7 9800X3D', { ocMem: false }), 'speed'), 'warn');
  assert.equal(statusOf(check('CT2K16G56C46U5', 'Ryzen 7 9800X3D'), 'speed'), 'ok', 'DDR5-5600 JEDEC, dentro de la oficial');
  // Solo XMP en AMD: información (las placas lo leen como DOCP, A-XMP o EOCP)
  assert.equal(statusOf(check('CMK32GX5M2B6000C30', 'Ryzen 7 9800X3D'), 'profile'), 'info');
  // Ranuras y memoria máxima
  assert.equal(check('CMK64GX5M2B6000C30', 'Ryzen 7 9800X3D', { modules: 4, slots: 2 }).status, 'fail');
  assert.equal(statusOf(check('CMK64GX5M2B6000C30', 'Ryzen 7 7800X3D', { modules: 4 }), 'capacity'), 'ok', '128 GB, el máximo');
  // DDR3 con un Core de 2.ª generación
  assert.equal(check('F3-1600C11D-16GIS', 'Core i7-2600K').status, 'ok');
});

test('RAM: capacidad recomendada por los requisitos oficiales de cada uso', () => {
  const need = (uses, type) => ram.ramNeed(uses, type);
  assert.deepEqual([need(['gaming']).rec, need(['gaming']).kit, need(['gaming']).by[0]], [32, 32, 'Microsoft Flight Simulator 2024']);
  assert.deepEqual([need(['basic']).min, need(['basic']).rec, need(['basic'], 'DDR5').kit], [4, null, 16]);
  assert.equal(need(['dev', 'ai']).rec, 16);
  assert.equal(need(['create'], 'DDR4').kit, 32);
  assert.equal(need([]), null);
});

test('RAM: formatos, cronología y Salón de la Fama, con los textos en los 6 idiomas', () => {
  assert.deepEqual(Array.from(ram.RAM_FORMATS).map(f => f.id), ['dimm', 'sodimm', 'cudimm', 'camm2']);
  const missing = [];
  [...Array.from(ram.RAM_TIMELINE), ...Array.from(ram.RAM_HALL_OF_FAME)].forEach(item => {
    for (const field of ['desc', 'impact']) {
      if (!item[field]) continue;
      LANGS.forEach(lang => { if (!item[field][lang] || !item[field][lang].trim()) missing.push(`${item.title || item.name}.${field}.${lang}`); });
    }
  });
  assert.deepEqual(missing, []);
  const years = Array.from(ram.RAM_TIMELINE).map(t => Number(t.year));
  assert.deepEqual(years, [...years].sort((a, b) => a - b), 'cronología en orden');
});
