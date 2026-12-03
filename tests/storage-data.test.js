// Coherencia de la base de datos de almacenamiento (js/data-storage.js) y de sus cálculos y comprobaciones
// con los chipsets de js/data-mb.js: campos obligatorios, sin duplicados, fuentes conocidas y fichas del
// fabricante, valores posibles según la interfaz y combinaciones unidad ↔ chipset conocidas.
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadData, LANGS } = require('./helpers/env');

const st = loadData('data-storage.js');
const mb = loadData('data-mb.js');
const DRIVES = Array.from(st.STORAGE_DRIVES);
const variantsOf = d => Array.from(d.variants);
const CHIPSETS = Array.from(mb.MB_CHIPSETS);
const find = id => DRIVES.find(d => d.id === id);
const chipset = name => CHIPSETS.find(c => c.name === name);
const has = v => v !== null && v !== undefined;
const NOT_NULL = ['id', 'brand', 'name', 'kind', 'form', 'url', 'src', 'variants'];
// Web de la ficha técnica de cada marca (WD publica los SSD en SanDisk)
const SITES = {
  samsung: /^https:\/\/download\.semiconductor\.samsung\.com\//,
  wd: /^https:\/\/(documents\.westerndigital|documents\.sandisk|www\.sandisk)\.com\//,
  seagate: /^https:\/\/(www\.)?seagate\.com\//,
  toshiba: /^https:\/\/(www\.toshiba-storage|toshiba\.semicon-storage)\.com\//,
  corsair: /^https:\/\/www\.corsair\.com\//,
  transcend: /^https:\/\/([a-z]+\.)?transcend-info\.com\//,
  kioxia: /^https:\/\/europe\.kioxia\.com\//
};
const statusOf = (r, id) => (r.checks.find(c => c.id === id) || {}).status;
const check = (id, name) => st.storageCheckCompat(find(id), chipset(name));

test('almacenamiento: metadatos con fecha de revisión, fuentes con nombre y URL https y un catálogo variado', () => {
  assert.match(st.STORAGE_DATA_META.reviewed, /^\d{4}-\d{2}-\d{2}$/);
  const bad = Object.entries(st.STORAGE_SOURCES).filter(([, s]) => !s.name || !/^https:\/\//.test(s.url)).map(([k]) => k);
  assert.deepEqual(bad, []);
  const kinds = kind => DRIVES.filter(d => d.kind === kind);
  assert.ok(kinds('nvme').length >= 20, 'SSD NVMe');
  assert.ok(kinds('sata').length >= 8, 'SSD SATA');
  assert.ok(kinds('hdd').length >= 12, 'discos duros');
  assert.deepEqual([...new Set(DRIVES.map(d => d.brand))].sort(), ['corsair', 'kioxia', 'samsung', 'seagate', 'toshiba', 'transcend', 'wd']);
  assert.deepEqual([...new Set(kinds('nvme').map(d => d.pcie))].sort(), [3, 4, 5]);
  assert.deepEqual([...new Set(DRIVES.map(d => d.form))].sort(), ['2230', '2242', '2280', '25', '35']);
});

test('almacenamiento: campos obligatorios presentes y los imprescindibles, con valor', () => {
  const missing = DRIVES.map(d => {
    const required = [...NOT_NULL, 'years', ...(d.kind === 'hdd' ? ['line', 'load'] : ['nand', 'dram']), ...(d.kind === 'nvme' ? ['pcie', 'lanes', 'nvme'] : [])];
    const fields = d.kind === 'hdd' ? ['gb', 'part', 'rate', 'cache', 'rpm', 'rec'] : ['gb', 'read', 'write', 'iopsR', 'iopsW', 'tbw', 'cache', 'part'];
    const absent = [
      ...required.filter(f => d[f] === undefined || (NOT_NULL.includes(f) && !has(d[f]))),
      ...variantsOf(d).flatMap(v => fields.filter(f => v[f] === undefined).map(f => `${v.gb}.${f}`))
    ];
    return absent.length ? `${d.id || '?'}: ${absent.join(', ')}` : null;
  }).filter(Boolean);
  assert.deepEqual(missing, []);
});

test('almacenamiento: sin modelos, nombres ni referencias duplicados y con las capacidades en orden', () => {
  const dup = list => list.filter((n, i) => list.indexOf(n) !== i);
  assert.deepEqual(dup(DRIVES.map(d => d.id)), []);
  assert.deepEqual(dup(DRIVES.map(d => d.name)), [], 'el buscador usa el nombre como título: tiene que ser único');
  assert.deepEqual(dup(DRIVES.flatMap(variantsOf).map(v => v.part).filter(Boolean)), []);
  const bad = DRIVES.filter(d => !/^[a-z0-9-]+$/.test(d.id) || !d.id.startsWith(`${d.brand}-`)).map(d => d.id);
  assert.deepEqual(bad, []);
  const order = DRIVES.filter(d => variantsOf(d).some((v, i, list) => i && v.gb <= list[i - 1].gb)).map(d => d.id);
  assert.deepEqual(order, []);
});

test('almacenamiento: cada modelo enlaza a la ficha de su fabricante y cita fuentes conocidas (también la cronología y el Salón de la Fama)', () => {
  const bad = DRIVES.filter(d => !SITES[d.brand] || !SITES[d.brand].test(d.url)).map(d => `${d.id}: ${d.url}`);
  assert.deepEqual(bad, []);
  const unknown = list => list.flatMap(item => {
    const src = Array.from(item.src || []);
    const label = item.id || item.name || item.title;
    return !src.length ? [`${label}: sin fuentes`] : src.filter(s => !st.STORAGE_SOURCES[s]).map(s => `${label}: ${s}`);
  });
  [DRIVES, Array.from(st.STORAGE_IFACES), Array.from(st.STORAGE_FORMATS), Array.from(st.STORAGE_TIMELINE), Array.from(st.STORAGE_HALL_OF_FAME),
    Array.from(st.STORAGE_USES).flatMap(u => Array.from(u.apps))].forEach(list => assert.deepEqual(unknown(list), []));
});

test('almacenamiento: valores posibles según la interfaz, el formato y el tipo', () => {
  const formats = Object.fromEntries(Array.from(st.STORAGE_FORMATS).map(f => [f.id, Array.from(f.kinds)]));
  const bad = [];
  DRIVES.forEach(d => {
    const err = m => bad.push(`${d.id}: ${m}`);
    if (!formats[d.form] || !formats[d.form].includes(d.kind)) err(`formato ${d.form} para ${d.kind}`);
    if (d.kind === 'nvme' && !([3, 4, 5].includes(d.pcie) && [2, 4].includes(d.lanes))) err('PCIe');
    if (has(d.years) && !(d.years >= 1 && d.years <= 10)) err(`garantía ${d.years}`);
    if (d.kind === 'hdd') {
      if (!['pc', 'nas', 'video', 'server'].includes(d.line)) err(`línea ${d.line}`);
    } else {
      if (has(d.nand) && !['tlc', 'qlc'].includes(d.nand)) err(`NAND ${d.nand}`);
      if (has(d.dram) && typeof d.dram !== 'boolean') err('DRAM');
    }
    // Ninguna cifra pasa de lo que da su interfaz; en un disco duro, menos que un SSD SATA
    const limit = d.kind === 'hdd' ? 320 : st.storageLinkMbs(d);
    ['read', 'write'].forEach(key => { const v = st.storageFigure(d, key); if (v && v > limit) err(`${key} ${v} > ${limit}`); });
    variantsOf(d).forEach(v => {
      if (!(v.gb >= 120 && v.gb <= 30000)) err(`capacidad ${v.gb}`);
      if (has(v.rpm) && !(v.rpm >= 4800 && v.rpm <= 7200)) err(`rpm ${v.rpm}`);
      if (has(v.rec) && !['CMR', 'SMR'].includes(v.rec)) err(`grabación ${v.rec}`);
      // TBW posibles: de 0,1 a 2 TB escritos por GB
      if (has(v.tbw) && !(v.tbw / v.gb >= 0.1 && v.tbw / v.gb <= 2)) err(`TBW ${v.tbw} en ${v.gb} GB`);
      ['iopsR', 'iopsW'].forEach(key => { if (has(v[key]) && !(v[key] >= 1 && v[key] <= 3500)) err(`${key} ${v[key]}`); });
      if (d.kind === 'sata' && ['iopsR', 'iopsW'].some(key => v[key] > 100)) err('IOPS por encima de SATA');
    });
  });
  assert.deepEqual(bad, []);
});

test('almacenamiento: cifras sueltas contrastadas con las fichas', () => {
  const pro = find('samsung-990-pro');
  assert.deepEqual([1000, 2000, 4000].map(gb => st.storageFigure(pro, 'tbw', gb)), [600, 1200, 2400]);
  assert.deepEqual([1000, 2000, 4000].map(gb => st.storageFigure(pro, 'iopsR', gb)), [1200, 1400, 1600]);
  assert.equal(st.storageFigure(find('samsung-870-evo'), 'read'), 560);
  // Las cifras «hasta» valen para el modelo, no para una capacidad concreta
  const corsair = find('corsair-mp700-pro-xt');
  assert.deepEqual([st.storageFigure(corsair, 'read'), st.storageFigure(corsair, 'read', 2000)], [14900, null]);
  // Un disco duro da una sola transferencia sostenida
  const red = find('wd-red-plus');
  assert.equal(st.storageFigure(red, 'read', 8000), st.storageFigure(red, 'write', 8000));
  assert.equal(st.storageFigure(red, 'tbw'), null);
  // La memoria NAND puede cambiar en las capacidades grandes
  DRIVES.filter(d => d.nandBig).forEach(d => {
    assert.equal(st.storageNand(d, d.nandBig.gb), d.nandBig.nand, d.id);
    assert.equal(st.storageNand(d, d.variants[0].gb), d.nand, d.id);
  });
});

test('almacenamiento: interfaces, velocidad del enlace y tiempo de copia', () => {
  assert.deepEqual([3, 4, 5].map(g => st.storagePcieMbs(g, 4)), [3938, 7877, 15754]);
  assert.equal(st.storagePcieMbs(4, 0), null);
  const years = Array.from(st.STORAGE_IFACES).map(i => i.year);
  assert.deepEqual(years, [...years].sort((a, b) => a - b), 'de la más antigua a la más nueva');
  // PCIe 4.0 ×4 y 5.0 ×2 dan lo mismo: los 990 EVO se conectan de las dos formas
  const evo = find('samsung-990-evo-plus');
  assert.deepEqual({ ...st.storageNegotiate(evo, { gen: 5, lanes: 2 }) }, { gen: 5, lanes: 2, mbs: 7877 });
  assert.equal(st.storageNegotiate(evo, { gen: 4, lanes: 2 }).mbs, 3938);
  assert.equal(st.storageNegotiate(find('samsung-9100-pro'), { gen: 3, lanes: 4 }).mbs, 3938);
  assert.equal(st.storageLinkMbs(find('samsung-870-evo')), 600);
  // Lo marca la más lenta de las dos
  assert.equal(st.storageCopySeconds(100, 1000, 500), 200);
  assert.equal(st.storageCopySeconds(0, 1000, 500), null);
  assert.equal(st.storageCopySeconds(100, 0, 500), null);
});

test('almacenamiento: qué admite cada chipset del catálogo de placas', () => {
  const support = name => st.storageBoardSupport(chipset(name));
  assert.equal(support('B450').best, 3);
  assert.equal(support('X870E').best, 5);
  assert.deepEqual([support('B650').best, support('B650').optional], [5, true], 'PCIe 5.0 opcional');
  // Con todos los chipsets sale un resultado, y las ranuras nunca van más rápido que PCIe 5.0
  const bad = [];
  CHIPSETS.forEach(c => DRIVES.forEach(d => {
    const r = st.storageCheckCompat(d, c);
    if (!['ok', 'warn', 'fail'].includes(r.status) || !r.checks.length) bad.push(`${c.name} + ${d.id}`);
    if (has(r.support.best) && !(r.support.best >= 2 && r.support.best <= 5)) bad.push(`${c.name}: PCIe ${r.support.best}`);
  }));
  assert.deepEqual(bad, []);
});

test('almacenamiento: compatibilidad de una unidad con un chipset (ranura, velocidad, formato, SATA y bahía)', () => {
  // PCIe 5.0 en un chipset con PCIe 3.0: funciona, a la velocidad de la ranura
  const slow = check('samsung-9100-pro', 'B450');
  const link = slow.checks.find(c => c.id === 'link');
  assert.deepEqual([slow.status, link.status, link.gen, link.mbs, link.limited], ['ok', 'info', 3, 3938, true]);
  assert.equal(statusOf(check('samsung-9100-pro', 'X870E'), 'link'), 'ok');
  assert.equal(statusOf(check('samsung-9100-pro', 'B650'), 'link'), 'info', 'PCIe 5.0 depende de la placa');
  // Un M.2 SATA necesita una ranura que lo admita; un 2230, su anclaje
  assert.deepEqual([check('samsung-860-evo-m2', 'B450').status, statusOf(check('samsung-860-evo-m2', 'B450'), 'm2sata')], ['warn', 'warn']);
  assert.equal(statusOf(check('wd-black-sn770m', 'B650'), 'form'), 'warn');
  // Un disco de 3,5": puerto SATA y bahía
  const hdd = check('wd-red-plus', 'B650');
  assert.deepEqual([hdd.status, statusOf(hdd, 'sata'), statusOf(hdd, 'bay')], ['ok', 'ok', 'info']);
});

test('almacenamiento: cuánto espacio hace falta', () => {
  const need = st.storageNeed({ apps: ['win11', 'cod', 'bg3'], videoHours: 10, videoId: '4k60', otherGb: 200, margin: 20 });
  // 64 + 115 + 150 GB, 10 h a 68 Mbit/s (306 GB) y 200 GB; con un 20 % libre
  assert.deepEqual([need.appsGb, Math.round(need.videoGb), Math.round(need.used), Math.round(need.total)], [329, 306, 835, 1044]);
  assert.deepEqual([need.ssd, need.hdd], [2000, 2000]);
  assert.equal(st.storageNeed({}), null);
  assert.equal(st.storageNeed({ otherGb: 20000 }).ssd, null, 'más que el SSD más grande');
  assert.equal(st.storageNeed({ otherGb: 999999 }).hdd, null);
  assert.equal(st.storageNeed({ apps: ['no-existe'] }), null);
});

test('almacenamiento: formatos, cronología y Salón de la Fama, con los textos en los 6 idiomas', () => {
  assert.deepEqual(Array.from(st.STORAGE_FORMATS).map(f => f.id), ['2280', '2242', '2230', '25', '35']);
  const missing = [];
  [...Array.from(st.STORAGE_TIMELINE), ...Array.from(st.STORAGE_HALL_OF_FAME)].forEach(item => {
    for (const field of ['desc', 'impact']) {
      if (!item[field]) continue;
      LANGS.forEach(lang => { if (!item[field][lang] || !item[field][lang].trim()) missing.push(`${item.title || item.name}.${field}.${lang}`); });
    }
  });
  assert.deepEqual(missing, []);
  const years = Array.from(st.STORAGE_TIMELINE).map(t => Number(t.year));
  assert.deepEqual(years, [...years].sort((a, b) => a - b), 'cronología en orden');
});
